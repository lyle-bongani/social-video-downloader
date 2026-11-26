import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { cleanupJobFiles, getJob } from "@/lib/ytdlp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME_BY_EXT: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await context.params;
  const job = getJob(jobId);

  if (!job || job.stage !== "completed" || !job.outputFilePath || !fs.existsSync(/*turbopackIgnore: true*/ job.outputFilePath)) {
    return NextResponse.json({ ok: false, error: "File is not ready or has already been cleaned up." }, { status: 404 });
  }

  const stat = fs.statSync(/*turbopackIgnore: true*/ job.outputFilePath);
  const ext = path.extname(job.outputFilePath).toLowerCase();
  const contentType = MIME_BY_EXT[ext] || "application/octet-stream";
  const filename = job.downloadFileName || `download${ext}`;
  const asciiFallback = filename.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "");

  const nodeStream = fs.createReadStream(/*turbopackIgnore: true*/ job.outputFilePath);
  nodeStream.on("close", () => {
    // Delete temp folder 60 seconds after stream finishes so browser retries succeed while disk stays clean
    setTimeout(() => cleanupJobFiles(jobId), 60_000);
  });

  const webStream = Readable.toWeb(nodeStream) as ReadableStream;

  return new Response(webStream, {
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(stat.size),
      "Content-Disposition": `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
    },
  });
}
