// Types for the new WebSocket 2-message protocol

export interface FrameMeta {
  kind: "frame_meta";
  frame_id: number;
  timestamp: string;
  source_id: string;
  image_info?: {
    mime: "image/jpeg";
    width?: number;
    height?: number;
    quality?: number;
  };
  objects: any[];
}

export interface DroneState {
  kind: "drone_state";
  droneId: string;
  lat: number;
  lon: number;
  alt_m?: number;
  heading_deg?: number;
  battery_pct?: number;
  signal_ok?: boolean;
  signal_loss_prob?: number;
  ts: string;
}

// Legacy payload with base64 image
export interface LegacyFramePayload {
  image_base64?: string;
  source_id?: string;
  timestamp?: string;
  [key: string]: any;
}

// Union type for all possible message types
export type StreamMessage = FrameMeta | DroneState | LegacyFramePayload;

// Helper to check message type
export const isFrameMeta = (msg: any): msg is FrameMeta => {
  return msg && typeof msg === "object" && msg.kind === "frame_meta";
};

export const isDroneState = (msg: any): msg is DroneState => {
  return msg && typeof msg === "object" && msg.kind === "drone_state";
};

export const isLegacyPayload = (msg: any): msg is LegacyFramePayload => {
  return msg && typeof msg === "object" && "image_base64" in msg;
};

