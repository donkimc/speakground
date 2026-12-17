import { NextResponse } from "next/server";

import { requireMember } from "@/lib/member";
import { searchPlaces } from "@/lib/places";

export const dynamic = "force-dynamic";

/** Hosts search OpenStreetMap for a meetup place. The browser never calls Nominatim. */
export async function GET(request: Request) {
  const actor = await requireMember("events.manage");
  if (actor instanceof NextResponse) return actor;

  const query = new URL(request.url).searchParams.get("q") ?? "";
  try {
    const result = await searchPlaces(query, request.signal);
    if (!result.ok) {
      return NextResponse.json({ error: "Map lookup is unavailable right now." }, { status: 503 });
    }
    return NextResponse.json({ places: result.places });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return new NextResponse(null, { status: 499 });
    }
    console.error("[places]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Map lookup is unavailable right now." }, { status: 503 });
  }
}
