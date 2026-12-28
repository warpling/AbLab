import {
  add, sub, mul, dot, len, dist, norm, mix, mixV, clamp, radians, smoothstep, plus, axes, perpendicular, swing, arc,
} from "./math.js";

// Room axes: y is up. With yaw 0 the figure faces +z; with yaw 90 it faces +x and its right side is at +z.
// Angles are in degrees, lengths in metres.

const ZERO = [0, 0, 0];

/** Where a wrist or ankle should be: a point in the room. */
export const at = (x, y, z, { pole = ZERO, end = ZERO } = {}) => ({ space: "world", point: [x, y, z], pole, end });
/** A direction from the shoulder or hip; length 1 is a straight limb. */
export const toward = (direction, length = 1, { pole = ZERO, end = ZERO } = {}) =>
  ({ space: "limb", point: mul(norm(direction), length), pole, end });
/** Metres from the shoulder: outward, up the spine, forward. */
export const fromChest = (x, y, z, { pole = ZERO } = {}) => ({ space: "chest", point: [x, y, z], pole, end: ZERO });

const mixReach = (a, b, t) => ({
  space: b.space,
  // Directions sweep in an arc so straight limbs stay straight.
  point: a.space === "limb" ? arc(a.point, b.point, t) : mixV(a.point, b.point, t),
  pole: mixV(a.pole, b.pole, t),
  end: mixV(a.end, b.end, t),
});

export const makePose = (values = {}) => ({
  position: [0, 0.93, 0],
  yaw: 0, pitch: 0, roll: 0,
  turn: 0,                       // the pelvis about the spine
  curl: 0, bend: 0, twist: 0,    // the chest relative to the pelvis
  nod: 0,
  leftHand: toward([0.12, -1, 0.02], 0.97),
  rightHand: toward([-0.12, -1, 0.02], 0.97),
  leftFoot: toward([0, -1, 0]),
  rightFoot: toward([0, -1, 0]),
  point: 30,                     // pointed toes, 0 = foot square to the shin
  ball: [0, 0, 1],               // from the shoulders to a held ball; length 1 is straight arms
  ...values,
});

const mixPose = (a, b, t) => {
  const pose = { position: mixV(a.position, b.position, t), ball: arc(a.ball, b.ball, t) };
  for (const key of ["yaw", "pitch", "roll", "turn", "curl", "bend", "twist", "nod", "point"]) pose[key] = mix(a[key], b[key], t);
  for (const key of ["leftHand", "rightHand", "leftFoot", "rightFoot"]) pose[key] = mixReach(a[key], b[key], t);
  return pose;
};

/** Loops through [time, pose] pairs, easing from each to the next over its relative time. */
export const keys = list => {
  const total = list.reduce((sum, [time]) => sum + time, 0);
  return phase => {
    let t = (phase - Math.floor(phase)) * total;
    for (let i = 0; i < list.length; i++) {
      const [time, pose] = list[i];
      if (t <= time) return mixPose(pose, list[(i + 1) % list.length][1], smoothstep(0, 1, t / time));
      t -= time;
    }
    return list[0][1];
  };
};

const UPPER_ARM = 0.28, FOREARM = 0.255, THIGH = 0.42, SHIN = 0.41;
export const BALL_RADIUS = 0.12;

/** A tapered capsule: two ends with a radius each. */
const capsule = (a, ra, b, rb) => ({ a: [a[0], a[1], a[2], ra], b: [b[0], b[1], b[2], rb] });
const lowest = c => Math.min(c.a[1] - c.a[3], c.b[1] - c.b[3]);

const torso = (pelvis, waist, chest, neck, hips, middle, ribs, head) => {
  const bar = (center, half, r) => capsule(add(center, half), r, sub(center, half), r);
  const skull = plus(neck, ribs[1], 0.06, head[1], 0.15, head[2], 0.008);
  return [
    bar(pelvis, mul(hips[0], 0.075), 0.098),
    bar(plus(pelvis, hips[2], -0.045, hips[1], -0.03), mul(hips[0], 0.066), 0.088),
    bar(waist, mul(middle[0], 0.046), 0.07),
    bar(plus(chest, ribs[1], -0.02), mul(ribs[0], 0.056), 0.09),
    bar(plus(chest, ribs[1], 0.05, ribs[2], 0.042), mul(ribs[0], 0.064), 0.074),
    bar(plus(neck, ribs[1], -0.055), mul(ribs[0], 0.105), 0.05),
    capsule(plus(neck, ribs[1], -0.03), 0.05, plus(neck, ribs[1], 0.05, head[1], 0.02), 0.042),
    capsule(plus(skull, head[1], 0.035, head[2], -0.006), 0.081, plus(skull, head[1], -0.045, head[2], 0.012), 0.062),
  ];
};

/** Two-bone inverse kinematics. */
const solve = (root, target, upper, lower, pole, rest, front) => {
  const offset = sub(target, root), distance = len(offset);
  const length = clamp(distance, 0.16, (upper + lower) * 0.9985);
  const direction = mul(offset, 1 / Math.max(distance, 1e-4));
  // Swinging a limb from hanging to its new direction carries the front of the joint with it.
  const natural = dot(rest, direction) < -0.999 ? mul(front, -1) : swing(rest, direction, front);
  const bend = perpendicular(len(pole) === 0 ? natural : pole, direction, natural);
  const along = (upper * upper - lower * lower + length * length) / (2 * length);
  const out = Math.sqrt(Math.max(0, upper * upper - along * along));
  return { root, middle: plus(root, direction, along, bend, out), end: plus(root, direction, length), bend, tip: ZERO };
};

const tipOf = (natural, wanted) => norm(plus(wanted, natural, Math.max(0, 1 - len(wanted)) + 0.001));

/** Solves a pose into joints with fixed bone lengths, and the capsules that give them flesh. */
export const makeSkeleton = (pose, support = "free", holdsBall = false) => {
  const hipTurns = [["y", pose.yaw], ["x", pose.pitch], ["z", pose.roll], ["y", pose.turn]];
  const spine = (f, ...more) => axes(...hipTurns, ["x", pose.curl * f], ["z", pose.bend * f], ["y", pose.twist * f], ...more);
  const hips = axes(...hipTurns), ribs = spine(1), middle = spine(0.4), head = spine(1, ["x", pose.nod]);

  let pelvis = pose.position;
  let waist = plus(pelvis, spine(0.25)[1], 0.14);
  let chest = plus(waist, spine(0.65)[1], 0.16);
  let neck = plus(chest, ribs[1], 0.18);
  const hipRoot = side => plus(pelvis, hips[0], side * 0.085, hips[1], -0.035);

  let parts = torso(pelvis, waist, chest, neck, hips, middle, ribs, head);
  if (support !== "free") {
    const shift = [0, -Math.min(...parts.map(lowest), hipRoot(1)[1] - 0.09, hipRoot(-1)[1] - 0.09), 0];
    if (support === "chest") {
      shift[0] = pose.position[0] - chest[0];
      shift[2] = pose.position[2] - chest[2];
    }
    [pelvis, waist, chest, neck] = [pelvis, waist, chest, neck].map(p => add(p, shift));
    parts = torso(pelvis, waist, chest, neck, hips, middle, ribs, head);
  }

  let hands = [pose.leftHand, pose.rightHand], ball = null;
  const collar = plus(neck, ribs[1], -0.045);
  if (holdsBall) {
    const direction = norm(pose.ball);
    ball = plus(collar, pose.ball, 0.64);
    const wrist = side => plus(ball, direction, -0.075, ribs[0], side * 0.118);
    // Keep the ball where both hands can hold it.
    for (let i = 0; i < 3; i++) {
      ball[1] = Math.max(ball[1], BALL_RADIUS);
      const far = Math.max(...[1, -1].map(side => dist(wrist(side), plus(collar, ribs[0], side * 0.165))));
      ball = plus(ball, direction, -Math.max(0, far - UPPER_ARM - FOREARM - 0.022));
    }
    hands = [1, -1].map(side => ({ space: "world", point: wrist(side), pole: ZERO, end: plus(direction, ribs[0], -side * 0.25) }));
  }

  const arm = (reach, side) => {
    let root = plus(collar, ribs[0], side * 0.165);
    const length = UPPER_ARM + FOREARM, p = reach.point;
    const target = reach.space === "world" ? [...p]
      : reach.space === "limb" ? plus(root, p, length)
      : plus(root, ribs[0], p[0] * side, ribs[1], p[1], ribs[2], p[2]);
    target[1] = Math.max(target[1], 0.04);
    // The shoulder follows the arm a little, as a real shoulder blade does.
    root = plus(root, norm(sub(target, root)), 0.025);
    const goal = reach.space === "limb" ? plus(root, p, length) : target;
    goal[1] = Math.max(goal[1], 0.04);
    const limb = solve(root, goal, UPPER_ARM, FOREARM, reach.pole, mul(ribs[1], -1), mul(ribs[2], -1));
    limb.tip = tipOf(norm(sub(limb.end, limb.middle)), reach.end);
    return limb;
  };
  const leg = (reach, side) => {
    const root = hipRoot(side);
    const target = reach.space === "world" ? [...reach.point] : plus(root, reach.point, THIGH + SHIN);
    target[1] = Math.max(target[1], 0.05);
    const limb = solve(root, target, THIGH, SHIN, reach.pole, mul(hips[1], -1), hips[2]);
    const down = norm(sub(limb.end, limb.middle));
    const toes = perpendicular(limb.bend, down, hips[2]), angle = radians(pose.point);
    limb.tip = tipOf(plus(mul(toes, Math.cos(angle)), down, Math.sin(angle)), reach.end);
    return limb;
  };
  const arms = [arm(hands[0], 1), arm(hands[1], -1)];
  const legs = [leg(pose.leftFoot, 1), leg(pose.rightFoot, -1)];

  for (const limb of arms) {
    parts.push(
      capsule(limb.root, 0.054, limb.middle, 0.042),
      capsule(limb.middle, 0.042, limb.end, 0.027),
      capsule(plus(limb.end, limb.tip, 0.015), 0.028, plus(limb.end, limb.tip, 0.11), 0.021));
  }
  for (const limb of legs) {
    const down = norm(sub(limb.end, limb.middle));
    const sole = perpendicular(down, limb.tip, mul(limb.bend, -1));
    parts.push(
      capsule(limb.root, 0.088, limb.middle, 0.056),
      capsule(limb.middle, 0.056, limb.end, 0.034),
      capsule(plus(limb.end, sole, 0.034, limb.tip, -0.02), 0.036, plus(limb.end, sole, 0.046, limb.tip, 0.15), 0.024));
  }
  return { pelvis, waist, chest, neck, hips, middle, ribs, arms, legs, ball, parts };
};

/** Loose capsules around the torso and each limb, used to skip work. */
export const boundsOf = s => [[0, 8], [8, 11], [11, 14], [14, 17], [17, 20]].map(([from, to]) => {
  const points = s.parts.slice(from, to).flatMap(c => [c.a, c.b]);
  const a = from === 0 ? s.pelvis : points[0], b = from === 0 ? points[14] : points[3];
  const line = sub(b, a);
  const radius = Math.max(...points.map(p =>
    dist(p, plus(a, line, clamp(dot(sub(p, a), line) / dot(line, line), 0, 1))) + p[3])) + 0.02;
  return capsule(a, radius, b, radius);
});

/**
 * Torso and head as they are, then five entries per limb: a straight piece, the arc that replaces
 * the corner at the knee or elbow (two entries), another straight piece, and the tip.
 */
export const shapesOf = s => {
  const shapes = s.parts.slice(0, 8);
  [...s.arms, ...s.legs].forEach((limb, i) => {
    const isLeg = i > 1, upper = s.parts[8 + i * 3], lower = s.parts[9 + i * 3];
    const back = norm(sub(limb.root, limb.middle)), on = norm(sub(limb.end, limb.middle));
    const half = Math.acos(clamp(dot(back, on), -0.9995, 0.98)) / 2;
    // A bigger arc is softer but pulls the joint in, so tight folds get a smaller one.
    const cut = Math.min(isLeg ? 0.17 : 0.13, 0.055 * Math.cos(half) / (1 - Math.sin(half)));
    const inward = perpendicular(add(back, on), norm(sub(on, back)), mul(limb.bend, -1));
    const startRadius = mix(upper.b[3], upper.a[3], cut / dist(limb.root, limb.middle));
    const endRadius = mix(lower.a[3], lower.b[3], cut / dist(limb.end, limb.middle));
    shapes.push(
      capsule(limb.root, upper.a[3], plus(limb.middle, back, cut), startRadius),
      capsule(plus(limb.middle, inward, cut / Math.cos(half)), cut * Math.tan(half), mul(inward, -1), Math.PI / 2 - half),
      capsule(norm(sub(on, back)), startRadius, [isLeg ? 0.009 : 0.002, 0, 0], endRadius),
      capsule(plus(limb.middle, on, cut), endRadius, limb.end, lower.b[3]),
      s.parts[10 + i * 3]);
  });
  return shapes;
};

/** Patches over the worked muscles. The last value is the group each stays on: 0 torso, 1-4 limbs, -1 anything. */
export const glowsOf = (s, muscles) => muscles.flatMap(muscle => {
  const { pelvis, waist, chest, hips: h, ribs: c, arms, legs } = s;
  const patch = (a, b, radius, group) => capsule(a, radius, b, group);
  switch (muscle) {
    case "abs": return [patch(plus(pelvis, h[2], 0.1, h[1], 0.06), plus(chest, c[2], 0.11), 0.13, 0)];
    case "lowerAbs": return [patch(plus(pelvis, h[2], 0.1, h[1], 0.02), plus(waist, c[2], 0.09), 0.13, 0)];
    case "obliques": return [1, -1].map(side =>
      patch(plus(pelvis, h[0], side * 0.15, h[1], 0.07, h[2], 0.03), plus(chest, c[0], side * 0.16, c[2], 0.03), 0.1, 0));
    case "chest": {
      const middle = plus(chest, c[1], 0.07, c[2], 0.1);
      return [patch(plus(middle, c[0], 0.08), plus(middle, c[0], -0.08), 0.12, 0)];
    }
    case "shoulders": return arms.map(l => patch(l.root, mixV(l.root, l.middle, 0.3), 0.105, -1));
    case "triceps": return arms.map((l, i) =>
      patch(plus(mixV(l.root, l.middle, 0.35), l.bend, 0.045), plus(mixV(l.root, l.middle, 0.8), l.bend, 0.04), 0.075, i + 1));
    case "lowerBack": return [patch(plus(pelvis, h[2], -0.1, h[1], 0.08), plus(waist, c[2], -0.09, c[1], 0.05), 0.12, 0)];
    case "hips": return legs.map(l =>
      patch(plus(l.root, h[2], 0.08, h[1], 0.03), plus(mixV(l.root, l.middle, 0.25), l.bend, 0.08), 0.1, -1));
    case "glutes": return [1, -1].map(side =>
      patch(plus(pelvis, h[2], -0.12, h[1], -0.03, h[0], side * 0.05), plus(pelvis, h[2], -0.08, h[1], -0.04, h[0], side * 0.13), 0.13, -1));
    case "hamstrings":
    case "quads": return legs.map((l, i) => {
      const side = muscle === "quads" ? 0.075 : -0.075;
      return patch(plus(mixV(l.root, l.middle, 0.25), l.bend, side), plus(mixV(l.root, l.middle, 0.75), l.bend, side * 0.8), 0.105, i + 3);
    });
  }
});
