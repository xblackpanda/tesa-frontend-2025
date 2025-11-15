'use client'

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { fetchDroneIds, fetchDronePath, type DronePathPoint } from '@/lib/api/detection-history';
import { TopStatusBar } from '@/components/TopStatusBar';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { useMapStyle } from '@/providers/map-style-provider';
import DroneAnalytics from '@/components/DroneAnalytics';

const DroneHistoryMap = dynamic(() => import('./DroneHistoryMap'), { ssr: false });

export default function DroneHistoryPage() {
  const router = useRouter();
  const { styleUrl } = useMapStyle();
  
  const [droneIds, setDroneIds] = useState<string[]>([]);
  const [selectedDroneId, setSelectedDroneId] = useState<string | null>(null);
  const [pathData, setPathData] = useState<DronePathPoint[]>([]);
  const [loadingIds, setLoadingIds] = useState(true);
  const [loadingPath, setLoadingPath] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    const isRightSwipe = distance < -minSwipeDistance;
    
    if (isRightSwipe) {
      // Swipe right -> go back to dashboard
      router.push('/');
    }
    
    setTouchStart(null);
    setTouchEnd(null);
  };

  // Load drone IDs on mount
  useEffect(() => {
    const loadDroneIds = async () => {
      setLoadingIds(true);
      setError(null);
      try {
        const ids = await fetchDroneIds();
        setDroneIds(ids);
      } catch (err) {
        const message = 'Could not load drone list';
        setError(message);
        toast.error(message);
      } finally {
        setLoadingIds(false);
      }
    };

    loadDroneIds();
  }, []);

  // Load path when drone is selected
  const handleSelectDrone = async (droneId: string) => {
    setSelectedDroneId(droneId);
    setLoadingPath(true);
    setError(null);
    
    try {
      const path = await fetchDronePath(droneId);
      setPathData(path);
      
      if (path.length === 0) {
        toast.info(`No path data for drone ${droneId}`);
      }
    } catch (err) {
      const message = `Could not load path for drone ${droneId}`;
      setError(message);
      toast.error(message);
      setPathData([]);
    } finally {
      setLoadingPath(false);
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
        {/* Left Sidebar - Drone List */}
        <div className="w-64 flex-shrink-0 bg-card/50 border-r border-border overflow-hidden flex flex-col max-h-full">
          <div className="p-4 border-b border-border">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-mono-tactical text-muted-foreground">
                DRONE HISTORY
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push('/')}
                className="h-7 w-7 p-0"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground font-mono-tactical">
              Pick a drone to see its path
            </p>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loadingIds ? (
              <div className="flex items-center justify-center p-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : error && droneIds.length === 0 ? (
              <div className="p-4 text-sm text-muted-foreground font-mono-tactical text-center">
                {error}
              </div>
            ) : droneIds.length === 0 ? (
              <div className="p-4 text-sm text-muted-foreground font-mono-tactical text-center">
                No drones found
              </div>
            ) : (
              <div className="p-2 space-y-1">
                {droneIds.map((droneId) => (
                  <button
                    key={droneId}
                    onClick={() => handleSelectDrone(droneId)}
                    className={`w-full text-left px-3 py-2 rounded text-sm font-mono-tactical transition-colors ${
                      selectedDroneId === droneId
                        ? 'bg-primary text-primary-foreground'
                        : 'hover:bg-accent hover:text-accent-foreground'
                    }`}
                    disabled={loadingPath}
                  >
                    {droneId}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Swipe hint */}
          <div className="p-3 border-t border-border bg-card/80">
            <p className="text-xs text-muted-foreground font-mono-tactical text-center">
              Swipe right to go back
            </p>
          </div>
        </div>

        {/* Middle - Map */}
        <div className="flex-1 relative">
          {loadingPath ? (
            <div className="w-full h-full flex items-center justify-center bg-black/60">
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <span className="text-sm font-mono-tactical text-muted-foreground">
                  Loading path...
                </span>
              </div>
            </div>
          ) : (
            <DroneHistoryMap pathData={pathData} styleUrl={styleUrl} />
          )}
        </div>

        {/* Right Sidebar - Analytics */}
        <div className="w-80 flex-shrink-0 bg-card/50 border-l border-border overflow-hidden flex flex-col">
          {selectedDroneId && pathData.length > 0 ? (
            <DroneAnalytics pathData={pathData} droneId={selectedDroneId} />
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-center">
              <div className="text-sm text-muted-foreground font-mono-tactical">
                Select a drone to see flight data
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

