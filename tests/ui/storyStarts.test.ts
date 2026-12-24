import { expect, it } from 'vitest';
import { MESSAGES } from '../../src/i18n';
import { createCosmology } from '../../src/physics';
import { EPOCHS, epochIndexAt, resolveEpochs } from '../../src/timeline';
import { storyStarts } from '../../src/ui/storyStarts';
import { storyKeyAt } from '../../src/ui/view';

const cosmology = createCosmology();
const epochs = resolveEpochs(cosmology, EPOCHS);
const starts = storyStarts(epochs);

it('has one section per text, in order', () => {
  expect(starts.map((s) => s.key).sort()).toEqual(Object.keys(MESSAGES.es.ticker.items).sort());
  starts.forEach((s, i) => i > 0 && expect(s.time).toBeGreaterThan(starts[i - 1]!.time));
});

it('agrees with the text that the rest of the interface shows', () => {
  starts.forEach(({ key, time }, i) => {
    const next = starts[i + 1]?.time ?? cosmology.age;
    const middle = Math.sqrt(time * next);
    expect(storyKeyAt(epochs[epochIndexAt(epochs, middle)]!.id, middle)).toBe(key);
  });
});
