import { NextResponse } from "next/server";
import { probeMediaUrl } from "@/lib/ytdlp";
import { corsPreflight, getCorsHeaders } from "@/lib/cors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function OPTIONS(req: Request) {
  return corsPreflight(req);
}

export async function POST(req: Request) {
  const headers = getCorsHeaders(req);
  try {
    const body = await req.json();
    const url = typeof body?.url === "string" ? body.url : "";
    const result = await probeMediaUrl(url);
    return NextResponse.json({ ok: true, media: result }, { headers });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to inspect that URL.";
    return NextResponse.json({ ok: false, error: message }, { status: 400, headers });
  }
}
