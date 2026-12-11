import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apiDir = path.join(root, "app", "api");
const hiddenApiDir = path.join(root, ".api-static-hold");
const outDir = path.join(root, "out");
const nextCacheDir = path.join(root, ".next");
const apiBase = process.env.NEXT_PUBLIC_API_BASE || "https://social-video-downloader-three.vercel.app";

let movedApi = false;
try {
  if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
  if (fs.existsSync(nextCacheDir)) fs.rmSync(nextCacheDir, { recursive: true, force: true });

  if (fs.existsSync(apiDir)) {
    if (fs.existsSync(hiddenApiDir)) fs.rmSync(hiddenApiDir, { recursive: true, force: true });
    fs.renameSync(apiDir, hiddenApiDir);
    movedApi = true;
  }

  console.log(`Building static Hostinger export pointing API to ${apiBase}...`);
  execSync("npx next build", {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      STATIC_EXPORT: "1",
      NEXT_PUBLIC_API_BASE: apiBase,
    },
  });

  // Ensure .htaccess is explicitly copied into out/
  const htaccessSrc = path.join(root, "public", ".htaccess");
  const htaccessDst = path.join(outDir, ".htaccess");
  if (fs.existsSync(htaccessSrc)) {
    fs.copyFileSync(htaccessSrc, htaccessDst);
  }
  console.log("Static export ready in ./out (including .htaccess, robots.txt, sitemap.xml).");
} finally {
  if (movedApi && fs.existsSync(hiddenApiDir)) {
    fs.renameSync(hiddenApiDir, apiDir);
  }
}
