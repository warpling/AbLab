/**
 * The lock screen: a torso whose pecs and abs press in like buttons. The right sequence opens the site,
 * no matter what was pressed before it. It keeps casual visitors out. It is not real security.
 */
import { Skin } from "./skin.js";

// In pixels of the picture, which is 768 x 1320: center, half size and tilt in degrees.
const MUSCLES = [
  { name: "Left pec", x: 212, y: 512, width: 158, height: 158, tilt: -10 },
  { name: "Right pec", x: 566, y: 512, width: 154, height: 158, tilt: 10 },
  { name: "Upper left ab", x: 288, y: 730, width: 92, height: 48, tilt: -10 },
  { name: "Upper right ab", x: 490, y: 730, width: 92, height: 48, tilt: 10 },
  { name: "Middle left ab", x: 290, y: 818, width: 98, height: 54, tilt: 4 },
  { name: "Middle right ab", x: 488, y: 822, width: 98, height: 54, tilt: -4 },
  { name: "Lower left ab", x: 300, y: 938, width: 90, height: 62, tilt: 5 },
  { name: "Lower right ab", x: 480, y: 938, width: 90, height: 62, tilt: -5 },
];
const PICTURE = { width: 768, height: 1320 };
const MIN_PRESS = 130;

const hashOf = async sequence => {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`ablab:${sequence}`));
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
};

const root = document.documentElement, screen = document.querySelector("#lock");
const isNewCode = location.hash === "#new-code";

if (root.classList.contains("locked")) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const skin = new Skin(screen.querySelector("canvas"), "lock/torso.webp", PICTURE, MUSCLES, calm);
  let sequence = "", isOpening = false;

  const buttons = MUSCLES.map(({ name }, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", name);
    let pressedAt = 0;
    const press = () => { if (isOpening) return; pressedAt = performance.now(); skin.press(i, true); navigator.vibrate?.(12); enter(i + 1); };
    const release = () => setTimeout(() => skin.press(i, false), Math.max(0, MIN_PRESS - (performance.now() - pressedAt)));
    button.addEventListener("pointerdown", event => { if (event.button === 0) press(); });
    for (const type of ["pointerup", "pointercancel", "pointerleave"]) button.addEventListener(type, release);
    // Keyboards and screen readers only send a click.
    button.addEventListener("click", event => { if (event.detail === 0) { press(); release(); } });
    screen.append(button);
    return button;
  });

  /** The picture fills the screen as long as the whole tattoo and all the muscles stay in view. */
  const layOut = () => {
    const w = screen.clientWidth, h = screen.clientHeight, isShort = h < 520;
    const scale = Math.min(Math.max(w / PICTURE.width, h / PICTURE.height), w / 646, h / (isShort ? 760 : 1130));
    const wide = PICTURE.width * scale, tall = PICTURE.height * scale;
    const x = wide >= w ? Math.max(w - wide, Math.min(0, w / 2 - 402 * scale)) : w / 2 - 402 * scale;
    // Shorter than the screen: in the middle. Taller: from the shoulders or, on a sideways phone, the tattoo down.
    const y = tall <= h ? (h - tall) / 2 : isShort ? h / 2 - 662 * scale : Math.max(h - tall, Math.min(0, h / 2 - 690 * scale));
    skin.layOut(x, y, scale);
    buttons.forEach((button, i) => {
      const m = MUSCLES[i];
      Object.assign(button.style, {
        left: `${x + m.x * scale}px`, top: `${y + m.y * scale}px`, width: `${m.width * 2 * scale}px`, height: `${m.height * 2 * scale}px`,
        transform: `translate(-50%, -50%) rotate(${m.tilt}deg)`,
      });
    });
  };
  new ResizeObserver(layOut).observe(screen);
  layOut();

  const open = async hash => {
    isOpening = true;
    try { localStorage.setItem("unlocked", hash); } catch { /* Private browsing: asks again next time. */ }
    await skin.ripple();
    root.classList.remove("locked");
    screen.style.display = "block";
    await screen.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 150 : 500, easing: "ease-in" }).finished;
    screen.remove();
    skin.stop();
  };

  async function enter(number) {
    sequence += number;
    if (isNewCode) { showNewCode(); return; }
    const { length, hash } = window.passcode, last = sequence.slice(-length);
    sequence = last;
    if (last.length === length && await hashOf(last) === hash && !isOpening) open(hash);
  }

  const panel = screen.querySelector("form");
  const showNewCode = async () => {
    const isLongEnough = sequence.length >= 4;
    panel.hidden = false;
    panel.querySelector("p").textContent = sequence
      ? `${sequence.length} pressed${isLongEnough ? ". Put this line in lock/passcode.js:" : ". Use at least 4."}` : "Press the new sequence.";
    panel.querySelector("output").textContent = isLongEnough
      ? `window.passcode = { length: ${sequence.length}, hash: "${await hashOf(sequence)}" };` : "";
  };
  if (isNewCode) {
    showNewCode();
    panel.addEventListener("submit", event => { event.preventDefault(); sequence = ""; showNewCode(); });
  }
} else screen.remove();

// Holding the name on the home screen brings the lock screen back. The browser stays unlocked.
const title = document.querySelector("#home h1");
let holding = 0;
title.addEventListener("pointerdown", event => {
  if (event.button !== 0) return;
  clearTimeout(holding);
  holding = setTimeout(async () => {
    try { sessionStorage.setItem("encore", "1"); } catch { return; }
    root.style.background = "#000";
    await document.body.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: "forwards" }).finished;
    location.reload();
  }, 1200);
});
for (const type of ["pointerup", "pointercancel", "pointerleave"]) title.addEventListener(type, () => clearTimeout(holding));
title.addEventListener("contextmenu", event => event.preventDefault());
