import { NextResponse } from "next/server";
import { IS_SERVERLESS, locateBinary } from "@/lib/ytdlp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const ytdlp = locateBinary("yt-dlp");
  const ffmpeg = locateBinary("ffmpeg");
  return NextResponse.json({
    ok: IS_SERVERLESS || Boolean(ytdlp),
    serverless: IS_SERVERLESS,
    ytdlpReady: IS_SERVERLESS || Boolean(ytdlp),
    ffmpegReady: IS_SERVERLESS || Boolean(ffmpeg),
  });
}
