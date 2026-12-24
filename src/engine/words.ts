// Word splitting + proportional word timing for karaoke-style highlighting.

const ARABIC_LETTER = /[\u0621-\u063A\u0641-\u064A\u066E-\u06D3\u06FA-\u06FC]/;
const MADD_LETTER = /[\u0627\u0648\u064A\u0622\u0649\u0671]/; // ا و ي آ ى ٱ

/** Split an ayah into whitespace-separated words, keeping every harakat attached to its word. */
export function splitWords(arabic: string): string[] {
  const out: string[] = [];
  for (const tok of arabic.split(/\s+/)) {
    if (!tok) continue;
    // Pause / rub-el-hizb marks (ۖ ۗ ۚ ۞ …) stand alone in the text; glue them to the previous word
    // so they are never highlighted as a "word" and RTL rendering stays natural.
    if (!ARABIC_LETTER.test(tok) && out.length) out[out.length - 1] += " " + tok;
    else out.push(tok);
  }
  return out;
}

/** Weight ≈ spoken length: base letters count 1, madd letters (ا و ي آ ى ٱ) count 1.6. */
export function wordWeight(word: string): number {
  let w = 0;
  for (const ch of word) {
    if (MADD_LETTER.test(ch)) w += 1.6;
    else if (ARABIC_LETTER.test(ch)) w += 1;
  }
  return Math.max(0.8, w);
}

/** Cumulative boundaries in 0..1 for each word of an ayah. */
export function wordBoundaries(words: string[]): number[] {
  const weights = words.map(wordWeight);
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const out: number[] = [];
  let acc = 0;
  for (const w of weights) {
    acc += w;
    out.push(acc / total);
  }
  return out;
}

/** Index of the word being recited at fraction f (0..1) through the ayah. */
export function wordIndexAt(boundaries: number[], f: number): number {
  if (!boundaries.length) return -1;
  if (f <= 0) return 0;
  for (let i = 0; i < boundaries.length; i++) if (f < boundaries[i]) return i;
  return boundaries.length - 1;
}
