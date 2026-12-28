// Synthesized cue sounds and speech.
const NOTES = {
  tick: [[880, 0, 0.16]],
  tenLeft: [[523, 0, 0.14], [523, 0.15, 0.14], [523, 0.3, 0.3]],
  halfway: [[988, 0, 0.25], [988, 0.2, 0.4]],
  go: [[1319, 0, 0.8]],
  end: [[988, 0, 0.4], [659, 0.18, 0.8]],
  finish: [[659, 0, 0.5], [831, 0.15, 0.5], [988, 0.3, 0.5], [1319, 0.45, 1.4]],
};
const VOLUME = 0.8;

// Voices made as jokes or sound effects, and the oldest ones.
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph|eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley/i;
const quality = ({ name, voiceURI, lang }) => {
  const id = `${name} ${voiceURI}`;
  return (/premium/i.test(id) ? 50 : /natural|neural/i.test(id) ? 45 : /siri/i.test(id) ? 42 : /enhanced/i.test(id) ? 40 : /google/i.test(id) ? 30 : 0)
    + (/^(ava|zoe|evan|samantha)\b/i.test(name) ? 3 : 0) + (/^en[-_]us/i.test(lang) ? 2 : 0);
};

/** The English voices on this device, the most natural first. */
export const voices = () => {
  const seen = new Set();
  return (window.speechSynthesis?.getVoices() ?? [])
    .filter(v => /^en/i.test(v.lang) && !NOVELTY.test(v.name) && !seen.has(v.voiceURI) && seen.add(v.voiceURI))
    .sort((a, b) => quality(b) - quality(a) || a.name.localeCompare(b.name));
};

export class CuePlayer {
  isOn = true;
  /** The voiceURI to speak with. Without one, or if it's gone, the most natural voice speaks. */
  voice = null;
  #context; #buffers = {}; #playing; #speech;

  /** Call from a tap, or the browser won't allow sound. */
  start() {
    if (!this.#context) {
      const Context = window.AudioContext ?? window.webkitAudioContext;
      if (!Context) return;
      this.#context = new Context();
    }
    this.#context.resume();
  }

  play(sound) {
    if (!this.isOn || !this.#context) return;
    if (this.#context.state !== "running") this.#context.resume();
    this.#stopSound();
    const source = this.#context.createBufferSource(), gain = this.#context.createGain();
    source.buffer = this.#buffers[sound] ??= this.#synthesize(NOTES[sound]);
    gain.gain.value = VOLUME;
    source.connect(gain).connect(this.#context.destination);
    source.start();
    this.#playing = source;
  }

  say(text, delay = 0) {
    if (!this.isOn || !window.speechSynthesis) return;
    clearTimeout(this.#speech);
    const speak = () => {
      const words = new SpeechSynthesisUtterance(text);
      const available = voices(), voice = available.find(v => v.voiceURI === this.voice) ?? available[0];
      if (voice) words.voice = voice;
      words.lang = voice?.lang ?? "en-US";
      words.volume = VOLUME;
      speechSynthesis.speak(words);
    };
    // Browsers only allow the first words if they are spoken during the tap itself.
    if (delay) this.#speech = setTimeout(speak, delay * 1000); else speak();
  }

  /** Cuts off whatever is playing. */
  hush() {
    clearTimeout(this.#speech);
    window.speechSynthesis?.cancel();
    this.#stopSound();
  }

  #stopSound() {
    this.#playing?.stop();
    this.#playing = null;
  }

  #synthesize(notes) {
    const rate = this.#context.sampleRate;
    const buffer = this.#context.createBuffer(1, Math.ceil(Math.max(...notes.map(([, start, length]) => start + length)) * rate), rate);
    const samples = buffer.getChannelData(0);
    for (const [pitch, start, length] of notes) {
      const first = Math.floor(start * rate), count = Math.min(Math.floor(length * rate), samples.length - first);
      for (let i = 0; i < count; i++) {
        const t = i / rate, sine = multiple => Math.sin(2 * Math.PI * pitch * multiple * t);
        // 4 ms in and 20 ms out, so nothing clicks.
        const edge = Math.min(1, t / 0.004, (length - t) / 0.02);
        const chime = (sine(1) + 0.4 * sine(2.76) * Math.exp(-t * 14) + 0.2 * sine(5.4) * Math.exp(-t * 28)) * Math.exp(-t * 4 / length);
        samples[first + i] += chime * edge * 0.45;
      }
    }
    return buffer;
  }
}
