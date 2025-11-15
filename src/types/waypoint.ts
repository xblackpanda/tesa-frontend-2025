export interface Waypoint {
  id: string;
  name: string;
  lat: number;
  lon: number;
  alt: number; // altitude in meters
  order: number; // order in the route sequence
  createdAt: number;
}

