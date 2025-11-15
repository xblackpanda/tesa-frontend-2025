'use client'

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import type { FrameMeta, DroneState, LegacyFramePayload } from '@/types/stream';

const MAX_QUEUE_LENGTH = 30;

interface StreamState {
  imagesBySource: Record<string, string>; // source_id -> blob URL
  metaBySource: Record<string, FrameMeta>; // source_id -> latest meta
  droneStates: Record<string, DroneState>; // droneId -> latest state
  status: 'connecting' | 'live' | 'error' | 'closed';
}

export interface UseWsStreamReturn {
  imagesBySource: Map<string, string>;
  metaBySource: Map<string, FrameMeta>;
  droneStates: Map<string, DroneState>;
  status: 'connecting' | 'live' | 'error' | 'closed';
  onOpen?: () => void;
  onClose?: () => void;
  onError?: (error: Event) => void;
}

export function useWsStream(url: string | undefined): UseWsStreamReturn {
  const [state, setState] = useState<StreamState>(() => ({
    imagesBySource: {},
    metaBySource: {},
    droneStates: {},
    status: url ? 'connecting' : 'closed',
  }));

  // Per-source state management
  const lastMetaBySourceRef = useRef<Map<string, FrameMeta>>(new Map());
  const expectingQueueBySourceRef = useRef<Map<string, number[]>>(new Map());
  const currentSourceRef = useRef<string | null>(null);
  const blobUrlsRef = useRef<Map<string, string>>(new Map()); // Track all blob URLs for cleanup
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup old blob URLs
  const revokeOldBlobUrl = useCallback((sourceId: string, newUrl: string) => {
    const oldUrl = blobUrlsRef.current.get(sourceId);
    if (oldUrl && oldUrl !== newUrl) {
      URL.revokeObjectURL(oldUrl);
    }
    blobUrlsRef.current.set(sourceId, newUrl);
  }, []);

  // Cleanup all blob URLs on unmount
  useEffect(() => {
    return () => {
      blobUrlsRef.current.forEach((url) => {
        URL.revokeObjectURL(url);
      });
      blobUrlsRef.current.clear();
    };
  }, []);

  // Handle text messages (JSON)
  const handleTextMessage = useCallback((data: string) => {
    try {
      const parsed = JSON.parse(data);
      
      // Check for frame_meta
      if (parsed && typeof parsed === 'object' && parsed.kind === 'frame_meta') {
        const meta = parsed as FrameMeta;
        
        // Validate required fields
        if (
          typeof meta.frame_id === 'number' &&
          typeof meta.timestamp === 'string' &&
          typeof meta.source_id === 'string'
        ) {
          // Store meta
          lastMetaBySourceRef.current.set(meta.source_id, meta);
          currentSourceRef.current = meta.source_id;
          
          // Add frame_id to queue
          const queue = expectingQueueBySourceRef.current.get(meta.source_id) || [];
          queue.push(meta.frame_id);
          
          // Limit queue size
          if (queue.length > MAX_QUEUE_LENGTH) {
            queue.shift(); // Remove oldest
          }
          
          expectingQueueBySourceRef.current.set(meta.source_id, queue);
          
          // Update state
          setState((prev) => ({
            ...prev,
            metaBySource: {
              ...prev.metaBySource,
              [meta.source_id]: meta,
            },
          }));
        } else {
          console.warn('[useWsStream] Invalid frame_meta:', parsed);
        }
        return;
      }
      
      // Check for drone_state (accept both snake_case and camelCase)
      if (parsed && typeof parsed === 'object' && parsed.kind === 'drone_state') {
        const id = parsed.droneId ?? parsed.drone_id ?? parsed.id;
        const lat = parsed.lat ?? parsed.latitude;
        const lon = parsed.lon ?? parsed.longitude;
        if (id && typeof lat === 'number' && typeof lon === 'number') {
          const normalized: DroneState = {
            kind: 'drone_state',
            droneId: String(id),
            lat,
            lon,
            alt_m: parsed.alt_m ?? parsed.altitude_m ?? parsed.altitude,
            heading_deg: parsed.heading_deg ?? parsed.heading,
            battery_pct: parsed.battery_pct ?? parsed.battery,
            signal_ok: parsed.signal_ok,
            signal_loss_prob: parsed.signal_loss_prob,
            ts: parsed.ts ?? parsed.timestamp ?? new Date().toISOString(),
          };
          setState((prev) => ({
            ...prev,
            droneStates: {
              ...prev.droneStates,
              [normalized.droneId]: normalized,
            },
          }));
        } else {
          console.warn('[useWsStream] Invalid drone_state:', parsed);
        }
        return;
      }
      
      // Check for legacy payload with image_base64
      if (parsed && typeof parsed === 'object' && 'image_base64' in parsed) {
        const legacy = parsed as LegacyFramePayload;
        const sourceId = legacy.source_id || 'unknown';
        
        if (typeof legacy.image_base64 === 'string') {
          // Create data URL from base64
          const dataUrl = `data:image/jpeg;base64,${legacy.image_base64}`;
          
          setState((prev) => {
            const updates: Partial<StreamState> = {
              imagesBySource: {
                ...prev.imagesBySource,
                [sourceId]: dataUrl,
              },
            };
            
            // Also update meta if timestamp is present
            if (legacy.timestamp && legacy.source_id) {
              const meta: FrameMeta = {
                kind: 'frame_meta',
                frame_id: Date.now(),
                timestamp: legacy.timestamp,
                source_id: legacy.source_id,
                objects: [],
              };
              updates.metaBySource = {
                ...prev.metaBySource,
                [sourceId]: meta,
              };
            }
            
            return {
              ...prev,
              ...updates,
            };
          });
        }
        return;
      }
      
      // Unknown message type - log minimal info
      console.warn('[useWsStream] Unknown message type:', parsed?.kind || 'unknown');
    } catch (error) {
      console.error('[useWsStream] Failed to parse text message:', error);
    }
  }, []);

  // Handle binary messages (JPEG images)
  const handleBinaryMessage = useCallback((data: ArrayBuffer) => {
    // Determine source_id
    // Strategy: Prefer currentSourceRef if it has a queue, otherwise find any source with a queue
    let sourceId: string | null = null;
    
    // First, try currentSourceRef if it has pending frames
    const currentSource = currentSourceRef.current;
    if (currentSource) {
      const currentQueue = expectingQueueBySourceRef.current.get(currentSource) || [];
      if (currentQueue.length > 0) {
        sourceId = currentSource;
      }
    }
    
    // If current source has no queue, find any source with pending frames
    if (!sourceId) {
      for (const [sid, queue] of expectingQueueBySourceRef.current.entries()) {
        if (queue.length > 0) {
          sourceId = sid;
          break;
        }
      }
    }
    
    // If still no source, skip this binary message
    if (!sourceId) {
      console.warn('[useWsStream] Received binary but no source_id with pending frames');
      return;
    }
    
    // Pop frame_id from queue
    const queue = expectingQueueBySourceRef.current.get(sourceId) || [];
    if (queue.length === 0) {
      console.warn(`[useWsStream] Received binary for ${sourceId} but queue is empty`);
      return;
    }
    
    const frameId = queue.shift()!;
    expectingQueueBySourceRef.current.set(sourceId, queue);
    
    // Create blob URL
    const blob = new Blob([data], { type: 'image/jpeg' });
    const blobUrl = URL.createObjectURL(blob);
    
    // Revoke old blob URL
    revokeOldBlobUrl(sourceId, blobUrl);
    
    // Update state
    setState((prev) => ({
      ...prev,
      imagesBySource: {
        ...prev.imagesBySource,
        [sourceId!]: blobUrl,
      },
    }));
  }, [revokeOldBlobUrl]);

  // WebSocket connection management
  useEffect(() => {
    if (!url) {
      setState((prev) => ({ ...prev, status: 'closed' }));
      return;
    }

    let cancelled = false;

    const connect = () => {
      if (cancelled) return;

      setState((prev) => ({ ...prev, status: 'connecting' }));

      try {
        // Ensure role=front so backend uses text+binary protocol suitable for frontend
        const wsUrl = (() => {
          try {
            const u = new URL(url);
            if (!u.searchParams.has('role')) u.searchParams.set('role', 'front');
            return u.toString();
          } catch {
            return url.includes('?') ? `${url}&role=front` : `${url}?role=front`;
          }
        })();
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;
        
        // Set binary type to arraybuffer
        ws.binaryType = 'arraybuffer';

        ws.onopen = () => {
          if (cancelled) return;
          setState((prev) => ({ ...prev, status: 'live' }));
          // Clear any scheduled reconnect when connection opens
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
          }
        };

        ws.onmessage = (event) => {
          if (cancelled) return;

          if (typeof event.data === 'string') {
            handleTextMessage(event.data);
          } else if (event.data instanceof ArrayBuffer) {
            handleBinaryMessage(event.data);
          } else {
            console.warn('[useWsStream] Unknown message type:', typeof event.data);
          }
        };

        ws.onerror = (error) => {
          if (cancelled) return;
          console.error('[useWsStream] WebSocket error:', error);
          setState((prev) => ({ ...prev, status: 'error' }));
          // Proactively close to trigger fast reconnect cycle
          try {
            ws.close();
          } catch {}
        };

        ws.onclose = () => {
          if (cancelled) return;
          setState((prev) => ({ ...prev, status: 'error' }));
          
          // Reconnect after delay
          reconnectTimeoutRef.current = setTimeout(() => {
            if (!cancelled) {
              connect();
            }
          }, 1000);
        };
      } catch (error) {
        console.error('[useWsStream] Failed to create WebSocket:', error);
        setState((prev) => ({ ...prev, status: 'error' }));
      }
    };

    connect();

    return () => {
      cancelled = true;
      wsRef.current?.close();
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [url, handleTextMessage, handleBinaryMessage]);

  // Convert objects to Maps for return value
  return useMemo(
    () => ({
      imagesBySource: new Map(Object.entries(state.imagesBySource)),
      metaBySource: new Map(Object.entries(state.metaBySource)),
      droneStates: new Map(Object.entries(state.droneStates)),
      status: state.status,
    }),
    [state]
  );
}

