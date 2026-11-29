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
Most mind map apps rent you their AI. Embedded adds none. It makes your map readable and editable by the AI you already pay for. No account, no servers.
```
_152 characters._

## Keywords  _(100 max, comma separated, no spaces after commas)_

```
mindmap,outline,brainstorm,diagram,flowchart,planning,architecture,developer,notes,offline,sync,ai
```
_98 characters._ Deliberately avoids repeating words already in the name and subtitle,
since Apple indexes those separately.

## Description  _(4,000 max)_

```
Most mind map apps are drawings. Embedded is a structure that AI can read and change.

WHAT MAKES IT DIFFERENT

No AI inside, and no AI subscription
Embedded has no built-in assistant and never asks you to pay for tokens. It does the opposite: it makes your map legible to whatever AI you already use, so your plan lives somewhere your tools can reach instead of in a picture only you can read.

Three ways to hand a map over
- Copy for AI puts the whole board on the clipboard as structured Markdown. Paste it into any chat app.
- Point a coding agent at your sync folder. The app keeps a readable description of every board beside the data, so an agent can read the plan and edit it directly.
- Connect the included MCP server and an assistant gets real tools - create boards, add topics, nest them, draw connections, set priorities - and the changes appear in the open app within seconds.

No account, no servers, no subscription
There is no sign-up, because there is nothing to sign up to. No analytics, no advertising, no tracking. Nothing is uploaded, because there is nowhere to upload it. Your maps live on your device.

Sync without trusting anyone new
Link a folder you already sync - iCloud Drive, OneDrive, anything that appears in Files - and your devices share the same boards through it. You are not handing your plans to another company.

Connections that mean something
Nesting says what is part of what. Connections cut across that: this calls that, this reads from that, this is blocked by that. Each one carries a label and a note on why it exists, which is the part a plain outline always loses.

Built for software, not shopping lists
- Auto-layout as a mind map or a left-to-right logic chart, or place topics freely
- Markers that match how software actually gets built: P1 to P3, to do, in progress, done, blocked, and risk, question, security, decision, idea
- Boundaries to outline a subsystem, summaries to say what a group of topics adds up to
- Fold branches, tag topics, colour whole branches
- An outline view you can paste an entire indented structure into
- Search across titles, descriptions and tags
- Export as PNG, SVG or Markdown, and back up every board to one file

Touch-first
Pinch to zoom, drag to nest, long-press for everything else. The same app on iPhone and iPad.

Free. No in-app purchases, no advertising, no upsell.
```
_2,367 characters._

## Fields on the **App Information** page, not the version page

These live in the left sidebar under **General → App Information**, which is why they are
easy to miss while filling in the version page.

**Subtitle** — paste the subtitle from above.

**Privacy Policy URL**
```
https://justinlevi-dev.github.io/Embedded/
```

**Content Rights** — answer **No**; the app contains no third-party content.

## Copyright  _(version page, General Information, near the bottom)_

```
2026 Justin Harris
```
Apple's format is the year the rights were obtained followed by the owner. Do **not** type
a © symbol — App Store Connect adds one.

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
| `iphone-69-*.png` | 1320×2868 | The same four, framed for a phone — **6.9" slot only** |
| `iphone-67-*.png` | 1290×2796 | Identical shots at the size **both 6.9" and 6.7" accept** |

> **If App Store Connect says the iPhone dimensions are wrong**, you are uploading into a
> slot that does not take 1320×2868. That size is valid only for 6.9". Use the
> `iphone-67-*` files instead — 1290×2796 is accepted by both 6.9" and 6.7", so it fits
> whichever slot the page is showing you.

Upload order matters — the first one is what people see in search results, so lead with
the map. Three to five per device is plenty.

> iPad shots are **landscape**, which App Store Connect accepts. A wide mind map in a
> portrait frame shrinks to a band with dead space above and below.
