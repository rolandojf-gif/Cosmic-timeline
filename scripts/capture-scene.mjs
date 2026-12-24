// Still images of the scene alone, without interface, at any instants.
//
//   npx vite build && npx vite preview --port 5174 --strictPort &
//   node scripts/capture-scene.mjs <outdir> [stops|all] [seconds]
//
// Stops are epoch ids, `reheating`, or control positions between 0 and 1.
// W, H, DPR, TIER, PORT and FORMAT (png|webp|jpeg) come from the environment.
//
// The still images that stand in for the scene are made with
//   NAMES=plain W=1600 H=900 FORMAT=webp QUALITY=0.78 node scripts/capture-scene.mjs public/fallback
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const require = createRequire(process.env.PLAYWRIGHT_PATH ?? '/opt/node22/lib/node_modules/');
const { chromium } = require('playwright');
const { W = '1920', H = '1080', DPR = '1', TIER = 'high', PORT = '5174', FORMAT = 'png', QUALITY = '0.9', NAMES = 'numbered' } = process.env;
const [out = 'captures', wanted = 'all', seconds = '0'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: Number(W), height: Number(H) }, deviceScaleFactor: Number(DPR) });
page.on('console', (m) => m.type() === 'error' && !m.text().includes('ERR_') && console.error('console:', m.text()));
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto(`http://localhost:${PORT}/?bench&tier=${TIER}`);
await page.waitForFunction(() => window.__cosmicBench, null, { timeout: 30000 });
const stops = await page.evaluate(async () => {
  await window.__cosmicBench.scene.ready;
  return window.__cosmicBench.stops;
});
const names = wanted === 'all' ? stops.map((s) => s.id) : wanted.split(',');
for (const name of names) {
  const u = stops.find((s) => s.id === name)?.u ?? Number(name);
  if (!Number.isFinite(u)) throw new Error(`unknown stop: ${name}`);
  const started = Date.now();
  const url = await page.evaluate(
    ([at, clock, type, quality]) => window.__cosmicBench.scene.capture(at, clock, type, quality),
    [u, Number(seconds), `image/${FORMAT}`, Number(QUALITY)],
  );
  const index = stops.findIndex((s) => s.id === name);
  const file = `${out}/${index < 0 || NAMES === 'plain' ? '' : `${String(index).padStart(2, '0')}-`}${name}.${FORMAT === 'jpeg' ? 'jpg' : FORMAT}`;
  writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  console.log(file, `${Date.now() - started} ms`);
}
await browser.close();
