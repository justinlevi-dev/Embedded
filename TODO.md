# Known gaps

## MCP server cannot set board layout or position topics

Found while building a 73-topic board through the MCP server (2026-11-29).

The server handles **content** well — topics, nesting, markers, tags, descriptions,
connections with their reasons, boundaries, summaries all went in cleanly. The board was
then unreadable: 73 topics in `logic` layout is a single tall column that fits to 32% zoom.

Two things the server cannot do:

1. **Change a board's layout.** `create_board` accepts `layout`, but nothing changes it afterwards.
2. **Position a topic.** There is no move tool, so `free` layout is unreachable for a board an AI built.

Both had to be done by editing `embedded.json` directly.

### Why it matters

Folder access is a supported route — the README lists it as one of the three ways an AI works
with Embedded. But editing the file directly skips what the server does for safety:

- the `.tmp` write plus atomic rename
- bumping `board.updated` and the top-level `updated`, so the open app notices at all
- `norm()` and the id-counter fixups
- marker-group and colour validation

Miss any of those and you get a board that silently fails to sync, or a file the app rejects.
The server exists so a client need not know those rules, and today it forces a client to break
them for an ordinary task.

The shape of it: **an AI can build you a map, then cannot make it readable.**

### Suggested tools

- `set_board_layout(board, layout)` — free / logic / mindmap
- `move_topic(board, id, x, y)`, plus a batched form for arranging a whole board
- `arrange_board(board, style)` — the valuable one. Sections left to right, each flowing its
  children downward and wrapping past about 12 rows, floating notes parked beside whatever
  links to them. That produced 4668x902 with zero overlapping cards where auto-layout gave a
  tall column.

`freeSpot()` in `app/index.html` already solves "where can this go without landing on
something" for new topics. An `arrange_board` should reuse that idea rather than growing a
second collision rule.

---

## Dragging a topic in an auto layout silently does nothing visible

Found by a first-time user of the app (2026-11-29): created a blank board, tried to drag a
nested topic, and it would not stay where it was dropped.

Working as designed, and that is the problem. A new blank board is `logic`. In `logic` and
`mindmap`, `autoLayout()` recomputes x and y for every topic on each refresh, so a dragged
position is overwritten immediately. The drag is interpreted as a reorder:

```js
if (b.layout !== 'free' && n.parent && heads.length === 1) reorderDrop(n, last);
```

`reorderDrop` sets `order` (and `side` on a mind-map root) and nothing else. If the drop does
not change the sibling order, the topic returns to precisely where it started and the app
gives **no feedback at all** — no toast, no cursor hint, no note in the View menu.

From the user's side it reads as a bug: "I dragged it and it won't stay."

### Suggested fix

A toast the first time a topic is dragged more than a few pixels on an auto-layout board,
once per board or once per device:

> Logic layout arranges topics for you. Switch to Free placement to position them yourself.

Cheap, and it turns a silent failure into an explanation. Worth considering a hint in the View
menu next to the layout choices as well, since that is where someone goes looking.

### Possibly also

A new blank board defaults to `logic`. That is a reasonable default for fast capture, but it
means the very first thing a new user tries — dragging a topic — appears broken. Worth
deciding whether `free` is the kinder default for a blank board, while templates keep `logic`
or `mindmap` because their structure benefits from auto-arrangement.

---

## Feature: vertical / horizontal orientation for Logic and Mind map

Requested 2026-11-29. Today the only way to get a top-down, org-chart shape is Free
placement, which means giving up auto-arrangement entirely. The two should be independent:
**layout** decides whether the app arranges topics, **orientation** decides which way the
tree grows.

Current behaviour is hard-coded to one orientation in `makeLayout()`:

```js
const subH = n => ...                     // subtree HEIGHT only
const place = (p, ks, dir) => {
  ...
  let y = p.y + ps.h/2 - total/2;         // children advance along Y
  k.x = dir > 0 ? p.x + ps.w + gapH(p)    // and offset along X by direction
                : p.x - gapH(p) - s.w;
}
```

So children always stack vertically and the tree always grows sideways. A wide board becomes
very tall, which is exactly what made the 73-topic BBG Operations board unusable until it was
hand-placed in Free.

### Shape of the change

Abstract the axis rather than writing a second layout. `place` and `subH` take a main axis and
a cross axis, and one implementation serves both orientations:

- `subH` becomes `subSize`, measuring along the stacking axis (height when horizontal, width
  when vertical)
- `place` advances along the stacking axis and offsets along the growth axis
- `gapV` / `gapH` swap roles with the orientation

### Everything else that assumes the current axis

Worth listing, because these are what will break quietly:

- `reorderDrop()` sorts siblings by `y` to work out the new order. Vertical orientation must
  sort by `x`.
- The mind-map side split is `L` / `R` around the root (`k.side`). Vertical orientation needs
  the same idea as top / bottom.
- `placeSummaries()` offsets the summary topic by +/-20 on `x` from the branch tip.
- The fold control's side hint: `f.classList.toggle('left', k.x < n.x)`.
- Tree-link routing picks a port side from `const horiz = gx > -6`, which should follow the
  orientation rather than infer it from the gap.

### Storage and UI

- New per-board field, e.g. `orientation: 'horizontal' | 'vertical'`, defaulting to
  `horizontal` so existing boards are unchanged.
- Two entries in the View menu beneath the layout choices, enabled only for Logic and Mind map.
- Include it in the MCP tools alongside `set_board_layout` (see the first item above), so an
  AI building a wide board can choose the shape that suits it.
