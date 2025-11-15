'use client'

import { useEffect, useMemo, useRef } from 'react';
import Map, { Marker } from 'react-map-gl/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useDetectionStream } from '@/providers/detection-provider';

type View = { lng: number; lat: number; zoom: number };

type MiniMapProps = {
  initialView?: View;
  onViewChange?: (v: View) => void;
  followEnabled?: boolean;
  fixedDroneId?: string | null;
  fallbackDroneId?: string | null;
  styleUrl?: string;
};

export default function MiniMap({
  initialView,
  onViewChange,
  followEnabled = false,
  fixedDroneId = null,
  fallbackDroneId = null,
  styleUrl,
}: MiniMapProps) {
  const { latestByDrone } = useDetectionStream();
  const mapRef = useRef<any>(null);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '';

  const targetId = fixedDroneId || fallbackDroneId || null;
  const target = useMemo(() => (targetId ? latestByDrone[targetId] : undefined), [latestByDrone, targetId]);

  // Follow logic: recenter when target moves
  useEffect(() => {
    if (!followEnabled || !mapRef.current || !target) return;
    mapRef.current.easeTo({
      center: [target.longitude, target.latitude],
      duration: 600,
    });
  }, [followEnabled, target?.longitude, target?.latitude]);

  if (!token) {
    return (
      <div className="w-full h-44 bg-black/60 border border-tactical-grid flex items-center justify-center text-xs text-muted-foreground font-mono-tactical">
        MAP TOKEN MISSING
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-black/60">
      <Map
        ref={mapRef}
        initialViewState={{
          longitude: initialView?.lng ?? 100.5018,
          latitude: initialView?.lat ?? 13.7563,
          zoom: initialView?.zoom ?? 11,
          pitch: 0,
          bearing: 0,
        }}
        onMove={(e) => {
          const v = e.viewState;
          onViewChange?.({ lng: v.longitude, lat: v.latitude, zoom: v.zoom });
        }}
        mapboxAccessToken={token}
        mapStyle={styleUrl}
        style={{ width: '100%', height: '100%' }}
        attributionControl={false}
        interactive={true}
        dragRotate={false}
        maxPitch={0}
        antialias={false}
      >
        {target && (
          <Marker longitude={target.longitude} latitude={target.latitude} anchor="center">
            <div className="w-2.5 h-2.5 rounded-full bg-primary border border-white/70 shadow" />
          </Marker>
        )}
      </Map>
    </div>
  );
}

