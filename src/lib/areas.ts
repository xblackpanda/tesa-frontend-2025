export type AreaPoint = { lat: number; lon: number };

type CreateAreaInput = {
  name: string;
  points: AreaPoint[];
  isEnemy: boolean;
};

type CreatedArea = {
  id: string;
  name: string;
  kind: string;
  points: AreaPoint[];
  createdAt: string;
};

export type Area = CreatedArea;

/**
 * Posts an area to the backend. Uses the provided endpoints:
 * - Our side:   /map/create-are/area/name
 * - Enemy side: /map/create-are-anamy/area/name
 */
const ensureClosedRing = (pts: AreaPoint[]): AreaPoint[] => {
  if (pts.length < 3) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (first.lat === last.lat && first.lon === last.lon) return pts;
  return [...pts, { lat: first.lat, lon: first.lon }];
};

// Client calls our same-origin Next.js API to avoid CORS

export async function createArea({ name, points, isEnemy }: CreateAreaInput): Promise<CreatedArea> {
  const path = isEnemy ? "/api/map/create-are-anamy/area/name" : "/api/map/create-are/area/name";
  const url = path;

  const body = { name, points: ensureClosedRing(points) };

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    mode: "cors",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    let detail = "";
    try {
      const txt = await res.text();
      detail = txt || "";
    } catch {}
    throw new Error(`Create area failed (${res.status}): ${detail}`);
  }
  try {
    const data = (await res.json()) as CreatedArea;
    return data;
  } catch {
    // Some servers return empty; still consider success
    return { id: "", name, kind: isEnemy ? "ENEMY" : "FRIENDLY", points: body.points, createdAt: new Date().toISOString() };
  }
}

// Fetch lists
export async function fetchFriendlyAreas(): Promise<Area[]> {
  const res = await fetch("/api/map/areas", {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  const text = await res.text();
  if (!res.ok) {
    let errorMessage = `Fetch friendly areas failed (${res.status})`;
    if (text) {
      try {
        const errorData = JSON.parse(text);
        if (errorData.error) {
          errorMessage += `: ${errorData.error}`;
        }
      } catch {
        // Not JSON, use text as-is
        errorMessage += `: ${text}`;
      }
    }
    throw new Error(errorMessage);
  }
  if (!text) return [];
  try {
    return JSON.parse(text) as Area[];
  } catch (err) {
    // If response is not valid JSON, return empty array
    console.warn("[fetchFriendlyAreas] Invalid JSON response, returning empty array");
    return [];
  }
}

export async function fetchAnamyAreas(): Promise<Area[]> {
  const res = await fetch("/api/map/areas/anamy", {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Fetch anamy areas failed (${res.status})`);
  }
  return (await res.json()) as Area[];
}

// Geometry helpers
export function centroidOfArea(points: AreaPoint[]): { lat: number; lon: number } | null {
  const pts = points;
  if (!pts || pts.length === 0) return null;
  if (pts.length === 1) return { lat: pts[0].lat, lon: pts[0].lon };
  if (pts.length === 2) return { lat: (pts[0].lat + pts[1].lat) / 2, lon: (pts[0].lon + pts[1].lon) / 2 };

  // Ensure ring closed for centroid calc
  const ring: Array<{ x: number; y: number }> = pts.map((p) => ({ x: p.lon, y: p.lat }));
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first.x !== last.x || first.y !== last.y) ring.push({ ...first });

  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const p0 = ring[i];
    const p1 = ring[i + 1];
    const cross = p0.x * p1.y - p1.x * p0.y;
    twiceArea += cross;
    cx += (p0.x + p1.x) * cross;
    cy += (p0.y + p1.y) * cross;
  }
  if (twiceArea === 0) {
    // Fallback to simple average
    const avg = pts.reduce(
      (acc, p) => ({ lat: acc.lat + p.lat, lon: acc.lon + p.lon }),
      { lat: 0, lon: 0 },
    );
    return { lat: avg.lat / pts.length, lon: avg.lon / pts.length };
  }
  const area = twiceArea / 2;
  const Cx = cx / (6 * area);
  const Cy = cy / (6 * area);
  return { lat: Cy, lon: Cx };
}
