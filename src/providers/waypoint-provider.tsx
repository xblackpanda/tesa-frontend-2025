'use client'

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { Waypoint } from "@/types/waypoint";

const STORAGE_KEY = "drone-waypoints";

interface WaypointContextValue {
  waypoints: Waypoint[];
  addWaypoint: (waypoint: Omit<Waypoint, "id" | "order" | "createdAt">) => Waypoint;
  updateWaypoint: (id: string, updates: Partial<Waypoint>) => void;
  deleteWaypoint: (id: string) => void;
  clearWaypoints: () => void;
  reorderWaypoints: (reordered: Waypoint[]) => void;
}

const WaypointContext = createContext<WaypointContextValue | undefined>(undefined);

export function WaypointProvider({ children }: { children: ReactNode }) {
  const [waypoints, setWaypoints] = useState<Waypoint[]>([]);

  // Load waypoints from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Waypoint[];
        setWaypoints(parsed.sort((a, b) => a.order - b.order));
      }
    } catch (err) {
      console.error("Failed to load waypoints:", err);
    }
  }, []);

  // Save waypoints to localStorage whenever waypoints change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(waypoints));
    } catch (err) {
      console.error("Failed to save waypoints:", err);
    }
  }, [waypoints]);

  const addWaypoint = useCallback(
    (waypoint: Omit<Waypoint, "id" | "order" | "createdAt">) => {
      let newWaypoint: Waypoint | null = null;
      setWaypoints((prevWaypoints) => {
        newWaypoint = {
          ...waypoint,
          id: `wp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          order: prevWaypoints.length,
          createdAt: Date.now(),
        };
        const updated = [...prevWaypoints, newWaypoint];
        return updated.sort((a, b) => a.order - b.order);
      });
      return newWaypoint!;
    },
    []
  );

  const updateWaypoint = useCallback(
    (id: string, updates: Partial<Waypoint>) => {
      setWaypoints((prevWaypoints) => {
        const updated = prevWaypoints.map((w) => (w.id === id ? { ...w, ...updates } : w));
        return updated.sort((a, b) => a.order - b.order);
      });
    },
    []
  );

  const reorderWaypoints = useCallback(
    (reordered: Waypoint[]) => {
      setWaypoints(reordered.sort((a, b) => a.order - b.order));
    },
    []
  );

  const deleteWaypoint = useCallback(
    (id: string) => {
      setWaypoints((prevWaypoints) => {
        const updated = prevWaypoints.filter((w) => w.id !== id).map((w, idx) => ({ ...w, order: idx }));
        return updated.sort((a, b) => a.order - b.order);
      });
    },
    []
  );

  const clearWaypoints = useCallback(() => {
    setWaypoints([]);
  }, []);

  const value: WaypointContextValue = {
    waypoints,
    addWaypoint,
    updateWaypoint,
    deleteWaypoint,
    clearWaypoints,
    reorderWaypoints,
  };

  return <WaypointContext.Provider value={value}>{children}</WaypointContext.Provider>;
}

export function useWaypoints() {
  const context = useContext(WaypointContext);
  if (!context) {
    throw new Error("useWaypoints must be used within WaypointProvider");
  }
  return context;
}



