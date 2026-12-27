// Small vector helpers. Vectors are [x, y, z]; axes are three vectors: side, up, front.
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const dist = (a, b) => len(sub(a, b));
export const norm = a => mul(a, 1 / len(a));
export const mix = (a, b, t) => a + (b - a) * t;
export const mixV = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
export const radians = degrees => degrees * Math.PI / 180;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** a + b * s + c * t ..., for building points from axes. */
export const plus = (point, ...terms) => {
  const out = [point[0], point[1], point[2]];
  for (let i = 0; i < terms.length; i += 2) {
    const v = terms[i], s = terms[i + 1];
    out[0] += v[0] * s; out[1] += v[1] * s; out[2] += v[2] * s;
  }
  return out;
};

/** Rotates v around a unit axis, by an angle in radians. */
export const rotate = (v, axis, angle) => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return plus(mul(v, c), cross(axis, v), s, axis, dot(axis, v) * (1 - c));
};

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

/** Applies rotations in degrees to the room axes, the last one first. Each is ["x" | "y" | "z", degrees]. */
export const axes = (...turns) => [X, Y, Z].map(v =>
  turns.reduceRight((out, [axis, degrees]) => rotate(out, axis === "x" ? X : axis === "y" ? Y : Z, radians(degrees)), v));

export const perpendicular = (v, to, fallback) => {
  const flat = plus(v, to, -dot(v, to));
  if (len(flat) > 0.02) return norm(flat);
  return norm(add(plus(fallback, to, -dot(fallback, to)), [1e-4, 0, 1e-4]));
};

/** The rotation that takes unit vector a to unit vector b, partly applied to v. */
export const swing = (a, b, v, t = 1) => {
  const axis = cross(a, b), size = len(axis);
  if (size < 1e-7) return [v[0], v[1], v[2]];
  return rotate(v, mul(axis, 1 / size), Math.atan2(size, dot(a, b)) * t);
};

/** Interpolates direction and length separately. */
export const arc = (a, b, t) => {
  const la = len(a), lb = len(b), from = mul(a, 1 / la);
  return mul(swing(from, mul(b, 1 / lb), from, t), mix(la, lb, t));
};
