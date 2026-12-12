import { Data3DTexture, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createLocalView } from '../../src/scene/localView';

const box = 200;
const anchor = new Vector3(0.01, 0.5, 0.98);
const solar = { solarDisc: 1, protoEarth: 0, orbitPhase: 0 };
const earth = { solarDisc: 0, protoEarth: 1, orbitPhase: 1 };

function setup() {
  const view = createLocalView(new Data3DTexture(), new Quaternion(), box);
  const observer = new Vector3();
  function frame(state: typeof solar, pan = new Vector3()) {
    observer.set(0.99, 0.5, 0.02);
    view.update(state, 0, anchor, observer, pan, 1.5);
    view.group.updateMatrixWorld();
  }
  return { view, observer, frame };
}

describe('local camera', () => {
  it('keeps the original observer and nearest periodic galaxy outside the local stops', () => {
    const { frame, observer, view } = setup();
    frame(earth);
    frame({ ...earth, protoEarth: 0 }, new Vector3(0.01, 0, 0));
    expect(view.group.visible).toBe(false);
    expect(observer.toArray()).toEqual([1, 0.5, 0.02]);
    expect(view.target.distanceTo(new Vector3(2, 0, -8))).toBeLessThan(1e-10);
    view.dispose();
  });

  it('approaches the same planet along its orbit in the inclined disc', () => {
    const { frame, view } = setup();
    const normal = new Vector3(0, 0, 1).applyQuaternion(view.dust.quaternion);
    frame(solar);
    const start = view.earth.position.clone();
    const distance = view.target.length();
    expect(view.dust.visible).toBe(true);
    frame({ solarDisc: 0.5, protoEarth: 0.5, orbitPhase: 0.5 });
    expect(view.target.length()).toBeLessThan(distance);
    expect(view.earth.position.dot(normal)).toBeCloseTo(0);
    expect(view.earth.position.length()).toBeCloseTo(start.length());
    expect(view.earth.position.distanceTo(start)).toBeGreaterThan(0);
    frame(earth);
    expect(view.dust.visible).toBe(true);
    expect(view.dust.material.uniforms.uOpacity!.value).toBeGreaterThan(0);
    expect(view.earth.position.dot(normal)).toBeCloseTo(0);
    expect(view.earth.position.length()).toBeCloseTo(start.length());
    view.dispose();
  });

  it.each([['sun', solar], ['earth', earth]] as const)(
    'projects the %s with the galaxy camera during pan, rotation and zoom',
    (body, state) => {
      const { frame, view } = setup();
      frame(state);
      const camera = new PerspectiveCamera(55, 1.5, 0.05, 400);
      const mesh = view[body];
      const centre = () => mesh.getWorldPosition(new Vector3());
      const radius = () => mesh.localToWorld(new Vector3(1, 0, 0)).project(camera)
        .distanceTo(centre().project(camera));
      expect(centre().distanceTo(view.target)).toBeLessThan(1e-10);
      expect(centre().project(camera).x).toBeCloseTo(0);
      const initialRadius = radius();
      camera.fov = 34;
      camera.updateProjectionMatrix();
      expect(radius()).toBeGreaterThan(initialRadius * 1.5);
      camera.rotation.y = 0.2;
      camera.updateMatrixWorld();
      expect(centre().project(camera).x).toBeGreaterThan(0.1);
      const before = centre();
      const host = view.group.position.clone();
      frame(state, new Vector3(0.02, 0, 0));
      expect(centre().x).toBeLessThan(before.x);
      expect(centre().x - before.x).toBeCloseTo(view.group.position.x - host.x);
      expect(centre().distanceTo(view.target)).toBeLessThan(1e-10);
      view.dispose();
    },
  );
});

describe('local orbit in camera space', () => {
  it.each([solar, earth])('tracks the pointer, bounds combined gestures and restores the pivot', state => {
    const { view } = setup();
    const camera = new PerspectiveCamera(55, 1.5, 0.05, 400);
    const project = (yaw: number, pitch: number, pan = new Vector3()) => {
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      camera.updateMatrixWorld();
      view.update(state, 0, anchor, new Vector3(0.99, 0.5, 0.02), pan, camera.aspect,
        camera.quaternion, camera.fov, yaw, pitch);
      return view.target.clone().project(camera);
    };
    const start = project(0, 0);
    const moved = project(0.14, 0.07);
    expect(moved.x * 600).toBeCloseTo(86, 0);
    expect(-moved.y * 400).toBeCloseTo(43, 0);
    for (const aspect of [0.46, 1.5, 2]) {
      camera.aspect = aspect;
      camera.fov = 40;
      camera.updateProjectionMatrix();
      for (const sign of [-1, 1]) {
        const point = project(sign * 1.1, sign * 0.24, new Vector3(4, -2, 0));
        expect(Math.abs(point.x)).toBeLessThan(0.25);
        expect(Math.abs(point.y)).toBeLessThan(0.16);
        expect(point.z).toBeLessThan(1);
      }
    }
    camera.aspect = 1.5;
    camera.fov = 55;
    camera.updateProjectionMatrix();
    expect(project(0, 0).distanceTo(start)).toBeLessThan(1e-10);
    view.dispose();
  });
});
