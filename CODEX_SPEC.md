# HifzLoop — Hands-Free Quran Memorization PWA & Drill Generator

Build a polished, production-quality iPhone Home-Screen PWA in `/workspace/quran-hifz-app/` AND a Phase 1 CLI drill-track generator script.

## 1. Existing Data Already Bundled in `public/data/`
- `public/data/catalog.json`:
  - `totalQuranAyahs: 6236`, `totalQuranPages: 604`
  - `reciters`:
    - `id: "253"`, `name: "Islam Sobhi"`, `server: "https://cdn.mp3quran.net/audio/islam-sobhi/r1/"`
    - `id: "259"`, `name: "Ahmad Al-Nufais"`, `server: "https://cdn.mp3quran.net/audio/ahmad-nufais/r1/"`
  - `playlistSurahIds`: Richard's 30 playlist surahs in Quran order: `[2, 8, 9, 10, 13, 15, 16, 17, 18, 20, 21, 24, 25, 26, 28, 29, 30, 31, 33, 34, 36, 44, 48, 50, 52, 53, 55, 57, 58, 72]`
  - `suwar`: all 114 surahs with `{ id, arabicName, englishName, englishTranslation, revelationType, numberOfAyahs, startPage, endPage, pages, inPlaylist, reciters: { islamSobhi, ahmadAlNufais } }`
- `public/data/surah-XXX.json` (for all 30 playlist surahs, zero-padded 3 digits like `surah-072.json`):
  - `{ surahId, ayahs: [{ number, arabic, english, page, juz }], timings: { "253": [{ ayah, start_ms, end_ms }], "259": [{ ayah, start_ms, end_ms }] } }`
  - For any non-playlist surah (if user toggles All 114), gracefully fetch live from `https://www.mp3quran.net/api/v3/ayat_timing?surah=${id}&read=${reciterId}` and `https://api.alquran.cloud/v1/surah/${id}/editions/quran-uthmani,en.sahih` on demand, while playlist surahs load instantly from local `./data/surah-XXX.json`.
- Audio URLs: `${reciter.server}${String(surahId).padStart(3, "0")}.mp3` (supports CORS `access-control-allow-origin: *`, byte ranges, and Cache API!).

## 2. Core PWA Requirements (React + TypeScript + Tailwind v4 + Vite)

### A. Visual & Mobile-First Design (iPhone / CarPlay Dark Mode)
- Default **ultra-clean high-contrast dark theme** (deep obsidian `#090D16`, rich emerald accent `#10B981`, warm gold highlight `#F59E0B`, crisp off-white Arabic text).
- Mobile-first layout sized cleanly for iPhone (375–430px wide) and desktop, with bottom navigation bar:
  1. **Drive / Hifz** (Zero-Friction Car Mode Player — default landing tab!)
  2. **Tracker** (30 Playlist Surahs + All 114 toggle, Whole Quran %, stage pills, chunk progress)
  3. **Offline** (One-tap Download Surah for Offline with Cache API + progress + storage indicator)
  4. **Settings** (Reciter switch Islam Sobhi / Ahmad Al-Nufais, Preset, Pause Multiplier, Playback Speed, Reset/Export progress)
- Proper iPhone PWA setup in `index.html` and `public/manifest.webmanifest`:
  - `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style="black-translucent"`, `theme-color="#090D16"`, viewport `viewport-fit=cover`.
  - Generate crisp SVG/PNG app icons (`public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png`) using a tiny Node/Python script or SVG-to-PNG so the manifest and Apple touch icon are real valid files.
  - Service Worker (`public/sw.js`) that caches the app shell + `/data/*.json` and serves cached surah MP3s from a dedicated `hifz-audio-v1` Cache Storage bucket so offline playback works seamlessly.

### B. Automatic Time-Based Chunking Engine (`src/engine/chunker.ts`)
- Takes a surah's ayah timings and automatically groups ayahs into optimal memorization chunks of **~15–25 seconds** respecting ayah boundaries:
  - If a single ayah is >= 18s (e.g., long ayat in Al-Baqarah), it becomes its own 1-ayah chunk.
  - Otherwise, combine consecutive ayahs until adding the next ayah would push duration past 25s (keeping 1–4 ayahs per chunk, minimum 1 ayah).
  - Each chunk has `{ index, id: "surahId:startAyah-endAyah", startAyah, endAyah, startMs, endMs, durationMs, ayahs: [...] }`.
  - Add small safety padding (e.g., 120ms end margin, clamped to next ayah or audio duration) so recitations never clip mid-word.

### C. Zero-Friction 5-Stage Hands-Free Audio Loop Engine (`src/engine/sessionEngine.ts`)
- Presets:
  - **Standard** (default): Listen ×3 → Recite Along ×2 → Shadow (ayah-by-ayah play + pause + confirm) ×2 → Independent Recall (chime + silence + confirm) ×1 → Cumulative Link (prev + current) ×2
  - **Quick Review**: Listen ×1 → Shadow ×1 → Independent Recall ×1 → Cumulative Link ×1
  - **Deep Hifz**: Listen ×5 → Recite Along ×3 → Shadow ×3 → Independent Recall ×2 → Cumulative Link ×3
- Pause Multiplier setting: `1.0×`, `1.2×` (default), `1.5×`.
- **iOS Background Audio Keep-Alive (CRITICAL!):**
  - Use a Web Audio API `AudioContext` to generate subtle, pleasant synthesized audio cues (soft warm bell/chime for phase transitions and "your turn to recite" cue) AND run an inaudible ultra-low-level keep-alive oscillator/silent buffer loop during silence/pause phases so iOS Safari does NOT suspend the PWA when the screen locks or in CarPlay!
  - Use a real `<audio crossorigin="anonymous">` element for MP3 playback (preferring cached Blob URL from Cache API when downloaded offline, else streaming directly from MP3Quran CDN).
  - Monitor `audio.currentTime` with a tight `requestAnimationFrame` / 50ms interval loop to stop precisely at `endMs / 1000` and transition seamlessly into the next repeat, pause, or stage.
- **Hands-Free CarPlay / Steering-Wheel Media Session (`navigator.mediaSession`):**
  - Dynamically update `MediaMetadata` (`title`: e.g., `"Al-Jinn · Ayah 1–3 · Shadow (1/2)"`, `artist`: `"Islam Sobhi — HifzLoop"`, `album`: `"Stage 3/5 · Chunk 1/10"`, artwork).
  - Wire `nexttrack` → **"Got it — Next chunk"** (marks current chunk mastered/progressed in SRS and advances immediately!).
  - Wire `previoustrack` → **"Repeat this chunk"** (restarts current chunk from Stage 1).
  - Wire `play` / `pause` → resume / pause session cleanly.
- **Car Mode UI:**
  - Giant, thumb-friendly, high-contrast buttons that require zero reading while driving:
    - Top bar: Surah selector + Reciter badge + Preset badge + Car Mode fullscreen toggle.
    - Center hero: Current Surah & Ayah range, Stage progress pills (1 Listen · 2 Along · 3 Shadow · 4 Recall · 5 Link), circular or wide live countdown bar (shows "LISTEN", "RECITE ALONG", "YOUR TURN — RECITE", "CONFIRM", "LINK"), and large Arabic Uthmani text (with optional English toggle).
    - Bottom giant controls:
      - Massive **Play / Pause** button
      - Big **Repeat Chunk** (left) and **Got It → Next** (right) buttons
      - Secondary **Skip Stage** button so he can jump straight to Shadow or Recall if he already knows the chunk.

### D. Automatic Spaced Repetition (SRS) & Session Queue (`src/engine/srs.ts`)
- Persist all chunk states and surah stages in `localStorage` (with clean JSON export/import).
- Each chunk tracks: `status: "new" | "learning" | "review" | "mastered"`, `ease`, `intervalDays`, `reps`, `lastReviewedAt`, `nextReviewAt`.
- When starting a session on a surah (or hitting **"Start Today's Hifz"** on the home screen):
  - Automatically queues due review chunks first (up to ~3 minutes of review) using the Quick Review stage flow, then seamlessly transitions into the next unmastered / new chunk using the chosen preset!
  - Clicking **"Got It → Next"** promotes the chunk (new → learning → review → mastered with increasing SRS intervals: 1d, 3d, 7d, 14d, 30d).
  - Clicking **"Repeat"** resets the chunk loop and keeps it in `learning`.

### E. Memorization Tracker View
- Shows **Whole Quran Progress Banner**:
  - Playlist coverage: 30 surahs, exact % by pages (out of 604) and by verses (out of 6,236).
  - Memorized / Mastered progress: live count & % of chunks mastered, verses mastered, pages mastered.
- Filter toggle: **My 30 Surahs** (default) vs **All 114 Surahs** + search box + stage filter.
- Each surah card displays:
  - Surah number, English + Arabic name, verse count, page count, offline badge.
  - Stage selector pill: `Audio-familiar` (default for his 30 playlist surahs), `In progress`, `Prayer-ready`.
  - Chunk mastery bar (e.g., `3 / 10 chunks mastered`).
  - One-tap **"Practice"** button that jumps straight into the Car Mode player for that surah!

### F. Offline Manager View
- Lists all 30 playlist surahs with one-tap **"Download"** / **"Downloaded ✓"** / **"Delete"** buttons.
- Uses `caches.open("hifz-audio-v1")` to fetch and store the MP3 from MP3Quran CDN, showing real download progress / file size and total offline cache size.
- Includes a **"Download Next 3 Surahs"** convenience button.

## 3. Phase 1 CLI Drill-Track Generator (`scripts/generate_drill_mp3.py`)
- Write a clean, self-contained Python 3 script using `ffmpeg` / `ffprobe` (already installed on this box) that takes:
  - `--surah 72` (default 72)
  - `--reciter 253` (default 253 = Islam Sobhi)
  - `--audio /workspace/quran-hifz-app/scripts/cache/072-islam-sobhi.mp3` (or downloads it if not provided)
  - `--preset standard` (standard / quick / deep)
  - `--pause-multiplier 1.2`
  - `--output "/workspace/quran-hifz-app/output/072 - Al-Jinn - Hifz Drill (Islam Sobhi).mp3"`
- Uses the exact same time-based chunking (~15–25s) from `public/data/surah-072.json`.
- Builds the full 5-stage drill audio with:
  - Exact ayah/chunk slicing via ffmpeg
  - Synthesized soft chime tones between phases (via ffmpeg `sine` filter)
  - Exact silence pauses (`1.2×` ayah/chunk duration via `anullsrc`)
  - **Embedded ID3v2 chapters** (one chapter per chunk, e.g., `Chunk 1: Ayah 1–3`, `Chunk 2: Ayah 4–6`, ...) using FFMETADATA1 so BookPlayer and VLC show clickable chunk chapters!
  - Proper ID3 tags (Title, Artist: Islam Sobhi, Album: HifzLoop Drills).
- **Run the script** to generate `/workspace/quran-hifz-app/output/072 - Al-Jinn - Hifz Drill (Islam Sobhi).mp3` and verify it with `ffprobe`.

## 4. Verification Requirements
Before finishing, you MUST:
1. Run `npm run build` and verify zero TypeScript and Vite build errors.
2. Run `python3 scripts/generate_drill_mp3.py ...` and verify `output/072 - Al-Jinn - Hifz Drill (Islam Sobhi).mp3` exists and `ffprobe` shows valid audio stream, duration, and chapter markers.
3. Make sure there are no broken asset paths or missing files in `dist/`.
