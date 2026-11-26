import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import { detectPlatform, validatePublicMediaUrl } from "./platforms";

export const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT
);

export interface QualityOption {
  id: string;
  height: number | null;
  label: string;
  badge: string;
  ext: string;
  fps?: number;
  estimatedBytes: number | null;
  directUrl?: string;
}

export interface AudioOption {
  id: "mp3" | "m4a" | "wav";
  label: string;
  badge: string;
  ext: string;
  directUrl?: string;
}

export interface ProbedMedia {
  url: string;
  webpageUrl: string;
  title: string;
  uploader: string;
  durationSeconds: number | null;
  thumbnail: string | null;
  viewCount: number | null;
  platformId: string;
  platformName: string;
  extractor: string;
  qualities: QualityOption[];
  audioOptions: AudioOption[];
}

export type JobStage = "queued" | "probing" | "downloading" | "merging" | "completed" | "failed";

export interface DownloadJob {
  id: string;
  url: string;
  title: string;
  mode: "video" | "audio";
  quality: string;
  audioFormat: "mp3" | "m4a" | "wav";
  stage: JobStage;
  percent: number;
  speedText: string;
  etaText: string;
  statusDetail: string;
  outputFilePath: string | null;
  downloadFileName: string | null;
  fileSizeBytes: number | null;
  error: string | null;
  createdAt: number;
  updatedAt: number;
}

interface GlobalJobStore {
  jobs: Map<string, DownloadJob>;
  emitter: EventEmitter;
  ytdlpBootstrap?: Promise<string>;
}

const globalRef = globalThis as unknown as { __kinetikJobStore?: GlobalJobStore };
if (!globalRef.__kinetikJobStore) {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(100);
  globalRef.__kinetikJobStore = {
    jobs: new Map<string, DownloadJob>(),
    emitter,
  };
}

const store = globalRef.__kinetikJobStore;

const TMP_ROOT = IS_SERVERLESS
  ? path.join(os.tmpdir(), "kinetik-tmp")
  : path.join(process.cwd(), ".downloads-tmp");

const JOB_TTL_MS = 10 * 60 * 1000;

const binaryCache: Partial<Record<"yt-dlp" | "ffmpeg" | "ffprobe", string>> = {};

export function locateBinary(name: "yt-dlp" | "ffmpeg" | "ffprobe"): string | null {
  const cached = binaryCache[name];
  if (cached && fs.existsSync(/*turbopackIgnore: true*/ cached)) return cached;

  const envOverride =
    name === "yt-dlp"
      ? process.env.YTDLP_PATH
      : name === "ffmpeg"
      ? process.env.FFMPEG_PATH
      : process.env.FFPROBE_PATH;
  if (envOverride && fs.existsSync(/*turbopackIgnore: true*/ envOverride)) {
    binaryCache[name] = envOverride;
    return envOverride;
  }

  const isWin = process.platform === "win32";
  const exe = isWin ? `${name}.exe` : name;
  const candidates: string[] = [];

  if (!isWin) {
    candidates.push(path.join(os.tmpdir(), "kinetik-bin", exe));
  }

  if (process.env.USERPROFILE) {
    candidates.push(path.join(/*turbopackIgnore: true*/ process.env.USERPROFILE, "scoop", "shims", exe));
    candidates.push(
      path.join(/*turbopackIgnore: true*/ process.env.USERPROFILE, "AppData", "Local", "Microsoft", "WinGet", "Links", exe)
    );
  }
  if (isWin) {
    candidates.push(path.join(/*turbopackIgnore: true*/ "C:\\Users\\LYLE WORK\\scoop\\shims", exe));
  }

  for (const c of candidates) {
    if (fs.existsSync(/*turbopackIgnore: true*/ c)) {
      binaryCache[name] = c;
      return c;
    }
  }

  try {
    const cmd = isWin ? "where.exe" : "which";
    const out = execFileSync(/*turbopackIgnore: true*/ cmd, [exe], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const first = out
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find(Boolean);
    if (first && fs.existsSync(/*turbopackIgnore: true*/ first)) {
      binaryCache[name] = first;
      return first;
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Ensures yt-dlp is available both locally (Windows/macOS/Linux) and on Vercel Linux serverless (/tmp).
 */
export async function ensureYtDlpBinary(): Promise<string> {
  const existing = locateBinary("yt-dlp");
  if (existing) return existing;

  if (process.platform !== "linux") {
    throw new Error("yt-dlp binary was not found on this machine.");
  }

  const binDir = path.join(os.tmpdir(), "kinetik-bin");
  const targetBin = path.join(binDir, "yt-dlp");

  if (fs.existsSync(/*turbopackIgnore: true*/ targetBin)) {
    binaryCache["yt-dlp"] = targetBin;
    return targetBin;
  }

  if (!store.ytdlpBootstrap) {
    store.ytdlpBootstrap = (async () => {
      fs.mkdirSync(binDir, { recursive: true });
      const assetName = process.arch === "arm64" ? "yt-dlp_linux_aarch64" : "yt-dlp_linux";
      const downloadUrl = `https://github.com/yt-dlp/yt-dlp/releases/latest/download/${assetName}`;
      const res = await fetch(downloadUrl, { redirect: "follow" });
      if (!res.ok) {
        throw new Error(`Could not bootstrap Linux extractor (${res.status}).`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      const partPath = `${targetBin}.${process.pid}.part`;
      fs.writeFileSync(/*turbopackIgnore: true*/ partPath, buf, { mode: 0o755 });
      fs.chmodSync(/*turbopackIgnore: true*/ partPath, 0o755);
      fs.renameSync(/*turbopackIgnore: true*/ partPath, targetBin);
      binaryCache["yt-dlp"] = targetBin;
      return targetBin;
    })().finally(() => {
      store.ytdlpBootstrap = undefined;
    });
  }

  return store.ytdlpBootstrap;
}

export function sweepExpiredJobs(): void {
  const now = Date.now();
  try {
    if (fs.existsSync(/*turbopackIgnore: true*/ TMP_ROOT)) {
      for (const entry of fs.readdirSync(/*turbopackIgnore: true*/ TMP_ROOT, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const fullDir = path.join(TMP_ROOT, entry.name);
        const job = store.jobs.get(entry.name);
        const stat = fs.statSync(/*turbopackIgnore: true*/ fullDir);
        const age = now - Math.max(stat.mtimeMs, job?.updatedAt ?? 0);
        if (age > JOB_TTL_MS) {
          fs.rmSync(/*turbopackIgnore: true*/ fullDir, { recursive: true, force: true });
          store.jobs.delete(entry.name);
        }
      }
    }
  } catch {
    // ignore cleanup errors
  }
}

export function cleanupJobFiles(jobId: string): void {
  try {
    const jobDir = path.join(TMP_ROOT, jobId);
    if (fs.existsSync(/*turbopackIgnore: true*/ jobDir)) {
      fs.rmSync(/*turbopackIgnore: true*/ jobDir, { recursive: true, force: true });
    }
  } catch {
    // ignore
  }
}

export function sanitizeFileName(raw: string): string {
  const cleaned = raw
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 110);
  return cleaned || "media-download";
}

function normalizeTimestamp(input?: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^(?:\d{1,2}:)?\d{1,2}:\d{2}(?:\.\d+)?$/.test(trimmed) || /^\d+(?:\.\d+)?$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

const STANDARD_TIERS: Array<{ height: number; label: string; badge: string }> = [
  { height: 2160, label: "2160p Ultra HD", badge: "4K" },
  { height: 1440, label: "1440p Quad HD", badge: "2K" },
  { height: 1080, label: "1080p Full HD", badge: "FHD" },
  { height: 720, label: "720p High Def", badge: "HD" },
  { height: 480, label: "480p Standard", badge: "SD" },
  { height: 360, label: "360p Compact", badge: "Data Saver" },
];

/**
 * Public API fallbacks for X/Twitter and TikTok when running on serverless cloud IPs.
 */
async function tryPublicCloudSocialFallback(cleanUrl: string): Promise<ProbedMedia | null> {
  const platform = detectPlatform(cleanUrl);

  // Public FixTweet JSON API for X / Twitter posts
  if (platform.id === "x") {
    const match = cleanUrl.match(/(?:x\.com|twitter\.com)\/([^/]+)\/status\/(\d+)/i);
    if (match) {
      const [, user, statusId] = match;
      const res = await fetch(`https://api.fxtwitter.com/${user}/status/${statusId}`, {
        headers: { "User-Agent": "KinetikStreamStudio/1.0" },
      });
      if (res.ok) {
        const data = await res.json();
        const tweet = data?.tweet;
        const videos = tweet?.media?.videos;
        if (Array.isArray(videos) && videos.length > 0) {
          const v = videos[0];
          const variants: Array<{ url: string; bitrate?: number }> = Array.isArray(v.variants) ? v.variants : [];
          const mp4s = variants
            .filter((x) => typeof x.url === "string" && x.url.includes(".mp4"))
            .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
          const bestDirect = mp4s[0]?.url || v.url;
          if (bestDirect) {
            return {
              url: cleanUrl,
              webpageUrl: cleanUrl,
              title: (tweet.text || `X Video by @${user}`).slice(0, 100),
              uploader: tweet.author?.name || `@${user}`,
              durationSeconds: typeof v.duration === "number" ? Math.round(v.duration) : null,
              thumbnail: v.thumbnail_url || null,
              viewCount: tweet.views || null,
              platformId: "x",
              platformName: "X (Twitter)",
              extractor: "FxTwitter",
              qualities: [
                {
                  id: "best",
                  height: v.height || 1080,
                  label: "Best Source MP4",
                  badge: "HD MP4",
                  ext: "mp4",
                  estimatedBytes: null,
                  directUrl: bestDirect,
                },
              ],
              audioOptions: [{ id: "m4a", label: "Original Audio Track", badge: "AAC", ext: "mp4", directUrl: bestDirect }],
            };
          }
        }
      }
    }
  }

  // Public TikWM JSON endpoint for public TikTok clips
  if (platform.id === "tiktok") {
    const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(cleanUrl)}&hd=1`, {
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const json = await res.json();
      const d = json?.data;
      if (d && (d.hdplay || d.play)) {
        const qualities: QualityOption[] = [];
        if (d.hdplay) {
          qualities.push({
            id: "1080",
            height: 1080,
            label: "1080p HD (No Watermark)",
            badge: "FHD",
            ext: "mp4",
            estimatedBytes: typeof d.hd_size === "number" ? d.hd_size : null,
            directUrl: d.hdplay,
          });
        }
        if (d.play) {
          qualities.push({
            id: "720",
            height: 720,
            label: "720p Clean MP4",
            badge: "HD",
            ext: "mp4",
            estimatedBytes: typeof d.size === "number" ? d.size : null,
            directUrl: d.play,
          });
        }
        return {
          url: cleanUrl,
          webpageUrl: cleanUrl,
          title: d.title || "TikTok Video",
          uploader: d.author?.nickname || d.author?.unique_id || "TikTok Creator",
          durationSeconds: typeof d.duration === "number" ? d.duration : null,
          thumbnail: d.cover || d.origin_cover || null,
          viewCount: typeof d.play_count === "number" ? d.play_count : null,
          platformId: "tiktok",
          platformName: "TikTok",
          extractor: "TikWM",
          qualities,
          audioOptions: d.music
            ? [{ id: "mp3", label: "Original Sound MP3", badge: "MP3", ext: "mp3", directUrl: d.music }]
            : [{ id: "mp3", label: "MP3 Studio Audio", badge: "MP3", ext: "mp3" }],
        };
      }
    }
  }

  return null;
}

export async function probeMediaUrl(rawUrl: string): Promise<ProbedMedia> {
  sweepExpiredJobs();

  const check = validatePublicMediaUrl(rawUrl);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const ytdlp = await ensureYtDlpBinary();
  const hasFfmpeg = Boolean(locateBinary("ffmpeg"));

  const args = [
    "--dump-single-json",
    "--no-playlist",
    "--no-warnings",
    "--socket-timeout",
    "20",
    check.url,
  ];

  let stdout: string;
  try {
    stdout = await new Promise<string>((resolve, reject) => {
      const child = spawn(/*turbopackIgnore: true*/ ytdlp, args, { windowsHide: true });
      const outChunks: Buffer[] = [];
      const errChunks: Buffer[] = [];

      const timer = setTimeout(() => {
        child.kill("SIGKILL");
        reject(new Error("Timed out while inspecting the media stream. Check the link and try again."));
      }, 35000);

      child.stdout.on("data", (d: Buffer) => outChunks.push(d));
      child.stderr.on("data", (d: Buffer) => errChunks.push(d));

      child.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });

      child.on("close", (code) => {
        clearTimeout(timer);
        if (code === 0 && outChunks.length > 0) {
          resolve(Buffer.concat(outChunks).toString("utf8"));
        } else {
          const stderrText = Buffer.concat(errChunks).toString("utf8").trim();
          const cleanErr =
            stderrText
              .split(/\r?\n/)
              .filter((l) => l.includes("ERROR:"))
              .map((l) => l.replace(/^ERROR:\s*(\[[^\]]+\]\s*[^:]*:\s*)?/i, ""))
              .join(" ") || "Could not extract public media from this URL.";
          reject(new Error(cleanErr));
        }
      });
    });
  } catch (primaryErr) {
    const fallback = await tryPublicCloudSocialFallback(check.url).catch(() => null);
    if (fallback) return fallback;
    throw primaryErr;
  }

  const info = JSON.parse(stdout);
  const target = Array.isArray(info.entries) && info.entries.length > 0 ? info.entries[0] : info;
  const platform = detectPlatform(target.webpage_url || check.url);

  const rawFormats: Array<Record<string, unknown>> = Array.isArray(target.formats) ? target.formats : [];

  let bestAudioSize = 0;
  for (const f of rawFormats) {
    if (f.vcodec === "none" && f.acodec && f.acodec !== "none") {
      const sz = Number(f.filesize || f.filesize_approx || 0);
      if (sz > bestAudioSize) bestAudioSize = sz;
    }
  }

  const heightMap = new Map<number, { bytes: number | null; fps: number }>();
  for (const f of rawFormats) {
    const vcodec = String(f.vcodec || "");
    const acodec = String(f.acodec || "");
    if (vcodec === "none") continue;
    // When running in serverless without ffmpeg, only advertise progressive formats that contain audio
    if (!hasFfmpeg && (!acodec || acodec === "none")) continue;

    const h = Number(f.height || 0);
    if (!h || h < 144) continue;

    const bucket = STANDARD_TIERS.find((t) => Math.abs(t.height - h) <= 60)?.height ?? h;
    const rawSize = Number(f.filesize || f.filesize_approx || 0);
    const hasAudio = acodec && acodec !== "none";
    const totalEst = rawSize > 0 ? rawSize + (hasAudio ? 0 : bestAudioSize) : null;
    const fps = Number(f.fps || 0);

    const prev = heightMap.get(bucket);
    if (!prev || (totalEst && (!prev.bytes || totalEst > prev.bytes))) {
      heightMap.set(bucket, { bytes: totalEst, fps: Math.max(fps, prev?.fps ?? 0) });
    }
  }

  const qualities: QualityOption[] = [];

  for (const tier of STANDARD_TIERS) {
    const found = heightMap.get(tier.height);
    if (found) {
      qualities.push({
        id: String(tier.height),
        height: tier.height,
        label: tier.label,
        badge: found.fps >= 50 ? `${tier.badge} 60fps` : tier.badge,
        ext: "mp4",
        fps: found.fps || undefined,
        estimatedBytes: found.bytes,
      });
    }
  }

  if (qualities.length === 0) {
    const topSize = Number(target.filesize || target.filesize_approx || 0) || null;
    qualities.push(
      {
        id: "best",
        height: null,
        label: "Best Source Quality",
        badge: "MAX MP4",
        ext: "mp4",
        estimatedBytes: topSize,
      },
      {
        id: "720",
        height: 720,
        label: "720p Balanced HD",
        badge: "HD",
        ext: "mp4",
        estimatedBytes: null,
      },
      {
        id: "480",
        height: 480,
        label: "480p Compact",
        badge: "SD",
        ext: "mp4",
        estimatedBytes: null,
      }
    );
  }

  const audioOptions: AudioOption[] = hasFfmpeg
    ? [
        { id: "mp3", label: "MP3 Studio Audio", badge: "320 kbps", ext: "mp3" },
        { id: "m4a", label: "M4A Original Stream", badge: "AAC", ext: "m4a" },
        { id: "wav", label: "WAV Uncompressed", badge: "Lossless", ext: "wav" },
      ]
    : [{ id: "m4a", label: "M4A Original Audio", badge: "AAC Direct", ext: "m4a" }];

  let thumb: string | null = typeof target.thumbnail === "string" ? target.thumbnail : null;
  if (!thumb && Array.isArray(target.thumbnails) && target.thumbnails.length > 0) {
    const last = target.thumbnails[target.thumbnails.length - 1];
    if (last && typeof last.url === "string") thumb = last.url;
  }

  return {
    url: check.url,
    webpageUrl: typeof target.webpage_url === "string" ? target.webpage_url : check.url,
    title: typeof target.title === "string" && target.title.trim() ? target.title.trim() : "Untitled Social Video",
    uploader:
      (typeof target.uploader === "string" && target.uploader) ||
      (typeof target.channel === "string" && target.channel) ||
      platform.shortLabel,
    durationSeconds: typeof target.duration === "number" ? Math.round(target.duration) : null,
    thumbnail: thumb,
    viewCount: typeof target.view_count === "number" ? target.view_count : null,
    platformId: platform.id,
    platformName: platform.name,
    extractor: typeof target.extractor_key === "string" ? target.extractor_key : platform.shortLabel,
    qualities,
    audioOptions,
  };
}

export interface StartDownloadInput {
  url: string;
  title?: string;
  mode: "video" | "audio";
  quality?: string;
  audioFormat?: "mp3" | "m4a" | "wav";
  trimStart?: string;
  trimEnd?: string;
  directUrl?: string;
}

function emitJobUpdate(job: DownloadJob) {
  job.updatedAt = Date.now();
  store.emitter.emit(`job:${job.id}`, { ...job });
}

export function getJob(jobId: string): DownloadJob | undefined {
  return store.jobs.get(jobId);
}

export function subscribeJob(jobId: string, listener: (job: DownloadJob) => void): () => void {
  const channel = `job:${jobId}`;
  store.emitter.on(channel, listener);
  return () => {
    store.emitter.off(channel, listener);
  };
}

/**
 * Atomic single-invocation download helper for Vercel Serverless (/api/stream).
 */
export async function executeServerlessDownload(input: StartDownloadInput): Promise<{
  jobId: string;
  filePath: string;
  fileName: string;
  sizeBytes: number;
  ext: string;
}> {
  sweepExpiredJobs();
  const check = validatePublicMediaUrl(input.url);
  if (!check.valid) throw new Error(check.error);

  const id = crypto.randomUUID();
  const jobDir = path.join(TMP_ROOT, id);
  fs.mkdirSync(jobDir, { recursive: true });

  const mode = input.mode === "audio" ? "audio" : "video";
  const quality = input.quality || "720";
  const audioFormat = input.audioFormat && ["mp3", "m4a", "wav"].includes(input.audioFormat) ? input.audioFormat : "m4a";
  const cleanTitle = sanitizeFileName(input.title || "social-media-clip");
  const suffix = mode === "audio" ? audioFormat.toUpperCase() : quality === "best" ? "MAX" : `${quality}p`;

  // Fast path if probe already resolved a direct public CDN URL (e.g. FxTwitter / TikWM)
  if (input.directUrl) {
    const validDirect = validatePublicMediaUrl(input.directUrl);
    if (validDirect.valid) {
      const resp = await fetch(validDirect.url);
      if (resp.ok) {
        const ext = mode === "audio" ? "mp3" : "mp4";
        const outFile = path.join(jobDir, `output.${ext}`);
        const buf = Buffer.from(await resp.arrayBuffer());
        fs.writeFileSync(/*turbopackIgnore: true*/ outFile, buf);
        return {
          jobId: id,
          filePath: outFile,
          fileName: `${cleanTitle} [${suffix}].${ext}`,
          sizeBytes: buf.length,
          ext,
        };
      }
    }
  }

  const ytdlp = await ensureYtDlpBinary();
  const ffmpeg = locateBinary("ffmpeg");
  const outputTemplate = path.join(jobDir, "output.%(ext)s");

  const args: string[] = ["--no-playlist", "--no-warnings", "-o", outputTemplate];
  if (ffmpeg) {
    args.push("--ffmpeg-location", path.dirname(ffmpeg));
  }

  if (mode === "audio") {
    if (ffmpeg) {
      args.push("-f", "bestaudio/best", "-x", "--audio-format", audioFormat, "--audio-quality", "0");
    } else {
      args.push("-f", "bestaudio[ext=m4a]/bestaudio[ext=mp3]/bestaudio/best");
    }
  } else {
    const h = Number(quality);
    if (ffmpeg) {
      args.push(
        "-S",
        h && h >= 144 ? `res:${h},fps,vcodec:h264,acodec:m4a` : "res,fps,vcodec:h264,acodec:m4a",
        "-f",
        h && h >= 144 ? `bestvideo[height<=${h}]+bestaudio/best[height<=${h}]/best` : "bestvideo+bestaudio/best",
        "--merge-output-format",
        "mp4"
      );
    } else {
      // Progressive combined H.264 + AAC stream when ffmpeg is absent in serverless
      args.push(
        "-S",
        h && h >= 144 ? `res:${h},fps,vcodec:h264,acodec:m4a` : "res,fps,vcodec:h264,acodec:m4a",
        "-f",
        h && h >= 144
          ? `best[height<=${h}][ext=mp4][vcodec^=avc1][acodec!=none]/best[height<=${h}][ext=mp4][acodec!=none]/best[ext=mp4][acodec!=none]/best`
          : "best[ext=mp4][vcodec^=avc1][acodec!=none]/best[ext=mp4][acodec!=none]/best"
      );
    }
  }

  args.push(check.url);

  try {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(/*turbopackIgnore: true*/ ytdlp, args, { windowsHide: true });
      const errLines: string[] = [];
      const timer = setTimeout(() => {
        child.kill("SIGKILL");
        reject(new Error("Serverless transfer timed out after 52s. Try a lower resolution or shorter clip."));
      }, 52000);

      child.stderr.on("data", (d: Buffer) => errLines.push(d.toString("utf8")));
      child.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        if (code === 0) resolve();
        else {
          const msg =
            errLines
              .join("\n")
              .split(/\r?\n/)
              .filter((l) => l.includes("ERROR:"))
              .map((l) => l.replace(/^ERROR:\s*(\[[^\]]+\]\s*[^:]*:\s*)?/i, ""))
              .join(" ") || "Cloud extractor could not fetch this stream.";
          reject(new Error(msg));
        }
      });
    });
  } catch (err) {
    // Try cloud social fallback if yt-dlp was blocked on datacenter IP
    const fallback = await tryPublicCloudSocialFallback(check.url).catch(() => null);
    const fallbackUrl =
      mode === "audio"
        ? fallback?.audioOptions[0]?.directUrl || fallback?.qualities[0]?.directUrl
        : fallback?.qualities[0]?.directUrl;
    if (fallbackUrl) {
      const resp = await fetch(fallbackUrl);
      if (resp.ok) {
        const ext = mode === "audio" ? "mp3" : "mp4";
        const outFile = path.join(jobDir, `output.${ext}`);
        const buf = Buffer.from(await resp.arrayBuffer());
        fs.writeFileSync(/*turbopackIgnore: true*/ outFile, buf);
        return {
          jobId: id,
          filePath: outFile,
          fileName: `${cleanTitle} [${suffix}].${ext}`,
          sizeBytes: buf.length,
          ext,
        };
      }
    }
    cleanupJobFiles(id);
    throw err;
  }

  const files = fs
    .readdirSync(/*turbopackIgnore: true*/ jobDir)
    .filter((f) => !f.endsWith(".part") && !f.endsWith(".ytdl") && !f.endsWith(".temp"));

  if (files.length === 0) {
    cleanupJobFiles(id);
    throw new Error("Extractor finished without writing an output file.");
  }

  let chosen = files[0];
  let maxBytes = 0;
  for (const f of files) {
    const st = fs.statSync(/*turbopackIgnore: true*/ path.join(jobDir, f));
    if (st.size > maxBytes) {
      maxBytes = st.size;
      chosen = f;
    }
  }

  const fullOut = path.join(jobDir, chosen);
  const ext = path.extname(chosen).replace(/^\./, "") || (mode === "audio" ? audioFormat : "mp4");

  return {
    jobId: id,
    filePath: fullOut,
    fileName: `${cleanTitle} [${suffix}].${ext}`,
    sizeBytes: maxBytes,
    ext,
  };
}

export function startDownloadJob(input: StartDownloadInput): DownloadJob {
  sweepExpiredJobs();

  const check = validatePublicMediaUrl(input.url);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const ytdlp = locateBinary("yt-dlp");
  if (!ytdlp) {
    throw new Error("yt-dlp binary was not found on this machine.");
  }
  const ffmpeg = locateBinary("ffmpeg");

  const id = crypto.randomUUID();
  const jobDir = path.join(TMP_ROOT, id);
  fs.mkdirSync(jobDir, { recursive: true });

  const mode = input.mode === "audio" ? "audio" : "video";
  const quality = input.quality || "1080";
  const audioFormat = input.audioFormat && ["mp3", "m4a", "wav"].includes(input.audioFormat) ? input.audioFormat : "mp3";
  const cleanTitle = sanitizeFileName(input.title || "social-media-clip");

  const job: DownloadJob = {
    id,
    url: check.url,
    title: cleanTitle,
    mode,
    quality,
    audioFormat,
    stage: "probing",
    percent: 2,
    speedText: "",
    etaText: "",
    statusDetail: "Negotiating stream manifest...",
    outputFilePath: null,
    downloadFileName: null,
    fileSizeBytes: null,
    error: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  store.jobs.set(id, job);

  const outputTemplate = path.join(jobDir, "output.%(ext)s");
  const args: string[] = [
    "--no-playlist",
    "--newline",
    "--progress",
    "--no-warnings",
    "--concurrent-fragments",
    "4",
    "-o",
    outputTemplate,
  ];

  if (ffmpeg) {
    args.push("--ffmpeg-location", path.dirname(ffmpeg));
  }

  const startTs = normalizeTimestamp(input.trimStart);
  const endTs = normalizeTimestamp(input.trimEnd);
  if (startTs || endTs) {
    const range = `*${startTs || "0"}-${endTs || "inf"}`;
    args.push("--download-sections", range, "--force-keyframes-at-cuts");
  }

  if (mode === "audio") {
    args.push("-f", "bestaudio/best", "-x", "--audio-format", audioFormat, "--audio-quality", "0");
  } else {
    const h = Number(quality);
    if (h && h >= 144) {
      args.push(
        "-S",
        `res:${h},fps,vcodec:h264,acodec:m4a`,
        "-f",
        `bestvideo[height<=${h}]+bestaudio/best[height<=${h}]/best`,
        "--merge-output-format",
        "mp4",
        "--postprocessor-args",
        "Merger+ffmpeg:-movflags +faststart"
      );
    } else {
      args.push(
        "-S",
        "res,fps,vcodec:h264,acodec:m4a",
        "-f",
        "bestvideo+bestaudio/best",
        "--merge-output-format",
        "mp4",
        "--postprocessor-args",
        "Merger+ffmpeg:-movflags +faststart"
      );
    }
  }

  args.push(check.url);

  const child = spawn(/*turbopackIgnore: true*/ ytdlp, args, { windowsHide: true });
  const errLines: string[] = [];

  const parseLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    const dlMatch = trimmed.match(/\[download\]\s+(\d+(?:\.\d+)?)%(?:\s+of\s+~?[\d.]+\w+)?(?:\s+at\s+([^\s]+))?(?:\s+ETA\s+([^\s]+))?/i);
    if (dlMatch) {
      const pct = Math.min(97, Math.max(job.percent, parseFloat(dlMatch[1])));
      job.stage = "downloading";
      job.percent = Math.round(pct * 10) / 10;
      if (dlMatch[2] && dlMatch[2] !== "Unknown") job.speedText = dlMatch[2];
      if (dlMatch[3] && dlMatch[3] !== "Unknown") job.etaText = dlMatch[3];
      job.statusDetail = `Downloading media stream (${job.percent.toFixed(0)}%)`;
      emitJobUpdate(job);
      return;
    }

    if (trimmed.includes("[Merger]") || trimmed.includes("[ExtractAudio]") || trimmed.includes("[Fixup")) {
      job.stage = "merging";
      job.percent = 98;
      job.etaText = "00:01";
      job.statusDetail = mode === "audio" ? `Encoding ${audioFormat.toUpperCase()} audio...` : "Remuxing video & audio into MP4...";
      emitJobUpdate(job);
    }
  };

  let stdoutRemainder = "";
  child.stdout.on("data", (chunk: Buffer) => {
    stdoutRemainder += chunk.toString("utf8");
    const lines = stdoutRemainder.split(/\r?\n/);
    stdoutRemainder = lines.pop() ?? "";
    for (const l of lines) parseLine(l);
  });

  child.stderr.on("data", (chunk: Buffer) => {
    const text = chunk.toString("utf8");
    for (const l of text.split(/\r?\n/)) {
      if (l.trim()) errLines.push(l.trim());
    }
  });

  child.on("error", (err) => {
    job.stage = "failed";
    job.error = err.message;
    job.statusDetail = "Failed to start extractor process.";
    emitJobUpdate(job);
    cleanupJobFiles(id);
  });

  child.on("close", (code) => {
    if (stdoutRemainder) parseLine(stdoutRemainder);

    if (code !== 0) {
      const errMsg =
        errLines
          .filter((l) => l.includes("ERROR:"))
          .map((l) => l.replace(/^ERROR:\s*(\[[^\]]+\]\s*[^:]*:\s*)?/i, ""))
          .join(" ") || "Download failed. The stream may be private, region-locked, or DRM-protected.";
      job.stage = "failed";
      job.error = errMsg;
      job.statusDetail = errMsg;
      emitJobUpdate(job);
      cleanupJobFiles(id);
      return;
    }

    try {
      const files = fs
        .readdirSync(/*turbopackIgnore: true*/ jobDir)
        .filter((f) => !f.endsWith(".part") && !f.endsWith(".ytdl") && !f.endsWith(".temp"));

      if (files.length === 0) {
        throw new Error("Extractor completed without producing an output file.");
      }

      let chosen = files[0];
      let maxBytes = 0;
      for (const f of files) {
        const st = fs.statSync(/*turbopackIgnore: true*/ path.join(jobDir, f));
        if (st.size > maxBytes) {
          maxBytes = st.size;
          chosen = f;
        }
      }

      const fullOut = path.join(jobDir, chosen);
      const ext = path.extname(chosen).replace(/^\./, "") || (mode === "audio" ? audioFormat : "mp4");
      const suffix = mode === "audio" ? audioFormat.toUpperCase() : quality === "best" ? "MAX" : `${quality}p`;

      const finalizeJob = (finalPath: string, finalExt: string) => {
        const finalStat = fs.statSync(/*turbopackIgnore: true*/ finalPath);
        job.outputFilePath = finalPath;
        job.fileSizeBytes = finalStat.size;
        job.downloadFileName = `${cleanTitle} [${suffix}].${finalExt}`;
        job.stage = "completed";
        job.percent = 100;
        job.etaText = "00:00";
        job.statusDetail = "Ready to save";
        emitJobUpdate(job);
      };

      const ffprobe = locateBinary("ffprobe");
      if (mode === "video" && ffmpeg && ffprobe) {
        let vCodec = "";
        let aCodec = "";
        try {
          vCodec = execFileSync(
            /*turbopackIgnore: true*/ ffprobe,
            ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name", "-of", "default=noprint_wrappers=1:nokey=1", fullOut],
            { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
          ).trim().toLowerCase();
          aCodec = execFileSync(
            /*turbopackIgnore: true*/ ffprobe,
            ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=codec_name", "-of", "default=noprint_wrappers=1:nokey=1", fullOut],
            { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
          ).trim().toLowerCase();
        } catch {
          // proceed with original if probe fails
        }

        const needsVideoTranscode = Boolean(vCodec && vCodec !== "h264");
        const needsAudioTranscode = Boolean(aCodec && aCodec !== "aac");

        if (needsVideoTranscode || needsAudioTranscode) {
          job.stage = "merging";
          job.percent = 99;
          job.statusDetail = "Converting stream to universal H.264 MP4...";
          emitJobUpdate(job);

          const compatPath = path.join(jobDir, "output_compat.mp4");
          const ffArgs = [
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            fullOut,
            ...(needsVideoTranscode
              ? ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p"]
              : ["-c:v", "copy"]),
            ...(needsAudioTranscode ? ["-c:a", "aac", "-b:a", "192k"] : ["-c:a", "copy"]),
            "-movflags",
            "+faststart",
            compatPath,
          ];

          const transcodeChild = spawn(/*turbopackIgnore: true*/ ffmpeg, ffArgs, { windowsHide: true });
          transcodeChild.on("close", (ffCode) => {
            try {
              if (ffCode === 0 && fs.existsSync(/*turbopackIgnore: true*/ compatPath)) {
                fs.rmSync(/*turbopackIgnore: true*/ fullOut, { force: true });
                finalizeJob(compatPath, "mp4");
              } else {
                finalizeJob(fullOut, ext);
              }
            } catch (err) {
              job.stage = "failed";
              job.error = err instanceof Error ? err.message : "Failed to finalize compatible MP4.";
              job.statusDetail = job.error;
              emitJobUpdate(job);
              cleanupJobFiles(id);
            }
          });
          return;
        }
      }

      finalizeJob(fullOut, ext);
    } catch (e) {
      job.stage = "failed";
      job.error = e instanceof Error ? e.message : "Failed to finalize output file.";
      job.statusDetail = job.error;
      emitJobUpdate(job);
      cleanupJobFiles(id);
    }
  });

  return job;
}
