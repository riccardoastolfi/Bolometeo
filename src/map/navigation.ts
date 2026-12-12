export type Point = [number, number];
export type Pose = { angle: number; pitch: number; dist: number };
export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

// Inverse perspective at the camera target elevation, in local east/south metres.
// Limit the projection near the horizon to avoid large jumps when touching sky.
export function offset(
  [px, py]: Point,
  { angle, pitch, dist }: Pose,
  w: number,
  h: number,
): Point {
  const scale = (2 * Math.tan(Math.PI / 8)) / h;
  const u = (px - w / 2) * scale,
    v = (py - h / 2) * scale;
  const s = Math.sin(pitch),
    c = Math.cos(pitch);
  const y = Math.max(v, (-0.45 * s) / c);
  const depth = dist / (s + y * c);
  const across = u * depth * s,
    along = y * depth + (Math.min(0, v - y) * dist) / s;
  return [
    -across * Math.cos(angle) + along * Math.sin(angle),
    -across * Math.sin(angle) - along * Math.cos(angle),
  ];
}
export function pair([a, b]: Point[]) {
  const x = b[0] - a[0],
    y = b[1] - a[1];
  return {
    center: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Point,
    span: Math.max(12, Math.hypot(x, y)),
    angle: Math.atan2(y, x),
  };
}
export const twist = (r: number) => Math.atan2(Math.sin(r), Math.cos(r));
export function isTilt(start: Point[], next: Point[]) {
  const a = pair(start),
    b = pair(next);
  const dy = next.map((p, i) => p[1] - start[i][1]);
  return (
    dy[0] * dy[1] > 0 &&
    Math.min(...dy.map(Math.abs)) > 8 &&
    Math.abs(b.center[1] - a.center[1]) >
      1.5 * Math.abs(b.center[0] - a.center[0]) &&
    Math.abs(b.span - a.span) < 9 &&
    Math.abs(twist(b.angle - a.angle)) < 0.09
  );
}
