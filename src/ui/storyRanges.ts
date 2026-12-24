// Which stretch of the scroll belongs to each text of the story. Pure.

import type { EpochId, ResolvedEpoch, ScrollMap, TimeScale } from '../timeline';
import { storyKeyAt, type StoryKey } from './view';

export interface StoryRange {
  readonly key: StoryKey;
  /** Cosmic time [s] at which the text begins. */
  readonly time: number;
  /** Scroll progress where it begins and ends. */
  readonly from: number;
  readonly to: number;
}

/** Times [s] at which inflation changes its text; see storyKeyAt. */
const INSIDE_INFLATION = [1e-32, 1e-28 * (1 + 1e-9)];

export function storyRanges(epochs: readonly ResolvedEpoch[], scale: TimeScale, map: ScrollMap): readonly StoryRange[] {
  const starts: { id: EpochId; time: number }[] = [];
  for (const epoch of epochs) {
    starts.push({ id: epoch.id, time: epoch.anchor });
    if (epoch.id === 'inflation') for (const time of INSIDE_INFLATION) starts.push({ id: epoch.id, time });
  }
  const from = starts.map(({ time }) => map.progressOf(scale.positionOf(time)));
  return starts.map(({ id, time }, i) => ({
    key: storyKeyAt(id, time),
    time,
    from: from[i]!,
    to: from[i + 1] ?? 1,
  }));
}
