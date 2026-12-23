# HifzLoop — iOS & Android Store Release Checklist

Everything needed to take HifzLoop from this repository to **TestFlight / App Store** and **Google Play / Android Auto**.

---

## 1. Prerequisites & Accounts
- [ ] **Apple Developer Program** ($99 USD/year): enroll at [developer.apple.com](https://developer.apple.com/programs/).
- [ ] **Google Play Console** ($25 USD one-time): register at [play.google.com/console](https://play.google.com/console/).
- [ ] **Bundle / Application ID**: `com.hifzloop.app` (already configured in `capacitor.config.ts`).
- [ ] **App Store Icon**: `assets/icon-1024.png` (1024×1024 PNG, no alpha channel).

---

## 2. Apple CarPlay Audio Entitlement (Free, ~2–5 business days)
1. Once your Apple Developer account is active, request the **CarPlay Audio App** entitlement at [developer.apple.com/contact/carplay](https://developer.apple.com/contact/carplay/).
2. Explain briefly: *"HifzLoop is a hands-free Quran memorization audio app using Apple's CarPlay Audio templates (CPTabBarTemplate + CPNowPlayingTemplate) for safe eyes-free listening and active recall while driving."*
3. After approval, enable `com.apple.developer.carplay-audio` on your App ID in Certificates, Identifiers & Profiles.

---

## 3. iOS Build, CarPlay, Widgets & TestFlight (macOS + Xcode)
1. Clone this repo on a Mac and run:
   ```bash
   npm install
   npm run cap:ios
   ```
2. In Xcode (`ios/App/App.xcodeproj`):
   - Select your **Signing Team** and confirm Bundle Identifier `com.hifzloop.app`.
   - Add `assets/icon-1024.png` to `Assets.xcassets/AppIcon`.
   - Enable **Background Modes → Audio, AirPlay, and Picture in Picture**.
   - Add an **App Group** (`group.com.hifzloop.app`) shared between the main app and widget extension.
   - Add `native-extensions/ios/CarPlaySceneDelegate.swift` to the app target and register the CarPlay scene in `Info.plist`.
   - Add a **Widget Extension** target (with Live Activities enabled) and drop in `native-extensions/ios/HifzLoopWidgets.swift`.
3. Archive (**Product → Archive**) → **Distribute App → App Store Connect** → invite yourself on **TestFlight**.

---

## 4. Android Build, Android Auto, Glance Widget & Google Play
1. Run:
   ```bash
   npm install
   npm run cap:android
   ```
2. In Android Studio (`android/`):
   - Generate your release keystore (`Build → Generate Signed Bundle / APK → AAB`) and store it safely in 1Password.
   - Copy `native-extensions/android/automotive_app_desc.xml` to `android/app/src/main/res/xml/`.
   - Copy `native-extensions/android/HifzLoopMediaBrowserService.kt` and `HifzLoopWidget.kt` into `android/app/src/main/java/com/hifzloop/app/`.
   - Register `HifzLoopMediaBrowserService`, `automotive_app_desc`, and `HifzLoopWidgetReceiver` in `AndroidManifest.xml`.
3. Upload the signed `.aab` to **Google Play Console → Internal Testing**, then opt into the **Android Auto** form factor under **Release → Setup → Advanced settings → Form factors**.

---

## 5. Optional Cloud Sync (Supabase)
HifzLoop already ships with `src/services/cloudSync.ts` (local-first by default, zero broken login UI). When you're ready to enable cross-device sync:
1. Create a free Supabase project and a `hifz_progress` table (`user_id uuid primary key`, `payload jsonb`, `updated_at timestamptz`) with Row Level Security enabled.
2. Add environment variables before building:
   ```bash
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   ```

---

## 6. Store Listing & Review Notes
- **Privacy Policy & Attribution**: built into **Settings → Privacy & Audio Attribution** (local-first storage, zero ad tracking, credits MP3Quran.net, AlQuran.cloud, Islam Sobhi, and Ahmad Al-Nufais).
- **App Review Note**: mention that HifzLoop requires no sign-in, plays offline-cached Quran audio, and uses silence gaps intentionally for active recall memorization.
