import { NextResponse } from "next/server";
import { probeMediaUrl } from "@/lib/ytdlp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const url = typeof body?.url === "string" ? body.url : "";
    const result = await probeMediaUrl(url);
    return NextResponse.json({ ok: true, media: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to inspect that URL.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
