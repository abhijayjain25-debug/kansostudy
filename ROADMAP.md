# Kanso — Product Positioning & Commercial Feature Roadmap

## Why Users Would Pay for Kanso Over Regain / Cold Turkey / Freedom
1. **Fair Pricing Against Subscription Fatigue:** Sell a **one-time desktop license** (e.g., $19–$29 lifetime, or $9 student deal) instead of a mandatory recurring subscription.
2. **Privacy-First & Offline-Ready:** No forced Google/Apple login, zero telemetry, 100% local JSON state, built-in synthesized ambient audio.
3. **Calm, Editorial Craft:** Warm desk-lamp aesthetic (`#141210` obsidian + `#E5A952` amber + `Instrument Serif`) instead of stressful gamified red/green dashboards.
4. **Focus *Quality*, Not Just Clock Time:** Context-switch & blocked-attempt penalties reveal whether a 2-hour session was real deep work or fragmented tab-hopping.

## Included in v0.1 (This Build)
- Native **Tauri v2** Windows app (tiny binary, low RAM)
- **Sun-Dial focus timer** (`Deep Block`, `Pomodoro`, `Open Flow`) with drag/scroll duration selection
- Real **Windows foreground app tracker** & idle detection (`GetLastInputInfo`)
- Extensionless **browser URL reading** (Chrome, Edge, Firefox, Brave) via Windows UI Automation
- Non-activating **topmost translucent Shield overlay** aligned to blocked windows (`DwmGetWindowRect` + `SetWindowPos`)
- Automatic **SMTC media pausing** when a shield triggers
- **Blocklist & Allow-Only** modes + category Quick Packs + live **Running Apps Picker**
- Recurring **Study Rhythm** schedules (including overnight spans)
- **Study Ledger** (weekly chart, Focus Quality Score, top tracked apps, subject/syllabus chapter tracker, micro-journal)
- Offline **Web Audio ambient soundscape mixer** (Brown Noise, Window Rain, Desk Lamp Drone)
- System tray + close-to-tray + JSON backup export + License key slot

## High-Value Features to Add Next (v0.2 → v1.0 Commercial Launch)
1. **Smart YouTube Study-Channel Allowlist (`oEmbed`):** Automatically detect the channel/title of the playing video via YouTube's keyless `oEmbed` endpoint and let users whitelist lecture channels while blocking Shorts & entertainment.
2. **Watchdog Guard Process (`kanso-guard.exe`):** Optional companion binary registered with Windows Task Scheduler for unbreakable locked exam sessions.
3. **Monetization Wire-Up:** Validate `license_key` against Lemon Squeezy, Gumroad, or Paddle (with offline cryptographic signature caching so paying users never get locked out without Wi-Fi).
4. **Auto-Updater & Code Signing:** Tauri v2 signed updater + Windows EV/OV code signing (critical for eliminating SmartScreen warnings when selling directly!).
5. **Exam Countdown & Weekly Pace Planner:** Show days until each exam and auto-recommend daily minutes based on remaining chapters.
6. **Two-Way Calendar Time-Blocking:** Import Google/Outlook study blocks directly into `Rhythm` schedules.
7. **Post-Session Reflection Card & Burnout Guard:** Prompt a 1-line summary after every finished block and offer streak-freeze days so a missed Sunday doesn't kill motivation.
8. **Optional Cloud Add-On (Recurring Tier):** Cross-device phone sync + quiet co-study rooms ("library tables") for users who want multiplayer accountability.
