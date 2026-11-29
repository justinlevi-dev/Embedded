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

## Carried to the next iOS build

`app/index.html` is shared, so the board view, orientation, links and Mermaid export are
already in the iOS code path. They reach phones whenever the next iOS build is made; there
is nothing to port. MCP tooling is desktop-only by nature, since iOS cannot run a local
MCP server at all.

## Smaller things noticed

- The board view's **No status** column fills with branch headings (`Team`, `Settings`)
  as well as real work. Showing everything is the honest default, but a filter for
  'topics with no children' might make it more useful. Worth a look once it has had some use.
