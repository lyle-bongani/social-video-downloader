"use client";

import Image from "next/image";
import { Scissors, ShieldCheck, Waveform, FilmStrip } from "@phosphor-icons/react";
import { TiltBentoCard } from "./TiltBentoCard";

export function EditorialBento() {
  return (
    <section id="capabilities" className="relative z-10 py-20 lg:py-28">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        {/* Vertical Stacked Header (adhering strictly to Split-Header Ban & Eyebrow Restraint) */}
        <div className="mb-12 flex flex-col gap-3 max-w-[60ch]">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tighter leading-[1.08] text-ink">
            Engineered like desktop studio gear, right inside a browser tab.
          </h2>
          <p className="text-base text-ink-secondary leading-relaxed">
            Most web downloaders bury simple files behind popups and re-encoded 360p streams. CopyStream pipes directly into native yt-dlp and FFmpeg extraction pipelines.
          </p>
        </div>

        {/* Exact 4-Cell Asymmetric Bento Grid (4 items -> 4 cells, rich visual diversity) */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Cell 1: 7 Columns with Bespoke Prism Studio Photography */}
          <TiltBentoCard className="md:col-span-7 min-h-[340px]">
            <div className="relative flex h-full flex-col justify-between p-6 sm:p-8">
              <Image
                src="/images/prism-reel-studio.jpg"
                alt="Optical crystal prism refracting golden light across matte dark slate"
                fill
                sizes="(max-width: 768px) 100vw, 58vw"
                className="object-cover opacity-50"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/75 to-obsidian/20"
              />

              <div className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full bg-accent/15 border border-accent/35 text-accent">
                <FilmStrip size={20} weight="duotone" />
              </div>

              <div className="relative z-10 mt-24 max-w-[46ch]">
                <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                  True 4K & 60fps DASH Stream Remuxing
                </h3>
                <p className="mt-2 text-sm sm:text-base text-ink-secondary leading-relaxed">
                  High-resolution YouTube and Vimeo streams split video and audio onto separate tracks. CopyStream fetches both in parallel and remuxes them into one universal MP4 without recompression loss.
                </p>
              </div>
            </div>
          </TiltBentoCard>

          {/* Cell 2: 5 Columns Tinted Mineral Surface */}
          <TiltBentoCard className="md:col-span-5 min-h-[340px]">
            <div className="flex h-full flex-col justify-between bg-panel/85 p-6 sm:p-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/15 border border-accent/35 text-accent">
                <Scissors size={20} weight="duotone" />
              </div>

              <div className="mt-12 flex flex-col gap-3">
                <div className="rounded-xl border border-line bg-obsidian/80 p-3.5 font-mono text-xs text-ink-secondary">
                  <div className="flex items-center justify-between text-accent">
                    <span>IN 00:14.0</span>
                    <span>OUT 00:42.0</span>
                  </div>
                  <div className="mt-2.5 h-2 w-full rounded-full bg-panel overflow-hidden">
                    <div className="h-full w-full origin-left scale-x-50 translate-x-1/4 bg-accent rounded-full" />
                  </div>
                </div>

                <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink pt-2">
                  Keyframe-Accurate Clip Trimming
                </h3>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  Need a 20-second b-roll excerpt from a two-hour podcast? Enter start and end timestamps to slice only the segment you need.
                </p>
              </div>
            </div>
          </TiltBentoCard>

          {/* Cell 3: 5 Columns Subtle Warm Botanical Surface */}
          <TiltBentoCard className="md:col-span-5 min-h-[340px]">
            <div
              className="flex h-full flex-col justify-between p-6 sm:p-8"
              style={{
                background:
                  "radial-gradient(circle at 85% 15%, rgba(230, 185, 61, 0.14), rgba(20, 27, 23, 0.96) 62%)",
              }}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/15 border border-accent/35 text-accent">
                <ShieldCheck size={20} weight="duotone" />
              </div>

              <div className="mt-16">
                <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                  Zero Ad-Traps & Auto-Purging Storage
                </h3>
                <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                  No redirect mazes, no browser trackers, and zero shadow disk bloat. Temporary remux buffers delete themselves automatically after your browser finishes saving.
                </p>
              </div>
            </div>
          </TiltBentoCard>

          {/* Cell 4: 7 Columns with Bespoke Studio Acoustic Hardware Photography */}
          <TiltBentoCard className="md:col-span-7 min-h-[340px]">
            <div className="relative flex h-full flex-col justify-between p-6 sm:p-8">
              <Image
                src="/images/acoustic-hardware-studio.jpg"
                alt="Anodized black-olive rotary audio dial and braided studio cable on dark slate"
                fill
                sizes="(max-width: 768px) 100vw, 58vw"
                className="object-cover opacity-50"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/75 to-obsidian/20"
              />

              <div className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full bg-accent/15 border border-accent/35 text-accent">
                <Waveform size={20} weight="duotone" />
              </div>

              <div className="relative z-10 mt-24 max-w-[46ch]">
                <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                  320kbps MP3, Native M4A & Uncompressed WAV
                </h3>
                <p className="mt-2 text-sm sm:text-base text-ink-secondary leading-relaxed">
                  Extract clean audio stems from DJ sets, interviews, lectures, and SoundCloud tracks ready to drop straight into DAWs or mobile libraries.
                </p>
              </div>
            </div>
          </TiltBentoCard>
        </div>
      </div>
    </section>
  );
}
