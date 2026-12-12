import { Euler, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { dragAngles, shouldRecenter, zoomFov } from '../../src/scene/cameraControls';

describe('camera navigation', () => {
  it.each(['solarSystem', 'earth'])('recentres on entry and reselection of %s, never on a playback tick', id => {
    expect(shouldRecenter('milkyWay', id, false)).toBe(true);
    expect(shouldRecenter(id, id, true)).toBe(true);
    expect(shouldRecenter(id, id, false)).toBe(false);
    expect(shouldRecenter(id, 'today', false)).toBe(true);
    expect(shouldRecenter('solarSystem', 'earth', false)).toBe(true);
    expect(shouldRecenter('milkyWay', 'milkyWay', true)).toBe(false);
  });

  it.each([14, 55, 85])('moves the sky with the pointer at %i degrees', fov => {
    const camera = new PerspectiveCamera(fov, 1.5, 0.05, 400);
    const { pitch, yaw } = dragAngles(0, 0, 120, 60, fov, 800, false);
    camera.quaternion.setFromEuler(new Euler(pitch, yaw, 0, 'YXZ'));
    camera.updateMatrixWorld();
    const point = new Vector3(0, 0, -50).project(camera);
    expect(Math.abs(point.x * 600 - 120)).toBeLessThan(5);
    expect(Math.abs(-point.y * 400 - 60)).toBeLessThan(2);
  });

  it('keeps the orbit and zoom within the local range', () => {
    expect(dragAngles(0, 0, 5000, -5000, 55, 800, true)).toEqual({ yaw: 1.1, pitch: -0.65 });
    expect(zoomFov(0, true)).toBe(40);
    expect(zoomFov(120, true)).toBe(72);
  });
});
