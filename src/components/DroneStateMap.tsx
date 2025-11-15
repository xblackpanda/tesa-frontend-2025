'use client'

import { useMemo } from 'react';
import { useWsStream } from '@/hooks/use-ws-stream';
import type { DroneState } from '@/types/stream';

interface DroneStateMapProps {
  wsUrl?: string;
}

export function DroneStateMap({ wsUrl }: DroneStateMapProps) {
  const { droneStates, status } = useWsStream(wsUrl);

  // Convert Map to array for rendering
  const drones = useMemo(() => {
    return Array.from(droneStates.values());
  }, [droneStates]);

  if (drones.length === 0) {
    return (
      <div className="p-4 border border-tactical-grid bg-card/80 backdrop-blur">
        <div className="text-sm font-mono-tactical text-muted-foreground">
          {status === 'connecting' ? 'CONNECTING...' : 
           status === 'error' ? 'CONNECTION ERROR' : 
           'NO DRONE STATES'}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 border border-tactical-grid bg-card/80 backdrop-blur">
      <div className="mb-4">
        <div className="text-xs font-mono-tactical text-muted-foreground mb-1">
          DRONE STATES: {status.toUpperCase()}
        </div>
        <div className="text-xs font-mono-tactical text-muted-foreground">
          ACTIVE DRONES: {drones.length}
        </div>
      </div>
      
      {/* Simple map placeholder - grid of drone cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {drones.map((drone) => (
          <DroneStateCard key={drone.droneId} drone={drone} />
        ))}
      </div>
      
      {/* Simple coordinate map visualization */}
      <div className="mt-4 p-3 bg-black/50 border border-tactical-grid">
        <div className="text-xs font-mono-tactical text-muted-foreground mb-2">
          COORDINATE MAP (PLACEHOLDER)
        </div>
        <div className="relative w-full h-64 bg-background/20 border border-tactical-grid overflow-hidden">
          {/* Render drones as points on a simple coordinate plane */}
          {drones.map((drone) => {
            // Normalize coordinates to 0-100% for display
            // This is a placeholder - in real implementation, you'd use proper map projection
            const minLat = Math.min(...drones.map(d => d.lat));
            const maxLat = Math.max(...drones.map(d => d.lat));
            const minLon = Math.min(...drones.map(d => d.lon));
            const maxLon = Math.max(...drones.map(d => d.lon));
            
            const latRange = maxLat - minLat || 0.01;
            const lonRange = maxLon - minLon || 0.01;
            
            const x = ((drone.lon - minLon) / lonRange) * 100;
            const y = 100 - ((drone.lat - minLat) / latRange) * 100; // Invert Y for screen coordinates
            
            return (
              <div
                key={drone.droneId}
                className="absolute w-3 h-3 rounded-full bg-primary border border-white/60 shadow-lg"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                title={`${drone.droneId}: ${drone.lat.toFixed(4)}, ${drone.lon.toFixed(4)}`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface DroneStateCardProps {
  drone: DroneState;
}

function DroneStateCard({ drone }: DroneStateCardProps) {
  return (
    <div className="border border-tactical-grid bg-background/50 p-3 space-y-2">
      <div className="text-xs font-mono-tactical font-semibold text-primary">
        {drone.droneId.toUpperCase()}
      </div>
      
      <div className="text-[10px] font-mono-tactical text-muted-foreground space-y-1">
        <div>
          Position: {drone.lat.toFixed(6)}, {drone.lon.toFixed(6)}
        </div>
        {drone.alt_m !== undefined && (
          <div>Altitude: {drone.alt_m.toFixed(1)} m</div>
        )}
        {drone.heading_deg !== undefined && (
          <div>Heading: {drone.heading_deg.toFixed(1)}°</div>
        )}
        {drone.battery_pct !== undefined && (
          <div>Battery: {drone.battery_pct.toFixed(0)}%</div>
        )}
        {drone.signal_ok !== undefined && (
          <div className={drone.signal_ok ? 'text-green-400' : 'text-red-400'}>
            Signal: {drone.signal_ok ? 'OK' : 'LOST'}
          </div>
        )}
        {drone.signal_loss_prob !== undefined && (
          <div>Signal Loss Prob: {(drone.signal_loss_prob * 100).toFixed(1)}%</div>
        )}
        <div>Time: {new Date(drone.ts).toLocaleTimeString()}</div>
      </div>
    </div>
  );
}

