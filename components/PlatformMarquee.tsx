"use client";

import {
  YoutubeLogo,
  TiktokLogo,
  InstagramLogo,
  XLogo,
  FacebookLogo,
  RedditLogo,
  PinterestLogo,
  TwitchLogo,
  SoundcloudLogo,
  ThreadsLogo,
  TelegramLogo,
  LinkedinLogo,
} from "@phosphor-icons/react";

const BRAND_LOGOS = [
  { name: "YouTube", Icon: YoutubeLogo },
  { name: "TikTok", Icon: TiktokLogo },
  { name: "Instagram", Icon: InstagramLogo },
  { name: "X", Icon: XLogo },
  { name: "Facebook", Icon: FacebookLogo },
  { name: "Reddit", Icon: RedditLogo },
  { name: "Pinterest", Icon: PinterestLogo },
  { name: "Twitch", Icon: TwitchLogo },
  { name: "Threads", Icon: ThreadsLogo },
  { name: "SoundCloud", Icon: SoundcloudLogo },
  { name: "LinkedIn", Icon: LinkedinLogo },
  { name: "Telegram", Icon: TelegramLogo },
];

export function PlatformMarquee() {
  const doubled = [...BRAND_LOGOS, ...BRAND_LOGOS];

  return (
    <section
      aria-label="Supported social and streaming networks"
      className="relative z-10 border-y border-line bg-elevated/60 py-6 overflow-hidden"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="relative overflow-hidden">
          <div className="animate-marquee flex items-center gap-14 pr-14">
            {doubled.map((item, idx) => {
              const IconComp = item.Icon;
              return (
                <div
                  key={`${item.name}-${idx}`}
                  title={item.name}
                  aria-label={item.name}
                  className="flex items-center justify-center text-ink-secondary/75 hover:text-ink transition-colors duration-150"
                >
                  <IconComp size={28} weight="regular" aria-hidden="true" />
                  <span className="sr-only">{item.name}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
