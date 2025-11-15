'use client'

import {
  ReactNode,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
  useRef,
} from "react";
import { useDetectionStream } from "@/providers/detection-provider";
import { fetchFriendlyAreas, type Area } from "@/lib/areas";
import {
  buildAlertItem,
  findNearestBase,
  shouldMergeAlert,
  THEME_COLORS,
  type AlertItem,
  type RiskLevel,
} from "@/lib/alertLogic";
import { toast } from "@/components/ui/sonner";
import { getDetectionFreshness } from "@/lib/detection-freshness";
import { useNow } from "@/hooks/use-now";

interface AlertContextValue {
  alerts: AlertItem[];
  currentAlert: AlertItem | null;
  openPanel: (alert: AlertItem) => void;
  closePanel: () => void;
  acknowledgeAlert: (id: string) => void;
  clearAllAlerts: () => void;
  alertHistory: AlertItem[];
}

const AlertContext = createContext<AlertContextValue | undefined>(undefined);

export const AlertProvider = ({ children }: { children: ReactNode }) => {
  const { latestByDrone } = useDetectionStream();
  const [friendlyAreas, setFriendlyAreas] = useState<Area[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [currentAlert, setCurrentAlert] = useState<AlertItem | null>(null);
  const [alertHistory, setAlertHistory] = useState<AlertItem[]>([]);
  const lastToastTimeRef = useRef<number>(0);
  const now = useNow(); // Current time for freshness checks

  // Fetch friendly areas on mount
  useEffect(() => {
    const load = async () => {
      try {
        const areas = await fetchFriendlyAreas();
        setFriendlyAreas(areas || []);
      } catch (err) {
        console.error("[alert-provider] Failed to load friendly areas", err);
      }
    };
    load();
  }, []);

  // Play one siren sound for all alert levels
  const playSound = useCallback(() => {
    const src = process.env.NEXT_PUBLIC_ALERT_SOUND || "/sounds/";
    if (!src) return;
    try {
      const audio = new Audio(src);
      audio.volume = 0.5;
      audio.play().catch(() => {});
    } catch {}
  }, []);

  // Show sonner toast (dark card, left border + dot in status color, throttled)
  const showToast = useCallback((item: AlertItem) => {
    const now = Date.now();
    const throttleMs = 4000;
    if (now - lastToastTimeRef.current < throttleMs) return;
    lastToastTimeRef.current = now;

    const color = THEME_COLORS[item.level];
    const distKm = (item.distanceM / 1000).toFixed(1);
    const etaMin = Math.ceil(item.etaSec / 60);

    toast.custom(
      (t) => (
        <div
          className="w-[320px] bg-[#0B0F10] border border-[#233238] shadow-lg rounded-md overflow-hidden"
          style={{ borderLeft: `4px solid ${color}` }}
        >
          <div className="p-3">
            <div className="flex items-start gap-2 mb-2">
              <div
                className="w-2 h-2 rounded-full mt-1 flex-shrink-0"
                style={{ backgroundColor: color }}
              />
              <div className="flex-1">
                <div className="text-white font-semibold text-sm font-mono-tactical">
                  {item.level === "critical"
                    ? "🔴 CRITICAL THREAT"
                    : item.level === "warning"
                      ? "🟠 WARNING"
                      : "🟡 INFO"}
                </div>
                <div className="text-gray-300 text-xs mt-1">
                  Drone <strong>{item.droneId.toUpperCase()}</strong> near{" "}
                  <strong>{item.baseName}</strong>
                </div>
                <div className="text-gray-400 text-xs mt-1">
                  {distKm} km · {item.speedKmh.toFixed(0)} km/h · Alt {Math.round(item.altM)} m
                  {etaMin > 0 && ` · ETA ~${etaMin} min`}
                </div>
              </div>
            </div>
            <div className="flex gap-2 mt-2">
              <button
                onClick={() => {
                  setCurrentAlert(item);
                  toast.dismiss(t);
                }}
                className="flex-1 px-2 py-1 bg-white/10 hover:bg-white/20 text-white text-xs font-mono-tactical rounded transition-colors"
              >
                VIEW
              </button>
              <button
                onClick={() => {
                  acknowledgeAlert(item.id);
                  toast.dismiss(t);
                }}
                className="flex-1 px-2 py-1 bg-white/10 hover:bg-white/20 text-white text-xs font-mono-tactical rounded transition-colors"
              >
                ACK
              </button>
            </div>
          </div>
        </div>
      ),
      { id: item.id, duration: 5000 },
    );
  }, []);

  const acknowledgeAlert = useCallback((id: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)),
    );
    setAlertHistory((prev) =>
      prev.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)),
    );
    if (currentAlert?.id === id) {
      setCurrentAlert((c) => (c ? { ...c, acknowledged: true } : null));
    }
  }, [currentAlert]);

  const openPanel = useCallback((alert: AlertItem) => {
    setCurrentAlert(alert);
  }, []);

  const closePanel = useCallback(() => {
    setCurrentAlert(null);
  }, []);

  const clearAllAlerts = useCallback(() => {
    // Acknowledge all current alerts (clears them from map)
    setAlerts((prev) => prev.map((a) => ({ ...a, acknowledged: true })));
    setAlertHistory((prev) => prev.map((a) => ({ ...a, acknowledged: true })));
    setCurrentAlert(null);
    toast("All alerts cleared", { duration: 2000 });
  }, []);

  // Process detections → alerts
  useEffect(() => {
    if (!friendlyAreas.length) return;

    const detections = Object.values(latestByDrone);

    const newAlerts: AlertItem[] = [];

    // Confidence threshold filter (default 0.5 = 50%)
    const minConfidence = Number(process.env.NEXT_PUBLIC_ALERT_MIN_CONFIDENCE ?? 0.5);

    for (const detection of detections) {
      // Skip low confidence detections (false positives)
      if (detection.confidence < minConfidence) continue;

      const nearest = findNearestBase(detection, friendlyAreas);
      if (!nearest) continue;

      const candidate = buildAlertItem(detection, nearest);
      // Only alert within info threshold
      const infoThreshold = Number(process.env.NEXT_PUBLIC_ALERT_DISTANCE_INFO_M ?? 5000);
      if (candidate.distanceM > infoThreshold) continue;

      newAlerts.push(candidate);
    }

    setAlerts((prevAlerts) => {
      const merged: AlertItem[] = [];
      const existing = new Map(prevAlerts.map((a) => [a.id, a]));
      
      // Get current drone IDs that are still being detected
      const activeDroneIds = new Set(Object.keys(latestByDrone));

      for (const candidate of newAlerts) {
        const prev = existing.get(candidate.id);
        if (prev && shouldMergeAlert(prev, candidate)) {
          // Merge: update existing, preserve acknowledged
          merged.push({ ...candidate, acknowledged: prev.acknowledged, lastUpdated: Date.now() });
          existing.delete(candidate.id);
        } else {
          // New alert
          merged.push(candidate);
          // Play sound + toast only for new
          if (!prev) {
            playSound();
            showToast(candidate);
            // Add to history
            setAlertHistory((h) => {
              const exists = h.find((x) => x.id === candidate.id);
              if (exists) return h;
              return [candidate, ...h].slice(0, 50);
            });
          }
        }
      }

      // Only keep old alerts if the drone is still active AND fresh
      // This ensures alerts disappear when drone detection stops or becomes stale
      for (const [, old] of existing) {
        if (!old.acknowledged && activeDroneIds.has(old.droneId)) {
          // Check if the detection is still fresh
          const detection = latestByDrone[old.droneId];
          if (detection) {
            const freshness = getDetectionFreshness(detection, now);
            // Only keep if not lost
            if (!freshness.isLost) {
              merged.push(old);
            }
          }
        }
      }

      return merged;
    });
  }, [latestByDrone, friendlyAreas, playSound, showToast, now]);

  const value = useMemo(
    () => ({
      alerts,
      currentAlert,
      openPanel,
      closePanel,
      acknowledgeAlert,
      clearAllAlerts,
      alertHistory,
    }),
    [alerts, currentAlert, openPanel, closePanel, acknowledgeAlert, clearAllAlerts, alertHistory],
  );

  return <AlertContext.Provider value={value}>{children}</AlertContext.Provider>;
};

export const useAlerts = () => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error("useAlerts must be used inside AlertProvider");
  }
  return context;
};

