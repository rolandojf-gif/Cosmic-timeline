import { describe, expect, it } from 'vitest';
import { FADE_SECONDS, MAX_TILT, TRAIL_LENGTH, createPointerField } from '../../src/scene/pointerField';

describe('pointer field', () => {
  it('turns the camera by at most 1.2 degrees, smoothly, and returns to rest', () => {
    const p = createPointerField();
    p.move(5, -5, 0);
    p.step(1 / 60);
    expect(Math.abs(p.yaw)).toBeLessThan(MAX_TILT * 0.2);
    for (let i = 0; i < 300; i++) p.step(1 / 60);
    expect(p.yaw).toBeCloseTo(-MAX_TILT, 6);
    expect(p.pitch).toBeCloseTo(-MAX_TILT, 6);
    p.release();
    for (let i = 0; i < 300; i++) p.step(1 / 60);
    expect(Math.abs(p.yaw) + Math.abs(p.pitch)).toBeLessThan(1e-6);
  });

  it('damps the same amount per second at any frame rate', () => {
    const at = (fps: number): number => {
      const p = createPointerField();
      p.move(1, 0, 0);
      for (let i = 0; i < fps / 2; i++) p.step(1 / fps);
      return p.yaw;
    };
    expect(at(30)).toBeCloseTo(at(60), 9);
  });

  it('keeps a short trail that fades out in 1.5 s', () => {
    const p = createPointerField();
    for (let i = 0; i < 20; i++) p.move(-1 + i * 0.1, 0, i * 0.01);
    expect(p.trail(0.2)).toHaveLength(TRAIL_LENGTH);
    expect(p.trail(0.2).at(-1)!.strength).toBeGreaterThan(0.95);
    expect(p.trail(0.2 + FADE_SECONDS).every((m) => m.strength === 0)).toBe(true);
    p.release();
    for (let i = 0; i < 300; i++) p.step(1 / 60);
    expect(p.busy(0.5)).toBe(true);
    expect(p.busy(5)).toBe(false);
  });

  it('does not add marks for tiny movements', () => {
    const p = createPointerField();
    p.move(0, 0, 0);
    p.move(0.01, 0, 0.1);
    expect(p.trail(0.1)).toHaveLength(1);
  });
});
