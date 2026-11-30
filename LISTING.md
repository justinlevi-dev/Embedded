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
- On a computer, connect the companion MCP server - a free download from the project's GitHub page - and an assistant gets real tools: create boards, add topics, nest them, draw connections, set priorities. The changes appear in the open app within seconds.

No account, no servers, no subscription
There is no sign-up, because there is nothing to sign up to. No analytics, no advertising, no tracking. Nothing is uploaded, because there is nowhere to upload it. Your maps live on your device, and if anything ever goes wrong the app can still save them out before you reload it.

Sync without trusting anyone new
Link a folder you already sync and your devices share the same boards through it, as one ordinary file. You are not handing your plans to another company. On iPhone and iPad, use iCloud Drive: OneDrive's iOS app does not publish its folders to the Files app, so they cannot be picked there.

Connections that mean something
Nesting says what is part of what. Connections cut across that: this calls that, this reads from that, this is blocked by that. Each one carries a label and a note on why it exists, which is the part a plain outline always loses.

Built for software, not shopping lists
- Auto-layout as a mind map or a left-to-right logic chart, or place topics freely
- Markers that match how software actually gets built: P1 to P3, to do, in progress, done, blocked, and risk, question, security, decision, idea
- Boundaries to outline a subsystem, summaries to say what a group of topics adds up to
- Fold branches, tag topics, colour whole branches
- An outline view you can paste an entire indented structure into
- Search across titles, descriptions and tags
- An optional 4-digit PIN on the app, so a phone woken in a pocket cannot rearrange a board
- Export as PNG, SVG or Markdown, and back up every board to one file

Touch-first
Pinch to zoom, drag to nest, long-press for everything else. The same app on iPhone and iPad.

Free. No in-app purchases, no advertising, no upsell.
```
_2,705 characters._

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

Rewritten after the 2.1 "Information Needed" rejection of 2026-11-29. Apple listed six
things, and the block answers them under Apple's own numbers so a reviewer can tick them
off. Item 1 is the screen recording: replace `PASTE-LINK-HERE` with a link to it, or with
the word "attached" if App Store Connect offers you an attachment field — see
**Screen recording for review** underneath.

Paste the block into **App Review Information → Notes** and resubmit, selecting the
**1.1.0** build rather than the rejected 1.0.3.

The rejection asked for information, not a fix, but reviewing the app against Apple's own
list of common issues turned up four things worth correcting before it goes back:

| Found | Guideline it touches | Done in |
|---|---|---|
| A web view that throws left a blank screen, indistinguishable from a crash | 2.1 App Completeness | Boot guard and recovery panel |
| No privacy policy link inside the app, only in App Store Connect | 5.1.1(i) | Help & support menu |
| No way to report a problem without a GitHub account and a browser | 1.5 Developer Information | "Report a problem…" |
| The description promised OneDrive sync, which iOS does not allow | 2.3 Accurate Metadata | Description and tutorial |

```
Numbered to match the six items in your message of 29 November.

1. SCREEN RECORDING
Captured on a physical iPhone running the current iOS, starting from launch: PASTE-LINK-HERE

2. PURPOSE AND AUDIENCE
Embedded is an offline mind-mapping app for planning software projects, for developers and technical people who plan work before building it.
The problem it solves: a mind map is normally a drawing only its author can read, so the plan drifts away from the work - and from the AI coding assistants those people now use. Embedded stores a board as structured data and can hand it to any assistant: "Copy this board for AI" puts the whole board on the clipboard as Markdown, and an optional sync folder keeps a readable copy beside the data. The app contains no AI of its own and sells nothing.

3. SETUP AND MAIN FEATURES
No account, sign-in, credentials or sample files. The app opens on a ready-made welcome board.
Bottom bar: drawing actions. Top bar: boards, search, layout, and the up-arrow menu (sync, AI, export, help).
- Add a topic: + in the bottom bar, or double-tap empty canvas.
- Nest: drag one topic onto another.
- Connect: link button in the bottom bar, then tap two topics. Double-tap the line to label it.
- Topic details (description, links, tags, priority, status): double-tap a topic.
- Outline and status-board views: the two buttons left of the link button.
- Layout: "View & layout" in the top bar - mind map, logic chart or free placement.
- Copy for AI, and export as PNG, SVG, Markdown, Mermaid or a backup file: up-arrow menu.
- Optional sync: up-arrow menu, "Link a sync folder...". This opens the Files picker; choose a folder in iCloud Drive. Nothing syncs until a folder is chosen, and the app can only see that folder.
- Optional PIN lock: up-arrow menu, "Set a PIN...". Off by default, so the app opens straight to the board. It is a 4-digit PIN kept on the device; no Face ID, no permission prompt.
- Help & support: up-arrow menu - the guide, the privacy policy, and "Report a problem...".

4. EXTERNAL SERVICES
None. No data providers, authentication services, payment processors, AI services, analytics or servers. The app makes no network requests of its own.
The interface is rendered in WKWebView from files bundled in the binary. No remote content is ever loaded into it: any http(s) navigation is intercepted and opened in Safari instead, which happens only when the user taps the guide, the privacy policy or the issue link.
Native integrations: UIDocumentPicker with security-scoped bookmarks, NSFileCoordinator, UIActivityViewController, UIPasteboard, UIAlertController.

5. REGIONAL DIFFERENCES
None. The app functions identically in every region. English only.

6. REGULATED INDUSTRY / THIRD-PARTY MATERIAL
Neither applies. It is a general productivity tool, and all content is written by the developer or created by the user on the device.

NOT APPLICABLE TO THIS APP
- No accounts, so no registration, login or account deletion flow.
- User content never leaves the device and is never shown to other users, so there is nothing to report or block.
- Free: no in-app purchases, subscriptions, advertising or paid content.

IF THE APP FAILS TO START
A recovery screen appears instead of a blank one, offering Try again, Save a backup, Copy the details and Report a problem. Errors are logged on the device only. A report contains the version, device and counts - never board content - and is shown in full before the user sends it anywhere.
```
_3,490 bytes of Apple's 4,000. The limit is in bytes, not characters, so the block is plain ASCII - no curly quotes, no dashes wider than a hyphen._

### Screen recording for review

Apple wants one recording, captured on a physical device on the current iOS, starting
from launch and showing the typical flow. There is no login, no user-generated-content
feed and no paid content, so none of their three bullet cases apply — it just has to show
the app being used. Keep it under about two minutes.

Record with the iOS screen recorder (Control Centre), then attach the file in the
**App Review Information → Attachment** field, and say in the Notes that the recording is
attached.

Confirmed on 2026-11-29 with a 288 MB, 3 min 8 s recording (Apple sets no length limit):

- The Attachment field exists, directly under Notes, and took a file that size.
- **The extension must be lowercase.** The iPhone names recordings `.MP4`, and the field
  refuses that with "file type isn't supported" although it lists mp4. Rename to `.mp4`.
- After choosing the file it shows *Processing* for several minutes. Stay on the page.
- **Save stays greyed out for an attachment alone.** Change any other field on the page
  (add and remove a space in Notes) and Save wakes up.

Shot list, in order:

1. **The home screen**, then tap the Embedded icon — Apple asks for the launch itself.
2. **The board that opens**: pinch to zoom and drag to pan, so the canvas is obviously live.
3. **Add a topic**: tap + in the bottom bar, type a title.
4. **Nest it**: drag it onto another topic and let the layout settle.
5. **Open its details**: double-tap the topic, add a description, set a priority and a
   status marker, close the panel.
6. **Draw a connection**: tap the link button in the bottom bar, tap two topics, then
   double-tap the new connector and give it a label.
7. **Outline view**: open it from the bottom bar, show the same structure as a list, close it.
8. **Layout switch**: the top bar's View & layout menu, mind map → logic chart, so the
   auto-layout is visible.
9. **Copy for AI**: the up-arrow menu in the top bar → Copy this board for AI. This is the
   feature the listing leads on, so it is worth the three seconds.
10. **Export**: the same menu → Image (PNG), show the share sheet, cancel.
11. **Help & support**: scroll the same menu to the bottom and rest on it for two seconds,
    so the guide, the privacy policy and "Report a problem" are legible. This is the
    cheapest way to answer three of the reviewer's questions without a word of narration.

Do **not** record the sync-folder picker on an iPad linked to OneDrive — that is the one
flow that does not currently work there (OneDrive publishes no folder provider), and there
is no reason to put it in front of a reviewer. If you want to show sync at all, use
iCloud Drive.

---

## Screenshots

In `store-screenshots/`. Regenerate with `tools/screenshots.js`.

| File | Size | Slot |
|---|---|---|
| `iphone-dyn-1206-*.png` | 1206×2622 | **iPhone with Dynamic Island (medium display)** |
| `iphone-dyn-1179-*.png` | 1179×2556 | the same slot's other accepted size |
| `ipad-13-*.png` | 2752×2064 | iPad 13" display, landscape |

Four shots each: the whole board, a topic's details, the outline, and the AI menu.
Upload the map first — it is the thumbnail shown in search results.

> **Read the sizes off the page, do not trust a remembered list.** App Store Connect has
> dropped the old 6.5"/6.7"/6.9" naming for "iPhone with Dynamic Island (medium display)",
> and with it the old sizes: 1242×2688, 1284×2778, 1290×2796 and 1320×2868 are **all
> rejected** now. The grey line under the drop zone lists exactly what that slot accepts,
> and the iPad tab lists its own. Check there first — it is faster than guessing, as this
> project proved twice.

> Apple scales one set down to smaller devices automatically, so a single iPhone set and a
> single iPad set is enough.

---

## Header and Search Results  _(creative assets, iOS 27 and later)_

On the version page, the **Header and Search Results** tab beside *App Previews and
Screenshots*. Both are optional. In `store-art/`:

| File | Size | Slot | Art safe area |
|---|---|---|---|
| `header-3840x1646.png` | 3840x1646, 21:9 | **Header** - top of the product page | 1646x661 at (1097, 493) |
| `search-3840x2560.png` | 3840x2560, 3:2 | **Search Results** - the card in App Store search | 2168x1030 at (836, 765) |

PNG, no alpha channel. Sizes and safe areas are from Apple's *Creative assets
specifications* page as read on 2026-11-29; re-read it before regenerating, for the same
reason as the screenshots.

Regenerate with:

```
cd desktop && ./node_modules/.bin/electron ../tools/store-art.js
python ../tools/store-art-check.py
```

The second command strips the alpha channel, verifies the size, and writes a `-proof.png`
with the safe area drawn on it. Both images are the real app drawing the demo board; the
search image adds one line of text, "Mind maps your AI can read", inside the safe area.
After uploading, use the page's **Preview** button to see how the icon and title sit over
the header.
