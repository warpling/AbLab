import { norm, plus, radians, mixV, smoothstep } from "./math.js";
import { at, toward, fromChest, makePose, keys } from "./skeleton.js";

// Floor motions use yaw 90: feet toward +x, the figure's right side toward the viewer at +z.
const { sin, cos, sqrt, asin, PI } = Math;

/** Lying on the back, arms resting beside the hips. */
const onBack = values => makePose({
  position: [0, 0, 0], yaw: 90, pitch: -95, curl: 5, nod: 12,
  leftHand: toward([1, -0.14, -0.25], 0.985, { pole: [0, 0.3, -1], end: [1, 0, 0] }),
  rightHand: toward([1, -0.14, 0.25], 0.985, { pole: [0, 0.3, 1], end: [1, 0, 0] }),
  ...values,
});

/** A direction in the side-on plane, in degrees above the floor toward the feet. */
const raised = (degrees, side = 0) => [cos(radians(degrees)), sin(radians(degrees)), side];
const legs = (degrees, options) => ({
  leftFoot: toward(raised(degrees, 0.02), 1, options),
  rightFoot: toward(raised(degrees, -0.02), 1, options),
});

const legsAt = degrees => onBack({
  position: [-0.3, 0, 0],
  ...legs(degrees, { pole: norm([-sin(radians(degrees)), cos(radians(degrees)), 0]) }),
});

/** Knees curled in, lower back rolled off the floor. */
const tucked = onBack({
  position: [-0.3, 0, 0], pitch: -135, curl: 48,
  leftFoot: toward([-0.1, 1, 0.02], 0.5, { pole: [-1, 0.1, 0] }),
  rightFoot: toward([-0.1, 1, -0.02], 0.5, { pole: [-1, 0.1, 0] }),
});

const runningVSit = phase => {
  const swing = sin(phase * 2 * PI);
  const arm = s => {
    const p = mixV([0.07, -0.31, 0], [-0.02, -0.02, 0.35], (s + 1) / 2);
    // Elbow stays low and swings behind the body on the back stroke.
    return fromChest(p[0], p[1], p[2], { pole: [-0.8, -0.65, 0] });
  };
  return makePose({
    position: [0, 0, 0], yaw: 90, pitch: -48, curl: 22, nod: 8, twist: swing * 9,
    ...legs(27 + cos(phase * 4 * PI)),
    leftHand: arm(-swing), rightHand: arm(swing),
  });
};

const russianHamstring = phase => {
  const lift = smoothstep(0.05, 0.92, (1 - cos(phase * 2 * PI)) / 2);
  const pitch = -26 - 44 * lift;
  // Place the hips so both legs stay straight while the heel stays put.
  const run = height => sqrt(0.828 * 0.828 - height * height);
  const hipY = 0.13 + 0.278 * lift, hipX = 0.84 - run(hipY - 0.085);
  return makePose({
    position: [hipX + sin(radians(pitch)) * 0.035, hipY + cos(radians(pitch)) * 0.035, 0],
    yaw: 90, pitch, curl: 8 - 6 * lift, nod: 4 + 8 * lift, point: 20,
    leftHand: at(-0.31, 0.045, -0.22, { pole: [-1, 0, -0.4], end: [-0.9, 0, -0.45] }),
    rightHand: at(-0.31, 0.045, 0.22, { pole: [-1, 0, 0.4], end: [-0.9, 0, 0.45] }),
    leftFoot: at(0.84, 0.085, 0.015),
    rightFoot: at(hipX + run(hipY - 0.18), 0.18, -0.01),
  });
};

const standingAroundTheWorld = phase => {
  const angle = phase * 2 * PI, s = sin(angle);
  const low = smoothstep(0.25, 1, (1 - cos(angle)) / 2);
  return makePose({
    position: [s * 0.05, 0.915 - 0.40 * low, -0.2 * low],
    pitch: 52 * low, curl: 22 * low, nod: -20 * low, bend: -20 * s, twist: 30 * s,
    // Reaches forward at the sides so the far arm clears the head.
    ball: norm([s, cos(angle), 0.2 + 0.22 * low + 0.45 * sqrt(s * s + 0.02)]),
    leftFoot: at(0.27, 0.075, 0, { pole: [0.45, 0, 1], end: [0.35, 0, 0.93] }),
    rightFoot: at(-0.27, 0.075, 0, { pole: [-0.45, 0, 1], end: [-0.35, 0, 0.93] }),
  });
};

const flutterKicks = phase => {
  const kick = sin(phase * 2 * PI) * 7;
  return onBack({ pitch: -98, curl: 9, point: 45, leftFoot: toward(raised(10 + kick)), rightFoot: toward(raised(10 - kick)) });
};

const lowLevelTwist = phase => {
  const angle = phase * 2 * PI;
  // Two crossings per loop, with a different leg on top each time.
  const crossed = (1 - cos(2 * angle)) / 2, over = sin(angle) * 8;
  return onBack({
    pitch: -98, curl: 9, point: 40,
    leftFoot: toward(raised(12 + over, -0.22 + 0.42 * crossed)),
    rightFoot: toward(raised(12 - over, 0.22 - 0.42 * crossed)),
  });
};

const pushUp = phase => {
  const height = 0.2 + 0.225 * smoothstep(0.04, 0.96, (1 + cos(phase * 2 * PI)) / 2);
  // Pivot on the toes with the whole body in one line.
  const ankle = [-0.8, 0.176, 0], slope = asin((height - ankle[1]) / 0.828);
  return makePose({
    position: plus(ankle, [cos(slope), sin(slope), 0], 0.828 + 0.035),
    yaw: 90, pitch: 90 - slope * 180 / PI, nod: -10,
    leftHand: at(0.42, 0.045, -0.23, { pole: [-1, 0.4, -0.5], end: [1, 0, 0] }),
    rightHand: at(0.42, 0.045, 0.23, { pole: [-1, 0.4, 0.5], end: [1, 0, 0] }),
    leftFoot: at(ankle[0], ankle[1], -0.08, { end: [0.35, -0.93, 0] }),
    rightFoot: at(ankle[0], ankle[1], 0.08, { end: [0.35, -0.93, 0] }),
  });
};

const toeTouch = (degrees, values) => onBack({ ...legs(degrees), point: 15, ...values });
const reachBack = toeTouch(82, { ball: [-0.25 / 1.031, 1 / 1.031, 0] });
const reachToes = toeTouch(80, { pitch: -84, curl: 62, nod: 5, ball: norm([0.3, 0.95, 0]) });

const squatPose = (height, ankle, low, arms) => {
  const end = ankle > 0.1 ? [0.35, -0.9, 0] : [1, 0, 0];
  return makePose({
    position: [-0.24 * low, height, 0], yaw: 90, pitch: 42 * low, curl: 8 * low, nod: -25 * low,
    leftHand: toward([arms[0], arms[1], arms[2] - 0.15], 0.96),
    rightHand: toward([arms[0], arms[1], arms[2] + 0.15], 0.96),
    leftFoot: at(0, ankle, -0.14, { pole: [1, 0, -0.25], end }),
    rightFoot: at(0, ankle, 0.14, { pole: [1, 0, 0.25], end }),
  });
};
const squat = squatPose(0.50, 0.075, 1, [1, 0.1, 0]);
const stand = squatPose(0.925, 0.075, 0, [0.1, -1, 0]);
const air = squatPose(1.17, 0.31, 0, [-0.35, -1, 0]);

const armsOut = {
  leftHand: toward([0.05, -0.12, -1], 0.985, { pole: [1, 0.3, 0], end: [0, 0, -1] }),
  rightHand: toward([0.05, -0.12, 1], 0.985, { pole: [1, 0.3, 0], end: [0, 0, 1] }),
};
/** A swing from side to side that lingers at the ends. */
const sideToSide = phase => { const s = sin(phase * 2 * PI); return s * (1.25 - 0.25 * s * s); };

const windshieldWipers = phase => {
  const side = sideToSide(phase), angle = radians(side * 62);
  const direction = [0.12, cos(angle), sin(angle)];
  // Angle the legs inward so they stay together as the hips turn.
  const turned = radians(side * 38), inward = [0, sin(turned), -cos(turned)];
  return onBack({
    ...armsOut, position: [-0.3, 0, 0], turn: -side * 38, twist: side * 38,
    leftFoot: toward(plus(direction, inward, -0.055)), rightFoot: toward(plus(direction, inward, 0.055)),
  });
};

const bridge = (pitch, leg) => onBack({
  position: [-0.3, 0, 0], pitch, curl: (-90 - pitch) * 0.6, point: 10,
  rightFoot: toward(raised(leg)),
  leftFoot: at(0.4, 0.075, -0.09, { pole: [0.3, 1, 0], end: [1, 0, 0] }),
});
const bridgeLow = bridge(-95, 28), bridgeHigh = bridge(-122, 34);

const crossRest = onBack({ ...armsOut, position: [-0.3, 0, 0], ...legs(0) });
const crossHalf = foot => ({ ...crossRest, [foot]: toward([0.25, 1, 0]) });
const crossOver = (foot, side) => ({ ...crossRest, turn: -side * 60, twist: side * 60, [foot]: toward([0.05, 0.02, side]) });
const crossRight = crossOver("rightFoot", -1), crossLeft = crossOver("leftFoot", 1);

// Face down with the head at -x, so the figure's left side is toward the viewer.
const scorpion = side => makePose({
  position: [-0.3, 0, 0], yaw: -90, pitch: 90, nod: -15, point: 50,
  turn: side * 62, twist: -side * 55, curl: -Math.abs(side) * 14,
  leftHand: toward([-0.05, -0.1, 1], 0.985, { pole: [1, 0.3, 0], end: [0, 0, 1] }),
  rightHand: toward([-0.05, -0.1, -1], 0.985, { pole: [1, 0.3, 0], end: [0, 0, -1] }),
  leftFoot: side > 0 ? toward([0.25, 0.4, -0.62], 0.72, { pole: [1, 0.7, 0.3] }) : toward([1, 0, 0.06], 1, { pole: [0, -1, 0] }),
  rightFoot: side < 0 ? toward([0.25, 0.4, 0.62], 0.72, { pole: [1, 0.7, -0.3] }) : toward([1, 0, -0.06], 1, { pole: [0, -1, 0] }),
});

const seatedAroundTheWorld = phase => {
  const angle = phase * 2 * PI, s = sin(angle), out = (1 - cos(angle)) / 2;
  return makePose({
    position: [0, 0, 0], yaw: 90, pitch: -14 + 30 * out, curl: 4 + 34 * out, nod: -10 * out, twist: -30 * s, bend: 8 * s, point: 5,
    ball: norm([0.12 + 0.88 * out + 0.4 * sqrt(s * s + 0.02), 1 - 1.05 * out, 0.75 * s]),
    leftFoot: at(0.84, 0.08, -0.13), rightFoot: at(0.84, 0.08, 0.13),
  });
};

const groiners = phase => {
  const side = sideToSide(phase), angle = radians(side * 68);
  const reach = { pole: [0.25, cos(angle), sin(angle)], end: [0.95, 0, 0.25 * side] };
  return makePose({
    position: [0, 0, 0], yaw: 90, pitch: -36, curl: 18, nod: 10, turn: -side * 16, twist: side * 12,
    leftHand: at(-0.38, 0.045, -0.24, { pole: [-1, 0, -0.4], end: [-0.9, 0, -0.45] }),
    rightHand: at(-0.38, 0.045, 0.24, { pole: [-1, 0, 0.4], end: [-0.9, 0, 0.45] }),
    leftFoot: at(0.5, 0.075, -0.24, reach), rightFoot: at(0.5, 0.075, 0.24, reach),
  });
};

/**
 * duration: seconds for one loop. yaw and pitch: camera angles in degrees.
 * support: the part resting on the floor, whose height is then found automatically.
 * isStanding: gets a taller frame, and stays upright when enlarged.
 */
const motion = values => ({ yaw: 0, pitch: 12, support: "free", holdsBall: false, isStanding: false, ...values });

export const motions = {
  "running-v-sit": motion({ duration: 0.75, muscles: ["abs"], yaw: 18, support: "pelvis", pose: runningVSit }),
  "push-up": motion({ duration: 2.4, muscles: ["chest", "triceps", "shoulders"], yaw: 20, pose: pushUp }),
  "russian-hamstring": motion({ duration: 2.6, muscles: ["hamstrings", "glutes"], yaw: 22, pose: russianHamstring }),
  "squat-jumps": motion({
    duration: 2, muscles: ["quads", "glutes"], yaw: 32, pitch: 8, isStanding: true,
    pose: keys([[0.15, squat], [0.3, squat], [0.35, stand], [0.3, air], [0.7, stand]]),
  }),
  "standing-around-the-world": motion({
    duration: 4, muscles: ["abs", "obliques", "shoulders"], yaw: 14, pitch: 8, holdsBall: true, isStanding: true,
    pose: standingAroundTheWorld,
  }),
  "flutter-kicks": motion({ duration: 0.8, muscles: ["lowerAbs"], yaw: -30, pitch: 28, support: "pelvis", pose: flutterKicks }),
  "straight-arm-toe-touches": motion({
    duration: 2.2, muscles: ["abs"], yaw: 15, support: "pelvis", holdsBall: true,
    pose: keys([[1, reachBack], [0.15, reachToes], [1, reachToes], [0.1, reachBack]]),
  }),
  "leg-lift-roll-up": motion({
    duration: 5, muscles: ["abs", "lowerAbs"], yaw: 15, support: "chest",
    pose: keys([[1, legsAt(7)], [0.1, legsAt(90)], [1, legsAt(90)], [1, legsAt(7)], [0.15, tucked], [1, tucked]]),
  }),
  "low-level-twist": motion({ duration: 2.4, muscles: ["lowerAbs"], yaw: 48, pitch: 28, support: "pelvis", pose: lowLevelTwist }),
  "windshield-wipers": motion({ duration: 4, muscles: ["obliques", "abs"], yaw: 55, pitch: 26, support: "chest", pose: windshieldWipers }),
  "single-leg-bridge": motion({
    duration: 2.4, muscles: ["glutes", "hamstrings"], yaw: 12, support: "chest",
    pose: keys([[1, bridgeLow], [0.3, bridgeHigh], [1, bridgeHigh], [0.1, bridgeLow]]),
  }),
  "rollups": motion({
    duration: 2.8, muscles: ["abs", "lowerAbs"], yaw: 15, support: "chest",
    pose: keys([[1, legsAt(9)], [0.2, tucked], [1, tucked], [0.1, legsAt(9)]]),
  }),
  "iron-cross": motion({
    duration: 7, muscles: ["glutes", "hips"], yaw: 55, pitch: 30, support: "chest",
    pose: keys([
      [0.8, crossRest], [0.8, crossHalf("rightFoot")], [0.2, crossRight], [0.8, crossRight], [0.8, crossHalf("rightFoot")],
      [0.8, crossRest], [0.8, crossHalf("leftFoot")], [0.2, crossLeft], [0.8, crossLeft], [0.8, crossHalf("leftFoot")],
    ]),
  }),
  "scorpions": motion({
    duration: 5, muscles: ["hips", "lowerBack", "glutes"], yaw: 40, pitch: 30, support: "chest",
    pose: keys([[1, scorpion(0)], [0.25, scorpion(1)], [1, scorpion(1)], [1, scorpion(0)], [0.25, scorpion(-1)], [1, scorpion(-1)]]),
  }),
  "seated-around-the-world": motion({
    duration: 4, muscles: ["abs", "shoulders"], yaw: 38, pitch: 14, support: "pelvis", holdsBall: true, pose: seatedAroundTheWorld,
  }),
  "groiners": motion({ duration: 3.6, muscles: ["hips"], yaw: 58, pitch: 18, support: "pelvis", pose: groiners }),
};
