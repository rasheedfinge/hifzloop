import type { ChunkState, Progress, Status } from '../engine/srs';
import type { ChunkSize } from '../engine/chunker';

export interface CloudSyncStatus {
  configured: boolean;
  mode: 'local-only' | 'supabase-ready';
  label: string;
  detail: string;
  lastSyncedAt: string | null;
}

export interface HifzProfilePrefs {
  reciterId: string;
  chunkSize: ChunkSize;
  bridgeOverlap: boolean;
}

interface HifzProfileRow {
  user_id: string;
  reciter_id: string;
  chunk_size: ChunkSize;
  bridge_overlap: boolean;
  updated_at: string;
}

interface HifzSurahProgressRow {
  user_id: string;
  surah_number: number;
  stage: string;
  current_chunk: string;
  updated_at: string;
}

interface HifzChunkReviewRow {
  user_id: string;
  chunk_key: string;
  surah_number: number;
  next_review_at: string | null;
  interval_days: number;
  ease_factor: number;
  reps: number;
  updated_at: string;
}

export interface CloudSyncAdapter {
  getStatus(): CloudSyncStatus;
  pushProgress(
    userId: string,
    progress: Progress,
    prefs?: Partial<HifzProfilePrefs>,
    accessToken?: string,
  ): Promise<{ ok: boolean; syncedAt?: string; error?: string }>;
  pullProgress(
    userId: string,
    accessToken?: string,
  ): Promise<{ ok: boolean; progress?: Progress; prefs?: HifzProfilePrefs; error?: string }>;
}

const SYNC_TS_KEY = 'hifz-cloud-last-sync';

function envConfig() {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';
  return { url, anonKey, configured: Boolean(url && anonKey) };
}

function authHeaders(anonKey: string, accessToken?: string, upsert = false): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: anonKey,
    Authorization: `Bearer ${accessToken || anonKey}`,
  };
  if (upsert) {
    headers['Content-Type'] = 'application/json';
    headers.Prefer = 'resolution=merge-duplicates';
  }
  return headers;
}

function parseSurahNumber(key: string): number {
  const num = Number(key.split(':')[0]);
  return Number.isInteger(num) && num >= 1 && num <= 114 ? num : 1;
}

function statusFromReps(reps: number): Status {
  if (reps <= 0) return 'learning';
  if (reps === 1) return 'learning';
  if (reps === 2) return 'review';
  return 'mastered';
}

export function getCloudSyncStatus(): CloudSyncStatus {
  const { configured } = envConfig();
  const lastSyncedAt = localStorage.getItem(SYNC_TS_KEY);
  if (!configured) {
    return {
      configured: false,
      mode: 'local-only',
      label: 'Local-only storage',
      detail: 'Cloud sync coming soon — use Backup & Restore above to move progress across devices.',
      lastSyncedAt: null,
    };
  }
  return {
    configured: true,
    mode: 'supabase-ready',
    label: 'Cloud sync connected',
    detail: 'Progress syncs with your Supabase project when signed in.',
    lastSyncedAt,
  };
}

export const cloudSync: CloudSyncAdapter = {
  getStatus: getCloudSyncStatus,

  async pushProgress(userId: string, progress: Progress, prefs?: Partial<HifzProfilePrefs>, accessToken?: string) {
    const { url, anonKey, configured } = envConfig();
    if (!configured) {
      return { ok: false, error: 'Cloud sync is not configured yet.' };
    }
    try {
      const syncedAt = new Date().toISOString();
      const headers = authHeaders(anonKey, accessToken, true);

      // 1. Upsert hifz_profiles
      const profileRow: HifzProfileRow = {
        user_id: userId,
        reciter_id: prefs?.reciterId ?? (localStorage.getItem('hifz-reciter') || '253'),
        chunk_size: prefs?.chunkSize ?? ((localStorage.getItem('hifz-chunk-size') as ChunkSize) || 'short'),
        bridge_overlap: prefs?.bridgeOverlap ?? localStorage.getItem('hifz-bridge-next') === '1',
        updated_at: syncedAt,
      };
      const profileRes = await fetch(`${url}/rest/v1/hifz_profiles?on_conflict=user_id`, {
        method: 'POST',
        headers,
        body: JSON.stringify(profileRow),
      });
      if (!profileRes.ok) return { ok: false, error: `Profile sync failed (${profileRes.status})` };

      // 2. Upsert hifz_surah_progress (one row per surah present in stages)
      const surahMap = new Map<number, HifzSurahProgressRow>();
      for (const [chunkKey, stage] of Object.entries(progress.stages)) {
        const surahNumber = parseSurahNumber(chunkKey);
        surahMap.set(surahNumber, {
          user_id: userId,
          surah_number: surahNumber,
          stage,
          current_chunk: chunkKey,
          updated_at: syncedAt,
        });
      }
      const surahRows = Array.from(surahMap.values());
      if (surahRows.length > 0) {
        const surahRes = await fetch(`${url}/rest/v1/hifz_surah_progress?on_conflict=user_id,surah_number`, {
          method: 'POST',
          headers,
          body: JSON.stringify(surahRows),
        });
        if (!surahRes.ok) return { ok: false, error: `Surah progress sync failed (${surahRes.status})` };
      }

      // 3. Upsert hifz_chunk_reviews
      const chunkRows: HifzChunkReviewRow[] = Object.entries(progress.chunks).map(([chunkKey, state]) => ({
        user_id: userId,
        chunk_key: chunkKey,
        surah_number: parseSurahNumber(chunkKey),
        next_review_at: state.nextReviewAt,
        interval_days: state.intervalDays,
        ease_factor: state.ease,
        reps: state.reps,
        updated_at: syncedAt,
      }));
      if (chunkRows.length > 0) {
        const chunkRes = await fetch(`${url}/rest/v1/hifz_chunk_reviews?on_conflict=user_id,chunk_key`, {
          method: 'POST',
          headers,
          body: JSON.stringify(chunkRows),
        });
        if (!chunkRes.ok) return { ok: false, error: `Chunk review sync failed (${chunkRes.status})` };
      }

      localStorage.setItem(SYNC_TS_KEY, syncedAt);
      return { ok: true, syncedAt };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },

  async pullProgress(userId: string, accessToken?: string) {
    const { url, anonKey, configured } = envConfig();
    if (!configured) {
      return { ok: false, error: 'Cloud sync is not configured yet.' };
    }
    try {
      const headers = authHeaders(anonKey, accessToken, false);
      const q = encodeURIComponent(userId);
      const [profileRes, surahRes, chunkRes] = await Promise.all([
        fetch(`${url}/rest/v1/hifz_profiles?user_id=eq.${q}&select=reciter_id,chunk_size,bridge_overlap`, { headers }),
        fetch(`${url}/rest/v1/hifz_surah_progress?user_id=eq.${q}&select=surah_number,stage,current_chunk`, { headers }),
        fetch(`${url}/rest/v1/hifz_chunk_reviews?user_id=eq.${q}&select=chunk_key,surah_number,next_review_at,interval_days,ease_factor,reps,updated_at`, { headers }),
      ]);
      if (!profileRes.ok || !surahRes.ok || !chunkRes.ok) {
        return { ok: false, error: `Pull failed (${profileRes.status}/${surahRes.status}/${chunkRes.status})` };
      }

      const [profiles, surahs, chunks] = (await Promise.all([
        profileRes.json(),
        surahRes.json(),
        chunkRes.json(),
      ])) as [HifzProfileRow[], HifzSurahProgressRow[], HifzChunkReviewRow[]];

      const progress: Progress = { chunks: {}, stages: {} };
      for (const s of surahs) {
        if (s.current_chunk) {
          progress.stages[s.current_chunk] = s.stage;
        }
      }
      for (const c of chunks) {
        const state: ChunkState = {
          status: statusFromReps(c.reps),
          ease: c.ease_factor,
          intervalDays: c.interval_days,
          reps: c.reps,
          lastReviewedAt: c.updated_at,
          nextReviewAt: c.next_review_at,
        };
        progress.chunks[c.chunk_key] = state;
      }

      const p = profiles[0];
      const prefs: HifzProfilePrefs | undefined = p
        ? {
            reciterId: p.reciter_id,
            chunkSize: p.chunk_size,
            bridgeOverlap: p.bridge_overlap,
          }
        : undefined;

      return { ok: true, progress, prefs };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },
};
