'use client'

import dynamic from "next/dynamic";
const TacticalMap = dynamic(() => import("./TacticalMapClient"), { ssr: false });
const MiniMap = dynamic(() => import("./MiniMap"), { ssr: false });
import { UnitRoster } from "@/components/UnitRoster";
import { TopStatusBar } from "@/components/TopStatusBar";
import { LiveFeed } from "@/components/LiveFeed";
import AreasPanel from "@/components/AreasPanel";
import WaypointPanel from "@/components/WaypointPanel";
import { useWaypoints } from "@/providers/waypoint-provider";
import { sendDroneMove } from "@/lib/api/drones";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMapStyle } from "@/providers/map-style-provider";
import { useDetectionStream } from "@/providers/detection-provider";
import { useMemo, useState, useRef } from "react";
import { useNow } from "@/hooks/use-now";
import { getDetectionFreshness } from "@/lib/detection-freshness";
import { RotateCcw, Focus, ArrowLeftRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/sonner";

const IndexPage = () => {
  const router = useRouter();
  const { is3DEnabled, setPitch, setBearing, setIs3DEnabled, styleUrl } = useMapStyle();
  const { latestByDrone } = useDetectionStream();
  const now = useNow();
  const [focusedDroneId, setFocusedDroneId] = useState<string | null>(null);
  const mapResetRef = useRef<(() => void) | null>(null);
  const [focusedArea, setFocusedArea] = useState<{ lat: number; lon: number } | null>(null);
  const [isAutoFocusEnabled, setIsAutoFocusEnabled] = useState(true);
  const [lastClickedDroneId, setLastClickedDroneId] = useState<string | null>(null);
  const [miniFollowEnabled, setMiniFollowEnabled] = useState(true);
  const [miniFixedDroneId, setMiniFixedDroneId] = useState<string | null>("007");
  const [isSwapped, setIsSwapped] = useState(false);
  const [rightPanelTab, setRightPanelTab] = useState<"areas" | "waypoints">("areas");
  const [selectedDroneForWaypoint, setSelectedDroneForWaypoint] = useState<string | null>(null);
  const { waypoints, addWaypoint } = useWaypoints();
  
  // Touch swipe handling
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  // Minimum swipe distance (in px)
  const minSwipeDistance = 50;

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > minSwipeDistance;
    
    if (isLeftSwipe) {
      // Swipe left -> go to history
      router.push('/history');
    }
    
    setTouchStart(null);
    setTouchEnd(null);
  };
  
  // Get center coordinates
  const detections = useMemo(
    () =>
      Object.values(latestByDrone).filter(
        (detection) => !getDetectionFreshness(detection, now).isLost,
      ),
    [latestByDrone, now],
  );

  const center = detections.length
    ? {
        lng: detections.reduce((sum, detection) => sum + detection.longitude, 0) /
          detections.length,
        lat: detections.reduce((sum, detection) => sum + detection.latitude, 0) /
          detections.length,
      }
    : { lng: 100.5018, lat: 13.7563 };

  const [mainView, setMainView] = useState({ lng: center.lng, lat: center.lat, zoom: 13 });
  const [miniView, setMiniView] = useState({ lng: center.lng, lat: center.lat, zoom: 11 });

  // Handle drone click from sidebar
  const handleDroneClick = (droneId: string) => {
    // If in waypoint mode and clicking on waypoint tab, select drone for waypoint
    if (rightPanelTab === "waypoints") {
      setSelectedDroneForWaypoint(droneId);
      setFocusedDroneId(droneId);
      setFocusedArea(null);
      setIsAutoFocusEnabled(false);
    } else {
      setFocusedDroneId(droneId);
      setFocusedArea(null);
      setIsAutoFocusEnabled(false);
    }
    setLastClickedDroneId(droneId);
  };

  // Handle area click from sidebar
  const handleAreaClick = (_area: any, center: { lat: number; lon: number }) => {
    setFocusedArea(center);
    setFocusedDroneId(null);
    setIsAutoFocusEnabled(false); // Turn off auto-focus when selecting area
  };

  // Toggle auto-focus
  const handleToggleAutoFocus = () => {
    setIsAutoFocusEnabled((prev) => {
      const newValue = !prev;
      if (newValue) {
        // When turning auto-focus ON, clear any selected drone or area
        setFocusedDroneId(null);
        setFocusedArea(null);
      }
      return newValue;
    });
  };

  // Reset map view function
  const handleResetMap = () => {
    // Reset pitch and bearing to 0
    setPitch(0);
    setBearing(0);
    // Disable 3D mode
    setIs3DEnabled(false);
    // Turn off auto-focus
    setIsAutoFocusEnabled(false);
    // Clear focused drone and area
    setFocusedDroneId(null);
    setFocusedArea(null);
    // Zoom out from current position
    if (mapResetRef.current) {
      mapResetRef.current();
    }
  };

  return (
    <div 
      className="h-screen w-screen overflow-hidden bg-background flex flex-col"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {/* Top Status Bar */}
      <TopStatusBar />

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - Unit Roster with Detection Data */}
        <div className="w-64 flex-shrink-0 flex flex-col">
          <UnitRoster onDroneClick={handleDroneClick} />
          
          {/* Waypoint Panel in Left Sidebar */}
          <div className="border-t border-sidebar-border flex-1 flex flex-col min-h-0">
            <WaypointPanel
              selectedDroneId={selectedDroneForWaypoint}
              onWaypointClick={(wp) => {
                setFocusedArea({ lat: wp.lat, lon: wp.lon });
                setFocusedDroneId(null);
                setIsAutoFocusEnabled(false);
              }}
            />
          </div>
        </div>

        {/* Center - Tactical Map */}
        <div className="flex-1 relative">
          {!isSwapped ? (
            <TacticalMap 
              focusedDroneId={focusedDroneId} 
              onResetRef={mapResetRef} 
              focusedArea={focusedArea}
              isAutoFocusEnabled={isAutoFocusEnabled}
              onDroneClick={handleDroneClick}
              initialView={mainView}
              onViewChange={setMainView}
              selectedDroneForWaypoint={selectedDroneForWaypoint}
              onWaypointConfirm={async (wp) => {
                // Add waypoint immediately without confirmation dialog
                const currentCount = waypoints.length;
                const markerName = `Marker ${currentCount + 1}`;
                addWaypoint({
                  name: markerName,
                  lat: wp.lat,
                  lon: wp.lon,
                  alt: wp.alt,
                });
                
                // Send to backend
                try {
                  const speedMS = 5;
                  await sendDroneMove(selectedDroneForWaypoint!, {
                    lat: wp.lat,
                    lon: wp.lon,
                    alt_m: wp.alt,
                    speed_m_s: speedMS,
                  });
                  toast.success(`เพิ่ม Waypoint #${currentCount + 1} สำเร็จ`);
                } catch (error: any) {
                  console.error("Error sending waypoint:", error);
                  toast.success(`เพิ่ม Waypoint #${currentCount + 1} สำเร็จ (ส่งไปยังโดรนล้มเหลว)`);
                }
              }}
              onWaypointCancel={() => {
                setSelectedDroneForWaypoint(null);
              }}
            />
          ) : (
            <div className="w-full h-full">
              <MiniMap
                initialView={miniView}
                onViewChange={setMiniView}
                followEnabled={miniFollowEnabled}
                fixedDroneId={miniFixedDroneId}
                fallbackDroneId={lastClickedDroneId}
                styleUrl={styleUrl}
              />
            </div>
          )}

          {/* Bottom right - Status Indicator */}
          <LiveFeed />

          {/* Bottom left buttons */}
          <div className="absolute bottom-6 left-6 flex items-center gap-2">
            {/* SWAP button */}
            <button
              onClick={() => setIsSwapped(v => !v)}
              className="h-10 px-4 rounded bg-card/80 backdrop-blur border border-tactical-grid hover:border-primary text-xs font-mono-tactical text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5"
              title="Swap big/mini maps"
            >
              <ArrowLeftRight className="w-4 h-4" />
              SWAP
            </button>

            {/* Auto-focus toggle button */}
            <button
              onClick={handleToggleAutoFocus}
              className={`w-10 h-10 rounded-full backdrop-blur border transition-colors flex items-center justify-center ${
                isAutoFocusEnabled
                  ? 'bg-primary/20 border-primary text-primary'
                  : 'bg-card/80 border-tactical-grid text-muted-foreground hover:text-primary hover:border-primary'
              }`}
              title={isAutoFocusEnabled ? "Auto-focus: ON (click to turn off)" : "Auto-focus: OFF (click to turn on)"}
            >
              <Focus className="w-4 h-4" />
            </button>

            {/* Reset button */}
            <button
              onClick={handleResetMap}
              className="w-10 h-10 rounded-full bg-card/80 backdrop-blur border border-tactical-grid hover:border-primary transition-colors flex items-center justify-center text-muted-foreground hover:text-primary"
              title="Reset map view"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right Window - Areas/Waypoints dashboard with tabs */}
        <div className="w-64 flex-shrink-0 bg-sidebar/95 backdrop-blur border-l border-sidebar-border flex flex-col">
          {/* Tabs - Full Width */}
          <div className="flex border-b border-sidebar-border">
            <button
              onClick={() => setRightPanelTab("areas")}
              className={`flex-1 px-3 py-2 text-xs font-mono-tactical transition-colors ${
                rightPanelTab === "areas"
                  ? "bg-primary/20 text-primary border-b-2 border-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/40"
              }`}
            >
              AREAS
            </button>
            <button
              onClick={() => setRightPanelTab("waypoints")}
              className={`flex-1 px-3 py-2 text-xs font-mono-tactical transition-colors ${
                rightPanelTab === "waypoints"
                  ? "bg-primary/20 text-primary border-b-2 border-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/40"
              }`}
            >
              WAYPOINTS
            </button>
          </div>

          {/* Tab Content */}
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {rightPanelTab === "areas" ? (
              <div className="flex-1 overflow-hidden">
                <AreasPanel onAreaClick={handleAreaClick} />
              </div>
            ) : (
              <div className="flex-1 overflow-hidden">
                <WaypointPanel
                  selectedDroneId={selectedDroneForWaypoint}
                  onWaypointClick={(wp) => {
                    setFocusedArea({ lat: wp.lat, lon: wp.lon });
                    setFocusedDroneId(null);
                    setIsAutoFocusEnabled(false);
                  }}
                />
              </div>
            )}
          </div>
          
          {/* Mini-map controls and container */}
          <div className="border-t border-sidebar-border p-3 space-y-3">
            <div className="flex items-center gap-2">
              <input
                value={miniFixedDroneId ?? ''}
                onChange={(e) => setMiniFixedDroneId(e.target.value || null)}
                placeholder="Fixed DRONE ID"
                className="flex-1 h-8 px-2 bg-card/80 border border-tactical-grid text-xs font-mono-tactical text-foreground rounded"
              />
              <label className="flex items-center gap-1 text-[11px] font-mono-tactical text-muted-foreground whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={miniFollowEnabled}
                  onChange={(e) => setMiniFollowEnabled(e.target.checked)}
                  className="w-3 h-3"
                />
                FOLLOW
              </label>
            </div>

            {/* The sidebar map area */}
            <div className="h-52 rounded overflow-hidden border border-sidebar-border">
              {!isSwapped ? (
                <MiniMap
                  initialView={miniView}
                  onViewChange={setMiniView}
                  followEnabled={miniFollowEnabled}
                  fixedDroneId={miniFixedDroneId}
                  fallbackDroneId={lastClickedDroneId}
                  styleUrl={styleUrl}
                />
              ) : (
                <TacticalMap
                  focusedDroneId={null}
                  onResetRef={undefined}
                  focusedArea={null}
                  isAutoFocusEnabled={false}
                  onDroneClick={handleDroneClick}
                  initialView={mainView}
                  onViewChange={setMainView}
                />
              )}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};

export default IndexPage;
