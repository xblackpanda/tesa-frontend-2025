'use client'

import { useMemo, useRef, useEffect } from 'react';
import Map, { Source, Layer } from 'react-map-gl/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';
import type { DronePathPoint } from '@/lib/api/detection-history';
import type { HeatmapLayer, LineLayer } from 'react-map-gl/mapbox';

interface DroneHistoryMapProps {
  pathData: DronePathPoint[];
  styleUrl?: string;
}

export default function DroneHistoryMap({ pathData, styleUrl }: DroneHistoryMapProps) {
  const mapRef = useRef<any>(null);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '';

  // Build GeoJSON for the path line
  const lineGeoJSON = useMemo(() => {
    if (pathData.length === 0) return null;

    return {
      type: 'Feature' as const,
      geometry: {
        type: 'LineString' as const,
        coordinates: pathData.map(p => [p.longitude, p.latitude]),
      },
      properties: {},
    };
  }, [pathData]);

  // Build GeoJSON for heatmap points
  const pointsGeoJSON = useMemo(() => {
    if (pathData.length === 0) return null;

    return {
      type: 'FeatureCollection' as const,
      features: pathData.map(p => ({
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: [p.longitude, p.latitude],
        },
        properties: {
          confidence: p.confidence,
          altitude: p.altitude_m,
          speed: p.speed_mps,
        },
      })),
    };
  }, [pathData]);

  // Calculate center and bounds
  const center = useMemo(() => {
    if (pathData.length === 0) return { lng: 100.5018, lat: 13.7563 };
    
    const avgLng = pathData.reduce((sum, p) => sum + p.longitude, 0) / pathData.length;
    const avgLat = pathData.reduce((sum, p) => sum + p.latitude, 0) / pathData.length;
    
    return { lng: avgLng, lat: avgLat };
  }, [pathData]);

  // Fit bounds when path data changes
  useEffect(() => {
    if (!mapRef.current || pathData.length === 0) return;

    const lngs = pathData.map(p => p.longitude);
    const lats = pathData.map(p => p.latitude);
    
    const bounds: [[number, number], [number, number]] = [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
    ];

    mapRef.current.fitBounds(bounds, {
      padding: 50,
      duration: 1000,
    });
  }, [pathData]);

  // Heatmap layer style
  const heatmapLayer: HeatmapLayer = {
    id: 'heatmap',
    type: 'heatmap',
    paint: {
      // Increase weight as diameter increases
      'heatmap-weight': [
        'interpolate',
        ['linear'],
        ['get', 'confidence'],
        0, 0,
        1, 1
      ],
      // Increase intensity as zoom level increases
      'heatmap-intensity': [
        'interpolate',
        ['linear'],
        ['zoom'],
        0, 1,
        15, 3
      ],
      // Color ramp for heatmap
      'heatmap-color': [
        'interpolate',
        ['linear'],
        ['heatmap-density'],
        0, 'rgba(33,102,172,0)',
        0.2, 'rgb(103,169,207)',
        0.4, 'rgb(209,229,240)',
        0.6, 'rgb(253,219,199)',
        0.8, 'rgb(239,138,98)',
        1, 'rgb(178,24,43)'
      ],
      // Radius of influence of one heatmap point
      'heatmap-radius': [
        'interpolate',
        ['linear'],
        ['zoom'],
        0, 2,
        15, 20
      ],
      // Transition from heatmap to circle layer
      'heatmap-opacity': [
        'interpolate',
        ['linear'],
        ['zoom'],
        7, 1,
        15, 0.5
      ],
    },
  };

  // Line layer style
  const lineLayer: LineLayer = {
    id: 'path-line',
    type: 'line',
    paint: {
      'line-color': '#22c55e',
      'line-width': 3,
      'line-opacity': 0.8,
    },
  };

  if (!token) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-black/60 text-red-400">
        MAP TOKEN MISSING
      </div>
    );
  }

  if (pathData.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-black/60 text-muted-foreground">
        Pick a drone to see its path
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-black">
      <Map
        ref={mapRef}
        initialViewState={{
          longitude: center.lng,
          latitude: center.lat,
          zoom: 13,
        }}
        style={{ width: '100%', height: '100%' }}
        mapStyle={styleUrl || 'mapbox://styles/mapbox/dark-v11'}
        mapboxAccessToken={token}
        attributionControl={false}
      >
        {/* Heatmap layer */}
        {pointsGeoJSON && (
          <Source id="points" type="geojson" data={pointsGeoJSON}>
            <Layer {...heatmapLayer} />
          </Source>
        )}

        {/* Path line layer */}
        {lineGeoJSON && (
          <Source id="line" type="geojson" data={lineGeoJSON}>
            <Layer {...lineLayer} />
          </Source>
        )}
      </Map>

      {/* Legend */}
      <div className="absolute bottom-4 right-4 bg-card/90 backdrop-blur border border-border rounded p-3 text-xs">
        <div className="font-mono-tactical text-muted-foreground mb-2">LEGEND</div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-4 h-0.5 bg-green-500" />
          <span className="font-mono-tactical">Path</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-gradient-to-r from-blue-500 to-red-500" />
          <span className="font-mono-tactical">Heat</span>
        </div>
      </div>

      {/* Stats - Enhanced */}
      <div className="absolute top-4 right-4 bg-card/90 backdrop-blur border border-border rounded p-3 text-xs max-w-xs space-y-3">
        <div className="font-mono-tactical text-muted-foreground font-bold">FLIGHT ANALYSIS</div>
        
        {pathData.length > 0 && (() => {
          const speeds = pathData.map(p => p.speed_mps);
          const altitudes = pathData.map(p => p.altitude_m);
          
          const avgSpeed = speeds.reduce((a, b) => a + b, 0) / speeds.length;
          const maxSpeed = Math.max(...speeds);
          const minSpeed = Math.min(...speeds);
          
          const avgAlt = altitudes.reduce((a, b) => a + b, 0) / altitudes.length;
          const maxAlt = Math.max(...altitudes);
          const minAlt = Math.min(...altitudes);
          
          // Calculate total distance
          let totalDistance = 0;
          for (let i = 1; i < pathData.length; i++) {
            const lat1 = pathData[i - 1].latitude;
            const lon1 = pathData[i - 1].longitude;
            const lat2 = pathData[i].latitude;
            const lon2 = pathData[i].longitude;
            
            // Haversine formula (approximate)
            const R = 6371000; // Earth radius in meters
            const dLat = (lat2 - lat1) * Math.PI / 180;
            const dLon = (lon2 - lon1) * Math.PI / 180;
            const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                      Math.sin(dLon/2) * Math.sin(dLon/2);
            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
            totalDistance += R * c;
          }
          
          const startTime = new Date(pathData[0].timestamp);
          const endTime = new Date(pathData[pathData.length - 1].timestamp);
          const duration = (endTime.getTime() - startTime.getTime()) / 1000; // seconds
          
          return (
            <>
              <div className="space-y-1">
                <div className="font-mono-tactical text-[10px] text-muted-foreground">TIME</div>
                <div className="font-mono-tactical text-foreground">
                  Start: {startTime.toLocaleTimeString()}
                </div>
                <div className="font-mono-tactical text-foreground">
                  End: {endTime.toLocaleTimeString()}
                </div>
                <div className="font-mono-tactical text-primary">
                  Duration: {Math.floor(duration / 60)}m {Math.floor(duration % 60)}s
                </div>
              </div>
              
              <div className="space-y-1">
                <div className="font-mono-tactical text-[10px] text-muted-foreground">DISTANCE</div>
                <div className="font-mono-tactical text-primary text-base">
                  {(totalDistance / 1000).toFixed(2)} km
                </div>
                <div className="font-mono-tactical text-foreground">
                  {pathData.length} points
                </div>
              </div>
              
              <div className="space-y-1">
                <div className="font-mono-tactical text-[10px] text-muted-foreground">SPEED (m/s)</div>
                <div className="font-mono-tactical text-foreground">
                  Avg: <span className="text-primary">{avgSpeed.toFixed(1)}</span>
                </div>
                <div className="font-mono-tactical text-foreground">
                  Max: <span className="text-green-500">{maxSpeed.toFixed(1)}</span>
                </div>
                <div className="font-mono-tactical text-foreground">
                  Min: <span className="text-yellow-500">{minSpeed.toFixed(1)}</span>
                </div>
              </div>
              
              <div className="space-y-1">
                <div className="font-mono-tactical text-[10px] text-muted-foreground">ALTITUDE (m)</div>
                <div className="font-mono-tactical text-foreground">
                  Avg: <span className="text-primary">{avgAlt.toFixed(1)}</span>
                </div>
                <div className="font-mono-tactical text-foreground">
                  Max: <span className="text-green-500">{maxAlt.toFixed(1)}</span>
                </div>
                <div className="font-mono-tactical text-foreground">
                  Min: <span className="text-yellow-500">{minAlt.toFixed(1)}</span>
                </div>
              </div>
            </>
          );
        })()}
      </div>
    </div>
  );
}

