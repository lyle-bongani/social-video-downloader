"use client";

import { useEffect, useState } from "react";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE || "").replace(/\/$/, "");

export function SiteFooter() {
  const [engineReady, setEngineReady] = useState<{ ytdlp: boolean; ffmpeg: boolean } | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/health`)
      .then((r) => r.json())
      .then((data) => {
        if (active) {
          setEngineReady({ ytdlp: Boolean(data?.ytdlpReady), ffmpeg: Boolean(data?.ffmpegReady) });
        }
      })
      .catch(() => {
        if (active) setEngineReady({ ytdlp: false, ffmpeg: false });
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <footer className="border-t border-line bg-obsidian py-12">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-6 px-4 sm:px-6 lg:px-10 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-on-accent font-mono text-xs font-bold">
              C
            </span>
            <span className="text-sm font-semibold tracking-tight text-ink">CopyStream</span>
          </div>
          <p className="text-xs text-ink-muted max-w-[56ch]">
            For personal archiving of public, non-DRM social and creator streams. Temporary buffers are automatically purged after transfer.
          </p>
          <p className="text-xs text-ink-secondary">
            Made by{" "}
            <a
              href="https://www.spemedia.co.zw"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-accent underline-offset-4 hover:underline"
            >
              spemedia.co.zw
            </a>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-ink-secondary">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-elevated px-3.5 py-1.5">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                engineReady === null
                  ? "bg-ink-muted"
                  : engineReady.ytdlp && engineReady.ffmpeg
                  ? "bg-accent"
                  : "bg-red-400"
              }`}
            />
            {engineReady === null
              ? "Checking media engine"
              : engineReady.ytdlp && engineReady.ffmpeg
              ? "Stream engine active"
              : "Extractor check required"}
          </span>
        </div>
      </div>
    </footer>
  );
}
