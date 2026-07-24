"use client";

import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png"
});

export type MapPoint = { lat: number; lng: number };

export function LeafletMap({
  position,
  selected,
  onChange,
  compact = false,
  locked = false,
  hint = ""
}: {
  position: MapPoint;
  selected: boolean;
  onChange: (position: MapPoint) => void;
  compact?: boolean;
  locked?: boolean;
  hint?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const lockedRef = useRef(locked);
  const marker = useMemo(() => L.latLng(position.lat, position.lng), [position.lat, position.lng]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    lockedRef.current = locked;
  }, [locked]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [position.lat, position.lng],
      zoom: 15,
      scrollWheelZoom: !lockedRef.current
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);

    map.on("click", (event) => {
      if (!lockedRef.current) {
        onChangeRef.current({ lat: event.latlng.lat, lng: event.latlng.lng });
      }
    });

    mapRef.current = map;
    window.setTimeout(() => map.invalidateSize(), 100);

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.scrollWheelZoom[locked ? "disable" : "enable"]();
  }, [locked]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    map.setView(marker);
    window.setTimeout(() => map.invalidateSize(), 100);
  }, [marker]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!selected && !locked) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    if (!markerRef.current) {
      markerRef.current = L.marker(marker, { draggable: !locked }).addTo(map);
      markerRef.current.on("dragend", (event) => {
        const next = (event.target as L.Marker).getLatLng();
        onChangeRef.current({ lat: next.lat, lng: next.lng });
      });
      return;
    }

    markerRef.current.setLatLng(marker);
    if (locked) {
      markerRef.current.dragging?.disable();
    } else {
      markerRef.current.dragging?.enable();
    }
  }, [locked, marker, selected]);

  return (
    <div className={`map-shell ${compact ? "compact" : ""}`}>
      <div ref={containerRef} className="leaflet-map" />
      {!selected && <div className="map-hint">{hint}</div>}
    </div>
  );
}
