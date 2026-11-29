#!/usr/bin/env node
/**
 * Embedded MCP server — lets any MCP-capable AI client (Claude Desktop, Claude Code, Codex CLI, Cursor,
 * VS Code Copilot, …) read and edit your maps using the user's own AI subscription.
 *
 * Zero dependencies. Speaks MCP over stdio (newline-delimited JSON-RPC 2.0).
 * It edits <sync folder>/embedded.json — the same file the Embedded app (desktop + iOS) syncs with,
 * so changes appear in the open app within a few seconds.
 *
 * Usage:  node embedded-mcp.mjs "<path to your Embedded sync folder>"
 *    or   EMBEDDED_DIR="<folder>" node embedded-mcp.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const DIR = process.env.EMBEDDED_DIR || process.argv[2];
if (!DIR) { console.error('Usage: node embedded-mcp.mjs <sync-folder>'); process.exit(1); }
const FILE = path.join(DIR, 'embedded.json');

const PALETTE = ['ink','cyan','blue','violet','magenta','pink','red','orange','yellow','lime','green','aqua','graphite'];
const EDGE_CYCLE = ['magenta','lime','orange','violet','aqua','pink','yellow','cyan','green','blue'];
const MARKERS = ['p1','p2','p3','todo','doing','done','blocked','risk','question','security','decision','idea'];
const MK_GROUP = k => ['p1','p2','p3'].includes(k) ? 'priority' : ['todo','doing','done','blocked'].includes(k) ? 'status' : 'flag';
const MK_TEXT = {p1:'P1 high priority',p2:'P2 medium priority',p3:'P3 low priority',todo:'to do',doing:'in progress',done:'done',blocked:'blocked',
  risk:'risk',question:'open question',security:'security-sensitive',decision:'decision needed',idea:'idea / nice-to-have'};

/* ---------------- file access ---------------- */
function load() {
  try {
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    d.boards ||= []; d.deleted ||= []; return d;
  } catch (e) {
    if (e.code === 'ENOENT') return { format: 'embedded', version: 3, deleted: [], boards: [] };
    throw new Error(`Could not read ${FILE}: ${e.message}`);
  }
}
function save(d) {
  fs.mkdirSync(DIR, { recursive: true });
  d.updated = Date.now();
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(d, null, 1));
  fs.renameSync(tmp, FILE);
}
const num = id => +String(id).slice(1) || 0;
function newBoard(name, layout = 'logic') {
  return { id: 'b_' + Math.random().toString(36).slice(2, 10), name, created: Date.now(), updated: Date.now(), v: 3, layout, orientation: 'horizontal',
    nodeStyle: 'card', branchColors: true, nextNode: 1, nextEdge: 1, nextSum: 1, view: { x: null, y: null, k: 1 }, nodes: [], edges: [], summaries: [] };
}
function norm(b) {
  b.nodes ||= []; b.edges ||= []; b.summaries ||= [];
  b.nextNode = Math.max(b.nextNode || 1, ...b.nodes.map(n => num(n.id) + 1));
  b.nextEdge = Math.max(b.nextEdge || 1, ...b.edges.map(e => num(e.id) + 1));
  b.nextSum = Math.max(b.nextSum || 1, ...b.summaries.map(s => num(s.id) + 1));
  for (const n of b.nodes) { n.markers ||= []; n.tags ||= []; n.title ||= ''; n.description ||= ''; }
  return b;
}
function pickBoard(d, ref, { create = false } = {}) {
  let b;
  if (ref) b = d.boards.find(x => x.id === ref) || d.boards.find(x => (x.name || '').toLowerCase() === String(ref).toLowerCase());
  else b = [...d.boards].sort((a, c) => (c.updated || 0) - (a.updated || 0))[0];
  if (!b && create) { b = newBoard(ref || 'AI board'); d.boards.push(b); }
  if (!b) throw new Error(ref ? `No board named or with id "${ref}". Use list_boards.` : 'No boards yet. Use create_board.');
  return norm(b);
}
const node = (b, id) => { const n = b.nodes.find(x => x.id === id); if (!n) throw new Error(`No topic ${id} on board "${b.name}"`); return n; };
const kids = (b, id) => b.nodes.filter(n => n.parent === id).sort((a, c) => (a.order ?? 0) - (c.order ?? 0) || num(a.id) - num(c.id));
const descendants = (b, id) => { const out = []; const w = x => { for (const k of kids(b, x)) { out.push(k.id); w(k.id); } }; w(id); return out; };
const touch = b => { b.updated = Date.now(); };
function checkMarkers(list) { for (const m of list || []) if (!MARKERS.includes(m)) throw new Error(`Unknown marker "${m}". Valid: ${MARKERS.join(', ')}`); }
function setMarkers(n, list) {
  checkMarkers(list); const out = [];
  for (const m of list) { const g = MK_GROUP(m); if (g !== 'flag') for (let i = out.length - 1; i >= 0; i--) if (MK_GROUP(out[i]) === g) out.splice(i, 1); if (!out.includes(m)) out.push(m); }
  n.markers = out.sort((a, c) => MARKERS.indexOf(a) - MARKERS.indexOf(c));
}
function createTopic(b, { title, parent = null, description = '', color = null, markers = [], tags = [], floating = false }) {
  if (parent) node(b, parent);
  if (color && !PALETTE.includes(color)) throw new Error(`Unknown colour "${color}". Valid: ${PALETTE.join(', ')}`);
  const p = parent ? node(b, parent) : null;
  const sib = parent ? kids(b, parent) : [];
  const maxY = b.nodes.length ? Math.max(...b.nodes.map(n => n.y || 0)) : 0;
  const n = { id: 'n' + b.nextNode++, title: String(title || ''), description: String(description || ''), color, parent,
    order: sib.length ? Math.max(...sib.map(s => s.order ?? 0)) + 1 : 0, collapsed: false, markers: [], tags: (tags || []).map(String),
    floating: !!floating, boundary: null,
    x: p ? (p.x || 0) + 220 : 0, y: p ? (p.y || 0) + sib.length * 44 : maxY + 120 };
  setMarkers(n, markers || []);
  b.nodes.push(n); return n;
}
function parseOutline(text) {
  const items = [];
  for (const raw of String(text).replace(/\r/g, '').split('\n')) {
    if (!raw.trim()) continue;
    const ind = raw.match(/^[\t ]*/)[0].replace(/\t/g, '    ').length;
    items.push({ ind, title: raw.trim().replace(/^([-*+•]|\d+[.)]|#+)\s+/, '') });
  }
  const st = []; for (const it of items) { while (st.length && it.ind < st[st.length - 1]) st.pop(); if (!st.length || it.ind > st[st.length - 1]) st.push(it.ind); it.level = st.length - 1; }
  return items;
}

/* ---------------- markdown view (what the AI reads) ---------------- */
function boardMarkdown(b) {
  const N = new Map(b.nodes.map(n => [n.id, n])), t = n => n.title || (n.summary ? 'Summary' : 'Untitled');
  const nm = id => `${id} "${t(N.get(id) || {})}"`, mk = n => n.markers?.length ? ` [${n.markers.map(m => MK_TEXT[m]).join(', ')}]` : '';
  const L = [`# Board: ${b.name} (id ${b.id}, layout ${b.layout})`, '', '## Hierarchy', ''];
  const seen = new Set();
  const walk = (n, d) => { if (seen.has(n.id)) return; seen.add(n.id);
    L.push(`${'  '.repeat(d)}- ${nm(n.id)}${mk(n)}${n.tags?.length ? ' #' + n.tags.join(' #') : ''}${n.boundary ? ` — boundary “${n.boundary.label}”` : ''}`);
    for (const k of kids(b, n.id)) walk(k, d + 1);
    for (const s of b.summaries.filter(s => s.parent === n.id)) { const sn = N.get(s.node); if (sn && !seen.has(sn.id)) { seen.add(sn.id); L.push(`${'  '.repeat(d + 1)}- Σ ${nm(sn.id)} summarizes ${s.members.join(', ')}`); } } };
  b.nodes.filter(n => !n.parent && !n.summary && !n.floating).sort((a, c) => num(a.id) - num(c.id)).forEach(r => walk(r, 0));
  const edges = b.edges.filter(e => N.has(e.from) && N.has(e.to));
  if (edges.length) { L.push('', '## Connections', ''); for (const e of edges) L.push(`- ${e.id}: ${nm(e.from)} ${e.direction === 'both' ? '↔' : e.direction === 'none' ? '—' : '→'} ${nm(e.to)}${e.label ? ` [${e.label}]` : ''}${e.description ? ` — ${e.description.replace(/\n/g, ' ')}` : ''}`); }
  const withDesc = b.nodes.filter(n => n.description?.trim());
  if (withDesc.length) { L.push('', '## Topic details', ''); for (const n of withDesc) L.push(`### ${nm(n.id)}`, '', n.description.trim(), ''); }
  const notes = b.nodes.filter(n => n.floating);
  if (notes.length) { L.push('', '## Floating notes', ''); for (const n of notes) L.push(`- ${nm(n.id)}${n.description ? ': ' + n.description.replace(/\n/g, ' ') : ''}`); }
  return L.join('\n');
}

/* ---------------- tools ---------------- */
const S = (type, description, extra = {}) => ({ type, description, ...extra });
const boardArg = { board: S('string', 'Board id or exact name. Omit to use the most recently edited board.') };
const TOOLS = [
  { name: 'list_boards', description: 'List all Embedded boards (id, name, counts, last edit).', inputSchema: { type: 'object', properties: {} },
    run: () => { const d = load(); return d.boards.map(b => ({ id: b.id, name: b.name, layout: b.layout, topics: (b.nodes || []).length, connections: (b.edges || []).length, updated: new Date(b.updated || 0).toISOString() })); } },
  { name: 'read_board', description: 'Read a board as structured Markdown: hierarchy, markers, connections, details. Use this before editing.', inputSchema: { type: 'object', properties: { ...boardArg } },
    run: a => boardMarkdown(pickBoard(load(), a.board)) },
  { name: 'create_board', description: 'Create a new board.', inputSchema: { type: 'object', required: ['name'], properties: { name: S('string', 'Board name'), layout: S('string', 'Layout', { enum: ['logic', 'mindmap', 'free'] }) } },
    run: a => { const d = load(); const b = newBoard(a.name, a.layout || 'logic'); d.boards.push(b); save(d); return { id: b.id, name: b.name }; } },
  { name: 'add_topic', description: 'Add a topic (node). Give parent to nest it under another topic; omit for a new top-level topic.',
    inputSchema: { type: 'object', required: ['title'], properties: { ...boardArg, title: S('string', 'Short title'), parent: S('string', 'Parent topic id, e.g. n3'),
      description: S('string', 'Details: intent, behaviour, requirements (Markdown ok)'), markers: S('array', 'Markers', { items: { type: 'string', enum: MARKERS } }),
      tags: S('array', 'Tags', { items: { type: 'string' } }), color: S('string', 'Colour (omit for automatic branch colour)', { enum: PALETTE }), floating: S('boolean', 'Make it a floating note') } },
    run: a => { const d = load(); const b = pickBoard(d, a.board); const n = createTopic(b, a); touch(b); save(d); return { id: n.id, title: n.title }; } },
  { name: 'add_outline', description: 'Add many topics at once from an indented outline (2 spaces or a tab per level, "- " bullets optional). Optionally under a parent topic.',
    inputSchema: { type: 'object', required: ['outline'], properties: { ...boardArg, outline: S('string', 'Indented outline text'), parent: S('string', 'Parent topic id') } },
    run: a => { const d = load(); const b = pickBoard(d, a.board); if (a.parent) node(b, a.parent); const last = [], ids = [];
      for (const it of parseOutline(a.outline)) { const lvl = Math.min(it.level, last.length); const par = lvl === 0 ? (a.parent || null) : last[lvl - 1].id;
        const n = createTopic(b, { title: it.title, parent: par }); last[lvl] = n; last.length = lvl + 1; ids.push(`${n.id} ${n.title}`); }
      touch(b); save(d); return { created: ids }; } },
  { name: 'update_topic', description: 'Change a topic. Only the fields you pass are changed. parent:null un-nests it. boundary:"Label" draws a named group around its branch; boundary:null removes it.',
    inputSchema: { type: 'object', required: ['id'], properties: { ...boardArg, id: S('string', 'Topic id'), title: S('string', 'Title'), description: S('string', 'Details'),
      markers: S('array', 'Replace markers', { items: { type: 'string', enum: MARKERS } }), tags: S('array', 'Replace tags', { items: { type: 'string' } }),
      links: S('array', 'Replace the links that point at what this topic describes: a URL, a repo path or an issue. Each item is an object with href and an optional label.', { items: { type: 'object' } }),
      color: S(['string', 'null'], 'Colour or null for automatic'), parent: S(['string', 'null'], 'New parent id, or null for top level'),
      collapsed: S('boolean', 'Fold its branch'), boundary: S(['string', 'null'], 'Boundary label or null') } },
    run: a => { const d = load(); const b = pickBoard(d, a.board); const n = node(b, a.id);
      if (a.title !== undefined) n.title = String(a.title);
      if (a.description !== undefined) n.description = String(a.description);
      if (a.markers !== undefined) setMarkers(n, a.markers);
      if (a.tags !== undefined) n.tags = a.tags.map(String);
      if (a.links !== undefined) n.links = (a.links || []).map(r => ({ label: String(r.label || ''), href: String(r.href || '') })).filter(r => r.href);
      if (a.color !== undefined) { if (a.color && !PALETTE.includes(a.color)) throw new Error('Unknown colour'); n.color = a.color; }
      if (a.collapsed !== undefined) n.collapsed = !!a.collapsed;
      if (a.boundary !== undefined) n.boundary = a.boundary ? { label: String(a.boundary), color: null } : null;
      if (a.parent !== undefined) {
        if (a.parent) { node(b, a.parent); if (a.parent === n.id || descendants(b, n.id).includes(a.parent)) throw new Error('Cannot nest a topic inside its own branch');
          const sib = kids(b, a.parent); n.order = sib.length ? Math.max(...sib.map(s => s.order ?? 0)) + 1 : 0; n.floating = false; }
        n.parent = a.parent || null; delete n.side; }
      touch(b); save(d); return { ok: true, id: n.id }; } },
  { name: 'delete_topic', description: 'Delete a topic. By default its children move up to its parent; branch:true deletes the whole branch.',
    inputSchema: { type: 'object', required: ['id'], properties: { ...boardArg, id: S('string', 'Topic id'), branch: S('boolean', 'Delete descendants too') } },
    run: a => { const d = load(); const b = pickBoard(d, a.board); const n = node(b, a.id);
      const gone = new Set([n.id, ...(a.branch ? descendants(b, n.id) : [])]);
      if (!a.branch) for (const c of b.nodes) if (c.parent === n.id) c.parent = n.parent;
      b.nodes = b.nodes.filter(x => !gone.has(x.id)); b.edges = b.edges.filter(e => !gone.has(e.from) && !gone.has(e.to));
      touch(b); save(d); return { deleted: [...gone] }; } },
  { name: 'connect', description: 'Create a connection (cross-link) between two topics, independent of the hierarchy.',
    inputSchema: { type: 'object', required: ['from', 'to'], properties: { ...boardArg, from: S('string', 'Source topic id'), to: S('string', 'Target topic id'),
      direction: S('string', 'forward = one-way from→to; both = two-way; none = undirected', { enum: ['forward', 'both', 'none'] }),
      label: S('string', 'Short relationship, e.g. "calls", "reads from"'), purpose: S('string', 'Why they connect and what the connection does'), color: S('string', 'Line colour', { enum: PALETTE }) } },
    run: a => { const d = load(); const b = pickBoard(d, a.board); node(b, a.from); node(b, a.to); if (a.from === a.to) throw new Error('Cannot connect a topic to itself');
      const e = { id: 'e' + b.nextEdge, from: a.from, to: a.to, direction: a.direction || 'forward', label: a.label || '', description: a.purpose || '',
        color: a.color || EDGE_CYCLE[(b.nextEdge - 1) % EDGE_CYCLE.length] }; b.nextEdge++; b.edges.push(e); touch(b); save(d); return { id: e.id }; } },
  { name: 'update_connection', description: 'Change a connection. Only the fields you pass are changed.',
    inputSchema: { type: 'object', required: ['id'], properties: { ...boardArg, id: S('string', 'Connection id, e.g. e2'), from: S('string', 'Source id'), to: S('string', 'Target id'),
      direction: S('string', 'Direction', { enum: ['forward', 'both', 'none'] }), label: S('string', 'Label'), purpose: S('string', 'Purpose'), color: S('string', 'Colour', { enum: PALETTE }), show_label: S('boolean', 'Show the label on the line') } },
    run: a => { const d = load(); const b = pickBoard(d, a.board); const e = b.edges.find(x => x.id === a.id); if (!e) throw new Error(`No connection ${a.id}`);
      if (a.from) { node(b, a.from); e.from = a.from; } if (a.to) { node(b, a.to); e.to = a.to; }
      if (a.direction) e.direction = a.direction; if (a.label !== undefined) e.label = a.label; if (a.purpose !== undefined) e.description = a.purpose;
      if (a.color) e.color = a.color; if (a.show_label !== undefined) e.showLabel = !!a.show_label; touch(b); save(d); return { ok: true }; } },
  { name: 'delete_connection', description: 'Delete a connection.', inputSchema: { type: 'object', required: ['id'], properties: { ...boardArg, id: S('string', 'Connection id') } },
    run: a => { const d = load(); const b = pickBoard(d, a.board); const before = b.edges.length; b.edges = b.edges.filter(e => e.id !== a.id);
      if (b.edges.length === before) throw new Error(`No connection ${a.id}`); touch(b); save(d); return { ok: true }; } },
  { name: 'add_summary', description: 'Bracket several sibling topics with a summary topic that names what they add up to.',
    inputSchema: { type: 'object', required: ['members', 'title'], properties: { ...boardArg, members: S('array', 'Sibling topic ids (same parent)', { items: { type: 'string' } }), title: S('string', 'Summary title') } },
    run: a => { const d = load(); const b = pickBoard(d, a.board); const ms = a.members.map(id => node(b, id)); const parent = ms[0].parent;
      if (!parent || ms.some(m => m.parent !== parent)) throw new Error('Members must be siblings with the same parent');
      const sid = 's' + b.nextSum++; const n = createTopic(b, { title: a.title }); n.summary = sid; n.needsPlace = true;
      b.summaries.push({ id: sid, parent, members: ms.map(m => m.id), node: n.id }); touch(b); save(d); return { summary: sid, topic: n.id }; } },

  /* ---- presentation ----
     Content tools above decide what is on a board; these decide how it is shaped.
     Without them a client has to edit embedded.json directly, which skips the atomic
     write, the updated-timestamp bump the app polls on, and the validation here. */

  { name: 'set_board_layout', description: 'Change how a board arranges itself. "free" keeps the positions you set; "logic" grows left to right; "mindmap" balances around the root. Orientation decides which way an auto layout grows.',
    inputSchema: { type: 'object', properties: { ...boardArg,
      layout: S('string', 'Arrangement', { enum: ['free', 'logic', 'mindmap'] }),
      orientation: S('string', 'Growth direction for logic and mindmap: horizontal (tree grows sideways, children stacked in a column) or vertical (tree grows downward, children side by side)', { enum: ['horizontal', 'vertical'] }) } },
    run: a => { const d = load(); const b = pickBoard(d, a.board);
      if (!a.layout && !a.orientation) throw new Error('Pass layout, orientation, or both');
      if (a.layout) b.layout = a.layout;
      if (a.orientation) b.orientation = a.orientation;
      touch(b); save(d);
      return { board: b.name, layout: b.layout, orientation: b.orientation || 'horizontal' }; } },

  { name: 'move_topic', description: 'Place a topic at an exact position. Only has a visible effect on a board set to "free" - the other layouts recompute every position, so set_board_layout to free first.',
    inputSchema: { type: 'object', required: ['id', 'x', 'y'], properties: { ...boardArg, id: S('string', 'Topic id'), x: S('number', 'Horizontal position'), y: S('number', 'Vertical position') } },
    run: a => { const d = load(); const b = pickBoard(d, a.board); const n = node(b, a.id);
      n.x = Math.round(a.x); n.y = Math.round(a.y); touch(b); save(d);
      return { id: n.id, x: n.x, y: n.y, note: b.layout === 'free' ? undefined : `Board is "${b.layout}", which recomputes positions. Use set_board_layout with free to keep this.` }; } },

  { name: 'arrange_board', description: 'Lay a whole board out so it can actually be read, and set it to free placement so it stays that way. Use this after building a large board - auto layout stacks everything into one very tall column.',
    inputSchema: { type: 'object', properties: { ...boardArg,
      style: S('string', 'sections = each top-level branch becomes a column of its own, wrapping to further columns when long. Good for wide boards.', { enum: ['sections'] }) } },
    run: a => { const d = load(); const b = pickBoard(d, a.board);
      const ROW_H = 56, SUBCOL_W = 340, SECTION_GAP = 90, MAX_ROWS = 12, INDENT = 28;
      const wide = n => Math.min(260, Math.max(110, 90 + String(n.title || '').length * 7));
      const kidsOf = id => b.nodes.filter(n => n.parent === id && !n.floating)
                                  .sort((x, y) => (x.order ?? 0) - (y.order ?? 0) || num(x.id) - num(y.id));
      const roots = b.nodes.filter(n => !n.parent && !n.floating);
      if (!roots.length) throw new Error('Board has no topics to arrange');
      /* One root means a single tree, so its branches become the sections and the root sits
         above them. Several roots means they ARE the sections - treating the first as "the"
         root would bury the others inside it and stack everything into one column. */
      const single = roots.length === 1 && kidsOf(roots[0].id).length > 0;
      const root = single ? roots[0] : null;
      const sections = single ? kidsOf(root.id) : roots;
      const flatten = (n, depth, out) => { for (const k of kidsOf(n.id)) { out.push([depth, k]); flatten(k, depth + 1, out); } return out; };

      let x = 0, placed = 0;
      for (const sec of sections) {
        const items = flatten(sec, 1, []);
        const subcols = Math.max(1, Math.ceil(items.length / MAX_ROWS));
        sec.x = x; sec.y = 0; placed++;
        items.forEach(([depth, n], i) => {
          const sub = Math.floor(i / MAX_ROWS), row = i % MAX_ROWS;
          n.x = x + sub * SUBCOL_W + (depth - 1) * INDENT;
          n.y = 96 + row * ROW_H; placed++;
        });
        x += subcols * SUBCOL_W + SECTION_GAP;
      }
      const totalW = Math.max(0, x - SECTION_GAP);
      if (root) { root.x = Math.round(totalW / 2 - 70); root.y = -190; placed++; }

      /* park each floating note under whatever connects to it, nudging clear of anything there */
      const occupied = () => b.nodes.filter(n => !n.floating).map(n => ({ x: n.x, y: n.y, w: wide(n), h: 46 }));
      for (const f of b.nodes.filter(n => n.floating)) {
        const link = b.edges.find(e => e.from === f.id || e.to === f.id);
        const other = link ? b.nodes.find(n => n.id === (link.from === f.id ? link.to : link.from)) : null;
        let fx = other ? other.x : Math.round(totalW / 2), fy = (other ? other.y : 96) + 120;
        const boxes = occupied(), fw = wide(f);
        const hits = (px, py) => boxes.some(o => px < o.x + o.w + 26 && px + fw + 26 > o.x && py < o.y + o.h + 26 && py + 46 + 26 > o.y);
        let guard = 0;
        while (hits(fx, fy) && guard++ < 40) fy += 40;
        f.x = Math.round(fx); f.y = Math.round(fy); placed++;
      }

      b.layout = 'free'; touch(b); save(d);
      const xs = b.nodes.map(n => n.x), ys = b.nodes.map(n => n.y);
      return { board: b.name, arranged: placed, layout: 'free',
               canvas: `${Math.round(Math.max(...xs) - Math.min(...xs))} x ${Math.round(Math.max(...ys) - Math.min(...ys))}`,
               note: 'Board set to free placement so the arrangement stays. Drag anything to adjust.' }; } },

  /* ---- drift ----
     Reads NAMES ONLY: folder and file names, never file contents, never anything outside
     the path it is given. It reports what looks unmatched so a person can judge it; name
     matching is a hint, not a verdict. */
  { name: 'check_drift', description: 'Compare a board against a project folder and report what looks out of step: topics with no matching file or folder, and folders with no matching topic. Reads names only, never file contents. Matching is by name, so treat the result as a prompt to look, not as a conclusion.',
    inputSchema: { type: 'object', required: ['root'], properties: { ...boardArg,
      root: S('string', 'Path to the project folder to compare against'),
      depth: S('number', 'How many folder levels deep to look (default 2, max 4)') } },
    run: a => {
      const d = load(); const b = pickBoard(d, a.board);
      const depth = Math.max(1, Math.min(4, a.depth || 2));
      const SKIP = new Set(['node_modules','dist','build','out','coverage','vendor','target','bin','obj','venv','__pycache__','DerivedData','Pods','.git']);
      const norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
      const stem = n => { const i = n.lastIndexOf('.'); return i > 0 ? n.slice(0, i) : n; };
      const found = [];
      const walk = (dir, left) => {
        if (found.length > 1200) return;
        let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
        for (const e of ents) {
          if (e.name.startsWith('.') || SKIP.has(e.name)) continue;
          if (e.isDirectory()) { found.push({ name: e.name, kind: 'folder' }); if (left > 1) walk(path.join(dir, e.name), left - 1); }
          else found.push({ name: stem(e.name), kind: 'file' });
        }
      };
      try { if (!fs.statSync(a.root).isDirectory()) throw new Error('not a folder'); }
      catch { throw new Error('Cannot read a folder at ' + a.root); }
      walk(a.root, depth);
      if (!found.length) throw new Error('Nothing readable under ' + a.root);

      const codeNames = new Map();
      for (const f of found) { const k = norm(f.name); if (k && !codeNames.has(k)) codeNames.set(k, f); }
      const topics = b.nodes.filter(n => !n.summary && (n.title || '').trim());
      const topicKeys = new Set(topics.map(n => norm(n.title)).filter(Boolean));

      const hit = k => { if (codeNames.has(k)) return true;
        for (const c of codeNames.keys()) if (c.length > 2 && k.length > 2 && (c.includes(k) || k.includes(c))) return true;
        return false; };
      const inMapOnly = topics.filter(n => !hit(norm(n.title)))
                              .map(n => ({ id: n.id, title: n.title, status: (n.markers || []).find(m => ['todo','doing','done','blocked'].includes(m)) || null }));
      const inCodeOnly = [...codeNames.values()].filter(f => f.kind === 'folder')
                              .filter(f => { const k = norm(f.name);
                                 if (topicKeys.has(k)) return false;
                                 for (const t of topicKeys) if (t.length > 2 && k.length > 2 && (t.includes(k) || k.includes(t))) return false;
                                 return true; })
                              .map(f => f.name);

      /* A topic marked done with nothing matching it in the tree is the interesting case. */
      const doneButMissing = inMapOnly.filter(t => t.status === 'done').map(t => t.title);
      return {
        board: b.name, scanned: found.length + ' names under ' + a.root + ' (depth ' + depth + ')',
        topics: topics.length,
        in_map_not_in_code: inMapOnly.slice(0, 60),
        in_code_not_in_map: inCodeOnly.slice(0, 60),
        marked_done_but_not_found: doneButMissing.slice(0, 30),
        note: 'Matched on names only, so a topic named for a concept rather than a file will always look unmatched. Read this as a list to check, not as drift that definitely exists.' }; } },
];

/* ---------------- MCP / JSON-RPC over stdio ---------------- */
const send = m => process.stdout.write(JSON.stringify(m) + '\n');
const reply = (id, result) => send({ jsonrpc: '2.0', id, result });
const INSTRUCTIONS = 'Embedded holds the user\'s visual plan of a software project. Call read_board first. Topics nest (parent → child = part-of); connections are cross-links with a direction, label and purpose. Keep titles short; put detail in description. Markers: p1-p3 priority, todo/doing/done/blocked status, risk/question/security/decision/idea flags. Changes appear live in the user\'s open app.';
function handle(msg) {
  const { id, method, params } = msg;
  if (method === 'initialize') return reply(id, { protocolVersion: params?.protocolVersion || '2025-06-18', capabilities: { tools: { listChanged: false } },
    serverInfo: { name: 'embedded', version: '1.0.0' }, instructions: INSTRUCTIONS });
  if (typeof method === 'string' && method.startsWith('notifications/')) return;
  if (method === 'ping') return reply(id, {});
  if (method === 'tools/list') return reply(id, { tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
  if (method === 'tools/call') {
    const tool = TOOLS.find(t => t.name === params?.name);
    if (!tool) return reply(id, { content: [{ type: 'text', text: `Unknown tool ${params?.name}` }], isError: true });
    try { const out = tool.run(params.arguments || {}); return reply(id, { content: [{ type: 'text', text: typeof out === 'string' ? out : JSON.stringify(out, null, 2) }] }); }
    catch (e) { return reply(id, { content: [{ type: 'text', text: 'Error: ' + e.message }], isError: true }); }
  }
  if (id !== undefined) send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
}
readline.createInterface({ input: process.stdin }).on('line', line => {
  if (!line.trim()) return; let msg; try { msg = JSON.parse(line); } catch { return; }
  try { handle(msg); } catch (e) { if (msg.id !== undefined) send({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: e.message } }); }
});
console.error(`Embedded MCP server ready — folder: ${DIR}`);
