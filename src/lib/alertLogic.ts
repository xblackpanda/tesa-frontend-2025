import type { DroneDetection } from "@/types/detection";
import type { Area, AreaPoint } from "@/lib/areas";
import { centroidOfArea } from "@/lib/areas";

export type RiskLevel = "info" | "warning" | "critical";

export interface AlertItem {
  id: string;
  droneId: string;
  baseId: string;
  baseName: string;
  baseLatLon: { lat: number; lon: number };
  droneLatLon: { lat: number; lon: number };
  distanceM: number;
  speedKmh: number;
  altM: number;
  headingDeg?: number;
  etaSec: number;
  level: RiskLevel;
  timestamp: string;
  acknowledged: boolean;
  lastUpdated: number;
}

// Military theme status colors
export const THEME_COLORS = {
  info: "#FACC15", // yellow
  warning: "#FB8C00", // orange
  critical: "#D32F2F", // red
};

/**
 * Compute distance in meters between two lat/lon points (Haversine)
 */
export function haversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * Find nearest friendly base (by centroid)
 */
export function findNearestBase(
  detection: DroneDetection,
  friendlyAreas: Area[],
): {
  base: Area;
  centroid: { lat: number; lon: number };
  distance: number;
} | null {
  if (!friendlyAreas.length) return null;

  let nearest: {
    base: Area;
    centroid: { lat: number; lon: number };
    distance: number;
  } | null = null;

  for (const area of friendlyAreas) {
    const c = centroidOfArea(area.points);
    if (!c) continue;
    const dist = haversineDistance(detection.latitude, detection.longitude, c.lat, c.lon);
    if (!nearest || dist < nearest.distance) {
      nearest = { base: area, centroid: c, distance: dist };
    }
  }

  return nearest;
}

/**
 * Determine risk level from distance
 */
export function computeRiskLevel(distanceM: number): RiskLevel {
  const infoThreshold = Number(process.env.NEXT_PUBLIC_ALERT_DISTANCE_INFO_M ?? 5000);
  const warnThreshold = Number(process.env.NEXT_PUBLIC_ALERT_DISTANCE_WARN_M ?? 2000);

  if (distanceM <= warnThreshold) return "critical";
  if (distanceM <= infoThreshold) return "warning";
  return "info";
}

/**
 * Compute ETA in seconds
 */
export function computeETA(distanceM: number, speedMps: number): number {
  if (speedMps <= 0) return 0;
  return distanceM / speedMps;
}

/**
 * Build an AlertItem from a detection and nearest base
 */
export function buildAlertItem(
  detection: DroneDetection,
  nearest: {
    base: Area;
    centroid: { lat: number; lon: number };
    distance: number;
  },
): AlertItem {
  const level = computeRiskLevel(nearest.distance);
  const speedKmh = detection.speed_mps * 3.6;
  const etaSec = computeETA(nearest.distance, detection.speed_mps);

  return {
    id: `${detection.drone_id}-${nearest.base.id}`,
    droneId: detection.drone_id,
    baseId: nearest.base.id,
    baseName: nearest.base.name,
    baseLatLon: nearest.centroid,
    droneLatLon: { lat: detection.latitude, lon: detection.longitude },
    distanceM: nearest.distance,
    speedKmh,
    altM: detection.altitude_m,
    etaSec,
    level,
    timestamp: detection.timestamp,
    acknowledged: false,
    lastUpdated: Date.now(),
  };
}

/**
 * Should merge/update existing alert?
 */
export function shouldMergeAlert(existing: AlertItem, candidate: AlertItem): boolean {
  const cooldownMs = Number(process.env.NEXT_PUBLIC_ALERT_COOLDOWN_MS ?? 60000);
  const now = Date.now();
  // Same drone+base pair and within cooldown
  return existing.id === candidate.id && now - existing.lastUpdated < cooldownMs;
}

