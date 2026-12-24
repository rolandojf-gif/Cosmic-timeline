// The page of interpretations: every declared visual licence, generated from
// the register in scene/visualMap.ts so that none can be left out.

import { fill, type Messages } from '../i18n';
import { VISUAL_LICENCES } from '../scene/visualMap';
import { el, rich, setText } from './dom';
import type { LicenceVars } from './licenceVars';
import type { SheetPage } from './sheet';

export interface LicencePage extends SheetPage {
  setTexts(m: Messages, vars: LicenceVars): void;
  /** What the image interprets at the current instant. */
  setCurrent(epochName: string, sceneLicence: string): void;
}

export function createLicencePage(): LicencePage {
  const nowName = el('h3', {});
  const now = el('p', {});
  const intro = el('p', {});
  const list = el('dl', { class: 'licence-list' });
  return {
    body: el('div', { class: 'interpretations' }, el('section', {}, nowName, now), el('section', {}, intro, list)),
    setTexts(m, vars) {
      setText(intro, m.licences.intro);
      list.replaceChildren(
        ...VISUAL_LICENCES.flatMap((id) => [
          el('dt', {}, m.licences[id].name),
          el('dd', {}, ...rich(fill(m.licences[id].detail, vars[id]))),
        ]),
      );
    },
    setCurrent(epochName, sceneLicence) {
      setText(nowName, epochName);
      now.replaceChildren(...rich(sceneLicence));
    },
  };
}
