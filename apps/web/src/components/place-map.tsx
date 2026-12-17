"use client";

import dynamic from "next/dynamic";

const LeafletMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-muted" aria-hidden="true" />,
});

/** A 200px map of a meetup place. The written address stays outside this component. */
export function PlaceMap({
  latitude,
  longitude,
  label,
}: {
  latitude: number;
  longitude: number;
  label: string;
}) {
  return (
    <div className="space-y-1">
      <div
        className="place-map h-[200px] w-full overflow-hidden rounded-lg border border-border"
        role="region"
        aria-label={`Map of ${label}`}
      >
        <LeafletMap latitude={latitude} longitude={longitude} label={label} />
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
