'use client'

import { Wifi, Radio, Clock, Layers, History, Inbox } from "lucide-react";
import { useDetectionStream } from "@/providers/detection-provider";
import type { StreamStatus } from "@/types/detection";
import { useMapStyle } from "@/providers/map-style-provider";
import { useAlerts } from "@/providers/alert-provider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { useRouter } from "next/navigation";
import { THEME_COLORS } from "@/lib/alertLogic";
import { useMemo, useState, useEffect } from "react";

const connectionCopy: Record<
  StreamStatus,
  { badge: string; color: string; detail: string }
> = {
  live: { badge: "ACTIVE", color: "bg-success", detail: "LIVE LINK" },
  connecting: { badge: "SYNC", color: "bg-warning", detail: "HANDSHAKE" },
  error: { badge: "ERROR", color: "bg-alert", detail: "RETRYING" },
  unavailable: {
    badge: "OFFLINE",
    color: "bg-muted-foreground",
    detail: "SET NEXT_PUBLIC_WS_URL",
  },
};

export const TopStatusBar = () => {
  const router = useRouter();
  const { status, latestByDrone } = useDetectionStream();
  const meta = connectionCopy[status] ?? connectionCopy.unavailable;
  const { styleUrl, setStyleUrl, is3DEnabled, setIs3DEnabled, pitch, setPitch, bearing, setBearing } = useMapStyle();
  const { alertHistory, openPanel } = useAlerts();
  const [currentTime, setCurrentTime] = useState(Date.now());

  // Update current time every second
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Check if backend is sending data (within 8 seconds)
  const isOnline = useMemo(() => {
    const detections = Object.values(latestByDrone);
    if (detections.length === 0) return false;
    
    // Find the most recent detection timestamp
    const latestTimestamp = Math.max(
      ...detections.map(d => new Date(d.timestamp).getTime())
    );
    
    // Check if data was received within last 8 seconds
    const timeSinceLastData = currentTime - latestTimestamp;
    return timeSinceLastData <= 8000; // 8 seconds
  }, [latestByDrone, currentTime]);

  // Determine status badge and color based on online/offline
  const connectionStatus = useMemo(() => {
    if (isOnline) {
      return { badge: "ONLINE", color: "bg-success", detail: "LIVE LINK" };
    } else {
      return { badge: "OFFLINE", color: "bg-muted-foreground", detail: "NO DATA" };
    }
  }, [isOnline]);

  const styles: { label: string; url: string }[] = [
    { label: "Streets", url: "mapbox://styles/mapbox/streets-v12" },
    { label: "Dark", url: "mapbox://styles/mapbox/dark-v11" },
    { label: "Light", url: "mapbox://styles/mapbox/light-v11" },
    { label: "Outdoors", url: "mapbox://styles/mapbox/outdoors-v12" },
    { label: "Satellite", url: "mapbox://styles/mapbox/satellite-v9" },
    { label: "Satellite Streets", url: "mapbox://styles/mapbox/satellite-streets-v12" },
    { label: "Navigation Day", url: "mapbox://styles/mapbox/navigation-day-v1" },
    { label: "Navigation Night", url: "mapbox://styles/mapbox/navigation-night-v1" },
  ];
  const current = styles.find((s) => s.url === styleUrl)?.label ?? "Map Style";

  return (
    <div className="h-16 bg-card/80 backdrop-blur border-b border-border flex items-center justify-between px-6">
      {/* Left section - Logo and Mission info */}
      <div className="flex items-center gap-8">
        <div className="flex items-center gap-3">
          <img 
            src="/logo/Gemini_Generated_Image_f00do5f00do5f00d-removebg-preview.png" 
            alt="Deadline Conqueror Logo" 
            className="h-10 w-10 object-contain"
          />
          <div className="flex flex-col">
            <span className="text-sm font-bold text-primary font-mono-tactical">DEADLINE</span>
            <span className="text-xs font-bold text-foreground font-mono-tactical">CONQUEROR</span>
          </div>
        </div>
        <div className="h-8 w-px bg-border" />
        <div>
          <div className="text-xs text-muted-foreground font-mono-tactical">
            MISSION: <span className="text-primary">ACE</span>
          </div>
          <div className="text-xs text-muted-foreground font-mono-tactical">
            PROJECT: <span className="text-foreground">SELECT</span>
          </div>
        </div>
        <div className="h-8 w-px bg-border" />
        <div className="text-xs text-muted-foreground font-mono-tactical">
          VIEW: <span className="text-foreground">WINDOW</span>
        </div>
      </div>

      {/* Center - Status indicators */}
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${connectionStatus.color} animate-pulse`} />
          <span className="text-xs font-mono-tactical text-muted-foreground uppercase tracking-wide">
            SIGNAL STATUS: {connectionStatus.badge}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Wifi className={`w-4 h-4 ${isOnline ? 'text-primary' : 'text-muted-foreground'}`} />
          <Radio className="w-4 h-4 text-muted-foreground" />
          <Clock className="w-4 h-4 text-muted-foreground" />
        </div>
      </div>

      {/* Right section - Metrics */}
      <div className="flex items-center gap-6">
        <div>
          <div className="text-xs text-muted-foreground font-mono-tactical">
            M <span className="text-foreground">01 MISSION</span>
          </div>
          <div className="text-xs text-muted-foreground font-mono-tactical">
            LINK: <span className="text-primary">{connectionStatus.detail}</span>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push('/history')}
          className="h-8 px-3 gap-2"
        >
          <History className="w-4 h-4" />
          <span className="text-xs font-mono-tactical">HISTORY</span>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-8 px-3 gap-2">
              <Layers className="w-4 h-4" />
              <span className="text-xs font-mono-tactical">{current}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuLabel className="font-mono-tactical text-xs text-muted-foreground">
              Map style
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {styles.map((s) => (
              <DropdownMenuItem
                key={s.url}
                onClick={() => setStyleUrl(s.url)}
                className="font-mono-tactical text-sm"
              >
                {s.label}
              </DropdownMenuItem>
            ))}
            
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="font-mono-tactical text-xs text-muted-foreground">
              3D Settings
            </DropdownMenuLabel>
            <div className="px-2 py-2 space-y-4">
              {/* 3D Toggle */}
              <div className="flex items-center justify-between">
                <Label htmlFor="3d-mode" className="text-sm font-mono-tactical">
                  3D Mode
                </Label>
                <Switch
                  id="3d-mode"
                  checked={is3DEnabled}
                  onCheckedChange={setIs3DEnabled}
                />
              </div>
              
              {/* Pitch Slider */}
              {is3DEnabled && (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-mono-tactical text-muted-foreground">
                        Tilt (Pitch)
                      </Label>
                      <span className="text-xs font-mono-tactical text-muted-foreground">
                        {pitch}°
                      </span>
                    </div>
                    <Slider
                      value={[pitch]}
                      onValueChange={(v) => setPitch(v[0])}
                      min={0}
                      max={60}
                      step={1}
                      className="w-full"
                    />
                  </div>
                  
                  {/* Bearing Slider */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-mono-tactical text-muted-foreground">
                        Rotate (Bearing)
                      </Label>
                      <span className="text-xs font-mono-tactical text-muted-foreground">
                        {bearing}°
                      </span>
                    </div>
                    <Slider
                      value={[bearing]}
                      onValueChange={(v) => setBearing(v[0])}
                      min={0}
                      max={360}
                      step={1}
                      className="w-full"
                    />
                  </div>
                </>
              )}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <div className="px-4 py-1 border border-primary bg-primary/10 rounded relative">
              <span className="text-sm font-mono-tactical text-primary font-bold flex items-center gap-2">
                <Inbox className="w-4 h-4" />
                INBOX
              </span>
              {alertHistory.length > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-primary text-[10px] font-mono-tactical text-primary-foreground flex items-center justify-center">
                  {alertHistory.length > 99 ? '99+' : alertHistory.length}
                </span>
              )}
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent 
            align="end" 
            side="top"
            sideOffset={8}
            className="w-96 !max-h-[calc(100vh-120px)] overflow-y-auto"
          >
            <DropdownMenuLabel className="font-mono-tactical text-xs text-muted-foreground">
              ALERT HISTORY ({alertHistory.length})
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {alertHistory.length === 0 ? (
              <div className="px-2 py-8 text-center text-xs text-muted-foreground font-mono-tactical">
                No alerts yet
              </div>
            ) : (
              <div className="space-y-1">
                {alertHistory.map((alert) => {
                  const color = THEME_COLORS[alert.level];
                  const distKm = (alert.distanceM / 1000).toFixed(1);
                  const etaMin = Math.ceil(alert.etaSec / 60);
                  return (
                    <DropdownMenuItem
                      key={alert.id}
                      onClick={() => openPanel(alert)}
                      className="p-3 cursor-pointer hover:bg-accent/50"
                    >
                      <div className="flex items-start gap-2 w-full">
                        <div
                          className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-mono-tactical font-semibold text-foreground">
                              {alert.level === "critical" ? "🔴 CRITICAL" : alert.level === "warning" ? "🟠 WARNING" : "🟡 INFO"}
                            </span>
                            {alert.acknowledged && (
                              <span className="text-[10px] text-green-400 font-mono-tactical">✓ ACK</span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono-tactical text-muted-foreground">
                            Drone <strong>{alert.droneId.toUpperCase()}</strong> near <strong>{alert.baseName}</strong>
                          </div>
                          <div className="text-[10px] font-mono-tactical text-muted-foreground mt-0.5">
                            {distKm} km · {alert.speedKmh.toFixed(0)} km/h · Alt {Math.round(alert.altM)} m
                            {etaMin > 0 && ` · ETA ~${etaMin} min`}
                          </div>
                          <div className="text-[9px] font-mono-tactical text-muted-foreground/70 mt-0.5">
                            {new Date(alert.timestamp).toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </DropdownMenuItem>
                  );
                })}
              </div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="text-sm font-mono-tactical">
          LAST: <span className="text-primary">01</span>
        </div>
      </div>
    </div>
  );
};
