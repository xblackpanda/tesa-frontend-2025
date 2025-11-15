'use client'

import {
  ReactNode,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  DroneDetection,
  StreamStatus,
  normalizeDetection,
  DEFAULT_HISTORY_LIMIT,
} from "@/types/detection";
import type { FrameMeta } from "@/types/stream";
import { getDetectionFreshness } from "@/lib/detection-freshness";

interface DetectionContextValue {
  detections: DroneDetection[];
  latestByDrone: Record<string, DroneDetection>;
  status: StreamStatus;
  wsUrl?: string;
  lastFrameBySource: Record<string, string>; // object URLs for latest JPEG per source
  lastFrameMetaBySource: Record<string, FrameMeta | undefined>;
}

const DetectionContext = createContext<DetectionContextValue | undefined>(
  undefined,
);

const HISTORY_LIMIT = Number.isFinite(DEFAULT_HISTORY_LIMIT)
  ? DEFAULT_HISTORY_LIMIT
  : 50;
const RECONNECT_DELAY = Number(
  process.env.NEXT_PUBLIC_WS_RECONNECT_MS ?? "5000",
);

const FALLBACK_DETECTIONS: DroneDetection[] = [
  {
    type: "drone",
    drone_id: "sim-2",
    timestamp: "2025-11-11T09:02:26.812Z",
    latitude: 13.7542014,
    longitude: 100.5018686,
    altitude_m: 100,
    speed_mps: 5.46,
    source_id: "camera-1",
    confidence: 0.82,
    bbox: [955, 741, 35, 23],
  },
  {
    type: "drone",
    drone_id: "sim-1",
    timestamp: "2025-11-11T09:02:26.873Z",
    latitude: 13.7523969,
    longitude: 100.4908085,
    altitude_m: 100,
    speed_mps: 7.45,
    source_id: "camera-1",
    confidence: 0.67,
    bbox: [0, 930, 12, 7],
  },
  {
    type: "drone",
    drone_id: "sim-2",
    timestamp: "2025-11-11T09:02:26.873Z",
    latitude: 13.7542626,
    longitude: 100.5018379,
    altitude_m: 100,
    speed_mps: 5.75,
    source_id: "camera-1",
    confidence: 0.83,
    bbox: [954, 728, 41, 27],
  },
  {
    type: "drone",
    drone_id: "sim-1",
    timestamp: "2025-11-11T09:02:26.933Z",
    latitude: 13.7524078,
    longitude: 100.4907974,
    altitude_m: 100,
    speed_mps: 7.31,
    source_id: "camera-1",
    confidence: 0.67,
    bbox: [0, 928, 12, 7],
  },
  {
    type: "drone",
    drone_id: "sim-2",
    timestamp: "2025-11-11T09:02:26.933Z",
    latitude: 13.7542405,
    longitude: 100.5018489,
    altitude_m: 100,
    speed_mps: 5.98,
    source_id: "camera-1",
    confidence: 0.88,
    bbox: [946, 728, 48, 32],
  },
  {
    type: "drone",
    drone_id: "sim-1",
    timestamp: "2025-11-11T09:02:26.994Z",
    latitude: 13.7523928,
    longitude: 100.4908197,
    altitude_m: 100,
    speed_mps: 6.62,
    source_id: "camera-1",
    confidence: 0.68,
    bbox: [0, 926, 12, 7],
  },
  {
    type: "drone",
    drone_id: "sim-2",
    timestamp: "2025-11-11T09:02:26.994Z",
    latitude: 13.7542245,
    longitude: 100.501872,
    altitude_m: 100,
    speed_mps: 5.81,
    source_id: "camera-1",
    confidence: 0.88,
    bbox: [942, 732, 41, 27],
  },
  {
    type: "drone",
    drone_id: "sim-1",
    timestamp: "2025-11-11T09:02:27.054Z",
    latitude: 13.7523877,
    longitude: 100.4907785,
    altitude_m: 100,
    speed_mps: 7,
    source_id: "camera-1",
    confidence: 0.63,
    bbox: [0, 930, 12, 7],
  },
  {
    type: "drone",
    drone_id: "sim-2",
    timestamp: "2025-11-11T09:02:27.054Z",
    latitude: 13.7542772,
    longitude: 100.5018809,
    altitude_m: 100,
    speed_mps: 6.13,
    source_id: "camera-1",
    confidence: 0.84,
    bbox: [949, 722, 46, 30],
  },
];

const buildLatestMap = (detections: DroneDetection[]) => {
  return detections.reduce<Record<string, DroneDetection>>((acc, detection) => {
    acc[detection.drone_id] = detection;
    return acc;
  }, {});
};

const FALLBACK_LATEST = buildLatestMap(FALLBACK_DETECTIONS);

export const DetectionProvider = ({ children }: { children: ReactNode }) => {
  const rawWsUrl = process.env.NEXT_PUBLIC_WS_URL;
  // Ensure role=front for mixed JSON+binary protocol
  const wsUrl = useMemo(() => {
    if (!rawWsUrl) return undefined;
    try {
      const u = new URL(rawWsUrl);
      if (!u.searchParams.has("role")) u.searchParams.set("role", "front");
      return u.toString();
    } catch {
      // Fallback: naive append
      return rawWsUrl.includes("?") ? `${rawWsUrl}&role=front` : `${rawWsUrl}?role=front`;
    }
  }, [rawWsUrl]);
  const [detections, setDetections] = useState<DroneDetection[]>(() =>
    wsUrl ? [] : FALLBACK_DETECTIONS,
  );
  const [latestByDrone, setLatestByDrone] = useState<
    Record<string, DroneDetection>
  >(() => (wsUrl ? {} : FALLBACK_LATEST));
  const [status, setStatus] = useState<StreamStatus>(() =>
    wsUrl ? "connecting" : "unavailable",
  );
  const [lastFrameBySource, setLastFrameBySource] = useState<Record<string, string>>({});
  const [lastFrameMetaBySource, setLastFrameMetaBySource] = useState<Record<string, FrameMeta | undefined>>({});

  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    setDetections(wsUrl ? [] : FALLBACK_DETECTIONS);
    setLatestByDrone(wsUrl ? {} : FALLBACK_LATEST);
    setLastFrameBySource({});
    setLastFrameMetaBySource({});
    setStatus(wsUrl ? "connecting" : "unavailable");
  }, [wsUrl]);

  useEffect(() => {
    if (!wsUrl) {
      return;
    }

    let cancelled = false;

    const connect = () => {
      if (cancelled) return;

      setStatus("connecting");

      const ws = new WebSocket(wsUrl);
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) return;
        setStatus("live");
      };

      const pendingMeta: any[] = [];

      ws.onmessage = (event) => {
        if (cancelled) return;

        // String => JSON meta; non-string => JPEG for most-recent meta
        const data = event.data as unknown;
        if (typeof data === "string") {
          try {
            const msg = JSON.parse(data);
            // Hello
            if (msg && msg.type === "hello") return;

            // New binary will correspond to the most recent meta (single-source safe)
            if (msg && msg.kind === "frame_meta" && Array.isArray(msg.objects)) {
              pendingMeta.push(msg);
              const sourceId: string = msg.source_id || "unknown";
              const ts: string = msg.timestamp || new Date().toISOString();
              setLastFrameMetaBySource((prev) => ({ ...prev, [sourceId]: msg as FrameMeta }));
              // Map each object to a DroneDetection and update stores
              const mapped: DroneDetection[] = msg.objects
                .map((o: any) => {
                  const droneId = o?.drone_id ?? o?.droneId;
                  const lat = o?.lat ?? o?.latitude;
                  const lon = o?.lon ?? o?.longitude;
                  if (!droneId || typeof lat !== "number" || typeof lon !== "number") return null;
                  const spd =
                    typeof o?.speed_m_s === "number"
                      ? o.speed_m_s
                      : typeof o?.speed_mps === "number"
                        ? o.speed_mps
                        : 0;
                  const det: DroneDetection = {
                    type: "drone",
                    drone_id: String(droneId),
                    timestamp: o?.timestamp || ts,
                    latitude: lat,
                    longitude: lon,
                    altitude_m:
                      typeof o?.alt_m === "number"
                        ? o.alt_m
                        : typeof o?.altitude_m === "number"
                          ? o.altitude_m
                          : typeof o?.altitude === "number"
                            ? o.altitude
                            : 0,
                    speed_mps: spd,
                    source_id: String(sourceId),
                    confidence: typeof o?.confidence === "number" ? o.confidence : 0,
                    bbox: Array.isArray(o?.bbox) && o.bbox.length === 4 ? (o.bbox as [number, number, number, number]) : [0, 0, 0, 0],
                  };
                  return det;
                })
                .filter(Boolean);

              if (mapped.length) {
                setLatestByDrone((prev) => {
                  const next = { ...prev };
                  for (const d of mapped) next[d.drone_id] = d;
                  return next;
                });
                setDetections((prev) => {
                  const next = [...mapped, ...prev];
                  return next.length > HISTORY_LIMIT ? next.slice(0, HISTORY_LIMIT) : next;
                });
              }
              return;
            }

            // Optional drone_state
            if (msg && msg.kind === "drone_state") {
              const lat = msg?.lat ?? msg?.latitude;
              const lon = msg?.lon ?? msg?.longitude;
              const droneId = msg?.droneId || msg?.drone_id || msg?.id;
              if (droneId && typeof lat === "number" && typeof lon === "number") {
                const spd =
                  typeof msg?.speed_m_s === "number"
                    ? msg.speed_m_s
                    : typeof msg?.speed_mps === "number"
                      ? msg.speed_mps
                      : 0;
                const det: DroneDetection = {
                  type: "drone",
                  drone_id: String(droneId),
                  timestamp: msg?.ts || new Date().toISOString(),
                  latitude: lat,
                  longitude: lon,
                  altitude_m:
                    typeof msg?.alt_m === "number"
                      ? msg.alt_m
                      : typeof msg?.altitude_m === "number"
                        ? msg.altitude_m
                        : typeof msg?.altitude === "number"
                          ? msg.altitude
                          : 0,
                  speed_mps: spd,
                  source_id: String(msg?.source_id || "unknown"),
                  confidence: 0,
                  bbox: [0, 0, 0, 0],
                };
                setLatestByDrone((prev) => ({ ...prev, [det.drone_id]: det }));
                setDetections((prev) => {
                  const next = [det, ...prev];
                  return next.length > HISTORY_LIMIT ? next.slice(0, HISTORY_LIMIT) : next;
                });
              }
              return;
            }

            // Legacy single detection
            const normalized = normalizeDetection(msg);
            if (normalized) {
              setLatestByDrone((prev) => ({ ...prev, [normalized.drone_id]: normalized }));
              setDetections((prev) => {
                const next = [normalized, ...prev];
                return next.length > HISTORY_LIMIT ? next.slice(0, HISTORY_LIMIT) : next;
              });
            }
          } catch (error) {
            console.error("[detection-provider] Failed to parse JSON message", error);
          }
        } else {
          // Binary JPEG for most recent meta
          try {
            const meta = pendingMeta.shift();
            if (!meta) return; // Binary without meta; ignore or log
            const sourceId: string = meta?.source_id || "unknown";
            const blob = new Blob([data as ArrayBuffer], { type: "image/jpeg" });
            const url = URL.createObjectURL(blob);
            setLastFrameBySource((prev) => {
              const prevUrl = prev[sourceId];
              if (prevUrl) URL.revokeObjectURL(prevUrl);
              return { ...prev, [sourceId]: url };
            });
          } catch (error) {
            console.error("[detection-provider] Failed to handle binary frame", error);
          }
        }
      };

      ws.onerror = () => {
        if (cancelled) return;
        setStatus("error");
      };

      ws.onclose = () => {
        if (cancelled) return;
        setStatus("error");
        reconnectTimeoutRef.current = setTimeout(connect, RECONNECT_DELAY);
      };
    };

    connect();

    return () => {
      cancelled = true;
      wsRef.current?.close();
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [wsUrl]);

  // Periodic cleanup of stale detections
  useEffect(() => {
    if (!wsUrl) return;

    const cleanupInterval = setInterval(() => {
      const now = Date.now();
      setLatestByDrone((prev) => {
        const cleaned: Record<string, DroneDetection> = {};
        for (const [droneId, detection] of Object.entries(prev)) {
          const freshness = getDetectionFreshness(detection, now);
          // Only keep if not lost
          if (!freshness.isLost) {
            cleaned[droneId] = detection;
          }
        }
        return cleaned;
      });
    }, 1000); // Check every second

    return () => clearInterval(cleanupInterval);
  }, [wsUrl]);

  const value = useMemo(
    () => ({
      detections: wsUrl ? detections : FALLBACK_DETECTIONS,
      latestByDrone: wsUrl ? latestByDrone : FALLBACK_LATEST,
      status: wsUrl ? status : "unavailable",
      wsUrl,
      lastFrameBySource,
      lastFrameMetaBySource,
    }),
    [detections, latestByDrone, status, wsUrl, lastFrameBySource, lastFrameMetaBySource],
  );

  return (
    <DetectionContext.Provider value={value}>
      {children}
    </DetectionContext.Provider>
  );
};

export const useDetectionStream = () => {
  const context = useContext(DetectionContext);

  if (!context) {
    throw new Error("useDetectionStream must be used inside DetectionProvider");
  }

  return context;
};
