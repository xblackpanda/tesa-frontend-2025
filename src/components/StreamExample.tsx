'use client'

/**
 * Example component showing how to use the new WebSocket stream components.
 * 
 * This demonstrates:
 * - StreamGrid: Shows video frames per source_id
 * - DroneStateMap: Shows drone positions and states
 * 
 * Usage:
 * ```tsx
 * <StreamExample />
 * ```
 */
import { StreamGrid } from './StreamGrid';
import { DroneStateMap } from './DroneStateMap';

export function StreamExample() {
  const wsUrl = process.env.NEXT_PUBLIC_WS_URL;

  return (
    <div className="space-y-6 p-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-mono-tactical font-bold">WebSocket Stream Demo</h1>
        <p className="text-sm text-muted-foreground">
          This page shows the new 2-message WebSocket protocol support.
        </p>
        {!wsUrl && (
          <div className="text-xs text-yellow-400 font-mono-tactical">
            ⚠️ Set NEXT_PUBLIC_WS_URL in .env.local to enable live streams
          </div>
        )}
      </div>

      {/* Stream Grid - shows frames per source */}
      <div className="space-y-2">
        <h2 className="text-lg font-mono-tactical font-semibold">Video Streams</h2>
        <StreamGrid wsUrl={wsUrl} />
      </div>

      {/* Drone State Map - shows drone positions */}
      <div className="space-y-2">
        <h2 className="text-lg font-mono-tactical font-semibold">Drone States</h2>
        <DroneStateMap wsUrl={wsUrl} />
      </div>
    </div>
  );
}

