export type BoundingBox = [number, number, number, number];

export type DetectionType = "drone";

export interface DroneDetection {
  type: DetectionType;
  drone_id: string;
  timestamp: string;
  latitude: number;
  longitude: number;
  altitude_m: number;
  speed_mps: number;
  source_id: string;
  confidence: number;
  bbox: BoundingBox;
}

export type StreamStatus = "unavailable" | "connecting" | "live" | "error";

const toFiniteNumber = (value: unknown): number | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return undefined;
};

const toBoundingBox = (value: unknown): BoundingBox => {
  if (Array.isArray(value) && value.length === 4) {
    return value.map((segment) => toFiniteNumber(segment) ?? 0) as BoundingBox;
  }

  return [0, 0, 0, 0];
};

/**
 * Normalizes an incoming websocket payload into a DroneDetection object.
 * Returns null if the payload is missing mandatory fields.
 */
export const normalizeDetection = (input: unknown): DroneDetection | null => {
  if (!input || typeof input !== "object") {
    return null;
  }

  const raw = input as Record<string, unknown>;
  const droneId = typeof raw.drone_id === "string" ? raw.drone_id : undefined;
  const latitude = toFiniteNumber(raw.latitude);
  const longitude = toFiniteNumber(raw.longitude);

  if (!droneId || latitude === undefined || longitude === undefined) {
    return null;
  }

  const altitude = toFiniteNumber(raw.altitude_m) ?? 0;
  const speed = toFiniteNumber(raw.speed_mps) ?? 0;
  const confidenceRaw = toFiniteNumber(raw.confidence);
  const confidence =
    confidenceRaw === undefined
      ? 0
      : Math.max(0, Math.min(1, confidenceRaw));

  return {
    type: (typeof raw.type === "string" ? raw.type : "drone") as DetectionType,
    drone_id: droneId,
    timestamp:
      typeof raw.timestamp === "string"
        ? raw.timestamp
        : new Date().toISOString(),
    latitude,
    longitude,
    altitude_m: altitude,
    speed_mps: speed,
    source_id: typeof raw.source_id === "string" ? raw.source_id : "unknown",
    confidence,
    bbox: toBoundingBox(raw.bbox),
  };
};

export const DEFAULT_HISTORY_LIMIT = Number(
  process.env.NEXT_PUBLIC_DETECTION_HISTORY ?? "50",
);
