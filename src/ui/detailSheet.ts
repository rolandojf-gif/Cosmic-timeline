// The page of details of an instant: the epoch explained, its values in
// everyday terms, the technical data, the findings and every source.

import type { Messages } from '../i18n';
import type { Source } from '../timeline';
import { button, el, link, rich, setRich, setText } from './dom';
import type { SheetPage } from './sheet';
import type { PanelView } from './view';

export interface DetailSheet extends SheetPage {
  update(view: PanelView, m: Messages): void;
}

const COPIED_MS = 2000;

const sourceList = (sources: readonly Source[]): (Node | string)[] =>
  sources.flatMap((s, i) => (i === 0 ? [link(s.url, s.citation)] : ['; ', link(s.url, s.citation)]));

interface Row {
  readonly label: string;
  readonly text: string;
  readonly meaning: string | null;
}

/** A <dl> whose rows are rebuilt only when their number changes. */
function valueList() {
  const element = el('dl', { class: 'values' });
  let rows: { readonly dt: HTMLElement; readonly value: HTMLElement; readonly meaning: HTMLElement }[] = [];
  return {
    element,
    update(next: readonly Row[]): void {
      if (rows.length !== next.length) {
        rows = next.map(() => ({ dt: el('dt', {}), value: el('span', { class: 'value' }), meaning: el('span', { class: 'meaning' }) }));
        element.replaceChildren(...rows.map((r) => el('div', { class: 'value-row' }, r.dt, el('dd', {}, r.value, r.meaning))));
      }
      next.forEach((row, i) => {
        const { dt, value, meaning } = rows[i]!;
        setText(dt, row.label);
        setRich(value, row.text);
        meaning.hidden = row.meaning === null;
        setRich(meaning, row.meaning ?? '');
      });
    },
  };
}

export function createDetailSheet(onShare: () => Promise<boolean>): DetailSheet {
  const name = el('h3', { class: 'detail-name' });
  const time = el('p', { class: 'detail-time' });
  const evidence = el('p', { class: 'detail-evidence evidence' });
  const licence = el('p', { class: 'detail-note' });

  const epochHeading = el('h4', {});
  const keyData = el('p', { class: 'detail-key' });
  const description = el('p', {});
  const interval = el('p', { class: 'detail-note' });
  const illustrative = el('p', { class: 'detail-note' });
  const sources = el('p', { class: 'detail-sources' });

  const humanHeading = el('h4', {});
  const human = valueList();
  const frontier = el('p', { class: 'detail-frontier' });
  const frontierNote = el('p', { class: 'detail-note' });
  const tierBadge = el('p', { class: 'detail-frontier' });
  const tier = el('p', { class: 'detail-note' });

  const landmarksHeading = el('h4', {});
  const landmarks = el('ul', { class: 'landmarks' });
  const landmarksBlock = el('section', {}, landmarksHeading, landmarks);

  const technicalHeading = el('h4', {});
  const technical = valueList();
  const technicalBlock = el('section', {}, technicalHeading, technical.element);
  const model = el('p', { class: 'detail-sources' });
  const comparisons = el('p', { class: 'detail-sources' });

  let messages: Messages | null = null;
  let rendered = '';
  let copied: ReturnType<typeof setTimeout> | undefined;
  const share = button('text-button', () => {
    void onShare().then((ok) => {
      if (!ok || !messages) return;
      setText(share, messages.panel.linkCopied);
      clearTimeout(copied);
      copied = setTimeout(() => messages && setText(share, messages.panel.shareLink), COPIED_MS);
    });
  });

  const body = el(
    'div',
    { class: 'details' },
    el('section', {}, name, time, evidence, licence),
    el('section', {}, epochHeading, keyData, description, interval, illustrative, sources),
    el('section', {}, humanHeading, frontier, frontierNote, human.element, tierBadge, tier),
    landmarksBlock,
    technicalBlock,
    el('section', {}, model, comparisons),
  );

  /** What changes only with the epoch or the language. */
  function renderEpoch(view: PanelView, m: Messages): void {
    setText(name, view.epochName);
    evidence.dataset['evidence'] = view.evidenceLevel;
    setText(evidence, view.evidence);
    licence.replaceChildren(`${m.licences.sceneLabel}. `, ...rich(view.sceneLicence));
    setText(epochHeading, view.milestone?.title ?? m.panel.evidence);
    keyData.replaceChildren(`${m.ticker.keyData}: `, ...rich(view.keyData));
    setRich(description, view.description);
    interval.hidden = view.interval === null;
    setRich(interval, view.interval ?? '');
    illustrative.hidden = view.illustrative === null;
    setText(illustrative, view.illustrative ?? '');
    sources.replaceChildren(`${m.panel.sources}: `, ...sourceList(view.sources));
    landmarksBlock.hidden = view.landmarks.length === 0;
    setText(landmarksHeading, m.panel.landmarks);
    landmarks.replaceChildren(
      ...view.landmarks.map((l) => el('li', {}, ...rich(l.text), ' ', el('span', { class: 'detail-sources' }, ...sourceList(l.sources)))),
    );
    setText(humanHeading, m.panel.human);
    setText(technicalHeading, m.panel.technical);
    model.replaceChildren(m.panel.model, ' ', `${m.panel.modelSources}: `, ...sourceList(view.modelSources), '.');
    comparisons.replaceChildren(`${m.panel.comparisonSources}: `, ...sourceList(view.comparisonSources), '.');
  }

  return {
    body,
    actions: [share],
    update(view, m) {
      if (m !== messages) {
        messages = m;
        rendered = '';
        clearTimeout(copied);
        setText(share, m.panel.shareLink);
        share.setAttribute('aria-label', m.panel.shareLinkLabel);
      }
      if (rendered !== view.storyKey) {
        rendered = view.storyKey;
        renderEpoch(view, m);
      }
      setRich(time, view.lookback === null ? view.time : `${view.time} · ${m.panel.lookback}: ${view.lookback}`);

      const guess = view.speculative;
      frontier.hidden = frontierNote.hidden = guess === null;
      setText(frontier, guess?.badge ?? '');
      setText(frontierNote, guess?.badgeSub ?? '');
      human.update(
        guess
          ? [
              { label: guess.stateLabel, text: guess.state, meaning: null },
              { label: guess.tempLabel, text: guess.temperature, meaning: null },
              { label: guess.forcesLabel, text: guess.forces, meaning: null },
              { label: guess.limitLabel, text: guess.limit, meaning: null },
            ]
          : (view.human ?? []).map(({ label, text }) => ({ label, text, meaning: null })),
      );
      setText(tierBadge, view.tierBadge);
      setText(tier, view.tier);
      // In the speculative tier the model gives no values, technical or otherwise.
      technicalBlock.hidden = view.technical === null;
      technical.update((view.technical ?? []).map(({ label, value, meaning }) => ({ label, text: value, meaning })));
    },
  };
}
