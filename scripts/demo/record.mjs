// Records .github/assets/demo.gif, the banner of the READMEs. It needs ffmpeg on the PATH.
// Run: pnpm exec node scripts/demo/record.mjs [output.gif]
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../../", import.meta.url));
const output = resolve(process.argv[2] ?? join(root, ".github/assets/demo.gif"));
const fps = 20;
const width = 1280;
// A GIF that does not play shows its first frame, so the loop starts at the complete hero.
const firstFrame = 2;

const frames = await mkdtemp(join(tmpdir(), "demo-"));
const server = await createServer({
  configFile: false,
  root: join(root, "scripts/demo"),
  logLevel: "warn",
  resolve: { alias: { "@awesome-reveal/core": join(root, "packages/core/src/index.ts") } },
  server: { host: "127.0.0.1", fs: { allow: [root] } },
});
const browser = await chromium.launch();

try {
  await server.listen();
  const page = await browser.newPage({
    viewport: { width: 640, height: 360 },
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: "networkidle" });
  const duration = await page.evaluate(async () => {
    const fonts = await Promise.all(
      [
        "800 20px 'Bricolage Grotesque'",
        "600 20px 'Hanken Grotesk'",
        "500 20px 'JetBrains Mono'",
      ].map((font) => document.fonts.load(font)),
    );
    if (fonts.some((faces) => faces.length === 0)) throw new Error("A font did not load.");
    globalThis.demo = await import("/demo.js");
    return globalThis.demo.duration;
  });

  const count = Math.round(duration * fps);
  const shift = Math.round(firstFrame * fps);
  for (let index = 0; index < count; index++) {
    await page.evaluate((time) => globalThis.demo.seek(time), index / fps);
    const name = String((index - shift + count) % count).padStart(4, "0");
    await page.screenshot({ path: join(frames, `${name}.png`) });
  }

  const filter = `scale=${width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`;
  execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-framerate",
      fps,
      "-i",
      join(frames, "%04d.png"),
      "-vf",
      filter,
      output,
    ].map(String),
  );
  console.log(`${output}: ${count} frames`);
} finally {
  await browser.close();
  await server.close();
  await rm(frames, { recursive: true });
}
