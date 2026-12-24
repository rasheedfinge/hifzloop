import type { Ayah, Timing } from './dataLoader';
import { splitWords, wordBoundaries } from './words';

export interface ExpectedWord {
  ayah: number;
  wordIndex: number;
  raw: string;
  normalized: string;
  startMs: number;
  endMs: number;
}

export type AiListenStatus =
  | 'idle'
  | 'armed'
  | 'listening'
  | 'nudging'
  | 'matched'
  | 'unsupported'
  | 'denied'
  | 'error';

export interface AiListenState {
  status: AiListenStatus;
  matchedCount: number;
  totalWords: number;
  matchedKeys: string[];
  nudgedWord: string | null;
  message: string | null;
  lastTranscript: string;
}

export const INITIAL_AI_STATE: AiListenState = {
  status: 'idle',
  matchedCount: 0,
  totalWords: 0,
  matchedKeys: [],
  nudgedWord: null,
  message: null,
  lastTranscript: '',
};

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

/**
 * Normalize Arabic text for forgiving recitation comparison:
 * - Strip harakat/diacritics, superscript alef, tatweel, and Quranic pause/rub-el-hizb marks
 * - Unify Alef variants (أ إ آ ٱ -> ا), Ta Marbuta (ة -> ه), Alif Maksura (ى -> ي), Hamza carriers
 */
export function normalizeArabic(text: string): string {
  return text
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u06DD\u06DE\u06E9]/g, '')
    .replace(/\u0640/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function wordsMatch(spoken: string, expected: string): boolean {
  if (!spoken || !expected) return false;
  if (spoken === expected) return true;
  // Strip optional leading waw (و) or al- (ال) mismatch from STT segmentation
  const sBare = spoken.replace(/^و/, '');
  const eBare = expected.replace(/^و/, '');
  if (sBare === eBare && sBare.length >= 2) return true;
  if (expected.length >= 4 && levenshtein(spoken, expected) <= 1) return true;
  if (expected.length >= 7 && levenshtein(spoken, expected) <= 2) return true;
  return false;
}

/**
 * Build the ordered list of expected Arabic words for a chunk, with estimated
 * startMs/endMs derived from ayah timings and letter-weighted word boundaries.
 */
export function buildExpectedWords(ayahs: Ayah[], timings: Timing[]): ExpectedWord[] {
  const timingMap = new Map<number, Timing>();
  for (const t of timings) timingMap.set(t.ayah, t);

  const out: ExpectedWord[] = [];
  for (const ayah of ayahs) {
    const words = splitWords(ayah.arabic);
    const bounds = wordBoundaries(words);
    const t = timingMap.get(ayah.number);
    const ayahStart = t ? t.start_ms : 0;
    const ayahDur = t ? Math.max(200, t.end_ms - t.start_ms) : 2000;

    for (let i = 0; i < words.length; i++) {
      const prevF = i === 0 ? 0 : bounds[i - 1];
      const nextF = bounds[i];
      const normalized = normalizeArabic(words[i]);
      if (!normalized) continue;
      out.push({
        ayah: ayah.number,
        wordIndex: i,
        raw: words[i],
        normalized,
        startMs: Math.round(ayahStart + prevF * ayahDur),
        endMs: Math.round(ayahStart + nextF * ayahDur),
      });
    }
  }
  return out;
}

export class AiRecitationListener {
  private recognition: SpeechRecognitionLike | null = null;
  private expected: ExpectedWord[];
  private matched = new Set<string>();
  private cursor = 0;
  private active = false;
  private nudging = false;
  private completed = false;
  private lastProgressAt = 0;
  private nudgeTimer = 0;
  private advanceTimer = 0;
  private nudgeEnabled: boolean;
  private nudgeDelayMs: number;
  private autoAdvanceEnabled: boolean;
  private autoAdvanceThreshold: number;
  private onState: (state: AiListenState) => void;
  private onNudge: (word: ExpectedWord) => Promise<void>;
  private onAutoAdvance: () => void;
  private lastTranscript = '';
  private nudgedWord: string | null = null;
  private status: AiListenStatus = 'idle';
  private message: string | null = null;

  constructor(opts: {
    expectedWords: ExpectedWord[];
    nudgeEnabled: boolean;
    nudgeDelayMs?: number;
    autoAdvanceEnabled: boolean;
    autoAdvanceThreshold?: number;
    onState: (state: AiListenState) => void;
    onNudge: (word: ExpectedWord) => Promise<void>;
    onAutoAdvance: () => void;
  }) {
    this.expected = opts.expectedWords;
    this.nudgeEnabled = opts.nudgeEnabled;
    this.nudgeDelayMs = opts.nudgeDelayMs ?? 3500;
    this.autoAdvanceEnabled = opts.autoAdvanceEnabled;
    this.autoAdvanceThreshold = opts.autoAdvanceThreshold ?? 0.85;
    this.onState = opts.onState;
    this.onNudge = opts.onNudge;
    this.onAutoAdvance = opts.onAutoAdvance;
  }

  private emit() {
    this.onState({
      status: this.status,
      matchedCount: this.matched.size,
      totalWords: this.expected.length,
      matchedKeys: Array.from(this.matched),
      nudgedWord: this.nudgedWord,
      message: this.message,
      lastTranscript: this.lastTranscript,
    });
  }

  start() {
    if (this.active) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      this.status = 'unsupported';
      this.message =
        'Speech recognition is unavailable in this browser. Try Safari on iPhone or Chrome.';
      this.emit();
      return;
    }

    this.active = true;
    this.completed = false;
    this.nudging = false;
    this.nudgedWord = null;
    this.message = null;
    this.lastProgressAt = Date.now();
    this.status = 'listening';
    this.emit();

    this.startRecognition(Ctor);
    this.startNudgeWatchdog();
  }

  private startRecognition(Ctor: SpeechRecognitionCtor) {
    if (!this.active || this.completed || this.nudging) return;
    try {
      const rec = new Ctor();
      rec.lang = 'ar-SA';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 2;

      rec.onresult = (event) => {
        if (!this.active || this.nudging || this.completed) return;
        let combined = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res && res[0]) combined += ' ' + res[0].transcript;
        }
        const trimmed = combined.trim();
        if (!trimmed) return;
        this.lastTranscript = trimmed;
        this.processTranscript(trimmed);
      };

      rec.onerror = (event) => {
        if (!this.active) return;
        const code = event.error || 'unknown';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          this.active = false;
          this.clearTimers();
          this.status = 'denied';
          this.message =
            'Microphone access was blocked. Allow microphone permission to use AI Listen.';
          this.emit();
        } else if (code === 'audio-capture') {
          this.active = false;
          this.clearTimers();
          this.status = 'error';
          this.message = 'No microphone detected on this device.';
          this.emit();
        }
        // 'no-speech' and 'aborted' are normal during pauses; onend will restart cleanly.
      };

      rec.onend = () => {
        if (!this.active || this.nudging || this.completed) return;
        // iOS Safari and Chrome may end continuous sessions after a pause; restart smoothly.
        const NextCtor = getSpeechRecognitionCtor();
        if (NextCtor) {
          window.setTimeout(() => {
            if (this.active && !this.nudging && !this.completed) {
              this.startRecognition(NextCtor);
            }
          }, 150);
        }
      };

      this.recognition = rec;
      rec.start();
    } catch {
      this.active = false;
      this.clearTimers();
      this.status = 'error';
      this.message = 'Could not start speech recognition right now.';
      this.emit();
    }
  }

  private processTranscript(rawText: string) {
    const tokens = normalizeArabic(rawText).split(' ').filter(Boolean);
    if (!tokens.length) return;

    let advanced = false;
    for (const tok of tokens) {
      if (this.cursor >= this.expected.length) break;
      const windowEnd = Math.min(this.expected.length, this.cursor + 3);
      for (let idx = this.cursor; idx < windowEnd; idx++) {
        const exp = this.expected[idx];
        if (wordsMatch(tok, exp.normalized)) {
          const key = `${exp.ayah}:${exp.wordIndex}`;
          if (!this.matched.has(key)) {
            this.matched.add(key);
            advanced = true;
          }
          if (idx >= this.cursor) {
            this.cursor = idx + 1;
            advanced = true;
          }
          break;
        }
      }
    }

    if (advanced) {
      this.lastProgressAt = Date.now();
      this.nudgedWord = null;
      this.checkCompletion();
      this.emit();
    }
  }

  private checkCompletion() {
    if (this.completed || !this.expected.length) return;
    const ratio = this.matched.size / this.expected.length;
    if (ratio >= this.autoAdvanceThreshold) {
      this.completed = true;
      this.status = 'matched';
      this.message = 'Recited cleanly ✓';
      this.clearTimers();
      this.stopRecognition();
      this.emit();
      if (this.autoAdvanceEnabled) {
        this.advanceTimer = window.setTimeout(() => {
          if (this.active) {
            this.active = false;
            this.onAutoAdvance();
          }
        }, 900);
      }
    }
  }

  private startNudgeWatchdog() {
    if (this.nudgeTimer) clearInterval(this.nudgeTimer);
    this.nudgeTimer = window.setInterval(() => {
      if (!this.active || this.nudging || this.completed || !this.nudgeEnabled) return;
      if (this.cursor >= this.expected.length) return;
      if (Date.now() - this.lastProgressAt < this.nudgeDelayMs) return;

      const target = this.expected[this.cursor];
      if (!target) return;

      this.nudging = true;
      this.status = 'nudging';
      this.nudgedWord = target.raw;
      this.stopRecognition();
      this.emit();

      void this.onNudge(target).finally(() => {
        if (!this.active || this.completed) return;
        this.nudging = false;
        this.status = 'listening';
        this.lastProgressAt = Date.now();
        this.emit();
        const Ctor = getSpeechRecognitionCtor();
        if (Ctor) this.startRecognition(Ctor);
      });
    }, 250);
  }

  private stopRecognition() {
    if (!this.recognition) return;
    const rec = this.recognition;
    this.recognition = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      rec.stop();
    } catch {
      /* already stopped */
    }
  }

  private clearTimers() {
    if (this.nudgeTimer) {
      clearInterval(this.nudgeTimer);
      this.nudgeTimer = 0;
    }
    if (this.advanceTimer) {
      clearTimeout(this.advanceTimer);
      this.advanceTimer = 0;
    }
  }

  stop() {
    this.active = false;
    this.nudging = false;
    this.clearTimers();
    this.stopRecognition();
  }
}

/**
 * Play a short (~1.5s) whisper-nudge snippet from the active reciter's MP3
 * starting right at the expected word's timestamp, using an isolated Audio element
 * so the main SessionEngine silence clock stays intact.
 */
export function playWhisperSnippet(
  url: string,
  startMs: number,
  durationMs = 1500,
  speed = 1,
): Promise<void> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.src = url;
    audio.playbackRate = speed;
    let settled = false;
    let stopTimer = 0;

    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(stopTimer);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      resolve();
    };

    audio.addEventListener('error', finish, { once: true });
    audio.addEventListener('ended', finish, { once: true });
    audio.addEventListener(
      'loadedmetadata',
      () => {
        try {
          audio.currentTime = Math.max(0, startMs / 1000);
        } catch {
          /* ignore */
        }
        audio
          .play()
          .then(() => {
            stopTimer = window.setTimeout(finish, Math.max(400, durationMs / speed));
          })
          .catch(finish);
      },
      { once: true },
    );
    // Hard safety timeout so a slow network never leaves AI Listen stuck in 'nudging'.
    stopTimer = window.setTimeout(finish, Math.max(3000, durationMs + 1500));
  });
}
