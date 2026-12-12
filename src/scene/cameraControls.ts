// A drag is measured on the perspective image plane, in CSS pixels.
export function radiansPerPixel(fov: number, height: number) {
  return 2 * Math.tan(fov * Math.PI / 360) / Math.max(1, height);
}

export function dragAngles(yaw: number, pitch: number, dx: number, dy: number,
  fov: number, height: number, local: boolean) {
  const scale = radiansPerPixel(fov, height);
  const x = yaw + dx * scale;
  const y = pitch + dy * scale;
  const limit = 80 * Math.PI / 180;
  return {
    yaw: local ? Math.max(-1.1, Math.min(1.1, x)) : x,
    // Stop short of viewing the dust ring edge-on.
    pitch: local ? Math.max(-0.65, Math.min(0.24, y)) : Math.max(-limit, Math.min(limit, y)),
  };
}

export function zoomFov(fov: number, local: boolean) {
  return local ? Math.max(40, Math.min(72, fov)) : Math.max(14, Math.min(85, fov));
}

export function shouldRecenter(previous: string | null, next: string | null, selected: boolean) {
  const local = (id: string | null) => id === 'solarSystem' || id === 'earth';
  return (previous !== next && (local(previous) || local(next))) || (selected && local(next));
}
