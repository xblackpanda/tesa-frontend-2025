import { NextRequest, NextResponse } from "next/server";

const getApiBase = (): string | null => {
  const direct = (process.env.NEXT_PUBLIC_API_BASE_URL || "").trim();
  if (direct) {
    try {
      const u = new URL(direct);
      return `${u.protocol}//${u.host}`;
    } catch {
      return direct.replace(/\/$/, "");
    }
  }
  const ws = (process.env.NEXT_PUBLIC_WS_URL || "").trim();
  if (ws) {
    try {
      const u = new URL(ws);
      const protocol = u.protocol === "wss:" ? "https:" : "http:";
      return `${protocol}//${u.host}`;
    } catch {}
  }
  return null;
};

export async function GET(_req: NextRequest) {
  const base = getApiBase();
  if (!base) {
    console.warn("[api/map/areas/anamy] API base not configured. Set NEXT_PUBLIC_API_BASE_URL or NEXT_PUBLIC_WS_URL. Returning empty array.");
    return NextResponse.json([], { status: 200 });
  }
  const url = `${base}/map/areas/anamy`;
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    const text = await res.text();
    const contentType = res.headers.get("content-type") || "application/json";
    return new NextResponse(text, { status: res.status, headers: { "content-type": contentType } });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message || err) }, { status: 502 });
  }
}

