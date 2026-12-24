import { describe, expect, it } from 'vitest';
import { createJourney } from '../../src/timeline';
import { JOURNEY_SECONDS, createPlayback } from '../../src/ui/playback';

const stops = [0, 0.2, 0.5, 0.8, 1];
const journey = createJourney(stops);
const FRAME = 1 / 60;

function play(pauseAtStops: boolean, speed: 1 | 2 | 4 = 1) {
  const playback = createPlayback(journey, stops, 0.5);
  playback.pauseAtStops = pauseAtStops;
  playback.speed = speed;
  const pauses: number[] = [];
  let u = 0;
  let seconds = 0;
  while (u < 1 && seconds < 200) {
    const next = playback.advance(u, FRAME);
    expect(next.u).toBeGreaterThan(u);
    u = next.u;
    seconds += FRAME;
    if (next.stopped) pauses.push(u);
  }
  return { pauses, seconds };
}

describe('playback', () => {
  it('runs from the beginning to today in the declared time', () => {
    const { pauses, seconds } = play(false);
    expect(pauses).toEqual([1]);
    expect(seconds).toBeCloseTo(JOURNEY_SECONDS, 0);
  });

  it('stops exactly at every milestone, once, when asked to', () => {
    expect(play(true).pauses).toEqual([0.2, 0.5, 0.8, 1]);
  });

  it('goes four times faster at 4×, without skipping a pause', () => {
    const { pauses, seconds } = play(true, 4);
    expect(pauses).toEqual([0.2, 0.5, 0.8, 1]);
    expect(seconds).toBeCloseTo(JOURNEY_SECONDS / 4, 0);
  });
});
