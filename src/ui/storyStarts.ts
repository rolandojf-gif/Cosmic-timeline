// The texts of the story and the instant at which each one begins. Pure.

import type { ResolvedEpoch } from '../timeline';
import { storyKeyAt, type StoryKey } from './view';

export interface StoryStart {
  readonly key: StoryKey;
  /** Cosmic time [s] at which the text begins. */
  readonly time: number;
}

/** Times [s] at which inflation changes its text; see storyKeyAt. */
const INSIDE_INFLATION = [1e-32, 1e-28 * (1 + 1e-9)];

export function storyStarts(epochs: readonly ResolvedEpoch[]): readonly StoryStart[] {
  return epochs.flatMap(({ id, anchor }) =>
    [anchor, ...(id === 'inflation' ? INSIDE_INFLATION : [])].map((time) => ({ key: storyKeyAt(id, time), time })),
  );
}
