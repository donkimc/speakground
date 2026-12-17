"use client";

import "leaflet/dist/leaflet.css";

import L, { type DivIcon, type LeafletMouseEvent } from "leaflet";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

/** Seoul, so a new pin starts over the meetup's city. */
const DEFAULT_CENTER = { latitude: 37.5665, longitude: 126.978 };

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

function FollowPin({ latitude, longitude }: { latitude: number | null; longitude: number | null }) {
  const map = useMap();
  useEffect(() => {
    if (latitude == null || longitude == null) return;
    map.setView([latitude, longitude], Math.max(map.getZoom(), 16));
  }, [latitude, longitude, map]);
  return null;
}

function PickOnClick({
  onPick,
}: {
  onPick: (point: { latitude: number; longitude: number }) => void;
}) {
  useMapEvents({
    click(event: LeafletMouseEvent) {
      const latitude = Math.round(event.latlng.lat * 1e6) / 1e6;
      const longitude = Math.round(event.latlng.lng * 1e6) / 1e6;
      if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return;
      onPick({ latitude, longitude });
    },
  });
  return null;
}

/** OpenStreetMap tiles and a marker. Loaded only in the browser. */
export default function LeafletMap({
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
  const icon = useMemo(() => pinIcon(), []);
  const pinned = latitude != null && longitude != null;
  const center = pinned ? { latitude, longitude } : DEFAULT_CENTER;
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
        center={[center.latitude, center.longitude]}
        zoom={pinned ? 16 : 12}
        scrollWheelZoom={Boolean(onPick)}
        className="h-full w-full"
        style={{ height: "100%", width: "100%", cursor: onPick ? "crosshair" : undefined }}
      >
        <SettleMap />
        <FollowPin latitude={latitude} longitude={longitude} />
        {onPick ? <PickOnClick onPick={onPick} /> : null}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {pinned ? (
          <Marker position={[latitude, longitude]} icon={icon} alt={label} title={label} />
        ) : null}
      </MapContainer>
    </>
  );
}
