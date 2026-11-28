# Hand-off notes (for the next Claude session / next PC)

_Written 2026-11-28 at the end of the first build session (built on a Windows work PC with no Node.js and no Mac)._

## Goal
Free App Store app, also usable on Windows desktop. It's a mind map for planning software structure, exportable to AI.
The owner has an Apple Developer account and **no Mac**. They want to test via TestFlight ASAP and publish soon after.
Requirements already agreed:
- neon, high-tech look with a smooth background (no grid)
- touch-first, with a bottom dock
- Xmind-style structure: auto-layout, nesting, folding, boundaries, summaries, markers
- phone ↔ desktop sharing with **no servers**, through a user-picked synced folder
- any AI can drive it using the user's own subscription

## What exists
| Path | Status |
|---|---|
| `app/index.html` | **Complete, tested in Chromium** (desktop + simulated phone width). All Tier 1–3 features exercised by an automated smoke test with no errors. |
| `ios/` | Swift sources + XcodeGen `project.yml` + icon. **Never compiled.** Expect possible small fixes on first CI build. |
| `.github/workflows/ios-testflight.yml` | **Never run.** Needs the secrets and variables listed in README. |
| `mcp/embedded-mcp.mjs` | **Never run** (no Node on the build PC). Zero-dependency stdio MCP server. |
| `PRIVACY.md`, `README.md` | Done. |

## Not yet verified (do these first)
1. `node mcp/embedded-mcp.mjs <tmpdir>` and send it `initialize` → `tools/list` → `tools/call add_topic`, then confirm `embedded.json` looks right and loads in the app.
2. Desktop folder sync: open `app/index.html` **directly in Chrome/Edge** (not a preview pane; those block storage). Share → Link a sync folder, edit, and check both files appear. Edit `embedded.json` by hand and confirm the app reloads it within about 3s.
3. Run the GitHub Actions workflow and fix any Swift / XcodeGen / signing errors.
4. On a device: folder linking with iCloud Drive and OneDrive, share sheet, copy, the PNG export path (`shareFile`), pinch zoom, long-press menus, double-tap.

## Architecture in one breath
- One HTML file, vanilla JS, no build step. State lives in localStorage `embedded.v1` (data model documented at the top of the `<script>`).
- Sync: `Sync` object. On desktop it uses the File System Access API with the directory handle kept in IndexedDB. On iOS, `window.webkit.messageHandlers.embedded` messages go to `MapViewController.swift`, which uses a security-scoped bookmark and NSFileCoordinator and polls every 3s. Merging happens per board, with the newest `updated` winning; board deletions are carried in `deleted[]`.
- AI: `exportMarkdown()` produces `embedded-for-ai.md`. The MCP server edits `embedded.json` directly and bumps `board.updated`, and the app picks that up through polling.
- Per-device preferences (theme, neon on/off, glow and ambience sliders) are in `S.prefs` / `S.theme` and are not synced.

## Open decisions for the owner
- Final **app name** and **bundle ID** (placeholder `com.example.embedded` in `ios/project.yml`; CI uses the `BUNDLE_ID` variable).
- Whether the repo is public (simplest way to host the privacy policy URL).
- App Store screenshots and description.
