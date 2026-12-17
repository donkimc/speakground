"use client";

import "leaflet/dist/leaflet.css";

import L, { type DivIcon } from "leaflet";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";

const PIN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36" aria-hidden="true"><path fill="currentColor" d="M14 1C7 1 1.5 6.4 1.5 13.2 1.5 22.2 14 35 14 35s12.5-12.8 12.5-21.8C26.5 6.4 21 1 14 1z"/><circle cx="14" cy="13" r="4.5" fill="white"/></svg>';

function pinIcon(): DivIcon {
  return L.divIcon({
    className: "place-map-pin",
    iconSize: [28, 36],
    iconAnchor: [14, 36],
    html: PIN_SVG,
  });
}

/** Leaflet measures the container once. Ask again after layout. */
function SettleMap() {
  const map = useMap();
  useEffect(() => {
    const frame = requestAnimationFrame(() => map.invalidateSize());
    return () => cancelAnimationFrame(frame);
  }, [map]);
  return null;
}

/** OpenStreetMap tiles and a marker. Loaded only in the browser. */
export default function LeafletMap({
  latitude,
  longitude,
  label,
}: {
  latitude: number;
  longitude: number;
  label: string;
}) {
  const icon = useMemo(() => pinIcon(), []);
  return (
    <>
      <style>{`
        .place-map-pin.leaflet-div-icon {
          background: transparent;
          border: none;
          color: var(--foreground);
        }
        .place-map .leaflet-control-attribution {
          background: var(--card);
          color: var(--foreground);
          font-size: 12px;
          line-height: 1.3;
          max-width: 100%;
          white-space: normal;
        }
        .place-map .leaflet-control-attribution a {
          color: var(--accent-foreground);
        }
      `}</style>
      <MapContainer
        key={`${latitude},${longitude}`}
        center={[latitude, longitude]}
        zoom={16}
        scrollWheelZoom={false}
        className="h-full w-full"
        style={{ height: "100%", width: "100%" }}
      >
        <SettleMap />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[latitude, longitude]} icon={icon} alt={label} title={label} />
      </MapContainer>
    </>
  );
}
