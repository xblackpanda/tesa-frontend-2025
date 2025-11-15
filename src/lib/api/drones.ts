/**
 * API helpers for drone movement and waypoints
 */

export interface WaypointInput {
  lat: number;
  lon: number;
  alt_m: number;
}

export interface MoveWaypointRequest {
  lat: number;
  lon: number;
  alt_m: number;
  speed_m_s: number;
}

export interface MoveBatchRequest {
  waypoints: WaypointInput[];
  speed_m_s: number;
}

export interface TripResponse {
  id: string;
  droneId: string;
  waypoints: WaypointInput[];
  actualPath: Array<{
    ts: string;
    lat: number;
    lon: number;
  }>;
  startsAt: string;
  estimatedEndAt: string;
  estimatedSeconds: number;
}

/**
 * Send single waypoint to drone
 */
export async function sendDroneMove(
  droneId: string,
  waypoint: MoveWaypointRequest
): Promise<TripResponse> {
  const response = await fetch(`/api/drones/${encodeURIComponent(droneId)}/move`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(waypoint),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error');
    throw new Error(`Failed to send waypoint: ${response.status} - ${errorText}`);
  }

  return response.json();
}

/**
 * Send batch waypoints to drone
 */
export async function sendDroneMoveBatch(
  droneId: string,
  request: MoveBatchRequest
): Promise<TripResponse> {
  const response = await fetch(`/api/drones/${encodeURIComponent(droneId)}/move/batch`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error');
    throw new Error(`Failed to send waypoints: ${response.status} - ${errorText}`);
  }

  return response.json();
}

