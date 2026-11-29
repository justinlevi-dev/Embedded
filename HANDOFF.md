# Hand-off notes (for the next Claude session / next PC)

_Written 2026-11-28 (first build session: Windows work PC, no Node.js, no Mac)._
_Updated 2026-11-28 (second session: home Windows PC with Node.js and git; repo created, MCP server verified)._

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
| `mcp/embedded-mcp.mjs` | **Verified.** Zero-dependency stdio MCP server; 84-check smoke test passed (all 11 tools, validation errors, atomic writes, restart persistence). |
| `PRIVACY.md`, `README.md`, `RELEASE.md` | Done. `RELEASE.md` is the full App Store walkthrough. |

## Verified in session 2
- **MCP server works.** 84/84 checks: `initialize` / `tools/list` / all 11 tools, board resolution by id *and* name, outline nesting, marker group exclusivity, summaries, cycle and sibling rejection, atomic `.tmp`→rename writes, and state surviving a server restart. `embedded.json` comes out as `format:"embedded", version:3` with sane `updated` timestamps.
- **Native bridge contract matches.** All 8 `cmd:` messages the page sends (`ready`, `linkFolder`, `unlink`, `write`, `copy`, `share`, `shareFile`, `theme`) have Swift cases, and all 4 callbacks Swift invokes (`linked`, `external`, `unlinked`, `toast`) exist on `window.EmbeddedNative` (app/index.html:1679).
- **App icon passes Apple's rules:** 1024×1024, 8-bit RGB, **no alpha channel**, no `tRNS`. Asset catalogs are valid JSON.
- **Swift reviewed by eye** — no obvious compile blockers. Security-scoped bookmarks use `options: []` (correct for iOS; `.withSecurityScope` is macOS-only), `var url` is needed for `removeAllCachedResourceValues()`, and `WeakHandler` correctly breaks the `WKUserContentController` retain cycle.
- **Repo initialized** on the home PC, bundle ID set to `com.embeddedapp.embedded`.

## Not yet verified (do these next)
1. Desktop folder sync: open `app/index.html` **directly in Chrome/Edge** (not a preview pane; those block storage). Share → Link a sync folder, edit, and check both files appear. Edit `embedded.json` by hand and confirm the app reloads it within about 3s.
2. Run the GitHub Actions workflow and fix any Swift / XcodeGen / signing errors. **The iOS target has still never been compiled.**
3. On a device: folder linking with iCloud Drive and OneDrive, share sheet, copy, the PNG export path (`shareFile`), pinch zoom, long-press menus, double-tap.
4. Cosmetic, device-only: `preferredStatusBarStyle` on a `UIViewControllerRepresentable` child is usually ignored by SwiftUI's hosting controller, so the `theme` message may not actually restyle the status bar. Check on hardware before spending time on it.

## Architecture in one breath
- One HTML file, vanilla JS, no build step. State lives in localStorage `embedded.v1` (data model documented at the top of the `<script>`).
- Sync: `Sync` object. On desktop it uses the File System Access API with the directory handle kept in IndexedDB. On iOS, `window.webkit.messageHandlers.embedded` messages go to `MapViewController.swift`, which uses a security-scoped bookmark and NSFileCoordinator and polls every 3s. Merging happens per board, with the newest `updated` winning; board deletions are carried in `deleted[]`.
- AI: `exportMarkdown()` produces `embedded-for-ai.md`. The MCP server edits `embedded.json` directly and bumps `board.updated`, and the app picks that up through polling.
- Per-device preferences (theme, neon on/off, glow and ambience sliders) are in `S.prefs` / `S.theme` and are not synced.

## Decided
- **Bundle ID: `com.embeddedapp.embedded`** — set in `ios/project.yml`; must match the `BUNDLE_ID` repo variable in CI.
- **Repo is public** — free macOS Actions minutes, and `PRIVACY.md` renders at a URL Apple accepts.

## Still open for the owner
- Final **App Store name** (must be globally unique; `CFBundleDisplayName` can stay `Embedded` regardless). See `RELEASE.md` → Naming.
- **iPhone-only or iPhone+iPad for 1.0?** `TARGETED_DEVICE_FAMILY` is `"1,2"`, which obliges 13" iPad screenshots. Dropping to `"1"` removes that requirement.
- App Store screenshots and description.
