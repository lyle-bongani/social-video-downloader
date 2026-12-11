"use client";

import { MagneticButton } from "./MagneticButton";

export function SiteHeader() {
  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <header className="sticky top-0 z-40 h-16 w-full border-b border-line bg-obsidian/85 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between px-4 sm:px-6 lg:px-10">
        <a
          href="#extractor"
          className="flex items-center gap-2.5 text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-on-accent font-mono text-sm font-bold">
            C
          </span>
          <span className="text-base font-semibold tracking-tight">CopyStream</span>
        </a>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-sm text-ink-secondary">
          <a href="#capabilities" className="hover:text-ink transition-colors">
            Architecture
          </a>
          <a href="#formats" className="hover:text-ink transition-colors">
            Formats & Networks
          </a>
          <a href="#workflow" className="hover:text-ink transition-colors">
            How It Works
          </a>
        </nav>

        <div className="flex items-center gap-3">
          <MagneticButton
            variant="secondary"
            onClick={() => {
              scrollToSection("extractor");
              const input = document.getElementById("stream-url-input") as HTMLInputElement | null;
              if (input) input.focus();
            }}
            className="px-4 py-2 text-xs sm:text-sm"
          >
            Paste a Link
          </MagneticButton>
        </div>
      </div>
    </header>
  );
}
