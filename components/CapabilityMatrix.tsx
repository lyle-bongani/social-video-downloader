"use client";

import { useState } from "react";
import { motion } from "motion/react";

type MatrixTab = "video" | "audio" | "networks";

interface SpecCard {
  title: string;
  metric: string;
  summary: string;
}

const MATRIX_DATA: Record<MatrixTab, SpecCard[]> = {
  video: [
    {
      title: "Ultra HD Master",
      metric: "2160p / 1440p",
      summary: "Pulls highest-bitrate VP9 or AV1 video streams paired with AAC audio inside a universal MP4 wrapper.",
    },
    {
      title: "Creator Standard",
      metric: "1080p / 720p",
      summary: "Hardware-friendly H.264 MP4 output that opens immediately in Premiere, DaVinci Resolve, CapCut, and WhatsApp.",
    },
    {
      title: "Vertical Social",
      metric: "9:16 Native",
      summary: "Preserves full 1080x1920 vertical framing on YouTube Shorts, TikTok clips, Instagram Reels, and Facebook Reels.",
    },
  ],
  audio: [
    {
      title: "Studio MP3",
      metric: "320 kbps CBR",
      summary: "LAME-encoded constant high bitrate MP3 compatible with every car stereo, DJ controller, and desktop player.",
    },
    {
      title: "Direct AAC Container",
      metric: "M4A Stream",
      summary: "Extracts the native AAC audio track with zero transcoding generation loss for Apple Music and iOS Files.",
    },
    {
      title: "Master PCM",
      metric: "16-bit WAV",
      summary: "Uncompressed waveform output designed for sampling, vocal isolation, and timeline sound design.",
    },
  ],
  networks: [
    {
      title: "Video Platforms",
      metric: "YT + Vimeo + Twitch",
      summary: "Full long-form videos, Shorts, VODs, Twitch clips, and Dailymotion broadcasts with resolution tier selection.",
    },
    {
      title: "Short-Form Feeds",
      metric: "TikTok + IG + FB",
      summary: "Public TikTok videos, Instagram Reels and carousel videos, Facebook Watch clips, and Pinterest Video Pins.",
    },
    {
      title: "Social Threads",
      metric: "X + Reddit + 1000+",
      summary: "Native video posts on X (Twitter), Reddit v.redd.it streams with merged audio, Threads, Bluesky, and SoundCloud.",
    },
  ],
};

export function CapabilityMatrix() {
  const [tab, setTab] = useState<MatrixTab>("video");

  const tabs: Array<{ id: MatrixTab; label: string }> = [
    { id: "video", label: "Video Containers" },
    { id: "audio", label: "Audio Codecs" },
    { id: "networks", label: "Supported Sites" },
  ];

  return (
    <section id="formats" className="relative z-10 border-t border-line bg-elevated/40 py-20 lg:py-28">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-6 mb-10">
          <div className="max-w-[58ch] flex flex-col gap-3">
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tighter leading-[1.08] text-ink">
              One interface across every format and social feed.
            </h2>
            <p className="text-base text-ink-secondary leading-relaxed">
              Switch between video containers, studio audio codecs, and over a thousand public media extractors without configuring command-line flags.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Specification categories"
            className="inline-flex w-fit flex-wrap items-center gap-1 rounded-full border border-line bg-obsidian p-1"
          >
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`relative rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active ? "text-on-accent" : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="matrixTabPill"
                      transition={{ type: "spring", stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-accent"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {MATRIX_DATA[tab].map((card) => (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="rounded-2xl border border-line bg-obsidian/80 p-6 sm:p-7 flex flex-col justify-between gap-6"
            >
              <div className="flex flex-col gap-2">
                <span className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-accent">
                  {card.metric}
                </span>
                <h3 className="text-lg font-semibold text-ink">{card.title}</h3>
              </div>
              <p className="text-sm text-ink-secondary leading-relaxed">{card.summary}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
