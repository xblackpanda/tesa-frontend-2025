import { useState, useEffect, useCallback } from "react";
import { Waypoint } from "@/types/waypoint";

const STORAGE_KEY = "drone-waypoints";

export function useWaypoints() {
  const [waypoints, setWaypoints] = useState<Waypoint[]>([]);

  // Load waypoints from localStorage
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

  // Save waypoints to localStorage
  const saveWaypoints = useCallback((wps: Waypoint[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(wps));
      setWaypoints(wps.sort((a, b) => a.order - b.order));
    } catch (err) {
      console.error("Failed to save waypoints:", err);
    }
  }, []);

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
        // Save to localStorage
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
          console.log("[useWaypoints] Saved waypoints to localStorage:", updated.length);
        } catch (err) {
          console.error("Failed to save waypoints:", err);
        }
        const sorted = updated.sort((a, b) => a.order - b.order);
        console.log("[useWaypoints] Updated waypoints state:", sorted.length);
        return sorted;
      });
      return newWaypoint!;
    },
    []
  );

  const updateWaypoint = useCallback(
    (id: string, updates: Partial<Waypoint>) => {
      const updated = waypoints.map((w) => (w.id === id ? { ...w, ...updates } : w));
      saveWaypoints(updated);
    },
    [waypoints, saveWaypoints]
  );

  const reorderWaypoints = useCallback(
    (reordered: Waypoint[]) => {
      saveWaypoints(reordered);
    },
    [saveWaypoints]
  );

  const deleteWaypoint = useCallback(
    (id: string) => {
      const updated = waypoints.filter((w) => w.id !== id).map((w, idx) => ({ ...w, order: idx }));
      saveWaypoints(updated);
    },
    [waypoints, saveWaypoints]
  );

  const clearWaypoints = useCallback(() => {
    saveWaypoints([]);
  }, [saveWaypoints]);

  return {
    waypoints,
    addWaypoint,
    updateWaypoint,
    deleteWaypoint,
    clearWaypoints,
    reorderWaypoints,
    saveWaypoints,
  };
}

