# Kinetik Social & YouTube Stream Downloader

A full-stack Next.js 16 + Tailwind v4 web application for downloading public videos, Shorts, Reels, and high-bitrate audio across YouTube, TikTok, Instagram, X (Twitter), Facebook, Reddit, Pinterest, Vimeo, Twitch, Threads, SoundCloud, and 1,000+ `yt-dlp` supported sites.

## Features

- **All-in-One Platform Support**: Auto-detects YouTube (`watch` & `shorts`), TikTok, Instagram Reels, X/Twitter, Facebook Watch, Reddit (`v.redd.it` with merged audio), Pinterest, Vimeo, Twitch, Threads, SoundCloud, and more.
- **Up to 4K 2160p MP4 Remuxing**: Uses local `yt-dlp` + `ffmpeg` to merge separate high-resolution video and audio tracks into clean MP4 files.
- **Studio Audio Extraction**: One-click `MP3` (320kbps), `M4A` (native AAC), and `WAV` (lossless) stem extraction.
- **Keyframe Clip Trimmer**: Slice exact `mm:ss` start and end windows without downloading multi-hour videos.
- **Batch Queue**: Paste up to 10 public URLs at once for sequential automated downloading.
- **Live SSE Progress & Auto-Cleanup**: Real-time transfer percentage, speed, and ETA over Server-Sent Events, with automatic temp buffer cleanup so disk usage stays near zero.

## Quick Start

```powershell
cd "C:\Users\LYLE WORK\Desktop\social-video-downloader"
npm run dev
```

Then open `http://localhost:3000`.
