// The menu page: every epoch, how the journey plays and how the image is seen.

import type { Messages } from '../i18n';
import type { SceneFpsCap } from '../scene/framePacing';
import { button, el, setText } from './dom';
import { SPEEDS, type Speed } from './playback';
import type { SheetPage } from './sheet';

export interface MenuActions {
  readonly onJump: (stop: number) => void;
  readonly onSpeed: (speed: Speed) => void;
  readonly onPauseAtStops: (on: boolean) => void;
  readonly onTrueScale: () => void;
  readonly onInterpretations: () => void;
  readonly onHide: () => void;
  readonly onFullscreen: () => void;
  readonly onZoom: (factor: number) => void;
  readonly onRecenter: () => void;
  readonly onFrameRate: (cap: SceneFpsCap | null) => void;
  /** Keep the image at full resolution whatever the frame rate. */
  readonly onQualityLock: (locked: boolean) => void;
}

export interface ViewMenu extends SheetPage {
  setTexts(m: Messages, stopNames: readonly string[]): void;
  setStop(stop: number): void;
  setTrueScale(on: boolean): void;
  setFullscreen(state: 'unavailable' | 'on' | 'off' | 'failed'): void;
  /** `cap` null: automatic; `shown` is the rate the scene aims for now. */
  setFrameRate(cap: SceneFpsCap | null, shown: SceneFpsCap): void;
  setQualityLock(locked: boolean): void;
  setSceneAvailable(available: boolean): void;
}

const FRAME_RATES = [null, 60, 45, 30] as const;
const ZOOM_STEP = 1.25;

/** Buttons of which exactly one is pressed. */
function choice<T>(options: readonly T[], initial: T, onPick: (value: T) => void) {
  const label = el('span', { class: 'menu-label' });
  const buttons = options.map((value) =>
    button('choice', () => {
      select(value);
      onPick(value);
    }),
  );
  function select(value: T): void {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i] === value)));
  }
  select(initial);
  const group = el('div', { class: 'choices', role: 'group' }, ...buttons);
  return { element: el('div', { class: 'menu-row' }, label, group), label, group, buttons, select };
}

export function createViewMenu(stops: number, actions: MenuActions): ViewMenu {
  const heading = (): HTMLElement => el('h3', {});
  const jumpHeading = heading();
  const stopButtons = Array.from({ length: stops }, (_, i) => button('menu-stop', () => actions.onJump(i)));
  const stopList = el('ol', { class: 'menu-stops' }, ...stopButtons.map((b) => el('li', {}, b)));

  const playHeading = heading();
  const speed = choice(SPEEDS, 1, actions.onSpeed);
  speed.buttons.forEach((b, i) => setText(b, `${SPEEDS[i]}×`));
  const pause = button('menu-item toggle', () => {
    const on = pause.getAttribute('aria-pressed') !== 'true';
    pause.setAttribute('aria-pressed', String(on));
    actions.onPauseAtStops(on);
  });
  pause.setAttribute('aria-pressed', 'false');
  const trueScale = button('menu-item toggle', actions.onTrueScale);

  const imageHeading = heading();
  const interpretations = button('menu-item', actions.onInterpretations);
  const hide = button('menu-item', actions.onHide);
  const fullscreen = button('menu-item', actions.onFullscreen);
  const zoomIn = button('menu-item', () => actions.onZoom(1 / ZOOM_STEP));
  const zoomOut = button('menu-item', () => actions.onZoom(ZOOM_STEP));
  const recenter = button('menu-item', actions.onRecenter);
  const zoomRow = el('div', { class: 'menu-inline' }, zoomIn, zoomOut, recenter);
  const rate = choice<SceneFpsCap | null>(FRAME_RATES, null, actions.onFrameRate);
  const quality = choice([false, true] as const, false, actions.onQualityLock);

  const keyboardHeading = heading();
  const pointerHint = el('p', {});
  const keyboardHint = el('p', {});

  let texts: Messages | null = null;
  let fullscreenState: 'unavailable' | 'on' | 'off' | 'failed' = 'off';
  let automatic: SceneFpsCap | null = null;

  function syncFullscreen(): void {
    fullscreen.hidden = fullscreenState === 'unavailable';
    if (!texts || fullscreenState === 'unavailable') return;
    const { fullscreen: enter, exitFullscreen, fullscreenFailed } = texts.control;
    setText(fullscreen, { on: exitFullscreen, off: enter, failed: fullscreenFailed }[fullscreenState]);
  }
  function syncRate(): void {
    if (!texts) return;
    setText(rate.label, texts.view.frameRate);
    rate.group.setAttribute('aria-label', texts.view.frameRate);
    setText(rate.buttons[0]!, automatic === null ? texts.view.automatic : `${texts.view.automatic} (${automatic})`);
    FRAME_RATES.forEach((cap, i) => cap !== null && setText(rate.buttons[i]!, String(cap)));
  }

  return {
    body: el(
      'div',
      { class: 'menu' },
      el('section', {}, jumpHeading, stopList),
      el('section', {}, playHeading, speed.element, pause, trueScale),
      el('section', {}, imageHeading, interpretations, hide, fullscreen, zoomRow, quality.element, rate.element),
      el('section', {}, keyboardHeading, pointerHint, keyboardHint),
    ),
    setTexts(m, stopNames) {
      texts = m;
      setText(jumpHeading, m.view.jumpTo);
      stopNames.forEach((name, i) => setText(stopButtons[i]!, name));
      setText(playHeading, m.view.playback);
      setText(speed.label, m.control.speed);
      speed.group.setAttribute('aria-label', m.control.speed);
      setText(pause, m.control.autoPause);
      pause.setAttribute('aria-label', m.control.autoPauseLabel);
      setText(trueScale, m.view.trueScale);
      setText(imageHeading, m.view.image);
      setText(interpretations, m.view.interpretations);
      setText(hide, m.control.hideUi);
      setText(zoomIn, m.view.zoomIn);
      setText(zoomOut, m.view.zoomOut);
      setText(recenter, m.view.recenter);
      setText(keyboardHeading, m.view.keyboard);
      setText(pointerHint, m.view.pointerHint);
      setText(keyboardHint, m.control.keyboardHint);
      setText(quality.label, m.view.quality);
      quality.group.setAttribute('aria-label', m.view.quality);
      setText(quality.buttons[0]!, m.view.automatic);
      setText(quality.buttons[1]!, m.view.qualityMax);
      syncFullscreen();
      syncRate();
    },
    setStop(stop) {
      stopButtons.forEach((b, i) => (i === stop ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    },
    setTrueScale(on) {
      trueScale.setAttribute('aria-pressed', String(on));
    },
    setFullscreen(state) {
      fullscreenState = state;
      syncFullscreen();
    },
    setFrameRate(cap, shown) {
      rate.select(cap);
      automatic = cap === null ? shown : null;
      syncRate();
    },
    setQualityLock(locked) {
      quality.select(locked);
    },
    setSceneAvailable(available) {
      zoomRow.hidden = quality.element.hidden = rate.element.hidden = !available;
    },
  };
}
