import { z } from "zod";

/** Identifies this app to Nominatim. Their usage policy requires a descriptive User-Agent. */
const USER_AGENT = "SpeakGround/1.0 (English meetup location search)";

const MIN_INTERVAL_MS = 1100;
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE = 100;
const MAX_RESULTS = 5;
const MAX_LABEL = 120;

export type Place = {
  label: string;
  latitude: number;
  longitude: number;
};

export type PlaceSearch = { ok: true; places: Place[] } | { ok: false };

const nominatimItem = z.object({
  lat: z.union([z.string(), z.number()]),
  lon: z.union([z.string(), z.number()]),
  display_name: z.string(),
  name: z.string().optional(),
});

/** A short address that fits the event location column. */
export function placeLabel(name: string | undefined, displayName: string): string {
  const display = displayName.trim().replace(/\s+/g, " ");
  const short = name?.trim().replace(/\s+/g, " ") ?? "";
  const full =
    short && display && !display.toLowerCase().startsWith(short.toLowerCase())
      ? `${short}, ${display}`
      : display || short;
  if (full.length <= MAX_LABEL) return full;
  const cut = full.slice(0, MAX_LABEL);
  const comma = cut.lastIndexOf(",");
  return (comma >= 40 ? cut.slice(0, comma) : cut).trim();
}

/** Nominatim JSON, ignoring rows that are not a usable point. */
export function placesFromNominatim(payload: unknown): Place[] {
  if (!Array.isArray(payload)) return [];
  const places: Place[] = [];
  for (const entry of payload) {
    const parsed = nominatimItem.safeParse(entry);
    if (!parsed.success) continue;
    const latitude = Number(parsed.data.lat);
    const longitude = Number(parsed.data.lon);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) continue;
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) continue;
    const label = placeLabel(parsed.data.name, parsed.data.display_name);
    if (!label) continue;
    places.push({ label, latitude, longitude });
    if (places.length === MAX_RESULTS) break;
  }
  return places;
}

export function storedPoint(
  latitude: number | null,
  longitude: number | null,
): { latitude: number; longitude: number } | null {
  if (latitude == null || longitude == null) return null;
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) return null;
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) return null;
  return { latitude, longitude };
}

const cache = new Map<string, { at: number; result: PlaceSearch }>();
let chain: Promise<void> = Promise.resolve();
let lastRequestAt = 0;

function normalizeQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, MAX_LABEL);
}

function readCache(query: string): PlaceSearch | null {
  const hit = cache.get(query);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(query);
    return null;
  }
  return hit.result;
}

function writeCache(query: string, result: PlaceSearch) {
  cache.set(query, { at: Date.now(), result });
  if (cache.size <= MAX_CACHE) return;
  const oldest = cache.keys().next().value;
  if (oldest) cache.delete(oldest);
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(done, ms);
    function done() {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }
    function onAbort() {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    }
    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** One Nominatim request at a time, at least a second apart. */
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(task);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function requestNominatim(query: string, signal?: AbortSignal): Promise<PlaceSearch> {
  const wait = MIN_INTERVAL_MS - (Date.now() - lastRequestAt);
  if (wait > 0) await delay(wait, signal);
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", String(MAX_RESULTS));
  url.searchParams.set("q", query);

  lastRequestAt = Date.now();
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "Accept-Language": "en",
        "User-Agent": USER_AGENT,
      },
      cache: "no-store",
      signal,
    });
    if (!response.ok) return { ok: false };
    const payload: unknown = await response.json();
    return { ok: true, places: placesFromNominatim(payload) };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    return { ok: false };
  }
}

/**
 * Geocode one address. Empty and very short queries do not call Nominatim.
 * Successful lookups are cached in this process for a few minutes.
 */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceSearch> {
  const normalized = normalizeQuery(query);
  if (normalized.length < 2) return { ok: true, places: [] };

  const cached = readCache(normalized);
  if (cached) return cached;

  return enqueue(async () => {
    const again = readCache(normalized);
    if (again) return again;
    const result = await requestNominatim(normalized, signal);
    if (result.ok) writeCache(normalized, result);
    return result;
  });
}

/**
 * Point to draw for an event. Saved coordinates win. Otherwise the address is
 * geocoded. `note` is set when there is an address but no map to show.
 */
export async function resolvePlacePoint(
  location: string,
  latitude: number | null,
  longitude: number | null,
): Promise<{ point: { latitude: number; longitude: number } | null; note: string | null }> {
  if (!location.trim()) return { point: null, note: null };
  const saved = storedPoint(latitude, longitude);
  if (saved) return { point: saved, note: null };
  try {
    const result = await searchPlaces(location, AbortSignal.timeout(4000));
    if (!result.ok) return { point: null, note: "The map is unavailable right now." };
    const found = result.places[0];
    if (!found) return { point: null, note: "No map found for this place." };
    return { point: { latitude: found.latitude, longitude: found.longitude }, note: null };
  } catch {
    return { point: null, note: "The map is unavailable right now." };
  }
}
