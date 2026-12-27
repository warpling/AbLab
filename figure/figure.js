import { add, sub, mul, dot, cross, dist, norm, plus, radians } from "./math.js";
import { makeSkeleton, shapesOf, boundsOf, glowsOf, BALL_RADIUS } from "./skeleton.js";
import { vertexShader, fragmentShader } from "./shader.js";

const TAN_HALF_FOV = 0.2, LONGEST_SIDE = 800, FRAME = 1000 / 30;

export const skeletonAt = (motion, phase) => makeSkeleton(motion.pose(phase), motion.support, motion.holdsBall);

const spread = points => {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let i = 0; i < 3; i++) {
    low[i] = Math.min(low[i], p[i] - p[3]);
    high[i] = Math.max(high[i], p[i] + p[3]);
  }
  return { low, high };
};

/** A fixed camera that keeps every phase of a motion in view. */
const makeCamera = motion => {
  const yaw = radians(motion.yaw), pitch = radians(motion.pitch);
  const forward = [-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const right = norm(cross(forward, [0, 1, 0])), up = cross(right, forward);
  const seen = [];
  for (let step = 0; step < 32; step++) {
    const { parts, ball } = skeletonAt(motion, step / 32);
    const points = parts.flatMap(c => [c.a, c.b]);
    if (ball) points.push([...ball, BALL_RADIUS]);
    // Leave room for the shadow, which falls to the right of low parts.
    for (const p of [...points]) if (p[1] < 0.35) points.push([...plus([p[0], 0, p[2]], right, 0.1), 0.05]);
    for (const p of points) seen.push([dot(p, right), dot(p, up), dot(p, forward), p[3]]);
  }
  const { low, high } = spread(seen), middle = mul(add(low, high), 0.5), half = mul(sub(high, low), 0.5);
  const center = plus(mul(right, middle[0]), up, middle[1], forward, middle[2]);
  return {
    right, up, forward,
    eye: aspect => plus(center, forward, -(Math.max(half[0] / aspect, half[1]) * 1.1 / TAN_HALF_FOV + half[2] * 0.6)),
  };
};

const cameras = new WeakMap();
const cameraFor = motion => {
  if (!cameras.has(motion)) cameras.set(motion, makeCamera(motion));
  return cameras.get(motion);
};

/** Draws a looping figure on a canvas. */
export class Figure {
  canvas = document.createElement("canvas");
  phase = 0;
  speed = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.5 : 1;
  #gl; #at = {}; #motion = null; #playing = false; #frame = 0; #last = 0; #detail = 1; #slow = 0;

  constructor() {
    this.canvas.setAttribute("aria-hidden", "true");
    this.canvas.addEventListener("webglcontextlost", event => event.preventDefault());
    this.canvas.addEventListener("webglcontextrestored", () => { this.#prepare(); this.draw(); });
    new ResizeObserver(() => this.draw()).observe(this.canvas);
    this.#gl = this.canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
    this.isSupported = Boolean(this.#gl) && this.#prepare();
  }

  #prepare() {
    const gl = this.#gl, program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Figure:", gl.getProgramInfoLog(program), ...gl.getAttachedShaders(program).map(s => gl.getShaderInfoLog(s)));
      return false;
    }
    gl.useProgram(program);
    for (const name of ["eye", "right", "up", "forward", "ball", "whole", "pelvis", "waist", "chest", "parts", "glows"]) {
      this.#at[name] = gl.getUniformLocation(program, name);
    }
    return true;
  }

  show(motion) {
    if (motion === this.#motion) return;
    this.#motion = motion;
    this.phase = 0;
    this.draw();
  }

  get isPlaying() { return this.#playing; }
  set isPlaying(value) {
    if (value === this.#playing) return;
    this.#playing = value;
    cancelAnimationFrame(this.#frame);
    this.#last = 0;
    if (value) this.#frame = requestAnimationFrame(now => this.#step(now));
  }

  #step(now) {
    this.#frame = requestAnimationFrame(next => this.#step(next));
    if (!this.#motion || !this.canvas.isConnected) return;
    const elapsed = this.#last ? now - this.#last : FRAME;
    if (elapsed < FRAME - 4) return;
    this.#last = now;
    // Draw fewer pixels on devices that can't keep up.
    this.#slow = elapsed > 55 && elapsed < 1000 ? this.#slow + 1 : Math.max(0, this.#slow - 0.5);
    if (this.#slow > 20 && this.#detail > 0.45) { this.#detail *= 0.75; this.#slow = 0; }
    this.phase = (this.phase + Math.min(elapsed, 100) / 1000 * this.speed / this.#motion.duration) % 1;
    this.draw();
  }

  draw() {
    const { canvas } = this, gl = this.#gl, motion = this.#motion;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!motion || !this.isSupported || !w || !h || gl.isContextLost()) return;
    const scale = Math.min(devicePixelRatio, LONGEST_SIDE / Math.max(w, h)) * this.#detail;
    const width = Math.round(w * scale), height = Math.round(h * scale);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    this.render(motion, this.phase, width, height);
  }

  render(motion, phase, width, height) {
    const gl = this.#gl, at = this.#at, aspect = width / height;
    const skeleton = skeletonAt(motion, phase), camera = cameraFor(motion);
    const flat = capsules => new Float32Array(capsules.flatMap(c => [...c.a, ...c.b]));
    const frame = (position, axes) => new Float32Array([...position, ...axes[0], ...axes[1]]);
    const glows = glowsOf(skeleton, motion.muscles);

    const ends = skeleton.parts.flatMap(c => [c.a, c.b]);
    if (skeleton.ball) ends.push([...skeleton.ball, BALL_RADIUS]);
    const low = [0, 1, 2].map(i => Math.min(...ends.map(p => p[i]))), high = [0, 1, 2].map(i => Math.max(...ends.map(p => p[i])));
    const center = mul(add(low, high), 0.5);
    // Blending swells the surface slightly past the capsules.
    const reach = Math.max(...ends.map(p => dist(p, center) + p[3])) + 0.02;

    gl.viewport(0, 0, width, height);
    gl.uniform4f(at.eye, ...camera.eye(aspect), TAN_HALF_FOV);
    gl.uniform4f(at.right, ...camera.right, aspect);
    gl.uniform4f(at.up, ...camera.up, height);
    gl.uniform4f(at.forward, ...camera.forward, glows.length);
    gl.uniform4f(at.ball, ...(skeleton.ball ?? [0, 0, 0]), skeleton.ball ? BALL_RADIUS : 0);
    gl.uniform4f(at.whole, ...center, reach);
    gl.uniform3fv(at.pelvis, frame(skeleton.pelvis, skeleton.hips));
    gl.uniform3fv(at.waist, frame(skeleton.waist, skeleton.middle));
    gl.uniform3fv(at.chest, frame(skeleton.chest, skeleton.ribs));
    gl.uniform4fv(at.parts, flat([...shapesOf(skeleton), ...boundsOf(skeleton)]));
    gl.uniform4fv(at.glows, flat(glows));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
