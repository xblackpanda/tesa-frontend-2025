import type { DroneDetection } from "@/types/detection";

const parseSeconds = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const ALERT_SECONDS = parseSeconds(
  process.env.NEXT_PUBLIC_LOSS_ALERT_TIME,
  3,
);
const LOSS_SECONDS_RAW = parseSeconds(process.env.NEXT_PUBLIC_LOSS_TIME, 5);

export const LOSS_ALERT_SECONDS = Math.min(ALERT_SECONDS, LOSS_SECONDS_RAW);
export const LOSS_TIMEOUT_SECONDS = Math.max(LOSS_SECONDS_RAW, LOSS_ALERT_SECONDS);

export const getDetectionFreshness = (detection: DroneDetection, now: number) => {
  const updatedAt = Date.parse(detection.timestamp);
  const ageMs = Number.isFinite(updatedAt) ? Math.max(0, now - updatedAt) : Number.POSITIVE_INFINITY;
  const ageSeconds = ageMs / 1000;

  return {
    ageSeconds,
    isAlert: ageSeconds >= LOSS_ALERT_SECONDS,
    isLost: ageSeconds >= LOSS_TIMEOUT_SECONDS,
  };
};

