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

export async function POST(req: NextRequest) {
  const base = getApiBase();
  if (!base) {
    return NextResponse.json({ error: "API base not configured" }, { status: 500 });
  }

  const payload = await req.json();
  const url = `${base}/map/create-are-anamy/area/name`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    const contentType = res.headers.get("content-type") || "application/json";
    return new NextResponse(text, { status: res.status, headers: { "content-type": contentType } });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message || err) }, { status: 502 });
  }
}

