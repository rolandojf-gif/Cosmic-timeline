import { describe, expect, it } from 'vitest';
import {
  cameraDamping,
  chosenFpsCap,
  frameDeadline,
  parseFpsCap,
  sceneNeedsFrames,
  shouldRenderFrame,
} from '../../src/scene/framePacing';

describe('cinematic scene frame pacing', () => {
  it('leaves the rate to the quality level unless a supported cap is chosen', () => {
    expect(chosenFpsCap('', null)).toBeNull();
    expect(chosenFpsCap('?fps', null)).toBeNull();
    for (const bad of ['24', '0', '1000', '']) expect(chosenFpsCap(`?fpscap=${bad}`, null)).toBeNull();
    for (const cap of [30, 45, 60]) expect(chosenFpsCap(`?fpscap=${cap}`, null)).toBe(cap);
    expect(parseFpsCap('60')).toBe(60);
    expect(parseFpsCap('120')).toBeNull();
    expect(parseFpsCap('')).toBeNull();
  });

  it('prefers ?fpscap over the stored preference', () => {
    expect(chosenFpsCap('', '60')).toBe(60);
    expect(chosenFpsCap('?fpscap=30', '60')).toBe(30);
    expect(chosenFpsCap('?fpscap=24', '60')).toBe(60);
    expect(chosenFpsCap('', 'invalid')).toBeNull();
  });

  it('limits GPU submissions to the configured interval, without using setTimeout', () => {
    expect(shouldRenderFrame(10, 0, 30)).toBe(true);
    expect(shouldRenderFrame(20, 10, 30)).toBe(false);
    expect(shouldRenderFrame(42.3, 10, 30)).toBe(false);
    expect(shouldRenderFrame(42.4, 10, 30)).toBe(true);
    expect(shouldRenderFrame(26, 10, 60)).toBe(true);
  });

  it('preserves camera response independent of render FPS', () => {
    expect(cameraDamping(1000 / 60, false)).toBeCloseTo(0.12, 6);
    const perFrame30 = cameraDamping(1000 / 30, false);
    expect(1 - (1 - perFrame30) ** 2).toBeCloseTo(1 - 0.88 ** 4, 6);
    expect(cameraDamping(1000 / 30, true)).toBe(1);
  });

  it('sleeps when paused and stable, but updates during transitions and gestures', () => {
    expect(sceneNeedsFrames(false, false, false)).toBe(false);
    expect(sceneNeedsFrames(true, false, false)).toBe(true);
    expect(sceneNeedsFrames(false, true, false)).toBe(true);
    expect(sceneNeedsFrames(false, false, true)).toBe(true);
    expect(sceneNeedsFrames(false, false, false, true)).toBe(true);
  });
});

describe('frame deadlines', () => {
  it('delivers the intermediate cap on a 60 Hz display without catch-up bursts', () => {
    let deadline = 0;
    let frames = 0;
    for (let i = 1; i <= 600; i++) {
      const now = i * 1000 / 60;
      if (!shouldRenderFrame(now, deadline, 45)) continue;
      deadline = frameDeadline(now, deadline, 45);
      frames++;
    }
    expect(frames).toBe(450);
    expect(frameDeadline(20000, deadline, 45)).toBe(20000);
  });
});

it.each([60, 75, 90, 120, 144])('keeps the automatic baseline at 30 on a %i Hz display', hz => {
  let deadline = 0;
  let frames = 0;
  for (let i = 1; i <= 10 * hz; i++) {
    const now = 1000 * i / hz;
    if (!shouldRenderFrame(now, deadline, 30)) continue;
    deadline = frameDeadline(now, deadline, 30);
    frames++;
  }
  expect(frames).toBe(300);
  expect(frameDeadline(150, 100, 30)).toBe(150);
  expect(shouldRenderFrame(167, frameDeadline(150, 100, 30), 30)).toBe(false);
});
