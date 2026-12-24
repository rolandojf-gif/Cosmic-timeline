import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { EPOCHS } from '../../src/timeline';
import { blendAt } from '../../src/ui/sceneStills';

const stills = [
  { id: 'a', at: 0 },
  { id: 'b', at: 0.4 },
  { id: 'c', at: 1 },
];

it('shows exactly the image of a stop when time is at that stop', () => {
  expect(blendAt(stills, 0)).toEqual({ from: 0, to: 1, mix: 0 });
  expect(blendAt(stills, 0.4)).toEqual({ from: 1, to: 2, mix: 0 });
  expect(blendAt(stills, 1)).toEqual({ from: 2, to: 2, mix: 0 });
});

it('fades from one stop to the next, and arrives before it', () => {
  let last = 0;
  for (let s = 0; s < 0.4; s += 0.01) {
    const { mix } = blendAt(stills, s);
    expect(mix).toBeGreaterThanOrEqual(last);
    last = mix;
  }
  expect(last).toBe(1);
});

it('has an image for every stop and for reheating', () => {
  for (const id of [...EPOCHS.map((e) => e.id), 'reheating']) {
    expect(existsSync(new URL(`../../public/fallback/${id}.webp`, import.meta.url)), id).toBe(true);
  }
});
