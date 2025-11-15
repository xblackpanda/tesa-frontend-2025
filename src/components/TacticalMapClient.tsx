'use client'

import { useMemo, useEffect, useRef, useState, useCallback } from "react";
import Map, { Marker, Layer, Source } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";
import { useDetectionStream } from "@/providers/detection-provider";
import type { DroneDetection } from "@/types/detection";
import { useMapStyle } from "@/providers/map-style-provider";
import { useNow } from "@/hooks/use-now";
import { getDetectionFreshness } from "@/lib/detection-freshness";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/sonner";
import { createArea, fetchAnamyAreas, fetchFriendlyAreas, centroidOfArea, type Area } from "@/lib/areas";
import { useQueryClient } from "@tanstack/react-query";
import { Pin, Navigation } from "lucide-react";
import { MapAlertLayer } from "@/components/MapAlertLayer";
import { AlertPanel } from "@/components/AlertPanel";
import { useWaypoints } from "@/providers/waypoint-provider";

const DEFAULT_CENTER = { lng: 100.5018, lat: 13.7563 };
const TERRAIN_SOURCE_ID = "mapbox-dem";
const BUILDING_SOURCE_ID = "mapbox-buildings";
const BUILDING_LAYER_ID = "3d-buildings";

const getConfidenceColor = (confidence: number) => {
  if (confidence >= 0.8) return "#22c55e";
  if (confidence >= 0.6) return "#fbbf24";
  return "#ef4444";
};

interface TacticalMapProps {
  focusedDroneId?: string | null;
  onResetRef?: React.MutableRefObject<(() => void) | null>;
  focusedArea?: { lat: number; lon: number } | null;
  isAutoFocusEnabled?: boolean;
  onDroneClick?: (droneId: string) => void;
  initialView?: { lng: number; lat: number; zoom: number };
  onViewChange?: (v: { lng: number; lat: number; zoom: number }) => void;
  selectedDroneForWaypoint?: string | null;
  onWaypointConfirm?: (waypoint: { lat: number; lon: number; alt: number }) => void;
  onWaypointCancel?: () => void;
}

export default function TacticalMap({ focusedDroneId, onResetRef, focusedArea, isAutoFocusEnabled = true, onDroneClick, initialView, onViewChange, selectedDroneForWaypoint, onWaypointConfirm, onWaypointCancel }: TacticalMapProps) {
  const { latestByDrone, status, wsUrl } = useDetectionStream();
  const mapRef = useRef<any>(null);
  const [hoveredDrone, setHoveredDrone] = useState<string | null>(null);
  const { styleUrl, is3DEnabled, pitch, bearing } = useMapStyle();
  const now = useNow();
  const { waypoints } = useWaypoints();

  // Debug: Log waypoints changes
  useEffect(() => {
    console.log("[TacticalMapClient] Waypoints updated:", waypoints.length, waypoints);
  }, [waypoints]);

  // Drawing state for creating areas
  const [isDrawing, setIsDrawing] = useState(false);
  const [points, setPoints] = useState<Array<{ lat: number; lon: number }>>([]);
  const [mouseLngLat, setMouseLngLat] = useState<{ lat: number; lon: number } | null>(null);
  const [isSnapping, setIsSnapping] = useState(false);
  const [showNameDialog, setShowNameDialog] = useState(false);
  const [areaName, setAreaName] = useState("");
  const [isEnemy, setIsEnemy] = useState(false);
  const SNAP_PX = 14; // snap radius in pixels
  // Areas state
  const [friendlyAreas, setFriendlyAreas] = useState<Area[]>([]);
  const [enemyAreas, setEnemyAreas] = useState<Area[]>([]);
  const [areasError, setAreasError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const refetchAreas = useCallback(async () => {
    try {
      const [fr, en] = await Promise.all([fetchFriendlyAreas(), fetchAnamyAreas()]);
      setFriendlyAreas(fr || []);
      setEnemyAreas(en || []);
      setAreasError(null);
    } catch (err: any) {
      setAreasError(String(err?.message || err));
    }
  }, []);

  useEffect(() => {
    refetchAreas();
  }, [refetchAreas]);

  const activeDetections = useMemo(
    () =>
      Object.values(latestByDrone)
        .map((detection) => ({
          detection,
          freshness: getDetectionFreshness(detection, now),
        }))
        .filter(({ freshness }) => !freshness.isLost),
    [latestByDrone, now],
  );

  const center = activeDetections.length
    ? {
        lng:
          activeDetections.reduce(
            (sum, { detection }) => sum + detection.longitude,
            0,
          ) / activeDetections.length,
        lat:
          activeDetections.reduce(
            (sum, { detection }) => sum + detection.latitude,
            0,
          ) / activeDetections.length,
      }
    : DEFAULT_CENTER;

  // Auto-focus average: only works when auto-focus is enabled AND no drone/area is selected
  useEffect(() => {
    if (mapRef.current && activeDetections.length && isAutoFocusEnabled && !focusedDroneId && !focusedArea) {
      mapRef.current.flyTo({
        center: [center.lng, center.lat],
        duration: 1000,
      });
    }
  }, [center.lng, center.lat, activeDetections.length, isAutoFocusEnabled, focusedDroneId, focusedArea]);

  // Update 3D view when settings change
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.easeTo({
        pitch: is3DEnabled ? pitch : 0,
        bearing: is3DEnabled ? bearing : 0,
        duration: 1000,
      });
    }
  }, [is3DEnabled, pitch, bearing]);

  // Focus on selected drone from sidebar
  useEffect(() => {
    if (focusedDroneId && mapRef.current) {
      const detection = latestByDrone[focusedDroneId];
      if (detection) {
        mapRef.current.flyTo({
          center: [detection.longitude, detection.latitude],
          zoom: 15,
          duration: 1500,
        });
      }
    }
  }, [focusedDroneId, latestByDrone]);

  // Fly to focused area center when selected from right sidebar
  useEffect(() => {
    if (focusedArea && mapRef.current) {
      mapRef.current.flyTo({
        center: [focusedArea.lon, focusedArea.lat],
        zoom: 14,
        duration: 1200,
      });
    }
  }, [focusedArea?.lat, focusedArea?.lon]);

  // Expose reset function to parent component
  useEffect(() => {
    if (onResetRef) {
      onResetRef.current = () => {
        if (mapRef.current) {
          // Zoom out from current position without moving to a new location
          mapRef.current.easeTo({
            zoom: 11,
            pitch: 0,
            bearing: 0,
            duration: 1500,
          });
        }
      };
    }
    return () => {
      if (onResetRef) {
        onResetRef.current = null;
      }
    };
  }, [onResetRef]);

  const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";
  
  // Get gradient shadow level from env (0-10, max 10)
  const envValue = process.env.NEXT_PUBLIC_GRADIAN_LAVEL || "0";
  const gradientLevel = Math.min(10, Math.max(0, parseInt(envValue, 10)));
  const shadowOpacity = (gradientLevel / 10) * 0.8; // Max opacity 0.8 when level is 10

  // Helpers for drawing/snapping
  const project = useCallback(
    (lon: number, lat: number): { x: number; y: number } | null => {
      try {
        if (!mapRef.current) return null;
        const p = mapRef.current.project([lon, lat]);
        return { x: p.x, y: p.y };
      } catch {
        return null;
      }
    },
    [],
  );

  const pixelDistance = useCallback(
    (a: { lon: number; lat: number }, b: { lon: number; lat: number }): number => {
      const ap = project(a.lon, a.lat);
      const bp = project(b.lon, b.lat);
      if (!ap || !bp) return Number.POSITIVE_INFINITY;
      const dx = ap.x - bp.x;
      const dy = ap.y - bp.y;
      return Math.sqrt(dx * dx + dy * dy);
    },
    [project],
  );

  const handleStartDrawing = () => {
    setIsDrawing(true);
    setPoints([]);
    setMouseLngLat(null);
    setIsSnapping(false);
    setAreaName("");
    setIsEnemy(false);
  };

  const handleCancelDrawing = () => {
    setIsDrawing(false);
    setPoints([]);
    setMouseLngLat(null);
    setIsSnapping(false);
  };

  const tryFinishIfSnapped = useCallback(() => {
    if (points.length >= 3) {
      setShowNameDialog(true);
      setIsDrawing(false);
    }
  }, [points.length]);

  const onMapClick = useCallback(
    (evt: any) => {
      const { lng, lat } = evt.lngLat ?? {};
      if (typeof lng !== "number" || typeof lat !== "number") return;

      // Handle waypoint creation from selected drone
      if (selectedDroneForWaypoint) {
        onWaypointConfirm?.({ lat, lon: lng, alt: 100 });
        return;
      }

      // Handle area drawing mode
      if (!isDrawing) return;
      const clicked = { lon: lng, lat };

      if (points.length === 0) {
        setPoints([clicked]);
        return;
      }

      // If close to start point and we have at least 2 points already, finish
      const start = points[0];
      const dist = pixelDistance(clicked, start);
      if (points.length >= 2 && dist <= SNAP_PX) {
        setIsSnapping(true);
        tryFinishIfSnapped();
        return;
      }

      setPoints((prev) => [...prev, clicked]);
    },
    [isDrawing, points, pixelDistance, tryFinishIfSnapped, selectedDroneForWaypoint, onWaypointConfirm],
  );

  const onMapMouseMove = useCallback(
    (evt: any) => {
      if (!isDrawing) return;
      const { lng, lat } = evt.lngLat ?? {};
      if (typeof lng !== "number" || typeof lat !== "number") return;
      const current = { lon: lng, lat };
      setMouseLngLat(current);

      if (points.length > 0) {
        const start = points[0];
        const dist = pixelDistance(current, start);
        setIsSnapping(dist <= SNAP_PX);
      } else {
        setIsSnapping(false);
      }
    },
    [isDrawing, points, pixelDistance],
  );

  // Build GeoJSON for drawing preview
  const previewLine = useMemo(() => {
    const coords: [number, number][] = points.map((p) => [p.lon, p.lat]);
    if (isDrawing && mouseLngLat && points.length > 0) {
      // Append current mouse position
      const next = isSnapping ? [points[0].lon, points[0].lat] : [mouseLngLat.lon, mouseLngLat.lat];
      coords.push(next as [number, number]);
    }
    return {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          geometry: {
            type: "LineString",
            coordinates: coords,
          },
          properties: {},
        },
      ],
    } as const;
  }, [points, isDrawing, mouseLngLat, isSnapping]);

  const closedPolygon = useMemo(() => {
    if (!showNameDialog && !(points.length >= 3 && !isDrawing)) return null;
    // When finishing, ensure polygon is closed
    const ring: [number, number][] = points.map((p) => [p.lon, p.lat]);
    if (ring.length >= 3) {
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        ring.push(first);
      }
    }
    return {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          geometry: { type: "Polygon", coordinates: [ring] },
          properties: {},
        },
      ],
    } as const;
  }, [points, isDrawing, showNameDialog]);

  const handleSubmitArea = async () => {
    const name = areaName.trim();
    if (!name) {
      toast("Please enter a name for the area");
      return;
    }
    if (points.length < 3) {
      toast("Area needs at least 3 points");
      return;
    }

    try {
      const created = await createArea({ name, points, isEnemy });
      const suffix = created && created.id ? ` #${created.id}` : "";
      toast.success(`Area created${suffix}`);
      // Clear state
      setShowNameDialog(false);
      setPoints([]);
      setMouseLngLat(null);
      setIsSnapping(false);
      setAreaName("");
      setIsEnemy(false);
      // Refresh the corresponding list
      try {
        if (isEnemy) {
          const en = await fetchAnamyAreas();
          setEnemyAreas(en || []);
          queryClient.invalidateQueries({ queryKey: ["areas", "anamy"] });
        } else {
          const fr = await fetchFriendlyAreas();
          setFriendlyAreas(fr || []);
          queryClient.invalidateQueries({ queryKey: ["areas", "friendly"] });
        }
      } catch {}
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to create area");
    }
  };

  if (!mapboxToken) {
    return (
      <div className="relative w-full h-full bg-black overflow-hidden flex items-center justify-center">
        <div className="text-center text-muted-foreground font-mono-tactical">
          <div className="text-lg mb-2">MAP NOT AVAILABLE</div>
          <div className="text-sm">
            Please add NEXT_PUBLIC_MAPBOX_TOKEN to your .env.local file
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-black overflow-hidden">
      <Map
        ref={mapRef}
        initialViewState={{
          longitude: initialView?.lng ?? center.lng,
          latitude: initialView?.lat ?? center.lat,
          zoom: initialView?.zoom ?? 13,
          pitch: is3DEnabled ? pitch : 0,
          bearing: is3DEnabled ? bearing : 0,
        }}
        style={{ width: "100%", height: "100%" }}
        mapStyle={styleUrl}
        mapboxAccessToken={mapboxToken}
        maxPitch={85}
        antialias={is3DEnabled}
        terrain={
          is3DEnabled ? { source: TERRAIN_SOURCE_ID, exaggeration: 1.5 } : undefined
        }
        onClick={onMapClick}
        onMouseMove={onMapMouseMove}
        onMove={(e) => {
          const v = e.viewState;
          onViewChange?.({ lng: v.longitude, lat: v.latitude, zoom: v.zoom });
        }}
        attributionControl={false}
      >
        {/* Alert overlay (line + blinking marker + label) */}
        <MapAlertLayer />
        {is3DEnabled && (
          <>
            <Source
              id={TERRAIN_SOURCE_ID}
              type="raster-dem"
              url="mapbox://mapbox.mapbox-terrain-dem-v1"
              tileSize={512}
              maxzoom={14}
            />
            <Source
              id={BUILDING_SOURCE_ID}
              type="vector"
              url="mapbox://mapbox.mapbox-streets-v8"
            >
              <Layer
                id={BUILDING_LAYER_ID}
                type="fill-extrusion"
                source-layer="building"
                minzoom={13}
                filter={["==", ["get", "extrude"], "true"]}
                paint={{
                  "fill-extrusion-color": [
                    "interpolate",
                    ["linear"],
                    ["get", "height"],
                    0,
                    "#0f172a",
                    100,
                    "#1d4ed8",
                    300,
                    "#38bdf8",
                  ],
                  "fill-extrusion-height": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    13,
                    0,
                    13.05,
                    ["get", "height"],
                  ],
                  "fill-extrusion-base": [
                    "coalesce",
                    ["get", "min_height"],
                    0,
                  ],
                  "fill-extrusion-opacity": 0.85,
                }}
              />
            </Source>
          </>
        )}

        {/* Render friendly areas */}
        {friendlyAreas.length > 0 && (
          <Source
            id="friendly-areas"
            type="geojson"
            data={{
              type: "FeatureCollection",
              features: friendlyAreas.map((a) => ({
                type: "Feature",
                geometry: {
                  type: "Polygon",
                  coordinates: [
                    (() => {
                      const ring = a.points.map((p) => [p.lon, p.lat]);
                      if (ring.length >= 3) {
                        const f = ring[0];
                        const l = ring[ring.length - 1];
                        if (f[0] !== l[0] || f[1] !== l[1]) ring.push(f);
                      }
                      return ring as [number, number][];
                    })(),
                  ],
                },
                properties: { id: a.id, name: a.name },
              })),
            } as any}
          >
            <Layer id="friendly-areas-fill" type="fill" paint={{ "fill-color": "#22c55e", "fill-opacity": 0.18 }} />
            <Layer id="friendly-areas-outline" type="line" paint={{ "line-color": "#22c55e", "line-width": 2 }} />
          </Source>
        )}

        {/* Render enemy areas */}
        {enemyAreas.length > 0 && (
          <Source
            id="enemy-areas"
            type="geojson"
            data={{
              type: "FeatureCollection",
              features: enemyAreas.map((a) => ({
                type: "Feature",
                geometry: {
                  type: "Polygon",
                  coordinates: [
                    (() => {
                      const ring = a.points.map((p) => [p.lon, p.lat]);
                      if (ring.length >= 3) {
                        const f = ring[0];
                        const l = ring[ring.length - 1];
                        if (f[0] !== l[0] || f[1] !== l[1]) ring.push(f);
                      }
                      return ring as [number, number][];
                    })(),
                  ],
                },
                properties: { id: a.id, name: a.name },
              })),
            } as any}
          >
            <Layer id="enemy-areas-fill" type="fill" paint={{ "fill-color": "#ef4444", "fill-opacity": 0.18 }} />
            <Layer id="enemy-areas-outline" type="line" paint={{ "line-color": "#ef4444", "line-width": 2 }} />
          </Source>
        )}

        {activeDetections.map(({ detection, freshness }) => {
          const color = getConfidenceColor(detection.confidence);
          const markerPulseClass = freshness.isAlert
            ? "animate-tactical-breath"
            : "animate-pulse";
          const isSelected = focusedDroneId === detection.drone_id;
          
          return (
            <Marker
              key={detection.drone_id}
              longitude={detection.longitude}
              latitude={detection.latitude}
              anchor="bottom"
            >
              <div
                onMouseEnter={() => setHoveredDrone(detection.drone_id)}
                onMouseLeave={() => setHoveredDrone(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onDroneClick?.(detection.drone_id);
                }}
                className="cursor-pointer relative"
              >
                {/* Highlight circle for selected drone */}
                {isSelected && (
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
                    <div className="w-12 h-12 rounded-full border-2 border-primary animate-ping" 
                         style={{ animationDuration: '2s' }} />
                    <div className="absolute top-0 left-0 w-12 h-12 rounded-full border-2 border-primary" />
                  </div>
                )}
                
                {(hoveredDrone === detection.drone_id || isSelected) && (
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-card/90 backdrop-blur border border-border rounded px-2 py-1 text-xs font-mono-tactical whitespace-nowrap z-50">
                    <div className="text-primary font-semibold">
                      {detection.drone_id.toUpperCase()}
                    </div>
                    <div className="text-muted-foreground">
                      {detection.latitude.toFixed(4)}, {detection.longitude.toFixed(4)}
                    </div>
                    <div className="text-muted-foreground">
                      ALT {Math.round(detection.altitude_m)} m · SPD {detection.speed_mps.toFixed(1)} m/s
                    </div>
                    <div className="text-muted-foreground">
                      CONF {(detection.confidence * 100).toFixed(0)}%
                    </div>
                  </div>
                )}
                <div
                  className={`w-3 h-3 rounded-full border border-white/60 shadow-lg ${markerPulseClass} relative z-10`}
                  style={{ backgroundColor: color }}
                />
              </div>
            </Marker>
          );
        })}

        {/* Drawing preview layers */}
        {isDrawing && points.length > 0 && (
          <>
            <Source id="area-preview-line" type="geojson" data={previewLine as any}>
              <Layer
                id="area-preview-line-layer"
                type="line"
                paint={{
                  "line-color": isSnapping ? "#22c55e" : "#60a5fa",
                  "line-width": 2,
                  "line-dasharray": [2, 2],
                }}
              />
            </Source>
            {/* Vertices as small circles */}
            {points.map((p, idx) => (
              <Marker key={`v-${idx}`} longitude={p.lon} latitude={p.lat} anchor="center">
                <div
                  className={`w-2.5 h-2.5 rounded-full border ${idx === 0 ? "border-green-400 bg-green-500" : "border-blue-300 bg-blue-500"}`}
                />
              </Marker>
            ))}
          </>
        )}

        {/* Closed polygon fill while naming */}
        {closedPolygon && (
          <Source id="area-closed-fill" type="geojson" data={closedPolygon as any}>
            <Layer id="area-closed-fill-layer" type="fill" paint={{ "fill-color": isEnemy ? "#ef4444" : "#22c55e", "fill-opacity": 0.25 }} />
            <Layer id="area-closed-outline-layer" type="line" paint={{ "line-color": isEnemy ? "#ef4444" : "#22c55e", "line-width": 2 }} />
          </Source>
        )}

        {/* Centers of areas */}
        {friendlyAreas.map((a) => {
          const c = centroidOfArea(a.points);
          if (!c) return null;
          return (
            <Marker key={`fc-${a.id}`} longitude={c.lon} latitude={c.lat} anchor="center">
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-green-400 border border-white/70" />
                <div className="px-1.5 py-0.5 text-[10px] font-mono-tactical bg-card/80 border border-tactical-grid text-foreground">
                  {a.name}
                </div>
              </div>
            </Marker>
          );
        })}

        {enemyAreas.map((a) => {
          const c = centroidOfArea(a.points);
          if (!c) return null;
          return (
            <Marker key={`ec-${a.id}`} longitude={c.lon} latitude={c.lat} anchor="center">
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-red-400 border border-white/70" />
                <div className="px-1.5 py-0.5 text-[10px] font-mono-tactical bg-card/80 border border-tactical-grid text-foreground">
                  {a.name}
                </div>
              </div>
            </Marker>
          );
        })}

        {/* Waypoint route lines - connect all waypoints */}
        {waypoints.length > 1 && (
          <Source
            id="waypoint-route"
            type="geojson"
            data={{
              type: "FeatureCollection",
              features: [
                {
                  type: "Feature",
                  geometry: {
                    type: "LineString",
                    coordinates: waypoints.map((wp) => [wp.lon, wp.lat]),
                  },
                  properties: {},
                },
              ],
            } as any}
          >
            <Layer
              id="waypoint-route-layer"
              type="line"
              paint={{
                "line-color": "#ef4444",
                "line-width": 3,
                "line-dasharray": [5, 5],
                "line-opacity": 0.8,
              }}
            />
          </Source>
        )}

        {/* Route from selected drone to first waypoint */}
        {waypoints.length > 0 && focusedDroneId && latestByDrone[focusedDroneId] && (() => {
          const drone = latestByDrone[focusedDroneId];
          const firstWaypoint = waypoints[0];
          return (
            <Source
              key={`drone-to-first-${focusedDroneId}`}
              id="drone-to-first-waypoint"
              type="geojson"
              data={{
                type: "FeatureCollection",
                features: [
                  {
                    type: "Feature",
                    geometry: {
                      type: "LineString",
                      coordinates: [
                        [drone.longitude, drone.latitude],
                        [firstWaypoint.lon, firstWaypoint.lat],
                      ],
                    },
                    properties: {},
                  },
                ],
              } as any}
            >
              <Layer
                id="drone-to-first-waypoint-layer"
                type="line"
                paint={{
                  "line-color": "#ef4444",
                  "line-width": 3,
                  "line-dasharray": [10, 5],
                  "line-opacity": 0.9,
                }}
              />
            </Source>
          );
        })()}

        {/* Waypoint markers */}
        {waypoints.map((wp, idx) => {
          // Determine marker color based on status
          // For now, all waypoints are blue (pending)
          // In future, can add status tracking for current/completed waypoints
          const isFirst = idx === 0;
          const markerColor = isFirst && focusedDroneId ? "#00e5ff" : "#3b82f6";
          
          return (
            <Marker key={wp.id} longitude={wp.lon} latitude={wp.lat} anchor="center">
              <div className="flex flex-col items-center gap-1">
                <div className="relative">
                  <div 
                    className="w-6 h-6 rounded-full border-2 border-white shadow-lg flex items-center justify-center"
                    style={{ backgroundColor: markerColor }}
                  >
                    <Navigation className="w-3 h-3 text-white" />
                  </div>
                  <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary border border-white text-[8px] font-mono-tactical text-white flex items-center justify-center">
                    {idx + 1}
                  </div>
                </div>
                <div className="px-1.5 py-0.5 text-[10px] font-mono-tactical bg-card/90 border border-tactical-grid text-foreground whitespace-nowrap">
                  {wp.name}
                  <br />
                  <span className="text-[9px] text-muted-foreground">{wp.alt}m</span>
                </div>
              </div>
            </Marker>
          );
        })}
      </Map>

      {/* Grid overlay */}
      <div className="pointer-events-none absolute inset-0 grid-tactical opacity-20" />

      {/* Crosshair in center */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16">
        <div className="absolute top-1/2 left-0 w-full h-px bg-primary/50" />
        <div className="absolute top-0 left-1/2 h-full w-px bg-primary/50" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border border-primary/60" />
      </div>

      {/* Status banner */}
      {status !== "live" && (
        <div className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 px-4 py-2 border border-tactical-grid bg-card/90 backdrop-blur text-xs font-mono-tactical text-muted-foreground">
          {wsUrl
            ? status === "connecting"
              ? "CONNECTING TO HARDWARE STREAM..."
              : "STREAM DISCONNECTED. RETRYING..."
            : "Set NEXT_PUBLIC_WS_URL in your .env to enable the live stream."}
        </div>
      )}


      {/* Scanning line effect */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-primary to-transparent animate-scan opacity-30" />
      </div>

      {/* Gradient shadow around map edges */}
      {gradientLevel > 0 && (
        <div 
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at center, transparent 0%, transparent 40%, rgba(0, 0, 0, ${shadowOpacity}) 100%)`,
            mixBlendMode: 'multiply',
          }}
        />
      )}

      {/* Create Area controls */}
      <div className="absolute bottom-6 left-[13rem] flex items-center gap-2 z-[1]">
        {selectedDroneForWaypoint ? (
          <div className="px-3 py-1 bg-primary/20 backdrop-blur border border-primary text-xs font-mono-tactical text-primary">
            Drone {selectedDroneForWaypoint.toUpperCase()} selected. Click map to add waypoint.
          </div>
        ) : !isDrawing ? (
          <button
            onClick={handleStartDrawing}
            className="w-10 h-10 rounded-full bg-card/80 backdrop-blur border border-tactical-grid hover:border-primary transition-colors flex items-center justify-center text-muted-foreground hover:text-primary"
            title="Create area"
          >
            <Pin className="w-4 h-4" />
          </button>
        ) : (
          <>
            <div className="px-3 py-1 bg-card/80 backdrop-blur border border-tactical-grid text-xs font-mono-tactical text-muted-foreground">
              Click to add points. Click near first point to finish.
            </div>
            <Button variant="destructive" className="h-8 px-3 font-mono-tactical text-xs" onClick={handleCancelDrawing}>
              CANCEL
            </Button>
          </>
        )}
      </div>


      {/* Name + Enemy dialog */}
      <Dialog open={showNameDialog} onOpenChange={(o) => setShowNameDialog(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-mono-tactical text-sm">Save Area</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="area-name" className="text-xs font-mono-tactical">Name</Label>
              <Input id="area-name" value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="Area name" />
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox id="enemy" checked={isEnemy} onCheckedChange={(v) => setIsEnemy(!!v)} />
              <Label htmlFor="enemy" className="text-xs font-mono-tactical">Enemy</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNameDialog(false)}>Cancel</Button>
            <Button onClick={handleSubmitArea}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Right-side alert panel */}
      <AlertPanel />
    </div>
  );
}
