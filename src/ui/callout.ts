// Name of the object marked in the scene (the Milky Way's galaxy, the Sun, the
// Earth), attached to its position on screen. Selecting it brings it closer.

import type { Messages } from '../i18n';
import { button, el, setText } from './dom';
import type { StoryKey } from './view';

export type MarkedObject = 'milkyWay' | 'solarSystem' | 'earth' | 'today';

export const markedObjectOf = (key: StoryKey): MarkedObject | null =>
  key === 'milkyWay' || key === 'solarSystem' || key === 'earth' || key === 'today' ? key : null;

export interface Callout {
  readonly element: HTMLElement;
  setTexts(m: Messages): void;
  setObject(object: MarkedObject | null): void;
  setFocused(focused: boolean): void;
  /** Position of the object in the window, or null when it is not in view. */
  place(position: { readonly x: number; readonly y: number } | null): void;
  /** Free band of the screen: labels do not go over the interface. */
  setBounds(top: number, bottom: number): void;
}

const MARGIN_PX = 12;

export function createCallout(onSelect: () => void): Callout {
  const name = el('span', { class: 'callout-name' });
  const sub = el('span', { class: 'callout-sub' });
  const element = button('callout', onSelect);
  element.append(name, sub);
  element.hidden = true;

  let texts: Messages | null = null;
  let object: MarkedObject | null = null;
  let focused = false;
  let position: { readonly x: number; readonly y: number } | null = null;
  let bounds = { top: 0, bottom: 0 };

  function write(): void {
    if (!texts || !object) return;
    setText(name, texts.callout[object]);
    setText(sub, texts.callout[`${object}Sub`]);
    element.title = focused ? texts.callout.unfocusHint : texts.callout.focusHint;
    element.setAttribute('aria-pressed', String(focused));
  }
  function layout(): void {
    const show = object !== null && position !== null;
    element.hidden = !show;
    if (!show || !position) return;
    const half = element.offsetWidth / 2 + MARGIN_PX;
    const fits =
      position.x > half &&
      position.x < window.innerWidth - half &&
      position.y - element.offsetHeight > bounds.top &&
      position.y < window.innerHeight - bounds.bottom;
    element.classList.toggle('crowded', !fits);
    element.style.transform = `translate(${Math.round(position.x)}px, ${Math.round(position.y)}px) translate(-50%, -100%)`;
  }

  return {
    element,
    setTexts(m) {
      texts = m;
      write();
    },
    setObject(next) {
      if (next === object) return;
      object = next;
      if (next === null) position = null;
      write();
      layout();
    },
    setFocused(next) {
      focused = next;
      write();
    },
    place(next) {
      position = next;
      layout();
    },
    setBounds(top, bottom) {
      bounds = { top, bottom };
      layout();
    },
  };
}
