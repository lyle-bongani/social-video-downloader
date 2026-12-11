"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  ClipboardText,
  DownloadSimple,
  Scissors,
  CheckCircle,
  WarningCircle,
  Queue,
  Sparkle,
  Trash,
  MusicNotes,
  VideoCamera,
  ArrowsClockwise,
} from "@phosphor-icons/react";
import { detectPlatform } from "@/lib/platforms";
import type { ProbedMedia, DownloadJob } from "@/lib/ytdlp";
import { MagneticButton } from "./MagneticButton";
import { PrismCanvas } from "./PrismCanvas";

const SAMPLE_PUBLIC_URL = "https://www.youtube.com/watch?v=aqz-KE-bpKQ";
const API_BASE = (process.env.NEXT_PUBLIC_API_BASE || "").replace(/\/$/, "");

interface BatchItem {
  id: string;
  url: string;
  platform: string;
  jobId: string | null;
  stage: DownloadJob["stage"] | "idle";
  percent: number;
  downloadFileName: string | null;
  error: string | null;
}

function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "Auto size";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatDuration(seconds: number | null): string {
  if (!seconds || seconds <= 0) return "Live / Clip";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function DownloaderWorkspace() {
  const reduceMotion = useReducedMotion();

  const [modeView, setModeView] = useState<"single" | "batch">("single");
  const [urlInput, setUrlInput] = useState("");
  const [probeError, setProbeError] = useState<string | null>(null);
  const [isProbing, setIsProbing] = useState(false);
  const [media, setMedia] = useState<ProbedMedia | null>(null);

  const [outputMode, setOutputMode] = useState<"video" | "audio">("video");
  const [selectedQuality, setSelectedQuality] = useState<string>("1080");
  const [selectedAudio, setSelectedAudio] = useState<"mp3" | "m4a" | "wav">("mp3");

  const [showTrim, setShowTrim] = useState(false);
  const [trimStart, setTrimStart] = useState("");
  const [trimEnd, setTrimEnd] = useState("");

  const [activeJob, setActiveJob] = useState<DownloadJob | null>(null);
  const [lastBlobUrl, setLastBlobUrl] = useState<string | null>(null);
  const [isServerlessEnv, setIsServerlessEnv] = useState(false);
  const [recentSaves, setRecentSaves] = useState<Array<{ id: string; name: string; size: number | null }>>([]);

  // Batch queue state
  const [batchText, setBatchText] = useState("");
  const [batchMode, setBatchMode] = useState<"video" | "audio">("video");
  const [batchQuality, setBatchQuality] = useState<string>("1080");
  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [isBatchRunning, setIsBatchRunning] = useState(false);

  const eventSourceRef = useRef<EventSource | null>(null);
  const downloadedJobIdsRef = useRef<Set<string>>(new Set());

  const detected = urlInput.trim() ? detectPlatform(urlInput) : null;

  useEffect(() => {
    if (API_BASE) {
      setIsServerlessEnv(true);
    }
    fetch(`${API_BASE}/api/health`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.serverless) setIsServerlessEnv(true);
      })
      .catch(() => {});
  }, []);

  const triggerBrowserSave = useCallback((job: DownloadJob) => {
    if (downloadedJobIdsRef.current.has(job.id)) return;
    downloadedJobIdsRef.current.add(job.id);

    const anchor = document.createElement("a");
    anchor.href = `${API_BASE}/api/file/${encodeURIComponent(job.id)}`;
    anchor.download = job.downloadFileName || "download.mp4";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    setRecentSaves((prev) => [
      { id: job.id, name: job.downloadFileName || job.title, size: job.fileSizeBytes },
      ...prev.filter((item) => item.id !== job.id).slice(0, 4),
    ]);
  }, []);

  const inspectStream = useCallback(async (rawTargetUrl?: string) => {
    const candidate = (rawTargetUrl ?? urlInput).trim();
    if (!candidate) {
      setProbeError("Paste a public video or audio URL above first.");
      return;
    }

    setProbeError(null);
    setIsProbing(true);
    setActiveJob(null);

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    try {
      const res = await fetch(`${API_BASE}/api/probe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: candidate }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Could not read stream metadata from that URL.");
      }

      const probed: ProbedMedia = data.media;
      setMedia(probed);

      // Pick best sensible default resolution (prefer 1080p if present, else top available)
      const has1080 = probed.qualities.find((q) => q.id === "1080");
      setSelectedQuality(has1080 ? "1080" : probed.qualities[0]?.id || "best");
      if (probed.audioOptions.length > 0 && !probed.audioOptions.some((a) => a.id === selectedAudio)) {
        setSelectedAudio(probed.audioOptions[0].id);
      }
      if (probed.platformId === "soundcloud") {
        setOutputMode("audio");
      }
    } catch (err) {
      setMedia(null);
      setProbeError(err instanceof Error ? err.message : "Failed to inspect URL.");
    } finally {
      setIsProbing(false);
    }
  }, [urlInput]);

  // Global paste shortcut when not typing inside an input/textarea
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag === "input" || activeTag === "textarea") return;
      const text = e.clipboardData?.getData("text")?.trim();
      if (text && (text.startsWith("http://") || text.startsWith("https://"))) {
        setModeView("single");
        setUrlInput(text);
        inspectStream(text);
      }
    };
    window.addEventListener("paste", handleGlobalPaste);
    return () => window.removeEventListener("paste", handleGlobalPaste);
  }, [inspectStream]);

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  const handleClipboardPaste = async () => {
    setProbeError(null);
    try {
      const clip = await navigator.clipboard.readText();
      const trimmed = clip.trim();
      if (!trimmed) {
        setProbeError("Your clipboard is empty. Copy a video link first.");
        return;
      }
      setUrlInput(trimmed);
      if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
        inspectStream(trimmed);
      }
    } catch {
      const inputEl = document.getElementById("stream-url-input") as HTMLInputElement | null;
      inputEl?.focus();
      setProbeError("Clipboard permission was declined. Press Ctrl+V inside the URL box.");
    }
  };

  const startSingleDownload = async () => {
    if (!media) return;
    setProbeError(null);
    setLastBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    const chosenVideoOpt = media.qualities.find((q) => q.id === selectedQuality);
    const chosenAudioOpt = media.audioOptions.find((a) => a.id === selectedAudio);
    const directUrl = outputMode === "video" ? chosenVideoOpt?.directUrl : chosenAudioOpt?.directUrl;

    // Atomic single-invocation streaming path on Vercel Serverless (or when direct CDN URL resolved)
    if (isServerlessEnv || directUrl) {
      const tempId = `cloud-${Date.now()}`;
      setActiveJob({
        id: tempId,
        url: media.url,
        title: media.title,
        mode: outputMode,
        quality: selectedQuality,
        audioFormat: selectedAudio,
        stage: "downloading",
        percent: 18,
        speedText: "Cloud stream",
        etaText: "",
        statusDetail: "Fetching stream on serverless edge...",
        outputFilePath: null,
        downloadFileName: null,
        fileSizeBytes: null,
        error: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });

      try {
        const res = await fetch(`${API_BASE}/api/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: media.url,
            title: media.title,
            mode: outputMode,
            quality: selectedQuality,
            audioFormat: selectedAudio,
            trimStart: showTrim ? trimStart : undefined,
            trimEnd: showTrim ? trimEnd : undefined,
            directUrl,
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          throw new Error(errData?.error || `Stream failed (${res.status}).`);
        }

        const totalLen = Number(res.headers.get("content-length") || 0);
        const rawHeaderName = res.headers.get("x-file-name");
        const decodedName = rawHeaderName
          ? decodeURIComponent(rawHeaderName)
          : `${media.title}.${outputMode === "audio" ? selectedAudio : "mp4"}`;

        const reader = res.body?.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;

        if (reader) {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              chunks.push(value);
              received += value.byteLength;
              const pct = totalLen > 0 ? Math.min(99, Math.max(20, (received / totalLen) * 100)) : 75;
              setActiveJob((prev) =>
                prev
                  ? {
                      ...prev,
                      percent: pct,
                      statusDetail: `Receiving ${formatBytes(received)}...`,
                    }
                  : prev
              );
            }
          }
        }

        const blob = new Blob(chunks as BlobPart[], {
          type: res.headers.get("content-type") || "application/octet-stream",
        });
        const blobUrl = URL.createObjectURL(blob);
        setLastBlobUrl(blobUrl);

        const anchor = document.createElement("a");
        anchor.href = blobUrl;
        anchor.download = decodedName;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);

        setRecentSaves((prev) => [
          { id: tempId, name: decodedName, size: blob.size },
          ...prev.slice(0, 4),
        ]);

        setActiveJob({
          id: tempId,
          url: media.url,
          title: media.title,
          mode: outputMode,
          quality: selectedQuality,
          audioFormat: selectedAudio,
          stage: "completed",
          percent: 100,
          speedText: "",
          etaText: "00:00",
          statusDetail: "Ready to save",
          outputFilePath: null,
          downloadFileName: decodedName,
          fileSizeBytes: blob.size,
          error: null,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Serverless stream failed.";
        setActiveJob((prev) => (prev ? { ...prev, stage: "failed", error: msg, statusDetail: msg } : null));
      }
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/download`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: media.url,
          title: media.title,
          mode: outputMode,
          quality: selectedQuality,
          audioFormat: selectedAudio,
          trimStart: showTrim ? trimStart : undefined,
          trimEnd: showTrim ? trimEnd : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Failed to initiate download.");
      }

      const initialJob: DownloadJob = data.job;
      setActiveJob(initialJob);

      const es = new EventSource(`${API_BASE}/api/progress/${encodeURIComponent(initialJob.id)}`);
      eventSourceRef.current = es;

      es.onmessage = (ev) => {
        try {
          const updated: DownloadJob = JSON.parse(ev.data);
          setActiveJob(updated);
          if (updated.stage === "completed") {
            es.close();
            eventSourceRef.current = null;
            triggerBrowserSave(updated);
          } else if (updated.stage === "failed") {
            es.close();
            eventSourceRef.current = null;
          }
        } catch {
          // ignore malformed event
        }
      };

      es.onerror = () => {
        es.close();
        eventSourceRef.current = null;
      };
    } catch (err) {
      setProbeError(err instanceof Error ? err.message : "Could not start download job.");
    }
  };

  const runBatchDownloads = async () => {
    const lines = batchText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.startsWith("http://") || l.startsWith("https://"))
      .slice(0, 10);

    if (lines.length === 0) {
      setProbeError("Enter at least one valid https:// link per line (up to 10 links).");
      return;
    }

    setProbeError(null);
    setIsBatchRunning(true);

    const initialList: BatchItem[] = lines.map((u, idx) => ({
      id: `${Date.now()}-${idx}`,
      url: u,
      platform: detectPlatform(u).shortLabel,
      jobId: null,
      stage: "idle",
      percent: 0,
      downloadFileName: null,
      error: null,
    }));
    setBatchItems(initialList);

    for (const item of initialList) {
      setBatchItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, stage: "probing", percent: 5 } : x))
      );

      // Serverless (Vercel): each item is fetched in one atomic streaming request
      if (isServerlessEnv) {
        try {
          setBatchItems((prev) =>
            prev.map((x) => (x.id === item.id ? { ...x, stage: "downloading", percent: 35 } : x))
          );
          const res = await fetch(`${API_BASE}/api/stream`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              url: item.url,
              mode: batchMode,
              quality: batchQuality,
              audioFormat: "m4a",
            }),
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => null);
            throw new Error(errData?.error || `Stream failed (${res.status}).`);
          }
          const rawName = res.headers.get("x-file-name");
          const fileName = rawName ? decodeURIComponent(rawName) : `download.${batchMode === "audio" ? "m4a" : "mp4"}`;
          const blob = await res.blob();
          const blobUrl = URL.createObjectURL(blob);
          const anchor = document.createElement("a");
          anchor.href = blobUrl;
          anchor.download = fileName;
          document.body.appendChild(anchor);
          anchor.click();
          document.body.removeChild(anchor);
          setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
          setBatchItems((prev) =>
            prev.map((x) =>
              x.id === item.id ? { ...x, stage: "completed", percent: 100, downloadFileName: fileName } : x
            )
          );
        } catch (e) {
          setBatchItems((prev) =>
            prev.map((x) =>
              x.id === item.id
                ? { ...x, stage: "failed", error: e instanceof Error ? e.message : "Network error" }
                : x
            )
          );
        }
        continue;
      }

      await new Promise<void>((resolve) => {
        fetch(`${API_BASE}/api/download`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: item.url,
            mode: batchMode,
            quality: batchQuality,
            audioFormat: "mp3",
          }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (!data?.ok || !data?.job) {
              setBatchItems((prev) =>
                prev.map((x) =>
                  x.id === item.id
                    ? { ...x, stage: "failed", error: data?.error || "Failed" }
                    : x
                )
              );
              resolve();
              return;
            }

            const job: DownloadJob = data.job;
            const es = new EventSource(`${API_BASE}/api/progress/${encodeURIComponent(job.id)}`);
            es.onmessage = (ev) => {
              try {
                const updated: DownloadJob = JSON.parse(ev.data);
                setBatchItems((prev) =>
                  prev.map((x) =>
                    x.id === item.id
                      ? {
                          ...x,
                          jobId: updated.id,
                          stage: updated.stage,
                          percent: updated.percent,
                          downloadFileName: updated.downloadFileName,
                          error: updated.error,
                        }
                      : x
                  )
                );
                if (updated.stage === "completed") {
                  es.close();
                  triggerBrowserSave(updated);
                  resolve();
                } else if (updated.stage === "failed") {
                  es.close();
                  resolve();
                }
              } catch {
                // ignore
              }
            };
            es.onerror = () => {
              es.close();
              resolve();
            };
          })
          .catch((e) => {
            setBatchItems((prev) =>
              prev.map((x) =>
                x.id === item.id
                  ? { ...x, stage: "failed", error: e instanceof Error ? e.message : "Network error" }
                  : x
              )
            );
            resolve();
          });
      });
    }

    setIsBatchRunning(false);
  };

  return (
    <section
      id="extractor"
      className="relative min-h-[calc(100dvh-4rem)] w-full overflow-hidden pt-10 pb-16 lg:pt-16 lg:pb-24 flex items-center"
    >
      <PrismCanvas />

      <div className="relative z-10 mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Strict 4-Element Hero Stack */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* Element 1: Single Page-Wide Eyebrow */}
            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="font-mono text-xs uppercase tracking-[0.2em] text-accent"
            >
              Universal Stream Extractor
            </motion.p>

            {/* Element 2: 2-Line Display Headline */}
            <motion.h1
              initial={reduceMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.06 }}
              className="text-4xl sm:text-5xl lg:text-[3.65rem] font-semibold tracking-tighter leading-[1.04] text-ink max-w-[16ch]"
            >
              Every social stream, saved in original quality.
            </motion.h1>

            {/* Element 3: Concise Subtext (16 words, <= 20 words floor) */}
            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.12 }}
              className="text-base sm:text-lg text-ink-secondary leading-relaxed max-w-[54ch]"
            >
              Paste any YouTube, TikTok, Instagram, X, or Reddit link for instant 4K MP4 or lossless audio.
            </motion.p>

            {/* Element 4: Interactive Input Deck & Primary CTAs */}
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.18 }}
              className="frosted-panel rounded-2xl p-4 sm:p-5 flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={modeView === "single" ? "stream-url-input" : "batch-url-input"}
                  className="text-xs font-medium text-ink-secondary"
                >
                  {modeView === "single"
                    ? "Public Video, Short, Reel, or Audio URL"
                    : "Batch Queue (one public URL per line, up to 10)"}
                </label>

                <div className="inline-flex items-center rounded-full border border-line bg-obsidian/70 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setModeView("single");
                      setProbeError(null);
                    }}
                    className={`rounded-full px-3 py-1 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      modeView === "single"
                        ? "bg-accent text-on-accent"
                        : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    Single Link
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModeView("batch");
                      setProbeError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      modeView === "batch"
                        ? "bg-accent text-on-accent"
                        : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    <Queue size={14} weight="bold" aria-hidden="true" />
                    Batch Queue
                  </button>
                </div>
              </div>

              {modeView === "single" ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    inspectStream();
                  }}
                  className="flex flex-col gap-3"
                >
                  <div className="relative flex items-center">
                    <input
                      id="stream-url-input"
                      name="streamUrl"
                      type="url"
                      value={urlInput}
                      onChange={(e) => {
                        setUrlInput(e.target.value);
                        if (probeError) setProbeError(null);
                      }}
                      placeholder="https://www.youtube.com/watch?v=... or TikTok / Instagram / X URL"
                      autoComplete="off"
                      spellCheck={false}
                      className="w-full rounded-xl border border-line-strong bg-obsidian/90 px-4 py-3.5 pr-28 text-sm sm:text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none transition-colors"
                    />
                    {detected && (
                      <span className="pointer-events-none absolute right-3 rounded-full bg-accent-soft border border-accent/35 px-2.5 py-1 font-mono text-[11px] font-medium text-accent">
                        {detected.shortLabel}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <MagneticButton type="submit" disabled={isProbing} variant="primary">
                      <Sparkle size={16} weight="fill" aria-hidden="true" />
                      {isProbing ? "Inspecting..." : "Inspect Link"}
                    </MagneticButton>

                    <MagneticButton
                      type="button"
                      variant="secondary"
                      onClick={handleClipboardPaste}
                      disabled={isProbing}
                    >
                      <ClipboardText size={16} weight="regular" aria-hidden="true" />
                      Auto-Paste
                    </MagneticButton>

                    <MagneticButton
                      type="button"
                      variant="ghost"
                      disabled={isProbing}
                      onClick={() => {
                        setUrlInput(SAMPLE_PUBLIC_URL);
                        inspectStream(SAMPLE_PUBLIC_URL);
                      }}
                    >
                      Load Sample
                    </MagneticButton>

                    {urlInput && (
                      <button
                        type="button"
                        aria-label="Clear URL input"
                        onClick={() => {
                          setUrlInput("");
                          setMedia(null);
                          setActiveJob(null);
                          setProbeError(null);
                        }}
                        className="ml-auto inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs text-ink-muted hover:text-ink transition-colors cursor-pointer"
                      >
                        <Trash size={14} aria-hidden="true" />
                        Reset
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <div className="flex flex-col gap-3">
                  <textarea
                    id="batch-url-input"
                    rows={4}
                    value={batchText}
                    onChange={(e) => setBatchText(e.target.value)}
                    placeholder={"https://youtu.be/...\nhttps://www.tiktok.com/@creator/video/..."}
                    className="w-full rounded-xl border border-line-strong bg-obsidian/90 p-3.5 font-mono text-xs sm:text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setBatchMode("video")}
                        className={`rounded-full px-3 py-1.5 text-xs font-medium border cursor-pointer whitespace-nowrap ${
                          batchMode === "video"
                            ? "border-accent bg-accent-soft text-accent"
                            : "border-line text-ink-secondary"
                        }`}
                      >
                        MP4 Video ({batchQuality}p)
                      </button>
                      <button
                        type="button"
                        onClick={() => setBatchMode("audio")}
                        className={`rounded-full px-3 py-1.5 text-xs font-medium border cursor-pointer whitespace-nowrap ${
                          batchMode === "audio"
                            ? "border-accent bg-accent-soft text-accent"
                            : "border-line text-ink-secondary"
                        }`}
                      >
                        MP3 320kbps
                      </button>
                      {batchMode === "video" && (
                        <select
                          aria-label="Batch video resolution"
                          value={batchQuality}
                          onChange={(e) => setBatchQuality(e.target.value)}
                          className="rounded-full border border-line bg-obsidian px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
                        >
                          <option value="2160">2160p 4K</option>
                          <option value="1080">1080p FHD</option>
                          <option value="720">720p HD</option>
                          <option value="480">480p SD</option>
                        </select>
                      )}
                    </div>

                    <MagneticButton
                      type="button"
                      variant="primary"
                      disabled={isBatchRunning}
                      onClick={runBatchDownloads}
                    >
                      <DownloadSimple size={16} weight="bold" aria-hidden="true" />
                      {isBatchRunning ? "Running Queue..." : "Start Batch"}
                    </MagneticButton>
                  </div>
                </div>
              )}

              {probeError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-400/40 bg-red-950/40 px-3.5 py-2.5 text-xs sm:text-sm text-red-200"
                >
                  <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-red-400" />
                  <span>{probeError}</span>
                </div>
              )}
            </motion.div>
          </div>

          {/* Right Column: Live Extraction Studio Deck */}
          <div className="lg:col-span-5">
            <div className="frosted-panel rounded-2xl p-5 sm:p-6 min-h-[430px] flex flex-col justify-between">
              <AnimatePresence mode="wait">
                {modeView === "batch" && batchItems.length > 0 ? (
                  <motion.div
                    key="batch-view"
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="flex flex-col gap-4"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-semibold text-ink">Batch Transfer Queue</h2>
                      <span className="font-mono text-xs text-ink-secondary">
                        {batchItems.filter((i) => i.stage === "completed").length}/{batchItems.length} saved
                      </span>
                    </div>

                    <div className="flex flex-col gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                      {batchItems.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-line bg-obsidian/75 p-3 flex flex-col gap-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-mono text-xs text-ink-secondary max-w-[220px]">
                              {item.downloadFileName || item.url}
                            </span>
                            <span className="rounded-full bg-panel px-2 py-0.5 font-mono text-[10px] text-accent">
                              {item.platform}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-panel">
                            <div
                              style={{ transform: `scaleX(${Math.max(0.03, item.percent / 100)})` }}
                              className={`h-full w-full origin-left transition-transform duration-200 ${
                                item.stage === "failed" ? "bg-red-400" : "bg-accent"
                              }`}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-ink-muted">
                            <span className="capitalize">{item.error || item.stage}</span>
                            {item.stage === "completed" && item.jobId && (
                              <a
                                href={`/api/file/${encodeURIComponent(item.jobId)}`}
                                className="font-medium text-accent hover:underline"
                              >
                                Save again
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                ) : isProbing ? (
                  /* Skeleton Loader matching Probed Card Geometry */
                  <motion.div
                    key="skeleton"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    aria-busy="true"
                    aria-label="Inspecting media stream"
                    className="flex flex-col gap-4 animate-pulse"
                  >
                    <div className="aspect-video w-full rounded-xl bg-panel" />
                    <div className="h-5 w-4/5 rounded-lg bg-panel" />
                    <div className="h-4 w-2/5 rounded-lg bg-panel" />
                    <div className="grid grid-cols-2 gap-2.5 pt-2">
                      <div className="h-11 rounded-xl bg-panel" />
                      <div className="h-11 rounded-xl bg-panel" />
                      <div className="h-11 rounded-xl bg-panel" />
                      <div className="h-11 rounded-xl bg-panel" />
                    </div>
                    <div className="h-12 w-full rounded-full bg-panel mt-2" />
                  </motion.div>
                ) : media ? (
                  /* Probed Stream Studio Card */
                  <motion.div
                    key={media.url}
                    initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="flex flex-col gap-4"
                  >
                    {/* Clean Thumbnail Frame */}
                    <div className="overflow-hidden rounded-xl border border-line bg-obsidian">
                      {media.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={media.thumbnail}
                          alt={media.title}
                          className="aspect-video w-full object-cover"
                        />
                      ) : (
                        <div className="aspect-video w-full flex items-center justify-center bg-panel text-ink-muted text-xs font-mono">
                          Stream Preview Ready
                        </div>
                      )}
                    </div>

                    {/* Metadata Header */}
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2 text-xs font-mono text-ink-secondary">
                        <span className="text-accent">{media.platformName}</span>
                        <span>{formatDuration(media.durationSeconds)}</span>
                      </div>
                      <h2 className="text-base font-semibold leading-snug text-ink line-clamp-2">
                        {media.title}
                      </h2>
                      <p className="text-xs text-ink-muted truncate">Channel: {media.uploader}</p>
                    </div>

                    {/* Mode Switcher: Video MP4 vs Audio Stem */}
                    <div className="grid grid-cols-2 rounded-full border border-line bg-obsidian p-1 text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => setOutputMode("video")}
                        className={`relative flex items-center justify-center gap-1.5 rounded-full py-2 transition-colors cursor-pointer ${
                          outputMode === "video" ? "text-on-accent" : "text-ink-secondary hover:text-ink"
                        }`}
                      >
                        {outputMode === "video" && (
                          <motion.span
                            layoutId="studioModePill"
                            transition={{ type: "spring", stiffness: 360, damping: 28 }}
                            className="absolute inset-0 rounded-full bg-accent"
                          />
                        )}
                        <VideoCamera size={15} weight="bold" className="relative z-10" />
                        <span className="relative z-10">Video MP4</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setOutputMode("audio")}
                        className={`relative flex items-center justify-center gap-1.5 rounded-full py-2 transition-colors cursor-pointer ${
                          outputMode === "audio" ? "text-on-accent" : "text-ink-secondary hover:text-ink"
                        }`}
                      >
                        {outputMode === "audio" && (
                          <motion.span
                            layoutId="studioModePill"
                            transition={{ type: "spring", stiffness: 360, damping: 28 }}
                            className="absolute inset-0 rounded-full bg-accent"
                          />
                        )}
                        <MusicNotes size={15} weight="bold" className="relative z-10" />
                        <span className="relative z-10">Audio Track</span>
                      </button>
                    </div>

                    {/* Resolution / Audio Format Selector Grid */}
                    {outputMode === "video" ? (
                      <div className="grid grid-cols-2 gap-2">
                        {media.qualities.map((q) => {
                          const active = selectedQuality === q.id;
                          return (
                            <button
                              key={q.id}
                              type="button"
                              onClick={() => setSelectedQuality(q.id)}
                              className={`flex flex-col items-start gap-0.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                                active
                                  ? "border-accent bg-accent-soft text-ink"
                                  : "border-line bg-obsidian/70 text-ink-secondary hover:border-line-strong hover:text-ink"
                              }`}
                            >
                              <div className="flex w-full items-center justify-between gap-1">
                                <span className="text-xs font-semibold text-ink">{q.label}</span>
                                <span className="rounded-full bg-panel px-1.5 py-0.5 font-mono text-[10px] text-accent">
                                  {q.badge}
                                </span>
                              </div>
                              <span className="font-mono text-[11px] text-ink-muted">
                                {formatBytes(q.estimatedBytes)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        {media.audioOptions.map((a) => {
                          const active = selectedAudio === a.id;
                          return (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => setSelectedAudio(a.id)}
                              className={`flex flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                                active
                                  ? "border-accent bg-accent-soft text-ink"
                                  : "border-line bg-obsidian/70 text-ink-secondary hover:border-line-strong hover:text-ink"
                              }`}
                            >
                              <span className="text-xs font-semibold text-ink">{a.id.toUpperCase()}</span>
                              <span className="font-mono text-[10px] text-accent">{a.badge}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Optional Clip Range Trimmer */}
                    <div className="border-t border-line pt-2.5">
                      <button
                        type="button"
                        onClick={() => setShowTrim((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
                      >
                        <Scissors size={14} className="text-accent" />
                        {showTrim ? "Hide clip range trimmer" : "Trim specific start and end time"}
                      </button>

                      {showTrim && (
                        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                          <div className="flex flex-col gap-1">
                            <label htmlFor="trim-start" className="text-[11px] text-ink-secondary">
                              Start Time (mm:ss)
                            </label>
                            <input
                              id="trim-start"
                              type="text"
                              value={trimStart}
                              onChange={(e) => setTrimStart(e.target.value)}
                              placeholder="00:00"
                              className="rounded-xl border border-line-strong bg-obsidian px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <label htmlFor="trim-end" className="text-[11px] text-ink-secondary">
                              End Time (mm:ss)
                            </label>
                            <input
                              id="trim-end"
                              type="text"
                              value={trimEnd}
                              onChange={(e) => setTrimEnd(e.target.value)}
                              placeholder="00:30"
                              className="rounded-xl border border-line-strong bg-obsidian px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Active Transfer Progress or Download Trigger */}
                    {activeJob && activeJob.stage !== "completed" && activeJob.stage !== "failed" ? (
                      <div className="rounded-xl border border-accent/40 bg-obsidian/85 p-3.5 flex flex-col gap-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-ink">{activeJob.statusDetail}</span>
                          <span className="font-mono text-accent">{activeJob.percent.toFixed(0)}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-panel">
                          <div
                            style={{
                              transform: `scaleX(${Math.max(0.04, activeJob.percent / 100)})`,
                            }}
                            className="h-full w-full origin-left bg-accent transition-transform duration-200"
                          />
                        </div>
                        <div className="flex items-center justify-between font-mono text-[11px] text-ink-muted">
                          <span>{activeJob.speedText ? `Speed ${activeJob.speedText}` : "Streaming chunks"}</span>
                          <span>{activeJob.etaText ? `ETA ${activeJob.etaText}` : ""}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2.5">
                        <MagneticButton
                          type="button"
                          variant="primary"
                          onClick={startSingleDownload}
                          className="w-full py-3.5"
                        >
                          <DownloadSimple size={18} weight="bold" aria-hidden="true" />
                          {outputMode === "video"
                            ? `Download MP4 (${selectedQuality === "best" ? "Max" : `${selectedQuality}p`})`
                            : `Download ${selectedAudio.toUpperCase()} Audio`}
                        </MagneticButton>

                        {activeJob?.stage === "completed" && (
                          <div className="flex items-center justify-between rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2 text-xs text-ink">
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <CheckCircle size={16} weight="fill" className="text-accent" />
                              Saved ({formatBytes(activeJob.fileSizeBytes)})
                            </span>
                            <a
                              href={lastBlobUrl || `${API_BASE}/api/file/${encodeURIComponent(activeJob.id)}`}
                              download={activeJob.downloadFileName || undefined}
                              className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                            >
                              <ArrowsClockwise size={13} />
                              Save Copy
                            </a>
                          </div>
                        )}

                        {activeJob?.stage === "failed" && (
                          <div className="rounded-xl border border-red-400/40 bg-red-950/40 px-3 py-2 text-xs text-red-200">
                            {activeJob.error || "Extraction failed."}
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                ) : (
                  /* Composed Empty State */
                  <motion.div
                    key="empty"
                    initial={reduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex h-full flex-col justify-between gap-6 py-2"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs text-ink-muted">EXTRACTION DECK</span>
                        <span className="rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 font-mono text-[11px] text-accent">
                          Ready
                        </span>
                      </div>
                      <h2 className="text-xl font-semibold tracking-tight text-ink pt-2">
                        Awaiting stream link
                      </h2>
                      <p className="text-sm text-ink-secondary leading-relaxed">
                        Copy any public link from YouTube, Shorts, TikTok, Instagram Reels, X, Facebook, Reddit, Pinterest, or Vimeo and press Ctrl+V anywhere on this page.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-line bg-obsidian/70 p-3.5">
                        <p className="font-mono text-xs text-accent">UP TO 2160P</p>
                        <p className="mt-1 text-xs text-ink-secondary">
                          Lossless video and audio track remuxing via FFmpeg
                        </p>
                      </div>
                      <div className="rounded-xl border border-line bg-obsidian/70 p-3.5">
                        <p className="font-mono text-xs text-accent">320 KBPS AUDIO</p>
                        <p className="mt-1 text-xs text-ink-secondary">
                          Direct MP3, M4A, and uncompressed WAV stem output
                        </p>
                      </div>
                      <div className="rounded-xl border border-line bg-obsidian/70 p-3.5">
                        <p className="font-mono text-xs text-accent">CLIP TRIMMER</p>
                        <p className="mt-1 text-xs text-ink-secondary">
                          Cut exact timestamp windows before downloading
                        </p>
                      </div>
                      <div className="rounded-xl border border-line bg-obsidian/70 p-3.5">
                        <p className="font-mono text-xs text-accent">BATCH QUEUE</p>
                        <p className="mt-1 text-xs text-ink-secondary">
                          Queue up to 10 social URLs in a single pass
                        </p>
                      </div>
                    </div>

                    {recentSaves.length > 0 && (
                      <div className="border-t border-line pt-3">
                        <p className="font-mono text-[11px] text-ink-muted mb-1.5">RECENT SESSION SAVES</p>
                        <div className="flex flex-col gap-1">
                          {recentSaves.slice(0, 2).map((s) => (
                            <div
                              key={s.id}
                              className="flex items-center justify-between text-xs text-ink-secondary"
                            >
                              <span className="truncate max-w-[230px]">{s.name}</span>
                              <span className="font-mono text-[11px] text-ink-muted">
                                {formatBytes(s.size)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
