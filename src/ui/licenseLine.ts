// The licence line: every declared visual interpretation, generated from the
// register in scene/visualMap.ts so that none can be left out.

import { fill, type Messages } from '../i18n';
import { VISUAL_LICENCES, type LicenceId } from '../scene/visualMap';
import { el } from './dom';

export interface LicenseLine {
  readonly element: HTMLElement;
  close(): boolean;
  toggle(): boolean;
  update(m: Messages, vars: Readonly<Record<LicenceId, Readonly<Record<string, string>>>>): void;
}

export function createLicenseLine(onToggle?: (open: boolean) => void): LicenseLine {
  const summary = el('summary', {});
  const body = el('div', { class: 'licences-body', tabindex: '0' });
  const details = el('details', {}, summary, body);
  const element = el('footer', { class: 'licences' }, details);

  details.addEventListener('toggle', () => {
    onToggle?.(details.open);
  });

  return {
    element,
    close() {
      if (!details.open) return false;
      details.open = false;
      body.scrollTop = 0;
      return true;
    },
    toggle() {
      details.open = !details.open;
      if (details.open) {
        body.scrollTop = 0;
        details.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        body.focus({ preventScroll: true });
      }
      return details.open;
    },
    update(m, vars) {
      summary.textContent = m.licences.heading;
      body.replaceChildren(
        el('p', {}, m.licences.intro),
        el(
          'dl',
          {},
          ...VISUAL_LICENCES.flatMap((id) => [
            el('dt', {}, m.licences[id].name),
            el('dd', {}, fill(m.licences[id].detail, vars[id])),
          ]),
        ),
      );
    },
  };
}
