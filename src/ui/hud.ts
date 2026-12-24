// The three figures that stay on screen. Nothing is animated here: time moves
// and the model gives every value in between.

import type { Messages } from '../i18n';
import { el, setRich, setText } from './dom';
import type { Quantity } from './format';
import type { HudView } from './view';

export interface Hud {
  readonly element: HTMLElement;
  setTexts(m: Messages): void;
  update(view: HudView): void;
}

const ROWS = ['time', 'temperature', 'distances'] as const;

export function createHud(): Hud {
  const rows = ROWS.map((key) => {
    const label = el('dt', {});
    const value = el('span', { class: 'hud-value' });
    const unit = el('span', { class: 'hud-unit' });
    return { key, label, value, unit, element: el('div', { class: 'hud-row', 'data-row': key }, label, el('dd', {}, value, ' ', unit)) };
  });
  let noValue = '';

  function write(row: (typeof rows)[number], quantity: Quantity | null): void {
    row.element.classList.toggle('empty', quantity === null);
    setRich(row.value, quantity?.value ?? '—');
    setRich(row.unit, quantity?.unit ?? noValue);
  }

  return {
    element: el('dl', { class: 'hud' }, ...rows.map((r) => r.element)),
    setTexts(m) {
      noValue = m.hud.noValue;
      const labels = { time: m.panel.time, temperature: m.hud.temperature, distances: m.hud.distances };
      for (const row of rows) setText(row.label, labels[row.key]);
    },
    update(view) {
      for (const row of rows) write(row, view[row.key]);
    },
  };
}
