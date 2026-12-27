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
};
