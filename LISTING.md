# App Store listing — copy and paste

Every field below is within Apple's limit; counts are shown so you can see the headroom
if you want to edit. Paste into **App Store Connect → your app → 1.0 Prepare for Submission**.

---

## Name  _(30 max)_

```
Embedded — Mind Map
```
_19 characters._ Already reserved. The name under the icon on the home screen stays
**Embedded** — that comes from `CFBundleDisplayName` and is a separate thing.

## Subtitle  _(30 max)_

```
Plan software, hand it to AI
```
_28 characters._

## Promotional text  _(170 max — editable later without review)_

```
Map what you are building, then let any AI you already pay for read and edit it. No accounts, no servers, no subscription. Your maps stay on your device.
```
_151 characters._

## Keywords  _(100 max, comma separated, no spaces after commas)_

```
mindmap,outline,brainstorm,diagram,flowchart,planning,architecture,developer,notes,offline,sync,ai
```
_98 characters._ Deliberately avoids repeating words already in the name and subtitle,
since Apple indexes those separately.

## Description  _(4,000 max)_

```
Embedded is a mind map for planning software.

Topics nest to show what is part of what. Connections cut across that structure to show what calls, reads from or depends on what else. Together they capture the shape of a system in a way a list of tasks never does.

Built to hand to AI
Any AI you already pay for can read your map and edit it. Copy a board as structured Markdown and paste it into any chat app, point a coding agent at your sync folder, or connect the included MCP server and let it edit your boards directly while you watch the changes appear.

Your maps stay yours
No accounts. No servers. No subscription. No analytics. Nothing is uploaded, because there is nowhere to upload it to. Your maps live on your device.

Sync without a service
Link a folder you already sync — iCloud Drive, OneDrive, anything in Files — and your devices share the same boards through it. You are not trusting a new company with your work.

Made for planning real systems
• Auto-layout as a mind map or a left-to-right logic chart, or place topics freely
• Fold branches to collapse detail you are not working on
• Priority, status and flag markers: P1 to P3, to do, in progress, done, blocked, risk, question, security, decision, idea
• Tags, colours and per-branch colouring
• Boundaries to outline a subsystem, summaries to say what a group of topics adds up to
• An outline view you can paste a whole indented structure into
• Search across titles, descriptions and tags
• Export as PNG, SVG or Markdown, and back up every board to a single file

Touch-first
Pinch to zoom, drag to nest, long-press for everything else. It works the same on iPhone and iPad.

Free, with no in-app purchases and no advertising.
```
_About 1,750 characters._

## URLs

| Field | Value |
|---|---|
| Support URL | `https://github.com/justinlevi-dev/Embedded` |
| Marketing URL _(optional)_ | `https://justinlevi-dev.github.io/Embedded/tutorial.html` |
| Privacy Policy URL | `https://justinlevi-dev.github.io/Embedded/` |

## Category

Primary **Productivity**. Secondary **Developer Tools** _(optional)_.

## Age rating

Answer every question "None". That gives **4+**.

## App Privacy

**Data Not Collected.** The app has no servers, no analytics and no accounts, which is
what `PRIVACY.md` states.

---

## App Review Information → Notes

Paste this. It heads off the one guideline this app plausibly trips over — 4.2, minimum
functionality, which exists to catch repackaged websites.

```
Embedded is an offline mind-mapping tool for planning software projects.

No account or sign-in is needed, so no demo credentials are required.

The interface is rendered with WKWebView, but the entire app is bundled in the binary and runs fully offline — no remote URL is ever loaded, and the app makes no network requests of its own. It uses native iOS integrations throughout: the Files picker with security-scoped bookmarks for the optional sync folder, NSFileCoordinator for reading and writing it, the iOS share sheet for exporting images, the system clipboard, and native alerts.

Optional folder sync is always initiated by the user through the Files picker. The app has no servers and collects no data.
```

---

## Screenshots

In `store-screenshots/`, already at the exact sizes App Store Connect requires.
Regenerate any time with `tools/screenshots.js`.

| File | Size | Shows |
|---|---|---|
| `ipad-13-1-map.png` | 2752×2064 | The whole board: nesting, cross-links, boundary, summary |
| `ipad-13-2-details.png` | 2752×2064 | A topic open: markers, colours, description, relationships |
| `ipad-13-3-outline.png` | 2752×2064 | Outline view |
| `ipad-13-4-ai.png` | 2752×2064 | Sync, AI and export menu |
| `iphone-69-*.png` | 1320×2868 | The same four, framed for a phone |

Upload order matters — the first one is what people see in search results, so lead with
the map. Three to five per device is plenty.

> iPad shots are **landscape**, which App Store Connect accepts. A wide mind map in a
> portrait frame shrinks to a band with dead space above and below.
