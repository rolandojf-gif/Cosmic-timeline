// Wires the model, the control, the panel, the scene and the language together.
//
// State is one number, the control position u, plus the locale. Every change
// schedules a single render on the next animation frame. The panel follows u at
// once; the scene eases towards it (licence `transitions`).

import { shouldRecenter } from '../scene/cameraControls';
import { LOCALES, MESSAGES, detectLocale, type Locale } from '../i18n';
import { PLANCK2018_DERIVED, accelerationOnset, createCosmology, matterLambdaEquality } from '../physics';
import {
  FPS_CAP_STORAGE_KEY,
  nextFpsCap,
  parseFpsCap,
  resolveInitialFpsCap,
  type SceneFpsCap,
} from '../scene/framePacing';
import type { CosmicWebState, ParticleScene } from '../scene/scene';
import { createVisualMap, needsCosmicWeb } from '../scene/visualMap';
import { EPOCHS, createTimeScale, resolveEpochs } from '../timeline';
import { el, setText } from './dom';
import { shouldShowContinueCue } from './continueCue';
import { createFlashCard } from './flashCard';
import { createInfoPanel } from './infoPanel';
import { licenceVars } from './licenceVars';
import { createLicenseLine } from './licenseLine';
import { createPresentation, secondaryView } from './presentation';
import { createTicker } from './ticker';
import { createTimeControl } from './timeControl';
import { buildShareUrl, initialPositionFromUrl } from './urlState';
import { panelView, type Context } from './view';

export function startApp(root: HTMLElement): void {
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

  let locale: Locale = detectLocale(location.search, navigator.languages);
  const mobileLayout = matchMedia('(max-width: 599px)');
  // Start at ?epoch=... or ?t=... when provided, otherwise at the Planck epoch.
  const initialPos = initialPositionFromUrl(location.search, epochs, scale);
  let u = initialPos.u;
  let localeChanged = true;
  let frame = 0;

  const title = el('h1', { class: 'title' });
  const subtitle = el('p', { class: 'subtitle' });

  const mobile = matchMedia('(max-width: 599px), (pointer: coarse)').matches;
  let adaptive = !mobile && !parseFpsCap(new URLSearchParams(location.search).get('fpscap'));
  let storedCap: string | null = null;
  if (mobile) {
    try { storedCap = localStorage.getItem(FPS_CAP_STORAGE_KEY); } catch { /* Storage is optional. */ }
  }
  let fpsCap = resolveInitialFpsCap(location.search, storedCap);
  const fpsButton = el('button', { type: 'button', class: 'fps-toggle' });
  function updateFps(cap: SceneFpsCap, automatic: boolean) {
    fpsCap = cap;
    adaptive = automatic;
    const m = MESSAGES[locale].control;
    const label = [m.fpsLabel, automatic ? m.fpsAuto : '', `${cap} fps`].filter(Boolean).join(' · ');
    setText(fpsButton, `${automatic ? '↕ ' : ''}${cap} fps`);
    fpsButton.setAttribute('aria-label', label);
    fpsButton.title = label;
  }
  fpsButton.addEventListener('click', () => {
    const next = nextFpsCap(adaptive ? 'auto' : fpsCap, !mobile);
    updateFps(next === 'auto' ? 30 : next, next === 'auto');
    if (mobile) {
      try { localStorage.setItem(FPS_CAP_STORAGE_KEY, String(fpsCap)); } catch { /* Storage is optional. */ }
    }
    scene?.setFpsCap(next);
  });

  const presentation = createPresentation(root, (hidden) => {
    scene?.setImmersive(hidden);
    syncFlash();
    updateLayoutMetrics();
  });

  const masthead = el(
    'div',
    { class: 'masthead' },
    el('div', { class: 'title-group' }, title, subtitle),
    el('div', { class: 'view-actions' }, fpsButton, presentation.hide, presentation.fullscreen),
  );

  const panelToggle = el('button', {
    type: 'button',
    class: 'panel-toggle',
    'aria-expanded': 'false',
  });
  const languageButton = el('button', { type: 'button', class: 'language' });

  const panel = createInfoPanel();
  const licences = createLicenseLine((open) => {
    ticker.setLicenceExpanded(open);
  });
  const ticker = createTicker(() => {
    licences.toggle();
  });

  let togglePlayAndPanel = (): void => {};
  const flashCard = createFlashCard();

  function syncFlash() {
    const card = lastView?.flashCard ?? null;
    const show = secondaryView(panel.isOpen(), !!card, presentation.hidden) === 'milestone';
    flashCard.show(show ? card : null, isPlaying);
  }

  const header = el('header', { class: 'site-header' }, masthead);

  const stage = el('main', { class: 'stage', id: 'science-panel' }, el('div', { class: 'scene-window' }), panel.element);
  stage.inert = true;
  panelToggle.setAttribute('aria-controls', stage.id);

  function updateDrawerClasses(open: boolean, pinned: boolean, expanded: boolean): void {
    stage.classList.toggle('drawer-open', open);
    stage.classList.toggle('drawer-pinned', pinned);
    stage.classList.toggle('drawer-expanded', expanded);
    panelToggle.classList.toggle('active', open);
    panelToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  let panelDirty = true;
  let lastView: ReturnType<typeof panelView> | null = null;

  panel.setOnOpenChange((open, pinned, expanded) => {
    stage.inert = !open;
    updateDrawerClasses(open, pinned, expanded);
    updateLayoutMetrics();
    syncFlash();
    if (open && panelDirty && lastView) {
      panel.update(lastView, MESSAGES[locale]);
      panelDirty = false;
    }
  });

  panel.setOnShare(async () => {
    const shareUrl = buildShareUrl(location.href, u, epochs, scale, locale);
    history.replaceState(null, '', shareUrl);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        return true;
      }
    } catch {
      // Fallback below when clipboard API is blocked.
    }
    return false;
  });

  panelToggle.addEventListener('click', () => {
    if (panel.isOpen()) {
      panel.setPinned(false);
      panel.setOpen(false);
    } else {
      // Explicit tap on Info opens the full reading sheet on phones.
      if (mobileLayout.matches) panel.setExpanded(true);
      panel.setOpen(true);
    }
  });

  let isPlaying = false;
  let navigated = false;
  const control = createTimeControl(
    scale,
    (next, playing, isMilestonePause) => {
      u = next;
      const wasPlaying = isPlaying;
      isPlaying = playing;
      control.setAwaitingResume(u < 1 && shouldShowContinueCue(playing, isMilestonePause, wasPlaying));
      if (isPlaying && panel.isOpen() && !panel.isPinned()) panel.setOpen(false);
      if (isMilestonePause) resetReadingPosition();
      schedule();
    },
    [panelToggle, languageButton],
    () => {
      navigated = true;
      control.setAwaitingResume(false);
      resetReadingPosition();
    },
  );

  function resetReadingPosition() {
    stage.scrollTop = 0;
    licences.close();
    window.scrollTo(0, 0);
  }

  togglePlayAndPanel = () => {
    const playing = control.isPlaying();
    if (presentation.hidden) return control.togglePlay();
    if (playing) {
      control.setPlaying(false);
      if (mobileLayout.matches) panel.setExpanded(false);
      panel.setOpen(true);
    } else {
      if (!panel.isPinned()) {
        panel.setOpen(false);
      }
      control.setPlaying(true);
    }
  };

  const visualMap = createVisualMap(cosmology, epochs);
  // three.js arrives in its own chunk after the panel is up (see loadScene below).
  let scene: ParticleScene | null = null;
  const sceneLayer = el('div', { class: 'scene' });
  sceneLayer.addEventListener('click', (e) => {
    if (e.target === sceneLayer) {
      togglePlayAndPanel();
    }
  });
  const sceneNote = el('p', { class: 'scene-note' });
  sceneNote.hidden = true;
  // Why the scene is missing, when it is: no WebGL, or the chunk failed to load.
  let sceneProblem: 'unavailable' | 'loadFailed' = 'unavailable';

  // Discreet cosmic-web loading status: visible only when the current instant
  // needs the late-universe particle web and the worker has not finished yet.
  let webState: CosmicWebState = 'loading';
  let sceneReadyForWeb = false;
  const webStatusDot = el('span', { class: 'web-status__dot', 'aria-hidden': 'true' });
  const webStatusText = el('span', { class: 'web-status__text' });
  const webStatus = el(
    'div',
    { class: 'web-status', role: 'status', 'aria-live': 'polite' },
    webStatusDot,
    webStatusText,
  );
  webStatus.hidden = true;

  function syncWebStatus(t: number): void {
    const m = MESSAGES[locale];
    const needsWeb = needsCosmicWeb(visualMap.visualState(t));
    const show = sceneReadyForWeb && needsWeb && webState !== 'ready';
    webStatus.hidden = !show;
    if (!show) return;
    webStatus.classList.toggle('web-status--error', webState === 'error');
    setText(webStatusText, webState === 'error' ? m.scene.webFailed : m.scene.loadingWeb);
  }

  // 3D scene callout for Milky Way / Solar System / Earth landmarks
  const calloutTitle = el('span', { class: 'callout-title' });
  const calloutSub = el('span', { class: 'callout-subtitle' });
  const calloutCard = el('div', { class: 'callout-card' }, calloutTitle, calloutSub);
  const calloutReticle = el('div', { class: 'callout-reticle' });
  const callout = el(
    'button',
    {
      type: 'button',
      class: 'scene-callout',
      'aria-label': '',
    },
    calloutCard,
    calloutReticle,
  );
  callout.hidden = true;

  const calloutLayer = el('div', { class: 'callout-layer' }, callout);

  function syncResponsiveToggleLabel(): void {
    const m = MESSAGES[locale];
    setText(panelToggle, mobileLayout.matches ? 'Info' : m.meta.sciencePanel);
  }
  mobileLayout.addEventListener('change', syncResponsiveToggleLabel);

  let currentTargetEpochId: 'reheating' | 'milkyWay' | 'solarSystem' | 'earth' | 'today' | null = null;
  let targetScreenPos: { x: number; y: number; visible: boolean } | null = null;
  let lastCalloutKey = '';
  let reheatingCalloutDismissed = false;
  let calloutFocused = false;

  function syncCalloutHint(): void {
    const m = MESSAGES[locale];
    callout.classList.toggle('focused', calloutFocused);
    if (currentTargetEpochId === 'reheating') {
      callout.setAttribute('title', m.callout.dismissHint);
      callout.removeAttribute('aria-pressed');
    } else if (currentTargetEpochId) {
      callout.setAttribute('title', calloutFocused ? m.callout.unfocusHint : m.callout.focusHint);
      callout.setAttribute('aria-pressed', calloutFocused ? 'true' : 'false');
    }
  }

  callout.addEventListener('click', (e) => {
    e.stopPropagation();
    if (currentTargetEpochId === 'reheating') {
      reheatingCalloutDismissed = true;
      updateCalloutPosition();
      return;
    }
    if (currentTargetEpochId && scene) {
      calloutFocused = scene.toggleTargetFocus();
      syncCalloutHint();
    }
  });

  // Keep the reticle attached to its 3D point. When that point slips
  // under the ticker, keep the focus action accessible above it, without
  // drawing a false marker. Hide labels obscured by other controls.
  let bounds = { left: 0, top: 0, bottom: 0, cardLeft: Infinity, cardBottom: 0 };
  let labelWidth = 0;
  let labelHeight = 0;
  const calloutObserver = new ResizeObserver(() => {
    if (!callout.offsetWidth) return;
    labelWidth = callout.offsetWidth;
    labelHeight = callout.offsetHeight;
    updateCalloutPosition();
  });
  calloutObserver.observe(callout);

  function updateCalloutPosition(): void {
    const pos =
      currentTargetEpochId === 'reheating'
        ? reheatingCalloutDismissed
          ? null
          : { x: Math.round(window.innerWidth * 0.65), y: Math.round(window.innerHeight * 0.4), visible: true }
        : targetScreenPos;
    if (!pos || !pos.visible || !currentTargetEpochId) {
      if (lastCalloutKey !== 'hidden') {
        callout.classList.remove('visible');
        callout.hidden = true;
        lastCalloutKey = 'hidden';
      }
      return;
    }
    const x = Math.round(pos.x);
    const anchorY = Math.round(pos.y);
    const local = currentTargetEpochId === 'solarSystem' || currentTargetEpochId === 'earth';
    const top = local ? Math.max(anchorY, bounds.top + labelHeight + 8) : anchorY;
    const y = Math.min(top, window.innerHeight - bounds.bottom - 12);
    const docked = local || y !== anchorY;
    const clipped = x - labelWidth / 2 < bounds.left || x + labelWidth / 2 > window.innerWidth ||
      y - labelHeight < bounds.top ||
      (x + labelWidth / 2 > bounds.cardLeft && y - labelHeight < bounds.cardBottom);
    const key = `${x},${y},${clipped},${docked}`;
    if (key !== lastCalloutKey) {
      callout.hidden = false;
      calloutReticle.hidden = docked;
      callout.style.visibility = clipped ? 'hidden' : 'visible';
      callout.style.left = `${x}px`;
      callout.style.top = `${y}px`;
      callout.classList.add('visible');
      lastCalloutKey = key;
    }
  }
  window.addEventListener('resize', () => {
    if (currentTargetEpochId === 'reheating') updateCalloutPosition();
  });

  const dock = el('div', { class: 'dock' }, control.element, sceneNote, licences.element);
  const updateLayoutMetrics = () => {
    if (presentation.hidden) return;
    document.documentElement.style.setProperty('--header-height', `${header.offsetHeight}px`);
    const dockHeight = dock.offsetHeight;
    if (dockHeight > 0) {
      document.documentElement.style.setProperty('--dock-height', `${dockHeight}px`);
    }
    const left = panel.isOpen() && !mobileLayout.matches ? stage.offsetWidth : 0;
    const bottom = dockHeight + (panel.isOpen() && mobileLayout.matches ? stage.offsetHeight : ticker.element.offsetHeight + 14);
    const card = flashCard.element;
    bounds = {
      left, top: header.offsetHeight, bottom,
      cardLeft: card.offsetWidth ? card.offsetLeft : Infinity,
      cardBottom: card.offsetTop + card.offsetHeight,
    };
    updateCalloutPosition();
    document.documentElement.style.setProperty('--ticker-height', `${ticker.element.offsetHeight}px`);
  };
  const layoutObserver = new ResizeObserver(updateLayoutMetrics);
  layoutObserver.observe(flashCard.element);
  layoutObserver.observe(stage);
  layoutObserver.observe(header);
  layoutObserver.observe(dock);
  layoutObserver.observe(ticker.element);
  requestAnimationFrame(updateLayoutMetrics);

  root.replaceChildren(
    sceneLayer,
    header,
    stage,
    ticker.element,
    flashCard.element,
    webStatus,
    presentation.restore,
    dock,
    calloutLayer,
  );

  languageButton.addEventListener('click', () => {
    locale = LOCALES.find((l) => l !== locale) ?? locale;
    const url = new URL(location.href);
    url.searchParams.set('lang', locale);
    history.replaceState(null, '', url);
    localeChanged = true;
    schedule();
  });

  // Global keyboard shortcuts (Space: play/pause, Escape: close panel,
  // [ / ] or ArrowLeft / ArrowRight when slider is not focused: step milestones).
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (presentation.handleKey(event)) return;
    if (event.key === 'Escape' && licences.close()) return;
    if (event.key === 'Escape' && panel.isOpen()) {
      event.preventDefault();
      panel.setPinned(false);
      panel.setOpen(false);
      return;
    }
    const isInteractiveTarget =
      target !== null &&
      (target.closest('button, a, summary, [role="slider"]') !== null);
    if ((event.key === ' ' || event.key === 'Spacebar') && !isInteractiveTarget) {
      event.preventDefault();
      control.togglePlay();
      return;
    }
    const onSlider = target?.closest('[role="slider"]') !== null;
    if (!onSlider) {
      if (event.key === '[' || (!isInteractiveTarget && event.key === 'ArrowLeft')) {
        event.preventDefault();
        control.stepPrev();
      } else if (event.key === ']' || (!isInteractiveTarget && event.key === 'ArrowRight')) {
        event.preventDefault();
        control.stepNext();
      }
    }
  });

  function render(): void {
    frame = 0;
    const m = MESSAGES[locale];
    const t = scale.timeAt(u);
    const view = panelView(context, t, locale, m);
    lastView = view;
    const isLocaleUpdate = localeChanged;

    if (localeChanged) {
      document.documentElement.lang = locale;
      document.title = `${m.meta.title}: ${m.meta.subtitle}`;
      document.querySelector('meta[name="description"]')?.setAttribute('content', m.meta.description);
      setText(title, m.meta.title);
      setText(subtitle, m.meta.subtitle);
      updateFps(fpsCap, adaptive);
      setText(panelToggle, mobileLayout.matches ? 'Info' : m.meta.sciencePanel);
      presentation.update(m.control);
      panelToggle.setAttribute('aria-label', m.meta.sciencePanelLabel);
      setText(languageButton, m.meta.switchLanguage);
      languageButton.setAttribute('aria-label', m.meta.switchLanguageLabel);
      languageButton.setAttribute('lang', locale === 'es' ? 'en' : 'es');
      licences.update(m, licenceVars(locale, m, visualMap.growth));
      setText(sceneNote, m.scene[sceneProblem]);
      control.setTexts({
        label: m.control.label,
        valueText: view.valueText,
        stopsLabel: m.control.stops,
        stopLabels: epochs.map((e) => m.epochs[e.id].short),
        rulerCaption: m.control.rulerCaption,
        keyboardHint: m.control.keyboardHint,
        play: m.control.play,
        resume: m.control.continue,
        pause: m.control.pause,
        reset: m.control.reset,
        prevStop: m.control.prevStop,
        nextStop: m.control.nextStop,
        autoPause: m.control.autoPause,
        autoPauseLabel: m.control.autoPauseLabel,
        speed: m.control.speed,
      });
      localeChanged = false;
    }

    if (panel.isOpen() || isLocaleUpdate) {
      panel.update(view, m);
      panelDirty = false;
    } else {
      panelDirty = true;
    }
    ticker.update(view.ticker);
    syncFlash();
    scene?.show(u, isPlaying, isPlaying);
    syncWebStatus(t);
    control.update(u, view.epochIndex);
    control.setValueText(view.valueText);

    const currentEpoch = epochs[view.epochIndex];
    const epochId = currentEpoch?.id;
    const prevTarget = currentTargetEpochId;
    if (epochId === 'inflation' && t >= 1e-32 && t <= 1e-28) {
      currentTargetEpochId = 'reheating';
      setText(calloutTitle, m.callout.reheating);
      setText(calloutSub, m.callout.reheatingSub);
      callout.setAttribute('aria-label', `${m.callout.reheating}: ${m.callout.reheatingSub}`);
    } else if (epochId === 'milkyWay') {
      currentTargetEpochId = 'milkyWay';
      setText(calloutTitle, m.callout.milkyWay);
      setText(calloutSub, m.callout.milkyWaySub);
      callout.setAttribute('aria-label', `${m.callout.milkyWay}: ${m.callout.milkyWaySub}`);
    } else if (epochId === 'solarSystem') {
      currentTargetEpochId = 'solarSystem';
      setText(calloutTitle, m.callout.solarSystem);
      setText(calloutSub, m.callout.solarSystemSub);
      callout.setAttribute('aria-label', `${m.callout.solarSystem}: ${m.callout.solarSystemSub}`);
    } else if (epochId === 'earth') {
      currentTargetEpochId = 'earth';
      setText(calloutTitle, m.callout.earth);
      setText(calloutSub, m.callout.earthSub);
      callout.setAttribute('aria-label', `${m.callout.earth}: ${m.callout.earthSub}`);
    } else if (epochId === 'today') {
      currentTargetEpochId = 'today';
      setText(calloutTitle, m.callout.today);
      setText(calloutSub, m.callout.todaySub);
      callout.setAttribute('aria-label', `${m.callout.today}: ${m.callout.todaySub}`);
    } else {
      currentTargetEpochId = null;
    }
    // Clear stale screen position when leaving reheating or entering a non-target epoch.
    if (currentTargetEpochId !== 'reheating') {
      reheatingCalloutDismissed = false;
    }
    if (shouldRecenter(prevTarget, currentTargetEpochId, navigated)) {
      scene?.recenter();
      calloutFocused = false;
    } else if (prevTarget !== currentTargetEpochId && calloutFocused && scene) {
      calloutFocused = scene.toggleTargetFocus();
    }
    navigated = false;
    if (currentTargetEpochId === null || (prevTarget === 'reheating' && currentTargetEpochId !== 'reheating')) {
      targetScreenPos = null;
    }
    syncCalloutHint();
    updateCalloutPosition();
  }

  function schedule(): void {
    if (frame === 0) frame = requestAnimationFrame(render);
  }

  render();
  void loadScene();

  async function loadScene(): Promise<void> {
    // A failed chunk download (offline, CDN error) or WebGL setup leaves the
    // page as a browser without WebGL does: panel, control and a note saying why.
    let createParticleScene: typeof import('../scene/scene').createParticleScene;
    try {
      ({ createParticleScene } = await import('../scene/scene'));
    } catch (error) {
      console.error('cosmic-timeline: scene chunk failed to load', error);
      sceneProblem = 'loadFailed';
      setText(sceneNote, MESSAGES[locale].scene.loadFailed);
      sceneNote.hidden = false;
      return;
    }
    try {
      const sceneStart = performance.now();
      scene = createParticleScene({
        stateAt: (position) => visualMap.visualState(scale.timeAt(position)),
        reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        mobile,
        onFpsChange: updateFps,
        fpsLabels: () => MESSAGES[locale].control,
        fpsCap: adaptive ? null : fpsCap,
        onTargetScreenPos: (pos) => {
          if (currentTargetEpochId === 'reheating') return;
          targetScreenPos = pos;
          updateCalloutPosition();
        },
        onFocusChange: (focused) => {
          calloutFocused = focused;
          syncCalloutHint();
        },
        onSceneClick: () => togglePlayAndPanel(),
        onWebStateChange: (nextState) => {
          webState = nextState;
          syncWebStatus(scale.timeAt(u));
        },
      });
      // Field generation and WebGL setup, after the panel is already visible.
      performance.measure('cosmic-timeline:scene', { start: sceneStart });
    } catch (error) {
      console.error('cosmic-timeline: scene setup failed', error);
      scene = null;
    }
    if (scene) {
      sceneReadyForWeb = true;
      sceneLayer.append(scene.element);
      scene.setImmersive(presentation.hidden);
      updateLayoutMetrics();
      scene.show(u, control.isPlaying(), control.isPlaying());
      syncWebStatus(scale.timeAt(u));
      if (scene.bench) {
        // ?bench: hooks for scripts/capture-scene.mjs.
        const stops: { id: string; u: number }[] = epochs.map((e, i) => ({ id: e.id, u: scale.positions[i]! }));
        // Reheating has no stop of its own: it is a milestone inside inflation.
        stops.splice(2, 0, { id: 'reheating', u: scale.positionOf(1e-30) });
        Object.assign(window, { __cosmicBench: { stops, scene: scene.bench } });
      }
    }
    fpsButton.hidden = scene === null;
    sceneNote.hidden = scene !== null;
    document.body.classList.toggle('has-scene', scene !== null);
  }
}
