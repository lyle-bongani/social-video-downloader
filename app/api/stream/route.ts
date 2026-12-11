import fs from "node:fs";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { cleanupJobFiles, executeServerlessDownload } from "@/lib/ytdlp";
import { corsPreflight, getCorsHeaders } from "@/lib/cors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MIME_BY_EXT: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  mkv: "video/x-matroska",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
};

export async function OPTIONS(req: Request) {
  return corsPreflight(req);
}

export async function POST(req: Request) {
  const cors = getCorsHeaders(req);
  try {
    const body = await req.json();
    const result = await executeServerlessDownload({
      url: typeof body?.url === "string" ? body.url : "",
      title: typeof body?.title === "string" ? body.title : undefined,
      mode: body?.mode === "audio" ? "audio" : "video",
      quality: typeof body?.quality === "string" ? body.quality : "720",
      audioFormat: body?.audioFormat,
      trimStart: typeof body?.trimStart === "string" ? body.trimStart : undefined,
      trimEnd: typeof body?.trimEnd === "string" ? body.trimEnd : undefined,
      directUrl: typeof body?.directUrl === "string" ? body.directUrl : undefined,
    });

    const contentType = MIME_BY_EXT[result.ext.toLowerCase()] || "application/octet-stream";
    const asciiFallback = result.fileName.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "");

    const nodeStream = fs.createReadStream(/*turbopackIgnore: true*/ result.filePath);
    nodeStream.on("close", () => {
      cleanupJobFiles(result.jobId);
    });

    const webStream = Readable.toWeb(nodeStream) as ReadableStream;

    return new Response(webStream, {
      headers: {
        ...cors,
        "Content-Type": contentType,
        "Content-Length": String(result.sizeBytes),
        "X-File-Name": encodeURIComponent(result.fileName),
        "Content-Disposition": `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(result.fileName)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not stream media file.";
    return NextResponse.json({ ok: false, error: message }, { status: 400, headers: cors });
  }
}
