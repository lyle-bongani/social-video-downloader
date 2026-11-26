import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SmoothScroll } from "@/components/SmoothScroll";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kinetik | Universal Social & YouTube Video Downloader",
  description:
    "Download public videos, Shorts, Reels, and studio audio from YouTube, TikTok, Instagram, X, Facebook, Reddit, Vimeo, and 1,000+ sites in up to 4K MP4 or 320kbps MP3.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} dark`}>
      <body className="grain-backdrop min-h-[100dvh] bg-obsidian text-ink antialiased selection:bg-accent selection:text-on-accent">
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}
