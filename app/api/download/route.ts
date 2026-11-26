import { NextResponse } from "next/server";
import { startDownloadJob } from "@/lib/ytdlp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const job = startDownloadJob({
      url: typeof body?.url === "string" ? body.url : "",
      title: typeof body?.title === "string" ? body.title : undefined,
      mode: body?.mode === "audio" ? "audio" : "video",
      quality: typeof body?.quality === "string" ? body.quality : "1080",
      audioFormat: body?.audioFormat,
      trimStart: typeof body?.trimStart === "string" ? body.trimStart : undefined,
      trimEnd: typeof body?.trimEnd === "string" ? body.trimEnd : undefined,
    });
    return NextResponse.json({ ok: true, job });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not start download.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
