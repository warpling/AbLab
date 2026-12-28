/**
 * The workout as a timeline. Knows nothing about real time, sound or the page.
 * An exercise without seconds has no end: it waits for skipForward.
 * Cues are { type: "began", segment }, { type: "tick", count, kind }, { type: "halfway", switchSides },
 * { type: "tenLeft" } and { type: "finished" }.
 */
export class SessionClock {
  index = 0;
  elapsed = 0;

  constructor(exercises, { leadIn = 5, rest = 5 } = {}) {
    this.exercises = exercises;
    this.segments = exercises.flatMap((exercise, number) => {
      const pause = number === 0 ? leadIn : rest;
      const work = { kind: "work", exercise, number, duration: exercise.seconds ?? Infinity };
      return pause > 0 ? [{ kind: "ready", exercise, number, duration: pause }, work] : [work];
    });
  }

  get current() { return this.segments[this.index]; }
  get isFinished() { return !this.current; }
  get remaining() { return Math.max(0, (this.current?.duration ?? 0) - this.elapsed); }
  get fraction() { return this.current ? this.elapsed / this.current.duration : 1; }
  get totalRemaining() {
    return [this.remaining, ...this.segments.slice(this.index + 1).map(s => s.duration)]
      .reduce((sum, seconds) => sum + (Number.isFinite(seconds) ? seconds : 0), 0);
  }
  get next() { return this.segments.slice(this.index + 1).find(s => s.number !== this.current?.number)?.exercise; }

  /** Moves time forward, across several segments if needed, and returns what was passed in order. */
  advance(seconds) {
    let left = Math.max(0, seconds);
    const cues = [];
    while (this.current) {
      const segment = this.current, from = this.elapsed, to = Math.min(from + left, segment.duration);
      const passed = mark => from < mark && mark <= to;
      if (segment.kind === "work" && passed(segment.duration / 2)) {
        cues.push({ type: "halfway", switchSides: Boolean(segment.exercise.switchesSides) });
      }
      // Too close to the halfway mark in shorter ones.
      if (segment.kind === "work" && segment.duration > 25 && passed(segment.duration - 10)) cues.push({ type: "tenLeft" });
      for (const count of [3, 2, 1]) {
        if (passed(segment.duration - count)) cues.push({ type: "tick", count, kind: segment.kind });
      }
      left -= to - from;
      this.elapsed = to;
      if (to < segment.duration) break;
      cues.push(this.#move(this.index + 1));
    }
    return cues;
  }

  /** During a break, starts the exercise. During an exercise, goes to the next one's break. */
  skipForward() { return this.isFinished ? null : this.#move(this.index + 1); }

  /** Restarts the exercise, or goes to the one before if it has barely started. */
  skipBack() {
    const segment = this.current;
    if (!segment) return null;
    const goesBack = segment.kind === "ready" || this.elapsed < 3;
    const number = Math.max(0, goesBack ? segment.number - 1 : segment.number);
    return this.#move(this.segments.findIndex(s => s.number === number && s.kind === "work"));
  }

  #move(index) {
    this.index = Math.min(index, this.segments.length);
    this.elapsed = 0;
    return this.current ? { type: "began", segment: this.current } : { type: "finished" };
  }
}

/** 90 -> "1:30" */
export const clockText = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
