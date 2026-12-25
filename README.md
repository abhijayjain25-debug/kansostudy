# Kanso

A calm, local-first study tracker and distraction blocker for Windows — built with **Tauri v2 (Rust + React + TypeScript + Tailwind v4)**.

- **Live Landing & Setup Guide:** `website/` (zero-build static site, ready for 1-click Vercel deployment via `vercel.json`)
- **Desktop App:** `src/` + `src-tauri/`

## Key Features
- **Horizon Focus Timer** — Timer (with custom durations `1–360 min`), Stopwatch, Pomodoro, ambient audio mixer (Brown Noise, Window Rain, Midnight Drone), static/animated/custom wallpapers, optional live stats panel.
- **Smart App & Website Blocking** — Auto-scans installed Windows apps with real `.exe` icons, monitors foreground browsers via Win32 UI Automation, and pops a sleek non-stealing Shield overlay.
- **YouTube Study Mode** — 3 independent toggles: Block Shorts, Block Homepage, and Study Mode (only whitelisted channels via keyless live YouTube channel search + `oEmbed` check).
- **Winter Basecamp & System Training** — Daily quests, weekly EXP boosts, 12 achievements, syllabus importer (`.txt`/`.md`/`.csv`), minimalist workout tracker, and upload-ready original companion slots.
- **100% Local-First** — All progress saves atomically to `%LOCALAPPDATA%\Kanso\data.json`. No account, no telemetry, no cloud bill.

## Development

```bash
npm install
npm run tauri dev
```

### Build Windows Installer (`.exe`)
```bash
npx tauri build --bundles nsis
```

## Deploy Website to Vercel
1. Push this repo to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new), import `kansostudy`, and click **Deploy**.
3. `vercel.json` automatically serves the `website/` folder with zero build steps.
