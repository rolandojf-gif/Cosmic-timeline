// The timeline: a slider over the piecewise-logarithmic scale, with a mark per
// stop, and the ruler with the true logarithmic scale while it is in use.
//
// The position u ∈ [0, 1] is held as a double by the app; the DOM only shows it,
// so the control's resolution never limits which instant can be reached.

import type { Messages } from '../i18n';
import type { TimeScale } from '../timeline';
import { positionAfterKey, snapToStop } from './controlKeys';
import { button, el, setRich, setText } from './dom';
import { formatPowerOfTen } from './format';

export interface ScrubberActions {
  /** Dragged, or moved with the keys: the position changes at once. */
  readonly onScrub: (u: number) => void;
  readonly onTogglePlay: () => void;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  readonly onToday: () => void;
  readonly onTrueScale: () => void;
  /** Epoch and time at a position, for the label under the pointer. */
  readonly describe: (u: number) => string;
}

export interface Scrubber {
  readonly element: HTMLElement;
  setTexts(m: Messages, today: string): void;
  update(u: number, stop: number, valueText: string): void;
  setPlayback(state: 'play' | 'continue' | 'pause'): void;
  setTrueScale(on: boolean): void;
}

/** Ruler labels every this many powers of ten. */
const LABEL_EVERY = 10;
/** Distance between ruler labels on narrow screens, as a fraction of the timeline. */
const NARROW_LABEL_GAP = 0.13;
/** The end of the ruler is where the last label would leave the screen. */
const LAST_LABEL_AT = 0.97;

const percent = (u: number): string => `${(u * 100).toFixed(3)}%`;

export function createScrubber(scale: TimeScale, milestones: readonly number[], actions: ScrubberActions): Scrubber {
  let u = 0;
  let stop = -1;
  let texts: Messages | null = null;
  let playback: 'play' | 'continue' | 'pause' = 'play';
  let trueScale = false;

  const fill = el('div', { class: 'scrub-fill' });
  const thumb = el('div', { class: 'scrub-thumb' });
  const marks = scale.positions.map((p) => {
    const mark = el('span', { class: 'scrub-stop' });
    mark.style.left = percent(p);
    return mark;
  });
  const rail = el('div', { class: 'scrub-rail' }, fill, ...marks, thumb);
  const label = el('div', { class: 'scrub-label', 'aria-hidden': 'true' });
  const hint = el('p', { id: 'scrub-hint', class: 'visually-hidden' });

  // True logarithmic scale: one tick per power of ten of time in seconds.
  const ruler = el('div', { class: 'ruler', 'aria-hidden': 'true' });
  const first = Math.ceil(Math.log10(scale.anchors[0]!));
  const last = Math.floor(Math.log10(scale.anchors.at(-1)!));
  let labelled = -Infinity;
  for (let k = first; k <= last; k++) {
    const at = scale.positionOf(10 ** k);
    const tick = el('span', { class: k % LABEL_EVERY === 0 ? 'ruler-tick major' : 'ruler-tick' });
    tick.style.left = percent(at);
    ruler.append(tick);
    if (k % LABEL_EVERY !== 0 || at > LAST_LABEL_AT) continue;
    const crowded = at - labelled < NARROW_LABEL_GAP;
    if (!crowded) labelled = at;
    const power = el('span', { class: crowded ? 'ruler-label crowded' : 'ruler-label' });
    setRich(power, `${formatPowerOfTen(k)} s`);
    power.style.left = percent(at);
    ruler.append(power);
  }

  const slider = el(
    'div',
    {
      class: 'scrub',
      role: 'slider',
      tabindex: '0',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-describedby': 'scrub-hint',
      'data-own-scroll': '',
    },
    rail,
    ruler,
    label,
  );

  const play = button('bar-button play', actions.onTogglePlay);
  const previous = button('bar-button', actions.onPrevious);
  const next = button('bar-button', actions.onNext);
  const scaleButton = button('bar-button true-scale', actions.onTrueScale);
  const today = button('bar-button today', actions.onToday);
  const bar = el('div', { class: 'bar' }, play, previous, next, scaleButton, today);
  const element = el('div', { class: 'timeline' }, slider, hint, bar);

  function positionAt(clientX: number, free: boolean): number {
    const box = rail.getBoundingClientRect();
    const raw = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    return free ? raw : snapToStop(raw, milestones);
  }
  function showLabel(at: number): void {
    setText(label, actions.describe(at));
    const width = rail.clientWidth;
    const half = label.offsetWidth / 2;
    label.style.left = `${Math.min(width - half, Math.max(half, at * width))}px`;
  }

  slider.addEventListener('keydown', (event) => {
    const to = positionAfterKey(event.key, event.shiftKey, u, scale.positions);
    if (to === null) return;
    event.preventDefault();
    event.stopPropagation();
    actions.onScrub(to);
  });
  slider.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    slider.setPointerCapture(event.pointerId);
    slider.classList.add('dragging');
    slider.focus({ preventScroll: true });
    actions.onScrub(positionAt(event.clientX, event.shiftKey));
    showLabel(u);
  });
  slider.addEventListener('pointermove', (event) => {
    const at = positionAt(event.clientX, event.shiftKey);
    if (slider.hasPointerCapture(event.pointerId)) actions.onScrub(at);
    showLabel(at);
  });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    slider.addEventListener(type, () => slider.classList.remove('dragging'));
  }

  function syncPlay(): void {
    if (!texts) return;
    setText(play, texts.control[playback]);
    play.classList.toggle('playing', playback === 'pause');
  }
  function syncScale(): void {
    element.classList.toggle('true-scale-on', trueScale);
    scaleButton.setAttribute('aria-pressed', String(trueScale));
    if (texts) setText(scaleButton, trueScale ? texts.control.rulerCaption : texts.view.trueScale);
  }

  return {
    element,
    setTexts(m, todayName) {
      texts = m;
      slider.setAttribute('aria-label', m.control.label);
      setText(hint, m.control.keyboardHint);
      setText(previous, m.view.previous);
      previous.setAttribute('aria-label', m.control.prevStop);
      setText(next, m.view.next);
      next.setAttribute('aria-label', m.control.nextStop);
      setText(today, todayName);
      syncPlay();
      syncScale();
    },
    update(position, current, valueText) {
      u = position;
      fill.style.transform = `scaleX(${u})`;
      thumb.style.left = percent(u);
      slider.setAttribute('aria-valuenow', (u * 100).toFixed(1));
      if (slider.getAttribute('aria-valuetext') !== valueText) slider.setAttribute('aria-valuetext', valueText);
      if (current !== stop) {
        marks[stop]?.classList.remove('current');
        marks[current]?.classList.add('current');
        stop = current;
      }
    },
    setPlayback(state) {
      playback = state;
      syncPlay();
    },
    setTrueScale(on) {
      trueScale = on;
      syncScale();
    },
  };
}
