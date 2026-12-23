import type { Ayah, Timing } from './dataLoader';

export type ChunkSize = 'short' | 'medium' | 'long' | 'extended';

export interface ChunkSizeMeta {
  id: ChunkSize;
  label: string;
  shortLabel: string;
  ayatHint: string;
  maxAyahs: number;
  maxDurationMs: number;
  singleAyahThresholdMs: number;
}

export const CHUNK_SIZE_OPTIONS: ChunkSizeMeta[] = [
  { id: 'short', label: 'Short (2–3 ayat)', shortLabel: 'Short', ayatHint: '2–3 ayat', maxAyahs: 3, maxDurationMs: 25000, singleAyahThresholdMs: 18000 },
  { id: 'medium', label: 'Medium (4–5 ayat)', shortLabel: 'Medium', ayatHint: '4–5 ayat', maxAyahs: 5, maxDurationMs: 48000, singleAyahThresholdMs: 36000 },
  { id: 'long', label: 'Long (6–8 ayat)', shortLabel: 'Long', ayatHint: '6–8 ayat', maxAyahs: 8, maxDurationMs: 80000, singleAyahThresholdMs: 60000 },
  { id: 'extended', label: 'Extended (10 ayat)', shortLabel: 'Extended', ayatHint: '10 ayat', maxAyahs: 10, maxDurationMs: 115000, singleAyahThresholdMs: 90000 },
];

export const CHUNK_SIZE_MAP: Record<ChunkSize, ChunkSizeMeta> = Object.fromEntries(
  CHUNK_SIZE_OPTIONS.map((o) => [o.id, o]),
) as Record<ChunkSize, ChunkSizeMeta>;

export interface Chunk {
  index: number;
  id: string;
  startAyah: number;
  endAyah: number;
  startMs: number;
  endMs: number;
  durationMs: number;
  ayahs: Ayah[];
}

// Keep a 120ms safety gap before the next ayah's start_ms so the opening syllable never bleeds in.
const BOUNDARY_GUARD_MS = 120;

export function chunkSurah(
  id: number,
  timings: Timing[],
  ayahs: Ayah[],
  size: ChunkSize = 'short',
  bridgeNext = false,
): Chunk[] {
  const cfg = CHUNK_SIZE_MAP[size] || CHUNK_SIZE_MAP.short;
  const result: Chunk[] = [];
  let i = 0;

  while (i < timings.length) {
    const start = i;
    let end = i;
    const first = timings[i];

    if (first.end_ms - first.start_ms < cfg.singleAyahThresholdMs) {
      while (
        end + 1 < timings.length &&
        end - start + 1 < cfg.maxAyahs &&
        timings[end + 1].end_ms - first.start_ms <= cfg.maxDurationMs
      ) {
        end++;
      }
    }

    const last = timings[end];
    const nextStart = timings[end + 1]?.start_ms;
    const crispEnd =
      nextStart !== undefined
        ? Math.min(last.end_ms, Math.max(first.start_ms + 250, nextStart - BOUNDARY_GUARD_MS))
        : last.end_ms;

    result.push({
      index: result.length,
      id: `${id}:${first.ayah}-${last.ayah}`,
      startAyah: first.ayah,
      endAyah: last.ayah,
      startMs: first.start_ms,
      endMs: crispEnd,
      durationMs: Math.max(250, crispEnd - first.start_ms),
      ayahs: ayahs.filter((a) => a.number >= first.ayah && a.number <= last.ayah),
    });

    if (end >= timings.length - 1) break;
    // When Rabt overlap (bridgeNext) is enabled, step back by 1 ayah when chunk has 2+ ayat
    // so consecutive chunks share their boundary ayah and chain naturally.
    i = bridgeNext && end > start ? end : end + 1;
  }

  return result;
}

export function findClosestChunkIndex(chunks: Chunk[], targetAyah: number): number {
  if (!chunks.length) return 0;
  const exact = chunks.findIndex((c) => targetAyah >= c.startAyah && targetAyah <= c.endAyah);
  if (exact >= 0) return exact;
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < chunks.length; i++) {
    const dist = Math.abs(chunks[i].startAyah - targetAyah);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}
