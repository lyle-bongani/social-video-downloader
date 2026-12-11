import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { SmoothScroll } from "@/components/SmoothScroll";
import "./globals.css";

const SITE_URL = "https://www.copystream.ing";

export const viewport: Viewport = {
  themeColor: "#0d120f",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "CopyStream | Free Video Downloader for YouTube, TikTok, Instagram & X",
    template: "%s | CopyStream",
  },
  description:
    "Download public videos, YouTube Shorts, TikTok clips, Instagram Reels, X posts, Facebook videos, Reddit streams, and 320kbps MP3 audio in up to 4K MP4 on CopyStream.",
  keywords: [
    "video downloader",
    "youtube video downloader",
    "tiktok video downloader",
    "instagram reels downloader",
    "twitter video downloader",
    "x video downloader",
    "facebook video downloader",
    "reddit video downloader",
    "mp4 downloader",
    "mp3 audio extractor",
    "4k video downloader",
    "copystream",
    "copystream.ing",
  ],
  authors: [{ name: "SPE Media", url: "https://www.spemedia.co.zw" }],
  creator: "SPE Media",
  publisher: "CopyStream",
  alternates: {
    canonical: `${SITE_URL}/`,
  },
  manifest: "/site.webmanifest",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: ["/icon.svg"],
    apple: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${SITE_URL}/`,
    siteName: "CopyStream",
    title: "CopyStream | Universal Social & YouTube Video Downloader",
    description:
      "Paste any YouTube, TikTok, Instagram, X, Facebook, Reddit, or Vimeo link for instant H.264 MP4 video or high-bitrate audio.",
    images: [
      {
        url: "/images/prism-reel-studio.jpg",
        width: 1200,
        height: 675,
        alt: "CopyStream Universal Social & YouTube Video Downloader",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "CopyStream | Universal Social & YouTube Video Downloader",
    description:
      "Save public YouTube, TikTok, Instagram Reels, X, and Reddit videos in original quality with zero popups or ad-traps.",
    images: ["/images/prism-reel-studio.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "CopyStream",
      description:
        "Universal social media and YouTube video downloader built for clean H.264 MP4 video and studio audio extraction.",
      publisher: { "@id": `${SITE_URL}/#creator` },
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#app`,
      name: "CopyStream",
      url: `${SITE_URL}/`,
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Any",
      browserRequirements: "Requires JavaScript",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      featureList: [
        "YouTube and Shorts H.264 MP4 video extraction",
        "TikTok watermark-free MP4 download",
        "Instagram Reels, X, Facebook, Reddit, Pinterest, and Vimeo support",
        "MP3, M4A, and WAV audio extraction",
        "Keyframe clip trimming and batch queue",
      ],
      creator: { "@id": `${SITE_URL}/#creator` },
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#creator`,
      name: "SPE Media",
      url: "https://www.spemedia.co.zw",
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Which social media sites does CopyStream support?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "CopyStream supports public videos and audio from YouTube, YouTube Shorts, TikTok, Instagram Reels, X (Twitter), Facebook Watch, Reddit, Pinterest, Vimeo, Twitch clips, Threads, SoundCloud, Dailymotion, and over 1,000 public extractors.",
          },
        },
        {
          "@type": "Question",
          name: "Will downloaded MP4 videos play with both picture and sound on Windows, Mac, and mobile?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. CopyStream prioritizes universal H.264 video paired with AAC audio inside a faststart MP4 container so files play immediately across Windows Media Player, QuickTime, iOS, Android, WhatsApp, and video editors.",
          },
        },
      ],
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} dark`}>
      <body className="grain-backdrop min-h-[100dvh] bg-obsidian text-ink antialiased selection:bg-accent selection:text-on-accent">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}
