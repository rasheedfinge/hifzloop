import type { Chunk } from './chunker';
import type { Timing } from './dataLoader';

export type Preset = 'standard' | 'quick' | 'deep';
const counts: Record<Preset, number[]> = {
  standard: [3, 2, 2, 1, 2],
  quick: [1, 0, 1, 1, 1],
  deep: [5, 3, 3, 2, 3],
};
export const phases = ['Listen', 'Along', 'Shadow', 'Recall', 'Link'];

export interface Snapshot {
  stage: number;
  repeat: number;
  total: number;
  label: string;
  remaining: number;
  duration: number;
  playing: boolean;
  mode: 'audio' | 'silence';
  linkPrevious: boolean;
}

const BOUNDARY_GUARD_MS = 120;
const STOP_LEAD_SECONDS = 0.025;

export class SessionEngine {
  audio = new Audio();
  context: AudioContext | null = null;
  oscillator: OscillatorNode | null = null;
  timer = 0;
  raf = 0;
  stage = 0;
  repeat = 0;
  unit = 0;
  mode: 'audio' | 'silence' = 'audio';
  deadline = 0;
  remaining = 0;
  duration = 0;
  endSeconds = 0;
  playing = false;
  chunk: Chunk;
  previous: Chunk | null;
  timings: Timing[];
  preset: Preset;
  multiplier: number;
  speed: number;
  onUpdate: (s: Snapshot) => void;
  onComplete: () => void;
  onNext: () => void;
  onRepeat: () => void;
  title: string;
  artist: string;
  chunkCount: number;
  /** True after the user taps a stage pill: lets an explicitly chosen stage run even if the preset gives it 0 reps. */
  explicitStage = false;
  started = false;
  /** When set, playback starts from this previous-ayah timestamp and flows straight through chunk.endMs. */
  linkPrevStartMs: number | null = null;

  constructor(o: {
    url: string;
    chunk: Chunk;
    previous: Chunk | null;
    timings: Timing[];
    preset: Preset;
    multiplier: number;
    speed: number;
    title: string;
    artist: string;
    chunkCount: number;
    onUpdate: (s: Snapshot) => void;
    onComplete: () => void;
    onNext: () => void;
    onRepeat: () => void;
  }) {
    this.chunk = o.chunk;
    this.previous = o.previous;
    this.timings = o.timings;
    this.preset = o.preset;
    this.multiplier = o.multiplier;
    this.speed = o.speed;
    this.title = o.title;
    this.artist = o.artist;
    this.chunkCount = o.chunkCount;
    this.onUpdate = o.onUpdate;
    this.onComplete = o.onComplete;
    this.onNext = o.onNext;
    this.onRepeat = o.onRepeat;
    this.audio.crossOrigin = 'anonymous';
    this.audio.src = o.url;
    this.audio.playbackRate = o.speed;
    this.audio.addEventListener('error', () => {
      this.pause();
      this.onUpdate({ ...this.snapshot(), label: 'Audio unavailable' });
    });
    this.media();
  }

  snapshot(): Snapshot {
    const linked = this.linkPrevStartMs !== null;
    return {
      stage: this.stage,
      repeat: this.repeat + 1,
      total: this.stageReps(),
      label:
        this.mode === 'silence'
          ? 'YOUR TURN — RECITE'
          : linked
            ? 'LINKING PREVIOUS AYAH'
            : ['LISTEN', 'RECITE ALONG', 'LISTEN', 'YOUR TURN — RECITE', 'LINK'][this.stage],
      remaining: Math.max(0, this.remaining),
      duration: this.duration,
      playing: this.playing,
      mode: this.mode,
      linkPrevious: linked,
    };
  }

  emit() {
    this.onUpdate(this.snapshot());
    this.media();
  }

  cue() {
    if (!this.context) return;
    const t = this.context.currentTime;
    for (const [f, offset] of [
      [659, 0],
      [880, 0.12],
    ]) {
      const o = this.context.createOscillator(),
        g = this.context.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + offset);
      g.gain.exponentialRampToValueAtTime(0.055, t + offset + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.45);
      o.connect(g).connect(this.context.destination);
      o.start(t + offset);
      o.stop(t + offset + 0.46);
    }
  }

  private stopTimers() {
    clearInterval(this.timer);
    this.timer = 0;
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  private async ensureContext() {
    if (!this.context) {
      this.context = new AudioContext();
      const gain = this.context.createGain();
      gain.gain.value = 0.00001;
      this.oscillator = this.context.createOscillator();
      this.oscillator.frequency.value = 40;
      this.oscillator.connect(gain).connect(this.context.destination);
      this.oscillator.start();
    }
    await this.context.resume();
  }

  async start() {
    await this.ensureContext();
    this.playing = true;
    this.started = true;
    if (this.remaining > 0 && this.mode === 'silence') {
      this.deadline = Date.now() + this.remaining * 1000;
      this.tick();
    } else if (this.remaining > 0 && this.mode === 'audio') {
      await this.audio.play();
      this.tick();
    } else {
      this.run();
    }
  }

  pause() {
    this.playing = false;
    this.audio.pause();
    this.stopTimers();
    if (this.mode === 'silence') {
      this.remaining = Math.max(0, (this.deadline - Date.now()) / 1000);
    }
    this.context?.suspend();
    this.emit();
  }

  restart() {
    this.explicitStage = false;
    this.pause();
    this.stage = 0;
    this.repeat = 0;
    this.unit = 0;
    this.remaining = 0;
    void this.start();
  }

  /**
   * Extend the active silence countdown (e.g. while AI Listen plays a brief whisper nudge).
   */
  extendSilence(extraMs: number) {
    if (this.mode !== 'silence' || extraMs <= 0) return;
    this.deadline += extraMs;
    this.duration += extraMs / 1000;
    this.remaining = Math.max(0, (this.deadline - Date.now()) / 1000);
    this.emit();
  }

  /**
   * Toggle one-tap Link Previous mode:
   * - When given a previous-ayah start timestamp, immediately plays from prevStartMs
   *   straight through chunk.endMs in any stage.
   * - When given null, exits Link Previous mode and returns cleanly to the normal chunk loop.
   */
  async setLinkPrevious(prevStartMs: number | null) {
    this.linkPrevStartMs = prevStartMs;
    const wasPlaying = this.playing && this.started;
    this.audio.pause();
    this.stopTimers();
    this.unit = 0;
    this.remaining = 0;

    if (prevStartMs !== null) {
      await this.ensureContext();
      this.playing = true;
      this.started = true;
      const start = prevStartMs;
      const end = this.chunk.endMs;
      this.mode = 'audio';
      this.duration = Math.max(0.25, (end - start) / 1000 / this.speed);
      this.remaining = this.duration;
      this.endSeconds = end / 1000;
      try {
        this.audio.currentTime = start / 1000;
      } catch {
        /* metadata not ready yet */
      }
      this.audio
        .play()
        .then(() => {
          if (this.playing) this.tick();
        })
        .catch(() => {
          this.playing = false;
          this.emit();
        });
      this.emit();
      return;
    }

    // Turning Link Previous OFF: resume normal chunk loop if playing, else arm current stage.
    if (wasPlaying) {
      this.run();
    } else {
      this.emit();
    }
  }

  /**
   * Jump to a stage (0 = Listen … 4 = Link), restarting it at Rep 1.
   * Keeps playing if the session is playing; otherwise stays paused at the start of that stage.
   */
  jumpToStage(index: number) {
    const target = Math.max(0, Math.min(4, Math.floor(index)));
    const wasPlaying = this.playing && this.started;
    this.audio.pause();
    this.stopTimers();
    this.stage = target;
    this.repeat = 0;
    this.unit = 0;
    this.remaining = 0;
    this.explicitStage = true;
    if (wasPlaying) {
      this.cue();
      this.run();
      return;
    }
    this.playing = false;
    this.started = true;
    // Arm the chosen stage at its beginning without starting playback.
    const ts = this.timings.filter(
      (t) => t.ayah >= this.chunk.startAyah && t.ayah <= this.chunk.endAyah,
    );
    if (target === 3 && this.linkPrevStartMs === null) {
      this.mode = 'silence';
      this.duration = (this.chunk.durationMs / 1000) * this.multiplier;
      this.remaining = this.duration;
    } else {
      let start = this.linkPrevStartMs !== null ? this.linkPrevStartMs : this.chunk.startMs;
      let end = this.chunk.endMs;
      if (target === 2 && this.linkPrevStartMs === null && ts[0]) {
        const nextStart = ts[1]?.start_ms;
        start = ts[0].start_ms;
        end =
          nextStart !== undefined
            ? Math.min(ts[0].end_ms, Math.max(start + 250, nextStart - BOUNDARY_GUARD_MS))
            : Math.min(ts[0].end_ms, this.chunk.endMs);
      }
      if (target === 4 && this.linkPrevStartMs === null && this.previous) start = this.previous.startMs;
      this.mode = 'audio';
      this.duration = Math.max(0.25, (end - start) / 1000 / this.speed);
      this.remaining = this.duration;
      this.endSeconds = end / 1000;
      try {
        this.audio.currentTime = start / 1000;
      } catch {
        /* metadata not loaded yet; run() will seek */
      }
    }
    this.emit();
  }

  skip() {
    this.explicitStage = false;
    this.audio.pause();
    this.stopTimers();
    this.stage++;
    this.repeat = 0;
    this.unit = 0;
    this.remaining = 0;
    this.cue();
    if (this.stage >= 5) {
      this.playing = false;
      this.onComplete();
      return;
    }
    if (this.playing) this.run();
    else this.emit();
  }

  stageReps(stage = this.stage) {
    const n = counts[this.preset][stage] || 0;
    return n === 0 && this.explicitStage && stage === this.stage ? 1 : n;
  }

  run() {
    this.started = true;
    while (this.stage < 5 && counts[this.preset][this.stage] === 0 && !this.explicitStage) this.stage++;
    if (this.stage >= 5) {
      this.playing = false;
      this.onComplete();
      return;
    }
    const ts = this.timings.filter(
      (t) => t.ayah >= this.chunk.startAyah && t.ayah <= this.chunk.endAyah,
    );
    // When Link Previous is active, play a seamless linked pass from previous ayah -> chunk end.
    if (this.linkPrevStartMs !== null) {
      const start = this.linkPrevStartMs;
      const end = this.chunk.endMs;
      this.mode = 'audio';
      this.duration = Math.max(0.25, (end - start) / 1000 / this.speed);
      this.remaining = this.duration;
      this.audio.currentTime = start / 1000;
      this.endSeconds = end / 1000;
      this.audio
        .play()
        .then(() => {
          if (this.playing) this.tick();
        })
        .catch(() => {
          this.playing = false;
          this.emit();
        });
      this.emit();
      return;
    }

    if (this.stage === 3) {
      this.silence((this.chunk.durationMs / 1000) * this.multiplier);
      return;
    }
    let start = this.chunk.startMs;
    let end = this.chunk.endMs;
    if (this.stage === 2 && ts[this.unit]) {
      const unitTiming = ts[this.unit];
      const nextStart = ts[this.unit + 1]?.start_ms;
      start = unitTiming.start_ms;
      end =
        nextStart !== undefined
          ? Math.min(unitTiming.end_ms, Math.max(start + 250, nextStart - BOUNDARY_GUARD_MS))
          : Math.min(unitTiming.end_ms, this.chunk.endMs);
    }
    if (this.stage === 4 && this.previous) {
      start = this.previous.startMs;
    }
    this.mode = 'audio';
    this.duration = Math.max(0.25, (end - start) / 1000 / this.speed);
    this.remaining = this.duration;
    this.audio.currentTime = start / 1000;
    this.endSeconds = end / 1000;
    this.audio
      .play()
      .then(() => {
        if (this.playing) this.tick();
      })
      .catch(() => {
        this.playing = false;
        this.emit();
      });
    this.emit();
  }

  silence(seconds: number) {
    this.mode = 'silence';
    this.duration = seconds;
    this.remaining = seconds;
    this.deadline = Date.now() + seconds * 1000;
    this.cue();
    this.tick();
  }

  private checkBoundary(emitUi: boolean): boolean {
    if (!this.playing) return true;
    if (this.mode === 'silence') {
      this.remaining = Math.max(0, (this.deadline - Date.now()) / 1000);
      if (emitUi) this.emit();
      if (this.remaining <= 0) {
        this.stopTimers();
        this.advance();
        return true;
      }
      return false;
    }
    const stopAt = Math.max(0, this.endSeconds - STOP_LEAD_SECONDS * this.speed);
    this.remaining = Math.max(0, (this.endSeconds - this.audio.currentTime) / this.speed);
    if (this.audio.currentTime >= stopAt || this.audio.ended) {
      this.stopTimers();
      this.audio.pause();
      this.remaining = 0;
      if (this.stage === 2 && this.linkPrevStartMs === null) {
        this.silence(this.duration * this.speed * this.multiplier);
      } else {
        this.advance();
      }
      return true;
    }
    if (emitUi) this.emit();
    return false;
  }

  tick() {
    this.stopTimers();
    let lastEmit = 0;
    const rafLoop = (ts: number) => {
      if (!this.playing) return;
      const shouldEmit = ts - lastEmit >= 50;
      if (shouldEmit) lastEmit = ts;
      if (!this.checkBoundary(shouldEmit)) {
        this.raf = requestAnimationFrame(rafLoop);
      }
    };
    if (typeof requestAnimationFrame === 'function' && !document.hidden) {
      this.raf = requestAnimationFrame(rafLoop);
    }
    // 20ms interval keeps crisp cutoff even when screen is locked or in CarPlay/background.
    this.timer = window.setInterval(() => {
      this.checkBoundary(document.hidden || !this.raf);
    }, 20);
    this.emit();
  }

  advance() {
    if (this.stage === 2 && this.linkPrevStartMs === null) {
      const ts = this.timings.filter(
        (t) => t.ayah >= this.chunk.startAyah && t.ayah <= this.chunk.endAyah,
      );
      this.unit++;
      if (this.unit < ts.length) {
        this.run();
        return;
      }
      this.unit = 0;
    }
    this.repeat++;
    if (this.repeat >= Math.max(1, this.stageReps())) {
      this.stage++;
      this.repeat = 0;
      this.explicitStage = false;
      this.cue();
    }
    this.remaining = 0;
    this.run();
  }

  media() {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${this.title} · Ayah ${this.chunk.startAyah}–${this.chunk.endAyah} · ${phases[this.stage] || 'Complete'} (${this.repeat + 1}/${counts[this.preset][this.stage] || 1})`,
        artist: `${this.artist} — HifzLoop`,
        album: `Stage ${Math.min(this.stage + 1, 5)}/5 · Chunk ${this.chunk.index + 1}/${this.chunkCount}`,
        artwork: [
          {
            src: `${import.meta.env.BASE_URL}icon-512.png`,
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      });
      navigator.mediaSession.playbackState = this.playing ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', () => void this.start());
      navigator.mediaSession.setActionHandler('pause', () => this.pause());
      navigator.mediaSession.setActionHandler('nexttrack', () => this.onNext());
      navigator.mediaSession.setActionHandler('previoustrack', () => this.onRepeat());
    } catch {
      /* unsupported actions */
    }
  }

  destroy() {
    this.stopTimers();
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    if (this.audio.src.startsWith('blob:')) URL.revokeObjectURL(this.audio.src);
    this.oscillator?.stop();
    void this.context?.close();
  }
}
