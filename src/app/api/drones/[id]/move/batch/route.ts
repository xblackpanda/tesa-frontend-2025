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

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const base = getApiBase();
  
  if (!base) {
    return NextResponse.json(
      { error: "API base not configured" },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const url = `${base}/api/drones/${encodeURIComponent(id)}/move/batch`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => "Unknown error");
      console.error(`[api/drones/${id}/move/batch] Backend API error (${res.status}): ${errorText}`);
      return NextResponse.json(
        { error: `Backend API error: ${errorText}` },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    console.error(`[api/drones/${id}/move/batch] Fetch error:`, err);
    return NextResponse.json(
      { error: String(err?.message || err) },
      { status: 502 }
    );
  }
}



