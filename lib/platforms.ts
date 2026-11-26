export interface PlatformInfo {
  id: string;
  name: string;
  shortLabel: string;
  supportsQualityTiers: boolean;
  supportsClipTrim: boolean;
}

export const SUPPORTED_PLATFORMS: PlatformInfo[] = [
  { id: "youtube", name: "YouTube & Shorts", shortLabel: "YouTube", supportsQualityTiers: true, supportsClipTrim: true },
  { id: "tiktok", name: "TikTok", shortLabel: "TikTok", supportsQualityTiers: true, supportsClipTrim: true },
  { id: "instagram", name: "Instagram Reels & Posts", shortLabel: "Instagram", supportsQualityTiers: true, supportsClipTrim: true },
  { id: "x", name: "X (Twitter)", shortLabel: "X / Twitter", supportsQualityTiers: true, supportsClipTrim: true },
  { id: "facebook", name: "Facebook Watch & Reels", shortLabel: "Facebook", supportsQualityTiers: true, supportsClipTrim: true },
  { id: "reddit", name: "Reddit Video", shortLabel: "Reddit", supportsQualityTiers: true, supportsClipTrim: true },
  { id: "pinterest", name: "Pinterest Video Pins", shortLabel: "Pinterest", supportsQualityTiers: true, supportsClipTrim: false },
  { id: "vimeo", name: "Vimeo", shortLabel: "Vimeo", supportsQualityTiers: true, supportsClipTrim: true },
  { id: "twitch", name: "Twitch Clips & VODs", shortLabel: "Twitch", supportsQualityTiers: true, supportsClipTrim: true },
  { id: "threads", name: "Threads", shortLabel: "Threads", supportsQualityTiers: false, supportsClipTrim: false },
  { id: "soundcloud", name: "SoundCloud", shortLabel: "SoundCloud", supportsQualityTiers: false, supportsClipTrim: true },
  { id: "dailymotion", name: "Dailymotion", shortLabel: "Dailymotion", supportsQualityTiers: true, supportsClipTrim: true },
];

export function detectPlatform(rawUrl: string): PlatformInfo {
  try {
    const parsed = new URL(rawUrl.trim());
    const h = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (h.includes("youtube.com") || h === "youtu.be" || h.includes("youtube-nocookie.com")) {
      return SUPPORTED_PLATFORMS[0];
    }
    if (h.includes("tiktok.com")) return SUPPORTED_PLATFORMS[1];
    if (h.includes("instagram.com") || h === "instagr.am") return SUPPORTED_PLATFORMS[2];
    if (h === "x.com" || h.includes("twitter.com") || h === "t.co") return SUPPORTED_PLATFORMS[3];
    if (h.includes("facebook.com") || h === "fb.watch" || h === "fb.com") return SUPPORTED_PLATFORMS[4];
    if (h.includes("reddit.com") || h === "redd.it" || h === "v.redd.it") return SUPPORTED_PLATFORMS[5];
    if (h.includes("pinterest.") || h === "pin.it") return SUPPORTED_PLATFORMS[6];
    if (h.includes("vimeo.com")) return SUPPORTED_PLATFORMS[7];
    if (h.includes("twitch.tv")) return SUPPORTED_PLATFORMS[8];
    if (h.includes("threads.net") || h.includes("threads.com")) return SUPPORTED_PLATFORMS[9];
    if (h.includes("soundcloud.com")) return SUPPORTED_PLATFORMS[10];
    if (h.includes("dailymotion.com") || h === "dai.ly") return SUPPORTED_PLATFORMS[11];
    return {
      id: "web",
      name: h,
      shortLabel: h.split(".")[0]?.toUpperCase() || "Web Media",
      supportsQualityTiers: true,
      supportsClipTrim: true,
    };
  } catch {
    return {
      id: "unknown",
      name: "Social / Web Stream",
      shortLabel: "Auto-Detect",
      supportsQualityTiers: true,
      supportsClipTrim: true,
    };
  }
}

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^169\.254\./,
  /^0\./,
  /^\[?::1\]?$/,
  /^\[?fc00:/i,
  /^\[?fe80:/i,
];

export function validatePublicMediaUrl(rawUrl: string): { valid: true; url: string } | { valid: false; error: string } {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) {
    return { valid: false, error: "Paste a video or audio link to begin." };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: "Enter a full URL starting with https:// (for example a YouTube, TikTok, Instagram, or X link)." };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, error: "Only public http:// and https:// links are supported." };
  }
  const host = parsed.hostname.toLowerCase();
  if (PRIVATE_HOST_PATTERNS.some((re) => re.test(host)) || !host.includes(".")) {
    return { valid: false, error: "Local or private network addresses are blocked." };
  }
  return { valid: true, url: parsed.toString() };
}
