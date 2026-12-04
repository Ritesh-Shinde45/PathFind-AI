import { useEffect, useRef } from 'react';
import L from 'leaflet';

interface Props {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lon: number) => void;
}

export function LocationPickerMap({ latitude, longitude, onChange }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: false,
    }).setView([latitude, longitude], 17);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    const marker = L.circleMarker([latitude, longitude], {
      radius: 10,
      color: '#ffffff',
      weight: 3,
      fillColor: '#0d9488',
      fillOpacity: 1,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const nextLat = Number(e.latlng.lat.toFixed(5));
      const nextLon = Number(e.latlng.lng.toFixed(5));
      marker.setLatLng([nextLat, nextLon]);
      onChange(nextLat, nextLon);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapRef.current.panTo([latitude, longitude], { animate: true });
    }
  }, [latitude, longitude]);

  return (
    <div className="rounded-2xl overflow-hidden border border-slate-300 shadow-inner bg-slate-100">
      <div ref={containerRef} className="h-52 sm:h-60 w-full" />
      <div className="px-3 py-1.5 bg-slate-900 text-slate-200 text-[11px] flex items-center justify-between">
        <span>Tap anywhere on the map to pin photo location</span>
        <span className="font-mono text-teal-300">
          {latitude.toFixed(5)}, {longitude.toFixed(5)}
        </span>
      </div>
    </div>
  );
}
