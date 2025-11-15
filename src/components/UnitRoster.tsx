'use client'

import { useMemo } from "react";
import { User, Activity } from "lucide-react";
import { useDetectionStream } from "@/providers/detection-provider";
import { useNow } from "@/hooks/use-now";
import { getDetectionFreshness } from "@/lib/detection-freshness";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Unit {
  id: string;
  callsign: string;
  status: "active" | "standby" | "offline";
  role: string;
}

const units: Unit[] = [
  { id: "1", callsign: "SGT. RAMIREZ", status: "active", role: "SQUAD LEADER" },
  { id: "2", callsign: "LT. JACKSON", status: "active", role: "LT OFFICER" },
  { id: "3", callsign: "CPL. DELGADO", status: "standby", role: "CPL DELGADO" },
  { id: "4", callsign: "PVT. NAKATO", status: "active", role: "PVT. NAKATO" },
  { id: "5", callsign: "PFC. KOITA", status: "active", role: "P. KOITA" },
  { id: "6", callsign: "S. NKRUMA", status: "active", role: "S. NKRUMA" },
];

interface UnitRosterProps {
  onDroneClick?: (droneId: string) => void;
}

export const UnitRoster = ({ onDroneClick }: UnitRosterProps) => {
  const { latestByDrone } = useDetectionStream();
  const now = useNow();
  const currentDetections = useMemo(() => {
    return Object.values(latestByDrone)
      .map((detection) => ({
        detection,
        freshness: getDetectionFreshness(detection, now),
      }))
      .filter(({ freshness }) => !freshness.isLost)
      .sort(
        (a, b) =>
          (Date.parse(b.detection.timestamp) || 0) -
          (Date.parse(a.detection.timestamp) || 0),
      )
      .slice(0, 10);
  }, [latestByDrone, now]);

  // Calculate real stats from drone detections
  const stats = useMemo(() => {
    const allDrones = Object.values(latestByDrone);
    const activeDrones = allDrones.filter(detection => {
      const freshness = getDetectionFreshness(detection, now);
      return !freshness.isLost;
    });

    const totalDetected = activeDrones.length;
    const averageSpeed = activeDrones.length > 0
      ? activeDrones.reduce((sum, d) => sum + d.speed_mps, 0) / activeDrones.length
      : 0;

    // Get the most recent timestamp
    const latestTimestamp = activeDrones.length > 0
      ? activeDrones.reduce((latest, d) => {
          const dTime = new Date(d.timestamp).getTime();
          return dTime > latest ? dTime : latest;
        }, 0)
      : null;

    return {
      totalDetected,
      averageSpeed,
      latestTimestamp,
    };
  }, [latestByDrone, now]);
  const getStatusColor = (status: Unit["status"]) => {
    switch (status) {
      case "active":
        return "bg-success";
      case "standby":
        return "bg-warning";
      case "offline":
        return "bg-destructive";
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return "bg-success";
    if (confidence >= 0.5) return "bg-warning";
    return "bg-destructive";
  };

  return (
    <div className="h-full bg-sidebar/95 backdrop-blur border-r border-sidebar-border flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-sidebar-border flex-shrink-0">
        <div className="text-xs text-muted-foreground font-mono-tactical mb-1">
          DETECTION SYSTEM: ACTIVE
        </div>
        <div className="text-sm font-bold text-primary glow-tactical">
          DRONE MONITOR
        </div>
      </div>

      {/* Stats */}
      <div className="p-4 border-b border-sidebar-border flex-shrink-0">
        <div className="grid grid-cols-2 gap-4 mb-3">
          <div>
            <div className="text-2xl font-mono-tactical font-bold text-foreground">
              {stats.totalDetected.toString().padStart(2, '0')}
            </div>
            <div className="text-xs text-muted-foreground font-mono-tactical">
              DETECTED
            </div>
          </div>
          <div>
            <div className="text-2xl font-mono-tactical font-bold text-foreground">
              {stats.averageSpeed.toFixed(1)}<span className="text-muted-foreground text-base">m/s</span>
            </div>
            <div className="text-xs text-muted-foreground font-mono-tactical">
              AVG SPEED
            </div>
          </div>
        </div>
        {stats.latestTimestamp && (
          <div className="text-xs text-muted-foreground font-mono-tactical">
            LAST UPDATE: {new Date(stats.latestTimestamp).toLocaleTimeString()}
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="p-2 border-b border-sidebar-border space-y-1 flex-shrink-0">
        <button className="w-full px-3 py-2 text-left text-sm font-mono-tactical bg-sidebar-accent text-sidebar-accent-foreground rounded transition-colors">
          <User className="inline w-4 h-4 mr-2" />
          NAVIGATION
        </button>
      </div>

      {/* Detection Data List */}
      <div className="flex-shrink-0">
        <div className="p-2">
          <div className="text-xs text-muted-foreground font-mono-tactical px-2 py-2">
            DETECTIONS
          </div>
          <ScrollArea 
            className="relative"
            style={{ 
              height: '320px',
              maskImage: 'linear-gradient(to bottom, transparent, black 40px, black calc(100% - 40px), transparent)',
              WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 40px, black calc(100% - 40px), transparent)'
            }}
          >
            <div className="space-y-1 pr-1">
              {currentDetections.length > 0 ? (
                currentDetections.map(({ detection, freshness }) => (
                  <div
                    key={detection.drone_id}
                    onClick={() => onDroneClick?.(detection.drone_id)}
                    className="px-3 py-2 hover:bg-sidebar-accent rounded transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-2.5 h-2.5 rounded-full ${getConfidenceColor(detection.confidence)} ${freshness.isAlert ? 'animate-tactical-breath' : 'animate-pulse'}`}
                        />
                        <span className="text-sm font-mono-tactical uppercase text-foreground">
                          {detection.drone_id}
                        </span>
                      </div>
                      <Activity className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                    <div className="text-xs text-muted-foreground font-mono-tactical mt-1 ml-4">
                      LAT {detection.latitude.toFixed(4)} · LON {detection.longitude.toFixed(4)}
                    </div>
                    <div className="text-xs text-muted-foreground font-mono-tactical mt-0.5 ml-4">
                      ALT {Math.round(detection.altitude_m)}m · SPD {detection.speed_mps.toFixed(1)}m/s · CONF {(detection.confidence * 100).toFixed(0)}%
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-3 py-4 text-center text-xs text-muted-foreground font-mono-tactical">
                  Awaiting detections...
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
      </div>

      {/* Drone image at bottom */}
      <div className="p-6 border-t border-sidebar-border flex-shrink-0 flex items-center justify-center flex-1">
        <img 
          src="/drone/drone.png" 
          alt="Drone" 
          className="w-full h-full object-contain"
        />
      </div>
    </div>
  );
};
