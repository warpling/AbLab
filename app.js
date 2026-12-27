import { orange } from "./orange.js";
import { motions } from "./figure/motions.js";
import { Figure } from "./figure/figure.js";
import { SessionClock, clockText } from "./clock.js";
import { CuePlayer } from "./cues.js";

const $ = (selector, root = document) => root.querySelector(selector);
const setText = (element, text) => { if (element.textContent !== text) element.textContent = text; };
const setIcon = (element, name) => $("use", element).setAttribute("href", `#${name}`);
const count = number => `${number} exercise${number === 1 ? "" : "s"}`;

const figure = new Figure();
const cues = new CuePlayer();
const motionFor = exercise => figure.isSupported ? motions[exercise.motion] : undefined;

const fillStrip = (strip, exercises) => strip.replaceChildren(...exercises.map(exercise => {
  const block = document.createElement("i");
  block.style.setProperty("--seconds", exercise.seconds);
  return block;
}));

// The set

const { exercises } = orange;
const rows = [];

const showInList = () => {
  const open = rows.find(row => row.item.classList.contains("open"));
  const motion = open && motionFor(open.exercise);
  if (motion) {
    open.picture.append(figure.canvas);
    figure.show(motion);
  }
  figure.isPlaying = Boolean(motion);
};

const makeRow = (exercise, index) => {
  const item = document.createElement("li");
  item.innerHTML = `
    <button class="row" type="button" aria-expanded="false"><span></span><span></span></button>
    <div class="details"><div>
      <span class="picture"></span>
      <p class="notes"></p>
      <button class="from-here" type="button"><svg><use href="#play"/></svg>Start from here</button>
    </div></div>`;
  const [name, time] = item.querySelectorAll(".row span"), picture = $(".picture", item);
  name.textContent = exercise.name;
  time.textContent = clockText(exercise.seconds);
  $(".notes", item).textContent = exercise.notes;
  const motion = motionFor(exercise);
  if (motion) picture.classList.toggle("standing", motion.isStanding); else picture.hidden = true;
  $(".row", item).addEventListener("click", () => {
    const opens = !item.classList.contains("open");
    for (const row of rows) {
      row.item.classList.toggle("open", row.item === item && opens);
      $(".row", row.item).setAttribute("aria-expanded", String(row.item === item && opens));
    }
    showInList();
  });
  $(".from-here", item).addEventListener("click", event => startSession(exercises.slice(index), event.currentTarget));
  rows.push({ item, exercise, picture });
  return item;
};

$(".card h1").textContent = orange.name;
fillStrip($(".card .strip"), exercises);
$(".totals").firstElementChild.textContent = clockText(exercises.reduce((sum, e) => sum + e.seconds, 0));
$(".totals").lastElementChild.textContent = count(exercises.length);
$("#exercises").append(...exercises.map(makeRow));
$("#start").addEventListener("click", event => startSession(exercises, event.currentTarget));

const soundToggle = $("#sound-toggle");
const setSound = isOn => {
  cues.isOn = isOn;
  setIcon(soundToggle, isOn ? "sound" : "muted");
  soundToggle.setAttribute("aria-label", isOn ? "Turn sound off" : "Turn sound on");
};
const remembered = key => { try { return localStorage.getItem(key); } catch { return null; } };
setSound(remembered("sound") !== "off");
soundToggle.addEventListener("click", () => {
  setSound(!cues.isOn);
  try { localStorage.setItem("sound", cues.isOn ? "on" : "off"); } catch { /* Private browsing. */ }
});

// The workout

const session = $("#session"), stage = $(".stage"), done = $(".done"), confirmEnd = $("#confirm-end");
const screens = [...session.querySelectorAll(".screen")].map(element => {
  element.append($("#screen").content.cloneNode(true));
  return {
    element, body: $(".body", element), strip: $(".strip", element), position: $(".position", element), total: $(".total", element),
    state: $(".state", element), count: $(".count", element), slot: $(".slot", element), name: $("h2", element),
    notes: $(".notes", element), next: $(".up-next", element), pause: $("[data-action=pause]", element),
  };
});

let clock = null, isPaused = false, isEnlarged = false, lastTick = 0, shown = null, origin = null;
let timer = 0, frame = 0, wakeLock = null;

const cornersOf = element => {
  const box = element.getBoundingClientRect();
  return `inset(${box.top}px ${innerWidth - box.right}px ${innerHeight - box.bottom}px ${box.left}px round 22px)`;
};
/** The workout grows out of the button that started it, and shrinks back into it. */
const reveal = isOpening => {
  const steps = [{ clipPath: cornersOf(origin) }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return session.animate(calm ? [{ opacity: 0 }, { opacity: 1 }] : steps, {
    duration: calm ? 200 : 520, easing: "cubic-bezier(.3, 0, .1, 1)", direction: isOpening ? "normal" : "reverse", fill: "backwards",
  }).finished;
};

function startSession(list, button) {
  if (clock) return;
  origin = button;
  clock = new SessionClock(list);
  isPaused = isEnlarged = false;
  shown = null;
  lastTick = Date.now();
  for (const screen of screens) fillStrip(screen.strip, list);
  setText($("p", done), count(list.length));
  done.hidden = true;
  session.hidden = false;
  document.body.classList.add("busy");
  $("#overview").inert = true;
  cues.start();
  perform({ type: "began", segment: clock.current }, true);
  render();
  reveal(true);
  $("[data-action=pause]", screens[0].element).focus({ preventScroll: true, focusVisible: false });
  // Keeps time while the page is in the background, where frames stop.
  timer = setInterval(tick, 250);
  frame = requestAnimationFrame(loop);
  stayAwake();
}

async function endSession() {
  clearInterval(timer);
  cancelAnimationFrame(frame);
  if (!clock.isFinished) cues.hush();
  figure.isPlaying = false;
  letSleep();
  await reveal(false);
  session.hidden = true;
  document.body.classList.remove("busy");
  $("#overview").inert = false;
  clock = null;
  showInList();
  origin.focus({ preventScroll: true, focusVisible: false });
}

const loop = () => {
  frame = requestAnimationFrame(loop);
  tick();
  render();
};

function tick() {
  if (!clock || isPaused || clock.isFinished) return;
  const now = Date.now(), seconds = (now - lastTick) / 1000;
  lastTick = now;
  const passed = clock.advance(seconds);
  // After a long gap, only say where the workout is now.
  if (seconds > 2) passed.splice(0, passed.length, ...passed.filter(cue => cue.type !== "tick").slice(-1));
  for (const cue of passed) perform(cue);
}

function perform(cue, isFirst = false) {
  switch (cue.type) {
    case "began":
      if (cue.segment.kind === "ready") {
        if (!isFirst) { cues.play("end"); buzz(200); }
        cues.say(`${isFirst ? "First" : "Next"}, ${cue.segment.exercise.name}`, isFirst ? 0 : 0.6);
      } else {
        cues.play("go");
        buzz(200);
      }
      break;
    case "tick": cues.play("tick"); break;
    case "halfway":
      cues.play("halfway");
      buzz([80, 80, 80]);
      if (cue.switchSides) cues.say("Switch sides", 0.5);
      break;
    case "finished":
      cues.play("finish");
      buzz([200, 100, 200]);
      cues.say("Done. Nice work.", 1.2);
      letSleep();
  }
}

const buzz = pattern => navigator.vibrate?.(pattern);

const setPaused = value => {
  if (!clock || clock.isFinished || value === isPaused) return;
  if (value) { tick(); cues.hush(); } else { cues.start(); lastTick = Date.now(); }
  isPaused = value;
  render();
};

const jump = move => {
  lastTick = Date.now();
  cues.hush();
  const cue = move();
  if (cue) perform(cue);
  render();
};

const actions = {
  back: () => jump(() => clock.skipBack()),
  next: () => jump(() => clock.skipForward()),
  pause: () => setPaused(!isPaused),
  end: () => { setPaused(true); confirmEnd.showModal(); },
};
session.addEventListener("click", event => {
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action && clock && !clock.isFinished) actions[action]();
});
confirmEnd.addEventListener("click", event => { if (event.target.value) confirmEnd.close(event.target.value); });
confirmEnd.addEventListener("close", () => {
  if (confirmEnd.returnValue === "end") endSession(); else setPaused(false);
  confirmEnd.returnValue = "";
});
$("#close-done").addEventListener("click", endSession);
addEventListener("keydown", event => {
  if (!clock || clock.isFinished || confirmEnd.open || event.repeat) return;
  if (event.key === "Escape") { if (isEnlarged) toggleStage(); else actions.end(); }
  else if (event.key === "ArrowRight") actions.next();
  else if (event.key === "ArrowLeft") actions.back();
  else if (event.key === " " && !event.target.closest("button")) actions.pause();
  else return;
  event.preventDefault();
});

/** Puts everything that changes only with the exercise in place. */
function showSegment(segment) {
  const { exercise, kind, number } = segment, isWorking = kind === "work", motion = motionFor(exercise);
  screens.forEach((screen, i) => {
    screen.element.className = `screen ${isWorking === (i === 0) ? "light" : "dark"}`;
    screen.body.className = `body${isWorking ? " working" : ""}${motion ? " with-figure" : ""}${motion?.isStanding ? " standing" : ""}`;
    setText(screen.position, `${number + 1} of ${screen.strip.children.length}`);
    setText(screen.name, exercise.name);
    setText(screen.notes, exercise.notes);
    const next = clock.next;
    setText(screen.next.firstElementChild, next ? `Next: ${next.name}` : "Last one");
    setText(screen.next.lastElementChild, next ? clockText(next.seconds) : "");
    [...screen.strip.children].forEach((block, j) => block.style.setProperty("--done", j < number ? 1 : 0));
  });
  shown = segment;
  if (motion) {
    $(".picture", stage).append(figure.canvas);
    figure.show(motion);
  }
}

/** Sizes the name to its line and puts the picture in its slot, or over the whole screen. */
function layOut(isAnimated) {
  if (!shown) return;
  for (const { name } of screens) {
    name.style.setProperty("--fit", 1);
    if (name.scrollWidth > name.clientWidth) name.style.setProperty("--fit", Math.max(0.5, name.clientWidth / name.scrollWidth - 0.005));
  }
  const motion = motionFor(shown.exercise);
  stage.hidden = !motion;
  if (!motion) { isEnlarged = false; return; }
  const slot = screens[0].slot.getBoundingClientRect(), w = innerWidth, h = innerHeight;
  // On an upright phone a lying figure turns sideways, which about doubles its size.
  const isSideways = isEnlarged && !motion.isStanding && h > w * 1.3;
  const box = !isEnlarged ? { x: slot.x + slot.width / 2, y: slot.y + slot.height / 2, width: slot.width, height: slot.height }
    : { x: w / 2, y: h / 2, width: isSideways ? h : w, height: isSideways ? w : h };
  stage.classList.toggle("moves", isAnimated);
  stage.classList.toggle("enlarged", isEnlarged);
  stage.style.width = `${box.width}px`;
  stage.style.height = `${box.height}px`;
  stage.style.setProperty("--x", `${box.x}px`);
  stage.style.setProperty("--y", `${box.y}px`);
  stage.style.setProperty("--turn", isSideways ? "90deg" : "0deg");
  setIcon(stage, isEnlarged ? "shrink" : "grow");
  stage.setAttribute("aria-label", isEnlarged ? "Shrink animation" : "Enlarge animation");
}

const toggleStage = () => { isEnlarged = !isEnlarged; layOut(true); };
stage.addEventListener("click", toggleStage);
addEventListener("resize", () => layOut(false));

function render() {
  if (!clock) return;
  const segment = clock.current;
  if (!segment) {
    if (done.hidden) {
      done.hidden = false;
      stage.hidden = true;
      figure.isPlaying = false;
      $("h2", done).focus({ preventScroll: true });
    }
    return;
  }
  const isNew = segment !== shown, isSameExercise = shown?.number === segment.number;
  if (isNew) showSegment(segment);
  figure.isPlaying = !isPaused && Boolean(motionFor(segment.exercise));

  const { fraction } = clock, isWorking = segment.kind === "work";
  const time = clockText(Math.ceil(clock.remaining)), total = clockText(Math.ceil(clock.totalRemaining));
  const side = segment.exercise.switchesSides ? (fraction < 0.5 ? "First side" : "Second side") : "Go";
  const state = isPaused ? "Paused" : isWorking ? side : "Get ready";
  session.style.setProperty("--fraction", fraction);
  for (const screen of screens) {
    setText(screen.count, time);
    setText(screen.total, total);
    setText(screen.state, state);
    screen.body.classList.toggle("paused", isPaused);
    if (isWorking) screen.strip.children[segment.number].style.setProperty("--done", fraction);
    if (screen.pause.dataset.paused !== String(isPaused)) {
      screen.pause.dataset.paused = String(isPaused);
      screen.pause.setAttribute("aria-label", isPaused ? "Resume" : "Pause");
      setIcon(screen.pause, isPaused ? "play" : "pause");
    }
  }
  // Only now is all the text in place.
  if (isNew) layOut(isSameExercise);
  setText($(".caption", stage), `${time}  ${isWorking ? "" : "Get ready: "}${segment.exercise.name}`);
  $(".bar", stage).style.visibility = isWorking ? "visible" : "hidden";
}

// Keeps the screen on during a workout, where the browser can.
async function stayAwake() {
  if (wakeLock || !navigator.wakeLock || !clock || clock.isFinished) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => { wakeLock = null; });
    if (!clock || clock.isFinished) letSleep();
  } catch { wakeLock = null; }
}
const letSleep = () => { wakeLock?.release(); };

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !clock) return;
  tick();
  render();
  stayAwake();
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
