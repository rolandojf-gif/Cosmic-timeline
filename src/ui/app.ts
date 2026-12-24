// Wires the model, the ways of moving through time, the interface, the scene
// and the language together.
//
// State is one number, the control position u (timeStore.ts), plus the locale.
// Everything on screen is drawn from that number in one animation frame.

import { shouldRecenter } from '../scene/cameraControls';
import { LOCALES, MESSAGES, detectLocale, type Locale } from '../i18n';
import { PLANCK2018_DERIVED, accelerationOnset, createCosmology, matterLambdaEquality } from '../physics';
import type { ReadingBlock } from '../scene/postprocess';
import { FPS_CAP_STORAGE_KEY, chosenFpsCap, type SceneFpsCap } from '../scene/framePacing';
import { TRANSITION_SECONDS, createVisualMap, needsCosmicWeb } from '../scene/visualMap';
import { EPOCHS, createScrollMap, createTimeScale, resolveEpochs } from '../timeline';
import { createCallout, markedObjectOf, type MarkedObject } from './callout';
import { createDetailSheet } from './detailSheet';
import { button, el, setText } from './dom';
import { createEpochStory } from './epochStory';
import { createHud } from './hud';
import { licenceVars } from './licenceVars';
import { createLicencePage } from './licenseLine';
import { createPlayback } from './playback';
import { createPresentation } from './presentation';
import { createSceneHost } from './sceneHost';
import { createSceneStills } from './sceneStills';
import { createScrollDriver } from './scrollDriver';
import { createScrubber } from './scrubber';
import { createSheet, type SheetName } from './sheet';
import { storyRanges } from './storyRanges';
import { createTimeStore } from './timeStore';
import { buildShareUrl, initialPositionFromUrl, reheatingPosition } from './urlState';
import { panelView, type Context } from './view';
import { createViewMenu } from './viewMenu';

/** Steps with the buttons or [ and ] skip a milestone this close to the current position. */
const SAME_STOP = 0.004;
/** Longest frame that moves time [s]: a stalled tab does not make it jump. */
const MAX_FRAME_SECONDS = 0.1;

function readStored(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function store(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* Storage is optional. */ }
}

export function startApp(root: HTMLElement): void {
  // --- The model and the maps between time, control and scroll.
  const modelStart = performance.now();
  const cosmology = createCosmology();
  const epochs = resolveEpochs(cosmology, EPOCHS);
  const scale = createTimeScale(epochs.map((e) => e.anchor));
  const context: Context = {
    cosmology,
    epochs,
    milestones: {
      acceleration: accelerationOnset(cosmology).t,
      darkEnergy: matterLambdaEquality(cosmology).t,
    },
    lastScattering: cosmology.timeAtRedshift(PLANCK2018_DERIVED.zStar.value),
  };
  // Visible in the browser's performance tools; the plan's budget is 30 ms on a mid-range phone.
  performance.measure('cosmic-timeline:model', { start: modelStart });

  /** The stops of the control plus reheating, which has a text and an image of its own. */
  const milestones = epochs
    .map((e, i) => ({ id: e.id as string, u: scale.positions[i]! }))
    .concat({ id: 'reheating', u: reheatingPosition(scale) })
    .sort((a, b) => a.u - b.u);
  const milestonePositions = milestones.map((stop) => stop.u);
  const scrollMap = createScrollMap(milestonePositions);
  const ranges = storyRanges(epochs, scale, scrollMap);
  const visualMap = createVisualMap(cosmology, epochs);

  // --- State.
  let locale: Locale = detectLocale(location.search, navigator.languages);
  let localeChanged = true;
  const time = createTimeStore(initialPositionFromUrl(location.search, epochs, scale).u, TRANSITION_SECONDS);
  const playback = createPlayback(scrollMap, milestonePositions, scale.positions[epochs.findIndex((e) => e.id === 'recombination')]!);
  let playing = false;
  let journeyStarted = false;
  let trueScale = false;
  /** A stop was chosen by name: the scene goes back to its framing. */
  let stopChosen = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  time.setInstant(reducedMotion.matches);

  // --- Ways of moving through time.
  function setPlaying(next: boolean): void {
    if (playing === next) return;
    playing = next;
    journeyStarted ||= next;
    if (playing && time.u >= 1) {
      time.set(0);
      scroll.sync(0);
    }
    request();
  }
  function travelTo(u: number): void {
    setPlaying(false);
    stopChosen = true;
    time.travel(u, performance.now() / 1000);
    if (!time.moving) scroll.sync(u); // Already there: nothing left to follow.
    request();
  }
  function step(direction: 1 | -1): void {
    const from = time.target;
    const next =
      direction > 0
        ? milestonePositions.find((u) => u > from + SAME_STOP)
        : milestonePositions.filter((u) => u < from - SAME_STOP).at(-1);
    travelTo(next ?? (direction > 0 ? 1 : 0));
  }
  function scrubTo(u: number): void {
    setPlaying(false);
    time.set(u);
    scroll.sync(u);
    request();
  }
  function setTrueScale(on: boolean): void {
    trueScale = on;
    scrubber.setTrueScale(on);
    menu.setTrueScale(on);
  }

  // --- Interface.
  const title = el('h1', { class: 'wordmark' });
  const subtitle = el('p', { class: 'subtitle' });
  const interpretationsLink = button('text-button wide-only', () => sheet.toggle('interpretations'));
  const hideLink = button('text-button wide-only', () => presentation.setHidden(true));
  const menuLink = button('text-button', () => sheet.toggle('menu'));
  const languageLink = button('text-button', () => {
    locale = LOCALES.find((l) => l !== locale) ?? locale;
    const url = new URL(location.href);
    url.searchParams.set('lang', locale);
    history.replaceState(null, '', url);
    localeChanged = true;
    request();
  });
  const sheetLinks: readonly (readonly [HTMLElement, SheetName])[] = [
    [interpretationsLink, 'interpretations'],
    [menuLink, 'menu'],
  ];
  for (const [link] of sheetLinks) link.setAttribute('aria-controls', 'sheet');
  const header = el(
    'header',
    { class: 'site-header' },
    el('div', { class: 'brand' }, title, subtitle),
    el('nav', { class: 'site-nav' }, interpretationsLink, hideLink, menuLink, languageLink),
  );

  const story = createEpochStory(ranges, {
    onDetails: () => sheet.toggle('details'),
    onInterpretations: () => sheet.toggle('interpretations'),
  });
  const hud = createHud();
  const scrollHint = el('p', { class: 'scroll-hint', 'aria-hidden': 'true' });
  const scrubber = createScrubber(scale, milestonePositions, {
    onScrub: scrubTo,
    onTogglePlay: () => setPlaying(!playing),
    onPrevious: () => step(-1),
    onNext: () => step(1),
    onToday: () => travelTo(1),
    onTrueScale: () => setTrueScale(!trueScale),
    describe(u) {
      const view = panelView(context, scale.timeAt(u), locale, MESSAGES[locale]);
      return `${view.epochName} · ${view.time}`;
    },
  });

  const details = createDetailSheet(async () => {
    const url = buildShareUrl(location.href, time.u, epochs, scale, locale);
    history.replaceState(null, '', url);
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      return false; // The address bar has the link anyway.
    }
  });
  const licences = createLicencePage();
  const menu = createViewMenu(epochs.length, {
    onJump: (stop) => travelTo(scale.positions[stop]!),
    onSpeed: (speed) => { playback.speed = speed; },
    onPauseAtStops: (on) => { playback.pauseAtStops = on; },
    onTrueScale: () => setTrueScale(!trueScale),
    onInterpretations: () => sheet.show('interpretations'),
    onHide: () => presentation.setHidden(true),
    onFullscreen: () => void presentation.toggleFullscreen(),
    onZoom: (factor) => host.live?.zoomBy(factor),
    onRecenter: () => host.live?.recenter(),
    onFrameRate(cap) {
      fpsCap = cap;
      store(FPS_CAP_STORAGE_KEY, cap === null ? null : String(cap));
      host.live?.setFpsCap(cap ?? 'auto');
    },
  });
  const sheet = createSheet({ details, interpretations: licences, menu }, (open) => {
    root.classList.toggle('sheet-open', open !== null);
    for (const [link, name] of sheetLinks) link.setAttribute('aria-expanded', String(open === name));
    // Reading takes longer than an epoch lasts in the journey.
    if (open === 'details') setPlaying(false);
    dirty = true;
    request();
  });
  const presentation = createPresentation(root, {
    onHidden(hidden) {
      if (hidden) sheet.close();
      host.live?.setImmersive(hidden);
      layout();
    },
    onFullscreen: (state) => menu.setFullscreen(state),
  });

  // --- Scene.
  let fpsCap: SceneFpsCap | null = chosenFpsCap(location.search, readStored(FPS_CAP_STORAGE_KEY));
  let focused = false;
  let marked: MarkedObject | null = null;
  const callout = createCallout(() => {
    if (!host.live) return;
    focused = host.live.toggleTargetFocus();
    callout.setFocused(focused);
  });
  const stills = createSceneStills(milestones.map(({ id, u }) => ({ id, at: scrollMap.progressOf(u) })));
  const host = createSceneHost(stills, {
    stateAt: (position) => visualMap.visualState(scale.timeAt(position)),
    reducedMotion: reducedMotion.matches,
    mobile: matchMedia('(max-width: 599px), (pointer: coarse)').matches,
    fpsCap,
    fpsLabels: () => MESSAGES[locale].control,
    onFpsChange: (cap) => menu.setFrameRate(fpsCap, cap),
    onTargetScreenPos: (at) => callout.place(at.visible ? at : null),
    onFocusChange(next) {
      focused = next;
      callout.setFocused(next);
    },
    onSceneClick() {
      if (!sheet.close()) setPlaying(!playing);
    },
  });
  menu.setSceneAvailable(false);

  const dock = el('div', { class: 'dock' }, hud.element, scrubber.element);
  root.replaceChildren(
    host.element,
    story.element,
    callout.element,
    header,
    scrollHint,
    host.status,
    dock,
    sheet.element,
    presentation.restore,
  );

  const scroll = createScrollDriver(scrollMap, story.element, {
    onScroll(u) {
      setPlaying(false);
      time.follow(u);
      request();
    },
    onGesture() {
      setPlaying(false);
      // A journey under way stops where it is, and the scroll goes on from there.
      if (time.travelling) time.set(time.u);
    },
  });

  // --- Layout: the scene and the labels need to know where there is text.
  function layout(): void {
    const height = window.innerHeight;
    const text = story.size;
    const dockTop = dock.offsetTop;
    root.style.setProperty('--dock-height', `${dock.offsetHeight}px`);
    callout.setBounds(header.offsetHeight, height - dockTop + text.height);

    // Two bands across the screen, so that the light ends in a level horizon
    // and not in patches. The name is large type and needs less contrast: the
    // limit starts to fade halfway up its height.
    const band = (top: number, bottom: number): ReadingBlock => ({
      left: 0,
      right: 1,
      top: 1 - top / height,
      bottom: 1 - bottom / height,
    });
    // On wide screens the figures stand beside the story, over the timeline.
    const figures = hud.element.offsetTop < 0 ? hud.element.offsetHeight : 0;
    host.live?.setReadingBlocks(
      [
        band(-height, header.offsetHeight / 2),
        band(Math.min(dockTop - figures, dockTop - text.height + text.name / 2), height),
      ],
      !presentation.hidden,
    );
  }
  const observer = new ResizeObserver(layout);
  for (const element of [dock, header]) observer.observe(element);
  window.addEventListener('resize', () => {
    scroll.measure(time.u);
    layout();
  });
  void document.fonts?.ready.then(layout);

  reducedMotion.addEventListener('change', () => {
    time.setInstant(reducedMotion.matches);
    scroll.sync(time.u);
    host.live?.setReducedMotion(reducedMotion.matches);
    request();
  });

  // --- Keyboard, wherever the focus is.
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (presentation.handleKey(event)) return;
    const target = event.target instanceof Element ? event.target : null;
    const onControl = target?.closest('button, a, [role="slider"]') != null;
    const onSlider = target?.closest('[role="slider"]') != null;
    const run = {
      Escape: () => sheet.close(),
      ' ': !onControl || onSlider ? () => setPlaying(!playing) : null,
      '[': () => step(-1),
      ']': () => step(1),
      ArrowLeft: onControl ? null : () => step(-1),
      ArrowRight: onControl ? null : () => step(1),
    }[event.key];
    if (!run) return;
    event.preventDefault();
    run();
  });

  // --- One frame: time moves, then everything is drawn from it.
  let frame = 0;
  let previous = 0;
  let dirty = true;
  let shownKey: string | null = null;

  function request(): void {
    if (frame === 0) frame = requestAnimationFrame(tick);
  }
  function tick(now: number): void {
    frame = 0;
    const dt = previous > 0 ? Math.min(MAX_FRAME_SECONDS, (now - previous) / 1000) : 1 / 60;
    if (playing) {
      const next = playback.advance(time.u, dt);
      time.set(next.u);
      scroll.sync(next.u);
      if (next.stopped) playing = false;
    } else if (time.moving) {
      const travelling = time.travelling;
      time.step(now / 1000, dt);
      if (travelling) scroll.sync(time.u);
    }
    render();
    const moving = playing || time.moving;
    previous = moving ? now : 0;
    if (moving) request();
  }

  function render(): void {
    const m = MESSAGES[locale];
    const { u } = time;
    const t = scale.timeAt(u);
    const view = panelView(context, t, locale, m);
    if (localeChanged) renderTexts();

    hud.update(view.hud);
    scrubber.update(u, view.epochIndex, view.valueText);
    scrubber.setPlayback(playing ? 'pause' : journeyStarted && u > 0 && u < 1 ? 'continue' : 'play');
    root.classList.toggle('at-start', u === 0 && !playing);
    if (sheet.open === 'details') details.update(view, m);
    stills.show(scrollMap.progressOf(u));
    host.update(needsCosmicWeb(visualMap.visualState(t)));
    host.live?.show(u, playing || time.moving);

    if (view.storyKey !== shownKey || dirty) {
      shownKey = view.storyKey;
      story.show(view.storyKey);
      menu.setStop(view.epochIndex);
      licences.setCurrent(view.epochName, view.sceneLicence);
      const next = markedObjectOf(view.storyKey);
      if (shouldRecenter(marked, next, stopChosen)) host.live?.recenter();
      else if (next !== marked && focused) host.live?.recenter();
      marked = next;
      callout.setObject(host.live ? next : null);
      layout();
      dirty = false;
    } else if (stopChosen && shouldRecenter(marked, marked, true)) {
      host.live?.recenter();
    }
    stopChosen = false;
  }

  function renderTexts(): void {
    const m = MESSAGES[locale];
    localeChanged = false;
    dirty = true;
    document.documentElement.lang = locale;
    document.title = `${m.meta.title}: ${m.meta.subtitle}`;
    document.querySelector('meta[name="description"]')?.setAttribute('content', m.meta.description);
    setText(title, m.meta.title);
    setText(subtitle, m.meta.subtitle);
    setText(interpretationsLink, m.view.interpretations);
    setText(hideLink, m.view.hide);
    setText(menuLink, m.view.menu);
    setText(languageLink, m.meta.switchLanguage);
    languageLink.setAttribute('aria-label', m.meta.switchLanguageLabel);
    languageLink.setAttribute('lang', locale === 'es' ? 'en' : 'es');
    setText(presentation.restore, m.view.show);
    setText(scrollHint, m.view.scrollHint);
    story.setTexts(m, (range) => panelView(context, range.time, locale, m));
    hud.setTexts(m);
    scrubber.setTexts(m, m.epochs.today.short);
    licences.setTexts(m, licenceVars(locale, m, visualMap.growth));
    menu.setTexts(m, epochs.map((e) => m.epochs[e.id].name));
    callout.setTexts(m);
    host.setTexts(m);
    sheet.setTexts(
      { details: m.view.detailsTitle, interpretations: m.licences.heading, menu: m.view.menu },
      m.view.close,
    );
  }

  render();
  scroll.measure(time.u);
  void host.load().then((scene) => {
    if (!scene) return;
    menu.setSceneAvailable(true);
    scene.setImmersive(presentation.hidden);
    dirty = true;
    request();
    if (scene.bench) {
      // ?bench: hooks for scripts/capture-scene.mjs.
      Object.assign(window, { __cosmicBench: { stops: milestones, scene: scene.bench } });
    }
  });
}
