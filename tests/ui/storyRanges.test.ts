import { expect, it } from 'vitest';
import { MESSAGES } from '../../src/i18n';
import { createCosmology } from '../../src/physics';
import { EPOCHS, createScrollMap, createTimeScale, epochIndexAt, resolveEpochs } from '../../src/timeline';
import { storyRanges } from '../../src/ui/storyRanges';
import { reheatingPosition } from '../../src/ui/urlState';
import { storyKeyAt } from '../../src/ui/view';

const epochs = resolveEpochs(createCosmology(), EPOCHS);
const scale = createTimeScale(epochs.map((e) => e.anchor));
const map = createScrollMap([...scale.positions, reheatingPosition(scale)].sort((a, b) => a - b));
const ranges = storyRanges(epochs, scale, map);

it('has one section per text, in order and without gaps', () => {
  expect(ranges.map((r) => r.key).sort()).toEqual(Object.keys(MESSAGES.es.ticker.items).sort());
  expect(ranges[0]!.from).toBe(0);
  expect(ranges.at(-1)!.to).toBe(1);
  ranges.forEach((r, i) => {
    expect(r.to).toBeGreaterThan(r.from);
    if (i > 0) expect(r.from).toBe(ranges[i - 1]!.to);
  });
});

it('agrees with the text that the rest of the interface shows', () => {
  for (const { key, from, to } of ranges) {
    const t = scale.timeAt(map.positionAt((from + to) / 2));
    expect(storyKeyAt(epochs[epochIndexAt(epochs, t)]!.id, t)).toBe(key);
  }
});
