"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const STEPS = [
  {
    step: "Step 1",
    title: "Copy any public link",
    body: "Grab a URL from YouTube, TikTok, Instagram, X, Facebook, Reddit, or Vimeo. Press Ctrl+V anywhere on the page to auto-detect the platform.",
  },
  {
    step: "Step 2",
    title: "Select quality or trim window",
    body: "Pick your exact MP4 resolution up to 4K, switch to 320kbps MP3/WAV audio, or set start and end timestamps for a quick clip.",
  },
  {
    step: "Step 3",
    title: "Save straight to your folder",
    body: "Watch real-time chunk and FFmpeg muxing progress, then receive a clean, properly named file directly in your browser downloads.",
  },
];

export function WorkflowSequence() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      gsap.from(".workflow-pillar", {
        y: 36,
        opacity: 0,
        duration: 0.7,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: {
          trigger: el,
          start: "top 80%",
          once: true,
        },
      });
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} id="workflow" className="relative z-10 border-t border-line py-20 lg:py-28">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="max-w-[54ch] flex flex-col gap-3 mb-12">
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tighter leading-[1.08] text-ink">
            From link to local file in three moves.
          </h2>
          <p className="text-base text-ink-secondary leading-relaxed">
            No account signups, no CAPTCHAs, and no waiting queues.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
          {STEPS.map((item) => (
            <div
              key={item.step}
              className="workflow-pillar flex flex-col gap-3 border-t border-line-strong pt-6"
            >
              <span className="font-mono text-xs text-accent">{item.step}</span>
              <h3 className="text-xl font-semibold tracking-tight text-ink">{item.title}</h3>
              <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
