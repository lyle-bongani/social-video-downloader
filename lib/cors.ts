import { NextResponse } from "next/server";

const ALLOWED_ORIGINS = new Set([
  "https://www.copystream.ing",
  "https://copystream.ing",
  "https://social-video-downloader-three.vercel.app",
  "http://localhost:3000",
  "http://localhost:3040",
]);

export function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const allowed =
    ALLOWED_ORIGINS.has(origin) ||
    origin.endsWith(".vercel.app") ||
    origin.startsWith("http://localhost:") ||
    origin.startsWith("http://127.0.0.1:");

  return {
    "Access-Control-Allow-Origin": allowed && origin ? origin : "https://www.copystream.ing",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    "Access-Control-Expose-Headers": "X-File-Name, Content-Disposition, Content-Length, Content-Type",
    Vary: "Origin",
  };
}

export function corsPreflight(req: Request): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(req),
  });
}
