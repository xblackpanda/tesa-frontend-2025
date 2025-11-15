'use client'

import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";

type MapStyleContextValue = {
  styleUrl: string;
  setStyleUrl: (next: string) => void;
  is3DEnabled: boolean;
  setIs3DEnabled: (enabled: boolean) => void;
  pitch: number;
  setPitch: (pitch: number) => void;
  bearing: number;
  setBearing: (bearing: number) => void;
};

const DEFAULT_STYLE = "mapbox://styles/mapbox/dark-v11";
const STORAGE_KEY_STYLE = "mapbox.styleUrl";
const STORAGE_KEY_3D = "mapbox.is3DEnabled";
const STORAGE_KEY_PITCH = "mapbox.pitch";
const STORAGE_KEY_BEARING = "mapbox.bearing";

const MapStyleContext = createContext<MapStyleContextValue | null>(null);

export function MapStyleProvider({ children }: { children: ReactNode }) {
  const [styleUrl, setStyleUrl] = useState<string>(DEFAULT_STYLE);
  const [is3DEnabled, setIs3DEnabled] = useState<boolean>(false);
  const [pitch, setPitch] = useState<number>(0);
  const [bearing, setBearing] = useState<number>(0);

  // Load from localStorage
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        const savedStyle = window.localStorage.getItem(STORAGE_KEY_STYLE);
        const saved3D = window.localStorage.getItem(STORAGE_KEY_3D);
        const savedPitch = window.localStorage.getItem(STORAGE_KEY_PITCH);
        const savedBearing = window.localStorage.getItem(STORAGE_KEY_BEARING);
        
        if (savedStyle) setStyleUrl(savedStyle);
        if (saved3D) setIs3DEnabled(saved3D === "true");
        if (savedPitch) setPitch(Number(savedPitch));
        if (savedBearing) setBearing(Number(savedBearing));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Auto-set good default pitch when 3D is first enabled
  useEffect(() => {
    if (is3DEnabled && pitch === 0) {
      setPitch(45); // Set good default tilt angle
    }
  }, [is3DEnabled, pitch]);

  // Save style to localStorage
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY_STYLE, styleUrl);
      }
    } catch {
      // ignore storage errors
    }
  }, [styleUrl]);

  // Save 3D settings to localStorage
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY_3D, String(is3DEnabled));
        window.localStorage.setItem(STORAGE_KEY_PITCH, String(pitch));
        window.localStorage.setItem(STORAGE_KEY_BEARING, String(bearing));
      }
    } catch {
      // ignore storage errors
    }
  }, [is3DEnabled, pitch, bearing]);

  const value = useMemo(
    () => ({ 
      styleUrl, 
      setStyleUrl, 
      is3DEnabled, 
      setIs3DEnabled,
      pitch,
      setPitch,
      bearing,
      setBearing,
    }), 
    [styleUrl, is3DEnabled, pitch, bearing]
  );

  return <MapStyleContext.Provider value={value}>{children}</MapStyleContext.Provider>;
}

export function useMapStyle(): MapStyleContextValue {
  const ctx = useContext(MapStyleContext);
  if (!ctx) {
    throw new Error("useMapStyle must be used within MapStyleProvider");
  }
  return ctx;
}


