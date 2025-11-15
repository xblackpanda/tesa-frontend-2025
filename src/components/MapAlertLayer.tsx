'use client'

import { useEffect, useMemo, useState } from "react";
import { Source, Layer, Marker } from "react-map-gl/mapbox";
import { useAlerts } from "@/providers/alert-provider";
import { THEME_COLORS } from "@/lib/alertLogic";
import { LOSS_TIMEOUT_SECONDS } from "@/lib/detection-freshness";

/**
 * MapAlertLayer renders:
 * - Blinking marker (halo) at drone position with status color
 * - White stable line from drone → base centroid
 * - Distance + ETA label at midpoint
 */
export const MapAlertLayer = () => {
  const { alerts } = useAlerts();
  const [pulsePhase, setPulsePhase] = useState(0);

  // Only keep alerts that are still fresh (drone not lost) and not acknowledged
  const activeAlerts = useMemo(() => {
    const cutoffMs = LOSS_TIMEOUT_SECONDS * 1000;
    const now = Date.now();
    return alerts.filter(
      (a) => !a.acknowledged && now - a.lastUpdated < cutoffMs,
    );
  }, [alerts]);

  // Animate pulse phase for blinking
  useEffect(() => {
    const interval = setInterval(() => {
      setPulsePhase((p) => (p + 1) % 60);
    }, 50);
    return () => clearInterval(interval);
  }, []);

  // Build GeoJSON for lines (white, stable)
  const linesGeoJSON = useMemo(() => {
    const features = activeAlerts
      .map((a) => ({
        type: "Feature" as const,
        geometry: {
          type: "LineString" as const,
          coordinates: [
            [a.droneLatLon.lon, a.droneLatLon.lat],
            [a.baseLatLon.lon, a.baseLatLon.lat],
          ],
        },
        properties: {
          id: a.id,
        },
      }));
    return {
      type: "FeatureCollection" as const,
      features,
    };
  }, [activeAlerts]);

  // Build GeoJSON for labels (distance + ETA at midpoint)
  const labelsGeoJSON = useMemo(() => {
    const features = activeAlerts
      .map((a) => {
        const midLon = (a.droneLatLon.lon + a.baseLatLon.lon) / 2;
        const midLat = (a.droneLatLon.lat + a.baseLatLon.lat) / 2;
        const distKm = (a.distanceM / 1000).toFixed(1);
        const etaMin = Math.ceil(a.etaSec / 60);
        const labelText = `${distKm} km ${etaMin > 0 ? `/ ${etaMin} min` : ""}`;
        return {
          type: "Feature" as const,
          geometry: {
            type: "Point" as const,
            coordinates: [midLon, midLat],
          },
          properties: {
            id: a.id,
            label: labelText,
          },
        };
      });
    return {
      type: "FeatureCollection" as const,
      features,
    };
  }, [activeAlerts]);

  // Blinking halo markers at drone position
  const blinkingMarkers = useMemo(() => {
    return activeAlerts
      .map((a) => {
        const color = THEME_COLORS[a.level];
        const opacity = 0.4 + 0.6 * Math.abs(Math.sin((pulsePhase / 60) * Math.PI * 2));
        return (
          <Marker
            key={`blink-${a.id}`}
            longitude={a.droneLatLon.lon}
            latitude={a.droneLatLon.lat}
            anchor="center"
          >
            <div
              className="w-8 h-8 rounded-full border-2"
              style={{
                borderColor: color,
                backgroundColor: `${color}40`,
                opacity,
                transition: "opacity 0.05s linear",
              }}
            />
          </Marker>
        );
      });
  }, [activeAlerts, pulsePhase]);

  if (!activeAlerts.length) return null;

  return (
    <>
      {/* White lines from drone → base */}
      {linesGeoJSON.features.length > 0 && (
        <Source id="alert-lines" type="geojson" data={linesGeoJSON as any}>
          <Layer
            id="alert-lines-layer"
            type="line"
            paint={{
              "line-color": "#FFFFFF",
              "line-width": 2,
              "line-opacity": 0.8,
            }}
          />
        </Source>
      )}

      {/* Labels at midpoint */}
      {labelsGeoJSON.features.length > 0 && (
        <Source id="alert-labels" type="geojson" data={labelsGeoJSON as any}>
          <Layer
            id="alert-labels-layer"
            type="symbol"
            layout={{
              "text-field": ["get", "label"],
              "text-size": 11,
              "text-font": ["DIN Offc Pro Medium", "Arial Unicode MS Regular"],
              "text-offset": [0, 0.5],
              "text-anchor": "top",
            }}
            paint={{
              "text-color": "#FFFFFF",
              "text-halo-color": "#000000",
              "text-halo-width": 1,
            }}
          />
        </Source>
      )}

      {/* Blinking markers */}
      {blinkingMarkers}
    </>
  );
};

