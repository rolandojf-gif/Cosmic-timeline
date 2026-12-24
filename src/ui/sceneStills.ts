// Still images of the scene, one per stop, for when it cannot be drawn: while
// it loads, without WebGL, or after losing the graphics context. Two are kept
// on screen and cross-fade as time moves between their stops.

import { el } from './dom';

export interface Still {
  readonly id: string;
  /** Journey progress of its stop: images change at the pace of the journey. */
  readonly at: number;
}

export interface Blend {
  readonly from: number;
  readonly to: number;
  /** 0 shows `from`, 1 shows `to`. */
  readonly mix: number;
}

/** Which two images correspond to progress s, and how much of each. */
export function blendAt(stills: readonly Still[], s: number): Blend {
  let from = 0;
  while (from < stills.length - 1 && s >= stills[from + 1]!.at) from++;
  const to = Math.min(from + 1, stills.length - 1);
  if (to === from) return { from, to, mix: 0 };
  const f = (s - stills[from]!.at) / (stills[to]!.at - stills[from]!.at);
  const x = Math.min(1, Math.max(0, (f - 0.35) / 0.6));
  return { from, to, mix: x * x * (3 - 2 * x) };
}

export interface SceneStills {
  readonly element: HTMLElement;
  setActive(active: boolean): void;
  show(s: number): void;
}

export function createSceneStills(stills: readonly Still[]): SceneStills {
  const image = (): HTMLImageElement => el('img', { alt: '', decoding: 'async', draggable: 'false' });
  const under = image();
  const over = image();
  const element = el('div', { class: 'stills', 'aria-hidden': 'true' }, under, over);
  let active = false;
  let progress = 0;

  function load(target: HTMLImageElement, index: number): void {
    const src = `/fallback/${stills[index]!.id}.webp`;
    if (target.getAttribute('src') !== src) target.src = src;
  }
  function draw(): void {
    if (!active) return;
    const { from, to, mix } = blendAt(stills, progress);
    load(under, from);
    if (mix > 0) load(over, to);
    over.style.opacity = String(mix);
  }

  return {
    element,
    setActive(next) {
      active = next;
      element.classList.toggle('active', active);
      draw();
    },
    show(s) {
      progress = s;
      draw();
    },
  };
}
