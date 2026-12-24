// Checks the interface over the live scene, at every stop: contrast of all
// visible text against the real pixels behind it, horizontal overflow, text
// that is cut or overlaps, and console messages.
//
//   npx vite build && npx vite preview --port 5174 --strictPort &
//   W=1440 H=900 node scripts/check-visual.mjs [stops]
//
// W, H, DPR, TIER, PORT, OPEN (sheet left open) and OUT (folder for
// screenshots) come from the environment. Exits with 1 if anything fails.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const require = createRequire(process.env.PLAYWRIGHT_PATH ?? '/opt/node22/lib/node_modules/');
const { chromium } = require('playwright');
const { W = '1440', H = '900', DPR = '1', TIER = 'adapted', PORT = '5174', LANG_ = 'es', OUT = '' } = process.env;
const ALL = 'planck,inflation,reheating,quarks,hadrons,nucleosynthesis,recombination,darkAges,firstStars,reionization,milkyWay,solarSystem,earth,today';
const stops = (process.argv[2] ?? ALL).split(',');
const touch = Number(W) < 900;
if (OUT) mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const context = await browser.newContext({
  viewport: { width: Number(W), height: Number(H) },
  deviceScaleFactor: Number(DPR),
  hasTouch: touch,
  isMobile: touch,
  reducedMotion: 'reduce',
});
const page = await context.newPage();
const reader = await context.newPage();
const problems = [];
const note = (text) => { if (!problems.includes(text)) problems.push(text); };
page.on('console', (m) => {
  // Not ours: the analytics script is blocked here, and reading pixels back is this check's doing.
  if (['error', 'warning'].includes(m.type()) && !/ERR_|cloudflare|ReadPixels/.test(m.text())) note(`console: ${m.text().slice(0, 200)}`);
});
page.on('pageerror', (e) => note(`page error: ${e.message}`));

/** Every visible run of text, with its colour and the lines it takes. */
const visibleText = () => {
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const host = node.parentElement;
    if (!node.data.trim() || !host || host.closest('.visually-hidden, script, style, noscript')) continue;
    let opacity = 1;
    for (let e = host; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
    const style = getComputedStyle(host);
    if (opacity < 0.9 || style.visibility === 'hidden') continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      if (r.width < 2 || r.bottom <= 0 || r.top >= innerHeight) continue;
      const large = parseFloat(style.fontSize) >= 24;
      out.push({ text: node.data.trim().slice(0, 40), colour: style.color, large, x: r.x, y: r.y, w: r.width, h: r.height });
    }
  }
  return out;
};
/** Luminance that 98% of the pixels behind each rectangle do not exceed. */
const measure = async ([png, rects, dpr]) => {
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
  const canvas = new OffscreenCanvas(image.width, image.height);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0);
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const lum = (r, gr, b) => 0.2126 * lin(r) + 0.7152 * lin(gr) + 0.0722 * lin(b);
  return rects.map((r) => {
    const x = Math.max(0, Math.round(r.x * dpr));
    const y = Math.max(0, Math.round(r.y * dpr));
    const w = Math.min(image.width - x, Math.round(r.w * dpr));
    const h = Math.min(image.height - y, Math.round(r.h * dpr));
    if (w < 1 || h < 1) return null;
    const { data } = g.getImageData(x, y, w, h);
    const values = [];
    for (let i = 0; i < data.length; i += 4) values.push(lum(data[i], data[i + 1], data[i + 2]));
    values.sort((a, b) => a - b);
    const back = values[Math.floor(values.length * 0.98)];
    const [cr, cg, cb] = r.colour.match(/[\d.]+/g).map(Number);
    return (lum(cr, cg, cb) + 0.05) / (back + 0.05);
  });
};

await page.goto(`http://localhost:${PORT}/?lang=${LANG_}&tier=${TIER}&epoch=${stops[0]}`);
const hide = '.hide-text * { color: transparent !important; text-decoration-color: transparent !important; text-shadow: none !important; border-color: transparent !important } .hide-text :is(.timeline, .evidence)::before, .hide-text :is(.scrub, .evidence::before, .callout::after) { visibility: hidden !important }';
await page.addStyleTag({ content: hide });
await page.waitForFunction(() => document.querySelector('.scene canvas') && !document.querySelector('.stills.active'), null, { timeout: 40000 });
await page.waitForTimeout(3500); // The matter field of the late universe comes from a worker.

let worst = { ratio: Infinity };
for (const stop of stops) {
  // Within the page: reloading would recompute the matter field at every stop.
  if (stop !== stops[0]) {
    const forward = ALL.split(',').indexOf(stop) - ALL.split(',').indexOf(stops[stops.indexOf(stop) - 1]);
    for (let i = 0; i < forward; i++) await page.keyboard.press(']');
  }
  await page.waitForTimeout(700);
  if (OUT) await page.screenshot({ path: `${OUT}/${W}x${H}-${stop}.jpg`, type: 'jpeg', quality: 85 });
  const texts = await page.evaluate(visibleText);
  await page.evaluate(() => document.body.classList.add('hide-text'));
  const png = (await page.screenshot({ type: 'png' })).toString('base64');
  await page.evaluate(() => document.body.classList.remove('hide-text'));
  const ratios = await reader.evaluate(measure, [png, texts, Number(DPR)]);
  ratios.forEach((ratio, i) => {
    if (ratio === null) return;
    const t = texts[i];
    const need = t.large ? 3 : 4.5;
    if (ratio / need < worst.ratio / (worst.need ?? 1)) worst = { ratio, need, stop, text: t.text };
    if (ratio < need) note(`contrast ${ratio.toFixed(2)} < ${need} · ${stop} · "${t.text}"`);
    if (t.x < -1 || t.x + t.w > Number(W) + 1) note(`text off screen · ${stop} · "${t.text}"`);
  });
  const layout = await page.evaluate(() => {
    const box = (s) => document.querySelector(s)?.getBoundingClientRect();
    const block = box('.current .story-block');
    const hud = box('.hud');
    const head = box('.site-header');
    const over = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    return {
      name: document.querySelector('.current h2')?.textContent,
      overflow: document.documentElement.scrollWidth - innerWidth,
      collision: over(block, hud) ? 'story and figures' : over(block, head) ? 'story and header' : null,
    };
  });
  if (!texts.some((t) => t.large && layout.name.includes(t.text.slice(0, 12)))) note(`the name of the epoch is not on screen · ${stop}`);
  if (layout.overflow > 0) note(`horizontal overflow of ${layout.overflow} px · ${stop}`);
  if (layout.collision) note(`overlap: ${layout.collision} · ${stop}`);
}
console.log(`${W}×${H} @${DPR}: ${stops.length} stops · lowest contrast ${worst.ratio.toFixed(2)} (needs ${worst.need}) at ${worst.stop}, "${worst.text}"`);
for (const problem of problems) console.log(`  ✗ ${problem}`);
if (OUT) writeFileSync(`${OUT}/${W}x${H}.txt`, problems.join('\n'));
await browser.close();
process.exit(problems.length ? 1 : 0);
