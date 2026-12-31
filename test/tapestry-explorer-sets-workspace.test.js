'use strict';
/**
 * concept-sets-workspace #3: a concept's Sets tab opens on Tree, the sets workspace, rendered in Node from the outside.
 * The switch "Show the sets as" (CH400); the tree card (CH401 to CH411) with its outline, counts and special rows;
 * selecting one set or several; the list card (CH412 to CH419) with its rows; the three reads and their states; the
 * keyboard, the narrow layout and the styles; and word's size.
 *
 * Story: engineering-team/stories/concept-sets-workspace/3-sets-workspace-for-looking.md
 * ADR:   engineering-team/decisions/concept-sets-workspace/0003-sets-workspace-tree-view.md
 * Plan:  engineering-team/stories/concept-sets-workspace/3-sets-workspace-for-looking.test-plan.md
 *        (section "test/tapestry-explorer-sets-workspace.test.js (the page in Node)")
 *
 * Stack-free. The harness is test/tapestry-explorer-sets-change.test.js's (the stand-in router that keeps a
 * navigation's state, the design system's Button and Card, the window, the tree readers), with Forward added to the
 * router. The Explorer's routes mount under one route '/explorer' inside a stand-in for ExplorerPage that runs the real
 * trail (useTrail, so links carry their route), the real PanelsProvider (so "Preview" opens the preview panel) and the
 * real ToastProvider. It also stubs:
 *   - react-virtuoso: Virtuoso (and TableVirtuoso) record their props (data, totalCount, customScrollParent,
 *     useWindowScroll, increaseViewportBy) and render each item through itemContent, up to a window the case sets;
 *   - window.matchMedia: '(max-width: 1023px)' matches when the case is narrow, nothing else matches; p.setNarrow
 *     moves the window across 1024 px and fires the 'change' listeners;
 *   - navigator: a Mac (platform MacIntel) or Windows (Win32), for CH401's {key}.
 * fetch answers, by kind, from one fake graph, with pages and cursors it controls (a case may cap a page's size):
 *   - 'page'      GET list-concepts with concept   the concept page's read
 *   - 'sets'      GET list-sets                    every set the walk from the concept's superset reaches
 *   - 'elements'  GET list-elements                each element the walk reaches, with its direct sets
 *   - 'links'     GET list-set-links               the same sets' facts, with supersetOf (ADR Decision 4)
 *   - 'resolve'   GET resolve                      the trail's names, should it ask
 * Every other address fails the case.
 *
 * The fake graph. pets (the WL fixture of the plan's "The tree's rules"): its superset Pets holds Birds, Indoor,
 * Outdoor, Shared and Wild. Indoor holds Cats and Dogs; Cats holds Kittens; Outdoor holds Dogs too, so Dogs has two
 * parents. Shared also sits inside Garden, a set of another concept outside the walk. Kittens holds Indoor, a loop
 * back to an ancestor. Wild is the superset of the concept wildlife and holds Foxes. Birds holds nothing. Twelve
 * elements: direct in the superset (Goldie, and Nemo with no set at all), in one set, in two (Milo in Cats and Dogs,
 * Coco in Indoor and Outdoor), and nested. Beside it: wildlife; lonely (no set below its superset); bare (no
 * element); ten and eleven (fully open outlines of 10 and 11 rows, and 10 and 11 elements); crowd (230 elements); and
 * word (WP8: 2,929 elements in 269 sets, four deep, some sets with two parents). Every expected count, row and list
 * comes from an oracle over that graph written here, never from src/lib/explorerSetsWorkspace.js.
 *
 * Every expected string is read at run time from product-team/guides/tapestry-explorer-design-words.md (CH400 to
 * CH421, CH10, CP4, W6, AN1, the X words, and {key}'s "⌘" and "Ctrl" from section 4.9's preamble). The fill values of
 * X43, X80 and X85 (FILLS.setsOf, elementsOf, setThing, elementThing) come from src/lib/explorerWords.js, where
 * earlier stories put them.
 *
 *   WP1 (AC1)  the bare Sets path: the switch in its group, Tree current; the tree's and the list's titles; Table pushes
 *              and shows today's Sets table (CP4, X121, CH10), Table then current; Tree pushes back; the selection
 *              survives the trip
 *   WP2 (AC2)  ?select= one set, two in order, none, a repeat, none with a set, an unknown key with a set and alone:
 *              each opens as Decision 2 settles it, rewritten once with replace, and not before the sets read is in;
 *              Back and Forward move between two pushed selections, with no read
 *   WP3 (AC3)  the outline as it opens, opened, and fully open; counts (total on the row, direct in the accessible
 *              name, CH405, agreeing with the reads), the hint on focus; CH403, CH404, CH406 and "Open {other}"; open
 *              rows survive selecting and filtering; the filter box past 10 rows, parents kept, X80; CH409
 *   WP4 (AC4)  plain press, ⌘- and Ctrl-press, "∩"; the superset's and the no-set rows; the last set out; pressed on
 *              every row of a set; exactly the matching elements; the bar of selected sets with its ×'s and Clear
 *   WP5 (AC5)  the list's title and line (CH412, CH413, W6); its filter box past 10 rows; each row's name link, tags
 *              (CH419) and "Preview"; CH415's three forms, X107 and X108; nothing to drag but an element's row, and the
 *              tree's caption exactly CH401's second form with ⌘ or Ctrl, then at most its third
 *   WP6 (AC6)  the three reads, their queries, each to its last cursor, each started once; no other read; reading
 *              (X85, five skeleton rows, CH416, skeleton counts); a later page failing (X40, CH417, Try again keeping
 *              the rows); the first page failing; the sets failing; list-set-links failing (CH410); 403 to the gate
 *   WP7 (AC7)  the tab order; no one-key shortcut; narrow (CH411 folds the tree card, useWindowScroll) and wide
 *              (customScrollParent); every string a word or data; the styles: 44 px targets, the outline's 352 px,
 *              tokens only
 *   WP8 (AC6)  word's size: 15 + 2 + 2 reads and no more; Virtuoso holds all 2,929 rows with 480 px either way, the
 *              last row drawable; a selection of 200 rows or fewer drawn plainly; no read after deep presses,
 *              filtering and scrolling
 *   WP9 (AC4, AC5)  review round 1: the list's filter only while its box shows, cleared by a new selection; X80 with
 *              B34 in both cards; names that hold "**" keep it. Round 2: the box gone under one selection (a retry
 *              that brings back fewer) takes its filter with it
 *   WP10 (AC7) review round 1: the fold only under 1024 px; the count's hint stays under the pointer, Esc closes it
 *   WP11 (AC1, AC7) review round 1: Decision 10's layout and scroll boxes; the guide's cards, rows and tags; "∩"'s
 *              empty column; "Open {other}" under the name; the Sets table's name cell untouched. Round 2: the heads
 *              padded exactly --space-4 at each side; a row's padding exactly one of the guide's pairs
 *   WP12 (AC7) review round 2: the count's hint fixed in the window's frame, under or over the column that holds its
 *              set's button and "Open {other}"; open over the button, "Open {other}" and the hint only; "Clear the
 *              filter" moves focus to its box; the list's filter box in its head; each scroll box keeps a focus ring
 *              whole; the cards leave the page's foot padding under them
 *   WP13 (AC7) review round 3: the hint placed whenever it shows, from its own row's column: when the counts come in
 *              under a resting pointer or focus, after a commit, on a scroll or resize, which write it straight on
 *              and close it once its row has left the window
 *   WP14 (AC7) review round 4: the hint closes once the middle of its set's column no longer shows, against the
 *              outline's scroll box and a top bar, on a scroll or the box changing size with nothing scrolled; no
 *              top or left in a style prop; its listeners and box watcher go when it closes
 *   WP15 (AC7) review round 5: that check made on every render while a hint is set, once the hint is placed, and
 *              before its element is needed: no hint opens on a hidden column, none shows when the counts come in
 *              under a column hidden meanwhile, and a render that moves the column out of the box closes it
 *   WP16 (AC7) review round 6: that check whatever the order of a focus event and the scroll that reveals the
 *              focused set (hidden, not closed, until the next frame); placed before it is checked; a scroll closes
 *              only the hint it was set for; checked before the hint is drawn; the window's foot at the middle
 *   WP17 (AC7) review round 7: the focus rule's edges: only a focused set's hint waits for the frame, only on a
 *              render's check (a scroll, a resize or the box's watcher closes it at once), and a set that loses
 *              focus no longer counts as focused
 *
 * Story concept-sets-workspace #4 (ADR 0004) adds change controls to this workspace. Its Test Design amended WP5 to
 * leave them out of "nothing to drag", WP7's tab order to leave them out ('change'; story 4's WC13 places them), and
 * the words a string may be to take in CH420 to CH452 and CH330.
 *
 * Story concept-sets-workspace #5 (ADR 0005) lets an element's row be dragged and gives the caption CH401's third form.
 * Its Test Design amended WP5 to allow both. Who can drag, and who sees that form, is its own suite's
 * (test/tapestry-explorer-sets-workspace-drag.test.js, WD1 and WD2).
 *
 * Story concept-sets-workspace #6 (a bug) lets a set tag grow with a name that wraps. Its Test Design amended WP11: the
 * tag's box is at least 28 px high, with no fixed height. How it grows is its own suite's
 * (test/tapestry-explorer-sets-workspace-long-names.test.js, WN).
 *
 * EXPECTED at Test Design: every case fails at its first look for the workspace. The route `sets` still renders
 * SetsTable, so the bare Sets path shows today's table (CP4) and no switch, no tree card titled "Sets" and no list.
 * Each case first checks that the harness mounted the concept page with the Sets tab current, so a harness fault reads
 * as one, not as missing behaviour.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');
const { headingWords } = require('./helpers/sortHeading');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const TOAST_CONTEXT = path.join(EXPLORER, 'ToastContext.jsx');
const PANELS = path.join(EXPLORER, 'PanelsContext.jsx');
const TRAIL = path.join(EXPLORER, 'useTrail.js');
const CSS = path.join(EXPLORER, 'explorer.css');
const OWN_TOKENS = path.join(EXPLORER, 'explorer-own-tokens.css');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const lib = (name) => require(path.join(ROOT, 'src/lib', name));
const ADR = 'ADR concept-sets-workspace/0003';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const NARROW = '(max-width: 1023px)';

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];
/** A case's body, its errors prefixed with its id, so each case reports its own FAIL. */
const caseOf = (id, fn) => async () => {
  try { await fn(); } catch (err) {
    const m = err && err.message ? err.message : String(err);
    throw new Error(m.startsWith(`${id}:`) ? m : `${id}: ${m}`);
  }
};

// ── the words file, read at run time ─────────────────────────────────────────────────────────────────────────────

let rowsCache = null;
function wordsRows() {
  if (rowsCache) return rowsCache;
  const rows = new Map();
  let header = null;
  fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  rowsCache = rows;
  return rows;
}
const quoted = (cell) => (String(cell).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
function words(id, column = 'Exact text') {
  const r = wordsRows().get(id);
  assert(r, `the words file has no row ${id}`);
  const q = quoted(r.cells[column]);
  assert(q.length, `the words file's row ${id} holds no quoted string in "${column}"`);
  return q;
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  const w = {};
  for (let n = 400; n <= 452; n++) w[`CH${n}`] = words(`CH${n}`);
  for (const id of ['CH10', 'CH127', 'CH330', 'X33', 'X40', 'X43', 'X69', 'X79', 'X80', 'X84', 'X85', 'X107', 'X108', 'X121', 'X177', 'X183']) w[id] = words(id);
  w.CP4 = words('CP4', 'Caption');
  w.W6 = words('W6', 'Words');
  w.B34 = words('B34', 'Words');
  w.AN1 = words('AN1', 'Accessible name');
  const m = fs.readFileSync(WORDS_MD, 'utf8').match(/\{key\} is "([^"]+)" on a Mac and "([^"]+)" elsewhere/);
  assert(m, 'the words file says what {key} is on a Mac and elsewhere (section 4.9\'s preamble)');
  w.KEY = { mac: m[1], other: m[2] };
  w.FILLS = require(WORDS_JS).FILLS;
  wCache = w;
  return w;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), String(template));
const within = (template, slot, inner) => String(template).split(`{${slot}}`).join(String(inner));
const plain = (s) => String(s).split('**').join('').split('`').join('');
const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A template as a whole-string pattern, each {slot} a group. */
function tplRe(t) {
  return new RegExp(`^${plain(t).split(/\{[^{}]+\}/).map(escRe).join('(.+?)')}$`);
}
const setsCaption = (concept) => plain(fill(within(W().X85[3], 'name', W().FILLS.setsOf), { concept }));
const elementsCaption = (concept) => plain(fill(W().X85[2], { concept }));
const setsFailed = (concept) => plain(fill(within(W().X43[0], 'name', W().FILLS.setsOf), { concept }));
const elementsFailed = (concept) => plain(fill(within(W().X43[0], 'name', W().FILLS.elementsOf), { concept }));
const countWords = (n) => (n === 1 ? W().W6[2] : fill(W().CH413[0], { n: n.toLocaleString('en-US') }));
const joiner = () => W().CH412[2].split('{set}')[1];

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

let keySeq = 0;
const KEYS = new Map();
/** A UUID for a label, the same each time, in an order unlike the names' order. */
function K(label) {
  if (!KEYS.has(label)) {
    keySeq += 1;
    const head = ((keySeq * 2654435761) >>> 0).toString(16).padStart(8, '0');
    KEYS.set(label, `${head}-0000-4000-8000-${keySeq.toString(16).padStart(12, '0')}`);
  }
  return KEYS.get(label);
}
const byName = (rows) => lib('explorerConcept').byName(rows);

function makeWorld() { return { concepts: new Map(), sets: new Map(), elements: new Map(), outside: new Map(), views: new Map() }; }
function addSet(w, label, name, parents = []) {
  const key = K(label);
  w.sets.set(key, { key, name, parents: parents.slice(), supersetOf: [] });
  return key;
}
function addConcept(w, label, name, superset, extras = []) {
  const key = K(`concept:${label}`);
  w.concepts.set(key, { key, name, superset, extras });
  w.sets.get(superset).supersetOf.push({ tapestryKey: key, name });
  return key;
}
function addElement(w, label, name, sets) {
  const key = K(`element:${label}`);
  w.elements.set(key, { key, name, sets: sets.slice() });
  return key;
}
const nameIn = (w, key) => { const n = w.sets.get(key) || w.outside.get(key) || w.elements.get(key) || w.concepts.get(key); return n ? n.name : null; };
const refOf = (w, key) => ({ tapestryKey: key, name: nameIn(w, key) });
const byKeyOf = (a, b) => (a.tapestryKey < b.tapestryKey ? -1 : a.tapestryKey > b.tapestryKey ? 1 : 0);

/** What the three reads answer for a concept, every row in tapestryKey order (list-sets' and list-elements' order). */
function viewOf(w, ck) {
  if (w.views.has(ck)) return w.views.get(ck);
  const c = w.concepts.get(ck);
  const kids = new Map();
  for (const s of w.sets.values()) for (const p of s.parents) { if (!kids.has(p)) kids.set(p, []); kids.get(p).push(s.key); }
  const walk = new Set([c.superset]);
  const queue = [c.superset];
  while (queue.length) { const x = queue.shift(); for (const ch of kids.get(x) || []) if (!walk.has(ch)) { walk.add(ch); queue.push(ch); } }
  const direct = new Map();
  const elementRows = [...w.elements.values()]
    .filter((e) => e.sets.some((s) => walk.has(s)) || c.extras.includes(e.key))
    .map((e) => {
      const held = [...new Set(e.sets.filter((s) => walk.has(s)))];
      held.forEach((s) => direct.set(s, (direct.get(s) || 0) + 1));
      const rest = byName(held.filter((s) => s !== c.superset).map((s) => refOf(w, s))).map((r) => r.tapestryKey);
      const ordered = [...held.filter((s) => s === c.superset), ...rest];
      return {
        tapestryKey: e.key, name: e.name, address: e.name === null ? null : `39999:${AUTHOR}:${e.key}`, author: e.name === null ? null : AUTHOR, own: true,
        sets: ordered.map((s) => ({ tapestryKey: s, name: nameIn(w, s), removeRefused: null, moveRefused: null })),
      };
    })
    .sort(byKeyOf);
  const keys = [...walk].sort();
  const setRows = keys.map((key) => {
    const s = w.sets.get(key);
    return { tapestryKey: key, name: s.name, address: `39999:${AUTHOR}:${key}`, author: AUTHOR, own: true, superset: key === c.superset, inside: byName(s.parents.map((p) => refOf(w, p))), elements: direct.get(key) || 0 };
  });
  const linkRows = keys.map((key) => {
    const s = w.sets.get(key);
    const sup = s.supersetOf.length > 0;
    return {
      tapestryKey: key, kind: sup ? 'superset' : 'set', core: sup, deleteRefused: sup ? 'not-a-set' : null,
      links: s.parents.slice().sort().map((p) => ({ parent: p, firmware: false, peer: null, parentRefused: null })),
      supersetOf: byName(s.supersetOf.map((x) => ({ ...x }))),
    };
  });
  const v = { concept: c, walk, kids, setRows, linkRows, elementRows };
  w.views.set(ck, v);
  return v;
}

/** The oracle: the outline, the counts and the matching, worked out here from the graph (ADR Decisions 5 and 7). */
function oracle(w, ck) {
  const v = viewOf(w, ck);
  if (v.oracle) return v.oracle;
  const sup = v.concept.superset;
  const parentsOf = (k) => (w.sets.get(k) ? w.sets.get(k).parents.filter((p) => v.walk.has(p)) : []);
  const kidsOf = (k) => byName((v.kids.get(k) || []).filter((x) => v.walk.has(x)).map((x) => refOf(w, x))).map((r) => r.tapestryKey);
  const closures = new Map();
  const closureOf = (row) => {
    const direct = row.sets.map((s) => s.tapestryKey).filter((s) => s && v.walk.has(s));
    const id = direct.slice().sort().join(',');
    if (closures.has(id)) return closures.get(id);
    const seen = new Set();
    const todo = direct.slice();
    while (todo.length) { const k = todo.pop(); if (seen.has(k)) continue; seen.add(k); todo.push(...parentsOf(k)); }
    closures.set(id, seen);
    return seen;
  };
  const els = v.elementRows.map((r) => ({ key: r.tapestryKey, name: r.name, row: r, closure: closureOf(r), direct: r.sets.map((s) => s.tapestryKey) }));
  const isNone = (e) => e.direct.every((s) => s === sup);
  const sorted = (list) => byName(list.map((e) => ({ tapestryKey: e.key, name: e.name }))).map((r) => r.tapestryKey);
  const full = [
    { kind: 'superset', key: sup, name: nameIn(w, sup), place: sup, level: 0, hasKids: false },
    { kind: 'none', key: null, name: W().CH402[0], place: 'none', level: 0, hasKids: false },
  ];
  const go = (k, place, pathKeys, level) => {
    for (const ch of kidsOf(k)) {
      const p = `${place}/${ch}`;
      const loop = pathKeys.includes(ch);
      const holders = byName(w.sets.get(ch).parents.filter((x) => x !== k).map((x) => refOf(w, x))).map((r) => r.name);
      full.push({ kind: 'set', key: ch, name: nameIn(w, ch), place: p, level, loop, hasKids: !loop && kidsOf(ch).length > 0, alsoInside: holders });
      if (!loop) go(ch, p, [...pathKeys, ch], level + 1);
    }
  };
  go(sup, sup, [sup], 1);
  const ancestorsOpen = (place, open) => {
    const parts = place.split('/');
    for (let i = 1; i < parts.length; i++) if (!open.has(parts.slice(0, i).join('/'))) return false;
    return true;
  };
  const o = {
    sup,
    concept: v.concept,
    els,
    full,
    visible: (open) => full.filter((r) => r.kind !== 'set' || ancestorsOpen(r.place, open)),
    total: (k) => els.filter((e) => e.closure.has(k)).length,
    direct: (k) => { const r = v.setRows.find((x) => x.tapestryKey === k); return r ? r.elements : null; },
    all: els.length,
    none: els.filter(isNone).length,
    noneKeys: sorted(els.filter(isNone)),
    matching: (sel) => {
      if (!sel || !sel.length) return sorted(els);
      if (sel[0] === 'none') return sorted(els.filter(isNone));
      return sorted(els.filter((e) => sel.every((k) => e.closure.has(k))));
    },
    tagsOf: (ek) => { const e = els.find((x) => x.key === ek); return byName(e.direct.filter((s) => s !== sup).map((s) => refOf(w, s))).map((r) => r.name); },
    nameOf: (key) => nameIn(w, key),
  };
  v.oracle = o;
  return o;
}

let petsCache = null;
/** pets and its neighbours: wildlife, lonely, bare, ten, eleven and crowd. */
function petsWorld() {
  if (petsCache) return petsCache;
  const w = makeWorld();
  const garden = K('outside:garden');
  w.outside.set(garden, { name: 'Garden' });
  const S = (name, parents = []) => addSet(w, `pets:${name}`, name, parents);
  const pets = S('Pets');
  const wild = S('Wild', [pets]);
  const indoor = S('Indoor', [pets]);
  const outdoor = S('Outdoor', [pets]);
  const shared = S('Shared', [pets, garden]);
  const birds = S('Birds', [pets]);
  const cats = S('Cats', [indoor]);
  const dogs = S('Dogs', [indoor, outdoor]);
  const kittens = S('Kittens', [cats]);
  w.sets.get(indoor).parents.push(kittens);
  const foxes = S('Foxes', [wild]);
  void birds;
  const E = (name, sets) => addElement(w, `pets:${name}`, name, sets);
  E('Goldie', [pets]);
  const nemo = E('Nemo', []);
  E('Bella', [dogs]);
  E('Milo', [cats, dogs]);
  E('Tiny', [kittens]);
  E('Luna', [cats]);
  E('Sky', [outdoor]);
  E('Max', [shared]);
  E('Rusty', [foxes]);
  E('Ziggy', [pets, dogs]);
  E('Pip', [wild]);
  E('Coco', [indoor, outdoor]);
  addConcept(w, 'pets', 'pets', pets, [nemo]);
  addConcept(w, 'wildlife', 'wildlife', wild);

  const lonely = addSet(w, 'lonely:sup', 'Lonely ones');
  for (const n of ['Solo', 'Uno', 'Alone']) addElement(w, `lonely:${n}`, n, [lonely]);
  addConcept(w, 'lonely', 'lonely', lonely);

  const bare = addSet(w, 'bare:sup', 'Bare ones');
  addSet(w, 'bare:Empty', 'Empty A', [bare]);
  addConcept(w, 'bare', 'bare', bare);

  // ten and eleven: fully open outlines of 10 and 11 rows (the superset's row, the no-set row and 8 or 9 sets, nested
  // so the closed outline is shorter), and 10 and 11 elements, every one in a set below the superset.
  const numbered = (label, supName, sets, count) => {
    const sup = addSet(w, `${label}:sup`, supName);
    const made = { [supName]: sup };
    for (const [name, parent] of sets) made[name] = addSet(w, `${label}:${name}`, name, [made[parent || supName]]);
    const leaves = sets.map(([name]) => made[name]);
    for (let i = 1; i <= count; i++) addElement(w, `${label}:e${i}`, `${label} ${String(i).padStart(2, '0')}`, [leaves[i % leaves.length]]);
    return addConcept(w, label, label, sup);
  };
  const tenSets = [['Alpha'], ['Alpha one', 'Alpha'], ['Alpha two', 'Alpha'], ['Alpha three', 'Alpha one'], ['Beta'], ['Beta one', 'Beta'], ['Gamma'], ['Gamma one', 'Gamma']];
  numbered('ten', 'Tens', tenSets, 10);
  numbered('eleven', 'Elevens', [...tenSets, ['Delta']], 11);

  const crowd = addSet(w, 'crowd:sup', 'Crowds');
  const big = addSet(w, 'crowd:Big', 'Big', [crowd]);
  const small = addSet(w, 'crowd:Small', 'Small', [crowd]);
  for (let i = 1; i <= 230; i++) addElement(w, `crowd:${i}`, `crowd ${String(i).padStart(3, '0')}`, [i <= 200 ? big : i <= 210 ? small : crowd]);
  addConcept(w, 'crowd', 'crowd', crowd);
  petsCache = w;
  return w;
}
const P = () => {
  petsWorld();
  const s = (n) => K(`pets:${n}`);
  return {
    concept: K('concept:pets'), wildlife: K('concept:wildlife'), lonely: K('concept:lonely'), bare: K('concept:bare'),
    ten: K('concept:ten'), eleven: K('concept:eleven'), crowd: K('concept:crowd'),
    Pets: s('Pets'), Wild: s('Wild'), Indoor: s('Indoor'), Outdoor: s('Outdoor'), Shared: s('Shared'), Birds: s('Birds'),
    Cats: s('Cats'), Dogs: s('Dogs'), Kittens: s('Kittens'), Foxes: s('Foxes'),
    el: (name) => K(`element:pets:${name}`),
  };
};
/** The fixture holds what the plan says it holds; a test of the fixture, so a slip here reads as one. */
function checkFixture() {
  const k = P();
  const o = oracle(petsWorld(), k.concept);
  const got = { all: o.all, none: o.none, indoor: o.total(k.Indoor), outdoor: o.total(k.Outdoor), dogs: o.total(k.Dogs), catsDogs: o.matching([k.Cats, k.Dogs]).length, inOut: o.matching([k.Indoor, k.Outdoor]).length, full: o.full.length };
  const want = { all: 12, none: 2, indoor: 6, outdoor: 5, dogs: 3, catsDogs: 3, inOut: 4, full: 13 };
  assert(show(got) === show(want), `the test's own fixture is wrong: pets gives ${show(got)}, the plan's figures are ${show(want)}`);
  const w = petsWorld();
  assert(oracle(w, k.ten).full.length === 10 && oracle(w, k.eleven).full.length === 11, 'the test\'s own fixture is wrong: ten and eleven open fully to 10 and 11 rows');
  assert(oracle(w, k.ten).none === 0, 'the test\'s own fixture is wrong: every element of ten is in a set');
}

let wordCache = null;
/** word's size (WP8): 269 sets four deep, some with two parents, and 2,929 elements. */
function wordWorld() {
  if (wordCache) return wordCache;
  const w = makeWorld();
  const sup = addSet(w, 'word:sup', 'words');
  const L = 'ABCDEFGH'.split('');
  const l1 = L.map((x) => addSet(w, `word:f${x}`, `family ${x}`, [sup]));
  const l2 = [];
  l1.forEach((f, i) => { for (let j = 1; j <= 5; j++) l2.push(addSet(w, `word:b${L[i]}${j}`, `branch ${L[i]}${j}`, [f])); });
  const l3 = [];
  l2.forEach((b, i) => { for (let j = 0; j < 5; j++) l3.push(addSet(w, `word:t${i}-${j}`, `twig ${String(i).padStart(2, '0')}${'abcde'[j]}`, [b])); });
  l3.forEach((t, i) => { if (i % 10 === 5) w.sets.get(t).parents.push(l2[(Math.floor(i / 5) + 1) % l2.length]); });
  const l4 = [];
  for (let i = 0; i < 20; i++) l4.push(addSet(w, `word:l${i}`, `leaf ${String(i).padStart(2, '0')}`, [l3[i * 10 + 3]]));
  for (let i = 1; i <= 2929; i++) {
    const sets = [];
    if (i % 9 === 0) sets.push(sup);
    else {
      sets.push(l3[(i * 7) % 200]);
      if (i % 5 === 0) sets.push(l4[i % 20]);
      if (i % 11 === 0) sets.push(l2[i % 40]);
    }
    addElement(w, `word:e${i}`, `word ${String(i).padStart(4, '0')}`, sets);
  }
  addConcept(w, 'word', 'word', sup);
  wordCache = w;
  return w;
}

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code) => ({ __status: status, body: { success: false, error: 'The test\'s refusal', code } });
const R500 = { __status: 500, body: { success: false, error: 'graph read failed', code: 'failed' } };
const R403 = { __status: 403, body: { success: false, error: 'Sign in as the owner or an admin to do this.', code: 'forbidden' } };

function pageOfRows(rows, q, cap) {
  const limit = Number(q.get('limit')) || 50;
  const size = Math.max(1, Math.min(limit, cap || Infinity));
  const c = q.get('cursor');
  const from = c ? Number(String(c).slice(2)) : 0;
  return { slice: rows.slice(from, from + size), cursor: from + size < rows.length ? `o:${from + size}` : null };
}
function defaultAnswer(w, call, caps) {
  const q = call.query;
  const c = w.concepts.get(q.get('concept'));
  if (call.kind === 'page') {
    if (!c) return refused(404, 'unknown-node');
    return ok({ pov: POV, kept: 1, leftOut: 0, counted: false, concepts: [{ tapestryKey: c.key, name: c.name, address: `39998:${AUTHOR}:${c.name}`, author: AUTHOR, own: true, description: null, names: { singular: c.name, plural: `${c.name}s` }, hasSuperset: true }], cursor: null });
  }
  if (call.kind === 'resolve') {
    const key = q.get('ref');
    const name = nameIn(w, key);
    return ok({ ref: key, candidates: name === null ? [] : [{ tapestryKey: key, name }], cursor: null });
  }
  if (!c) return refused(404, 'unknown-node');
  const v = viewOf(w, c.key);
  if (call.kind === 'sets') { const pg = pageOfRows(v.setRows, q, caps.sets); return ok({ concept: c.key, pov: POV, total: v.setRows.length, sets: pg.slice, cursor: pg.cursor }); }
  if (call.kind === 'links') { const pg = pageOfRows(v.linkRows, q, caps.links); return ok({ concept: c.key, total: v.linkRows.length, sets: pg.slice, cursor: pg.cursor }); }
  if (call.kind === 'elements') { const pg = pageOfRows(v.elementRows, q, caps.elements); return ok({ concept: c.key, set: null, direct: false, pov: POV, kept: v.elementRows.length, leftOut: 0, elements: pg.slice, cursor: pg.cursor, addRefused: null }); }
  return R500;
}
function kindOf(op, q, method) {
  if (method !== 'GET') return null;
  if (op === 'list-concepts' && q.get('concept')) return 'page';
  return { 'list-sets': 'sets', 'list-elements': 'elements', 'list-set-links': 'links', resolve: 'resolve' }[op] || null;
}
function hold() {
  let release;
  const promise = new Promise((r) => { release = r; });
  return { __hold: true, promise, release: (a) => release(a === undefined ? null : a) };
}
function seq(x) {
  const items = Array.isArray(x) ? x.slice() : [x];
  return (call) => {
    const item = items.length > 1 ? items.shift() : items[0];
    return typeof item === 'function' ? item(call) : item;
  };
}
function makeFetch(w, answers, caps) {
  const calls = [];
  const unknown = [];
  const routes = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, seq(v)]));
  const f = { calls, unknown };
  f.fetch = async function fetch(input, init) {
    const raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    const u = new URL(raw, `https://${HOST}`);
    const method = String((init && init.method) || 'GET').toUpperCase();
    const op = u.pathname.startsWith(GRAPH_API) ? u.pathname.slice(GRAPH_API.length) : null;
    const kind = op && kindOf(op, u.searchParams, method);
    if (!kind) { unknown.push(`${method} ${raw}`); throw new TypeError(`the test's fetch serves no address ${method} ${raw}`); }
    const call = { url: raw, op, kind, query: u.searchParams, method, index: calls.length, answer: null };
    calls.push(call);
    let a = routes[kind] ? routes[kind](call) : null;
    if (a && a.__hold) a = await a.promise;
    if (a === null || a === undefined) a = defaultAnswer(w, call, caps);
    if (a && a.__throw) throw new TypeError(a.__throw);
    const s = a && a.__status !== undefined ? a : { __status: 200, body: a };
    call.answer = s;
    const response = {
      ok: s.__status >= 200 && s.__status < 300,
      status: s.__status,
      headers: { get: (k) => (/^content-type$/i.test(k) ? 'application/json; charset=utf-8' : null) },
      json: async () => JSON.parse(JSON.stringify(s.body)),
      text: async () => JSON.stringify(s.body),
    };
    response.clone = () => response;
    return response;
  };
  return f;
}

// ── addresses ────────────────────────────────────────────────────────────────────────────────────────────────────

const SETS = (key) => `/explorer/concept/${key}/sets`;
/** ADR Decision 2's address, as this test reads it: view and select written in place, every other parameter kept. */
function setsHref(key, { view = 'tree', select = [] } = {}, search = '') {
  const out = new URLSearchParams();
  let v = false;
  let s = false;
  for (const [n, val] of new URLSearchParams(search)) {
    if (n === 'view') { if (view === 'table' && !v) { out.append('view', 'table'); v = true; } continue; }
    if (n === 'select') { if (select.length && !s) { out.append('select', select.join('.')); s = true; } continue; }
    out.append(n, val);
  }
  if (view === 'table' && !v) out.append('view', 'table');
  if (select.length && !s) out.append('select', select.join('.'));
  const qs = out.toString();
  return `${SETS(key)}${qs ? `?${qs}` : ''}`;
}
const urlOf = (href) => new URL(href, `https://${HOST}`);
/** The same page and the same parameters, in any order. */
function sameAddress(a, b) {
  const x = urlOf(a);
  const y = urlOf(b);
  const entries = (u) => [...u.searchParams.entries()].map(([k, v]) => `${k}=${v}`).sort().join('&');
  return x.pathname === y.pathname && entries(x) === entries(y);
}
/** Whether an address's route ends with the concept's step and the table step "sets" (the trail's rule (i)). */
function routeEndsInSets(href, conceptKey) {
  const steps = lib('explorerAddress').readRoute(urlOf(href).searchParams.get('route'));
  return !!steps && steps.length >= 2 && steps[steps.length - 2].concept === conceptKey && steps[steps.length - 1].table === 'sets';
}

// ── the stand-in router (test/tapestry-explorer-sets-change.test.js's, with Forward) ─────────────────────────────────

const PARAM = /^:[\w-]+$/;
const joinPaths = (a, b) => `${a}/${b}`.replace(/\/\/+/g, '/');
const segsOf = (p) => p.split('/').filter(Boolean);
function flatten(routes, parents = [], base = '') {
  const out = [];
  routes.forEach((route) => {
    const own = route.path || '';
    const full = own.startsWith('/') ? own : joinPaths(base, own);
    const chain = [...parents, { route, path: full }];
    if (route.children && route.children.length) out.push(...flatten(route.children, chain, full));
    if (route.path == null && !route.index) return;
    const segs = full.split('/');
    let score = segs.length + (segs.includes('*') ? -2 : 0) + (route.index ? 2 : 0);
    for (const s of segs) if (s !== '*') score += PARAM.test(s) ? 3 : s === '' ? 1 : 10;
    out.push({ path: full, chain, score });
  });
  return out;
}
function matchRoutes(tree, pathname) {
  const branches = flatten(tree).map((b, i) => ({ ...b, i })).sort((a, b) => b.score - a.score || a.i - b.i);
  const segs = segsOf(pathname).map(decodeURIComponent);
  for (const b of branches) {
    const pat = segsOf(b.path);
    const params = {};
    let good = true;
    let splat = false;
    for (let i = 0; i < pat.length; i++) {
      if (pat[i] === '*') { params['*'] = segs.slice(i).join('/'); splat = true; break; }
      if (i >= segs.length) { good = false; break; }
      if (PARAM.test(pat[i])) params[pat[i].slice(1)] = segs[i];
      else if (pat[i].toLowerCase() !== segs[i].toLowerCase()) { good = false; break; }
    }
    if (!good || (!splat && segs.length !== pat.length)) continue;
    return b.chain.map((m) => {
      const fixed = segsOf(m.path).filter((s) => s !== '*').length;
      return { route: m.route, params, pathnameBase: `/${segs.slice(0, fixed).join('/')}`, splat: segsOf(m.path).includes('*') };
    });
  }
  return null;
}
function makeRouter(start) {
  let made = 0;
  const r = { entries: [{ path: start, key: 'default', state: null }], at: 0, version: 0, navs: [], listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const tell = () => { r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const e = r.entries[r.at];
    const u = urlOf(e.path);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: e.state === undefined ? null : e.state, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = urlOf(to);
    const target = `${u.pathname}${u.search}${u.hash}`;
    made += 1;
    const entry = { path: target, key: `k${made}`, state: opts.state === undefined ? null : opts.state };
    if (opts.replace) r.entries[r.at] = entry;
    else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
    r.navs.push({ to: target, replace: !!opts.replace, state: entry.state });
    tell();
  };
  r.back = () => { assert(r.at > 0, 'Back: there is no entry before this one'); r.at -= 1; tell(); };
  r.forward = () => { assert(r.at < r.entries.length - 1, 'Forward: there is no entry after this one'); r.at += 1; tell(); };
  return r;
}
function routerModule(h, ref) {
  const r = ref.router;
  const ctx = () => ref.ctx || (ref.ctx = { route: ref.React.createContext(null), outlet: ref.React.createContext(undefined) });
  const useRoute = () => ref.React.useContext(ctx().route);
  const resolveTo = (to, c) => {
    const s = typeof to === 'string' ? to : `${(to && to.pathname) || ''}${(to && to.search) || ''}${(to && to.hash) || ''}`;
    if (s.startsWith('/')) return s;
    const m = c.matches[c.depth];
    assert(!m.splat, `a relative address (${show(s)}) inside the splat route ${show(m.route.path)}`);
    const [p, q] = s.split('?');
    const out = segsOf(m.pathnameBase);
    for (const seg of p.split('/')) { if (seg === '..') out.pop(); else if (seg && seg !== '.') out.push(seg); }
    return `/${out.join('/')}${q ? `?${q}` : ''}`;
  };
  const elementOf = (route) => (route.element !== undefined ? route.element : route.Component ? h(route.Component) : h(Outlet));
  function Outlet(props) {
    const c = useRoute();
    const next = c && c.matches[c.depth + 1];
    if (!next) return null;
    return h(ctx().route.Provider, { value: { matches: c.matches, depth: c.depth + 1 } },
      h(ctx().outlet.Provider, { value: props ? props.context : undefined }, elementOf(next.route)));
  }
  const go = (href, replace, state) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href, state });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'reloadDocument', 'preventScrollReset', 'relative', 'viewTransition', 'prefetch', 'discover', 'end', 'caseSensitive'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const press = go(href, props.replace, props.state);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); press(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const press = go(href, props.replace, props.state);
    const own = rest(props);
    if (typeof own.className === 'function') own.className = own.className(state);
    if (typeof own.style === 'function') own.style = own.style(state);
    own['aria-current'] = isActive ? (props['aria-current'] || 'page') : undefined;
    const children = typeof props.children === 'function' ? props.children(state) : props.children;
    return h('a', { ...own, href, onClick: (e) => { if (props.onClick) props.onClick(e); press(e); } }, children);
  }
  function Navigate({ to, replace, state }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace, state }); }, [target]);
    return null;
  }
  const navigators = new Map();
  const module = {
    __esModule: true,
    Outlet, Link, NavLink, Navigate,
    useOutletContext: () => ref.React.useContext(ctx().outlet),
    useParams: () => { const c = useRoute(); return { ...c.matches[c.depth].params }; },
    useLocation: () => r.location(),
    useSearchParams: () => {
      if (!ref.setSearch) {
        ref.setSearch = (next, options) => {
          const cur = new URLSearchParams(r.location().search);
          const v = typeof next === 'function' ? next(cur) : next;
          const qs = new URLSearchParams(v).toString();
          r.go(`${r.location().pathname}${qs ? `?${qs}` : ''}`, options || {});
        };
      }
      return [new URLSearchParams(r.location().search), ref.setSearch];
    },
    useNavigate: () => {
      const c = useRoute();
      const base = c.matches[c.depth].pathnameBase;
      if (!navigators.has(base)) {
        navigators.set(base, (to, opts = {}) => {
          if (typeof to === 'number') { if (to === -1) r.back(); else if (to === 1) r.forward(); else assert(false, `navigate(${to})`); return; }
          r.go(resolveTo(to, c), opts);
        });
      }
      return navigators.get(base);
    },
  };
  function RouterRoot() {
    ref.React.useSyncExternalStore(r.subscribe, () => r.version);
    const matches = matchRoutes(ref.tree, r.location().pathname);
    if (!matches) { ref.unmatched.push(r.location().pathname); return null; }
    return h(ctx().route.Provider, { value: { matches, depth: 0 } }, elementOf(matches[0].route));
  }
  return { module, RouterRoot };
}

// ── the globals, the design system and react-virtuoso ───────────────────────────────────────────────────────────

function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}
const STYLE = () => ({ setProperty() {}, removeProperty() {}, getPropertyValue: () => '' });
function fakeWindow(p, { narrow, platform }) {
  const listeners = p.keyListeners;
  // Key listeners as before; every other listener (scroll, resize) in p.domListeners, which removeEventListener empties,
  // so fire(p, where, type) reaches only the live ones.
  const on = (where) => (type, fn) => {
    if (type === 'keydown' || type === 'keyup' || type === 'keypress') listeners.push({ where, type, fn });
    else p.domListeners.push({ where, type, fn });
  };
  const off = (where) => (type, fn) => { p.domListeners = p.domListeners.filter((l) => !(l.where === where && l.type === type && l.fn === fn)); };
  const doc = {
    documentElement: { clientWidth: narrow ? 760 : 1440, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: STYLE() },
    body: { style: STYLE(), classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener: on('document'), removeEventListener: off('document'), querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  const mac = platform !== 'windows';
  const nav = {
    platform: mac ? 'MacIntel' : 'Win32',
    userAgent: mac ? 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15' : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    userAgentData: { platform: mac ? 'macOS' : 'Windows', mobile: false, brands: [] },
    language: 'en-US', languages: ['en-US'], maxTouchPoints: 0,
  };
  // One '(max-width: 1023px)' list for the page: p.setNarrow(bool) moves the window across 1024 px and fires each
  // 'change' listener, as a browser does on a resize.
  p.narrowNow = !!narrow;
  p.mediaListeners = [];
  const isNarrowQuery = (q) => String(q).replace(/\s+/g, '') === NARROW.replace(/\s+/g, '');
  const matchMedia = (q) => {
    const mql = {
      get matches() { return p.narrowNow && isNarrowQuery(q); }, media: q, onchange: null,
      addEventListener(type, fn) { if (type === 'change') p.mediaListeners.push({ q, fn }); },
      removeEventListener(type, fn) { p.mediaListeners = p.mediaListeners.filter((l) => l.fn !== fn); },
      addListener(fn) { p.mediaListeners.push({ q, fn }); }, removeListener(fn) { p.mediaListeners = p.mediaListeners.filter((l) => l.fn !== fn); },
      dispatchEvent: () => false,
    };
    return mql;
  };
  const win = {
    document: doc, fetch: p.f.fetch, innerWidth: narrow ? 760 : 1440, innerHeight: 900, devicePixelRatio: 1, navigator: nav, matchMedia,
    location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: '/explorer', search: '', hash: '', href: `https://${HOST}/explorer` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    addEventListener: on('window'), removeEventListener: off('window'), setTimeout, clearTimeout,
    // A frame runs on the next timer, unless a case holds frames (p.holdFrames): then it waits for nextFrame(p), so the
    // case can do what a browser does between a task and the next frame (a scroll that reveals a focused element).
    requestAnimationFrame: (fn) => {
      if (p.holdFrames) { p.frameQueue.push(fn); return -p.frameQueue.length; }
      return setTimeout(() => fn(Date.now()), 0);
    },
    cancelAnimationFrame: (t) => { if (t < 0) p.frameQueue[-t - 1] = null; else clearTimeout(t); },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    // Each ResizeObserver is kept in p.resizeObservers with its targets; boxResized(p, target) calls the live ones that
    // watch it, as a browser does when a box changes size. None is called on observe, so other watchers keep still.
    ResizeObserver: class {
      constructor(cb) { this.cb = cb; this.targets = []; this.live = true; p.resizeObservers.push(this); }
      observe(t) { this.targets.push(t); }
      unobserve(t) { this.targets = this.targets.filter((x) => x !== t); }
      disconnect() { this.live = false; this.targets = []; }
    },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } },
    scrollTo() {}, scrollY: 0, pageYOffset: 0,
  };
  return { win, doc };
}
function stubMap(h, ref) {
  function Button(props) {
    const { children, variant, ...rest } = props || {};
    return h('button', { ...rest, 'data-ds': 'Button', 'data-variant': variant || 'primary' }, children);
  }
  function Card(props) {
    const { children, ...rest } = props || {};
    return h('div', { ...rest, 'data-ds': 'Card' }, children);
  }
  // react-virtuoso: records each render's props and renders each item through itemContent, up to the case's window.
  const virtuosoOf = (which) => function VirtuosoStub(props) {
    ref.virt.last = { which, props };
    ref.virt.renders += 1;
    const data = Array.isArray(props.data) ? props.data : null;
    const count = data ? data.length : (typeof props.totalCount === 'number' ? props.totalCount : 0);
    const upTo = Math.min(count, ref.virt.window);
    const comps = props.components || {};
    const items = [];
    for (let i = 0; i < upTo; i++) {
      const item = data ? data[i] : undefined;
      const content = typeof props.itemContent === 'function' ? props.itemContent(i, item, props.context) : null;
      const key = typeof props.computeItemKey === 'function' ? props.computeItemKey(i, item, props.context) : i;
      items.push(comps.Item
        ? h(comps.Item, { key, 'data-index': i, 'data-item-index': i, item, context: props.context }, content)
        : h('div', { key, 'data-index': i }, content));
    }
    const list = comps.List ? h(comps.List, { style: {}, context: props.context }, items) : items;
    return h('div', { 'data-virtuoso-stub': which }, list);
  };
  const router = routerModule(h, ref);
  ref.RouterRoot = router.RouterRoot;
  ref.routerModule = router.module;
  const V = virtuosoOf('Virtuoso');
  return {
    'react-router-dom': router.module,
    'react-virtuoso': { __esModule: true, Virtuoso: V, TableVirtuoso: virtuosoOf('TableVirtuoso'), default: V },
    'pages/explorer/ds/Button': { __esModule: true, default: Button, Button },
    'pages/explorer/ds/Card': { __esModule: true, default: Card, Card },
  };
}

// ── reading the tree ─────────────────────────────────────────────────────────────────────────────────────────────

const isNode = (x) => !!x && typeof x === 'object' && !!x.props;
const isHidden = (x) => isNode(x) && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true' || x.props.hidden === true);
function vtext(x) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'string') return x;
  if (isHidden(x)) return '';
  return (x.children || []).map(vtext).join('');
}
const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
function visibleAll(x, pred, out = []) {
  if (!isNode(x) || isHidden(x)) return out;
  if (x.type !== '#root' && pred(x)) out.push(x);
  for (const c of x.children || []) visibleAll(c, pred, out);
  return out;
}
const isButton = (x) => x.type === 'button' || x.props.role === 'button';
const isLink = (x) => x.type === 'a';
const isHeading = (x) => /^h[1-6]$/.test(x.type) || x.props.role === 'heading';
const isPressed = (x) => x.props['aria-pressed'] === true || x.props['aria-pressed'] === 'true';
const isCurrent = (x) => x.props['aria-current'] === 'page';
const contains = (a, b) => all(a, (x) => x === b).length > 0;
function pathTo(node, target, acc = []) {
  if (node === target) return [...acc, node];
  for (const c of node.children || []) {
    if (isNode(c)) { const found = pathTo(c, target, [...acc, node]); if (found) return found; }
  }
  return null;
}
/** A node's place in the tree, depth first: an earlier node stands higher on the page. */
function order(tree, target) {
  let i = 0;
  let at = -1;
  (function go(x) {
    if (at >= 0 || !isNode(x)) return;
    if (x === target) { at = i; return; }
    i += 1;
    for (const c of x.children || []) go(c);
  })(tree);
  return at;
}
/** The visible strings of a part, in order, each trimmed. */
function strings(scope, skip = null) {
  const out = [];
  (function go(x) {
    if (x === null || x === undefined) return;
    if (typeof x === 'string') { if (x.trim()) out.push(x.trim()); return; }
    if (isHidden(x) || (skip && x !== scope && skip(x))) return;
    for (const c of x.children || []) go(c);
  })(scope);
  return out;
}
/** The still bars of a part: each empty element hidden from assistive technology, or under one that is. */
function hiddenBars(scope) {
  const out = [];
  (function go(x, hidden) {
    if (!isNode(x)) return;
    const h = hidden || isHidden(x);
    const kids = x.children || [];
    if (h && !kids.some((c) => typeof c !== 'string' || c.trim()) && !['br', 'img', 'input', 'svg', 'path'].includes(x.type)) out.push(x);
    kids.forEach((c) => go(c, h));
  })(scope, false);
  return out;
}
const byId = (tree, id) => all(tree, (x) => isNode(x) && x.props.id === id)[0] || null;
/** An element's accessible name: aria-labelledby, then aria-label, then (for a button or a link) its words. */
function accName(tree, x, fromText = true) {
  const by = x.props['aria-labelledby'];
  if (typeof by === 'string' && by.trim()) return flat(by.split(/\s+/).map((id) => { const n = byId(tree, id); return n ? text(n) : ''; }).join(' '));
  if (typeof x.props['aria-label'] === 'string' && x.props['aria-label'].trim()) return flat(x.props['aria-label']);
  return fromText ? flat(vtext(x)) : '';
}
const hasText = (scope, s) => visibleAll(scope, (x) => flat(vtext(x)) === s).length > 0;
const textHas = (scope, s) => flat(vtext(scope)).includes(s);
const linkText = (scope, s) => visibleAll(scope, (x) => isLink(x) && flat(vtext(x)) === s)[0] || null;
function labelOf(tree, input) {
  const named = accName(tree, input, false);
  if (named) return named;
  const id = input.props.id;
  const l = (id && all(tree, (x) => isNode(x) && x.type === 'label' && (x.props.htmlFor === id || x.props.for === id))[0])
    || (pathTo(tree, input) || []).reverse().find((x) => x.type === 'label');
  return l ? flat(vtext(l)) : null;
}
const isField = (x) => ['input', 'textarea', 'select'].includes(x.type);
const boxLabelled = (tree, scope, label) => visibleAll(scope || tree, (x) => isField(x) && labelOf(tree, x) === label)[0] || null;
const isFocusable = (x) => {
  const ti = x.props.tabIndex === undefined ? undefined : Number(x.props.tabIndex);
  if (ti !== undefined && ti < 0) return false;
  if (x.type === 'button' || isField(x)) return x.props.disabled !== true;
  if (x.type === 'a') return typeof x.props.href === 'string';
  return ti !== undefined && ti >= 0;
};

/** The headings a reader can reach, none inside an alert or a status region. */
function headingsIn(tree) {
  const out = [];
  (function go(x, inRegion) {
    if (!isNode(x) || isHidden(x)) return;
    const r = inRegion || x.props.role === 'alert' || x.props.role === 'status';
    if (!r && x.type !== '#root' && isHeading(x)) out.push(x);
    for (const c of x.children || []) go(c, r);
  })(tree, false);
  return out;
}
/** The card a heading titles: its highest ancestor that holds no other heading. */
function cardAround(tree, heading, heads) {
  const up = pathTo(tree, heading) || [];
  const others = heads.filter((x) => x !== heading);
  let card = heading;
  for (let i = up.length - 2; i >= 0; i--) {
    if (others.some((o) => contains(up[i], o))) break;
    card = up[i];
  }
  return card;
}
function cards(tree) {
  const heads = headingsIn(tree);
  // The tab's own heading over the cards has the same word (ADR tapestry-explorer-finish/0010 Decision 4).
  const th = heads.find((x) => flat(vtext(x)) === W().CH401[0] && (pathTo(tree, x) || []).some((y) => y.props && y.props['data-ds'] === 'Card')) || null;
  const at = th ? order(tree, th) : -1;
  const lh = th ? heads.find((x) => x !== th && order(tree, x) > at) || null : null;
  return { treeHeading: th, tree: th ? cardAround(tree, th, heads) : null, listHeading: lh, list: lh ? cardAround(tree, lh, heads) : null, listTitle: lh ? flat(vtext(lh)) : null };
}
/** For each node of a scope, how many of the anchors it holds; the row of an anchor is its highest ancestor holding one. */
function anchorCounts(scope, anchors) {
  const counts = new Map();
  (function go(x) {
    if (!isNode(x)) return 0;
    let n = anchors.has(x) ? 1 : 0;
    for (const c of x.children || []) n += go(c);
    counts.set(x, n);
    return n;
  })(scope);
  return counts;
}
function rowFor(scope, anchor, counts, stop) {
  const up = pathTo(scope, anchor) || [anchor];
  let row = anchor;
  for (let i = up.length - 2; i >= 1; i--) {
    if (counts.get(up[i]) !== 1 || (stop && stop(up[i]))) break;
    row = up[i];
  }
  return row;
}
const holdsHeadingOrField = (x) => all(x, (y) => isNode(y) && (isHeading(y) || isField(y))).length > 0;

const capName = () => tplRe(W().CH407[1]);
const triNames = () => [tplRe(W().CH408[0]), tplRe(W().CH408[1])];
function isSetButton(tree, x) {
  if (!isButton(x) || x.props['aria-pressed'] === undefined) return false;
  const name = accName(tree, x);
  if (flat(vtext(x)) === W().CH407[0] || capName().test(name)) return false;
  if (triNames().some((re) => re.test(name)) || W().CH411.includes(name)) return false;
  return true;
}
/** The outline, top to bottom: each row's set button, its row, its name, its words and its controls. */
function outline(tree) {
  const tc = cards(tree).tree;
  if (!tc) return [];
  const btns = visibleAll(tc, (x) => isSetButton(tree, x));
  const counts = anchorCounts(tc, new Set(btns));
  return btns.map((b) => {
    const row = rowFor(tc, b, counts, holdsHeadingOrField);
    const outside = strings(row, (x) => isButton(x) || isLink(x));
    const nums = outside.filter((s) => /^\d[\d,]*$/.test(s));
    const inRow = visibleAll(row, isButton);
    const triangle = inRow.find((x) => triNames().some((re) => re.test(accName(tree, x)))) || null;
    return {
      button: b, row, name: strings(b)[0] || '', acc: accName(tree, b), pressed: isPressed(b), text: flat(vtext(row)),
      count: nums.length === 1 ? nums[0] : nums.length ? nums.join(' ') : null, outside,
      triangle, triangleName: triangle ? accName(tree, triangle) : null,
      cap: inRow.find((x) => flat(vtext(x)) === W().CH407[0] || capName().test(accName(tree, x))) || null,
      open: visibleAll(row, (x) => isLink(x) && tplRe(W().CH406[1]).test(flat(vtext(x))))[0] || null,
    };
  });
}
const names = (rows) => rows.map((r) => r.name);
/** The list's rows: each element's name link, its row, its tags and its "Preview". */
function listRows(tree) {
  const lc = cards(tree).list;
  if (!lc) return [];
  const links = visibleAll(lc, (x) => isLink(x) && typeof x.props.href === 'string' && urlOf(x.props.href).pathname.startsWith('/explorer/node/'));
  const counts = anchorCounts(lc, new Set(links));
  const tagRe = tplRe(W().CH419[0]);
  return links.map((a) => {
    const row = rowFor(lc, a, counts, holdsHeadingOrField);
    const tags = visibleAll(row, (x) => isButton(x) && tagRe.test(accName(tree, x)));
    return {
      link: a, row, href: a.props.href, key: urlOf(a.props.href).pathname.split('/')[3], name: flat(vtext(a)),
      tags, tagNames: tags.map((t) => tagRe.exec(accName(tree, t))[1]),
      preview: visibleAll(row, (x) => isButton(x) && flat(vtext(x)) === W().X69[0])[0] || null,
    };
  });
}
const rowKeys = (tree) => listRows(tree).map((r) => r.key);
const theSwitch = (tree, conceptName) => {
  const group = visibleAll(tree, (x) => accName(tree, x, false) === fill(W().CH400[3], { concept: conceptName }))[0] || null;
  const scope = group || tree;
  return { group, tree: linkText(scope, W().CH400[1]), table: linkText(scope, W().CH400[2]) };
};
const triangleOf = (tree, name, nth = 0) => outline(tree).filter((r) => r.name === name && r.triangle)[nth] || null;
const rowOf = (tree, name, nth = 0) => outline(tree).filter((r) => r.name === name)[nth] || null;
const alertWith = (scope, sentence) => {
  const hits = visibleAll(scope, (x) => x.props.role === 'alert' && flat(vtext(x)).includes(sentence));
  const a = hits.find((x) => !hits.some((y) => y !== x && contains(x, y))) || null;
  return { alert: a, retry: a ? visibleAll(a, (x) => isButton(x) && flat(vtext(x)) === W().X33[0])[0] || null : null };
};
const virtuosoIn = (tree) => visibleAll(tree, (x) => x.props['data-virtuoso-stub'] !== undefined)[0] || null;
const reads = (p, kind) => p.f.calls.filter((c) => !kind || c.kind === kind);
const workReads = (p) => p.f.calls.filter((c) => ['sets', 'elements', 'links'].includes(c.kind));

// ── pressing, typing, focusing ──────────────────────────────────────────────────────────────────────────────────

async function calm(p) {
  await p.env.settle();
  await new Promise((r) => setTimeout(r, 2));
  await p.env.settle();
}
async function press(p, n, what, mods = {}) {
  assert(n, `${what}: not on the page`);
  assert(typeof n.props.onClick === 'function', `${what} has no onClick`);
  const e = {
    defaultPrevented: false, button: 0, metaKey: !!mods.meta, ctrlKey: !!mods.ctrl, shiftKey: false, altKey: false, detail: 1,
    target: {}, currentTarget: {}, nativeEvent: { metaKey: !!mods.meta, ctrlKey: !!mods.ctrl },
    preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, getModifierState: (k) => (k === 'Meta' ? !!mods.meta : k === 'Control' ? !!mods.ctrl : false),
  };
  try { await n.props.onClick(e); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
async function type(p, input, value, what) {
  assert(input && typeof input.props.onChange === 'function', `${what}: the box takes typing (onChange)`);
  const target = { value };
  try { await input.props.onChange({ target, currentTarget: target, preventDefault() {} }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
/** The child indexes that lead from the tree's root to a node, and the node now at such a place, as React keeps a
 *  DOM node at its place from one commit to the next. */
function placeOf(tree, node) {
  const path = pathTo(tree, node);
  if (!path) return null;
  return path.slice(1).map((x, i) => path[i].children.indexOf(x));
}
function atPlace(tree, place) {
  let x = tree;
  for (const i of place) { const c = (x.children || [])[i]; if (!isNode(c)) return null; x = c; }
  return x;
}
/**
 * Focus moves to a node, or to the page's body for null. First the node that held focus, found at its place in the
 * tree, gets onBlur, with each ancestor's, as React's blur event bubbles; then the new node gets onFocus, with each
 * ancestor's.
 */
async function focusOn(p, node) {
  const was = p.focusPlace ? atPlace(p.env.tree, p.focusPlace) : null;
  p.focusPlace = null;
  if (was && was !== node) {
    const e = { target: was, currentTarget: was, relatedTarget: node, preventDefault() {}, stopPropagation() {} };
    for (const x of (pathTo(p.env.tree, was) || [was]).slice().reverse()) if (typeof x.props.onBlur === 'function') { try { await x.props.onBlur(e); } catch (err) { p.handlerErrors.push(err); } }
  }
  if (node) {
    const chain = (pathTo(p.env.tree, node) || [node]).slice().reverse();
    const e = { target: node, currentTarget: node, relatedTarget: was, preventDefault() {}, stopPropagation() {} };
    for (const x of chain) if (typeof x.props.onFocus === 'function') { try { await x.props.onFocus(e); } catch (err) { p.handlerErrors.push(err); } }
    p.focusPlace = placeOf(p.env.tree, node);
  }
  await calm(p);
}
async function back(p) { p.router.back(); await calm(p); }
async function forward(p) { p.router.forward(); await calm(p); }
async function openRow(p, name, nth, what) {
  const r = triangleOf(p.env.tree, name, nth);
  assert(r, `${what}: the row ${name} has its triangle "${fill(W().CH408[0], { set: name })}" (CH408); the outline reads ${show(names(outline(p.env.tree)))}`);
  return press(p, r.triangle, `the triangle of ${name}`);
}
async function pressSet(p, name, what, mods = {}, nth = 0) {
  const r = rowOf(p.env.tree, name, nth);
  assert(r, `${what}: the outline has a row ${name}; it reads ${show(names(outline(p.env.tree)))}`);
  return press(p, r.button, `the set button of ${name}`, mods);
}
const lastNav = (p) => p.router.navs[p.router.navs.length - 1] || null;
/**
 * The pointer moves from one node to another (either may be null), as a browser fires mouseleave and mouseenter: each
 * node the pointer leaves, deepest first, gets onMouseLeave, and each it enters, outermost first, onMouseEnter. A node
 * inside another, even one drawn floating, is still inside it.
 */
async function pointerMove(p, from, to) {
  const chainOf = (n) => (n ? (pathTo(p.env.tree, n) || [n]) : []);
  const a = chainOf(from);
  const b = chainOf(to);
  const e = (target) => ({ target, currentTarget: target, relatedTarget: null, preventDefault() {}, stopPropagation() {} });
  for (const x of a.slice().reverse()) if (!b.includes(x) && typeof x.props.onMouseLeave === 'function') { try { await x.props.onMouseLeave(e(x)); } catch (err) { p.handlerErrors.push(err); } }
  for (const x of b) if (!a.includes(x) && typeof x.props.onMouseEnter === 'function') { try { await x.props.onMouseEnter(e(x)); } catch (err) { p.handlerErrors.push(err); } }
  await calm(p);
}
/** A key pressed with focus on a node (or on the page's body for null): onKeyDown from the node up, then the document's
 *  and the window's keydown listeners, as the event bubbles, unless a handler stops it. */
async function keyDown(p, node, key) {
  let stopped = false;
  const e = {
    key, code: key, keyCode: key === 'Escape' ? 27 : 0, which: key === 'Escape' ? 27 : 0, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, repeat: false,
    target: node || { tagName: 'BODY', value: '' }, currentTarget: null, defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; }, stopPropagation() { stopped = true; },
  };
  const chain = node ? (pathTo(p.env.tree, node) || [node]).slice().reverse() : [];
  for (const x of chain) { if (stopped) break; if (typeof x.props.onKeyDown === 'function') { try { await x.props.onKeyDown(e); } catch (err) { p.handlerErrors.push(err); } } }
  for (const where of ['document', 'window']) for (const l of p.keyListeners.filter((x) => x.where === where && x.type === 'keydown')) { if (stopped) break; try { await l.fn(e); } catch (err) { p.handlerErrors.push(err); } }
  await calm(p);
}
const tooltips = (scope) => visibleAll(scope, (x) => x.props.role === 'tooltip');

// ── focus and layout ────────────────────────────────────────────────────────────────────────────────────────────

/** A ref node's style: setProperty records each custom property set on it, in p.setProps by the node's place. */
function recordingStyle(p, id) {
  return {
    setProperty(prop, value) { if (!p.setProps.has(id)) p.setProps.set(id, {}); p.setProps.get(id)[prop] = String(value); },
    removeProperty(prop) { if (p.setProps.has(id)) delete p.setProps.get(id)[prop]; }, getPropertyValue: (prop) => ((p.setProps.get(id) || {})[prop] || ''),
  };
}
/** The custom properties set on an element: its style prop's, then what was set on its ref node. */
function customProps(p, el) {
  const out = {};
  const st = el && el.props && el.props.style;
  if (st && typeof st === 'object') for (const [k, v] of Object.entries(st)) if (k.startsWith('--')) out[k] = String(v);
  for (const [id, x] of p.refElements) if (x === el && p.setProps.has(id)) Object.assign(out, p.setProps.get(id));
  return out;
}

/**
 * Give each ref a node, the same node at the same place from one commit to the next, as React keeps an element's DOM
 * node: a callback ref that keeps its node in state (as a Virtuoso customScrollParent may) then settles instead of
 * rendering again for ever. A place that had no ref in the last commit gets a fresh node: an element that mounts again,
 * as in a browser, but also one that keeps its place and only had its ref taken away for a commit (the hint's anchor
 * moving off a row and back), where a browser would keep the node. focus() records the element now at that place. A
 * node's box is the top 160, bottom 180, left 0 and height 20 of every node, unless p.boxFor(element) gives one
 * ({ top, bottom, left, right, width, height }). A node contains itself and any stub whose within(element) is true
 * of its element, and closest(selector) gives what p.closestFor(element, selector) gives, or null.
 */
const BOX = { top: 160, left: 0, right: 300, bottom: 180, width: 300, height: 20 };
function attachRefs(p, tree) {
  const live = new Set();
  (function go(x, at) {
    if (!isNode(x)) return;
    if (x.props.ref) {
      const id = `${at}:${x.type}`;
      live.add(id);
      p.refElements.set(id, x);
      let node = p.refLive.has(id) ? p.refNodes.get(id) : null;
      if (!node) {
        const boxOf = () => (p.boxFor && p.boxFor(p.refElements.get(id))) || null;
        node = {
          scrollHeight: 20, clientHeight: 20, offsetTop: 0, scrollWidth: 300, clientWidth: 300, scrollTop: 0, scrollLeft: 0,
          get offsetHeight() { const b = boxOf(); return b ? b.height : 20; },
          get offsetWidth() { const b = boxOf(); return b ? b.width : undefined; },
          value: '', style: recordingStyle(p, id), dataset: {}, tagName: String(x.type).toUpperCase(),
          classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
          focus() { p.focused.push(p.refElements.get(id)); }, blur() {}, select() {}, scrollIntoView() {}, scrollTo() {}, addEventListener() {}, removeEventListener() {},
          closest: (sel) => (p.closestFor && p.closestFor(p.refElements.get(id), sel)) || null, querySelector: () => null, querySelectorAll: () => [], getAttribute: () => null, setAttribute() {}, removeAttribute() {},
          getBoundingClientRect: () => { const b = boxOf() || BOX; return { ...b, x: b.left, y: b.top }; },
        };
        node.contains = (n) => n === node || (!!n && typeof n.within === 'function' && n.within(p.refElements.get(id)));
        p.refNodes.set(id, node);
      }
      node.value = x.props.value === undefined ? '' : String(x.props.value);
      if (typeof x.props.ref === 'function') x.props.ref(node);
      else if (typeof x.props.ref === 'object') x.props.ref.current = node;
    }
    (x.children || []).forEach((c, i) => go(c, `${at}/${i}`));
  })(tree, 'r');
  p.refLive = live;
}
/** Call the live ResizeObservers that watch a target, as a browser does when its box changes size. */
async function boxResized(p, target) {
  for (const ob of p.resizeObservers.filter((x) => x.live && x.targets.includes(target))) {
    try { await ob.cb([{ target }], ob); } catch (err) { p.handlerErrors.push(err); }
  }
}
/**
 * A document.elementFromPoint that sees some sets' columns, the count's hint and a top bar, for a case to put on the
 * document. `cols` is a list of { isCol, boxOf }, each column's element test and its box (as p.boxFor gives it):
 * - inside the hint's box, a child of the hint, which the hint's column's node contains. The hint stands where its place
 *   was written onto it; with none written yet, at its column's top-left, over the column, as a browser may put a fixed
 *   box with no top or left, and over the top bar, as its stacking order (60 over 40) puts it;
 * - above `bar` px, the top bar;
 * - inside a column's box, a child that only that column's own node contains, never the node itself;
 * - anywhere else, the page's ground, which no node contains.
 * It knows nothing of scroll boxes, so a case can take the box check and the point check apart. It returns a function
 * that puts the document back.
 */
const HINT_SIZE = { width: 320, height: 74 };
function sightOf(p, cols, bar) {
  const doc = globalThis.document;
  const header = { tagName: 'HEADER' };
  const ground = { tagName: 'DIV' };
  const inners = cols.map((c) => ({ tagName: 'SPAN', within: (el) => !!el && c.isCol(el) }));
  const inside = (b, x, y) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
  const hintAt = () => {
    for (const [id, el] of p.refElements) {
      if (!p.refLive.has(id) || !isNode(el) || el.props.role !== 'tooltip') continue;
      const i = cols.findIndex((c) => [...p.refElements].some(([cid, ce]) => p.refLive.has(cid) && isNode(ce) && c.isCol(ce) && all(ce, (x) => x === el).length > 0));
      if (i < 0) return null;
      const st = (p.refNodes.get(id) || {}).style || {};
      const top = parseFloat(st.top);
      const left = parseFloat(st.left);
      const c = cols[i].boxOf();
      const at = Number.isFinite(top) && Number.isFinite(left) ? { top, left } : { top: c.top, left: c.left };
      return { i, box: { top: at.top, left: at.left, bottom: at.top + HINT_SIZE.height, right: at.left + HINT_SIZE.width } };
    }
    return null;
  };
  doc.elementFromPoint = (x, y) => {
    const h = hintAt();
    if (h && inside(h.box, x, y)) return inners[h.i];
    if (y < bar) return header;
    const i = cols.findIndex((c) => inside(c.boxOf(), x, y));
    return i >= 0 ? inners[i] : ground;
  };
  return () => { delete doc.elementFromPoint; };
}
/** Run the frames a case held (p.holdFrames), as the browser's next frame does, then settle. */
async function nextFrame(p) {
  const fns = p.frameQueue.splice(0);
  for (const fn of fns) if (fn) { try { await fn(Date.now()); } catch (err) { p.handlerErrors.push(err); } }
  await calm(p);
}
/** Fire the live listeners of one type on the document or the window (a scroll, a resize), as a browser does. */
async function fire(p, where, type) {
  for (const l of p.domListeners.filter((x) => x.where === where && x.type === type)) {
    try { await l.fn({ type, target: where, preventDefault() {}, stopPropagation() {} }); } catch (err) { p.handlerErrors.push(err); }
  }
}
/** Where an element stands (top, left): its style prop's, then what was written straight onto its node. */
function placedAt(p, el) {
  const out = {};
  const st = el && el.props && el.props.style;
  if (st && typeof st === 'object') for (const k of ['top', 'left']) if (st[k] !== undefined) out[k] = st[k];
  for (const [id, x] of p.refElements) {
    if (x !== el || !p.refLive.has(id)) continue;
    const n = p.refNodes.get(id);
    if (n && n.style) for (const k of ['top', 'left']) if (n.style[k] !== undefined && n.style[k] !== '') out[k] = n.style[k];
  }
  return out;
}

// ── mounting ─────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Mount the Explorer's routes at o.at as the owner. o.world is the graph (pets by default); o.answers replaces a read's
 * answers by kind (an answer, a queue, a function of the call, hold(), or null for the fake's); o.caps caps a page's
 * size by kind; o.narrow makes '(max-width: 1023px)' match; o.platform 'windows' makes navigator a Windows one;
 * o.virtuosoWindow is how many items the Virtuoso stub draws.
 */
async function open(o = {}) {
  const p = { status: [], router: makeRouter(o.at), handlerErrors: [], focused: [], keyListeners: [], domListeners: [], resizeObservers: [], holdFrames: false, frameQueue: [], preview: null, refNodes: new Map(), refElements: new Map(), refLive: new Set(), setProps: new Map(), boxFor: null };
  p.world = o.world || petsWorld();
  p.f = makeFetch(p.world, o.answers || {}, o.caps || {});
  const { win, doc } = fakeWindow(p, { narrow: !!o.narrow, platform: o.platform || 'mac' });
  p.restore = install({
    window: win, document: doc, fetch: p.f.fetch, navigator: win.navigator, matchMedia: win.matchMedia,
    ResizeObserver: win.ResizeObserver, IntersectionObserver: win.IntersectionObserver, requestAnimationFrame: win.requestAnimationFrame, cancelAnimationFrame: win.cancelAnimationFrame,
  });
  try {
    const ref = { router: p.router, unmatched: [], virt: { last: null, renders: 0, window: o.virtuosoWindow === undefined ? Infinity : o.virtuosoWindow } };
    p.ref = ref;
    p.virt = ref.virt;
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => attachRefs(p, tree) });
    ref.React = p.env.React;
    let mod;
    try { mod = p.env.load(ROUTES); } catch (err) { throw new Error(`explorerRoutes.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    assert(Array.isArray(routes), 'explorerRoutes.jsx exports the Explorer\'s child routes');
    const { ToastProvider } = p.env.load(TOAST_CONTEXT);
    const panels = p.env.load(PANELS);
    const trail = p.env.load(TRAIL);
    const h = p.env.h;
    const { Outlet } = ref.routerModule;
    const context = { onReadStatus: (s) => { p.status.push(s); }, role: 'owner' };
    function Probe() { p.preview = panels.usePanels().preview; return null; }
    // The stand-in for ExplorerPage: the trail's links, the panels and the toast, around the outlet.
    function ExplorerShell() {
      const t = trail.useTrail({ active: true, onReadStatus: context.onReadStatus });
      return h('div', { className: 'explorer' },
        h(panels.PanelsProvider, null,
          h(Probe),
          h(trail.TrailContext.Provider, { value: t.links }, h(ToastProvider, null, h(Outlet, { context })))));
    }
    ref.tree = [{ path: '/explorer', element: h(ExplorerShell), children: routes }];
    await p.env.mount(h(ref.RouterRoot));
    await calm(p);
    p.setNarrow = async (to) => {
      p.narrowNow = !!to;
      win.innerWidth = to ? 760 : 1440;
      for (const l of p.mediaListeners.slice()) { try { l.fn({ matches: p.narrowNow && String(l.q).replace(/\s+/g, '') === NARROW.replace(/\s+/g, ''), media: l.q }); } catch (err) { p.handlerErrors.push(err); } }
      await calm(p);
    };
    return p;
  } catch (err) {
    p.restore();
    throw err;
  }
}
async function withPage(o, body) {
  const p = await open(o);
  try {
    await body(p);
    assert(p.env.errors.length === 0, `the render raised no error; got ${show(p.env.errors.map((e) => firstLine(e && e.message)))}`);
    assert(p.f.unknown.length === 0, `the page asked for an address the test does not serve: ${show(p.f.unknown)}`);
    assert(p.ref.unmatched.length === 0, `an address matched no route: ${show(p.ref.unmatched)}`);
    assert(p.handlerErrors.length === 0, `a press raised an error: ${show(p.handlerErrors.map((e) => firstLine(e && e.message)))}`);
  } finally {
    p.restore();
  }
}

/** The harness itself: the concept page mounted, its title the concept's name, the Sets tab current. */
function sane(p, conceptName) {
  const t = p.env.tree;
  const title = visibleAll(t, (x) => x.type === 'h1' && flat(vtext(x)) === conceptName)[0];
  const tab = visibleAll(t, (x) => isLink(x) && flat(vtext(x)) === W().X177[2] && isCurrent(x))[0];
  assert(title && tab, `the harness did not mount the concept page at ${p.router.here()}: ${title ? '' : `no h1 "${conceptName}"; `}${tab ? '' : `no current tab "${W().X177[2]}"; `}the page reads ${show(flat(vtext(t)).slice(0, 200))}`);
}
function whatShows(p, conceptName) {
  const t = p.env.tree;
  const cp4 = plain(fill(W().CP4[0], { concept: conceptName }));
  if (textHas(t, cp4)) return `the tab shows today's Sets table, captioned "${cp4}" (CP4), instead`;
  return `the tab reads ${show(flat(vtext(t)).slice(0, 220))}`;
}
/** The workspace stands: the tree card titled "Sets" (CH401). Else the case stops here, saying what the tab shows. */
function needWorkspace(p, conceptName, what) {
  const c = cards(p.env.tree);
  if (c.tree) return c;
  throw new Error(`${what}: no sets workspace at ${p.router.here()}: no tree card titled "${W().CH401[0]}" (CH401, ${ADR} Decision 6); ${whatShows(p, conceptName)}`);
}

// ── WP1 (AC1) ────────────────────────────────────────────────────────────────────────────────────────────────────

test('WP1 (AC1): the bare Sets path opens Tree, with the switch "Show the sets as" · "Tree" · "Table" in its named group and Tree current; Table pushes and shows today\'s Sets table, then is current; Tree pushes back to the workspace; a selection survives the trip', caseOf('WP1', async () => {
  checkFixture();
  const k = P();
  const w = W();
  await withPage({ at: SETS(k.concept) }, async (p) => {
    sane(p, 'pets');
    const sw = theSwitch(p.env.tree, 'pets');
    if (!sw.tree || !sw.table) throw new Error(`the switch "${w.CH400[0]}" with the links "${w.CH400[1]}" and "${w.CH400[2]}" (CH400) is not drawn on the bare Sets path ${p.router.here()}; ${whatShows(p, 'pets')}`);
    const wrong = [];
    if (!sw.group) wrong.push(`the switch stands in a group named "${fill(w.CH400[3], { concept: 'pets' })}" (CH400's last form)`);
    else if (!hasText(sw.group, w.CH400[0]) && !strings(sw.group).includes(w.CH400[0])) wrong.push(`the group shows the label "${w.CH400[0]}"`);
    if (!isCurrent(sw.tree)) wrong.push(`"${w.CH400[1]}" carries aria-current="page" on the bare path; got ${show(sw.tree.props['aria-current'])}`);
    if (isCurrent(sw.table) || (sw.table.props['aria-current'] !== undefined && String(sw.table.props['aria-current']) !== 'false')) wrong.push(`"${w.CH400[2]}" carries no aria-current; got ${show(sw.table.props['aria-current'])}`);
    const c = needWorkspace(p, 'pets', 'WP1');
    const everything = plain(fill(w.CH412[0], { concept: 'pets' }));
    if (c.listTitle !== everything) wrong.push(`the list card's title reads "${everything}" (CH412's first form); got ${show(c.listTitle)}`);
    if (!sameAddress(sw.table.props.href, setsHref(k.concept, { view: 'table' }))) wrong.push(`"${w.CH400[2]}" links to ${setsHref(k.concept, { view: 'table' })}; got ${show(sw.table.props.href)}`);

    await pressSet(p, 'Indoor', 'WP1');
    const sel = setsHref(k.concept, { select: [k.Indoor] });
    if (!sameAddress(p.router.here(), sel)) wrong.push(`pressing Indoor selects it: ${sel}; got ${p.router.here()}`);
    const sw2 = theSwitch(p.env.tree, 'pets');
    const tableTo = setsHref(k.concept, { view: 'table', select: [k.Indoor] }, urlOf(p.router.here()).search);
    if (!sw2.table || !sameAddress(sw2.table.props.href, tableTo)) wrong.push(`with Indoor selected, "${w.CH400[2]}" links to ${tableTo}; got ${show(sw2.table && sw2.table.props.href)}`);
    const before = p.router.navs.length;
    await press(p, sw2.table, `"${w.CH400[2]}"`);
    const n = lastNav(p);
    if (p.router.navs.length !== before + 1 || !n || n.replace) wrong.push(`pressing "${w.CH400[2]}" pushes one entry; got ${show(p.router.navs.slice(before))}`);
    if (!sameAddress(p.router.here(), tableTo)) wrong.push(`Table's address keeps the selection: ${tableTo}; got ${p.router.here()}`);
    const t = p.env.tree;
    const cp4 = plain(fill(w.CP4[0], { concept: 'pets' }));
    if (!textHas(t, cp4)) wrong.push(`Table shows today's Sets table, captioned "${cp4}" (CP4)`);
    const heads = visibleAll(t, (x) => x.props.role === 'columnheader' || (x.type === 'th' && x.props.scope === 'col')).map((x) => headingWords(x) ?? flat(strings(x, isButton).join(' ')));
    if (!w.X121.every((h) => heads.includes(h))) wrong.push(`Table shows the headings ${show(w.X121)} (X121); got ${show(heads)}`);
    if (!visibleAll(t, (x) => isButton(x) && flat(vtext(x)) === w.CH10[0]).length) wrong.push(`Table shows "${w.CH10[0]}" (CH10) for the owner`);
    const sw3 = theSwitch(t, 'pets');
    if (!sw3.table || !isCurrent(sw3.table) || !sw3.tree || isCurrent(sw3.tree)) wrong.push(`on Table, "${w.CH400[2]}" is current and "${w.CH400[1]}" is not`);
    if (cards(t).tree) wrong.push('on Table, no tree card');
    if (sw3.tree) {
      const treeTo = setsHref(k.concept, { select: [k.Indoor] }, urlOf(p.router.here()).search);
      if (!sameAddress(sw3.tree.props.href, treeTo)) wrong.push(`on Table, "${w.CH400[1]}" links to ${treeTo}; got ${show(sw3.tree.props.href)}`);
      const b2 = p.router.navs.length;
      await press(p, sw3.tree, `"${w.CH400[1]}"`);
      if (p.router.navs.length !== b2 + 1 || lastNav(p).replace) wrong.push(`pressing "${w.CH400[1]}" pushes one entry; got ${show(p.router.navs.slice(b2))}`);
      if (!sameAddress(p.router.here(), treeTo)) wrong.push(`back on Tree the address is ${treeTo}; got ${p.router.here()}`);
      const c2 = cards(p.env.tree);
      if (!c2.tree) wrong.push('pressing Tree shows the workspace again');
      else {
        const ind = outline(p.env.tree).filter((r) => r.name === 'Indoor');
        if (!ind.length || !ind.every((r) => r.pressed)) wrong.push('back on Tree, Indoor is still selected (aria-pressed)');
        if (c2.listTitle !== 'Indoor') wrong.push(`back on Tree, the list's title reads "Indoor"; got ${show(c2.listTitle)}`);
      }
    }
    assert(wrong.length === 0, `${ADR} Decisions 1 and 2: ${wrong.join('; ')}`);
  });
}));

// ── WP2 (AC2) ────────────────────────────────────────────────────────────────────────────────────────────────────

test('WP2 (AC2): an address with a selection reopens it, in order, for one set, two, the no-set row; repeats and unknown keys settle once with replace, and not before the sets read is in; Back and Forward move between selections with no read', caseOf('WP2', async () => {
  const k = P();
  const w = W();
  const o = oracle(petsWorld(), k.concept);
  const wrong = [];
  const UNKNOWN = K('unknown:set');

  await withPage({ at: setsHref(k.concept, { select: [k.Dogs] }) }, async (p) => {
    sane(p, 'pets');
    needWorkspace(p, 'pets', `WP2: ?select={Dogs}`);
    await openRow(p, 'Indoor', 0, 'WP2');
    await openRow(p, 'Outdoor', 0, 'WP2');
    const rows = outline(p.env.tree);
    const dogs = rows.filter((r) => r.name === 'Dogs');
    if (dogs.length !== 2 || !dogs.every((r) => r.pressed)) wrong.push(`?select={Dogs}: Dogs is pressed on both its rows; got ${show(dogs.map((r) => r.pressed))}`);
    const others = rows.filter((r) => r.name !== 'Dogs' && r.pressed).map((r) => r.name);
    if (others.length) wrong.push(`?select={Dogs}: no other row is pressed; got ${show(others)}`);
    if (cards(p.env.tree).listTitle !== 'Dogs') wrong.push(`?select={Dogs}: the list's title reads "Dogs" (CH412); got ${show(cards(p.env.tree).listTitle)}`);
    if (show(rowKeys(p.env.tree)) !== show(o.matching([k.Dogs]))) wrong.push('?select={Dogs}: the list holds Dogs\' elements');
    if (p.router.navs.length) wrong.push(`?select={Dogs}: a settled address is not rewritten; got ${show(p.router.navs)}`);
  });

  await withPage({ at: setsHref(k.concept, { select: [k.Cats, k.Dogs] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WP2: ?select={Cats}.{Dogs}');
    const title = `Cats${joiner()}Dogs`;
    if (cards(p.env.tree).listTitle !== title) wrong.push(`?select={Cats}.{Dogs}: the title reads "${title}" (CH412's third form), in that order; got ${show(cards(p.env.tree).listTitle)}`);
    const lc = cards(p.env.tree).list;
    const xs = lc ? visibleAll(lc, (x) => isButton(x) && tplRe(w.CH414[1]).test(accName(p.env.tree, x))).map((x) => tplRe(w.CH414[1]).exec(accName(p.env.tree, x))[1]) : [];
    if (show(xs) !== show(['Cats', 'Dogs'])) wrong.push(`?select={Cats}.{Dogs}: the bar's tags are Cats then Dogs; got ${show(xs)}`);
  });

  await withPage({ at: setsHref(k.concept, { select: ['none'] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WP2: ?select=none');
    if (cards(p.env.tree).listTitle !== w.CH412[3]) wrong.push(`?select=none: the title reads "${w.CH412[3]}"; got ${show(cards(p.env.tree).listTitle)}`);
    const none = outline(p.env.tree).find((r) => r.name === w.CH402[0]);
    if (!none || !none.pressed) wrong.push(`?select=none: the no-set row (CH402) is pressed`);
    if (show(rowKeys(p.env.tree)) !== show(o.noneKeys)) wrong.push(`?select=none: the list holds the no-set row's elements ${show(o.noneKeys)}; got ${show(rowKeys(p.env.tree))}`);
  });

  const settles = [
    [[k.Dogs, k.Dogs, k.Cats], [k.Dogs, k.Cats], `Dogs${joiner()}Cats`, 'a repeated key keeps its first place'],
    [['none', k.Dogs], [k.Dogs], 'Dogs', 'none counts only alone'],
    [[k.Pets, k.Dogs], [k.Dogs], 'Dogs', 'the superset\'s own key drops'],
    [[UNKNOWN, k.Dogs], [k.Dogs], 'Dogs', 'a key the tree does not hold drops'],
    [[UNKNOWN], [], plain(fill(w.CH412[0], { concept: 'pets' })), 'nothing left selects the superset'],
  ];
  for (const [given, settled, title, why] of settles) {
    const h = hold();
    const at = setsHref(k.concept, { select: given });
    await withPage({ at, answers: { sets: h } }, async (p) => {
      const early = p.router.navs.length;
      h.release(null);
      await calm(p);
      needWorkspace(p, 'pets', `WP2: ${at}`);
      const what = `${at} (${why})`;
      if (early) wrong.push(`${what}: nothing is rewritten before the sets read is in; got ${show(p.router.navs.slice(0, early))}`);
      const reps = p.router.navs.filter((n) => n.replace);
      const want = setsHref(k.concept, { select: settled });
      if (reps.length !== 1 || !sameAddress(reps[0].to, want) || p.router.navs.some((n) => !n.replace)) wrong.push(`${what}: rewritten once, with replace, to ${want}; got ${show(p.router.navs)}`);
      if (cards(p.env.tree).listTitle !== title) wrong.push(`${what}: the title reads "${title}"; got ${show(cards(p.env.tree).listTitle)}`);
    });
  }

  await withPage({ at: SETS(k.concept) }, async (p) => {
    needWorkspace(p, 'pets', 'WP2: the bare path');
    await openRow(p, 'Indoor', 0, 'WP2');
    const n0 = p.router.navs.length;
    if (n0) wrong.push(`opening a row writes no address; got ${show(p.router.navs)}`);
    await pressSet(p, 'Cats', 'WP2');
    await pressSet(p, 'Dogs', 'WP2', { meta: true });
    const pushed = p.router.navs.slice(n0);
    const want = [setsHref(k.concept, { select: [k.Cats] }), setsHref(k.concept, { select: [k.Cats, k.Dogs] })];
    if (pushed.length !== 2 || pushed.some((n) => n.replace) || !pushed.every((n, i) => sameAddress(n.to, want[i]))) wrong.push(`pressing Cats, then ⌘-pressing Dogs, pushes ${show(want)}; got ${show(pushed)}`);
    const r0 = reads(p).length;
    if (p.router.at > 0) {
      await back(p);
      const rows = outline(p.env.tree);
      if (cards(p.env.tree).listTitle !== 'Cats' || !rows.find((r) => r.name === 'Cats' && r.pressed) || rows.find((r) => r.name === 'Dogs' && r.pressed)) wrong.push(`Back shows Cats alone; got the title ${show(cards(p.env.tree).listTitle)}`);
      await forward(p);
      if (cards(p.env.tree).listTitle !== `Cats${joiner()}Dogs`) wrong.push(`Forward shows Cats and Dogs; got the title ${show(cards(p.env.tree).listTitle)}`);
      if (!outline(p.env.tree).find((r) => r.name === 'Cats')) wrong.push('Back and Forward keep Indoor open');
    }
    if (reads(p).length !== r0) wrong.push(`Back and Forward send no read; got ${show(reads(p).slice(r0).map((c) => c.url))}`);
  });
  assert(wrong.length === 0, `${ADR} Decision 2: ${wrong.join('; ')}`);
}));

// ── WP3 (AC3) ────────────────────────────────────────────────────────────────────────────────────────────────────

/** The CH405 form a row's count speaks, its {d} the read's own `elements` for the set. */
function countHint(o, r, concept) {
  const w = W();
  if (r.kind === 'superset') return plain(fill(w.CH405[2], { t: o.all, concept }));
  if (r.kind === 'none') return plain(fill(w.CH405[3], { t: o.none }));
  const d = o.direct(r.key);
  return r.hasKids ? fill(w.CH405[0], { d, set: r.name, t: o.total(r.key) }) : fill(w.CH405[1], { d, set: r.name });
}
const countOf = (o, r) => (r.kind === 'superset' ? o.all : r.kind === 'none' ? o.none : o.total(r.key));
/** Each drawn row against the oracle's: name, count, the count's words at the end of the button's name, the triangle. */
function compareRows(drawn, want, o, concept, what, wrong, { counts = true } = {}) {
  if (show(names(drawn)) !== show(want.map((r) => r.name))) { wrong.push(`${what}: the outline reads ${show(want.map((r) => r.name))}; got ${show(names(drawn))}`); return; }
  want.forEach((r, i) => {
    const d = drawn[i];
    const where = `${what}, row ${i + 1} (${r.name})`;
    if (r.loop) return;
    if (counts) {
      const c = countOf(o, r).toLocaleString('en-US');
      if (d.count !== c) wrong.push(`${where}: the count reads ${c}; got ${show(d.count)}`);
      const hint = countHint(o, r, concept);
      if (!d.acc.startsWith(r.name) || !d.acc.endsWith(hint)) wrong.push(`${where}: the set button's accessible name is the name, then "${hint}" (CH405); got ${show(d.acc)}`);
    }
    if (r.kind === 'set' && r.hasKids !== !!d.triangle) wrong.push(`${where}: ${r.hasKids ? 'has' : 'has no'} triangle`);
    if (r.kind !== 'set' && (d.triangle || d.cap)) wrong.push(`${where}: no triangle and no "∩"`);
  });
}

test('WP3 (AC3): the outline opens with the superset (X183, every element), the no-set row (CH402) and the level-1 sets A to Z closed; rows open by their triangle (CH408); counts, CH405, CH403, CH404, CH406 and "Open {other}" agree with the graph; open rows survive selecting and filtering; the filter box past 10 rows keeps parents and reads X80; CH409', caseOf('WP3', async () => {
  const k = P();
  const w = W();
  const world = petsWorld();
  const o = oracle(world, k.concept);
  const wrong = [];
  await withPage({ at: SETS(k.concept) }, async (p) => {
    sane(p, 'pets');
    needWorkspace(p, 'pets', 'WP3');
    const open = new Set([o.sup]);
    const rows0 = outline(p.env.tree);
    compareRows(rows0, o.visible(open), o, 'pets', 'as it opens', wrong);
    const sup = rows0[0];
    if (sup && !sup.text.includes(w.X183[1])) wrong.push(`the superset's row carries the caption "${w.X183[1]}" (X183)`);
    for (const r of rows0.filter((x) => x.triangle)) if (r.triangleName !== fill(w.CH408[0], { set: r.name })) wrong.push(`${r.name}'s triangle is named "${fill(w.CH408[0], { set: r.name })}" while closed; got ${show(r.triangleName)}`);

    // The hint opens on focus, with the same sentence.
    const ind = rowOf(p.env.tree, 'Indoor');
    if (ind) {
      const sentence = countHint(o, o.full.find((r) => r.key === k.Indoor), 'pets');
      const seen = () => visibleAll(p.env.tree, (x) => (x.children || []).some((c) => typeof c === 'string' && c.includes(sentence)) || flat(vtext(x)) === sentence).length;
      const before = seen();
      await focusOn(p, ind.button);
      if (seen() <= before) wrong.push(`focus on Indoor's set button opens its hint, reading "${sentence}" (CH405)`);
    }

    await openRow(p, 'Indoor', 0, 'WP3');
    open.add(`${o.sup}/${k.Indoor}`);
    const ind2 = rowOf(p.env.tree, 'Indoor');
    if (!ind2 || ind2.triangleName !== fill(w.CH408[1], { set: 'Indoor' })) wrong.push(`opened, Indoor's triangle is named "${fill(w.CH408[1], { set: 'Indoor' })}"; got ${show(ind2 && ind2.triangleName)}`);
    compareRows(outline(p.env.tree), o.visible(open), o, 'pets', 'Indoor opened', wrong);
    const dogsIn = rowOf(p.env.tree, 'Dogs', 0);
    if (dogsIn && !dogsIn.text.includes(fill(w.CH403[0], { other: 'Outdoor' }))) wrong.push(`Dogs under Indoor reads "${fill(w.CH403[0], { other: 'Outdoor' })}" (CH403)`);
    if (ind2 && !ind2.text.includes(fill(w.CH403[0], { other: 'Kittens' }))) wrong.push(`Indoor, also held by Kittens, reads "${fill(w.CH403[0], { other: 'Kittens' })}" (CH403)`);
    const shared = rowOf(p.env.tree, 'Shared');
    if (shared && !shared.text.includes(fill(w.CH403[0], { other: 'Garden' }))) wrong.push(`Shared reads "${fill(w.CH403[0], { other: 'Garden' })}", naming a holder outside the walk (CH403)`);

    await openRow(p, 'Outdoor', 0, 'WP3');
    open.add(`${o.sup}/${k.Outdoor}`);
    const dogsOut = rowOf(p.env.tree, 'Dogs', 1);
    if (!dogsOut || !dogsOut.text.includes(fill(w.CH403[0], { other: 'Indoor' }))) wrong.push(`Dogs under Outdoor reads "${fill(w.CH403[0], { other: 'Indoor' })}" (CH403)`);

    await openRow(p, 'Cats', 0, 'WP3');
    open.add(`${o.sup}/${k.Indoor}/${k.Cats}`);
    await openRow(p, 'Kittens', 0, 'WP3');
    open.add(`${o.sup}/${k.Indoor}/${k.Cats}/${k.Kittens}`);
    const loop = rowOf(p.env.tree, 'Indoor', 1);
    if (!loop) wrong.push('under Kittens, Indoor stands once more');
    else {
      if (!loop.text.includes(w.CH404[0])) wrong.push(`the loop row reads "${w.CH404[0]}" (CH404)`);
      if (loop.triangle) wrong.push('the loop row has no triangle');
      const sentence = fill(w.CH404[1], { set: 'Indoor' });
      const described = [loop.button, loop.row].some((x) => String(x.props['aria-describedby'] || '').split(/\s+/).filter(Boolean).some((id) => { const n = byId(p.env.tree, id); return n && flat(text(n)) === sentence; }));
      if (!described) wrong.push(`the loop row carries "${sentence}" (CH404) through aria-describedby`);
      // Its count holds the sets below it, so its words are the form for a set with sets below (review round 1).
      const loopHint = fill(w.CH405[0], { d: o.direct(k.Indoor), set: 'Indoor', t: o.total(k.Indoor) });
      if (!loop.acc.endsWith(loopHint)) wrong.push(`the loop row's count counts the sets below Indoor, so its set button's name ends "${loopHint}" (CH405's form for a set with sets below); got ${show(loop.acc)}`);
    }
    // A row's caption is part of what a screen reader hears: the set button names it in aria-describedby (review round 1).
    const describedBy = (r, sentence) => !!r && String(r.button.props['aria-describedby'] || '').split(/\s+/).filter(Boolean).some((id) => { const n = byId(p.env.tree, id); return n && flat(text(n)) === sentence; });
    const supRow = outline(p.env.tree)[0];
    if (!describedBy(supRow, w.X183[1])) wrong.push(`the superset's set button is described by its caption "${w.X183[1]}" (X183), through aria-describedby`);
    const dogsCap = fill(w.CH403[0], { other: 'Indoor' });
    if (!describedBy(rowOf(p.env.tree, 'Dogs', 1), dogsCap)) wrong.push(`Dogs under Outdoor's set button is described by its caption "${dogsCap}" (CH403)`);
    if (loop && !describedBy(loop, w.CH404[0])) wrong.push(`the loop row's set button is described by its caption "${w.CH404[0]}" (CH404) as well as its sentence`);

    const wild = rowOf(p.env.tree, 'Wild');
    if (wild) {
      const cap = plain(fill(w.CH406[0], { other: 'wildlife' }));
      if (!wild.text.includes(cap)) wrong.push(`Wild reads "${cap}" (CH406)`);
      if (!describedBy(wild, cap)) wrong.push(`Wild's set button is described by its caption "${cap}" (CH406)`);
      const linkTo = wild.open;
      const name = fill(w.CH406[1], { other: 'wildlife' });
      if (!linkTo || flat(vtext(linkTo)) !== name) wrong.push(`Wild's row holds the link "${name}" (CH406)`);
      else {
        const u = urlOf(linkTo.props.href);
        if (u.pathname !== SETS(k.wildlife) || u.searchParams.has('view') || u.searchParams.has('select') || !routeEndsInSets(linkTo.props.href, k.concept)) wrong.push(`"${name}" opens wildlife's sets workspace, ${SETS(k.wildlife)}, with the route's sets step; got ${show(linkTo.props.href)}`);
      }
    }
    await openRow(p, 'Wild', 0, 'WP3');
    open.add(`${o.sup}/${k.Wild}`);
    compareRows(outline(p.env.tree), o.visible(open), o, 'pets', 'fully open', wrong);

    // Open rows survive selecting and filtering.
    const full = names(outline(p.env.tree));
    await pressSet(p, 'Dogs', 'WP3');
    if (show(names(outline(p.env.tree))) !== show(full)) wrong.push(`selecting Dogs keeps every open row open; got ${show(names(outline(p.env.tree)))}`);
    const box = boxLabelled(p.env.tree, cards(p.env.tree).tree, w.X79[3]);
    if (!box) wrong.push(`pets opens fully to ${o.full.length} rows, so the box "${w.X79[3]}" (X79) stands over the tree`);
    else {
      await type(p, box, 'DOG', 'the tree\'s filter box');
      const want = [o.full[0].name, w.CH402[0], 'Indoor', 'Dogs', 'Outdoor', 'Dogs'];
      if (show(names(outline(p.env.tree))) !== show(want)) wrong.push(`filtering "DOG" draws ${show(want)}, Dogs' parents in view; got ${show(names(outline(p.env.tree)))}`);
      // While the filter holds text, the rows open by match, so a triangle would change nothing in view: none shows (review round 1).
      const tri = outline(p.env.tree).filter((r) => r.triangle).map((r) => r.name);
      if (tri.length) wrong.push(`while the tree is filtered, no row shows a triangle, since the filter decides what is open; got one on ${show(tri)}`);
      await type(p, boxLabelled(p.env.tree, cards(p.env.tree).tree, w.X79[3]), 'fox', 'the tree\'s filter box');
      const fox = [o.full[0].name, w.CH402[0], 'Wild', 'Foxes'];
      if (show(names(outline(p.env.tree))) !== show(fox)) wrong.push(`filtering "fox" draws ${show(fox)}; got ${show(names(outline(p.env.tree)))}`);
      await type(p, boxLabelled(p.env.tree, cards(p.env.tree).tree, w.X79[3]), 'zzz', 'the tree\'s filter box');
      const x80 = fill(w.X80[0], { thing: w.FILLS.setThing, text: 'zzz' });
      if (!textHas(cards(p.env.tree).tree, x80)) wrong.push(`a filter that matches no set reads "${x80}" (X80)`);
      if (show(names(outline(p.env.tree))) !== show([o.full[0].name, w.CH402[0]])) wrong.push(`a filter that matches nothing keeps only the superset's row and the no-set row; got ${show(names(outline(p.env.tree)))}`);
      await type(p, boxLabelled(p.env.tree, cards(p.env.tree).tree, w.X79[3]), '', 'the tree\'s filter box');
      if (show(names(outline(p.env.tree))) !== show(full)) wrong.push(`clearing the filter shows the rows open before it; got ${show(names(outline(p.env.tree)))}`);
    }
  });

  for (const [key, label, rowsWanted, shows] of [[k.ten, 'ten', 10, false], [k.eleven, 'eleven', 11, true]]) {
    await withPage({ at: SETS(key) }, async (p) => {
      sane(p, label);
      const c = needWorkspace(p, label, `WP3 (${label})`);
      const box = boxLabelled(p.env.tree, c.tree, w.X79[3]);
      if (!!box !== shows) wrong.push(`${label}, whose outline opens fully to ${rowsWanted} rows, ${shows ? 'shows' : 'shows no'} box "${w.X79[3]}" (X79)`);
    });
  }

  await withPage({ at: SETS(k.lonely) }, async (p) => {
    sane(p, 'lonely');
    needWorkspace(p, 'lonely', 'WP3 (lonely)');
    const rows = outline(p.env.tree);
    const line = plain(fill(w.CH409[0], { concept: 'lonely' }));
    const at = visibleAll(p.env.tree, (x) => flat(vtext(x)) === line)[0];
    if (show(names(rows)) !== show(['Lonely ones', w.CH402[0]])) wrong.push(`lonely draws only its superset's row and the no-set row; got ${show(names(rows))}`);
    if (!at || (rows[1] && order(p.env.tree, at) < order(p.env.tree, rows[1].button))) wrong.push(`under them stands "${line}" (CH409)`);
  });
  assert(wrong.length === 0, `${ADR} Decisions 5, 6 and 7: ${wrong.join('; ')}`);
}));

// ── WP4 (AC4) ────────────────────────────────────────────────────────────────────────────────────────────────────

test('WP4 (AC4): a press selects a set alone; ⌘- or Ctrl-press and "∩" (CH407) toggle it; the superset\'s and the no-set rows have no "∩" and select alone; the last set out selects the superset; a set is pressed on every row; the list holds exactly the matching elements; the bar (CH414) with its ×\'s and Clear', caseOf('WP4', async () => {
  const k = P();
  const w = W();
  const o = oracle(petsWorld(), k.concept);
  const wrong = [];
  await withPage({ at: SETS(k.concept) }, async (p) => {
    sane(p, 'pets');
    needWorkspace(p, 'pets', 'WP4');
    await openRow(p, 'Indoor', 0, 'WP4');
    await openRow(p, 'Outdoor', 0, 'WP4');
    const here = (sel) => sameAddress(p.router.here(), setsHref(k.concept, { select: sel }));
    const step = async (what, act, sel) => {
      const n0 = p.router.navs.length;
      await act();
      const pushed = p.router.navs.slice(n0);
      if (pushed.length !== 1 || pushed[0].replace || !here(sel)) wrong.push(`${what}: one push to ${setsHref(k.concept, { select: sel })}; got ${show(pushed)}`);
      const listed = rowKeys(p.env.tree);
      if (sel[0] !== 'none' && show(listed) !== show(o.matching(sel))) wrong.push(`${what}: the list holds ${show(o.matching(sel).map(o.nameOf))}; got ${show(listed.map(o.nameOf))}`);
    };
    const capOf = (name) => { const r = rowOf(p.env.tree, name); return r && r.cap; };

    const r0 = outline(p.env.tree);
    for (const r of r0) {
      if (r.name === r0[0].name || r.name === w.CH402[0]) { if (r.cap) wrong.push(`${r.name}'s row has no "∩"`); continue; }
      if (!r.cap) { wrong.push(`${r.name}'s row ends with "∩" (CH407)`); continue; }
      if (accName(p.env.tree, r.cap) !== fill(w.CH407[1], { set: r.name }) || flat(vtext(r.cap)) !== w.CH407[0]) wrong.push(`${r.name}'s "∩" shows "${w.CH407[0]}" and is named "${fill(w.CH407[1], { set: r.name })}"; got ${show([flat(vtext(r.cap)), accName(p.env.tree, r.cap)])}`);
      if (isPressed(r.cap) || r.cap.props['aria-pressed'] === undefined) wrong.push(`${r.name}'s "∩" is a toggle, not pressed while the superset is selected`);
    }
    if (show(rowKeys(p.env.tree)) !== show(o.matching([]))) wrong.push(`the superset lists every element; got ${show(rowKeys(p.env.tree).map(o.nameOf))}`);

    await step('a press on Indoor', () => pressSet(p, 'Indoor', 'WP4'), [k.Indoor]);
    await step('⌘-press on Outdoor', () => pressSet(p, 'Outdoor', 'WP4', { meta: true }), [k.Indoor, k.Outdoor]);
    await step('Ctrl-press on Shared', () => pressSet(p, 'Shared', 'WP4', { ctrl: true }), [k.Indoor, k.Outdoor, k.Shared]);
    await step('⌘-press on Outdoor again takes it out in place', () => pressSet(p, 'Outdoor', 'WP4', { meta: true }), [k.Indoor, k.Shared]);
    const sc = capOf('Shared');
    if (sc && !isPressed(sc)) wrong.push('Shared\'s "∩" is pressed while Shared is selected');
    await step('"∩" on Shared takes it out', () => press(p, capOf('Shared'), 'Shared\'s ∩'), [k.Indoor]);
    await step('"∩" on Indoor, the last set, selects the superset', () => press(p, capOf('Indoor'), 'Indoor\'s ∩'), []);
    await step('"∩" on Wild while the superset is selected selects Wild alone', () => press(p, capOf('Wild'), 'Wild\'s ∩'), [k.Wild]);
    const wc = capOf('Wild');
    if (wc && !isPressed(wc)) wrong.push('Wild\'s "∩" is pressed while Wild is selected');
    await step('⌘-press on the no-set row selects it alone', () => pressSet(p, w.CH402[0], 'WP4', { meta: true }), ['none']);
    if (show(rowKeys(p.env.tree)) !== show(o.noneKeys)) wrong.push(`the no-set row lists ${show(o.noneKeys.map(o.nameOf))}; got ${show(rowKeys(p.env.tree).map(o.nameOf))}`);
    await step('⌘-press on the superset\'s row selects it alone', () => pressSet(p, r0[0] ? r0[0].name : 'Pets', 'WP4', { meta: true }), []);
    await step('a press on Dogs', () => pressSet(p, 'Dogs', 'WP4'), [k.Dogs]);
    const dogs = outline(p.env.tree).filter((r) => r.name === 'Dogs');
    if (dogs.length !== 2 || !dogs.every((r) => r.pressed && r.cap && isPressed(r.cap))) wrong.push(`Dogs selected is pressed on both its rows, its "∩" too; got ${show(dogs.map((r) => [r.pressed, r.cap && isPressed(r.cap)]))}`);
    if (cards(p.env.tree).list && visibleAll(cards(p.env.tree).list, (x) => (x.children || []).includes(w.CH414[0])).length) wrong.push(`with one set selected, no bar "${w.CH414[0]}"`);
    await step('a press on Cats, then', () => pressSet(p, 'Cats', 'WP4'), [k.Cats]);
    await step('⌘-press on Dogs lists what both hold', () => pressSet(p, 'Dogs', 'WP4', { meta: true }), [k.Cats, k.Dogs]);
    await step('a press on Indoor, then', () => pressSet(p, 'Indoor', 'WP4'), [k.Indoor]);
    await step('⌘-press on Outdoor lists what both hold', () => pressSet(p, 'Outdoor', 'WP4', { meta: true }), [k.Indoor, k.Outdoor]);

    // The bar of selected sets.
    const lc = cards(p.env.tree).list;
    if (!lc) wrong.push('the list card stands');
    else {
      const t = p.env.tree;
      const label = visibleAll(lc, (x) => strings(x).length && (x.children || []).some((c) => typeof c === 'string' && c.trim() === w.CH414[0]))[0];
      const xs = visibleAll(lc, (x) => isButton(x) && tplRe(w.CH414[1]).test(accName(t, x)));
      const clear = visibleAll(lc, (x) => isButton(x) && flat(vtext(x)) === w.CH414[2])[0];
      if (!label) wrong.push(`with two sets selected, the bar reads "${w.CH414[0]}" (CH414)`);
      if (show(xs.map((x) => accName(t, x))) !== show(['Indoor', 'Outdoor'].map((s) => fill(w.CH414[1], { set: s })))) wrong.push(`the bar's ×'s are named ${show(['Indoor', 'Outdoor'].map((s) => fill(w.CH414[1], { set: s })))}, in selection order; got ${show(xs.map((x) => accName(t, x)))}`);
      if (!clear || accName(t, clear) !== w.CH414[3]) wrong.push(`the bar ends with "${w.CH414[2]}", named "${w.CH414[3]}"`);
      const ord = [label, ...xs, clear].filter(Boolean).map((x) => order(t, x));
      if (ord.some((v, i) => i > 0 && v < ord[i - 1])) wrong.push('the bar reads "Selected", then the tags, then "Clear"');
      if (xs[0]) await step('the bar\'s × on Indoor takes it out', () => press(p, xs[0], 'Indoor\'s × in the bar'), [k.Outdoor]);
      await step('⌘-press on Indoor', () => pressSet(p, 'Indoor', 'WP4', { meta: true }), [k.Outdoor, k.Indoor]);
      const lc2 = cards(p.env.tree).list;
      const clear2 = lc2 && visibleAll(lc2, (x) => isButton(x) && flat(vtext(x)) === w.CH414[2])[0];
      if (clear2) await step('"Clear" selects the superset', () => press(p, clear2, '"Clear"'), []);
    }
  });
  assert(wrong.length === 0, `${ADR} Decision 8: ${wrong.join('; ')}`);
}));

// ── WP5 (AC5) ────────────────────────────────────────────────────────────────────────────────────────────────────

const CHANGE_NAMES = () => {
  const w = W();
  return [tplRe(w.CH418[1]), tplRe(w.CH420[1]), tplRe(w.CH421[0]), tplRe(w.CH421[1]), tplRe(w.CH127[0])];
};
/** The tree's caption, word for word: CH401's second form filled, alone or followed by its third (concept-sets-workspace
 *  #5, whose WD2 says who sees it). */
function captioned(treeCard, second, alt) {
  const both = `${second} ${plain(fill(W().CH401[2], { alt }))}`;
  return visibleAll(treeCard, (x) => [second, both].includes(flat(vtext(x)))).length > 0;
}
/** What can be dragged in the two cards, but for an element's own row (concept-sets-workspace #5): a set, a tag, a name. */
function dragsBesideRows(p) {
  const c = cards(p.env.tree);
  const can = (x) => x.props.draggable === true || x.props.draggable === 'true' || typeof x.props.onDragStart === 'function';
  return [c.tree, c.list].filter(Boolean).flatMap((s) => all(s, (x) => isNode(x) && can(x) && !(c.list && contains(c.list, x) && classesOf(x).includes('explorer-set-list-row'))))
    .map((x) => `${x.type} "${flat(vtext(x)).slice(0, 40)}"`);
}

test('WP5 (AC5): the list\'s title and line (CH412, CH413); its filter box past 10 rows; each row A to Z with its name link, its direct sets as tags (CH419) that select, and "Preview" (X69); CH415, X107 and X108; nothing to drag but an element\'s row, and the tree\'s caption exactly CH401\'s second form, then at most its third', caseOf('WP5', async () => {
  const k = P();
  const w = W();
  const world = petsWorld();
  const o = oracle(world, k.concept);
  const wrong = [];
  await withPage({ at: setsHref(k.concept, { select: [k.Indoor] }) }, async (p) => {
    sane(p, 'pets');
    const c = needWorkspace(p, 'pets', 'WP5');
    const t = p.env.tree;
    const want = o.matching([k.Indoor]);
    if (c.listTitle !== 'Indoor') wrong.push(`the title names the selection: "Indoor" (CH412); got ${show(c.listTitle)}`);
    const count = countWords(want.length);
    const sentence = fill(w.CH413[1], { set: 'Indoor' });
    const line = c.list && visibleAll(c.list, (x) => { const s = flat(vtext(x)); return s.includes(count) && s.includes(sentence) && s.indexOf(count) < s.indexOf(sentence); }).length;
    if (!line) wrong.push(`the line under the title reads "${count}", then "${sentence}" (CH413)`);
    if (c.list && boxLabelled(t, c.list, w.X79[2])) wrong.push(`with ${want.length} rows, no box "${w.X79[2]}"`);
    const rows = listRows(t);
    if (show(rows.map((r) => r.key)) !== show(want)) wrong.push(`the rows, A to Z: ${show(want.map(o.nameOf))}; got ${show(rows.map((r) => r.name))}`);
    for (const r of rows) {
      const u = urlOf(r.href);
      if (u.searchParams.get('from') !== k.concept || !routeEndsInSets(r.href, k.concept)) wrong.push(`${r.name}'s name links to its word page seen from pets, with the route's sets step; got ${show(r.href)}`);
      const tags = o.tagsOf(r.key);
      if (show(r.tagNames) !== show(tags)) wrong.push(`${r.name}'s tags, its direct sets but the superset, A to Z, each named "${w.CH419[0]}": ${show(tags)}; got ${show(r.tagNames)}`);
      if (!r.preview) wrong.push(`${r.name}'s row ends with "${w.X69[0]}" (X69)`);
      else if (accName(t, r.preview) !== fill(w.AN1[0], { name: r.name })) wrong.push(`${r.name}'s "${w.X69[0]}" is named "${fill(w.AN1[0], { name: r.name })}" (AN1); got ${show(accName(t, r.preview))}`);
      if (r.preview && order(t, r.preview) < Math.max(order(t, r.link), ...r.tags.map((x) => order(t, x)))) wrong.push(`${r.name}'s "${w.X69[0]}" comes after its name and tags`);
    }
    const milo = rows.find((r) => r.name === 'Milo');
    if (milo && milo.preview) {
      await press(p, milo.preview, 'Milo\'s Preview');
      if (!p.preview || p.preview.key !== k.el('Milo')) wrong.push(`Milo's "${w.X69[0]}" opens the preview panel for Milo; got ${show(p.preview && { kind: p.preview.kind, key: p.preview.key })}`);
      const after = listRows(p.env.tree);
      const m2 = after.find((r) => r.name === 'Milo');
      const others = after.filter((r) => r.name !== 'Milo' && r.preview && isPressed(r.preview)).map((r) => r.name);
      if (!m2 || !m2.preview || !isPressed(m2.preview) || others.length) wrong.push(`"${w.X69[0]}" is pressed for Milo alone; got Milo ${show(m2 && m2.preview && m2.preview.props['aria-pressed'])}, others ${show(others)}`);
    }
    const coco = listRows(p.env.tree).find((r) => r.name === 'Coco');
    const tag = coco && coco.tags.find((x) => accName(p.env.tree, x) === fill(w.CH419[0], { set: 'Outdoor' }));
    if (!tag) wrong.push(`Coco's row holds the tag "${fill(w.CH419[0], { set: 'Outdoor' })}"`);
    else {
      const n0 = p.router.navs.length;
      await press(p, tag, 'Coco\'s tag Outdoor');
      const n = p.router.navs.slice(n0);
      if (n.length !== 1 || n[0].replace || !sameAddress(n[0].to, setsHref(k.concept, { select: [k.Outdoor] }))) wrong.push(`pressing a tag's name selects that set alone, with one push; got ${show(n)}`);
    }
    // Stories concept-sets-workspace #4 and #5 add the change controls and the drag of a row (their own suites check
    // them): nothing else here can be dragged.
    const bad = dragsBesideRows(p);
    if (bad.length) wrong.push(`nothing to drag but an element's row; got ${show(bad)}`);
  });

  await withPage({ at: SETS(k.concept) }, async (p) => {
    const c = needWorkspace(p, 'pets', 'WP5 (the superset)');
    const t = p.env.tree;
    const count = countWords(o.all);
    if (!c.list || !visibleAll(c.list, (x) => flat(vtext(x)) === count).length) wrong.push(`the superset's line reads "${count}" alone (CH413)`);
    const caption = plain(fill(w.CH401[1], { concept: 'pets', key: w.KEY.mac }));
    if (!c.tree || !captioned(c.tree, caption, '⌥')) wrong.push(`on a Mac the tree's caption is exactly "${caption}" (CH401's second form), then at most its third`);
    const bad = dragsBesideRows(p);
    if (bad.length) wrong.push(`nothing to drag but an element's row on the superset's list; got ${show(bad)}`);
    const box = c.list && boxLabelled(t, c.list, w.X79[2]);
    if (!box) wrong.push(`with ${o.all} rows, the box "${w.X79[2]}" (X79) stands over the list`);
    else {
      await type(p, box, 'MIL', 'the list\'s filter box');
      if (show(listRows(p.env.tree).map((r) => r.name)) !== show(['Milo'])) wrong.push(`filtering "MIL" leaves Milo; got ${show(listRows(p.env.tree).map((r) => r.name))}`);
      await type(p, boxLabelled(p.env.tree, cards(p.env.tree).list, w.X79[2]), 'zzz', 'the list\'s filter box');
      const x80 = fill(w.X80[0], { thing: w.FILLS.elementThing, text: 'zzz' });
      if (!textHas(cards(p.env.tree).list, x80) || listRows(p.env.tree).length) wrong.push(`a filter that matches no element reads "${x80}" (X80), and no row`);
    }
  });

  await withPage({ at: SETS(k.concept), platform: 'windows' }, async (p) => {
    const c = needWorkspace(p, 'pets', 'WP5 (Windows)');
    const caption = plain(fill(w.CH401[1], { concept: 'pets', key: w.KEY.other }));
    if (!captioned(c.tree, caption, 'Alt')) wrong.push(`elsewhere the tree's caption is exactly "${caption}", then at most CH401's third form`);
  });

  for (const [key, label, n, shows] of [[k.ten, 'ten', 10, false], [k.eleven, 'eleven', 11, true]]) {
    await withPage({ at: SETS(key) }, async (p) => {
      const c = needWorkspace(p, label, `WP5 (${label})`);
      if (!!(c.list && boxLabelled(p.env.tree, c.list, w.X79[2])) !== shows) wrong.push(`${label}'s list of ${n} rows ${shows ? 'shows' : 'shows no'} box "${w.X79[2]}"`);
    });
  }

  await withPage({ at: setsHref(k.concept, { select: [k.Shared] }) }, async (p) => {
    const c = needWorkspace(p, 'pets', 'WP5 (Shared)');
    if (!c.list || !textHas(c.list, w.W6[2]) || textHas(c.list, fill(w.CH413[0], { n: 1 }))) wrong.push(`a count of one reads "${w.W6[2]}" (W6), not "${fill(w.CH413[0], { n: 1 })}"`);
  });

  const empties = [
    [setsHref(k.concept, { select: [k.Birds] }), 'pets', fill(w.CH415[1], { set: 'Birds' }), false],
    [setsHref(k.concept, { select: [k.Shared, k.Wild] }), 'pets', w.CH415[2], true],
    [setsHref(k.ten, { select: ['none'] }), 'ten', plain(fill(w.CH415[3], { concept: 'ten' })), false],
  ];
  for (const [at, label, sentence, clear] of empties) {
    await withPage({ at }, async (p) => {
      const c = needWorkspace(p, label, `WP5 (${at})`);
      const t = p.env.tree;
      if (!c.list || !textHas(c.list, w.CH415[0]) || !textHas(c.list, sentence)) wrong.push(`${at}: an empty selection reads "${w.CH415[0]}" and "${sentence}" (CH415)`);
      const btn = c.list && visibleAll(c.list, (x) => isButton(x) && flat(vtext(x)) === w.CH414[2]).pop();
      const said = c.list && visibleAll(c.list, (x) => flat(vtext(x)) === sentence)[0];
      if (clear && (!btn || !said || order(t, btn) < order(t, said))) wrong.push(`${at}: "${w.CH414[2]}" follows "${sentence}"`);
      if (listRows(t).length) wrong.push(`${at}: no row`);
    });
  }
  await withPage({ at: SETS(k.bare) }, async (p) => {
    needWorkspace(p, 'bare', 'WP5 (bare)');
    const x108 = plain(fill(w.X108[0], { concept: 'bare' }));
    if (!textHas(p.env.tree, w.X107[0]) || !textHas(p.env.tree, x108)) wrong.push(`a concept with no elements reads "${w.X107[0]}" and "${x108}" (X107, X108)`);
  });
  assert(wrong.length === 0, `${ADR} Decision 6: ${wrong.join('; ')}`);
}));

// ── WP6 (AC6) ────────────────────────────────────────────────────────────────────────────────────────────────────

const QUERIES = {
  sets: { concept: null, pov: 'everyone', limit: '200' },
  elements: { concept: null, sets: 'true', pov: 'everyone', limit: '200' },
  links: { concept: null, limit: '200' },
};
/** Each read's queries and its cursors: started once, each page asking the cursor the page before answered. */
function readsWrong(p, conceptKey, pagesWanted) {
  const out = [];
  for (const kind of ['sets', 'elements', 'links']) {
    const cs = reads(p, kind);
    const want = { ...QUERIES[kind], concept: conceptKey };
    cs.forEach((c, i) => {
      const got = Object.fromEntries([...c.query.entries()].filter(([n]) => n !== 'cursor'));
      if (show(Object.entries(got).sort()) !== show(Object.entries(want).sort())) out.push(`${kind} page ${i + 1} asks ${show(want)}; got ${show(got)}`);
      const prev = cs[i - 1];
      const prevCursor = prev && prev.answer && prev.answer.body && prev.answer.body.data ? prev.answer.body.data.cursor : null;
      if ((c.query.get('cursor') || null) !== (i === 0 ? null : prevCursor)) out.push(`${kind} page ${i + 1} asks the cursor ${show(prevCursor)}; got ${show(c.query.get('cursor'))}`);
    });
    if (pagesWanted && cs.length !== pagesWanted[kind]) out.push(`${kind} read to its last page, ${pagesWanted[kind]} pages, once; got ${cs.length} (${show(cs.map((c) => c.query.get('cursor')))})`);
    if (cs.filter((c) => !c.query.get('cursor')).length > 1) out.push(`${kind} started once; got ${cs.filter((c) => !c.query.get('cursor')).length}`);
  }
  return out;
}
function keyReads(p, keys) {
  return p.f.calls.filter((c) => ['concept', 'set', 'node'].some((n) => keys.has(c.query.get(n)))).map((c) => c.url);
}

test('WP6 (AC6): three bulk reads, each to its last page and started once, and no other; X85, skeleton rows and CH416 while reading, counts as skeleton bars until every element is in; a later page failing (X40, CH417, Try again keeping the rows); the first page failing; the sets failing; list-set-links failing (CH410); a 403 to the gate', caseOf('WP6', async () => {
  const k = P();
  const w = W();
  const world = petsWorld();
  const o = oracle(world, k.concept);
  const v = viewOf(world, k.concept);
  const wrong = [];
  const caps = { sets: 4, elements: 5, links: 4 };
  const pages = { sets: Math.ceil(v.setRows.length / 4), elements: Math.ceil(v.elementRows.length / 5), links: Math.ceil(v.linkRows.length / 4) };
  const keys = new Set([...v.setRows.map((r) => r.tapestryKey), ...v.elementRows.map((r) => r.tapestryKey)]);

  await withPage({ at: SETS(k.concept), caps }, async (p) => {
    sane(p, 'pets');
    needWorkspace(p, 'pets', 'WP6');
    wrong.push(...readsWrong(p, k.concept, pages));
    const others = p.f.calls.filter((c) => !['page', 'sets', 'elements', 'links'].includes(c.kind)).map((c) => c.url);
    if (others.length) wrong.push(`no other read; got ${show(others)}`);
    const n0 = p.f.calls.length;
    await openRow(p, 'Indoor', 0, 'WP6');
    await pressSet(p, 'Dogs', 'WP6');
    await pressSet(p, 'Cats', 'WP6', { meta: true });
    const box = boxLabelled(p.env.tree, cards(p.env.tree).tree, w.X79[3]);
    if (box) await type(p, box, 'o', 'the tree\'s filter box');
    const coco = listRows(p.env.tree).find((r) => r.tags.length);
    if (coco) await press(p, coco.tags[0], 'a tag');
    if (p.f.calls.length !== n0) wrong.push(`opening rows, selecting, filtering and pressing a tag send no read; got ${show(p.f.calls.slice(n0).map((c) => c.url))}`);
    const byKey = keyReads(p, keys);
    if (byKey.length) wrong.push(`no read names a set or an element as concept, set or node; got ${show(byKey)}`);
  });

  // While reading.
  const hs = hold();
  await withPage({ at: SETS(k.concept), answers: { sets: hs } }, async (p) => {
    sane(p, 'pets');
    const c = needWorkspace(p, 'pets', 'WP6 (while the sets read is out)');
    if (!textHas(c.tree, setsCaption('pets'))) wrong.push(`while the sets read is out, the tree card reads "${setsCaption('pets')}" (X85)`);
    if (hiddenBars(c.tree).length < 5) wrong.push(`… over five skeleton rows; got ${hiddenBars(c.tree).length} still bars`);
    hs.release(null);
    await calm(p);
  });
  const h1 = hold();
  const h2 = hold();
  await withPage({ at: SETS(k.concept), caps: { elements: 5 }, answers: { elements: [h1, h2, null] } }, async (p) => {
    needWorkspace(p, 'pets', 'WP6 (while the elements read is out)');
    const t = () => p.env.tree;
    if (!textHas(t(), elementsCaption('pets'))) wrong.push(`while the first page of elements is out, the list reads "${elementsCaption('pets')}" (X85)`);
    const bars = () => outline(t()).filter((r) => r.count !== null || !hiddenBars(r.row).length).map((r) => r.name);
    if (bars().length) wrong.push(`each count is a skeleton bar until every element is in; got numbers or no bar on ${show(bars())}`);
    if (outline(t()).some((r) => /\d/.test(r.acc))) wrong.push(`no set button's name holds a count until every element is in; got ${show(outline(t()).map((r) => r.acc))}`);
    h1.release(null);
    await calm(p);
    const m = fill(w.CH416[0], { m: 5 });
    if (!textHas(t(), elementsCaption('pets')) || !textHas(t(), m)) wrong.push(`after the first page, the list reads "${elementsCaption('pets')}" over "${m}" (CH416)`);
    if (bars().length) wrong.push(`after the first page, the counts are still skeleton bars; got ${show(bars())}`);
    h2.release(null);
    await calm(p);
    const counted = outline(t());
    if (!counted.length || counted.some((r) => r.count === null)) wrong.push(`once every page is in, every row shows its count; got ${show(counted.map((r) => [r.name, r.count]))}`);
  });

  // A later page fails, and Try again.
  const h3 = hold();
  await withPage({ at: SETS(k.concept), caps: { elements: 5 }, answers: { elements: [null, R500, h3, null] } }, async (p) => {
    needWorkspace(p, 'pets', 'WP6 (a later page fails)');
    const t = () => p.env.tree;
    const notCounted = outline(t()).filter((r) => !r.text.includes(w.X40[0]) || r.count !== null).map((r) => r.name);
    if (notCounted.length) wrong.push(`a failed page makes every count read "${w.X40[0]}" (X40); not on ${show(notCounted)}`);
    const first = v.elementRows.slice(0, 5).map((r) => r.tapestryKey);
    const firstSorted = byName(first.map((x) => ({ tapestryKey: x, name: o.nameOf(x) }))).map((r) => r.tapestryKey);
    if (show(rowKeys(t())) !== show(firstSorted)) wrong.push(`the list keeps the rows read so far, ${show(firstSorted.map(o.nameOf))}; got ${show(rowKeys(t()).map(o.nameOf))}`);
    const strip = alertWith(t(), plain(fill(w.CH417[0], { concept: 'pets', m: 5 })));
    if (!strip.alert || !strip.retry) wrong.push(`… under "${plain(fill(w.CH417[0], { concept: 'pets', m: 5 }))}" (CH417) with "${w.X33[0]}"`);
    else {
      const n0 = reads(p, 'elements').length;
      await press(p, strip.retry, 'Try again');
      const again = reads(p, 'elements').slice(n0);
      if (!again.length || again[0].query.get('cursor')) wrong.push(`"${w.X33[0]}" reads the elements again from the first page; got ${show(again.map((c) => c.query.get('cursor')))}`);
      if (show(rowKeys(t())) !== show(firstSorted)) wrong.push(`the rows read so far stay while the elements are read again; got ${show(rowKeys(t()).map(o.nameOf))}`);
      // ADR Decision 7: every count reads "Not counted" until a retry brings every page, not a skeleton bar (review round 1).
      const midRetry = outline(t()).filter((r) => !r.text.includes(w.X40[0]) || r.count !== null).map((r) => r.name);
      if (midRetry.length) wrong.push(`while "${w.X33[0]}" reads the elements again, every count still reads "${w.X40[0]}" (X40); not on ${show(midRetry)}`);
      h3.release(null);
      await calm(p);
      if (show(rowKeys(t())) !== show(o.matching([]))) wrong.push(`once the new last page is in, every element is listed; got ${show(rowKeys(t()).map(o.nameOf))}`);
      if (outline(t()).some((r) => r.count === null)) wrong.push('once the new last page is in, the counts show');
    }
  });

  await withPage({ at: SETS(k.concept), answers: { elements: R500 } }, async (p) => {
    const c = needWorkspace(p, 'pets', 'WP6 (the first page fails)');
    const f = alertWith(c.list || p.env.tree, elementsFailed('pets'));
    if (!f.alert || !f.retry) wrong.push(`a failed first page shows "${elementsFailed('pets')}" (X43) with "${w.X33[0]}"`);
  });

  await withPage({ at: SETS(k.concept), answers: { sets: [R500, null] } }, async (p) => {
    const c = needWorkspace(p, 'pets', 'WP6 (the sets fail)');
    const f = alertWith(c.tree, setsFailed('pets'));
    if (!f.alert || !f.retry) wrong.push(`failed sets show "${setsFailed('pets')}" (X43) with "${w.X33[0]}" in the tree card`);
    if (c.list || visibleAll(p.env.tree, (x) => isLink(x) && String(x.props.href || '').startsWith('/explorer/node/')).length) wrong.push('failed sets leave the list card out');
    if (f.retry) {
      const before = { sets: reads(p, 'sets').length, elements: reads(p, 'elements').length, links: reads(p, 'links').length };
      await press(p, f.retry, 'Try again');
      const after = { sets: reads(p, 'sets').length, elements: reads(p, 'elements').length, links: reads(p, 'links').length };
      if (after.sets !== before.sets + 1 || after.elements !== before.elements || after.links !== before.links) wrong.push(`"${w.X33[0]}" reads the sets alone; got ${show(before)} then ${show(after)}`);
      if (!cards(p.env.tree).list) wrong.push('once the sets are in, the list card stands');
    }
  });

  await withPage({ at: SETS(k.concept), answers: { links: [R500, null] } }, async (p) => {
    needWorkspace(p, 'pets', 'WP6 (list-set-links fails)');
    const strip = alertWith(cards(p.env.tree).tree, w.CH410[0]);
    if (!strip.alert || !strip.retry) wrong.push(`failed links show the strip "${w.CH410[0]}" (CH410) with "${w.X33[0]}" in the tree card`);
    const cap = plain(fill(w.CH406[0], { other: 'wildlife' }));
    const wild = rowOf(p.env.tree, 'Wild');
    if (!wild || wild.text.includes(cap) || wild.open) wrong.push(`with no links, Wild draws as a plain set row, no "${cap}" and no "${fill(w.CH406[1], { other: 'wildlife' })}"`);
    if (strip.retry) {
      const before = { sets: reads(p, 'sets').length, elements: reads(p, 'elements').length, links: reads(p, 'links').length };
      await press(p, strip.retry, 'Try again');
      const after = { sets: reads(p, 'sets').length, elements: reads(p, 'elements').length, links: reads(p, 'links').length };
      if (after.links !== before.links + 1 || after.sets !== before.sets || after.elements !== before.elements) wrong.push(`"${w.X33[0]}" reads the links alone; got ${show(before)} then ${show(after)}`);
      const wild2 = rowOf(p.env.tree, 'Wild');
      if (!wild2 || !wild2.text.includes(cap) || !wild2.open) wrong.push(`once the links are in, Wild reads "${cap}" with its link`);
    }
  });

  for (const kind of ['sets', 'elements', 'links']) {
    await withPage({ at: SETS(k.concept), answers: { [kind]: R403 } }, async (p) => {
      if (!p.status.includes(403)) wrong.push(`a 403 on ${kind} goes to the gate; got ${show(p.status)}`);
    });
  }
  assert(wrong.length === 0, `${ADR} Decisions 3 and 7: ${wrong.join('; ')}`);
}));

// ── WP7 (AC7) ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Each focusable element of the workspace, from the switch on, as a token of what it is. */
function tabTokens(p, conceptName) {
  const w = W();
  const t = p.env.tree;
  const sw = theSwitch(t, conceptName);
  const focusables = visibleAll(t, isFocusable);
  const from = sw.tree ? focusables.indexOf(sw.tree) : -1;
  const rowsOfList = listRows(t);
  const inRow = (x) => rowsOfList.some((r) => contains(r.row, x));
  const c = cards(t);
  return focusables.slice(Math.max(0, from)).map((x) => {
    const words = flat(vtext(x));
    if (isField(x)) { const l = labelOf(t, x); return l === w.X79[3] ? 'filter:sets' : l === w.X79[2] ? 'filter:elements' : `field:${l}`; }
    if (isLink(x)) {
      if (words === w.CH400[1]) return 'switch:Tree';
      if (words === w.CH400[2]) return 'switch:Table';
      const m = tplRe(w.CH406[1]).exec(words);
      if (m) return `open:${m[1]}`;
      if (urlOf(x.props.href).pathname.startsWith('/explorer/node/')) return `name:${words}`;
      return `link:${words}`;
    }
    const name = accName(t, x);
    for (const re of triNames()) { const m = re.exec(name); if (m) return `tri:${m[1]}`; }
    if (words === w.CH407[0] || capName().test(name)) { const m = capName().exec(name); return `cap:${m ? m[1] : '?'}`; }
    let m = tplRe(w.CH414[1]).exec(name);
    if (m) return `barx:${m[1]}`;
    if (words === w.CH414[2]) return 'clear';
    m = tplRe(w.CH419[0]).exec(name);
    if (m) return inRow(x) ? `tag:${m[1]}` : `bartag:${m[1]}`;
    if (words === w.X69[0]) { const n = tplRe(w.AN1[0]).exec(name); return `preview:${n ? n[1] : '?'}`; }
    if (c.tree && contains(c.tree, x) && x.props['aria-pressed'] !== undefined) return `set:${strings(x)[0] || ''}`;
    if (CHANGE_NAMES().some((re) => re.test(name)) || words === w.CH10[0] || words === w.CH330[0]) return 'change';
    return `other:${name}`;
  });
}
function expectedTokens(o, open, sel, listFilter, treeFilter) {
  const out = ['switch:Tree', 'switch:Table'];
  if (treeFilter) out.push('filter:sets');
  for (const r of o.visible(open)) {
    if (r.kind === 'set' && r.hasKids) out.push(`tri:${r.name}`);
    out.push(`set:${r.name}`);
    if (r.kind === 'set') {
      const other = o.full.find((x) => x.key === r.key) && petsWorld().sets.get(r.key) && petsWorld().sets.get(r.key).supersetOf.filter((x) => x.tapestryKey !== o.concept.key)[0];
      if (other) out.push(`open:${other.name}`);
      out.push(`cap:${r.name}`);
    }
  }
  if (sel.length >= 2 && sel[0] !== 'none') { for (const s of sel) out.push(`bartag:${o.nameOf(s)}`, `barx:${o.nameOf(s)}`); out.push('clear'); }
  if (listFilter) out.push('filter:elements');
  for (const ek of o.matching(sel)) {
    out.push(`name:${o.nameOf(ek)}`);
    for (const tname of o.tagsOf(ek)) out.push(`tag:${tname}`);
    out.push(`preview:${o.nameOf(ek)}`);
  }
  return out;
}
function firstDifference(a, b) {
  const i = a.findIndex((x, j) => x !== b[j]);
  const at = i < 0 ? Math.min(a.length, b.length) : i;
  return `first difference at ${at}: want ${show(a.slice(Math.max(0, at - 2), at + 3))}, got ${show(b.slice(Math.max(0, at - 2), at + 3))} (${a.length} wanted, ${b.length} got)`;
}
/** Every visible string from the switch on that is neither a word of the words file, filled, nor data from the fake. */
function strays(p, conceptName, data) {
  const w = W();
  const t = p.env.tree;
  const sw = theSwitch(t, conceptName);
  const start = sw.group || sw.tree;
  const forms = [];
  const add = (f) => { if (typeof f === 'string') forms.push(f); };
  // Story concept-sets-workspace #4's words (CH420 to CH452, CH10 and CH330) show beside story 3's.
  for (let n = 400; n <= 452; n++) w[`CH${n}`].forEach(add);
  [w.CH10, w.CH330].forEach((list) => list.forEach(add));
  [w.B34.slice(0, 1), w.X33, w.X40, w.X69, w.X79, w.X84, w.X107, w.X108, w.X183, w.W6, w.X85.slice(0, 3)].forEach((list) => list.forEach(add));
  add(within(w.X43[0], 'name', w.FILLS.setsOf));
  add(within(w.X43[0], 'name', w.FILLS.elementsOf));
  add(within(w.X85[3], 'name', w.FILLS.setsOf));
  add(fill(w.X80[0], { thing: w.FILLS.setThing }));
  add(fill(w.X80[0], { thing: w.FILLS.elementThing }));
  const pats = [];
  // CH412's third form, "{set} ∩ {set} ∩ …", is any number of names joined by " ∩ ", the "…" not drawn.
  const joined = (s) => s.split(joiner()).length > 1 && s.split(joiner()).every((part) => data.has(part));
  for (const f of forms) {
    if (/^\{[^{}]+\}$/.test(f.trim()) || f === w.CH412[2]) continue;
    pats.push(tplRe(f));
    for (const seg of f.split('**').map((s) => s.trim()).filter((s) => s && !/^\{[^{}]+\}$/.test(s))) pats.push(tplRe(seg));
  }
  const out = [];
  let on = false;
  (function go(x) {
    if (x === null || x === undefined) return;
    if (typeof x === 'string') {
      const s = x.trim();
      if (!on || !s) return;
      if (/^[\d,]+$/.test(s) || data.has(s) || joined(s) || /^[\s.,;:·]{1,2}$/.test(s) || pats.some((re) => re.test(s))) return;
      out.push(s);
      return;
    }
    if (isHidden(x)) return;
    if (x === start) on = true;
    for (const c of x.children || []) go(c);
  })(t);
  return out;
}

// The styles.
function cssRules(css) {
  const out = [];
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const walk = (body, media) => {
    let i = 0;
    while (i < body.length) {
      const openAt = body.indexOf('{', i);
      if (openAt < 0) break;
      const sel = body.slice(i, openAt).trim();
      let depth = 1;
      let j = openAt + 1;
      while (j < body.length && depth) { if (body[j] === '{') depth += 1; else if (body[j] === '}') depth -= 1; j += 1; }
      const inner = body.slice(openAt + 1, j - 1);
      if (sel.startsWith('@media')) walk(inner, sel);
      else if (!sel.startsWith('@')) out.push({ sel, body: inner, media });
      i = j;
    }
  };
  walk(src, null);
  return out;
}
function splitTop(s) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}
function subjectOf(sel) {
  let depth = 0;
  let last = 0;
  for (let i = 0; i < sel.length; i++) {
    const ch = sel[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    else if (depth === 0 && /[\s>+~]/.test(ch)) last = i + 1;
  }
  return sel.slice(last);
}
const styles = (rule, cls) => splitTop(rule.sel).some((s) => new RegExp(`\\.${escRe(cls)}(?![\\w-])`).test(subjectOf(s)));
const classesOf = (x) => String((x && x.props && x.props.className) || '').split(/\s+/).filter(Boolean);
function declsOf(body) {
  const out = [];
  for (const d of body.split(';')) {
    const at = d.indexOf(':');
    if (at < 0) continue;
    out.push([d.slice(0, at).trim().toLowerCase(), d.slice(at + 1).replace(/!important/, '').trim()]);
  }
  return out;
}
function tokens() {
  const css = fs.readFileSync(OWN_TOKENS, 'utf8');
  const out = {};
  for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
/** A length in px: a px or rem value, or a var() of either from the two token files (1rem = 16px); NaN otherwise. */
function pxOfToken(value) {
  const toks = {};
  for (const f of [path.join(EXPLORER, 'explorer-tokens.css'), OWN_TOKENS]) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) toks[m[1]] = m[2].trim();
  }
  let v = String(value === undefined || value === null ? '' : value).trim();
  for (let i = 0; i < 4; i++) {
    const m = /^var\((--[\w-]+)(?:\s*,\s*([^)]+))?\)$/.exec(v);
    if (!m) break;
    v = (toks[m[1]] || (m[2] || '')).trim();
  }
  const n = /^(-?\d*\.?\d+)(px|rem)$/.exec(v);
  return n ? Number(n[1]) * (n[2] === 'rem' ? 16 : 1) : (v === '0' ? 0 : NaN);
}
function resolves(value, want, toks) {
  const v = String(value).trim();
  if (v === want) return true;
  const m = /^var\((--[\w-]+)(?:\s*,\s*([^)]+))?\)$/.exec(v);
  return !!m && ((toks[m[1]] || (m[2] || '').trim()) === want);
}
/** An element's left and right padding as written, from the rules for its classes, a later rule winning. */
function sidePadding(el, rules) {
  const out = { left: null, right: null };
  if (!el) return out;
  const split = (v) => splitTop(v.replace(/\s+(?![^(]*\))/g, ',')).filter(Boolean);
  for (const r of rules) {
    if (!classesOf(el).some((cl) => styles(r, cl))) continue;
    for (const [prop, raw] of declsOf(r.body)) {
      const v = raw.replace(/\s+/g, ' ').trim();
      if (prop === 'padding') { const s = split(v); out.right = s.length === 1 ? s[0] : s[1]; out.left = s.length === 4 ? s[3] : out.right; }
      else if (prop === 'padding-inline') { const s = split(v); out.left = s[0]; out.right = s[1] || s[0]; }
      else if (prop === 'padding-left' || prop === 'padding-inline-start') out.left = v;
      else if (prop === 'padding-right' || prop === 'padding-inline-end') out.right = v;
    }
  }
  return out;
}
const LITERAL_COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(\s*[\d.]|\b(?:white(?!-space)|black|red|green|blue|gray|grey|silver|navy|purple|orange|yellow|pink|teal|maroon|olive|lime|aqua|fuchsia)\b/i;

test('WP7 (AC7): the tab order is the guide\'s, no row is a tab stop, and no one-key shortcut; under 1024 px CH411 folds the tree card and the long list scrolls with the window, over it the list scrolls in its card; every string is a word or data; the styles give 44 px targets, the outline 352 px under 1024 px, and tokens only', caseOf('WP7', async () => {
  const k = P();
  const w = W();
  const world = petsWorld();
  const o = oracle(world, k.concept);
  const wrong = [];
  const data = new Set(['⌘', 'Ctrl', ...[...world.concepts.values()].map((c) => c.name), ...[...world.sets.values()].map((s) => s.name), ...[...world.elements.values()].map((e) => e.name), ...[...world.outside.values()].map((x) => x.name)]);

  await withPage({ at: SETS(k.concept) }, async (p) => {
    sane(p, 'pets');
    needWorkspace(p, 'pets', 'WP7');
    await openRow(p, 'Indoor', 0, 'WP7');
    const open = new Set([o.sup, `${o.sup}/${k.Indoor}`]);
    const want = expectedTokens(o, open, [], o.all > 10, o.full.length > 10);
    const got = tabTokens(p, 'pets').filter((x) => x !== 'change');
    if (show(got) !== show(want)) wrong.push(`the superset selected, the tab order is the guide's: ${firstDifference(want, got)}`);
    const s = strays(p, 'pets', data);
    if (s.length) wrong.push(`every string is a word or data; got ${show(s.slice(0, 8))}`);
    // No one-key shortcut.
    const t = p.env.tree;
    const c = cards(t);
    const handlers = [...[c.tree, c.list].filter(Boolean).flatMap((x) => all(x, (y) => isNode(y) && typeof y.props.onKeyDown === 'function')).map((x) => ({ fn: x.props.onKeyDown, where: x.type })), ...p.keyListeners.map((l) => ({ fn: l.fn, where: l.where }))];
    const snap = () => show([flat(vtext(p.env.tree)), outline(p.env.tree).map((r) => [r.name, r.pressed]), p.router.navs.length, p.f.calls.length]);
    const before = snap();
    for (const key of ['a', 's', 't', 'j', 'k', 'x', '/', '?', '1', 'n']) {
      for (const h of handlers) {
        const e = { key, code: `Key${key.toUpperCase()}`, keyCode: key.charCodeAt(0), which: key.charCodeAt(0), metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, repeat: false, target: { tagName: 'BODY', value: '' }, currentTarget: {}, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
        try { await h.fn(e); } catch (err) { p.handlerErrors.push(err); }
      }
    }
    await calm(p);
    if (snap() !== before) wrong.push('a single printable key changes nothing: no one-key shortcut');
  });

  await withPage({ at: setsHref(k.concept, { select: [k.Indoor, k.Outdoor] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WP7 (two sets selected)');
    await openRow(p, 'Indoor', 0, 'WP7');
    const open = new Set([o.sup, `${o.sup}/${k.Indoor}`]);
    const sel = [k.Indoor, k.Outdoor];
    const want = expectedTokens(o, open, sel, o.matching(sel).length > 10, o.full.length > 10);
    const got = tabTokens(p, 'pets').filter((x) => x !== 'change');
    if (show(got) !== show(want)) wrong.push(`Indoor and Outdoor selected, the tab order is the guide's: ${firstDifference(want, got)}`);
    const t = p.env.tree;
    const rows = [...outline(t).map((r) => r.row !== r.button && r.row), ...listRows(t).map((r) => r.row !== r.link && r.row)].filter(Boolean);
    const stops = rows.filter((r) => r.props.tabIndex !== undefined && Number(r.props.tabIndex) >= 0);
    if (stops.length) wrong.push(`no row is a tab stop of its own; got ${stops.length} with tabIndex`);
    const s = strays(p, 'pets', data);
    if (s.length) wrong.push(`every string is a word or data; got ${show(s.slice(0, 8))}`);

    // The styles.
    const css = cssRules(fs.readFileSync(CSS, 'utf8'));
    const toks = tokens();
    const c = cards(t);
    const ind = rowOf(t, 'Indoor');
    const coco = listRows(t).find((r) => r.name === 'Coco');
    const barX = c.list && visibleAll(c.list, (x) => isButton(x) && tplRe(w.CH414[1]).test(accName(t, x)))[0];
    const targets = [
      ['the row', ind && ind.row], ['the triangle', ind && ind.triangle], ['the set button', ind && ind.button], ['"∩"', ind && ind.cap],
      ['a tag\'s name', coco && coco.tags[0]], ['the bar\'s ×', barX],
    ];
    for (const [what, el] of targets) {
      if (!el) { wrong.push(`the styles: ${what} is drawn`); continue; }
      const cls = classesOf(el);
      if (!cls.length) { wrong.push(`the styles: ${what} carries a class to style`); continue; }
      const tall = css.some((r) => cls.some((cl) => styles(r, cl)) && declsOf(r.body).some(([prop, val]) => ['min-height', 'height', 'min-block-size', 'block-size'].includes(prop) && resolves(val, '44px', toks)));
      if (!tall) wrong.push(`the styles: ${what} (${cls.join(' ')}) is at least 44 px high`);
    }
    const btns = outline(t).map((r) => r.button);
    if (c.tree && btns.length) {
      const paths = btns.map((b) => pathTo(c.tree, b));
      const common = [];
      for (let i = 0; i < paths[0].length; i++) { if (paths.every((x) => x[i] === paths[0][i])) common.push(paths[0][i]); else break; }
      const boxes = common.filter((x) => x !== btns[0]);
      const capped = css.some((r) => r.media && /max-width:\s*1023px/.test(r.media) && boxes.some((b) => classesOf(b).some((cl) => styles(r, cl))) && declsOf(r.body).some(([prop, val]) => prop === 'max-height' && resolves(val, '352px', toks)));
      if (!capped) wrong.push(`the styles: under @media (max-width: 1023px) the outline (${boxes.map((b) => classesOf(b).join('.')).filter(Boolean).join(' > ')}) is at most 352 px high`);
    }
    const drawn = new Set();
    for (const x of all(t, isNode)) {
      const sw = theSwitch(t, 'pets');
      if (sw.group && order(t, x) >= order(t, sw.group)) classesOf(x).forEach((cl) => drawn.add(cl));
    }
    const coloured = css.filter((r) => [...drawn].some((cl) => styles(r, cl)) && LITERAL_COLOUR.test(r.body)).map((r) => r.sel);
    if (coloured.length) wrong.push(`the styles: tokens only, no literal colour; got ${show(coloured)}`);
  });

  await withPage({ at: SETS(k.concept), narrow: true }, async (p) => {
    const c = needWorkspace(p, 'pets', 'WP7 (narrow)');
    const hide = visibleAll(c.tree, (x) => isButton(x) && flat(vtext(x)) === w.CH411[0])[0];
    if (!hide) wrong.push(`under 1024 px the tree card's head holds "${w.CH411[0]}" (CH411)`);
    else {
      await press(p, hide, `"${w.CH411[0]}"`);
      const c2 = cards(p.env.tree);
      const show2 = c2.tree && visibleAll(c2.tree, (x) => isButton(x) && flat(vtext(x)) === w.CH411[1])[0];
      if (!c2.tree || outline(p.env.tree).length || !show2) wrong.push(`"${w.CH411[0]}" folds the tree card to its head, with "${w.CH411[1]}"; the outline reads ${show(names(outline(p.env.tree)))}`);
      if (show2) {
        await press(p, show2, `"${w.CH411[1]}"`);
        if (!outline(p.env.tree).length) wrong.push(`"${w.CH411[1]}" brings the tree card back`);
      }
    }
  });
  await withPage({ at: SETS(k.crowd), narrow: true, virtuosoWindow: 30 }, async (p) => {
    needWorkspace(p, 'crowd', 'WP7 (crowd, narrow)');
    const last = p.virt.last ? p.virt.last.props : null;
    if (!last || !virtuosoIn(p.env.tree)) wrong.push('under 1024 px a list past 200 rows draws through Virtuoso');
    else if (last.useWindowScroll !== true || last.customScrollParent) wrong.push(`under 1024 px Virtuoso scrolls with the window (useWindowScroll), with no customScrollParent; got ${show({ useWindowScroll: last.useWindowScroll, customScrollParent: !!last.customScrollParent })}`);
  });
  await withPage({ at: SETS(k.crowd), virtuosoWindow: 30 }, async (p) => {
    const c = needWorkspace(p, 'crowd', 'WP7 (crowd, wide)');
    if (visibleAll(c.tree, (x) => isButton(x) && W().CH411.includes(flat(vtext(x)))).length) wrong.push(`at 1024 px and over, no "${w.CH411[0]}"`);
    const last = p.virt.last ? p.virt.last.props : null;
    if (!last || !virtuosoIn(p.env.tree)) wrong.push('a list past 200 rows draws through Virtuoso');
    else if (!last.customScrollParent || last.useWindowScroll) wrong.push(`at 1024 px and over Virtuoso scrolls the list card's box (customScrollParent), not the window; got ${show({ useWindowScroll: last.useWindowScroll, customScrollParent: !!last.customScrollParent })}`);
  });
  assert(wrong.length === 0, `${ADR} Decisions 6, 9 and 10: ${wrong.join('; ')}`);
}));

// ── WP8 (AC6, word's size) ───────────────────────────────────────────────────────────────────────────────────────

test('WP8 (AC6): at word\'s size, 2,929 elements in 269 sets read in pages of 200, the page sends exactly 15 + 2 + 2 reads; Virtuoso holds all 2,929 rows with 480 px either way, the last drawable; 200 rows or fewer draw plainly; deep presses, filtering and scrolling send no read', caseOf('WP8', async () => {
  const w = W();
  const world = wordWorld();
  const ck = K('concept:word');
  const v = viewOf(world, ck);
  const o = oracle(world, ck);
  assert(v.setRows.length === 269 && v.elementRows.length === 2929, `the test's own fixture is wrong: word has ${v.setRows.length} sets and ${v.elementRows.length} elements`);
  const wrong = [];
  await withPage({ world, at: SETS(ck), virtuosoWindow: 40 }, async (p) => {
    sane(p, 'word');
    needWorkspace(p, 'word', 'WP8');
    wrong.push(...readsWrong(p, ck, { sets: 2, elements: 15, links: 2 }));
    if (workReads(p).length !== 19) wrong.push(`exactly 19 reads; got ${workReads(p).length}`);
    const others = p.f.calls.filter((c) => !['page', 'sets', 'elements', 'links'].includes(c.kind)).map((c) => c.url);
    if (others.length) wrong.push(`no other read; got ${show(others)}`);
    const last = p.virt.last ? p.virt.last.props : null;
    if (!last || !virtuosoIn(p.env.tree)) wrong.push('the superset\'s 2,929 rows draw through Virtuoso');
    else {
      const n = Array.isArray(last.data) ? last.data.length : last.totalCount;
      if (n !== 2929) wrong.push(`Virtuoso is handed all 2,929 rows; got ${show(n)}`);
      const inc = last.increaseViewportBy;
      if (!(inc === 480 || (inc && inc.top === 480 && inc.bottom === 480))) wrong.push(`increaseViewportBy is 480 at top and bottom; got ${show(inc)}`);
      // The last row can be drawn: what itemContent gives for the last index carries the last element, A to Z.
      const wantLast = o.nameOf(o.matching([])[2928]);
      const drawn = typeof last.itemContent === 'function' ? JSON.stringify(last.itemContent(n - 1, Array.isArray(last.data) ? last.data[n - 1] : undefined, last.context) || null) : '';
      if (!drawn.includes(wantLast)) wrong.push(`the last row, ${wantLast}, can be drawn (itemContent(${n - 1}))`);
    }
    const n0 = p.f.calls.length;
    await openRow(p, 'family A', 0, 'WP8');
    await openRow(p, 'branch A1', 0, 'WP8');
    await pressSet(p, 'twig 00a', 'WP8');
    const deep = o.matching([K('word:t0-0')]);
    if (virtuosoIn(p.env.tree)) wrong.push(`a selection of ${deep.length} rows (200 or fewer) draws plainly, with no Virtuoso`);
    if (listRows(p.env.tree).length !== deep.length) wrong.push(`twig 00a lists its ${deep.length} elements; got ${listRows(p.env.tree).length}`);
    await pressSet(p, 'branch A1', 'WP8', { meta: true });
    const tb = boxLabelled(p.env.tree, cards(p.env.tree).tree, w.X79[3]);
    if (tb) await type(p, tb, 'leaf', 'the tree\'s filter box');
    if (!tb) wrong.push(`word's outline shows the box "${w.X79[3]}"`);
    await pressSet(p, o.nameOf(o.sup), 'WP8');
    const lb = cards(p.env.tree).list && boxLabelled(p.env.tree, cards(p.env.tree).list, w.X79[2]);
    if (lb) { await type(p, lb, 'word 29', 'the list\'s filter box'); await type(p, boxLabelled(p.env.tree, cards(p.env.tree).list, w.X79[2]), '', 'the list\'s filter box'); }
    const after = p.virt.last ? p.virt.last.props : null;
    if (after) {
      for (const [prop, arg] of [['rangeChanged', { startIndex: 1400, endIndex: 1440 }], ['endReached', 2928], ['atBottomStateChange', true], ['isScrolling', true], ['startReached', 0]]) {
        if (typeof after[prop] === 'function') { try { await after[prop](arg); } catch (err) { p.handlerErrors.push(err); } }
      }
      await calm(p);
    }
    if (p.f.calls.length !== n0) wrong.push(`deep presses, filtering and scrolling send no read; got ${show(p.f.calls.slice(n0).map((c) => c.url))}`);
  });
  assert(wrong.length === 0, `${ADR} Decisions 3 and 9: ${wrong.join('; ')}`);
}));

// ── WP9 to WP11: review round 1 ───────────────────────────────────────────────────────────────────────────────────

/** A small world whose set and concept names hold "**", for the words that bold a name. */
function starsWorld() {
  const w = makeWorld();
  const sup = addSet(w, 'stars:sup', 'Stars');
  const star = addSet(w, 'stars:In**door', 'In**door', [sup]);
  const plainSet = addSet(w, 'stars:Plain', 'Plain', [sup]);
  addElement(w, 'stars:a', 'Ada', [star]);
  addElement(w, 'stars:b', 'Bo', [star, plainSet]);
  addElement(w, 'stars:c', 'Cy', [sup]);
  addConcept(w, 'stars', 'st**ar', sup);
  return { w, concept: K('concept:stars'), star };
}
const clearButton = (scope) => (scope ? visibleAll(scope, (x) => isButton(x) && flat(vtext(x)) === W().B34[0])[0] || null : null);

test('WP9 (AC4, AC5; review round 1): the list\'s filter applies only while its box shows and clears when the selection changes; a filter that matches nothing reads X80 with "Clear the filter" (B34) in both cards; a set\'s or a concept\'s name that holds "**" keeps it', caseOf('WP9', async () => {
  const k = P();
  const w = W();
  const o = oracle(petsWorld(), k.concept);
  const wrong = [];
  const listBox = (p) => { const c = cards(p.env.tree); return c.list ? boxLabelled(p.env.tree, c.list, w.X79[2]) : null; };
  const x80el = fill(w.X80[0], { thing: w.FILLS.elementThing, text: 'zzz' });
  const x80set = fill(w.X80[0], { thing: w.FILLS.setThing, text: 'zzz' });

  await withPage({ at: SETS(k.concept) }, async (p) => {
    needWorkspace(p, 'pets', 'WP9');
    if (!listBox(p)) { wrong.push(`pets' superset lists ${o.all} elements, so the box "${w.X79[2]}" (X79) stands over the list`); return; }
    // X80 with B34 in the list card.
    await type(p, listBox(p), 'zzz', 'the list\'s filter box');
    const clear = clearButton(cards(p.env.tree).list);
    if (!textHas(cards(p.env.tree).list, x80el) || !clear) wrong.push(`a filter that matches no element reads "${x80el}" (X80) with the button "${w.B34[0]}" (B34), as the tables' filters do`);
    else {
      await press(p, clear, `"${w.B34[0]}"`);
      const box = listBox(p);
      if (!box || box.props.value !== '' || show(rowKeys(p.env.tree)) !== show(o.matching([]))) wrong.push(`"${w.B34[0]}" empties the box and lists every element again; the box reads ${show(box && box.props.value)}, ${rowKeys(p.env.tree).length} rows`);
    }
    // A filter typed for one selection does not reach the next, whose box may not show at all.
    await type(p, listBox(p), 'zzz', 'the list\'s filter box');
    await pressSet(p, 'Indoor', 'WP9');
    const indoor = o.matching([k.Indoor]);
    if (indoor.length > 10) wrong.push(`the test's own fixture is wrong: Indoor holds ${indoor.length} elements, so its box would show`);
    if (show(rowKeys(p.env.tree)) !== show(indoor)) wrong.push(`after "zzz" in the superset's list, pressing Indoor lists Indoor's ${indoor.length} elements ${show(indoor.map(o.nameOf))}; got ${show(rowKeys(p.env.tree).map(o.nameOf))}`);
    if (textHas(cards(p.env.tree).list, x80el)) wrong.push(`Indoor's list, with no filter box, does not read "${x80el}" (X80)`);
    await press(p, rowOf(p.env.tree, o.full[0].name).button, 'the superset\'s set button');
    const back = listBox(p);
    if (!back || back.props.value !== '') wrong.push(`back on the superset, the list's box is empty: the filter cleared when the selection changed; it reads ${show(back && back.props.value)}`);
    if (show(rowKeys(p.env.tree)) !== show(o.matching([]))) wrong.push(`back on the superset, every element is listed; got ${rowKeys(p.env.tree).length} rows`);
    // X80 with B34 in the tree card.
    const treeBox = boxLabelled(p.env.tree, cards(p.env.tree).tree, w.X79[3]);
    if (!treeBox) wrong.push(`pets opens fully to ${o.full.length} rows, so the box "${w.X79[3]}" (X79) stands over the tree`);
    else {
      const full = names(outline(p.env.tree));
      await type(p, treeBox, 'zzz', 'the tree\'s filter box');
      const tclear = clearButton(cards(p.env.tree).tree);
      if (!textHas(cards(p.env.tree).tree, x80set) || !tclear) wrong.push(`a filter that matches no set reads "${x80set}" (X80) with the button "${w.B34[0]}" (B34)`);
      else {
        await press(p, tclear, `the tree's "${w.B34[0]}"`);
        const box2 = boxLabelled(p.env.tree, cards(p.env.tree).tree, w.X79[3]);
        if (!box2 || box2.props.value !== '' || show(names(outline(p.env.tree))) !== show(full)) wrong.push(`the tree's "${w.B34[0]}" empties its box and draws the outline as before; got ${show(names(outline(p.env.tree)))}`);
      }
    }
  });

  // Review round 2: the filter applies only while its box shows, apart from the clearing, which a new selection would
  // mask. Under one selection: a later page fails with 11 elements listed, so the box shows, and "zzz" stands in it;
  // "Try again" brings back 8, the box goes, and so does its filter: all 8 are listed, and X80 does not stand alone.
  const pw = petsWorld();
  const eight = (call) => { const a = defaultAnswer(pw, call, { elements: 8 }); a.body.data.cursor = null; return a; };
  await withPage({ at: SETS(k.concept), world: pw, caps: { elements: 11 }, answers: { elements: [null, R500, eight] } }, async (p) => {
    needWorkspace(p, 'pets', 'WP9 (a retry that brings back fewer)');
    if (rowKeys(p.env.tree).length !== 11 || !listBox(p)) { wrong.push(`the test's own setup: a failed second page leaves 11 elements listed under the box "${w.X79[2]}"; got ${rowKeys(p.env.tree).length} rows, box ${listBox(p) ? 'shown' : 'absent'}`); return; }
    await type(p, listBox(p), 'zzz', 'the list\'s filter box');
    if (!textHas(cards(p.env.tree).list, x80el)) wrong.push(`"zzz" over the 11 elements read so far reads "${x80el}" (X80)`);
    const strip = alertWith(p.env.tree, plain(fill(w.CH417[0], { concept: 'pets', m: 11 })));
    if (!strip.retry) { wrong.push(`a failed later page shows "${plain(fill(w.CH417[0], { concept: 'pets', m: 11 }))}" (CH417) with "${w.X33[0]}"`); return; }
    await press(p, strip.retry, `"${w.X33[0]}"`);
    if (listBox(p)) wrong.push(`with 8 elements, under the same selection, the list has no filter box; it still shows "${w.X79[2]}"`);
    if (rowKeys(p.env.tree).length !== 8) wrong.push(`once the box is gone its filter is too: all 8 elements are listed; got ${rowKeys(p.env.tree).length} rows`);
    if (textHas(cards(p.env.tree).list, x80el)) wrong.push(`with no box to clear it, the list does not read "${x80el}" (X80)`);
  });

  // A name that holds "**" keeps it: the words' bold marks are the words', not the name's.
  const st = starsWorld();
  await withPage({ at: setsHref(st.concept, { select: [st.star] }), world: st.w }, async (p) => {
    sane(p, 'st**ar');
    needWorkspace(p, 'st**ar', 'WP9 (stars)');
    const lc = cards(p.env.tree).list;
    const sentence = fill(w.CH413[1], { set: 'In**door' });
    if (!lc || !textHas(lc, sentence)) wrong.push(`the list's line reads "${sentence}" (CH413), the name's "**" kept; it reads ${show(lc ? flat(vtext(lc)).slice(0, 160) : null)}`);
    const row = rowOf(p.env.tree, 'In**door');
    const hint = fill(w.CH405[1], { d: 2, set: 'In**door' });
    if (!row || !row.acc.endsWith(hint)) wrong.push(`In**door's set button's name ends "${hint}" (CH405), the "**" kept; got ${show(row && row.acc)}`);
    const top = outline(p.env.tree)[0];
    const supHint = fill(plain(w.CH405[2]), { t: 3, concept: 'st**ar' });
    if (!top || !top.acc.endsWith(supHint)) wrong.push(`the superset's set button's name ends "${supHint}" (CH405), the concept's "**" kept; got ${show(top && top.acc)}`);
  });
  assert(wrong.length === 0, `review round 1 (B1, non-blocking 7): ${wrong.join('; ')}`);
}));

test('WP10 (AC7; review round 1): "Hide the sets" folds the tree only under 1024 px, and a fold does not outlast a wider window; the count\'s hint is the guide\'s hint: it stays open while the pointer is over the set button or the hint, and Esc closes it', caseOf('WP10', async () => {
  const k = P();
  const w = W();
  const o = oracle(petsWorld(), k.concept);
  const wrong = [];
  await withPage({ at: SETS(k.concept), narrow: true }, async (p) => {
    const c = needWorkspace(p, 'pets', 'WP10 (narrow)');
    const hide = visibleAll(c.tree, (x) => isButton(x) && flat(vtext(x)) === w.CH411[0])[0];
    if (!hide) { wrong.push(`under 1024 px the tree card's head holds "${w.CH411[0]}" (CH411)`); return; }
    await press(p, hide, `"${w.CH411[0]}"`);
    if (outline(p.env.tree).length) wrong.push(`"${w.CH411[0]}" folds the tree card`);
    await p.setNarrow(false);
    const wide = cards(p.env.tree).tree;
    if (!outline(p.env.tree).length) wrong.push(`folded at 760 px, then widened to 1440 px, the tree card shows its outline again; it reads ${show(wide ? flat(vtext(wide)).slice(0, 120) : null)}`);
    if (wide && visibleAll(wide, (x) => isButton(x) && w.CH411.includes(flat(vtext(x)))).length) wrong.push(`at 1024 px and over the tree card holds no "${w.CH411[0]}" or "${w.CH411[1]}"`);
    await p.setNarrow(true);
    if (!outline(p.env.tree).length) wrong.push('narrowed again, the tree card opens unfolded: the fold ended when the window widened');
  });

  await withPage({ at: SETS(k.concept) }, async (p) => {
    needWorkspace(p, 'pets', 'WP10 (the hint)');
    const sentence = fill(w.CH405[0], { d: o.direct(k.Indoor), set: 'Indoor', t: o.total(k.Indoor) });
    const hintOf = () => tooltips(p.env.tree).find((x) => flat(vtext(x)) === sentence) || null;
    const button = () => rowOf(p.env.tree, 'Indoor').button;
    const away = () => visibleAll(cards(p.env.tree).list, isHeading)[0];
    await pointerMove(p, null, button());
    const h = hintOf();
    if (!h) { wrong.push(`pointing at Indoor's set button opens its hint "${sentence}" (CH405)`); return; }
    // The guide's hint: a floating card 320 px wide, --space-4 of padding, stacking order 60, body-small.
    const css = cssRules(fs.readFileSync(CSS, 'utf8'));
    const toks = tokens();
    const cls = classesOf(h);
    const ruled = (pred) => css.some((r) => !r.media && cls.some((cl) => styles(r, cl)) && declsOf(r.body).some(pred));
    if (!cls.includes('body-small')) wrong.push(`the hint's text is body-small, as the guide's hint; its classes are ${show(cls)}`);
    if (!ruled(([prop, val]) => prop === 'width' && resolves(val, '320px', toks))) wrong.push(`the hint is 320 px wide (--panel-w), as the guide's hint (${cls.join(' ')})`);
    if (!ruled(([prop, val]) => prop === 'padding' && /^var\(--space-4\)$/.test(val))) wrong.push('the hint has --space-4 of padding, as the guide\'s hint');
    if (!ruled(([prop, val]) => prop === 'z-index' && resolves(val, '60', toks))) wrong.push('the hint stacks at 60 (--z-hint)');
    // The pointer moves from the button onto the hint: it stays open.
    await pointerMove(p, button(), h);
    const still = hintOf();
    if (!still) wrong.push('the hint stays open while the pointer moves from the set button onto the hint');
    await pointerMove(p, still || h, away());
    if (hintOf()) wrong.push('the hint closes when the pointer leaves both the set button and the hint');
    // Esc closes it, with focus on the button, and when the pointer opened it with focus elsewhere.
    await focusOn(p, button());
    if (!hintOf()) wrong.push('moving focus to the set button opens its hint');
    await keyDown(p, button(), 'Escape');
    if (hintOf()) wrong.push('Esc closes the hint, with focus on the set button');
    await pointerMove(p, away(), button());
    if (!hintOf()) wrong.push('pointing at the set button opens its hint again');
    await keyDown(p, null, 'Escape');
    if (hintOf()) wrong.push('Esc closes a hint the pointer opened, with focus elsewhere on the page');
  });
  assert(wrong.length === 0, `review round 1 (B2, B5): ${wrong.join('; ')}`);
}));

test('WP11 (AC1, AC7; review round 1): ADR Decision 10\'s layout (360 px and the rest, --space-4 apart; each card\'s scroll box, from a measured top, at least 480 px, holding only the outline or the rows); the guide\'s cards, rows and set tags; "∩"\'s column kept on the superset\'s and the no-set rows; "Open {other}" under the name; the Sets table\'s name cell untouched', caseOf('WP11', async () => {
  const k = P();
  const w = W();
  const wrong = [];
  const css = cssRules(fs.readFileSync(CSS, 'utf8'));
  const toks = tokens();
  const wideRules = css.filter((r) => !r.media);
  const ruledFor = (el, rules, pred) => !!el && rules.some((r) => classesOf(el).some((cl) => styles(r, cl)) && declsOf(r.body).some(pred));
  await withPage({ at: setsHref(k.concept, { select: [k.Indoor, k.Outdoor] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WP11');
    await openRow(p, 'Wild', 0, 'WP11');
    const tree = () => p.env.tree;
    const cc = cards(tree());
    const ws = cc.tree && cc.list ? all(tree(), (x) => isNode(x) && contains(x, cc.tree) && contains(x, cc.list) && classesOf(x).length).pop() || null : null;
    // The two columns: 360 px and the rest, --space-4 apart.
    if (!ws) wrong.push('the two cards stand in one element with a class');
    else {
      const cols = wideRules.filter((r) => classesOf(ws).some((cl) => styles(r, cl))).flatMap((r) => declsOf(r.body)).filter(([prop]) => prop === 'grid-template-columns').map(([, v]) => v);
      if (!cols.some((v) => { const first = splitTop(v.replace(/\s+(?![^(]*\))/g, ',')).filter(Boolean)[0] || ''; return resolves(first, '360px', toks); })) wrong.push(`at 1024 px and over the tree card is 360 px and the list card the rest (ADR Decision 10); grid-template-columns ${show(cols)}`);
      if (!ruledFor(ws, wideRules, ([prop, val]) => (prop === 'gap' || prop === 'column-gap') && /^var\(--space-4\)$/.test(val))) wrong.push('the two cards stand --space-4 apart');
      // The measured top: one custom property on the workspace, read by the cards' rules with 480 px.
      const props = customProps(p, ws);
      const measured = Object.entries(props).find(([, v]) => v === '160px');
      if (!measured) wrong.push(`the workspace measures its top (160 px here) and sets it as one custom property; got ${show(props)}`);
      else {
        const reads = wideRules.filter((r) => r.body.includes(`var(${measured[0]}`));
        if (!reads.length) wrong.push(`a rule reads ${measured[0]}`);
        else if (!reads.some((r) => r.body.includes('480px') || declsOf(r.body).some(([prop, v]) => prop === 'min-height' && resolves(v, '480px', toks)))) wrong.push(`the rule that reads ${measured[0]} keeps the card at least 480 px high; got ${show(reads.map((r) => r.body.trim()))}`);
      }
    }
    // Each card's scroll box holds only the outline or the rows: the head, the filter box and the bar stay.
    const scrollBoxes = (card) => all(card, (x) => isNode(x) && ruledFor(x, wideRules, ([prop, v]) => (prop === 'overflow-y' || prop === 'overflow') && /auto|scroll/.test(v)));
    const btns = outline(tree()).map((r) => r.button);
    const treeBox = scrollBoxes(cc.tree).find((b) => btns.every((x) => contains(b, x)));
    const treeHead = visibleAll(cc.tree, isHeading)[0];
    const treeField = boxLabelled(tree(), cc.tree, w.X79[3]);
    if (!treeBox) wrong.push('at 1024 px and over the tree card scrolls its outline in a box of its own');
    else if ((treeHead && contains(treeBox, treeHead)) || (treeField && contains(treeBox, treeField))) wrong.push('the tree card\'s scroll box holds the outline, not the head or the filter box');
    const links = listRows(tree()).map((r) => r.link);
    const listBox = scrollBoxes(cc.list).find((b) => links.every((x) => contains(b, x)));
    const listHead = visibleAll(cc.list, isHeading)[0];
    const bar = visibleAll(cc.list, (x) => isButton(x) && flat(vtext(x)) === w.CH414[2])[0];
    if (!listBox) wrong.push('the list card scrolls its rows in a box of its own');
    else if ((listHead && contains(listBox, listHead)) || (bar && contains(listBox, bar))) wrong.push('the list card\'s scroll box holds the rows, not the title, the line or the bar of selected sets');
    // The cards pad their heads --space-4 at each side, as a Table card's head (review round 2 tightened this from
    // "any padding").
    for (const [what, card, head] of [['tree', cc.tree, treeHead], ['list', cc.list, listHead]]) {
      const chain = head ? (pathTo(card, head) || []) : [];
      const sides = chain.map((x) => sidePadding(x, wideRules));
      if (!sides.some((s) => s.left === 'var(--space-4)' && s.right === 'var(--space-4)')) wrong.push(`the ${what} card pads its head --space-4 at each side, as a Table card's head; from the card to its title got ${show(sides.filter((s) => s.left || s.right))}`);
    }
    // An element's row: at least 48 px, the cell padding of a table, a hairline above it.
    const lrow = listRows(tree())[0];
    const rowEl = lrow && [lrow.row, ...((pathTo(lrow.row, lrow.link) || []).slice(1, -1))].find((x) => classesOf(x).length);
    if (!rowEl) wrong.push('an element\'s row carries a class to style');
    else {
      if (!ruledFor(rowEl, css, ([prop, v]) => prop === 'min-height' && resolves(v, '48px', toks))) wrong.push(`an element's row is at least 48 px high (--row-h); ${classesOf(rowEl).join(' ')}`);
      if (!ruledFor(rowEl, css, ([prop, v]) => prop === 'border-top' && v.includes('var(--border-hairline)'))) wrong.push('an element\'s row has a 1 px --border-hairline line above it');
      if (ruledFor(rowEl, css, ([prop, v]) => prop === 'border-bottom' && v.includes('var(--border-hairline)'))) wrong.push('an element\'s row draws its line above it, not below');
      // Exactly one of the guide's two pairs (review round 2: not a mix of them). Beside a control, the name takes
      // --space-2 at its sides, so its words start 16 px in, as a table's do.
      const pads = css.filter((r) => !r.media && classesOf(rowEl).some((cl) => styles(r, cl))).flatMap((r) => declsOf(r.body)).filter(([prop]) => prop === 'padding').map(([, v]) => v.replace(/\s+/g, ' ').trim());
      const pair = pads[pads.length - 1] || null;
      if (pair !== 'var(--space-3) var(--space-4)' && pair !== 'var(--space-0-5) var(--space-2)') wrong.push(`an element's row has the cell padding of a table, one of the guide's pairs: "var(--space-3) var(--space-4)", or "var(--space-0-5) var(--space-2)" beside a control; got ${show(pair)}`);
      else if (pair === 'var(--space-0-5) var(--space-2)') {
        const s = sidePadding(lrow.link, wideRules);
        if (s.left !== 'var(--space-2)' || s.right !== 'var(--space-2)') wrong.push(`beside a control, the row's name takes --space-2 at its sides, so its words start 16 px in, as a table's do; got ${show(s)}`);
      }
    }
    // The set tag: a box 28 px high for one line (story concept-sets-workspace #6: it grows with a name that wraps, so 28
    // px is its least height, and it has no fixed one), a hairline edge, --radius-sm; a hairline line before the ×.
    const tagName = lrow && lrow.tags[0];
    const tagBox = tagName && (pathTo(tree(), tagName) || []).slice(-2, -1)[0];
    if (!tagBox || !classesOf(tagBox).length) wrong.push('a set tag is a box with a class, around its name');
    else {
      if (!ruledFor(tagBox, css, ([prop, v]) => ['min-height', 'min-block-size'].includes(prop) && resolves(v, '28px', toks))) wrong.push(`a set tag's box is at least 28 px high (${classesOf(tagBox).join(' ')})`);
      if (ruledFor(tagBox, css, ([prop, v]) => ['height', 'block-size', 'max-height'].includes(prop) && !/^(auto|none|(min|max|fit)-content)$/.test(v))) wrong.push(`a set tag's box has no fixed height, so a name that wraps stays inside it (${classesOf(tagBox).join(' ')})`);
      if (!ruledFor(tagBox, css, ([prop, v]) => /^border(-width|-style|-color)?$/.test(prop) && v.includes('var(--border-hairline)'))) wrong.push('a set tag has a 1 px --border-hairline edge');
      if (!ruledFor(tagBox, css, ([prop, v]) => prop === 'border-radius' && v === 'var(--radius-sm)')) wrong.push('a set tag has the radius --radius-sm');
    }
    const barX = visibleAll(cc.list, (x) => isButton(x) && tplRe(w.CH414[1]).test(accName(tree(), x)))[0];
    const xParts = barX ? all(barX, isNode) : [];
    if (!barX) wrong.push('the bar\'s tag has its ×');
    else if (!xParts.some((x) => css.some((r) => classesOf(x).some((cl) => r.sel.includes(`.${cl}`)) && declsOf(r.body).some(([prop, v]) => ['border-left', 'border-inline-start'].includes(prop) && v.includes('var(--border-hairline)'))))) wrong.push('the × stands after a 1 px --border-hairline line');
    // "∩"'s column stays empty, not absent, on the superset's and the no-set rows.
    const rows = outline(tree());
    for (const r of [rows[0], rows[1]]) {
      const spaces = all(r.row, (x) => isNode(x) && isHidden(x) && order(tree(), x) > order(tree(), r.button));
      if (!spaces.some((x) => ruledFor(x, css, ([prop, v]) => ['width', 'min-width', 'flex-basis', 'inline-size'].includes(prop) && resolves(v, '44px', toks)))) wrong.push(`the ${r === rows[0] ? 'superset\'s' : 'no-set'} row keeps "∩"'s column as an empty space of 44 px, so its count lines up with the sets' counts`);
    }
    // "Open {other}" stands under the name.
    const wild = rowOf(tree(), 'Wild');
    if (!wild || !wild.open) wrong.push('Wild\'s row holds "Open wildlife"');
    else {
      const chain = pathTo(wild.row, wild.open) || [];
      const col = chain.slice().reverse().find((x) => x !== wild.open && contains(x, wild.button));
      if (!col || col === wild.row || (wild.count && flat(vtext(col)).includes(wild.count))) wrong.push('"Open wildlife" stands with the set button in a column of their own, apart from the count');
      else if (!ruledFor(col, css, ([prop, v]) => (prop === 'flex-direction' && v === 'column') || (prop === 'display' && /^(block|grid)$/.test(v)))) wrong.push(`the column of the set button and "Open wildlife" stacks them, the link under the name (${classesOf(col).join(' ')})`);
    }
    // The Sets table's name cell is untouched: no rule gives .explorer-set-name a wrap; the outline's name wraps.
    const leak = css.filter((r) => styles(r, 'explorer-set-name') && declsOf(r.body).some(([prop]) => prop === 'overflow-wrap' || prop === 'word-break'));
    if (leak.length) wrong.push(`no rule gives the Sets table's .explorer-set-name a wrap (AC1, Table unchanged); got ${show(leak.map((r) => r.sel))}`);
    const nameEl = wild && all(wild.button, (x) => isNode(x) && flat(vtext(x)) === 'Wild' && x !== wild.button)[0];
    if (!nameEl || classesOf(nameEl).includes('explorer-set-name') || !ruledFor(nameEl, css, ([prop, v]) => prop === 'overflow-wrap' && /anywhere|break-word/.test(v))) wrong.push(`the outline's name takes a class of its own, not the Sets table's .explorer-set-name, and wraps; got ${show(nameEl && classesOf(nameEl))}`);
  });
  assert(wrong.length === 0, `review round 1 (B3, B4, non-blocking 3): ${wrong.join('; ')}`);
}));

test('WP12 (AC7; review round 2): the count\'s hint opens clear of every box that clips, fixed in the window\'s frame under the column that holds its set\'s button and "Open {other}", or over it where the window has no room under it; it stays open over the set\'s button, "Open {other}" and the hint, and closes over the triangle or the count; "Clear the filter" moves focus to its card\'s filter box; each scroll box leaves room for a focus ring at its top and scrolls a control in with room for its ring; the cards leave the page\'s foot padding under them', caseOf('WP12', async () => {
  const k = P();
  const w = W();
  const o = oracle(petsWorld(), k.concept);
  const wrong = [];
  const css = cssRules(fs.readFileSync(CSS, 'utf8'));
  const wideRules = css.filter((r) => !r.media);
  const declsFor = (el, rules) => (el ? rules.filter((r) => classesOf(el).some((cl) => styles(r, cl))).flatMap((r) => declsOf(r.body)) : []);
  const px = (v) => { if (typeof v === 'number') return v; const m = /^(-?\d+(?:\.\d+)?)px$/.exec(String(v === undefined || v === null ? '' : v).trim()); return m ? Number(m[1]) : NaN; };
  // Every ref node of this harness has the box top 160, bottom 180, left 0, and a height of 20 (attachRefs).
  const ANCHOR = { top: 160, bottom: 180, left: 0 };
  const HINT_H = 20;

  await withPage({ at: SETS(k.concept) }, async (p) => {
    needWorkspace(p, 'pets', 'WP12');
    const tree = () => p.env.tree;
    const away = () => visibleAll(cards(tree()).list, isHeading)[0];
    const sentenceOf = (key, name) => (o.full.some((x) => x.key === key && x.hasKids)
      ? fill(w.CH405[0], { d: o.direct(key), set: name, t: o.total(key) })
      : fill(w.CH405[1], { d: o.direct(key), set: name }));
    const hintFor = (sentence) => tooltips(tree()).find((x) => flat(vtext(x)) === sentence) || null;
    const indoor = sentenceOf(k.Indoor, 'Indoor');
    const indoorButton = () => rowOf(tree(), 'Indoor').button;

    // Blocking 1: the hint is fixed in the window's frame, so no scroll box or card clips it.
    await pointerMove(p, null, indoorButton());
    const h = hintFor(indoor);
    if (!h) { wrong.push(`pointing at Indoor's set button opens its hint "${indoor}" (CH405)`); return; }
    const pos = declsFor(h, wideRules).filter(([prop]) => prop === 'position').map(([, v]) => v);
    if (pos[pos.length - 1] !== 'fixed') wrong.push(`the hint stands in the window's frame (position: fixed), clear of the tree's scroll box and the card, which clip; its rules give ${show(pos)}`);
    const st = placedAt(p, h);
    if (px(st.top) !== ANCHOR.bottom || px(st.left) !== ANCHOR.left) wrong.push(`the hint stands under the column that holds its set's button and "Open {other}", placed from that column's box: top ${ANCHOR.bottom} px and left ${ANCHOR.left} px here (every node's box in this case); its place is ${show(st)}`);
    // No room under the column: the window's foot is 10 px under it, and the hint is 20 px high. It stands over it.
    const innerHeight = globalThis.window.innerHeight;
    globalThis.window.innerHeight = ANCHOR.bottom + 10;
    try {
      await pointerMove(p, indoorButton(), away());
      await pointerMove(p, away(), indoorButton());
      const over = hintFor(indoor);
      const st2 = over ? placedAt(p, over) : {};
      if (!over || px(st2.top) !== ANCHOR.top - HINT_H) wrong.push(`where the window has no room under the column that holds its set's button (its foot ${ANCHOR.bottom} px, the window ${ANCHOR.bottom + 10} px, the hint ${HINT_H} px), the hint stands over it: top ${ANCHOR.top - HINT_H} px; got ${show(over ? st2 : 'no hint')}`);
    } finally { globalThis.window.innerHeight = innerHeight; }

    // Non-blocking 2: open over the button, "Open {other}" and the hint; closed over the triangle or the count.
    await pointerMove(p, null, away());
    const r = rowOf(tree(), 'Indoor');
    const countNode = r && r.count ? all(r.row, (x) => isNode(x) && !contains(r.button, x) && flat(vtext(x)) === r.count).pop() : null;
    if (!countNode) wrong.push('Indoor\'s row shows its count');
    else {
      await pointerMove(p, away(), indoorButton());
      await pointerMove(p, indoorButton(), all(rowOf(tree(), 'Indoor').row, (x) => isNode(x) && !contains(rowOf(tree(), 'Indoor').button, x) && flat(vtext(x)) === r.count).pop());
      if (hintFor(indoor)) wrong.push('the hint closes when the pointer leaves the set\'s button for its count, as the guide\'s hint stays open only over its control and the hint');
    }
    await pointerMove(p, null, away());
    await pointerMove(p, away(), indoorButton());
    const tri = rowOf(tree(), 'Indoor').triangle;
    if (!tri) wrong.push('Indoor\'s row has its triangle');
    else {
      await pointerMove(p, indoorButton(), tri);
      if (hintFor(indoor)) wrong.push('the hint closes when the pointer leaves the set\'s button for its triangle');
    }
    const wildSentence = sentenceOf(k.Wild, 'Wild');
    const wild = () => rowOf(tree(), 'Wild');
    await pointerMove(p, null, away());
    await pointerMove(p, away(), wild().button);
    if (!hintFor(wildSentence)) wrong.push(`pointing at Wild's set button opens its hint "${wildSentence}"`);
    else if (!wild().open) wrong.push('Wild\'s row holds "Open wildlife"');
    else {
      await pointerMove(p, wild().button, wild().open);
      if (!hintFor(wildSentence)) wrong.push('the hint stays open while the pointer crosses "Open wildlife", which stands between the set\'s button and the hint');
      const wh = hintFor(wildSentence);
      if (wh) {
        await pointerMove(p, wild().open, wh);
        if (!hintFor(wildSentence)) wrong.push('the hint stays open while the pointer is over it');
        await pointerMove(p, hintFor(wildSentence) || wh, away());
        if (hintFor(wildSentence)) wrong.push('the hint closes when the pointer leaves it for the rest of the page');
      }
    }

    // Blocking 2: "Clear the filter" empties its card's box and moves focus to it, as the tables' does.
    for (const [what, label, thing] of [['list', w.X79[2], w.FILLS.elementThing], ['tree', w.X79[3], w.FILLS.setThing]]) {
      const card = () => cards(tree())[what];
      const box = () => boxLabelled(tree(), card(), label);
      if (!box()) { wrong.push(`pets shows the box "${label}" over the ${what}`); continue; }
      await type(p, box(), 'zzz', `the ${what}'s filter box`);
      const clear = clearButton(card());
      if (!clear) { wrong.push(`"zzz" in the ${what}'s box reads "${fill(w.X80[0], { thing, text: 'zzz' })}" with "${w.B34[0]}"`); continue; }
      const n0 = p.focused.length;
      await press(p, clear, `the ${what}'s "${w.B34[0]}"`);
      const moved = p.focused.slice(n0).pop();
      const now = box();
      if (!now || !moved || moved.props.id !== now.props.id) wrong.push(`the ${what}'s "${w.B34[0]}" moves focus to the box "${label}", as the tables' does, not to the page; focus went to ${show(moved ? (moved.props.id || moved.type) : 'nothing')}`);
    }

    // The list card's filter box stands in its head, not in its scroll box (review round 2: WP11 never had it shown).
    const cc = cards(tree());
    const scrollBoxes = (card) => all(card, (x) => isNode(x) && declsFor(x, wideRules).some(([prop, v]) => (prop === 'overflow-y' || prop === 'overflow') && /auto|scroll/.test(v)));
    const listField = boxLabelled(tree(), cc.list, w.X79[2]);
    if (!listField) wrong.push(`the superset's list shows the box "${w.X79[2]}"`);
    else if (scrollBoxes(cc.list).some((b) => contains(b, listField))) wrong.push('the list card\'s filter box stands in its head, not in its scroll box');

    // Non-blocking 3: each scroll box leaves room for a focus ring (2 px, 2 px off the control) at its top, and scrolls
    // a control in with room for its ring.
    for (const [what, card] of [['tree', cc.tree], ['list', cc.list]]) {
      const b = scrollBoxes(card)[0];
      if (!b) { wrong.push(`the ${what} card has its scroll box`); continue; }
      const decls = declsFor(b, wideRules);
      let topPad = null;
      for (const [prop, v] of decls) {
        if (prop === 'padding') topPad = splitTop(v.replace(/\s+(?![^(]*\))/g, ',')).filter(Boolean)[0];
        else if (prop === 'padding-top' || prop === 'padding-block-start') topPad = v.trim();
        else if (prop === 'padding-block') topPad = splitTop(v.replace(/\s+(?![^(]*\))/g, ',')).filter(Boolean)[0];
      }
      const ring = 2 * pxOfToken('var(--line-2)');
      if (!(pxOfToken(topPad) >= ring)) wrong.push(`the ${what}'s scroll box leaves room at its top for a focus ring, which stands ${ring} px off a control (--line-2 wide, --line-2 off); its top padding is ${show(topPad)}`);
      const sp = decls.filter(([prop]) => /^scroll-padding(-block|-top|-block-start)?$/.test(prop)).map(([, v]) => splitTop(v.trim().replace(/\s+(?![^(]*\))/g, ',')).filter(Boolean)[0]).pop();
      if (!(pxOfToken(sp) >= ring)) wrong.push(`the ${what}'s scroll box scrolls a focused control in with room for its ring, ${ring} px (scroll-padding at its top); got ${show(sp)}`);
    }

    // Non-blocking 5: the cards leave the page body's foot padding under them, so the page does not scroll.
    const ws = all(tree(), (x) => isNode(x) && contains(x, cc.tree) && contains(x, cc.list) && classesOf(x).length).pop() || null;
    const measured = ws ? Object.entries(customProps(p, ws)).find(([, v]) => v === '160px') : null;
    const bodyRule = wideRules.find((x) => x.sel.replace(/\s+/g, ' ').trim() === '.explorer .explorer-body');
    const bodyPad = bodyRule ? declsOf(bodyRule.body).filter(([prop]) => prop === 'padding' || prop === 'padding-bottom').map(([prop, v]) => (prop === 'padding' ? splitTop(v.replace(/\s+(?![^(]*\))/g, ',')).filter(Boolean) : [v.trim()])).map((s) => s[s.length === 4 ? 2 : 0]).pop() : null;
    if (!measured) wrong.push('the workspace sets its measured top as one custom property');
    else if (!bodyPad) wrong.push('the page body (.explorer .explorer-body) pads its foot');
    else {
      const reads = wideRules.filter((x) => x.body.includes(`var(${measured[0]}`));
      const less = (v, t) => new RegExp(`-\\s*${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(v);
      if (!reads.some((x) => declsOf(x.body).some(([prop, v]) => /height/.test(prop) && less(v, `var(${measured[0]}`) && less(v, bodyPad)))) wrong.push(`each card is the window's height less its measured top and the page body's foot padding (${bodyPad}), so the page does not scroll by the difference; got ${show(reads.flatMap((x) => declsOf(x.body)).filter(([prop]) => /height/.test(prop)).map(([, v]) => v))}`);
    }
  });
  assert(wrong.length === 0, `review round 2: ${wrong.join('; ')}`);
}));

test('WP13 (AC7; review round 3): the count\'s hint is placed from the column that holds its set\'s button and "Open {other}", whenever it shows: when it opens, when the counts come in under a resting pointer or on a focused button, after a commit that moves its row, and on a scroll or a resize, which write its place straight onto it and close it once its row has left the window', caseOf('WP13', async () => {
  const k = P();
  const w = W();
  const o = oracle(petsWorld(), k.concept);
  const wrong = [];
  const px = (v) => { if (typeof v === 'number') return v; const m = /^(-?\d+(?:\.\d+)?)px$/.exec(String(v === undefined || v === null ? '' : v).trim()); return m ? Number(m[1]) : NaN; };
  const sentenceOf = (key, name) => (o.full.some((x) => x.key === key && x.hasKids)
    ? fill(w.CH405[0], { d: o.direct(key), set: name, t: o.total(key) })
    : fill(w.CH405[1], { d: o.direct(key), set: name }));
  // Each set's column has a box of its own, apart from its button's (the harness's one box: top 160, left 0), and the
  // hint is 320 by 74 px, placed at the window's top-left corner until something places it.
  const COL_H = 44;
  const HINT = { width: 320, height: 74 };
  const cols = { Indoor: { top: 300, left: 120 }, Wild: { top: 400, left: 140 } };
  const boxFor = (el) => {
    if (!el) return null;
    if (el.props.role === 'tooltip') return { top: 0, bottom: HINT.height, left: 0, right: HINT.width, ...HINT };
    if (!classesOf(el).includes('explorer-set-name-col')) return null;
    const nameEl = all(el, (x) => isNode(x) && classesOf(x).includes('explorer-set-row-name'))[0];
    const name = nameEl ? Object.keys(cols).find((n) => flat(vtext(nameEl)) === n) : null;
    const c = name ? cols[name] : { top: 600, left: 100 };
    return { top: c.top, bottom: c.top + COL_H, left: c.left, right: c.left + 200, width: 200, height: COL_H };
  };
  const want = (name, where = 'under') => ({ top: where === 'under' ? cols[name].top + COL_H : cols[name].top - HINT.height, left: cols[name].left });
  const placed = (p, sentence) => { const h = tooltips(p.env.tree).find((x) => flat(vtext(x)) === sentence); return h ? placedAt(p, h) : null; };
  const check = (got, exp, what) => {
    if (!got) wrong.push(`${what}: the hint shows`);
    else if (px(got.top) !== exp.top || px(got.left) !== exp.left) wrong.push(`${what}: the hint stands at top ${exp.top} px and left ${exp.left} px, from its set's column; got ${show(got)}`);
  };
  const win = (k2, v) => { const was = globalThis.window[k2]; globalThis.window[k2] = v; return () => { globalThis.window[k2] = was; }; };
  const indoor = sentenceOf(k.Indoor, 'Indoor');
  const wild = sentenceOf(k.Wild, 'Wild');

  // Blocking 1: the pointer rests on Indoor's button while the elements read, then the counts come in.
  const held = hold();
  await withPage({ at: SETS(k.concept), answers: { elements: held } }, async (p) => {
    p.boxFor = boxFor;
    const btn = () => rowOf(p.env.tree, 'Indoor') && rowOf(p.env.tree, 'Indoor').button;
    if (!btn()) { wrong.push('while the elements read, the outline shows Indoor\'s set button'); held.release(null); return; }
    await pointerMove(p, null, btn());
    if (tooltips(p.env.tree).length) wrong.push('no hint opens while the counts are bars (ADR 0003)');
    held.release(null);
    await calm(p);
    check(placed(p, indoor), want('Indoor'), 'the counts come in while the pointer rests on Indoor\'s button');
  });
  // ... and focus rests on Wild's button, near the window's foot: the hint opens over the column.
  const held2 = hold();
  await withPage({ at: SETS(k.concept), answers: { elements: held2 } }, async (p) => {
    p.boxFor = boxFor;
    const back = win('innerHeight', cols.Wild.top + COL_H + 20);
    try {
      const btn = rowOf(p.env.tree, 'Wild') && rowOf(p.env.tree, 'Wild').button;
      if (!btn) { wrong.push('while the elements read, the outline shows Wild\'s set button'); held2.release(null); return; }
      await focusOn(p, btn);
      held2.release(null);
      await calm(p);
      check(placed(p, wild), want('Wild', 'over'), 'the counts come in while focus rests on Wild\'s button, 20 px over the window\'s foot');
    } finally { back(); }
  });

  await withPage({ at: SETS(k.concept) }, async (p) => {
    needWorkspace(p, 'pets', 'WP13');
    p.boxFor = boxFor;
    const tree = () => p.env.tree;
    const away = () => visibleAll(cards(tree()).list, isHeading)[0];
    const btn = (n) => rowOf(tree(), n).button;
    // Placed from the hinted row's own column: not the button's box, not the hint's own, not another row's.
    await pointerMove(p, null, btn('Indoor'));
    check(placed(p, indoor), want('Indoor'), 'pointing at Indoor\'s button');
    await pointerMove(p, btn('Indoor'), away());
    await pointerMove(p, away(), btn('Wild'));
    check(placed(p, wild), want('Wild'), 'pointing at Wild\'s button, after Indoor\'s');
    // Inside the window's width: a window 400 px wide puts a 320 px hint at 80 px.
    {
      const back = win('innerWidth', 400);
      try {
        await pointerMove(p, btn('Wild'), away());
        await pointerMove(p, away(), btn('Indoor'));
        check(placed(p, indoor), { top: want('Indoor').top, left: 400 - HINT.width }, 'in a window 400 px wide');
      } finally { back(); }
    }
    await pointerMove(p, btn('Indoor'), away());
    await pointerMove(p, away(), btn('Indoor'));
    // Non-blocking 1: a commit that moves the row moves the hint (pressing the set selects it; its name may wrap).
    cols.Indoor.top = 320;
    await press(p, btn('Indoor'), 'Indoor\'s set button');
    check(placed(p, indoor), want('Indoor'), 'after pressing Indoor, its row 20 px lower');
    // Non-blocking 2: a scroll places it on the scroll itself, written straight onto the hint, before any render.
    cols.Indoor.top = 250;
    await fire(p, 'document', 'scroll');
    check(placed(p, indoor), want('Indoor'), 'on a scroll that moves Indoor\'s row up 70 px, before any render');
    await calm(p);
    // ... and a scroll that takes the row out of the window closes it.
    cols.Indoor.top = -100;
    await fire(p, 'document', 'scroll');
    await calm(p);
    if (tooltips(tree()).length) wrong.push('a scroll that takes the row above the window\'s top closes its hint');
    // Non-blocking 3: a resize places it, and closes it when the row has left the window.
    cols.Indoor.top = 300;
    await pointerMove(p, away(), btn('Indoor'));
    cols.Indoor.top = 310;
    await fire(p, 'window', 'resize');
    check(placed(p, indoor), want('Indoor'), 'on a resize that moves Indoor\'s row 10 px');
    cols.Indoor.top = 1000;
    await fire(p, 'window', 'resize');
    await calm(p);
    if (tooltips(tree()).length) wrong.push('a resize that leaves the row under the window\'s foot closes its hint');
    cols.Indoor.top = 300;
  });
  assert(wrong.length === 0, `review round 3: ${wrong.join('; ')}`);
}));

test('WP14 (AC7; review round 4): the count\'s hint closes once the middle of its set\'s column no longer shows, checked against the outline\'s scroll box and anything that stands over that middle (a top bar), on a scroll or the outline\'s box changing size with nothing scrolled (the window\'s edges and a resize are WP13\'s); it carries no top or left in a style prop beside the place written onto it; its scroll and resize listeners and its box watcher go when it closes', caseOf('WP14', async () => {
  const k = P();
  const w = W();
  const o = oracle(petsWorld(), k.concept);
  const wrong = [];
  const px = (v) => { if (typeof v === 'number') return v; const m = /^(-?\d+(?:\.\d+)?)px$/.exec(String(v === undefined || v === null ? '' : v).trim()); return m ? Number(m[1]) : NaN; };
  const sentenceOf = (key, name) => (o.full.some((x) => x.key === key && x.hasKids)
    ? fill(w.CH405[0], { d: o.direct(key), set: name, t: o.total(key) })
    : fill(w.CH405[1], { d: o.direct(key), set: name }));
  const indoor = sentenceOf(k.Indoor, 'Indoor');
  // Indoor's column has a box of its own, which the case moves; the outline's scroll box is 200 to 600 px; a top bar
  // stands over the window's first 64 px.
  const COL_H = 44;
  const HINT = { width: 320, height: 74 };
  const col = { top: 300, left: 120 };
  const SCROLL = { top: 200, bottom: 600, left: 0, right: 360 };
  const BAR = 64;
  const isCol = (el) => !!el && classesOf(el).includes('explorer-set-name-col');
  const isIndoorCol = (el) => isCol(el) && all(el, (x) => isNode(x) && classesOf(x).includes('explorer-set-row-name') && flat(vtext(x)) === 'Indoor').length > 0;
  const colBox = () => ({ top: col.top, bottom: col.top + COL_H, left: col.left, right: col.left + 200, width: 200, height: COL_H });
  const scrollBox = { getBoundingClientRect: () => ({ ...SCROLL, width: SCROLL.right - SCROLL.left, height: SCROLL.bottom - SCROLL.top, x: SCROLL.left, y: SCROLL.top }) };

  await withPage({ at: SETS(k.concept) }, async (p) => {
    needWorkspace(p, 'pets', 'WP14');
    p.boxFor = (el) => {
      if (!el) return null;
      if (el.props.role === 'tooltip') return { top: 0, bottom: HINT.height, left: 0, right: HINT.width, ...HINT };
      return isIndoorCol(el) ? colBox() : null;
    };
    p.closestFor = (el, sel) => (sel === '.explorer-set-scroll' && isCol(el) ? scrollBox : null);
    const unsee = sightOf(p, [{ isCol: isIndoorCol, boxOf: colBox }], BAR);
    try {
      const tree = () => p.env.tree;
      const away = () => visibleAll(cards(tree()).list, isHeading)[0];
      const btn = () => rowOf(tree(), 'Indoor').button;
      const hintEl = () => tooltips(tree()).find((x) => flat(vtext(x)) === indoor) || null;
      const openAt = async (top) => { col.top = top; await pointerMove(p, null, away()); await pointerMove(p, away(), btn()); return !!hintEl(); };
      const placedTop = () => (hintEl() ? px(placedAt(p, hintEl()).top) : null);
      const listening = () => p.domListeners.filter((l) => l.type === 'scroll' || l.type === 'resize').length;
      const watching = () => p.resizeObservers.filter((ob) => ob.live && ob.targets.includes(scrollBox)).length;

      // The page's own listeners (the workspace measures its top on a resize), before any hint opens.
      const before = listening();
      // Non-blocking 4: the place is written onto the hint, with no top or left in a style prop beside it.
      if (!(await openAt(300))) { wrong.push('pointing at Indoor\'s set button opens its hint'); return; }
      const sp = hintEl().props.style || {};
      if (sp.top !== undefined || sp.left !== undefined) wrong.push(`the hint carries no top or left in a style prop, which React would write over the place set on it; got ${show(sp)}`);
      if (listening() < before + 2) wrong.push(`while the hint is open, a scroll and a resize reach it: ${before} listeners before it opened, ${listening()} now`);

      // Non-blocking 2: the scroll box. In the window, under no bar, but past the box's foot: closed on a scroll. The
      // point check alone would keep it: the fake sees the column wherever its box is.
      col.top = 500;
      await fire(p, 'document', 'scroll');
      await calm(p);
      if (placedTop() !== 544) wrong.push(`a scroll that leaves the row inside the outline's box places the hint under it (544 px); got ${show(placedTop())}`);
      col.top = 620;
      await fire(p, 'document', 'scroll');
      await calm(p);
      if (hintEl()) wrong.push('a scroll that takes the row past the outline\'s box\'s foot (600 px), still inside the window, closes its hint');
      // Non-blocking 5: its listeners and its box watcher go with it.
      if (listening() !== before) wrong.push(`a closed hint leaves no scroll or resize listener behind: ${before} before it opened, ${listening()} after it closed`);
      if (watching()) wrong.push('a closed hint leaves no watcher on the outline\'s box');

      // Non-blocking 2: the top bar, with the box over the whole window. The column's top under the bar and its middle
      // below it: the hint stays, placed. Its middle under the bar: closed on a scroll.
      SCROLL.top = 0;
      if (!(await openAt(300))) wrong.push('Indoor\'s hint opens again');
      col.top = 50;
      await fire(p, 'document', 'scroll');
      await calm(p);
      if (placedTop() !== 94) wrong.push(`a scroll that puts the column's top (50 px) under a top bar ${BAR} px high but its middle (72 px) below it keeps the hint, placed under the column (94 px); got ${show(placedTop())}`);
      col.top = 20;
      await fire(p, 'document', 'scroll');
      await calm(p);
      if (hintEl()) wrong.push(`a scroll that puts the column's middle (42 px) under a top bar ${BAR} px high, inside the window and the box, closes its hint`);
      SCROLL.top = 200;

      // Non-blocking 3: the box changes size with nothing scrolled (the strip CH410 coming in over it).
      if (!(await openAt(300))) wrong.push('Indoor\'s hint opens once more');
      if (!watching()) wrong.push('while the hint is open, its row\'s scroll box is watched for a change of size');
      await boxResized(p, scrollBox);
      await calm(p);
      if (!hintEl()) wrong.push('the box changing size with the row still inside it keeps the hint');
      SCROLL.bottom = 290;
      await boxResized(p, scrollBox);
      await calm(p);
      if (hintEl()) wrong.push('the outline\'s box shrinking to end at 290 px, over the row at 300 px, closes its hint, with nothing scrolled');
      SCROLL.bottom = 600;
    } finally { unsee(); }
  });
  assert(wrong.length === 0, `review round 4: ${wrong.join('; ')}`);
}));

test('WP15 (AC7; review round 5): whether the hinted set\'s column shows is asked on every render while a hint is set, once the hint is placed (WP16) and before its element is needed, with no scroll, resize or box watcher: a hint that would open on a column whose middle is hidden is closed on the render that opens it; a hint set while the counts are bars, on a column hidden by the time they come in, doesn\'t show; a render that moves the column out of the box closes its hint; a column that shows keeps its hint through all of it', caseOf('WP15', async () => {
  const k = P();
  const w = W();
  const o = oracle(petsWorld(), k.concept);
  const wrong = [];
  const px = (v) => { if (typeof v === 'number') return v; const m = /^(-?\d+(?:\.\d+)?)px$/.exec(String(v === undefined || v === null ? '' : v).trim()); return m ? Number(m[1]) : NaN; };
  const sentenceOf = (key, name) => (o.full.some((x) => x.key === key && x.hasKids)
    ? fill(w.CH405[0], { d: o.direct(key), set: name, t: o.total(key) })
    : fill(w.CH405[1], { d: o.direct(key), set: name }));
  const indoor = sentenceOf(k.Indoor, 'Indoor');
  // The same sight as WP14: Indoor's column moves; the outline's scroll box is 200 to 600 px; a top bar 64 px high.
  // The fake ResizeObserver isn't called when it starts to watch, unlike a browser's, so nothing here asks but the
  // render itself.
  const COL_H = 44;
  const HINT = { width: 320, height: 74 };
  const col = { top: 300, left: 120 };
  const SCROLL = { top: 200, bottom: 600, left: 0, right: 360 };
  const BAR = 64;
  const isCol = (el) => !!el && classesOf(el).includes('explorer-set-name-col');
  const isIndoorCol = (el) => isCol(el) && all(el, (x) => isNode(x) && classesOf(x).includes('explorer-set-row-name') && flat(vtext(x)) === 'Indoor').length > 0;
  const colBox = () => ({ top: col.top, bottom: col.top + COL_H, left: col.left, right: col.left + 200, width: 200, height: COL_H });
  const scrollBox = { getBoundingClientRect: () => ({ ...SCROLL, width: SCROLL.right - SCROLL.left, height: SCROLL.bottom - SCROLL.top, x: SCROLL.left, y: SCROLL.top }) };
  const sight = (p) => {
    p.boxFor = (el) => {
      if (!el) return null;
      if (el.props.role === 'tooltip') return { top: 0, bottom: HINT.height, left: 0, right: HINT.width, ...HINT };
      return isIndoorCol(el) ? colBox() : null;
    };
    p.closestFor = (el, sel) => (sel === '.explorer-set-scroll' && isCol(el) ? scrollBox : null);
    return sightOf(p, [{ isCol: isIndoorCol, boxOf: colBox }], BAR);
  };
  const hintIn = (p) => tooltips(p.env.tree).find((x) => flat(vtext(x)) === indoor) || null;
  const placedTop = (p) => (hintIn(p) ? px(placedAt(p, hintIn(p)).top) : null);

  // The counts come in while the pointer rests on Indoor: in between, the strip or a scroll has hidden its column.
  for (const hidden of [false, true]) {
    const held = hold();
    col.top = 300;
    await withPage({ at: SETS(k.concept), answers: { elements: held } }, async (p) => {
      const unsee = sight(p);
      try {
        const btn = rowOf(p.env.tree, 'Indoor') && rowOf(p.env.tree, 'Indoor').button;
        if (!btn) { wrong.push('while the elements read, the outline shows Indoor\'s set button'); held.release(null); return; }
        await pointerMove(p, null, btn);
        if (hidden) SCROLL.bottom = 290;
        held.release(null);
        await calm(p);
        if (hidden && hintIn(p)) wrong.push('a hint set while the counts are bars, on a column the box no longer shows (it ends at 290 px, over the column at 300 px), doesn\'t show once they come in');
        if (!hidden && placedTop(p) !== 344) wrong.push(`a hint set while the counts are bars, on a column that shows, opens under it once they come in (344 px); got ${show(placedTop(p))}`);
      } finally { unsee(); SCROLL.bottom = 600; }
    });
  }

  await withPage({ at: SETS(k.concept) }, async (p) => {
    needWorkspace(p, 'pets', 'WP15');
    const unsee = sight(p);
    try {
      const tree = () => p.env.tree;
      const away = () => visibleAll(cards(tree()).list, isHeading)[0];
      const btn = () => rowOf(tree(), 'Indoor').button;
      // The pointer leaves Indoor's button (closing any hint it has), the column moves, and the pointer comes back.
      const openAt = async (top) => { await pointerMove(p, btn(), away()); col.top = top; await pointerMove(p, away(), btn()); };
      // The pointer on the column's shown part, its middle hidden: no hint, with nothing scrolled or resized.
      SCROLL.top = 0;
      await openAt(20);
      if (hintIn(p)) wrong.push(`pointing at Indoor's set button while its column's middle (42 px) stands under a top bar ${BAR} px high opens no hint: the render that would open it closes it, before any scroll, resize or box watcher`);
      await openAt(50);
      if (placedTop(p) !== 94) wrong.push(`pointing at Indoor's set button while its column's top is under the bar and its middle (72 px) below it opens the hint, under the column (94 px); got ${show(placedTop(p))}`);
      SCROLL.top = 200;
      await openAt(560);
      if (!hintIn(p)) wrong.push('pointing at Indoor\'s set button while its column runs past the box\'s foot (to 604 px; the box ends at 600 px) but its middle (582 px) is inside opens the hint');
      await openAt(580);
      if (hintIn(p)) wrong.push('pointing at Indoor\'s set button while its column\'s middle (602 px) is past the box\'s foot (600 px) opens no hint');
      // A render that moves the column out of the box, with nothing scrolled: pressing the set selects it.
      await openAt(300);
      if (placedTop(p) !== 344) wrong.push(`Indoor's hint opens under its column (344 px); got ${show(placedTop(p))}`);
      col.top = 620;
      await press(p, btn(), 'Indoor\'s set button');
      await calm(p);
      if (hintIn(p)) wrong.push('a render that moves the column past the box\'s foot (620 px, the box ends at 600 px), with nothing scrolled, closes its hint');
      col.top = 300;
    } finally { unsee(); SCROLL.top = 200; }
  });
  assert(wrong.length === 0, `review round 5: ${wrong.join('; ')}`);
}));

test('WP16 (AC7; review round 6): the check on a render holds whatever order the browser takes between a focus event and scrolling the focused set into view: a focused set\'s hint is hidden, not closed, while its column doesn\'t show, and the next frame decides; a hint that would cover its own column before it is placed is placed first; a scroll checks only the hint it was set for; the check is made before the hint is drawn; the window\'s edge is tested at the column\'s middle', caseOf('WP16', async () => {
  const k = P();
  const w = W();
  const o = oracle(petsWorld(), k.concept);
  const wrong = [];
  const px = (v) => { if (typeof v === 'number') return v; const m = /^(-?\d+(?:\.\d+)?)px$/.exec(String(v === undefined || v === null ? '' : v).trim()); return m ? Number(m[1]) : NaN; };
  const sentenceOf = (key, name) => (o.full.some((x) => x.key === key && x.hasKids)
    ? fill(w.CH405[0], { d: o.direct(key), set: name, t: o.total(key) })
    : fill(w.CH405[1], { d: o.direct(key), set: name }));
  const indoor = sentenceOf(k.Indoor, 'Indoor');
  const wild = sentenceOf(k.Wild, 'Wild');
  // Indoor's and Wild's columns move; the outline's scroll box is 200 to 600 px; a top bar 64 px high.
  const COL_H = 44;
  const cols = { Indoor: { top: 300, left: 120 }, Wild: { top: 400, left: 140 } };
  const SCROLL = { top: 200, bottom: 600, left: 0, right: 360 };
  const BAR = 64;
  const isCol = (el) => !!el && classesOf(el).includes('explorer-set-name-col');
  const isColOf = (n) => (el) => isCol(el) && all(el, (x) => isNode(x) && classesOf(x).includes('explorer-set-row-name') && flat(vtext(x)) === n).length > 0;
  const boxOf = (n) => () => ({ top: cols[n].top, bottom: cols[n].top + COL_H, left: cols[n].left, right: cols[n].left + 200, width: 200, height: COL_H });
  const scrollBox = { getBoundingClientRect: () => ({ ...SCROLL, width: SCROLL.right - SCROLL.left, height: SCROLL.bottom - SCROLL.top, x: SCROLL.left, y: SCROLL.top }) };
  const sight = (p) => {
    p.boxFor = (el) => {
      if (!el) return null;
      if (el.props.role === 'tooltip') return { top: 0, bottom: HINT_SIZE.height, left: 0, right: HINT_SIZE.width, ...HINT_SIZE };
      for (const n of Object.keys(cols)) if (isColOf(n)(el)) return boxOf(n)();
      return null;
    };
    p.closestFor = (el, sel) => (sel === '.explorer-set-scroll' && isCol(el) ? scrollBox : null);
    return sightOf(p, Object.keys(cols).map((n) => ({ isCol: isColOf(n), boxOf: boxOf(n) })), BAR);
  };
  const hintIn = (p, sentence) => tooltips(p.env.tree).find((x) => flat(vtext(x)) === sentence) || null;
  const nodeOf = (p, el) => { for (const [id, x] of p.refElements) if (x === el && p.refLive.has(id)) return p.refNodes.get(id) || null; return null; };
  const shown = (p, sentence) => { const h = hintIn(p, sentence); if (!h) return null; const n = nodeOf(p, h); return n && n.style && n.style.visibility === 'hidden' ? 'hidden' : 'shown'; };
  const placedTop = (p, sentence) => (hintIn(p, sentence) ? px(placedAt(p, hintIn(p, sentence)).top) : null);
  const reset = () => { cols.Indoor.top = 300; cols.Wild.top = 400; Object.assign(SCROLL, { top: 200, bottom: 600 }); };

  // Blocking 1, in WebKit's order: focus moves to Indoor while its column is past the box's foot; the render's check
  // finds it hidden. Then the browser scrolls it into view (a scroll event), and the next frame runs.
  await withPage({ at: SETS(k.concept) }, async (p) => {
    needWorkspace(p, 'pets', 'WP16');
    const unsee = sight(p);
    p.holdFrames = true;
    try {
      cols.Indoor.top = 620;
      await focusOn(p, rowOf(p.env.tree, 'Indoor').button);
      if (shown(p, indoor) === 'shown') wrong.push('focus on Indoor while its column is past the box\'s foot: its hint isn\'t shown on that render (no paint over a hidden column)');
      if (!hintIn(p, indoor)) wrong.push('focus on Indoor while its column is past the box\'s foot: the render\'s check doesn\'t close a focused set\'s hint alone, since the browser may scroll it into view after the focus event (WebKit does)');
      cols.Indoor.top = 300;
      await fire(p, 'document', 'scroll');
      await calm(p);
      await nextFrame(p);
      if (shown(p, indoor) !== 'shown' || placedTop(p, indoor) !== 344) wrong.push(`once the browser has scrolled the focused Indoor into view, its hint shows, placed under its column (344 px); got ${show({ hint: shown(p, indoor), top: placedTop(p, indoor) })}`);
      // ... and in that order with no scroll event before the frame: the frame decides alone.
      await pointerMove(p, null, null);
      cols.Indoor.top = 620;
      await focusOn(p, rowOf(p.env.tree, 'Wild').button);
      await focusOn(p, rowOf(p.env.tree, 'Indoor').button);
      cols.Indoor.top = 300;
      await nextFrame(p);
      if (shown(p, indoor) !== 'shown' || placedTop(p, indoor) !== 344) wrong.push(`the frame after focus finds the focused Indoor scrolled into view: its hint shows, placed (344 px); got ${show({ hint: shown(p, indoor), top: placedTop(p, indoor) })}`);
      // The control: the column stays hidden. Never shown, and closed by the frame.
      await focusOn(p, rowOf(p.env.tree, 'Wild').button);
      cols.Indoor.top = 620;
      await focusOn(p, rowOf(p.env.tree, 'Indoor').button);
      if (shown(p, indoor) === 'shown') wrong.push('focus on Indoor, its column staying past the box\'s foot: its hint isn\'t shown');
      await nextFrame(p);
      if (hintIn(p, indoor)) wrong.push('focus on Indoor, its column staying past the box\'s foot: the next frame closes its hint');
    } finally { unsee(); p.holdFrames = false; reset(); }
  });

  // Blocking 1's control from round 5, with focus: the strip comes in before the counts, hiding the focused set.
  {
    const held = hold();
    await withPage({ at: SETS(k.concept), answers: { elements: held } }, async (p) => {
      const unsee = sight(p);
      p.holdFrames = true;
      try {
        const btn = rowOf(p.env.tree, 'Indoor') && rowOf(p.env.tree, 'Indoor').button;
        if (!btn) { wrong.push('while the elements read, the outline shows Indoor\'s set button'); held.release(null); return; }
        await focusOn(p, btn);
        SCROLL.bottom = 290;
        held.release(null);
        await calm(p);
        if (shown(p, indoor) === 'shown') wrong.push('focus on Indoor while the counts are bars, then the box ends over its column: once the counts come in, its hint isn\'t shown');
        await nextFrame(p);
        if (hintIn(p, indoor)) wrong.push('focus on Indoor while the counts are bars, then the box ends over its column: the next frame closes its hint');
      } finally { unsee(); p.holdFrames = false; reset(); }
    });
  }

  await withPage({ at: SETS(k.concept) }, async (p) => {
    const unsee = sight(p);
    try {
      const tree = () => p.env.tree;
      const away = () => visibleAll(cards(tree()).list, isHeading)[0];
      const btn = (n) => rowOf(tree(), n).button;
      const colEl = (n) => all(tree(), (x) => isNode(x) && isColOf(n)(x))[0];
      // Non-blocking 1: a hint not yet placed stands over its column and over the bar; placed first, it stands clear of
      // its column, so the check sees the bar over the column's middle.
      SCROLL.top = 0;
      cols.Indoor.top = 20;
      await pointerMove(p, null, btn('Indoor'));
      if (hintIn(p, indoor)) wrong.push(`pointing at Indoor while its column's middle (42 px) is under the top bar opens no hint, even where the hint, not yet placed, would stand over its own column: it is placed before the check`);
      await pointerMove(p, btn('Indoor'), away());
      reset();
      // Non-blocking 2: the pointer leaves Indoor for Wild, and before React commits Wild's hint a scroll checks Indoor's
      // column, which is now past the box's foot. Only Indoor's hint is closed by it.
      await pointerMove(p, away(), btn('Indoor'));
      if (!hintIn(p, indoor)) wrong.push('pointing at Indoor opens its hint');
      cols.Indoor.top = 620;
      const leave = colEl('Indoor');
      const enter = btn('Wild');
      const e = (t) => ({ target: t, currentTarget: t, relatedTarget: null, preventDefault() {}, stopPropagation() {} });
      try { leave.props.onMouseLeave(e(leave)); } catch (err) { p.handlerErrors.push(err); }
      try { enter.props.onMouseEnter(e(enter)); } catch (err) { p.handlerErrors.push(err); }
      await fire(p, 'document', 'scroll');
      await calm(p);
      if (!hintIn(p, wild)) wrong.push('the pointer moves from Indoor to Wild and a scroll checks Indoor\'s column, past the box\'s foot, before Wild\'s hint is drawn: Wild\'s hint opens all the same (only the hint a check was made for is closed by it)');
      await pointerMove(p, btn('Wild'), away());
      reset();
      // Non-blocking 4: the window's foot at the column's middle. The box reaches 2,000 px, so only the window decides.
      SCROLL.bottom = 2000;
      cols.Indoor.top = 860;
      await pointerMove(p, away(), btn('Indoor'));
      if (!hintIn(p, indoor)) wrong.push('pointing at Indoor while its column\'s middle (882 px) is inside the window (900 px) opens its hint');
      cols.Indoor.top = 880;
      await fire(p, 'document', 'scroll');
      await calm(p);
      if (hintIn(p, indoor)) wrong.push('a scroll that puts the column\'s middle (902 px) past the window\'s foot (900 px), its top still inside, closes its hint');
      await pointerMove(p, btn('Indoor'), away());
      reset();
    } finally { unsee(); reset(); }
  });

  // Non-blocking 3: the check comes before the hint is drawn. While the counts are bars, a scroll finds the column past
  // the box's foot and closes the hint; the column comes back before the counts do, and no hint shows.
  {
    const held = hold();
    await withPage({ at: SETS(k.concept), answers: { elements: held } }, async (p) => {
      const unsee = sight(p);
      try {
        const btn = rowOf(p.env.tree, 'Indoor') && rowOf(p.env.tree, 'Indoor').button;
        if (!btn) { wrong.push('while the elements read, the outline shows Indoor\'s set button'); held.release(null); return; }
        await pointerMove(p, null, btn);
        cols.Indoor.top = 620;
        await fire(p, 'document', 'scroll');
        await calm(p);
        cols.Indoor.top = 300;
        held.release(null);
        await calm(p);
        if (hintIn(p, indoor)) wrong.push('while the counts are bars, a scroll that finds Indoor\'s column past the box\'s foot closes its hint before it is drawn; the column coming back before the counts doesn\'t bring it back');
      } finally { unsee(); reset(); }
    });
  }
  assert(wrong.length === 0, `review round 6: ${wrong.join('; ')}`);
}));

test('WP17 (AC7; review round 7): the focus rule\'s edges: only a set that holds focus has its hint wait for the next frame, and only on a render\'s check; a scroll, a resize or the box\'s watcher closes a focused set\'s hint at once; a set that has lost focus no longer counts as focused', caseOf('WP17', async () => {
  const k = P();
  const w = W();
  const o = oracle(petsWorld(), k.concept);
  const wrong = [];
  const indoor = o.full.some((x) => x.key === k.Indoor && x.hasKids)
    ? fill(w.CH405[0], { d: o.direct(k.Indoor), set: 'Indoor', t: o.total(k.Indoor) })
    : fill(w.CH405[1], { d: o.direct(k.Indoor), set: 'Indoor' });
  // As WP16: Indoor's and Wild's columns move; the outline's scroll box is 200 to 600 px; a top bar 64 px high. Every
  // frame is held, so whatever the code leaves for the next frame is still there when each check reads the page.
  const COL_H = 44;
  const cols = { Indoor: { top: 300, left: 120 }, Wild: { top: 400, left: 140 } };
  const SCROLL = { top: 200, bottom: 600, left: 0, right: 360 };
  const isCol = (el) => !!el && classesOf(el).includes('explorer-set-name-col');
  const isColOf = (n) => (el) => isCol(el) && all(el, (x) => isNode(x) && classesOf(x).includes('explorer-set-row-name') && flat(vtext(x)) === n).length > 0;
  const boxOf = (n) => () => ({ top: cols[n].top, bottom: cols[n].top + COL_H, left: cols[n].left, right: cols[n].left + 200, width: 200, height: COL_H });
  const scrollBox = { getBoundingClientRect: () => ({ ...SCROLL, width: SCROLL.right - SCROLL.left, height: SCROLL.bottom - SCROLL.top, x: SCROLL.left, y: SCROLL.top }) };
  const hintIn = (p) => tooltips(p.env.tree).find((x) => flat(vtext(x)) === indoor) || null;
  const reset = () => { cols.Indoor.top = 300; cols.Wild.top = 400; };

  await withPage({ at: SETS(k.concept) }, async (p) => {
    needWorkspace(p, 'pets', 'WP17');
    p.boxFor = (el) => {
      if (!el) return null;
      if (el.props.role === 'tooltip') return { top: 0, bottom: HINT_SIZE.height, left: 0, right: HINT_SIZE.width, ...HINT_SIZE };
      for (const n of Object.keys(cols)) if (isColOf(n)(el)) return boxOf(n)();
      return null;
    };
    p.closestFor = (el, sel) => (sel === '.explorer-set-scroll' && isCol(el) ? scrollBox : null);
    const unsee = sightOf(p, Object.keys(cols).map((n) => ({ isCol: isColOf(n), boxOf: boxOf(n) })), 64);
    p.holdFrames = true;
    try {
      const tree = () => p.env.tree;
      const away = () => visibleAll(cards(tree()).list, isHeading)[0];
      const btn = (n) => rowOf(tree(), n).button;
      const filterBox = () => boxLabelled(tree(), cards(tree()).tree, w.X79[3]);
      // 1. The pointer, with focus nowhere, on Indoor while its column is past the box's foot: the render's check closes
      //    the hint, with no frame to wait for.
      cols.Indoor.top = 620;
      await pointerMove(p, null, btn('Indoor'));
      if (hintIn(p)) wrong.push('the pointer on Indoor, focus on no set, its column past the box\'s foot: the render\'s check closes the hint at once, before any frame (only a set that holds focus waits for the frame)');
      await nextFrame(p);
      await pointerMove(p, btn('Indoor'), away());
      reset();
      // 2. Focus on Indoor while it shows; then its column goes past the box's foot, by a scroll, a resize, or the box's
      //    watcher. Each closes the hint at once, with no frame to wait for.
      for (const [how, move] of [
        ['a scroll', () => fire(p, 'document', 'scroll')],
        ['a resize', () => fire(p, 'window', 'resize')],
        ['the box\'s watcher', () => boxResized(p, scrollBox)],
      ]) {
        await focusOn(p, btn('Wild'));
        await focusOn(p, btn('Indoor'));
        await nextFrame(p);
        if (!hintIn(p)) { wrong.push(`focus on Indoor while its column shows opens its hint (before ${how})`); continue; }
        cols.Indoor.top = 620;
        await move();
        await calm(p);
        if (hintIn(p)) wrong.push(`focus on Indoor, then ${how} puts its column past the box's foot: the hint closes at once, before any frame (a focused set waits for the frame only on a render's check)`);
        await nextFrame(p);
        reset();
      }
      // 3. Focus on Indoor, then on the filter box: Indoor's hint closes with the blur, and Indoor no longer counts as
      //    focused. The pointer then on Indoor while its column is past the box's foot: the render's check closes the
      //    hint at once.
      const box = filterBox();
      if (!box) wrong.push(`the tree card has its filter box, labelled "${w.X79[3]}"`);
      else {
        await focusOn(p, btn('Indoor'));
        await nextFrame(p);
        await focusOn(p, box);
        if (hintIn(p)) wrong.push('focus moves from Indoor to the filter box: Indoor\'s hint closes');
        cols.Indoor.top = 620;
        await pointerMove(p, null, btn('Indoor'));
        if (hintIn(p)) wrong.push('focus moved from Indoor to the filter box, then the pointer on Indoor while its column is past the box\'s foot: the render\'s check closes the hint at once (a set that has lost focus doesn\'t wait for the frame)');
        await nextFrame(p);
        await pointerMove(p, btn('Indoor'), away());
        reset();
      }
    } finally { unsee(); p.holdFrames = false; reset(); }
  });
  assert(wrong.length === 0, `review round 7: ${wrong.join('; ')}`);
}));

test('WP19 [node-reduction-verdict #2, AC10]: the list sorts a value by its value among the names, and "Filter by name" finds it by part of its value, without case', async () => {
  const w = W();
  const world = makeWorld();
  const superset = addSet(world, 'value:sup', 'superset for the concept of tapestry values');
  const concept = addConcept(world, 'tapestry value', 'tapestry value', superset);
  for (const n of ['apple', 'pear']) addElement(world, n, n, [superset]);
  const values = ['Bacon', 'Holland Lop', 'date', 'egg', 'fig', 'grape', 'leek', 'mint', 'nut', 'zest'];
  for (const v of values) world.elements.set(v, { key: v, name: null, sets: [superset] });
  await withPage({ at: setsHref(concept, { select: [superset] }), world }, async (p) => {
    sane(p, 'tapestry value');
    const inList = () => {
      const words = flat(vtext(needWorkspace(p, 'tapestry value', 'WP19').list));
      const names = ['apple', 'pear', ...values].filter((n) => words.includes(n));
      return names.sort((a, b) => words.indexOf(a) - words.indexOf(b));
    };
    const want = ['apple', 'Bacon', 'date', 'egg', 'fig', 'grape', 'Holland Lop', 'leek', 'mint', 'nut', 'pear', 'zest'];
    assert(show(inList()) === show(want), `WP19: A to Z by what each shows, ${show(want)} (ADR node-reduction-verdict/0002 Amendment 1, point 7); got ${show(inList())}`);
    const box = boxLabelled(p.env.tree, needWorkspace(p, 'tapestry value', 'WP19').list, w.X79[2]);
    assert(box, `WP19: twelve elements, so "${w.X79[2]}" shows`);
    await type(p, box, 'land l', 'WP19');
    assert(show(inList()) === show(['Holland Lop']), `WP19: "land l" keeps Holland Lop alone; got ${show(inList())}`);
  });
});
test('WP18 [node-reduction-verdict #2, AC10]: in the sets workspace\'s list a value node shows its value as its name, in plain text that opens nothing: no link and no "Preview"; the other rows keep both', async () => {
  const w = W();
  const world = makeWorld();
  const superset = addSet(world, 'value:sup', 'superset for the concept of tapestry values');
  const concept = addConcept(world, 'tapestry value', 'tapestry value', superset);
  addElement(world, 'burrow', 'burrow', [superset]);
  world.elements.set('Holland Lop', { key: 'Holland Lop', name: null, sets: [superset] });
  await withPage({ at: setsHref(concept, { select: [superset] }), world }, async (p) => {
    sane(p, 'tapestry value');
    const c = needWorkspace(p, 'tapestry value', 'WP18');
    const rows = listRows(p.env.tree);
    assert(show(rows.map((r) => r.name)) === show(['burrow']) && rows[0].preview, `WP18: burrow is a link with "Preview", and the only one (ADR node-reduction-verdict/0002 Decision 8); got ${show(rows.map((r) => r.name))}`);
    assert(flat(vtext(c.list)).includes('Holland Lop'), `WP18: "Holland Lop" stands in the list as its own name; the list reads ${show(flat(vtext(c.list)).slice(0, 300))}`);
    const previews = visibleAll(c.list, (x) => isButton(x) && flat(vtext(x)) === w.X69[0]);
    assert(previews.length === 1, `WP18: one "Preview", burrow's; got ${previews.length}`);
  });
});


async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}concept-sets-workspace #3: the sets workspace, the page in Node${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
