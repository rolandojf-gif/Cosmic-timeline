// Checks how the interface moves: wheel, drag, keys, playback, jumps, sheets,
// hidden interface, reduced motion, and the site without WebGL.
//
//   npx vite build && npx vite preview --port 5174 --strictPort &
//   node scripts/check-behaviour.mjs
//
// Runs without WebGL on purpose, except for the last group: time must move the
// same with or without the scene. Exits with 1 if anything fails.
import { createRequire } from 'node:module';

const require = createRequire(process.env.PLAYWRIGHT_PATH ?? '/opt/node22/lib/node_modules/');
const { chromium } = require('playwright');
const { PORT = '5174' } = process.env;
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
let failed = 0;
const lines = [];
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  lines.push(`${ok ? '✓' : '✗'} ${name}${detail === '' ? '' : ` · ${detail}`}`);
};

const u = (page) => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.scrub-fill')).transform).a);
const name = (page) => page.evaluate(() => document.querySelector('.current h2')?.textContent ?? '');
const settle = async (page) => {
  let last = -1;
  for (let i = 0; i < 60; i++) {
    const now = await u(page);
    if (now === last) return now;
    last = now;
    await page.waitForTimeout(120);
  }
  return last;
};
/** Position at every animation frame while `act` runs. */
const trace = async (page, act) => {
  await page.evaluate(() => {
    window.trace = [];
    window.tracing = true;
    const fill = document.querySelector('.scrub-fill');
    const frame = (t) => {
      window.trace.push([t, new DOMMatrix(getComputedStyle(fill).transform).a]);
      if (window.tracing) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  await act();
  await settle(page);
  return page.evaluate(() => { window.tracing = false; return window.trace; });
};
/** Fastest change per second and whether the position ever went back. */
const shape = (samples) => {
  let speed = 0;
  let back = 0;
  for (let i = 1; i < samples.length; i++) {
    const dt = Math.max(1 / 60, (samples[i][0] - samples[i - 1][0]) / 1000);
    speed = Math.max(speed, Math.abs(samples[i][1] - samples[i - 1][1]) / dt);
    back = Math.max(back, samples[i - 1][1] - samples[i][1]);
  }
  return { speed, back, frames: samples.length };
};
async function open({ w = 1440, h = 900, query = '', gl = false, reduced = false, touch = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: w, height: h },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  const page = await context.newPage();
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !/ERR_|cloudflare|ReadPixels|CONTEXT_LOST|Context Lost/.test(m.text())) check('console', false, m.text().slice(0, 160));
  });
  page.on('pageerror', (e) => check('page error', false, e.message));
  if (!gl) {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
        return /webgl/.test(kind) ? null : original.call(this, kind, ...rest);
      };
    });
  }
  await page.goto(`http://localhost:${PORT}/?lang=es&tier=low${query}`);
  await page.waitForSelector('.current h2');
  await page.waitForTimeout(500);
  return page;
}

async function desktop() {
  const page = await open();
  check('without WebGL: still image and notice', await page.evaluate(() => document.querySelector('.stills.active') !== null && !document.querySelector('.scene-status').hidden));

  await page.mouse.move(700, 300);
  const wheel = shape(await trace(page, async () => {
    for (let i = 0; i < 25; i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(40); }
  }));
  check('wheel moves time forward without jumps', wheel.back < 1e-6 && wheel.speed < 0.65 && (await u(page)) > 0.05, `fastest ${wheel.speed.toFixed(2)}/s, ${wheel.frames} frames`);

  const rest = await u(page);
  await page.waitForTimeout(400);
  check('time stays put at rest', (await u(page)) === rest);

  const jump = shape(await trace(page, async () => { await page.keyboard.press(']'); await page.keyboard.press(']'); }));
  check('] twice travels without going back', jump.back < 1e-6 && jump.speed < 1.5, `fastest ${jump.speed.toFixed(2)}/s`);
  const before = await u(page);
  await page.mouse.wheel(0, 60);
  await settle(page);
  const nudge = (await u(page)) - before;
  check('the scroll goes on from the stop chosen', nudge > 0 && nudge < 0.02, nudge.toFixed(4));

  await page.mouse.move(700, 300);
  await page.keyboard.press(' ');
  const play = await page.evaluate(() => document.querySelector('.play').textContent);
  const playing = shape(await trace(page, async () => {
    await page.waitForTimeout(1500);
    await page.mouse.wheel(0, -1);
  }));
  check('Space plays; the wheel stops it', /Pausa/.test(play) && !/Pausa/.test(await page.evaluate(() => document.querySelector('.play').textContent)), `"${play}", fastest ${playing.speed.toFixed(3)}/s`);

  const rail = await page.locator('.scrub-rail').boundingBox();
  await page.mouse.move(rail.x + rail.width * 0.3, rail.y + rail.height / 2);
  await page.mouse.down();
  for (let i = 0; i <= 20; i++) await page.mouse.move(rail.x + rail.width * (0.3 + i * 0.02), rail.y + rail.height / 2);
  await page.mouse.up();
  const dragged = await settle(page);
  check('dragging the timeline follows the pointer', Math.abs(dragged - 0.7) < 0.02, dragged.toFixed(3));
  const y = await page.evaluate(() => scrollY);
  await page.mouse.move(700, 300);
  await page.mouse.wheel(0, 40);
  await settle(page);
  check('the scroll was carried along', Math.abs((await u(page)) - dragged) < 0.02 && y > 0);

  const slider = page.locator('[role=slider]');
  await slider.focus();
  const keys = [];
  for (const key of ['Home', 'ArrowRight', 'PageUp', 'PageDown', 'End']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(80);
    keys.push(await u(page));
  }
  const text = await slider.getAttribute('aria-valuetext');
  check('slider keys: Home, arrow, Page Up, Page Down, End', keys[0] === 0 && keys[1] > 0 && keys[2] > keys[1] && keys[3] < keys[2] && keys[4] === 1, keys.map((k) => k.toFixed(3)).join(' '));
  check('aria-valuetext reads the epoch and the time', /Hoy/i.test(text), text);

  await page.evaluate(() => document.activeElement.blur());
  const link = page.locator('.current .story-block button').first();
  await link.click();
  await page.waitForTimeout(400);
  const sheet = await page.evaluate(() => {
    const s = document.querySelector('#sheet');
    return { open: s.classList.contains('open'), inside: s.contains(document.activeElement), wide: s.getBoundingClientRect().right <= innerWidth + 1, text: s.innerText.length };
  });
  check('details open with the focus inside', sheet.open && sheet.inside && sheet.wide && sheet.text > 200, `${sheet.text} characters`);
  const at = await u(page);
  const inside = await page.locator('#sheet').boundingBox();
  await page.mouse.move(inside.x + 100, inside.y + 300);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(400);
  check('scrolling the sheet does not move time', (await u(page)) === at);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check('Escape closes it and gives the focus back', await page.evaluate(() => !document.querySelector('#sheet').classList.contains('open') && document.activeElement?.closest('.story-block') !== null));

  await page.locator('.site-nav button').nth(1).click();
  await page.waitForTimeout(500);
  const hidden = await page.evaluate(() => ['.site-header', '.dock'].every((s) => getComputedStyle(document.querySelector(s)).visibility === 'hidden' || Number(getComputedStyle(document.querySelector(s)).opacity) < 0.05));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  check('the interface hides and Escape brings it back', hidden && await page.evaluate(() => Number(getComputedStyle(document.querySelector('.dock')).opacity) > 0.95));

  await page.locator('.site-nav button').last().click();
  await page.waitForTimeout(200);
  check('language changes in place', (await page.evaluate(() => document.documentElement.lang)) === 'en' && /Today/i.test(await name(page)));
  await page.context().close();
}

async function links() {
  const page = await open({ query: '&epoch=recombination' });
  check('?epoch opens on that epoch with its text on screen', /Recombinación/.test(await name(page)) && await page.evaluate(() => { const r = document.querySelector('.current h2').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }));
  await page.setViewportSize({ width: 1024, height: 700 });
  await page.waitForTimeout(400);
  check('resizing keeps the instant', /Recombinación/.test(await name(page)));
  await page.context().close();

  const still = await open({ reduced: true, query: '&epoch=quarks' });
  const start = await u(still);
  const moves = await trace(still, () => still.keyboard.press(']'));
  const steps = new Set(moves.map(([, v]) => v)).size;
  check('reduced motion: a stop is reached at once', (await u(still)) > start && steps <= 2, `${steps} positions drawn`);
  await still.context().close();
}

async function phone() {
  const page = await open({ w: 390, h: 844, touch: true });
  const cdp = await page.context().newCDPSession(page);
  const swipe = shape(await trace(page, async () => {
    for (let i = 0; i < 3; i++) {
      await cdp.send('Input.synthesizeScrollGesture', { x: 195, y: 300, yDistance: -500, speed: 1600 });
    }
  }));
  check('phone: swipes move time forward without jumps', swipe.back < 1e-6 && swipe.speed < 0.65 && (await u(page)) > 0.03, `u ${(await u(page)).toFixed(3)}, fastest ${swipe.speed.toFixed(2)}/s`);
  const small = await page.evaluate(() => [...document.querySelectorAll('button, [role=slider], a')]
    .filter((e) => !e.closest('[inert]') && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && (!e.closest('.story-block') || e.closest('.current')))
    .map((e) => {
      const r = e.getBoundingClientRect();
      const after = getComputedStyle(e, '::after');
      const grow = after.content !== 'none' && after.position === 'absolute' ? -2 * parseFloat(after.top || '0') : 0;
      return [e.textContent.slice(0, 20) || e.className, Math.round(r.width), Math.round(r.height + Math.max(0, grow))];
    })
    .filter(([, , h]) => h < 44));
  check('phone: touch targets at least 44 px high', small.length === 0, JSON.stringify(small));
  for (const [sheetName, selector] of [['details', '.current .story-block button'], ['menu', '.site-nav button:nth-child(3)']]) {
    await page.locator(selector).first().tap();
    await page.waitForTimeout(500);
    const box = await page.evaluate(() => { const r = document.querySelector('#sheet').getBoundingClientRect(); return [r.left, r.right, r.bottom, document.documentElement.scrollWidth - innerWidth, document.querySelector('.sheet-body').scrollWidth - document.querySelector('.sheet-body').clientWidth]; });
    check(`phone: ${sheetName} fits`, box[0] >= 0 && box[1] <= 390 && box[2] <= 845 && box[3] <= 0 && box[4] <= 0, box.join(' '));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
  await page.context().close();
}

async function graphics() {
  const page = await open({ w: 800, h: 500, gl: true, query: '&epoch=today' });
  await page.waitForFunction(() => document.querySelector('.scene canvas') && !document.querySelector('.stills.active'), null, { timeout: 40000 });
  check('with WebGL the live scene replaces the still', true);
  const has = await page.evaluate(() => {
    const canvas = document.querySelector('.scene canvas');
    window.lose = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    window.lose.loseContext();
    return true;
  });
  await page.waitForTimeout(600);
  const lost = await page.evaluate(() => document.querySelector('.stills.active') !== null);
  await page.evaluate(() => window.lose.restoreContext());
  await page.waitForFunction(() => !document.querySelector('.stills.active'), null, { timeout: 20000 }).catch(() => {});
  check('losing the graphics context shows the still, and recovers', has && lost && await page.evaluate(() => !document.querySelector('.stills.active')));
  await page.context().close();
}

const groups = await Promise.allSettled([desktop(), links(), phone(), graphics()]);
for (const g of groups) if (g.status === 'rejected') check('group', false, String(g.reason).slice(0, 400));
console.log(lines.join('\n'));
console.log(failed ? `${failed} failed` : 'All passed');
await browser.close();
process.exit(failed ? 1 : 0);
