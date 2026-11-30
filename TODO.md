# TODO

## Done

- **MCP server could not set layout or position topics.** Added `set_board_layout`,
  `move_topic` and `arrange_board`, so a client no longer has to edit `embedded.json`
  directly and skip the atomic write, the updated-timestamp bump and the validation.
- **Dragging a topic in an auto layout failed silently.** A toast now explains it once per
  device and points at Free placement.
- **Layout and orientation were fused.** Logic and Mind map can now grow sideways or
  downward, so a top-down shape no longer costs you auto-arrangement.
- **Board view (kanban).** Columns over the status markers, drag a card to change status.
- **Mermaid export**, so a map can live in a README or a pull request.
- **Links on a topic**, pointing at the file, repo path or issue it describes.
- **`check_drift`**, comparing a board against a project folder by name.

## Deferred on purpose

### One file per board instead of a single embedded.json

Worth doing, deliberately not done yet.

Every board sharing `embedded.json` is what makes the OneDrive conflict risk bite: two
devices editing *different* boards still write the same file. Per-board files would remove
that collision entirely and make git diffs readable.

It is deferred because it changes the sync format, which means a migration and a matching
change in the iOS app. Shipping that while an iOS build is in App Store review would mean
a desktop release that the phone cannot read. Do it when the sync risk actually bites, or
alongside a planned iOS release, not before.

## On main but not in any release

**1.1.0** is built and tested on `main` but not yet tagged or released, at the user's
request: it is to ship to Windows and TestFlight together once the PIN lock has been tried
on a real iPhone. It holds three things found on 2026-11-29 after the resubmission:

- two devices linked to one folder now converge whichever writes first (a device that
  holds more than the sync file writes it back) - `tools/sync-converge-test.js`
- the zoom-out floor follows the board, so any board fits any screen -
  `tools/zoom-fit-test.js`
- an optional 4-digit PIN lock, all in the page, no native permission -
  `tools/lock-test.js`

1.0.7 (tag `v1.0.7`) is the build currently with Apple, Waiting for Review. Whether to
swap 1.1.0 into that review or submit it as an update afterwards is the user's call.

1.0.7 was the build
for the App Store resubmission: 1.0.3 came back under guideline 2.1 asking for
information, and going through Apple's list of common issues before answering turned
up real ones. `LISTING.md` has the notes to paste and the recording shot list.

Shipped in 1.0.7: `56a8d27` the boot guard and recovery panel, in-app privacy policy
and "Report a problem"; `88e96c1` the dock fitted to phone widths (it overhung both
edges of every iPhone), recovery routed through the iOS share sheet, paths scrubbed
from reports; plus the privacy policy brought in line with all of it.

Shipped in 1.0.6: `2dd3aaf` selection emphasis, `70d9ed7` the outline indent fix.
Shipped in 1.0.5: `dc6af28` long lines detour around topics rather than cutting a
diagonal through them, `8599ff1` no bend position can make a line double back.

Tried and dropped on the way to the selection work: a mirrored ripple travelling
outward from a selected connector, built as the path stroked wide with a hole
masked down its centre. It renders, but the gradient that fades its ends paints
black on first build and only appears once something re-touches it - a stale
rasterisation in Chromium, not a bug in the markup. Flow replaced it.

## Carried to the next iOS build

`app/index.html` is shared, so the board view, orientation, links and Mermaid export are
already in the iOS code path. They reach phones whenever the next iOS build is made; there
is nothing to port. MCP tooling is desktop-only by nature, since iOS cannot run a local
MCP server at all.

## Native menu items that exist only behind Alt

The desktop shell hides the native menu bar (`autoHideMenuBar`) so it does not sit on top
of the app's own header. Pressing Alt reveals File / Edit / View / Help, but nobody will
guess that. *Check for updates* was moved into the app's own menu already; the rest was not.

Audit of what is actually stranded:

| Native menu item | Reachable in the app? |
|---|---|
| Undo, Redo | Yes, in the dock |
| Cut, Copy, Paste, Select all | Yes, Chromium handles these in text fields regardless |
| Zoom in / out / reset | Effectively, the canvas has its own zoom control |
| Check for updates | Yes, added to the share menu |
| **Full screen** | **No** |
| **About (version)** | **No** |
| **Project page** | **No** |
| Reload, Toggle DevTools | No, and that is fine - developer tools |
| Quit | No, the window close button does it |

### Suggested approach

Keep the hidden native menu rather than removing it. It costs nothing, and it is what makes
F11, Ctrl+R and the clipboard accelerators work, and what a screen reader can navigate.
The rule should be that **nothing lives only there**.

So add to the app's share menu, under Help and desktop-only:

- **Full screen** (note F11 beside it, which already works through the hidden menu)
- **About Embedded**, showing the version - the native About dialog can carry a
  *Project page* button, which saves a separate menu row

That needs `fullscreen()` and `about()` on the preload bridge, two `ipcMain` handlers, and
the existing About dialog pulled out of `buildMenu` into a function both menus call.
Small and self-contained; it was scoped but deliberately not built yet.
## Smaller things noticed

- The board view's **No status** column fills with branch headings (`Team`, `Settings`)
  as well as real work. Showing everything is the honest default, but a filter for
  'topics with no children' might make it more useful. Worth a look once it has had some use.
