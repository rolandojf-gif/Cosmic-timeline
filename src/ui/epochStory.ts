// The texts of the epochs, one section each, stacked in the same place. Only
// the one of the instant on screen is visible, also to a screen reader.

import { fill, type Messages } from '../i18n';
import { button, el, rich, setText } from './dom';
import type { StoryStart } from './storyStarts';
import type { PanelView, StoryKey } from './view';

export interface EpochStory {
  readonly element: HTMLElement;
  setTexts(m: Messages, viewOf: (start: StoryStart) => PanelView): void;
  show(key: StoryKey): void;
  /** Size of the visible text and height of the name in it [px]. */
  readonly size: { readonly height: number; readonly name: number };
}

/** Longer names are set smaller, so that they take two lines at most. */
const LONG_NAME = 20;

export function createEpochStory(
  starts: readonly StoryStart[],
  actions: { readonly onDetails: () => void; readonly onInterpretations: () => void },
): EpochStory {
  const sections = starts.map((start) => {
    const name = el('h2', { class: 'story-name' });
    const lede = el('p', { class: 'story-lede' });
    const description = el('p', { class: 'visually-hidden' });
    const evidence = el('span', { class: 'evidence' });
    const details = button('text-button', actions.onDetails);
    const interpretations = button('text-button story-interpretations', actions.onInterpretations);
    const licence = el('p', { class: 'story-licence' });
    const block = el(
      'div',
      { class: 'story-block' },
      name,
      lede,
      description,
      el('p', { class: 'story-actions' }, evidence, details, interpretations),
      licence,
    );
    const element = el('section', { class: 'story-section', id: `epoch-${start.key}` }, block);
    return { start, name, lede, description, evidence, details, interpretations, licence, block, element };
  });
  let current: (typeof sections)[number] | null = null;

  return {
    element: el('main', { class: 'story' }, ...sections.map((s) => s.element)),
    get size() {
      if (!current) return { height: 0, name: 0 };
      return { height: current.block.offsetHeight, name: current.name.offsetHeight };
    },
    setTexts(m, viewOf) {
      for (const s of sections) {
        const view = viewOf(s.start);
        setText(s.name, view.epochName);
        s.name.classList.toggle('long', view.epochName.length > LONG_NAME);
        s.lede.replaceChildren(...rich(view.lede));
        s.description.replaceChildren(...rich(view.description));
        s.evidence.dataset['evidence'] = view.evidenceLevel;
        setText(s.evidence, view.evidenceLabel);
        setText(s.details, m.view.details);
        s.details.setAttribute('aria-label', fill(m.view.detailsOf, { epoch: view.epochName }));
        setText(s.interpretations, m.view.interpretations);
        s.licence.replaceChildren(el('span', { class: 'story-licence-label' }, `${m.licences.sceneLabel}. `), ...rich(view.sceneLicence));
      }
    },
    show(key) {
      if (current?.start.key === key) return;
      const next = sections.find((s) => s.start.key === key) ?? null;
      current?.element.classList.remove('current');
      next?.element.classList.add('current');
      // The keyboard stays on the same link when the text around it changes.
      const link = (['details', 'interpretations'] as const).find((l) => current?.[l] === document.activeElement);
      if (link) next?.[link].focus({ preventScroll: true });
      current = next;
    },
  };
}
