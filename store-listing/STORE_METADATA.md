# HifzLoop — App Store & Google Play Store Metadata

> Ready-to-paste store listing copy, compliance answers, and in-car entitlement declarations for **HifzLoop** (`com.hifzloop.app`).
> All character limits have been verified programmatically.

---

## 1. Apple App Store (App Store Connect)

- **App Name** (`29/30` chars):
  `HifzLoop — Quran Memorization`
- **Subtitle** (`29/30` chars):
  `Hands-Free Ayah Loop & Review`
- **Primary Category:** Education
- **Secondary Category:** Lifestyle
- **Age Rating:** 4+ (All answers "None" — no objectionable content, no ads, no unrestricted web access)
- **Bundle ID:** `com.hifzloop.app`
- **Support URL:** `https://rasheedfinge.github.io/hifzloop/support.html`
- **Marketing URL:** `https://rasheedfinge.github.io/hifzloop/`
- **Privacy Policy URL:** `https://rasheedfinge.github.io/hifzloop/privacy.html`

### Promotional Text (`157/170` chars)
```
Turn your daily drive into real Quran memorization. 5-stage cue-fading loops, silence gaps for active recall, Car Mode, offline audio, and spaced repetition.
```

### Keywords (`98/100` chars — comma-separated, no spaces)
```
quran,hifz,memorization,memorize,ayah,surah,carplay,audio,loop,islam,recitation,offline,review,srs
```

### Full Description (Apple App Store)
```
Turn passive Quran listening into lasting hifz — completely hands-free.

Listening to a reciter on your commute builds familiarity, yet the moment the audio stops, verses often fade. HifzLoop solves this using five evidence-based memory mechanisms built into a calm, distraction-free audio loop player designed for driving, walking, and daily review.

HOW THE 5-STAGE LOOP WORKS
Instead of repeating passively, HifzLoop fades the reciter out step by step so your brain actively retrieves every ayah:
• Stage 1 — Listen: Hear the ayah chunk clearly to lock in pronunciation and rhythm.
• Stage 2 — Along: Recite together with the reciter to build fluency.
• Stage 3 — Shadow: Hear the chunk, then echo it out loud in the guided silence gap.
• Stage 4 — Recall: Receive a short opening prompt, then recite the full chunk solo before checking.
• Stage 5 — Link (Rabt): Chain the chunk into the next section so you never blank between verses in prayer.

BUILT FOR THE ROAD
• Car Mode: Oversized, high-contrast controls for Play/Pause, Repeat Chunk, Skip Stage, and Lock In & Advance.
• CarPlay & Steering-Wheel Controls: Seamless Now Playing metadata, hardware track-button skips, and clean pause/resume around Maps navigation and phone calls.
• Offline Audio Downloads: Download surahs in Settings so your hifz never buffers on the highway or in tunnels.

CUSTOMIZE YOUR PACE
• Flexible Chunk Lengths: Choose Short (2–3 ayat), Medium (4–5 ayat), Long (6–8 ayat), or Extended (10 ayat) — sliced cleanly from ayah timestamps with crisp endings.
• Bridge +1 (Rabt Overlap): Optionally overlap consecutive chunks by 1 ayah so your natural recitation flow connects seamlessly across the whole surah.
• Beloved Reciters: Switch between Islam Sobhi and Ahmad Al-Nufais (Hafs A'n Assem).

NEVER LOSE WHAT YOU MEMORIZE
• Smart Spaced Repetition: Tap Lock In & Advance when a chunk feels solid, and HifzLoop schedules it back right before it fades (1, 3, 7, 14, and 30 days).
• Whole-Quran Progress Tracker: See your memorized surahs, pages, and verses at a glance.
• Private by Design: Local-first storage, JSON backup & restore, zero ads, and zero third-party tracking.
```

### App Privacy Label (App Store Connect)
- **Do you or your third-party partners collect data from this app?** → **No, we do not collect data from this app** → Displays **"Data Not Collected"** badge on the App Store.
- *Notes for Reviewer:* All memorization progress, review schedules, preferences, and downloaded audio files are stored strictly locally on the user's device. No account is required, and no analytics or advertising SDKs are included. Audio files are fetched directly from MP3Quran.net's public CDN.

### Apple CarPlay Audio Entitlement Request Justification
*(Paste into Apple Developer → Contact Us / CarPlay Entitlement Request form for `com.apple.developer.carplay-audio`)*
```
HifzLoop is a dedicated hands-free Quran audio memorization and spaced-repetition audio player designed specifically for commuters who memorize and review Quranic recitations while driving. The app uses Apple's standard CarPlay Audio framework (CPTabBarTemplate, CPListTemplate, and CPNowPlayingTemplate) to provide drivers with safe, eyes-free access to their active memorization queue, due audio reviews, and offline surah library. On the CarPlay Now Playing screen, HifzLoop displays the current surah, ayah span, and loop stage, and maps steering-wheel media controls and custom Now Playing buttons to repeat the current audio chunk, advance to the next cue-fading stage, or mark a chunk as reviewed—eliminating any need to touch the iPhone while driving. Audio playback integrates with AVAudioSession to pause cleanly during navigation prompts or phone calls and resume from the start of the current ayah.
```

---

## 2. Google Play Store (Google Play Console)

- **App Title** (`29/30` chars):
  `HifzLoop — Quran Memorization`
- **Short Description** (`77/80` chars):
  `Hands-free Quran memorization with 5-stage looping, Car Mode & spaced review.`
- **Category:** Education
- **Privacy Policy URL:** `https://rasheedfinge.github.io/hifzloop/privacy.html`
- **App Website / Support URL:** `https://rasheedfinge.github.io/hifzloop/support.html`
- **Feature Graphic:** `store-listing/google-play-feature-graphic.png` (exact `1024 × 500` px)
- **Phone Screenshots:** `store-listing/screenshots/01-*.png` through `05-*.png` (exact `1290 × 2796` px)

### Full Description (Google Play)
```
Turn your daily commute into real, lasting Quran memorization — hands-free.

Listening to Quran recitations in the car feels familiar, but without active recall, verses often slip away as soon as the audio stops. HifzLoop guides you through five cue-fading audio stages with built-in silence gaps so you gradually move from listening to reciting solo from memory.

KEY FEATURES
• 5-Stage Cue-Fading Loop: Progress naturally through Listen, Along, Shadow, Recall, and Link (Rabt) stages.
• Built for Driving: One-tap Car Mode with oversized buttons, Bluetooth & steering-wheel media controls, and Android Auto media support.
• Offline Surah Library: Download MP3 recitations directly to your device for zero-buffer playback anywhere.
• Customizable Chunk Lengths: Practice in Short (2–3 ayat), Medium (4–5 ayat), Long (6–8 ayat), or Extended (10 ayat) chunks, with crisp ayah endings.
• Bridge +1 (Rabt Overlap): Overlap consecutive chunks by 1 ayah so your recitation chains smoothly from verse to verse.
• Smart Spaced Repetition: Lock in chunks to bring them back right before they fade (1, 3, 7, 14, and 30 days).
• Whole-Quran Tracker: Track your progress across surahs, pages, and verses.
• Featured Reciters: Islam Sobhi and Ahmad Al-Nufais (Hafs A'n Assem).
• Private & Ad-Free: Local-first storage, JSON backup/restore, zero ads, and zero third-party analytics.
```

### Google Play Data Safety Questionnaire Answers
- **Does your app collect or share any of the required user data types?** → **No**
- **Is all of the user data collected by your app encrypted in transit?** → N/A (no user data collected; all CDN audio & font requests use HTTPS)
- **Do you provide a way for users to request that their data is deleted?** → N/A (no server-side user data collected; users can clear local storage or uninstall at any time)
- **Summary shown on Play Store:** *"No data shared with third parties · No data collected"*

### Content Rating Notes (IARC)
- **Category:** Reference, News, or Educational
- **Violence / Sexuality / Language / Controlled Substances / Gambling / User-Generated Content:** All **No**
- **Expected Rating:** Everyone (ESRB) / PEGI 3 / ACB G (Australia)

### Android Auto Media App Declaration Notes
- Declare `com.google.android.gms.car.application` in `AndroidManifest.xml` referencing `@xml/automotive_app_desc` (`<uses name="media"/>`).
- Implements `MediaBrowserServiceCompat` / Media3 `MediaLibraryService` (see `native-extensions/android-auto/`) exposing three browse roots: **Continue Today's Hifz**, **Due for Review**, and **My Surahs**.
- Supports standard `PlaybackStateCompat` actions (`ACTION_PLAY`, `ACTION_PAUSE`, `ACTION_SKIP_TO_NEXT`, `ACTION_SKIP_TO_PREVIOUS`) plus custom actions for **Repeat Chunk** and **Lock In & Advance**, with proper `AudioManager` audio-focus ducking/pausing for navigation prompts and calls.
