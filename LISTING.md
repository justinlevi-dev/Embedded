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
- Export as PNG, SVG or Markdown, and back up every board to one file

Touch-first
Pinch to zoom, drag to nest, long-press for everything else. The same app on iPhone and iPad.

Free. No in-app purchases, no advertising, no upsell.
```
_2,613 characters._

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
things; the five that are text are the headings below, in their order, so a reviewer can
tick them off without reading prose. The sixth, the screen recording, is a file — see
**Screen recording for review** underneath.

Paste the block into **App Review Information → Notes** and resubmit, selecting the
**1.0.7** build rather than the rejected 1.0.3.

The rejection asked for information, not a fix, but reviewing the app against Apple's own
list of common issues turned up four things worth correcting before it goes back:

| Found | Guideline it touches | Done in |
|---|---|---|
| A web view that throws left a blank screen, indistinguishable from a crash | 2.1 App Completeness | Boot guard and recovery panel |
| No privacy policy link inside the app, only in App Store Connect | 5.1.1(i) | Help & support menu |
| No way to report a problem without a GitHub account and a browser | 1.5 Developer Information | "Report a problem…" |
| The description promised OneDrive sync, which iOS does not allow | 2.3 Accurate Metadata | Description and tutorial |

```
PURPOSE AND TARGET AUDIENCE

Embedded is an offline mind-mapping tool for planning software projects. The audience is developers and technical people who plan work before they build it.

The problem it solves: a mind map is normally a drawing. It is readable by the person who drew it and by nobody else - least of all by the AI coding assistants those people now use every day, so the plan and the work drift apart. Embedded stores a board as plain structured data and gives three ways to hand that structure to an assistant: copy the whole board to the clipboard as Markdown, keep a readable description of every board beside the data in a folder a coding agent can read, or connect the companion MCP server on a computer. The value is that the plan stays somewhere your tools can reach.

The app contains no AI of its own and sells no AI subscription.

SETTING UP AND REACHING THE MAIN FEATURES

No account, no sign-in, no demo credentials, no sample files. The app opens straight onto a working board with no setup at all.

There are two bars. The bottom bar holds the drawing actions; the top bar holds boards, search, layout and the sync/AI/export menu (the up-arrow icon).

- Add a topic: the + button in the bottom bar, or double-tap empty canvas. With a topic selected, + adds a child of it.
- Nest a topic: drag one topic onto another.
- Connect two topics: the link button in the bottom bar, then tap the two topics. Double-tap the connector to label it and record why it exists.
- Topic details (description, links, tags, priority P1-P3, status, markers): double-tap a topic.
- Outline view: the outline button in the bottom bar. An entire indented structure can be pasted into it.
- Status board: the columns button in the bottom bar, next to the outline button.
- Layout: the top bar's "View & layout" menu switches between mind map, left-to-right logic chart and free placement.
- Copy for AI: top bar, the up-arrow menu, "Copy this board for AI". This puts the whole board on the clipboard as Markdown.
- Export: the same menu - Image (PNG), Image (SVG), Markdown, Mermaid, or a backup of every board as one .json file.
- Optional folder sync: the same menu, "Link a sync folder...". This opens the iOS Files picker. Pick any folder you already sync and the app keeps its boards there as embedded.json. Nothing is synced until you pick a folder, and the app can only ever see the folder you picked. On iOS, use iCloud Drive - OneDrive's iOS app does not publish folders to the Files app, which the App Store description now states.
- Support, privacy policy and problem reporting: the same menu, under "Help & support". "How to use Embedded" opens the full guide in Safari, "Privacy policy" opens the policy, and "Report a problem..." assembles a report and shows you every character of it before you send it anywhere.

EXTERNAL SERVICES, TOOLS AND PLATFORMS

None. There are no data providers, no authentication services, no payment processors and no AI services. The app has no accounts, no servers and no analytics, and it makes no network requests of its own.

The interface is rendered with WKWebView, but every file it loads is bundled in the binary and loaded from disk. No remote URL is ever loaded into the web view: any http or https navigation is intercepted in decidePolicyFor and handed to Safari with UIApplication.open, so the only way the app reaches the network at all is the user tapping the Help link, which opens the public tutorial page in Safari outside the app.

Native iOS integrations used: UIDocumentPicker with security-scoped bookmarks for the optional sync folder, NSFileCoordinator for reading and writing it, UIActivityViewController for exporting images and files, UIPasteboard, and UIAlertController.

REGIONAL DIFFERENCES

None. The app functions identically in every region. There is no region-specific content, no region gating and no server to vary by region. The interface is English only.

REGULATED INDUSTRY AND THIRD-PARTY MATERIAL

Neither applies. The app is a general productivity tool and operates in no regulated industry. It contains no third-party content, no licensed material and no protected material - all content in the app is either written by the developer or created by the user on the device.

HANDLING FAILURE

The interface is a web view, and a web view that throws paints nothing - which would leave a reviewer looking at a blank screen with no way to tell a crash from a slow start. Build 1.0.7 adds a boot guard that runs before the app's own code: if the app has not reported itself running, or its startup throws, a recovery panel appears naming the error and offering Try again, Save a backup, Copy the details and Report a problem. The backup button reads local storage directly, so a user can rescue their work even when nothing else in the app is functioning. To see it, there is nothing to do - it only appears on failure.

Problems are recorded on the device in a twelve-entry log and shown in the report. The report contains the version, the device, how many boards and topics exist, and the recorded errors. It contains no titles, notes, tags, board names or folder paths, which is stated in the dialog that shows it.

ADDITIONAL

There are no accounts, so there is no registration, login or account deletion flow to demonstrate.

All user-generated content is local to the device. Nothing is published, shared to other users or transmitted anywhere, so there is no feed, no other users' content, and consequently no reporting or blocking mechanism to demonstrate.

The app is free with no in-app purchases, no advertising and no paid content.
```

### Screen recording for review

Apple wants one recording, captured on a physical device on the current iOS, starting
from launch and showing the typical flow. There is no login, no user-generated-content
feed and no paid content, so none of their three bullet cases apply — it just has to show
the app being used. Keep it under about two minutes.

Record with the iOS screen recorder (Control Centre), then attach the file in the
**App Review Information → Attachment** field, and say in the Notes that the recording is
attached.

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
