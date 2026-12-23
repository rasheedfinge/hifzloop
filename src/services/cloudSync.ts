import type { Progress } from '../engine/srs';

export interface CloudSyncStatus {
  configured: boolean;
  mode: 'local-only' | 'supabase-ready';
  label: string;
  detail: string;
  lastSyncedAt: string | null;
}

export interface CloudSyncAdapter {
  getStatus(): CloudSyncStatus;
  pushProgress(userId: string, progress: Progress): Promise<{ ok: boolean; syncedAt?: string; error?: string }>;
  pullProgress(userId: string): Promise<{ ok: boolean; progress?: Progress; error?: string }>;
}

const SYNC_TS_KEY = 'hifz-cloud-last-sync';

function envConfig() {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';
  return { url, anonKey, configured: Boolean(url && anonKey) };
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

  async pushProgress(userId: string, progress: Progress) {
    const { url, anonKey, configured } = envConfig();
    if (!configured) {
      return { ok: false, error: 'Cloud sync is not configured yet.' };
    }
    try {
      const syncedAt = new Date().toISOString();
      const res = await fetch(`${url}/rest/v1/hifz_progress?on_conflict=user_id`, {
        method: 'POST',
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify({ user_id: userId, payload: progress, updated_at: syncedAt }),
      });
      if (!res.ok) return { ok: false, error: `Sync failed (${res.status})` };
      localStorage.setItem(SYNC_TS_KEY, syncedAt);
      return { ok: true, syncedAt };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },

  async pullProgress(userId: string) {
    const { url, anonKey, configured } = envConfig();
    if (!configured) {
      return { ok: false, error: 'Cloud sync is not configured yet.' };
    }
    try {
      const res = await fetch(
        `${url}/rest/v1/hifz_progress?user_id=eq.${encodeURIComponent(userId)}&select=payload`,
        {
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${anonKey}`,
          },
        },
      );
      if (!res.ok) return { ok: false, error: `Pull failed (${res.status})` };
      const rows = (await res.json()) as { payload?: Progress }[];
      return { ok: true, progress: rows[0]?.payload };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },
};
