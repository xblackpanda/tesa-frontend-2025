'use client'

import { useAlerts } from "@/providers/alert-provider";
import { THEME_COLORS } from "@/lib/alertLogic";
import { X } from "lucide-react";

/**
 * AlertPanel: right-side slide-over with alert details and acknowledge button
 */
export const AlertPanel = () => {
  const { currentAlert, closePanel, acknowledgeAlert } = useAlerts();

  if (!currentAlert) return null;

  const color = THEME_COLORS[currentAlert.level];
  const distKm = (currentAlert.distanceM / 1000).toFixed(2);
  const etaMin = Math.ceil(currentAlert.etaSec / 60);

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none"
      onClick={closePanel}
    >
      <div
        className="absolute top-0 right-0 h-full w-80 bg-[#0B0F10] border-l border-[#233238] shadow-2xl pointer-events-auto overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
        style={{ borderLeft: `4px solid ${color}` }}
      >
        <div className="p-4">
          {/* Header */}
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: color }}
              />
              <h2 className="text-white font-semibold text-base font-mono-tactical">
                {currentAlert.level === "critical"
                  ? "CRITICAL THREAT"
                  : currentAlert.level === "warning"
                    ? "WARNING"
                    : "INFO"}
              </h2>
            </div>
            <button
              onClick={closePanel}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Details */}
          <div className="space-y-3 text-sm font-mono-tactical">
            <div>
              <div className="text-gray-400 text-xs mb-1">DRONE ID</div>
              <div className="text-white">{currentAlert.droneId.toUpperCase()}</div>
            </div>

            <div>
              <div className="text-gray-400 text-xs mb-1">NEAREST BASE</div>
              <div className="text-white">{currentAlert.baseName}</div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-gray-400 text-xs mb-1">DISTANCE</div>
                <div className="text-white">{distKm} km</div>
              </div>
              <div>
                <div className="text-gray-400 text-xs mb-1">ETA</div>
                <div className="text-white">
                  {etaMin > 0 ? `~${etaMin} min` : "N/A"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-gray-400 text-xs mb-1">SPEED</div>
                <div className="text-white">{currentAlert.speedKmh.toFixed(0)} km/h</div>
              </div>
              <div>
                <div className="text-gray-400 text-xs mb-1">ALTITUDE</div>
                <div className="text-white">{Math.round(currentAlert.altM)} m</div>
              </div>
            </div>

            <div>
              <div className="text-gray-400 text-xs mb-1">DRONE POSITION</div>
              <div className="text-white text-xs">
                {currentAlert.droneLatLon.lat.toFixed(5)}, {currentAlert.droneLatLon.lon.toFixed(5)}
              </div>
            </div>

            <div>
              <div className="text-gray-400 text-xs mb-1">BASE POSITION</div>
              <div className="text-white text-xs">
                {currentAlert.baseLatLon.lat.toFixed(5)}, {currentAlert.baseLatLon.lon.toFixed(5)}
              </div>
            </div>

            <div>
              <div className="text-gray-400 text-xs mb-1">TIMESTAMP</div>
              <div className="text-white text-xs">
                {new Date(currentAlert.timestamp).toLocaleString()}
              </div>
            </div>

            <div>
              <div className="text-gray-400 text-xs mb-1">STATUS</div>
              <div className="text-white">
                {currentAlert.acknowledged ? (
                  <span className="text-green-400">✓ ACKNOWLEDGED</span>
                ) : (
                  <span className="text-yellow-400">⚠ PENDING</span>
                )}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6 space-y-2">
            {!currentAlert.acknowledged && (
              <button
                onClick={() => {
                  acknowledgeAlert(currentAlert.id);
                  closePanel();
                }}
                className="w-full px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-sm font-mono-tactical rounded transition-colors"
              >
                ACKNOWLEDGE
              </button>
            )}
            <button
              onClick={closePanel}
              className="w-full px-4 py-2 bg-white/5 hover:bg-white/10 text-gray-300 text-sm font-mono-tactical rounded transition-colors"
            >
              CLOSE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

