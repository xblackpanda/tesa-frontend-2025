'use client'

import { useMemo } from 'react';
import type { DronePathPoint } from '@/lib/api/detection-history';
import { Activity, TrendingUp, Clock, Map } from 'lucide-react';

interface DroneAnalyticsProps {
  pathData: DronePathPoint[];
  droneId: string;
}

export default function DroneAnalytics({ pathData, droneId }: DroneAnalyticsProps) {
  const analytics = useMemo(() => {
    if (pathData.length === 0) {
      return null;
    }

    const speeds = pathData.map(p => p.speed_mps);
    const altitudes = pathData.map(p => p.altitude_m);
    
    // Speed stats
    const avgSpeed = speeds.reduce((a, b) => a + b, 0) / speeds.length;
    const maxSpeed = Math.max(...speeds);
    const minSpeed = Math.min(...speeds);
    
    // Altitude stats
    const avgAlt = altitudes.reduce((a, b) => a + b, 0) / altitudes.length;
    const maxAlt = Math.max(...altitudes);
    const minAlt = Math.min(...altitudes);
    
    // Calculate total distance using Haversine formula
    let totalDistance = 0;
    for (let i = 1; i < pathData.length; i++) {
      const lat1 = pathData[i - 1].latitude;
      const lon1 = pathData[i - 1].longitude;
      const lat2 = pathData[i].latitude;
      const lon2 = pathData[i].longitude;
      
      const R = 6371000; // Earth radius in meters
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLon = (lon2 - lon1) * Math.PI / 180;
      const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                Math.sin(dLon/2) * Math.sin(dLon/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      totalDistance += R * c;
    }
    
    // Time stats
    const startTime = new Date(pathData[0].timestamp);
    const endTime = new Date(pathData[pathData.length - 1].timestamp);
    const duration = (endTime.getTime() - startTime.getTime()) / 1000; // seconds
    
    // Speed distribution (buckets)
    const speedBuckets = [0, 0, 0, 0]; // <80, 80-95, 95-105, >105
    speeds.forEach(s => {
      if (s < 80) speedBuckets[0]++;
      else if (s < 95) speedBuckets[1]++;
      else if (s < 105) speedBuckets[2]++;
      else speedBuckets[3]++;
    });
    
    // Altitude changes
    let altitudeChanges = 0;
    for (let i = 1; i < altitudes.length; i++) {
      if (Math.abs(altitudes[i] - altitudes[i-1]) > 5) {
        altitudeChanges++;
      }
    }
    
    return {
      avgSpeed,
      maxSpeed,
      minSpeed,
      avgAlt,
      maxAlt,
      minAlt,
      totalDistance,
      duration,
      startTime,
      endTime,
      speedBuckets,
      altitudeChanges,
      points: pathData.length,
    };
  }, [pathData]);

  if (!analytics) {
    return (
      <div className="p-4 text-center text-muted-foreground text-sm font-mono-tactical">
        No data to show
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {/* Header */}
      <div className="border-b border-border pb-3">
        <h3 className="text-sm font-mono-tactical text-primary font-bold">{droneId}</h3>
        <p className="text-xs text-muted-foreground font-mono-tactical mt-1">
          Flight from {analytics.startTime.toLocaleTimeString()}
        </p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-card/50 rounded p-3 border border-border">
          <div className="flex items-center gap-2 mb-2">
            <Map className="w-4 h-4 text-primary" />
            <span className="text-[10px] font-mono-tactical text-muted-foreground">DISTANCE</span>
          </div>
          <div className="text-xl font-mono-tactical text-primary font-bold">
            {(analytics.totalDistance / 1000).toFixed(2)}
          </div>
          <div className="text-[10px] font-mono-tactical text-muted-foreground">kilometers</div>
        </div>

        <div className="bg-card/50 rounded p-3 border border-border">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-primary" />
            <span className="text-[10px] font-mono-tactical text-muted-foreground">DURATION</span>
          </div>
          <div className="text-xl font-mono-tactical text-primary font-bold">
            {Math.floor(analytics.duration / 60)}:{String(Math.floor(analytics.duration % 60)).padStart(2, '0')}
          </div>
          <div className="text-[10px] font-mono-tactical text-muted-foreground">minutes</div>
        </div>

        <div className="bg-card/50 rounded p-3 border border-border">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="w-4 h-4 text-green-500" />
            <span className="text-[10px] font-mono-tactical text-muted-foreground">AVG SPEED</span>
          </div>
          <div className="text-xl font-mono-tactical text-green-500 font-bold">
            {analytics.avgSpeed.toFixed(1)}
          </div>
          <div className="text-[10px] font-mono-tactical text-muted-foreground">m/s</div>
        </div>

        <div className="bg-card/50 rounded p-3 border border-border">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-blue-500" />
            <span className="text-[10px] font-mono-tactical text-muted-foreground">AVG ALT</span>
          </div>
          <div className="text-xl font-mono-tactical text-blue-500 font-bold">
            {analytics.avgAlt.toFixed(0)}
          </div>
          <div className="text-[10px] font-mono-tactical text-muted-foreground">meters</div>
        </div>
      </div>

      {/* Speed Analysis */}
      <div className="bg-card/30 rounded p-3 border border-border">
        <h4 className="text-xs font-mono-tactical text-muted-foreground mb-3">SPEED PROFILE</h4>
        
        <div className="space-y-2 mb-3">
          <div className="flex justify-between text-xs font-mono-tactical">
            <span className="text-muted-foreground">Max</span>
            <span className="text-green-500">{analytics.maxSpeed.toFixed(1)} m/s</span>
          </div>
          <div className="flex justify-between text-xs font-mono-tactical">
            <span className="text-muted-foreground">Average</span>
            <span className="text-primary">{analytics.avgSpeed.toFixed(1)} m/s</span>
          </div>
          <div className="flex justify-between text-xs font-mono-tactical">
            <span className="text-muted-foreground">Min</span>
            <span className="text-yellow-500">{analytics.minSpeed.toFixed(1)} m/s</span>
          </div>
        </div>

        {/* Speed Distribution */}
        <div className="space-y-2">
          <div className="text-[10px] font-mono-tactical text-muted-foreground mb-1">SPEED RANGE</div>
          {[
            { label: 'Slow (<80)', value: analytics.speedBuckets[0], color: 'bg-yellow-500' },
            { label: 'Medium (80-95)', value: analytics.speedBuckets[1], color: 'bg-blue-500' },
            { label: 'Fast (95-105)', value: analytics.speedBuckets[2], color: 'bg-green-500' },
            { label: 'Very Fast (>105)', value: analytics.speedBuckets[3], color: 'bg-red-500' },
          ].map((bucket) => {
            const percentage = (bucket.value / analytics.points) * 100;
            return (
              <div key={bucket.label}>
                <div className="flex justify-between text-[10px] font-mono-tactical mb-1">
                  <span className="text-muted-foreground">{bucket.label}</span>
                  <span className="text-foreground">{bucket.value} ({percentage.toFixed(0)}%)</span>
                </div>
                <div className="h-1.5 bg-card/50 rounded overflow-hidden">
                  <div 
                    className={`h-full ${bucket.color}`} 
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Altitude Analysis */}
      <div className="bg-card/30 rounded p-3 border border-border">
        <h4 className="text-xs font-mono-tactical text-muted-foreground mb-3">ALTITUDE PROFILE</h4>
        
        <div className="space-y-2 mb-3">
          <div className="flex justify-between text-xs font-mono-tactical">
            <span className="text-muted-foreground">Max</span>
            <span className="text-green-500">{analytics.maxAlt.toFixed(0)} m</span>
          </div>
          <div className="flex justify-between text-xs font-mono-tactical">
            <span className="text-muted-foreground">Average</span>
            <span className="text-primary">{analytics.avgAlt.toFixed(0)} m</span>
          </div>
          <div className="flex justify-between text-xs font-mono-tactical">
            <span className="text-muted-foreground">Min</span>
            <span className="text-yellow-500">{analytics.minAlt.toFixed(0)} m</span>
          </div>
          <div className="flex justify-between text-xs font-mono-tactical">
            <span className="text-muted-foreground">Changes</span>
            <span className="text-foreground">{analytics.altitudeChanges}</span>
          </div>
        </div>

        {/* Visual altitude indicator */}
        <div className="relative h-20 bg-gradient-to-t from-green-900/20 to-blue-900/20 rounded border border-border">
          <div 
            className="absolute left-0 right-0 h-0.5 bg-green-500"
            style={{ bottom: `${(analytics.maxAlt / 200) * 100}%` }}
          >
            <span className="absolute right-1 -top-3 text-[9px] font-mono-tactical text-green-500">MAX</span>
          </div>
          <div 
            className="absolute left-0 right-0 h-0.5 bg-primary"
            style={{ bottom: `${(analytics.avgAlt / 200) * 100}%` }}
          >
            <span className="absolute right-1 -top-3 text-[9px] font-mono-tactical text-primary">AVG</span>
          </div>
          <div 
            className="absolute left-0 right-0 h-0.5 bg-yellow-500"
            style={{ bottom: `${(analytics.minAlt / 200) * 100}%` }}
          >
            <span className="absolute right-1 -top-3 text-[9px] font-mono-tactical text-yellow-500">MIN</span>
          </div>
        </div>
      </div>

      {/* Flight Info */}
      <div className="bg-card/30 rounded p-3 border border-border">
        <h4 className="text-xs font-mono-tactical text-muted-foreground mb-2">FLIGHT INFO</h4>
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono-tactical">
            <span className="text-muted-foreground">Data Points</span>
            <span className="text-foreground">{analytics.points}</span>
          </div>
          <div className="flex justify-between text-xs font-mono-tactical">
            <span className="text-muted-foreground">Avg Speed</span>
            <span className="text-foreground">{(analytics.avgSpeed * 3.6).toFixed(1)} km/h</span>
          </div>
          <div className="flex justify-between text-xs font-mono-tactical">
            <span className="text-muted-foreground">Est. Range</span>
            <span className="text-foreground">{((analytics.avgSpeed * analytics.duration) / 1000).toFixed(2)} km</span>
          </div>
        </div>
      </div>
    </div>
  );
}



