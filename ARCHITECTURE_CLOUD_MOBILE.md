# Kanso — Cloud Storage, Mobile App & Commercial Feature Guide

## 1. How Data Will Be Stored When You Sell This to Thousands of Users

Keep a **local-first, cloud-synced** architecture (fast, works offline, cheap to host!):

| Layer | Recommended Stack | What Lives Here | Approx Cost |
|---|---|---|---|
| **On-Device (Offline-First)** | `%LOCALAPPDATA%\Kanso\data.json` (later **SQLite** via `rusqlite`) | Instant timer state, blocklists, schedules, app-usage logs, workouts, cached icons, custom wallpapers | \$0 |
| **Auth** | **Supabase Auth** or **Clerk** | Google / Apple / Email login, JWT sessions (encrypted on PC via Windows DPAPI) | Free up to 50K MAU |
| **Cloud Database** | **Supabase (Postgres)** with Row-Level Security (`user_id = auth.uid()`) | Profile, XP/level, Frost Crystals, lifetime focus totals, subjects/syllabus, workouts, completed sessions, weekly goals, schedules, synced blocklists | Free tier → ~\$25/mo at thousands of users |
| **Real-Time Live Mirror** | **Supabase Realtime** or **Cloudflare Durable Objects (WebSocket)** | Mirrors active focus sessions live between PC ↔ Phone (like Regain's `fg_live/ws`) | Pennies per 100K messages |
| **User Uploads (Custom Art)** | **Cloudflare R2** (S3-compatible, zero egress fees) | Custom companion images & focus backgrounds synced across devices | ~\$0.015/GB/mo |
| **Payments & Licenses** | **Paddle** / **Lemon Squeezy** / **RevenueCat** (for mobile stores) | Handles global GST/VAT/taxes automatically + one-time desktop license keys + optional mobile/cloud Pro tier | ~5% per sale |

### Why Sync Should Use Delta Versioning
- Keep a monotonically increasing `updated_at` / `version` on every synced table.
- Desktop and phone always write **locally first**, then push an outbox queue when online.
- Syncing pulls only rows where `version > last_synced_version` (keeps bandwidth & database bills tiny!).
- Never store raw app-window titles on your servers — only aggregated minutes (`app_name`, `focus_secs`) so you can proudly advertise **privacy-first**.

---

## 2. Building the Companion Mobile App (Android + iOS)

Best stack for a solo/indie founder: **React Native (Expo)** + **shared TypeScript models** from Kanso desktop — connects to the exact same **Supabase + Realtime WebSocket** backend!

- **Android Blocking (Real Native Power):**
  - `UsageStatsManager` — tracks foreground app usage & screen time
  - `AccessibilityService` — detects active app / Chrome URL / YouTube Shorts (shows a native overlay shield!)
  - Foreground service + `BootReceiver` so schedules stay protected
- **iOS Blocking (Apple's Official API):**
  - **`FamilyControls`** + **`ManagedSettings`** + **`DeviceActivity`** frameworks (Screen Time API) — officially approved by Apple for focus blockers (requires Apple's Family Controls entitlement request).
- **Important Monetization Note:** If you sell **original characters** (*Kuro*, *Yuki*, *Sora*) rather than copyrighted anime IP (*Naruto*, *Gojo*, *Sung Jinwoo*), you can sell freely on Steam, your own site, Google Play, and the App Store without DMCA/trademark risk!

---

## 3. High-Impact Features Worth Adding Next
1. **Mock Test Lab & Error Log** (like your Winter Arc `Mock lab`): record mock scores (JEE/CLAT/NEET/SAT/college), track trendline graphs, tag weak chapters, and schedule auto-repair quests.
2. **Exam Countdown & Auto-Daily-Pace**: set an exam date + remaining chapters → Kanso calculates *"Study 2h 15m/day to finish 7 days early"*.
3. **Co-Study Rooms ("Winter Library Tables")**: quiet live rooms where friends/students see each other's active timer & companion (huge viral growth lever!).
4. **Watchdog Guard (`kanso-guard.exe`)**: optional companion process for truly unbreakable locked exam sessions.
5. **Companion Evolution Paths**: unlock upgraded outfits/auras for *Kuro*, *Yuki*, and *Sora* at Lv. 5, 10, 20, and 30!
6. **Smart Break Recovery & Streak Freeze**: spend Frost Crystals on a 1-day Streak Freeze so life emergencies never kill a 40-day streak.
7. **2-Way Google / Notion Calendar Sync**: turn calendar study blocks into automatic `Schedules`.
8. **Code Signing + Auto-Updater**: Tauri v2 signed updater + Windows code signing cert so customers never see SmartScreen warnings.
