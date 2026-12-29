import { workouts as written } from "./workouts.js";
import { motions } from "./figure/motions.js";
import { Figure } from "./figure/figure.js";
import { SessionClock, clockText } from "./clock.js";
import { CuePlayer, voices } from "./cues.js";

const $ = (selector, root = document) => root.querySelector(selector);
const setText = (element, text) => { if (element.textContent !== text) element.textContent = text; };
const setIcon = (element, name) => $("use", element).setAttribute("href", `#${name}`);
const count = number => `${number} exercise${number === 1 ? "" : "s"}`;

const figure = new Figure();
const cues = new CuePlayer();
const motionFor = exercise => figure.isSupported ? motions[exercise.motion] : undefined;

// A line of text between exercises is a heading for the ones after it.
const workouts = written.map(workout => {
  let heading;
  return { ...workout, exercises: workout.exercises.flatMap(item => {
    if (typeof item === "string") { heading = item; return []; }
    return [{ ...item, heading }];
  }) };
});

const amountOf = exercise => exercise.seconds ? clockText(exercise.seconds) : exercise.goal;
const notesOf = ({ notes, added }) => [notes, added && `[${added}]`].filter(Boolean).join(" ");

const fillStrip = (strip, exercises) => strip.replaceChildren(...exercises.map(exercise => {
  const block = document.createElement("i");
  block.style.setProperty("--seconds", exercise.seconds ?? 60);
  return block;
}));

// Settings

const settings = { sound: true, instructions: true, voice: "", rest: 5 };
try { Object.assign(settings, JSON.parse(localStorage.getItem("settings"))); } catch { /* Private browsing. */ }
const saveSettings = () => {
  cues.isOn = settings.sound;
  cues.voice = settings.voice;
  try { localStorage.setItem("settings", JSON.stringify(settings)); } catch { /* Private browsing. */ }
};
saveSettings();

const sheet = $("#settings-sheet"), voicePicker = $("#set-voice");
const listVoices = () => {
  const found = voices();
  voicePicker.replaceChildren(new Option("Best available", ""), ...found.map(v => new Option(v.name, v.voiceURI)));
  voicePicker.value = found.some(v => v.voiceURI === settings.voice) ? settings.voice : "";
};
// Some browsers only know their voices a moment after the page has loaded.
window.speechSynthesis?.addEventListener?.("voiceschanged", listVoices);
listVoices();
for (const button of document.querySelectorAll(".open-settings")) button.addEventListener("click", () => {
  listVoices();
  $("#set-sound").checked = settings.sound;
  $("#set-instructions").checked = settings.instructions;
  $("#set-break").value = settings.rest;
  sheet.showModal();
});
sheet.addEventListener("change", () => {
  const isNewVoice = voicePicker.value !== settings.voice;
  Object.assign(settings, {
    sound: $("#set-sound").checked, instructions: $("#set-instructions").checked, voice: voicePicker.value, rest: Number($("#set-break").value),
  });
  saveSettings();
  cues.hush();
  if (isNewVoice) cues.say("First, Flutter Kicks. Small, alternating kicks.");
});
sheet.addEventListener("click", event => { if (event.target === sheet || event.target.value === "close") sheet.close(); });
sheet.addEventListener("close", () => cues.hush());

// The home screen: a block per workout

const home = $("#home"), overview = $("#overview");
const lengthOf = ({ exercises, rounds = 1 }) => {
  const seconds = exercises.reduce((sum, e) => sum + (e.seconds ?? 0), 0) * rounds;
  return seconds ? `${clockText(seconds)}${exercises.some(e => !e.seconds) ? "+" : ""}` : "Reps";
};

// The composition: two panels on six columns, taking turns. A block is [column, row, width, height].
const PANELS = [
  {
    places: [[1, 1, 4, 3], [1, 4, 3, 2], [4, 4, 3, 3], [1, 7, 2, 2], [3, 7, 3, 2], [2, 9, 5, 2], [1, 11, 4, 2], [3, 13, 4, 2]],
    fillers: [
      [5, 1, 2, 2, "cream"], [5, 3, 2, 1, "ink"], [1, 6, 3, 1, "grey"], [6, 7, 1, 2, "cream"],
      [1, 9, 1, 2, "ink"], [5, 11, 2, 1, "cream"], [5, 12, 2, 1, "grey"], [1, 13, 2, 2, "cream"],
    ],
  },
  {
    places: [[3, 1, 4, 2], [1, 3, 3, 3], [4, 3, 3, 2], [1, 6, 2, 2], [4, 6, 3, 2], [1, 8, 5, 3], [2, 11, 4, 2], [1, 13, 4, 2]],
    fillers: [
      [1, 1, 2, 1, "ink"], [1, 2, 2, 1, "grey"], [4, 5, 3, 1, "cream"], [3, 6, 1, 2, "ink"],
      [6, 8, 1, 3, "cream"], [1, 11, 1, 2, "ink"], [6, 11, 1, 2, "grey"], [5, 13, 2, 2, "cream"],
    ],
  },
];
const PER_PANEL = 8, PANEL_ROWS = 14;
const place = (element, [column, row, width, height], panel) => {
  for (const [name, value] of Object.entries({ column, row, width, height, panel, side: panel % 2, pair: Math.floor(panel / 2) })) {
    element.style.setProperty(`--${name}`, value);
  }
};
/** The most letters on one line when the name is on two lines, to size it by. */
const longestHalf = name => {
  const words = name.split(" ");
  if (words.length === 1) return name.length;
  return Math.min(...words.slice(1).map((_, i) => Math.max(words.slice(0, i + 1).join(" ").length, words.slice(i + 1).join(" ").length)));
};
workouts.forEach((workout, i) => {
  const block = document.createElement("a");
  block.href = `#${workout.id}`;
  const panel = Math.floor(i / PER_PANEL);
  place(block, PANELS[panel % 2].places[i % PER_PANEL], panel);
  block.style.setProperty("--letters", Math.max(workout.name.length, 5));
  block.style.setProperty("--half", Math.max(longestHalf(workout.name), 5));
  block.style.background = workout.color;
  block.innerHTML = "<strong></strong><span></span>";
  block.firstElementChild.textContent = workout.name;
  block.lastElementChild.textContent = lengthOf(workout);
  workout.block = block;
  home.append(block);
});
for (let panel = 0; panel * PER_PANEL < workouts.length; panel++) {
  const { places, fillers } = PANELS[panel % 2], used = places.slice(0, workouts.length - panel * PER_PANEL), lastRow = Math.max(...used.map(([, row, , height]) => row + height));
  for (const filler of fillers.filter(([, row, , height]) => row + height <= lastRow)) {
    const block = document.createElement("i");
    block.className = filler[4];
    place(block, filler, panel);
    home.append(block);
  }
}
home.style.setProperty("--rows", PANEL_ROWS);

/** Changes the page while the workout's block turns into its card, or back. */
const morph = async (workout, change) => {
  const card = $(".card");
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) { change(); return; }
  const mark = (block, title, isOn) => {
    block.style.viewTransitionName = isOn ? "card" : "";
    title.style.viewTransitionName = isOn ? "title" : "";
  };
  const ends = [[workout.block, workout.block.firstElementChild], [card, $("h1", card)]];
  const [from, to] = overview.hidden ? ends : ends.reverse();
  mark(...from, true);
  const transition = document.startViewTransition(() => { mark(...from, false); change(); mark(...to, true); });
  await transition.finished.catch(() => {});
  mark(...to, false);
};

// The list of exercises in one workout

let workout = null, rows = [], homeScroll = 0;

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
      <p class="source" hidden>[ ] isn't on the original sheet. From <a target="_blank" rel="noopener"></a></p>
      <button class="from-here" type="button"><svg><use href="#play"/></svg>Start from here</button>
    </div></div>`;
  const [name, time] = item.querySelectorAll(".row span"), picture = $(".picture", item);
  name.textContent = exercise.name;
  time.textContent = amountOf(exercise);
  $(".notes", item).textContent = notesOf(exercise);
  if (exercise.source) {
    const link = $(".source a", item);
    [link.textContent, link.href] = exercise.source;
    $(".source", item).hidden = false;
  }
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
  $(".from-here", item).addEventListener("click", event => startSession(index, event.currentTarget));
  rows.push({ item, exercise, picture });
  return item;
};

const showWorkout = chosen => {
  if (chosen && !home.hidden) homeScroll = scrollY;
  home.hidden = Boolean(chosen);
  overview.hidden = !chosen;
  document.title = chosen ? `${chosen.name} | AbLab` : "AbLab";
  scrollTo(0, chosen ? 0 : homeScroll);
  if (chosen && chosen !== workout) {
    const { exercises, rounds = 1 } = chosen;
    workout = chosen;
    rows = [];
    document.body.style.setProperty("--color", chosen.color);
    setText($(".card h1"), chosen.name);
    fillStrip($(".card .strip"), exercises);
    setText($(".totals").firstElementChild, lengthOf(chosen));
    setText($(".totals").lastElementChild, count(exercises.length) + (rounds > 1 ? ` x ${rounds} rounds` : ""));
    $("#exercises").replaceChildren(...exercises.flatMap((exercise, i) => {
      const row = makeRow(exercise, i);
      if (!exercise.heading || exercise.heading === exercises[i - 1]?.heading) return [row];
      const heading = document.createElement("li");
      heading.className = "heading";
      heading.textContent = exercise.heading;
      return [heading, row];
    }));
  }
  if (chosen) showInList(); else figure.isPlaying = false;
};

const workoutInAddress = () => workouts.find(({ id }) => `#${id}` === location.hash);
addEventListener("popstate", event => {
  if (clock) return;
  const chosen = workoutInAddress(), change = () => showWorkout(chosen);
  if (event.hasUAVisualTransition || Boolean(chosen) === home.hidden) change(); else morph(chosen ?? workout, change);
});
$("#to-home").addEventListener("click", () => { if (history.state?.fromHome) history.back(); else location.hash = ""; });
for (const { block, id } of workouts) block.addEventListener("click", event => {
  event.preventDefault();
  history.pushState({ fromHome: true }, "", `#${id}`);
  dispatchEvent(new PopStateEvent("popstate"));
});
$("#start").addEventListener("click", event => startSession(0, event.currentTarget));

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

function startSession(first, button) {
  if (clock) return;
  const { exercises, rounds = 1 } = workout;
  const list = Array.from({ length: rounds }, (_, i) => exercises.map(exercise => ({ ...exercise, round: i + 1 }))).flat().slice(first);
  origin = button;
  clock = new SessionClock(list, { rest: settings.rest });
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
  if (seconds > 2) passed.splice(0, passed.length, ...passed.filter(cue => cue.type !== "tick" && cue.type !== "tenLeft").slice(-1));
  for (const cue of passed) perform(cue);
}

/** In a second round the instructions are already familiar. */
const introduce = (exercise, isFirst) => {
  const { name, goal, seconds, round } = exercise;
  const intro = `${isFirst ? "First" : "Next"}, ${name}${seconds ? "" : `, ${goal}`}.`;
  return settings.instructions && round === 1 ? `${intro} ${notesOf(exercise).replace(/[[\]]/g, "")}` : intro;
};

function perform(cue, isFirst = false) {
  switch (cue.type) {
    case "began":
      if (cue.segment.kind === "ready") {
        if (!isFirst) { cues.play("end"); buzz(200); }
        cues.say(introduce(cue.segment.exercise, isFirst), isFirst ? 0 : 0.6);
      } else {
        cues.play("go");
        buzz(200);
      }
      break;
    case "tick": cues.play("tick"); break;
    case "tenLeft": cues.play("tenLeft"); buzz(80); break;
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
  pause: () => {
    const { kind, exercise } = clock.current;
    if (!isPaused && kind === "work" && !exercise.seconds) actions.next(); else setPaused(!isPaused);
  },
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
  const { exercise, kind, number } = segment, isWorking = kind === "work", motion = motionFor(exercise), rounds = workout.rounds ?? 1;
  const position = `${number + 1} of ${clock.exercises.length}${rounds > 1 ? `, round ${exercise.round}` : ""}`;
  screens.forEach((screen, i) => {
    // Breaks are pale from top to bottom, so they can't be mistaken for work.
    screen.element.className = `screen ${isWorking ? ["light", "dark"][i] : ["rest", "rest passed"][i]}`;
    screen.body.className = `body${exercise.seconds ? "" : " untimed"}${isWorking ? " working" : ""}${motion ? " with-figure" : ""}${motion?.isStanding ? " standing" : ""}`;
    setText(screen.position, position);
    setText(screen.name, exercise.name);
    setText(screen.notes, notesOf(exercise));
    const next = clock.next;
    setText(screen.next.firstElementChild, next ? `Next: ${next.name}` : "Last one");
    setText(screen.next.lastElementChild, next ? amountOf(next) : "");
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
  const bump = (a, b) => {
    const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    return q.height > 0 && p.left < q.right && q.left < p.right && p.top < q.bottom - 1 && q.top < p.bottom - 1;
  };
  for (const { name, body, count } of screens) {
    count.style.setProperty("--shrink", 1);
    if (count.scrollWidth > count.clientWidth) count.style.setProperty("--shrink", Math.max(0.2, count.clientWidth / count.scrollWidth * 0.98));
    // The name is as large as fits on two lines without pushing anything out.
    const about = name.parentElement, fits = size => {
      name.style.setProperty("--size", `${size}px`);
      return name.getBoundingClientRect().height < size * 1.1 * 2.5 && name.scrollWidth <= name.clientWidth
        && body.scrollHeight <= body.clientHeight + 1 && [...body.children].every(part => part === about || !bump(about, part));
    };
    body.classList.remove("tight");
    let size = 52;
    while (size > 25 && !fits(size)) size -= 3;
    if (!fits(size)) body.classList.add("tight");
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
  const isUntimed = !segment.exercise.seconds, waits = isWorking && isUntimed;
  const time = waits ? segment.exercise.goal : clockText(Math.ceil(clock.remaining)), total = clock.isOpenEnded ? "" : clockText(Math.ceil(clock.totalRemaining));
  const side = segment.exercise.switchesSides ? (clock.switches % 2 ? "Second side" : "First side") : "Go";
  const state = isPaused ? "Paused" : isWorking ? side : "Get ready";
  session.style.setProperty("--fraction", fraction);
  for (const screen of screens) {
    setText(screen.count, time);
    setText(screen.total, total);
    setText(screen.state, state);
    screen.body.classList.toggle("paused", isPaused);
    if (isWorking) screen.strip.children[segment.number].style.setProperty("--done", fraction);
    const [label, icon] = isPaused ? ["Resume", "play"] : waits ? ["Done", "check"] : ["Pause", "pause"];
    if (screen.pause.getAttribute("aria-label") !== label) {
      screen.pause.setAttribute("aria-label", label);
      setIcon(screen.pause, icon);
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

showWorkout(workoutInAddress());
