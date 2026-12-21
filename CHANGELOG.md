# Changelog

All notable changes to OpenPawBot are documented here.

## 1.1.0 — 2026-12-21

### Added
- **Electron desktop shell** (`electron/`): the app now runs as a native-feeling
  desktop app. The main process spawns the local harness server on a free port,
  shows a loading state until the chat UI is ready, keeps a single-instance lock,
  persists window size/position across restarts, and shuts the server down
  gracefully on quit.
- **Installers** via electron-builder: Windows NSIS installer (primary target,
  desktop + start-menu shortcuts, custom install dir), macOS dmg and Linux
  AppImage configs for completeness.
- **Original app icon** — paw-print tile generated programmatically by
  `scripts/make-icons.mjs` (sharp + png-to-ico); no copied or copyrighted assets.
- **Developer workflow**: `npm run dev` / `pnpm dev` runs server + Vite + Electron
  together; `npm run dist` produces the installer for the current platform.
- **CI releases**: `.github/workflows/release.yml` builds the Windows installer
  (plus dmg/AppImage) on `v*` tag pushes and attaches them to a GitHub Release,
  so the real `.exe` can be downloaded without a Windows machine.

### Fixed
- Sidebar quick actions **Pin/Unpin**, **Mark unread**, **Delete bot** and
  **Delete channel** now actually perform their actions (previously the menu
  items opened nothing — the event was never handled in `App.jsx`).

### Notes
- `GEMINI_API_KEY` stays `.env`-only / Settings-only; no secrets are committed.
- Building the Windows installer requires Windows (or the provided CI workflow).
