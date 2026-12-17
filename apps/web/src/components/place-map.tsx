"use client";

import dynamic from "next/dynamic";

const LeafletMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-muted" aria-hidden="true" />,
});

/** A 200px map of a meetup place. Pass `onPick` so a host can drop the pin. */
export function PlaceMap({
  latitude,
  longitude,
  label,
  onPick,
}: {
  latitude: number | null;
  longitude: number | null;
  label: string;
  onPick?: (point: { latitude: number; longitude: number }) => void;
}) {
  return (
    <div className="space-y-1">
      <div
        className="place-map h-[200px] w-full overflow-hidden rounded-lg border border-border"
        role="region"
        aria-label={onPick ? `Map. Tap to set ${label}` : `Map of ${label}`}
      >
        <LeafletMap latitude={latitude} longitude={longitude} label={label} onPick={onPick} />
      </div>
      <p className="text-xs text-muted-foreground">
        <a
          className="underline decoration-border underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap contributors
        </a>
      </p>
    </div>
  );
}
