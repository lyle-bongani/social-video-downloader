import { NextResponse } from "next/server";
import { IS_SERVERLESS, locateBinary } from "@/lib/ytdlp";
import { corsPreflight, getCorsHeaders } from "@/lib/cors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: Request) {
  return corsPreflight(req);
}

export async function GET(req: Request) {
  const ytdlp = locateBinary("yt-dlp");
  const ffmpeg = locateBinary("ffmpeg");
  return NextResponse.json(
    {
      ok: IS_SERVERLESS || Boolean(ytdlp),
      serverless: IS_SERVERLESS,
      ytdlpReady: IS_SERVERLESS || Boolean(ytdlp),
      ffmpegReady: IS_SERVERLESS || Boolean(ffmpeg),
    },
    { headers: getCorsHeaders(req) }
  );
}
