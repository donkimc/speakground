"use client";

import { Button, cn, Input, KoreanHint, Label } from "@fluentloop/ui";
import { useEffect, useId, useRef, useState } from "react";

import { PlaceMap } from "@/components/place-map";

const DEBOUNCE_MS = 500;

type Place = { label: string; latitude: number; longitude: number };

type Value = {
  location: string;
  latitude: number | null;
  longitude: number | null;
};

function readPlaces(value: unknown): Place[] {
  if (!Array.isArray(value)) return [];
  const places: Place[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const place = entry as { label?: unknown; latitude?: unknown; longitude?: unknown };
    if (typeof place.label !== "string" || place.label.length === 0) continue;
    if (typeof place.latitude !== "number" || !Number.isFinite(place.latitude)) continue;
    if (typeof place.longitude !== "number" || !Number.isFinite(place.longitude)) continue;
    places.push({ label: place.label, latitude: place.latitude, longitude: place.longitude });
  }
  return places;
}

/** Address field with OpenStreetMap matches. Typing still works without picking a result. */
export function LocationField({
  location,
  latitude,
  longitude,
  onChange,
}: Value & {
  onChange: (value: Value) => void;
}) {
  const listId = useId();
  const statusId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const skipQuery = useRef<string | null>(
    latitude != null && longitude != null ? location.trim() : null,
  );
  const pointRef = useRef({ latitude, longitude });
  useEffect(() => {
    pointRef.current = { latitude, longitude };
  }, [latitude, longitude]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const query = location.trim();
    if (skipQuery.current !== null && skipQuery.current === query) return;
    if (query.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setMessage("Looking up that place…");
      void lookup();
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };

    async function lookup() {
      const signal = controller.signal;
      try {
        const response = await fetch(`/api/places?q=${encodeURIComponent(query)}`, { signal });
        if (signal.aborted) return;
        if (!response.ok) {
          setPlaces([]);
          setMessage("Map lookup is unavailable. Type a name, then tap the map to drop a pin.");
          return;
        }
        const body = (await response.json()) as { places?: unknown };
        const next = readPlaces(body.places);
        if (signal.aborted) return;
        setPlaces(next);
        if (next.length === 0) {
          const pinned = pointRef.current.latitude != null && pointRef.current.longitude != null;
          setMessage(
            pinned
              ? "No place found. This name stays with your pin."
              : "No place found. Keep this name, then tap the map to drop a pin.",
          );
        } else {
          setMessage(null);
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        if (signal.aborted) return;
        setPlaces([]);
        setMessage("Map lookup is unavailable. Type a name, then tap the map to drop a pin.");
      }
    }
  }, [location]);

  function onType(value: string) {
    skipQuery.current = null;
    setPlaces([]);
    setMessage(null);
    const keepPin = value.trim().length > 0;
    onChange({
      location: value,
      latitude: keepPin ? latitude : null,
      longitude: keepPin ? longitude : null,
    });
  }

  function onPin(point: { latitude: number; longitude: number }) {
    skipQuery.current = location.trim() || null;
    setPlaces([]);
    setMessage(location.trim() ? null : "Type a name for this pin.");
    onChange({ location, latitude: point.latitude, longitude: point.longitude });
  }

  function pick(place: Place) {
    skipQuery.current = place.label.trim();
    setPlaces([]);
    setMessage(null);
    onChange({
      location: place.label,
      latitude: place.latitude,
      longitude: place.longitude,
    });
    inputRef.current?.focus();
  }

  const pinned = latitude != null && longitude != null;

  return (
    <div className="space-y-2">
      <Label htmlFor="location">Place</Label>
      <KoreanHint>검색이 안 되면 이름을 직접 적고, 지도를 눌러 위치를 찍으세요.</KoreanHint>
      <Input
        ref={inputRef}
        id="location"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={places.length > 0}
        aria-controls={listId}
        aria-describedby={message ? statusId : undefined}
        maxLength={120}
        autoComplete="off"
        placeholder="Cafe name, station exit"
        value={location}
        onChange={(event) => onType(event.target.value)}
      />
      {message ? (
        <p id={statusId} className="text-sm text-muted-foreground" role="status">
          {message}
        </p>
      ) : null}
      {places.length > 0 ? (
        <ul id={listId} role="listbox" aria-label="Matching places" className="space-y-2">
          {places.map((place) => {
            const selected = place.latitude === latitude && place.longitude === longitude;
            return (
              <li key={`${place.latitude},${place.longitude},${place.label}`} role="presentation">
                <Button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  variant="secondary"
                  className={cn(
                    "h-auto w-full justify-start px-3 py-2 text-left font-medium whitespace-normal",
                    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    selected && "bg-accent",
                  )}
                  onClick={() => pick(place)}
                >
                  {place.label}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <PlaceMap
        latitude={latitude}
        longitude={longitude}
        label={location || "Meetup place"}
        onPick={onPin}
      />
      <p className="text-xs text-muted-foreground">
        {pinned
          ? "Tap the map to move the pin. The name above is what members see."
          : "Tap the map to drop a pin. You can name the place yourself."}
      </p>
    </div>
  );
}
