'use client'

import { useEffect, useState } from "react";

/**
 * Returns the current timestamp (in ms) and updates it on an interval.
 * Useful for time-based UI that should react even when no new data arrives.
 */
export const useNow = (intervalMs = 1000) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return now;
};

