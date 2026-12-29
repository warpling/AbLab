/** Draws the torso and lets muscles snap in and out like the domes of a blister pack. */

const VERTEX = `attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
const FRAGMENT = `
precision highp float;
uniform sampler2D picture;
uniform vec2 size, origin, canvas;
uniform float scale, fade;
uniform vec4 muscles[8];  // center and half size, in pixels of the picture
uniform vec3 states[8];   // cosine and sine of the tilt, and how far it is pressed

// 1 on the dome's flat middle, 0 outside its rim.
float dome(vec2 at, vec4 muscle, vec3 state) {
  vec2 d = at - muscle.xy;
  d = vec2(state.x * d.x + state.y * d.y, state.x * d.y - state.y * d.x) / muscle.zw;
  d *= d; d *= sqrt(sqrt(d));
  float r = pow(d.x + d.y, .4);
  float t = clamp((1.08 - r) / .74, 0., 1.);
  return t * t * t * (t * (t * 6. - 15.) + 10.);
}
float depth(vec2 at) {
  float sum = 0.;
  for (int i = 0; i < 8; i++) if (states[i].z != 0.) sum += states[i].z * dome(at, muscles[i], states[i]) * min(muscles[i].z, muscles[i].w) * .62;
  return sum;
}
void main() {
  vec2 at = (vec2(gl_FragCoord.x, canvas.y - gl_FragCoord.y) - origin) / scale;
  float e = 2.5, here = depth(at);
  vec2 slope = vec2(depth(at + vec2(e, 0.)) - depth(at - vec2(e, 0.)), depth(at + vec2(0., e)) - depth(at - vec2(0., e))) / (2. * e);

  // What is pushed in looks smaller, and the skin around the rim is pulled along.
  vec2 from = at;
  for (int i = 0; i < 8; i++) if (states[i].z != 0.) from += (at - muscles[i].xy) * states[i].z * dome(at, muscles[i], states[i]) * .13;
  from -= slope * 7.;

  vec3 color = texture2D(picture, from / size).rgb;
  vec2 inside = step(vec2(0.), at) * step(at, size);
  color *= inside.x * inside.y;
  // On a wide screen the arms sink into the dark.
  if (fade > 0.) color *= smoothstep(0., fade, min(at.x, size.x - at.x) + 6.);
  color *= color;
  // Lit from above: the upper wall of a dent falls into shadow, the lower one catches the light.
  float light = -slope.y - slope.x * .15, pressed = 0.;
  for (int i = 0; i < 8; i++) pressed += states[i].z * dome(at, muscles[i], states[i]);
  // Shadows on skin turn red before they turn black.
  vec3 shadow = exp(-max(-light, 0.) * vec3(1.15, 1.6, 1.85)), shine = 1. + max(light, 0.) * vec3(.75, .68, .6);
  color *= shadow * shine * exp(-max(pressed, 0.) * vec3(.10, .2, .24));
  gl_FragColor = vec4(sqrt(color), 1.);
}`;

export class Skin {
  #gl; #canvas; #set = {}; #size; #muscles; #springs; #calm; #frame = 0; #last = 0; #place = [0, 0, 1]; #isLoaded = false;

  constructor(canvas, url, size, muscles, calm) {
    this.#canvas = canvas; this.#size = size; this.#muscles = muscles; this.#calm = calm;
    this.#springs = muscles.map(() => ({ at: 0, speed: 0, goal: 0 }));
    const picture = new Image();
    picture.onload = () => { this.#isLoaded = true; this.#start(picture); };
    picture.src = url;
    this.picture = picture;
  }

  #start(picture) {
    const canvas = this.#canvas, gl = this.#gl = canvas.getContext("webgl", { alpha: false, antialias: false });
    if (!gl) {
      // Without WebGL the picture still shows. It just doesn't move.
      picture.alt = "";
      canvas.replaceWith(picture);
      this.#layOutPicture();
      return;
    }
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(gl.getAttribLocation(program, "p"));
    gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
    for (const [name, value] of [["TEXTURE_WRAP_S", "CLAMP_TO_EDGE"], ["TEXTURE_WRAP_T", "CLAMP_TO_EDGE"], ["TEXTURE_MIN_FILTER", "LINEAR"], ["TEXTURE_MAG_FILTER", "LINEAR"]]) {
      gl.texParameteri(gl.TEXTURE_2D, gl[name], gl[value]);
    }
    for (const name of ["size", "origin", "canvas", "scale", "fade", "muscles", "states"]) this.#set[name] = gl.getUniformLocation(program, name);
    gl.uniform2f(this.#set.size, this.#size.width, this.#size.height);
    gl.uniform4fv(this.#set.muscles, this.#muscles.flatMap(m => [m.x, m.y, m.width, m.height]));
    canvas.addEventListener("webglcontextlost", event => event.preventDefault());
    canvas.addEventListener("webglcontextrestored", () => this.#start(picture), { once: true });
    this.#draw();
  }

  layOut(x, y, scale) {
    this.#place = [x, y, scale];
    if (this.#gl) this.#draw(); else if (this.#isLoaded) this.#layOutPicture();
  }
  #layOutPicture() {
    const [x, y, scale] = this.#place;
    this.picture.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${this.#size.width * scale}px`;
  }

  press(index, isPressed) {
    const spring = this.#springs[index];
    spring.goal = isPressed ? 1 : 0;
    if (this.#calm) { spring.at = spring.goal; this.#draw(); return; }
    // Domes resist, then give way all at once.
    spring.speed += isPressed ? 9 : -9;
    if (!this.#frame) { this.#last = performance.now(); this.#frame = requestAnimationFrame(this.#step); }
  }

  /** All muscles in turn, from top to bottom. */
  async ripple() {
    if (this.#calm) return;
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    await wait(200);
    for (let i = 0; i < this.#springs.length; i += 2) {
      for (const j of [i, i + 1]) { this.press(j, true); setTimeout(() => this.press(j, false), 110); }
      await wait(80);
    }
    await wait(260);
  }

  stop() { cancelAnimationFrame(this.#frame); this.#gl?.getExtension("WEBGL_lose_context")?.loseContext(); this.#gl = null; }

  #step = now => {
    let seconds = Math.min(.05, (now - this.#last) / 1000), isMoving = false;
    this.#last = now;
    for (; seconds > 0; seconds -= .004) {
      const dt = Math.min(.004, seconds);
      for (const spring of this.#springs) {
        spring.speed += ((spring.goal - spring.at) * 1500 - spring.speed * (spring.goal ? 42 : 24)) * dt;
        spring.at += spring.speed * dt;
      }
    }
    for (const spring of this.#springs) {
      if (Math.abs(spring.goal - spring.at) > .002 || Math.abs(spring.speed) > .02) isMoving = true;
      else { spring.at = spring.goal; spring.speed = 0; }
    }
    this.#draw();
    this.#frame = isMoving ? requestAnimationFrame(this.#step) : 0;
  };

  #draw() {
    const gl = this.#gl, canvas = this.#canvas;
    if (!gl || gl.isContextLost()) return;
    const density = Math.min(devicePixelRatio || 1, 2.5), [x, y, scale] = this.#place;
    const w = Math.round(canvas.clientWidth * density), h = Math.round(canvas.clientHeight * density);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(this.#set.canvas, w, h);
    gl.uniform2f(this.#set.origin, x * density, y * density);
    gl.uniform1f(this.#set.scale, scale * density);
    gl.uniform1f(this.#set.fade, x > 0 ? 120 : 0);
    gl.uniform3fv(this.#set.states, this.#springs.flatMap(({ at }, i) => {
      const tilt = this.#muscles[i].tilt * Math.PI / 180;
      return [Math.cos(tilt), Math.sin(tilt), at];
    }));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
