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

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const base = getApiBase();
  if (!base) {
    return NextResponse.json({ error: "API base not configured" }, { status: 500 });
  }
  
  const { id: droneId } = await params;
  const url = `${base}/api/detection/${encodeURIComponent(droneId)}/path`;
  
  try {
    const res = await fetch(url, { 
      headers: { Accept: "application/json" },
      cache: 'no-store'
    });
    const text = await res.text();
    const contentType = res.headers.get("content-type") || "application/json";
    return new NextResponse(text, { 
      status: res.status, 
      headers: { "content-type": contentType } 
    });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message || err) }, { status: 502 });
  }
}

