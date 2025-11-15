/**
 * API helpers for drone history data
 */

export interface DronePathPoint {
  drone_id: string;
  timestamp: string;
  latitude: number;
  longitude: number;
  altitude_m: number;
  speed_mps: number;
  source_id: string;
  confidence: number;
}

// Backend API response format
interface BackendPathPoint {
  ts: string;
  lat: number;
  lon: number;
  altM: number | null;
  speedMS: number | null;
  headingDeg: number | null;
}

interface BackendPathResponse {
  droneId: string;
  count: number;
  path: BackendPathPoint[];
}

/**
 * Get list of all drone IDs that have been detected
 */
export async function fetchDroneIds(): Promise<string[]> {
  try {
    const response = await fetch('/api/detection/drone-ids');
    if (!response.ok) {
      throw new Error(`Failed to fetch drone IDs: ${response.statusText}`);
    }
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Error fetching drone IDs:', error);
    throw error;
  }
}

/**
 * Get path history for a specific drone ID
 * Returns up to 300 points ordered by time (oldest to newest)
 */
export async function fetchDronePath(droneId: string): Promise<DronePathPoint[]> {
  try {
    const response = await fetch(`/api/detection/${encodeURIComponent(droneId)}/path`);
    if (!response.ok) {
      throw new Error(`Failed to fetch drone path: ${response.statusText}`);
    }
    const data: BackendPathResponse = await response.json();
    
    // Convert backend format to frontend format
    if (!data.path || !Array.isArray(data.path)) {
      return [];
    }
    
    return data.path.map((point) => ({
      drone_id: data.droneId,
      timestamp: point.ts,
      latitude: point.lat,
      longitude: point.lon,
      altitude_m: point.altM ?? 0,
      speed_mps: point.speedMS ?? 0,
      source_id: 'api',
      confidence: 1.0,
    }));
  } catch (error) {
    console.error(`Error fetching path for drone ${droneId}:`, error);
    throw error;
  }
}

