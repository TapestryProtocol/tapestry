'use strict';
/**
 * concept-sets-workspace #4: changes by chooser and menu in the sets workspace, rendered in Node from the outside. The
 * controls and where they stand (AC1); "Add to a set…" (AC2); "Move out of {set}…" (AC3); the × and its confirm card
 * (AC4); "New set" (AC5); the refusal panels (AC6); locks, hints and the lock line (AC7); the keyboard, the widths and
 * the words (AC8).
 *
 * Story: engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.md
 * ADR:   engineering-team/decisions/concept-sets-workspace/0004-sets-workspace-changes.md (with Amendment 1)
 * Plan:  engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.test-plan.md
 *        (section "test/tapestry-explorer-sets-workspace-changes.test.js (the page in Node)")
 *
 * Stack-free. The harness is story 3's (test/tapestry-explorer-sets-workspace.test.js: the stand-in router, the
 * design system's Button and Card, the window, react-virtuoso, the tree readers, pressing, typing, focus and the
 * pointer), copied whole and changed in five places:
 *   - fetch serves the four changes as POSTs, each body read as JSON, and list-element-moves:
 *       'add'       POST add-to-concept        'move'   POST move-element      'take-out'  POST remove-from-concept
 *       'create'    POST create-set            'moves'  GET list-element-moves
 *     beside story 3's 'page', 'sets', 'elements', 'links' and 'resolve'. Every other address still fails the case;
 *   - the fake graph changes: an add, a move, a take-out (dryRun or not) and a new set apply to it, the reads after
 *     them read the changed graph, and list-element-moves answers from it (the superset, then the concept's own sets
 *     A to Z, less the set it leaves). The elements read gives each membership its removeRefused and moveRefused from
 *     the world's locks, and the concept its addRefused;
 *   - the Explorer's stand-in wraps the outlet in FirmwareSafetyContext's provider, its value DEFAULT_SAFETY with the
 *     case's role and safety, and p.setSafety(fields) changes it (its version rising is the switch moving);
 *   - the outlet's role is the case's (the owner unless it says admin);
 *   - withPage also fails a case where any change sends `tolerate` or `ruling`.
 *
 * The fake graph is story 3's pets (petsWorld(true), fresh for each case), less its one loop (Kittens holds Indoor),
 * with four more elements: Rex (Indoor, Dogs and Shared: a take-out of Indoor takes Dogs too), Bo (Cats, and the
 * superset of lonely: a take-out of Cats leaves pets, with a value for breed), Nearly (every own set but Kittens) and
 * Every (every own set). pets' own sets are Birds, Cats, Dogs, Indoor, Kittens, Outdoor and Shared; Wild and Foxes are
 * wildlife's.
 *
 * Every expected string is read at run time from product-team/guides/tapestry-explorer-design-words.md.
 *
 *   WC1 (AC1, AC3, AC4)  the × on the own sets' tags only; "Add to a set…" while an own set doesn't hold it directly;
 *              the moves by selection (one set, the superset's row, the no-set row, two sets, a move lock); "New set"
 *              ending the tree card
 *   WC2 (AC1)  CH452 by addRefused, once, under the view switch across both cards; no add; reserved-key: no ×, move or
 *              New set
 *   WC3 (AC2)  the add's chooser (rows, CH423, CH425, the filter, Esc and focus), the add's call, CH422 in a polite
 *              region, every change control aria-disabled, the rows kept while the read-back is out, the new tag and
 *              count, CH431 with "See the change", focus back on the control
 *   WC4 (AC2, AC3) CH433 with "Close" named CH240; focus to the row's name, then to the list's title (tabIndex -1)
 *   WC5 (AC3)  the move's chooser: CH424's three forms, the superset first with X183, less from; the call; CH422;
 *              CH132; "Try again"; CH133; a move lock
 *   WC6 (AC4)  the dry run, CH422, at once with no card, CH434, the other sets kept
 *   WC7 (AC4)  the card: CH426 focused, CH427 and its list, CH428 with the field in mono, CH429, CH430's three forms;
 *              Keep and Esc; Take; CH434's second form; CH434's third with CH238; CH435
 *   WC8 (AC5)  "New set": CH103, "Put it directly in" by the selection, create-set, three reads, one push selecting
 *              the new set, CH106
 *   WC9 (AC6, AC7) the guide's table "Refused", row by row through the page, with Amendment 1's {other}: the panel's
 *              role, title, focus, place, sentence, way on, CH330, CH331 and CH340, the hidden control, the read again,
 *              "Try again", and never the operation's words
 *   WC10 (AC6) CH446 sends the add; the panel goes when the next change starts and when its element leaves the result
 *   WC11 (AC7) no × on a lock; CH450 on pointing and on focus, and as the description; another concept's tag; the lock
 *              line CH451 with CH330, and its absence
 *   WC12 (AC7) safety off: the read decides; CH340; the switch moving reads again and brings a hidden control back
 *   WC13 (AC8) a row's tab order, and each new control a button
 *   WC14 (AC8) 44 px; a rule under 1024 px; 480 px for the chooser, the card and the panel; every string a word or data
 *   WC15       the fixture and the words this suite reads
 *
 * Review round 1's asks (2026-12-21; the harness now sets an object ref as React does, on mount or when the ref given
 * changes, and empties it as its element leaves; p.commitWatchers hear every commit's tree; a form's title titles no
 * card; WC9's move author-claim answers as move-element does, with no author):
 *   WC16       "Make the set" held while another change reads back; focus on "New set" once made; a form folded away
 *              while its call goes holds nothing
 *   WC17       focus on the list's title when a panel goes with its element; a second panel on a row takes focus
 *   WC18       the tree card grows to hold the form (a class, height auto, overflow visible, a scroll box with a
 *              max-height); a row's choosers keep their width under 1024 px
 *   WC19       the lock line after the bar of selected sets
 *   WC20       CH422's region a render before its words; CH422 and aria-disabled through the read-back; an open
 *              chooser closes when a change starts; a waiting card goes when another change starts
 *   WC21       a control a refusal hid stays hidden until the reads after the switch are in
 *   WC22       a name with "**" or a backtick as written in the add's caption, the panel, the card and the toast
 *
 * Review round 2's asks (2026-12-21; the harness now keeps document.activeElement as a browser does: the node focus()
 * was last called on, and the page's body once that node's element leaves the tree):
 *   WC16       also: the form folded away while its call goes, an add starting before the set is made, then the set
 *              made: the sets, elements and links are read again, and the new set is selected
 *   WC17       also: focus on the page's body (a click that takes no focus, as Safari's) when a selection drops the
 *              panel's row: focus is not moved to the list's title
 *   WC22       also: the panel's title, the name as written
 *
 * Review round 3's asks (2026-12-21):
 *   WC16       also: the add keeps its own change, its toast included, when the set is made; a take-out's card waiting
 *              for "Take" when the set is made stays while the sets are read again, then goes with its row, and focus
 *              with it to the list's title
 *   WC17       its first page holds the refusal's read, so the panel's title holds focus before its row goes
 *
 * EXPECTED at Test Design: WC15 passes (it checks the test itself). Every other case fails at its first look for a
 * control of this story: no × on any tag, no "Add to a set…", no move, no "New set" in the tree card, no CH452 line.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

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
const ADR = 'ADR concept-sets-workspace/0004';
const SAFETY = path.join(EXPLORER, 'FirmwareSafetyContext.jsx');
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
  for (let n = 400; n <= 453; n++) w[`CH${n}`] = words(`CH${n}`);
  for (const id of ['CH10', 'CH16', 'CH30', 'CH34', 'CH36', 'CH47', 'CH52', 'CH53', 'CH54', 'CH57', 'CH64', 'CH103', 'CH104', 'CH105', 'CH106', 'CH107', 'CH108', 'CH109', 'CH127', 'CH132', 'CH133', 'CH134', 'CH238', 'CH240', 'CH330', 'CH331', 'CH340', 'CH506', 'CH507', 'X127', 'X33', 'X40', 'X43', 'X69', 'X79', 'X80', 'X84', 'X85', 'X107', 'X108', 'X121', 'X177', 'X183']) w[id] = words(id);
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

function makeWorld() { return { concepts: new Map(), sets: new Map(), elements: new Map(), outside: new Map(), views: new Map(), locks: new Map(), addRefused: new Map(), sections: new Map() }; }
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
        tapestryKey: e.key, name: e.name, address: `39999:${AUTHOR}:${e.key}`, author: AUTHOR, own: true,
        sets: ordered.map((s) => ({ tapestryKey: s, name: nameIn(w, s), removeRefused: lockOf(w, e.key, s)[0], moveRefused: lockOf(w, e.key, s)[1] })),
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
      linkRefused: w.linkRefused || null,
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
function petsWorld(fresh = false) {
  if (petsCache && !fresh) return petsCache;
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
  if (!fresh) petsCache = w;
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
  if (call.method === 'POST') return changeAnswer(w, call);
  if (call.kind === 'moves') return movesAnswer(w, call);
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
  if (call.kind === 'elements') { const pg = pageOfRows(v.elementRows, q, caps.elements); return ok({ concept: c.key, set: null, direct: false, pov: POV, kept: v.elementRows.length, leftOut: 0, elements: pg.slice, cursor: pg.cursor, addRefused: w.addRefused.get(c.key) || null }); }
  return R500;
}
function kindOf(op, q, method) {
  if (method === 'POST') return { 'add-to-concept': 'add', 'move-element': 'move', 'remove-from-concept': 'take-out', 'create-set': 'create' }[op] || null;
  if (method !== 'GET') return null;
  if (op === 'list-concepts' && q.get('concept')) return 'page';
  return { 'list-sets': 'sets', 'list-elements': 'elements', 'list-set-links': 'links', 'list-element-moves': 'moves', resolve: 'resolve' }[op] || null;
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
    let body = null;
    try { body = init && typeof init.body === 'string' ? JSON.parse(init.body) : null; } catch { body = null; }
    const call = { url: raw, op, kind, query: u.searchParams, method, body, index: calls.length, answer: null };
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
function fakeWindow(p, { narrow, platform, vendor }) {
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
    platform: mac ? 'MacIntel' : 'Win32', vendor: vendor || 'Google Inc.',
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

/** The headings a reader can reach, none inside an alert, a status region or a form (the form of a new set has a title
 *  of its own, which titles no card: review round 1 of story 4). */
function headingsIn(tree) {
  const out = [];
  (function go(x, inRegion) {
    if (!isNode(x) || isHidden(x)) return;
    const r = inRegion || x.props.role === 'alert' || x.props.role === 'status' || x.type === 'form';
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
  const th = heads.find((x) => flat(vtext(x)) === W().CH401[0]) || null;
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
  const links = visibleAll(lc, (x) => isLink(x) && typeof x.props.href === 'string' && urlOf(x.props.href).pathname.startsWith('/explorer/node/')
    && !(pathTo(lc, x) || []).some((y) => y.props && y.props.role === 'alert'));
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
      const fresh = !node;
      if (!node) {
        const boxOf = () => (p.boxFor && p.boxFor(p.refElements.get(id))) || null;
        node = {
          scrollHeight: 20, clientHeight: 20, offsetTop: 0, scrollWidth: 300, clientWidth: 300, scrollTop: 0, scrollLeft: 0,
          get offsetHeight() { const b = boxOf(); return b ? b.height : 20; },
          get offsetWidth() { const b = boxOf(); return b ? b.width : undefined; },
          value: '', style: recordingStyle(p, id), dataset: {}, tagName: String(x.type).toUpperCase(),
          classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
          focus() { p.focused.push(p.refElements.get(id)); if (p.doc) p.doc.activeElement = node; }, blur() {}, select() {}, scrollIntoView() {}, scrollTo() {}, addEventListener() {}, removeEventListener() {},
          closest: (sel) => (p.closestFor && p.closestFor(p.refElements.get(id), sel)) || null, querySelector: () => null, querySelectorAll: () => [], getAttribute: () => null, setAttribute() {}, removeAttribute() {},
          getBoundingClientRect: () => { const b = boxOf() || BOX; return { ...b, x: b.left, y: b.top }; },
        };
        node.contains = (n) => n === node || (!!n && typeof n.within === 'function' && n.within(p.refElements.get(id)));
        p.refNodes.set(id, node);
      }
      node.value = x.props.value === undefined ? '' : String(x.props.value);
      if (typeof x.props.ref === 'function') x.props.ref(node);
      else if (typeof x.props.ref === 'object') {
        // As React: an object ref is set as its element mounts, or when the element is given another ref object, and
        // is left alone between (review round 1 of story 4, non-blocking 4: code that empties it keeps it empty).
        const was = p.refObjects.get(id);
        if (was && was !== x.props.ref && was.current === node) was.current = null;
        if (fresh || was !== x.props.ref) x.props.ref.current = node;
        p.refObjects.set(id, x.props.ref);
      }
    }
    (x.children || []).forEach((c, i) => go(c, `${at}/${i}`));
  })(tree, 'r');
  // As React: an element that left the tree empties its object ref, while the ref still holds its node. As a browser:
  // focus on a node whose element left falls to the page's body.
  for (const id of p.refLive) {
    if (live.has(id)) continue;
    if (p.doc && p.doc.activeElement && p.doc.activeElement === p.refNodes.get(id)) p.doc.activeElement = p.doc.body;
    const r = p.refObjects.get(id);
    if (r && r.current === p.refNodes.get(id)) r.current = null;
    p.refObjects.delete(id);
  }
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
 * o.virtuosoWindow is how many items the Virtuoso stub draws; o.vendor is navigator.vendor, Google's unless given.
 */
async function open(o = {}) {
  const p = { status: [], router: makeRouter(o.at), handlerErrors: [], focused: [], keyListeners: [], domListeners: [], resizeObservers: [], holdFrames: false, frameQueue: [], preview: null, refNodes: new Map(), refElements: new Map(), refLive: new Set(), setProps: new Map(), boxFor: null };
  p.refObjects = new Map();
  p.commitWatchers = [];
  p.world = o.world || petsWorld();
  p.f = makeFetch(p.world, o.answers || {}, o.caps || {});
  const { win, doc } = fakeWindow(p, { narrow: !!o.narrow, platform: o.platform || 'mac', vendor: o.vendor });
  p.doc = doc;
  p.restore = install({
    window: win, document: doc, fetch: p.f.fetch, navigator: win.navigator, matchMedia: win.matchMedia,
    ResizeObserver: win.ResizeObserver, IntersectionObserver: win.IntersectionObserver, requestAnimationFrame: win.requestAnimationFrame, cancelAnimationFrame: win.cancelAnimationFrame,
  });
  try {
    const ref = { router: p.router, unmatched: [], virt: { last: null, renders: 0, window: o.virtuosoWindow === undefined ? Infinity : o.virtuosoWindow } };
    p.ref = ref;
    p.virt = ref.virt;
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => { attachRefs(p, tree); for (const fn of p.commitWatchers) fn(tree); } });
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
    const context = { onReadStatus: (s) => { p.status.push(s); }, role: o.role || 'owner' };
    const safetyMod = p.env.load(SAFETY);
    function Probe() { p.preview = panels.usePanels().preview; return null; }
    // The stand-in for ExplorerPage: the trail's links, the panels and the toast, around the outlet.
    function ExplorerShell() {
      const t = trail.useTrail({ active: true, onReadStatus: context.onReadStatus });
      const [safety, setSafety] = ref.React.useState(() => ({ ...safetyMod.DEFAULT_SAFETY, role: context.role, ...(o.safety || {}) }));
      p.setSafetyState = setSafety;
      return h('div', { className: 'explorer' },
        h(safetyMod.FirmwareSafetyContext.Provider, { value: safety },
          h(panels.PanelsProvider, null,
            h(Probe),
            h(trail.TrailContext.Provider, { value: t.links }, h(ToastProvider, null, h(Outlet, { context }))))));
    }
    ref.tree = [{ path: '/explorer', element: h(ExplorerShell), children: routes }];
    await p.env.mount(h(ref.RouterRoot));
    await calm(p);
    p.setSafety = async (over) => { p.setSafetyState((s) => ({ ...s, ...over })); await calm(p); };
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
    const loose = p.f.calls.filter((c) => c.body && typeof c.body === 'object' && ('tolerate' in c.body || 'ruling' in c.body));
    assert(!loose.length, `no change sends tolerate or a ruling; got ${show(loose.map((c) => c.body))}`);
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

// ── story 3's helpers: differences, words and styles ──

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
  for (let n = 400; n <= 419; n++) w[`CH${n}`].forEach(add);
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
const LITERAL_COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(\s*[\d.]|\b(?:white|black|red|green|blue|gray|grey|silver|navy|purple|orange|yellow|pink|teal|maroon|olive|lime|aqua|fuchsia)\b/i;

// ── story 4's fake graph: changes that apply ─────────────────────────────────────────────────────────────────────

const PETS = () => K('concept:pets');
const S = (n) => K(`pets:${n}`);
const E = (n) => K(`element:pets:${n}`);
const OWN = ['Birds', 'Cats', 'Dogs', 'Indoor', 'Kittens', 'Outdoor', 'Shared'];
const lockOf = (w, ek, sk) => (w.locks.get(`${ek}:${sk}`) || [null, null]);
/** A fresh pets world for a case that changes it: story 3's pets, with Rex, Bo, Nearly and Every beside its twelve. */
function changeWorld(setup) {
  const w = petsWorld(true);
  // Story 3's loop (Kittens holds Indoor) would put every set of Indoor's below Cats; a take-out's sets need none.
  w.sets.get(S('Indoor')).parents = [S('Pets')];
  const add = (name, sets) => addElement(w, `pets:${name}`, name, sets);
  add('Rex', ['Indoor', 'Dogs', 'Shared'].map(S));
  add('Bo', [S('Cats'), K('lonely:sup')]);
  add('Nearly', ['Birds', 'Indoor', 'Outdoor', 'Shared', 'Cats', 'Dogs'].map(S));
  add('Every', OWN.map(S));
  w.sections.set(E('Bo'), [{ concept: PETS(), key: 'pets', fields: ['name', 'slug', 'breed'] }]);
  if (setup) setup(w);
  return w;
}
/** The sets below a set in a concept's walk, the set included. */
function belowIn(v, key) {
  const out = new Set([key]);
  const todo = [key];
  while (todo.length) { const x = todo.pop(); for (const ch of v.kids.get(x) || []) if (v.walk.has(ch) && !out.has(ch)) { out.add(ch); todo.push(ch); } }
  return out;
}
/** A concept's own sets: its walk less its superset and every set at or below another concept's superset. */
function ownOf(w, ck) {
  const v = viewOf(w, ck);
  const theirs = new Set();
  for (const c of w.concepts.values()) if (c.key !== ck && v.walk.has(c.superset)) for (const x of belowIn(v, c.superset)) theirs.add(x);
  return [...v.walk].filter((s) => s !== v.concept.superset && !theirs.has(s));
}
const reaches = (w, ck, sets, ek) => sets.some((s) => viewOf(w, ck).walk.has(s)) || w.concepts.get(ck).extras.includes(ek);
const conceptsOf = (w, ek, sets) => [...w.concepts.keys()].filter((ck) => reaches(w, ck, sets, ek));
let changeSeq = 0;
const changeOf = () => { changeSeq += 1; return { id: K(`change:${changeSeq}`) }; };
const refusedWith = (status, code, extra = {}) => ({ __status: status, body: { success: false, error: 'The operation\'s own words about this refusal', code, ...extra } });
/** What the four changes answer, applied to the world (ADR Decisions 2 and 5): the views are read again after each. */
function changeAnswer(w, call) {
  const b = call.body || {};
  const e = w.elements.get(b.node);
  if (call.kind === 'create') {
    const key = K(`made:${b.name}:${changeSeq}`);
    w.sets.set(key, { key, name: b.name, parents: [b.parent], supersetOf: [] });
    w.views.clear();
    return ok({ outcome: 'created', set: { tapestryKey: key, name: b.name }, concepts: [], copies: [], change: changeOf() });
  }
  if (!e) return refusedWith(404, 'unknown-node', { input: 'node' });
  if (call.kind === 'add') {
    if (e.sets.includes(b.set)) return ok({ outcome: 'already-element', node: b.node, concept: b.concept, set: b.set, concepts: [], change: null });
    e.sets.push(b.set);
    w.views.clear();
    return ok({ outcome: 'added', node: b.node, concept: b.concept, set: b.set, concepts: [], change: changeOf() });
  }
  if (call.kind === 'move') {
    if (!e.sets.includes(b.from)) return e.sets.includes(b.to) ? ok({ outcome: 'already-moved', node: b.node, from: b.from, to: b.to, concepts: [], change: null }) : refusedWith(422, 'not-in-from', { input: 'from' });
    e.sets = e.sets.filter((s) => s !== b.from);
    if (!e.sets.includes(b.to)) e.sets.push(b.to);
    w.views.clear();
    return ok({ outcome: 'moved', node: b.node, from: b.from, to: b.to, concepts: [], change: changeOf() });
  }
  // The take-out: the set and every set below it in the concept's walk let the element go.
  const v = viewOf(w, b.concept);
  const below = belowIn(v, b.set);
  const links = e.sets.filter((s) => below.has(s));
  const answer = { node: b.node, concept: b.concept, set: b.set, concepts: [], letters: [], copies: [] };
  if (!links.length) return ok({ outcome: 'already-removed', ...answer, links: [], left: [], sections: [] });
  const after = e.sets.filter((s) => !below.has(s));
  const before = conceptsOf(w, e.key, e.sets);
  const left = before.filter((ck) => !reaches(w, ck, after, e.key));
  if (left.length && left.length === before.length) return refusedWith(422, 'last-concept', { input: 'node' });
  const sections = (w.sections.get(e.key) || []).filter((s) => left.includes(s.concept)).map((s) => ({ concept: s.concept, key: s.key, fields: s.fields.slice() }));
  const data = { ...answer, links: links.map((s) => ({ type: 'HAS_ELEMENT', from: s, to: e.key })), left: left.map((ck) => ({ concept: ck, key: w.concepts.get(ck).name })), sections };
  if (b.dryRun) return ok({ outcome: 'would-remove', ...data });
  e.sets = after;
  w.views.clear();
  return ok({ outcome: 'removed', ...data, change: changeOf() });
}
/** list-element-moves: for each concept that reaches the node, a row for each set of it that holds the node directly. */
function movesAnswer(w, call) {
  const ek = call.query.get('node');
  const e = w.elements.get(ek);
  if (!e) return refusedWith(404, 'unknown-node', { input: 'node' });
  const concepts = conceptsOf(w, ek, e.sets).map((ck) => {
    const v = viewOf(w, ck);
    const sup = v.concept.superset;
    const own = byName(ownOf(w, ck).map((s) => refOf(w, s)));
    return {
      concept: ck,
      superset: sup,
      moves: e.sets.filter((s) => s === sup || own.some((r) => r.tapestryKey === s)).map((from) => {
        const refused = lockOf(w, ek, from)[1];
        const to = refused ? [] : [{ tapestryKey: sup, name: nameIn(w, sup), superset: true }, ...own.map((r) => ({ ...r, superset: false }))].filter((r) => r.tapestryKey !== from);
        return { from, refused: refused || null, author: refused === 'author-claim' ? AUTHOR : null, to };
      }),
    };
  });
  return ok({ node: ek, refused: null, concepts });
}

// ── reading story 4's controls ───────────────────────────────────────────────────────────────────────────────────

const ADD = (name) => fill(W().CH420[1], { name });
const XN = (name, set) => fill(W().CH418[1], { name, set });
const MOVE = (name, set) => fill(W().CH127[0], { name, set });
const TAG = (set) => fill(W().CH419[0], { set });
const listCard = (p) => cards(p.env.tree).list;
const treeCard = (p) => cards(p.env.tree).tree;
const named = (p, name, scope) => visibleAll(scope || p.env.tree, (x) => (isButton(x) || isLink(x)) && accName(p.env.tree, x) === name)[0] || null;
const worded = (p, words, scope) => visibleAll(scope || p.env.tree, (x) => (isButton(x) || isLink(x)) && flat(vtext(x)) === words)[0] || null;
const elRow = (p, name) => listRows(p.env.tree).find((r) => r.name === name) || null;
/** The node of a list row's own: its li, else the highest ancestor of the name link that holds no other row's link. */
function rowBox(p, name) {
  const r = elRow(p, name);
  if (!r) return null;
  const up = pathTo(p.env.tree, r.link) || [];
  const li = up.slice().reverse().find((x) => x.type === 'li');
  if (li) return li;
  const others = listRows(p.env.tree).filter((x) => x !== r).map((x) => x.link);
  let box = r.row;
  for (let i = up.length - 2; i >= 0; i--) { if (others.some((o) => contains(up[i], o)) || holdsHeadingOrField(up[i]) && !contains(up[i], r.link)) break; box = up[i]; }
  return box;
}
const posts = (p, kind) => p.f.calls.filter((c) => c.method === 'POST' && (!kind || c.kind === kind));
const ariaOff = (x) => !!x && (x.props['aria-disabled'] === true || x.props['aria-disabled'] === 'true');
/** The name of what holds focus now: the last element focus() was called on, by its accessible name or words. */
function focusName(p) {
  const f = p.focused[p.focused.length - 1];
  if (!f) return null;
  return accName(p.env.tree, f) || flat(vtext(f));
}
/** An open chooser in a scope: its box (the nearest ancestor of the label CH30 that holds the filter box), its rows'
 *  names and notes, and its words. */
function chooserIn(p, scope) {
  const at = scope || p.env.tree;
  const label = visibleAll(at, (x) => x.type === 'label' && flat(vtext(x)) === W().CH30[0])[0];
  if (!label) return null;
  const up = pathTo(p.env.tree, label) || [];
  const box = up.slice().reverse().find((x) => x !== label && all(x, (y) => isNode(y) && isField(y)).length > 0) || label;
  const rows = visibleAll(box, isButton).filter((b) => flat(vtext(b)) !== W().X33[0]).map((b) => ({ button: b, name: strings(b)[0] || '', words: strings(b) }));
  return { box, filter: visibleAll(box, isField)[0] || null, rows, names: rows.map((r) => r.name), text: flat(vtext(box)), retry: worded(p, W().X33[0], box) };
}
/** A toast by its words: the paragraph, and its "See the change" and "Close". */
function toastWith(p, sentence) {
  const para = visibleAll(p.env.tree, (x) => x.type === 'p' && flat(vtext(x)) === sentence)[0];
  if (!para) return null;
  const up = pathTo(p.env.tree, para) || [];
  const box = up.slice().reverse().find((x) => visibleAll(x, (y) => isButton(y) && flat(vtext(y)) === W().CH64[0]).length) || para;
  return { box, see: worded(p, W().CH34[0], box), close: worded(p, W().CH64[0], box) };
}
const toastTexts = (p) => visibleAll(p.env.tree, (x) => x.type === 'p' && /explorer-toast-text/.test(String(x.props.className || ''))).map((x) => flat(vtext(x)));
/** The alert that holds a sentence, its title, its controls and its words. */
function panelWith(p, sentence) {
  const a = alertWith(p.env.tree, sentence).alert;
  if (!a) return null;
  return { box: a, text: flat(vtext(a)), controls: visibleAll(a, (x) => isButton(x) || isLink(x)).map((x) => flat(vtext(x))) };
}
const reads4 = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
/** A node stands under a row: after the row's name link, and before the next row's. */
function underRow(p, node, name) {
  const rows = listRows(p.env.tree);
  const i = rows.findIndex((r) => r.name === name);
  if (i < 0) return false;
  const at = order(p.env.tree, node);
  return at > order(p.env.tree, rows[i].link) && (i + 1 >= rows.length || at < order(p.env.tree, rows[i + 1].link));
}
const anyAlert = (p) => visibleAll(p.env.tree, (x) => x.props.role === 'alert').map((x) => flat(vtext(x)));
async function chooseRow(p, ch, name, what) {
  const r = ch && ch.rows.find((x) => x.name === name);
  assert(r, `${what}: the chooser lists ${name}; it lists ${show(ch ? ch.names : null)}`);
  return press(p, r.button, `${what}: the chooser's row ${name}`);
}
const OWN_WORDS = (name) => plain(fill(W().CH423[0], { concept: 'pets', name }));
const opWords = 'The operation\'s own words about this refusal';

// ── WC1 (AC1, AC3, AC4) ──────────────────────────────────────────────────────────────────────────────────────────

test('WC1 (AC1, AC3, AC4): for the owner, a tag of the concept\'s own set has its × (CH418), another concept\'s has none; "Add to a set…" (CH420) while an own set doesn\'t hold the element directly; "Move out of {set}…" (CH421, named CH127) with one set selected that holds it directly, "Move into a set…" from the superset\'s and the no-set rows; "New set" (CH10) at the tree\'s foot', caseOf('WC1', async () => {
  const w = W();
  const wrong = [];
  const world = changeWorld();
  const own = new Set(OWN);
  await withPage({ world, at: SETS(PETS()) }, async (p) => {
    sane(p, 'pets');
    const c = needWorkspace(p, 'pets', 'WC1');
    for (const r of listRows(p.env.tree)) {
      const e = world.elements.get(r.key);
      for (const set of r.tagNames) {
        const x = named(p, XN(r.name, set), rowBox(p, r.name));
        if (own.has(set) && !x) wrong.push(`${r.name}'s tag ${set} has its × named "${XN(r.name, set)}"`);
        if (!own.has(set) && x) wrong.push(`${r.name}'s tag ${set}, a set of wildlife, has no ×`);
        if (x && flat(vtext(x)) !== w.CH418[0]) wrong.push(`the × reads "${w.CH418[0]}"; got "${flat(vtext(x))}"`);
      }
      const lacks = OWN.some((n) => !e.sets.includes(S(n)));
      const add = named(p, ADD(r.name), rowBox(p, r.name));
      if (lacks !== !!add) wrong.push(`${r.name}: "${ADD(r.name)}" ${lacks ? 'shows' : 'is absent, every own set holding it'}`);
      if (add && flat(vtext(add)) !== w.CH420[0]) wrong.push(`"Add to a set…" reads "${w.CH420[0]}"; got "${flat(vtext(add))}"`);
      const direct = e.sets.includes(S('Pets'));
      const mv = named(p, MOVE(r.name, 'Pets'), rowBox(p, r.name));
      if (direct !== !!mv) wrong.push(`the superset selected, ${r.name} ${direct ? 'shows' : 'shows no'} "${w.CH421[1]}" named "${MOVE(r.name, 'Pets')}"`);
      if (mv && flat(vtext(mv)) !== w.CH421[1]) wrong.push(`the superset's move reads "${w.CH421[1]}"; got "${flat(vtext(mv))}"`);
    }
    const ns = c.tree && worded(p, w.CH10[0], c.tree);
    if (!ns) wrong.push(`the tree card shows "${w.CH10[0]}" (CH10)`);
    else {
      const last = visibleAll(c.tree, isFocusable).pop();
      if (last !== ns) wrong.push(`"${w.CH10[0]}" stands at the tree card's foot, its last control; the last is "${last ? accName(p.env.tree, last) : null}"`);
    }
  });
  await withPage({ world: changeWorld(), at: setsHref(PETS(), { select: ['none'] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC1 (the no-set row)');
    for (const name of ['Goldie', 'Nemo']) {
      const mv = named(p, MOVE(name, 'Pets'), rowBox(p, name));
      if ((name === 'Goldie') !== !!mv) wrong.push(`the no-set row selected, ${name} ${name === 'Goldie' ? 'shows' : 'shows no'} "${w.CH421[1]}" (${name === 'Nemo' ? 'Nemo is in no set, not even the superset' : 'Goldie is directly in Pets'})`);
    }
  });
  await withPage({ world: changeWorld((x) => x.locks.set(`${E('Rex')}:${S('Indoor')}`, [null, 'author-claim'])), at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC1 (Indoor selected)');
    const outOf = fill(w.CH421[0], { set: 'Indoor' });
    for (const r of listRows(p.env.tree)) {
      const e = p.world.elements.get(r.key);
      const want = e.sets.includes(S('Indoor')) && r.name !== 'Rex';
      const mv = named(p, MOVE(r.name, 'Indoor'), rowBox(p, r.name));
      if (want !== !!mv) wrong.push(`Indoor selected, ${r.name} ${want ? 'shows' : 'shows no'} "${outOf}" named "${MOVE(r.name, 'Indoor')}"${r.name === 'Rex' ? ' (its membership of Indoor has a move lock)' : ''}`);
      if (mv && flat(vtext(mv)) !== outOf) wrong.push(`the move reads "${outOf}"; got "${flat(vtext(mv))}"`);
    }
  });
  await withPage({ world: changeWorld(), at: setsHref(PETS(), { select: [S('Indoor'), S('Outdoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC1 (two sets)');
    const moves = listRows(p.env.tree).filter((r) => named(p, MOVE(r.name, 'Indoor'), rowBox(p, r.name)) || named(p, MOVE(r.name, 'Outdoor'), rowBox(p, r.name)));
    if (moves.length) wrong.push(`with two sets selected no row offers a move; got ${show(moves.map((r) => r.name))}`);
  });
  assert(!wrong.length, `WC1 (${ADR} Decisions 1 and 5): ${wrong.join('; ')}`);
}));

// ── WC2 (AC1) ────────────────────────────────────────────────────────────────────────────────────────────────────

test('WC2 (AC1): when every add is refused, CH452 by its reason stands once under the view switch and no row shows "Add to a set…"; under reserved-key no ×, no move and no "New set" either', caseOf('WC2', async () => {
  const w = W();
  const wrong = [];
  for (const [code, form] of [['made-elsewhere', 1], ['reserved-key', 0]]) {
    const world = changeWorld((x) => x.addRefused.set(PETS(), code));
    await withPage({ world, at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
      const c = needWorkspace(p, 'pets', `WC2 (${code})`);
      const t = p.env.tree;
      const line = plain(fill(w.CH452[form], { concept: 'pets' }));
      const hits = visibleAll(t, (x) => flat(vtext(x)) === line && !visibleAll(x, (y) => y !== x && flat(vtext(y)) === line).length);
      if (hits.length !== 1) wrong.push(`${code}: "${line}" (CH452) stands once; got ${hits.length}`);
      else {
        const sw = theSwitch(t, 'pets');
        if (!(order(t, hits[0]) > order(t, sw.table) && order(t, hits[0]) < order(t, c.treeHeading))) wrong.push(`${code}: CH452 stands under the view switch, over both cards`);
        if (contains(c.tree, hits[0]) || contains(c.list, hits[0])) wrong.push(`${code}: CH452 stands across both cards, in neither`);
      }
      const adds = listRows(t).filter((r) => named(p, ADD(r.name), rowBox(p, r.name)));
      if (adds.length) wrong.push(`${code}: no row shows "${w.CH420[0]}"; ${show(adds.map((r) => r.name))} do`);
      const xs = listRows(t).filter((r) => r.tagNames.some((s) => named(p, XN(r.name, s), rowBox(p, r.name))));
      const moves = listRows(t).filter((r) => named(p, MOVE(r.name, 'Indoor'), rowBox(p, r.name)));
      const ns = worded(p, w.CH10[0], c.tree);
      if (code === 'reserved-key') {
        if (xs.length) wrong.push(`reserved-key: no tag has its ×; ${show(xs.map((r) => r.name))} have one`);
        if (moves.length) wrong.push(`reserved-key: no row shows "${fill(w.CH421[0], { set: 'Indoor' })}"; ${show(moves.map((r) => r.name))} do`);
        if (ns) wrong.push(`reserved-key: no "${w.CH10[0]}"`);
        if (textHas(t, plain(w.CH451[1]))) wrong.push('reserved-key: no lock line (CH451): CH452 says why');
      } else {
        if (!xs.length) wrong.push(`${code}: the tags of the concept's own sets keep their ×`);
        if (!moves.length) wrong.push(`${code}: the moves stay`);
        if (!ns) wrong.push(`${code}: "${w.CH10[0]}" stays`);
      }
    });
  }
  await withPage({ world: changeWorld(), at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC2 (no refusal)');
    for (let i = 0; i < 3; i++) { const l = plain(fill(w.CH452[i], { concept: 'pets' })); if (textHas(p.env.tree, l)) wrong.push(`with addRefused null, no CH452 line; got "${l}"`); }
  });
  assert(!wrong.length, `WC2 (${ADR} Decision 1): ${wrong.join('; ')}`);
}));

// ── WC3 (AC2) ────────────────────────────────────────────────────────────────────────────────────────────────────

test('WC2b [node-reduction-verdict #2, AC3]: when no set goes under the concept (list-set-links\' linkRefused, as for atom and tapestry value), the tree card shows no "New set", and CH452 still says why no element is added', caseOf('WC2b', async () => {
  const w = W();
  for (const linkRefused of ['made-elsewhere', null]) {
    const world = changeWorld((x) => { x.addRefused.set(PETS(), 'made-elsewhere'); x.linkRefused = linkRefused; });
    await withPage({ world, at: SETS(PETS()) }, async (p) => {
      const c = needWorkspace(p, 'pets', `WC2b (${linkRefused})`);
      assert(textHas(p.env.tree, plain(fill(w.CH452[1], { concept: 'pets' }))), `WC2b (${linkRefused}): CH452's second line stands`);
      assert(!!worded(p, w.CH10[0], c.tree) === (linkRefused === null), `WC2b (${linkRefused}): "${w.CH10[0]}" ${linkRefused ? 'doesn\'t show' : 'shows'} (ADR node-reduction-verdict/0002 Amendment 1, point 4)`);
    });
  }
}));

test('WC3 (AC2; ADR Decisions 3 to 6 and 9): "Add to a set…" opens the chooser of the own sets that don\'t hold the element directly, A to Z, captioned CH423, filtered with CH425; Esc returns focus; a choice adds at once with CH422 and every change control aria-disabled, reads back keeping the rows, then toasts CH431 and returns focus', caseOf('WC3', async () => {
  const w = W();
  const wrong = [];
  const h = hold();
  const hEl = hold();
  let elementsReads = 0;
  const world = changeWorld();
  const answers = { add: h, elements: () => { elementsReads += 1; return elementsReads === 2 ? hEl : null; } };
  await withPage({ world, answers, at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC3');
    const add = named(p, ADD('Milo'), rowBox(p, 'Milo'));
    assert(add, `Milo's row shows "${w.CH420[0]}" named "${ADD('Milo')}"`);
    await press(p, add, 'Milo\'s "Add to a set…"');
    let ch = chooserIn(p, listCard(p));
    assert(ch, `pressing "${w.CH420[0]}" opens the chooser under it, with "${w.CH30[0]}" (CH30); the list reads ${show(flat(vtext(listCard(p))).slice(0, 200))}`);
    const want = OWN.filter((n) => !['Cats', 'Dogs'].includes(n));
    if (show(ch.names) !== show(want)) wrong.push(`the chooser lists the own sets that don't hold Milo directly, A to Z: ${show(want)}; got ${show(ch.names)}`);
    if (!ch.text.includes(OWN_WORDS('Milo'))) wrong.push(`its caption reads "${OWN_WORDS('Milo')}" (CH423)`);
    await type(p, ch.filter, 'zzz', 'the chooser\'s filter');
    ch = chooserIn(p, listCard(p));
    const none = fill(w.CH425[0], { words: 'zzz' });
    if (!ch || !ch.text.includes(none) || ch.rows.length) wrong.push(`a filter that keeps none reads "${none}" (CH425) and lists nothing; got ${show(ch && ch.text)}`);
    await type(p, ch.filter, 'door', 'the chooser\'s filter');
    ch = chooserIn(p, listCard(p));
    if (show(ch.names) !== show(['Indoor', 'Outdoor'])) wrong.push(`"door" keeps Indoor and Outdoor; got ${show(ch.names)}`);
    await keyDown(p, ch.filter, 'Escape');
    if (chooserIn(p, listCard(p))) wrong.push('Esc closes the chooser');
    if (focusName(p) !== ADD('Milo')) wrong.push(`Esc returns focus to "${ADD('Milo')}"; focus is on ${show(focusName(p))}`);
    if (posts(p).length) wrong.push(`opening, filtering and closing send nothing; got ${show(posts(p).map((c) => c.op))}`);

    await press(p, named(p, ADD('Milo'), rowBox(p, 'Milo')), 'Milo\'s "Add to a set…"');
    const before = workReads(p).length;
    await chooseRow(p, chooserIn(p, listCard(p)), 'Outdoor', 'WC3');
    const sent = posts(p, 'add');
    if (sent.length !== 1) wrong.push(`one POST of add-to-concept; got ${sent.length}`);
    else if (show(sent[0].body) !== show({ node: E('Milo'), concept: PETS(), set: S('Outdoor') })) wrong.push(`it sends { node, concept, set } and nothing else; got ${show(sent[0].body)}`);
    const going = fill(w.CH422[0], { name: 'Milo', set: 'Outdoor' });
    const line = visibleAll(listCard(p), (x) => flat(vtext(x)) === going && !visibleAll(x, (y) => y !== x && flat(vtext(y)) === going).length)[0];
    if (!line) wrong.push(`"${going}" (CH422) stands while the add goes`);
    else {
      if (!underRow(p, line, 'Milo')) wrong.push('CH422 stands under Milo\'s row');
      const live = (pathTo(p.env.tree, line) || []).some((x) => x.props['aria-live'] === 'polite' || x.props.role === 'status');
      if (!live) wrong.push('CH422 is in a polite live region');
    }
    const cocoX = named(p, XN('Coco', 'Indoor'), rowBox(p, 'Coco'));
    const offs = [named(p, ADD('Milo'), rowBox(p, 'Milo')), named(p, XN('Milo', 'Cats'), rowBox(p, 'Milo')), cocoX, named(p, ADD('Coco'), rowBox(p, 'Coco')), worded(p, w.CH10[0], treeCard(p))];
    if (!offs.every(ariaOff)) wrong.push(`while the add goes every change control takes aria-disabled="true" (the row's and every other row's, and "New set"); got ${show(offs.map((x) => (x ? x.props['aria-disabled'] : 'missing')))}`);
    if (cocoX && typeof cocoX.props.onClick === 'function') { await press(p, cocoX, 'Coco\'s × while the add goes'); if (posts(p).length !== 1) wrong.push(`a press on another row's × while the add goes sends nothing; got ${show(posts(p).map((c) => c.kind))}`); }
    h.release(null);
    await calm(p);
    if (workReads(p).length <= before) wrong.push('the add\'s answer starts the reads again');
    if (!elRow(p, 'Milo') || flat(vtext(listCard(p))).includes(plain(fill(w.X85[2], { concept: 'pets' })))) wrong.push('while the read-back is out, the rows stay on screen, with no reading caption (X85)');
    hEl.release(null);
    await calm(p);
    const milo = elRow(p, 'Milo');
    if (!milo || !milo.tagNames.includes('Outdoor')) wrong.push(`once read back, Milo has the tag Outdoor; got ${show(milo && milo.tagNames)}`);
    const o = oracle(p.world, PETS());
    const out = rowOf(p.env.tree, 'Outdoor');
    if (out && out.count !== String(o.total(S('Outdoor')))) wrong.push(`Outdoor's count agrees with the new read: ${o.total(S('Outdoor'))}; got ${out.count}`);
    if (textHas(p.env.tree, going)) wrong.push('CH422 goes once the read-back is in');
    const saved = plain(fill(w.CH431[0], { name: 'Milo', set: 'Outdoor' }));
    const t = toastWith(p, saved);
    if (!t) wrong.push(`the toast reads "${saved}" (CH431); the toasts read ${show(toastTexts(p))}`);
    else {
      if (!t.see) wrong.push(`the toast has "${w.CH34[0]}" (CH34)`);
      if (!t.close || accName(p.env.tree, t.close) !== fill(w.CH64[1], { name: 'Milo' })) wrong.push(`the toast's "Close" is named "${fill(w.CH64[1], { name: 'Milo' })}" (CH64)`);
    }
    if (focusName(p) !== ADD('Milo')) wrong.push(`focus returns to "${ADD('Milo')}", which still shows; focus is on ${show(focusName(p))}`);
  });
  assert(!wrong.length, `WC3 (${ADR} Decisions 3 to 6 and 9): ${wrong.join('; ')}`);
}));

// ── WC4 (AC2, AC3) ───────────────────────────────────────────────────────────────────────────────────────────────

test('WC4 (AC2, AC3; ADR Decisions 6 and 9): already-element toasts CH433 with "Close" alone, named CH240; focus goes to the row\'s name when the control has gone, to the list\'s title when the row has left the result', caseOf('WC4', async () => {
  const w = W();
  const wrong = [];
  await withPage({ world: changeWorld(), answers: { add: ok({ outcome: 'already-element', node: E('Milo'), concept: PETS(), set: S('Indoor'), concepts: [], change: null }) }, at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC4 (already-element)');
    await press(p, named(p, ADD('Milo'), rowBox(p, 'Milo')), 'Milo\'s "Add to a set…"');
    await chooseRow(p, chooserIn(p, listCard(p)), 'Indoor', 'WC4');
    const s = plain(fill(w.CH433[0], { name: 'Milo', set: 'Indoor' }));
    const t = toastWith(p, s);
    if (!t) wrong.push(`the toast reads "${s}" (CH433); the toasts read ${show(toastTexts(p))}`);
    else {
      if (t.see) wrong.push(`no "${w.CH34[0]}" when nothing changed`);
      if (!t.close || accName(p.env.tree, t.close) !== fill(w.CH240[0], { name: 'Milo' })) wrong.push(`"Close" is named "${fill(w.CH240[0], { name: 'Milo' })}" (CH240)`);
    }
  });
  await withPage({ world: changeWorld(), at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC4 (the last own set)');
    await press(p, named(p, ADD('Nearly'), rowBox(p, 'Nearly')), 'Nearly\'s "Add to a set…"');
    const ch = chooserIn(p, listCard(p));
    if (!ch || show(ch.names) !== show(['Kittens'])) wrong.push(`Nearly's chooser lists Kittens alone; got ${show(ch && ch.names)}`);
    await chooseRow(p, ch, 'Kittens', 'WC4');
    if (named(p, ADD('Nearly'), rowBox(p, 'Nearly'))) wrong.push('once every own set holds Nearly directly, its "Add to a set…" goes');
    if (focusName(p) !== 'Nearly') wrong.push(`focus moves to the row's name, Nearly; focus is on ${show(focusName(p))}`);
  });
  await withPage({ world: changeWorld(), at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC4 (the row leaves)');
    await press(p, named(p, MOVE('Coco', 'Indoor'), rowBox(p, 'Coco')), 'Coco\'s "Move out of Indoor…"');
    await chooseRow(p, chooserIn(p, listCard(p)), 'Shared', 'WC4');
    if (elRow(p, 'Coco')) wrong.push('Coco, moved from Indoor to Shared, leaves Indoor\'s list');
    const title = cards(p.env.tree).listHeading;
    if (!title || focusName(p) !== flat(vtext(title))) wrong.push(`focus moves to the list's title ${show(title && flat(vtext(title)))}; focus is on ${show(focusName(p))}`);
    if (title && !(title.props.tabIndex !== undefined && Number(title.props.tabIndex) === -1)) wrong.push('the list\'s title takes focus with tabIndex -1, not a tab stop');
  });
  assert(!wrong.length, `WC4 (${ADR} Decisions 6 and 9): ${wrong.join('; ')}`);
}));

// ── WC5 (AC3) ────────────────────────────────────────────────────────────────────────────────────────────────────

test('WC5 (AC3; ADR Decision 5): the move\'s chooser checks first (CH424), then lists the superset with X183 and the sets the graph gives, less the set it leaves, captioned CH424; a failed check reads CH424\'s third form with "Try again"; a choice moves at once with CH422, toasts CH132, and already-moved toasts CH133', caseOf('WC5', async () => {
  const w = W();
  const wrong = [];
  const hm = hold();
  const h = hold();
  let movesReads = 0;
  await withPage({ world: changeWorld(), answers: { moves: () => { movesReads += 1; return movesReads === 1 ? hm : null; }, move: h }, at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC5');
    const mv = named(p, MOVE('Coco', 'Indoor'), rowBox(p, 'Coco'));
    assert(mv, `Coco's row shows "${fill(w.CH421[0], { set: 'Indoor' })}" named "${MOVE('Coco', 'Indoor')}"`);
    await press(p, mv, 'Coco\'s move');
    const reading = fill(w.CH424[0], { name: 'Coco' });
    let ch = chooserIn(p, listCard(p));
    if (!ch || !ch.text.includes(reading)) wrong.push(`while it checks, the chooser reads "${reading}" (CH424); got ${show(ch && ch.text)}`);
    const reads = reads4(p, 'moves');
    if (reads.length !== 1 || reads[0].query.get('node') !== E('Coco')) wrong.push(`opening it reads list-element-moves { node: Coco } once; got ${show(reads.map((c) => c.url))}`);
    hm.release(null);
    await calm(p);
    ch = chooserIn(p, listCard(p));
    const want = ['Pets', ...OWN.filter((n) => n !== 'Indoor')];
    if (!ch || show(ch.names) !== show(want)) wrong.push(`the chooser lists the superset first, then the sets the graph gives, less Indoor, A to Z: ${show(want)}; got ${show(ch && ch.names)}`);
    if (ch && !(ch.rows[0] && ch.rows[0].words.includes(w.X183[1]))) wrong.push(`the superset's row carries "${w.X183[1]}" (X183)`);
    if (ch && ch.rows.slice(1).some((r) => r.words.includes(w.X183[1]))) wrong.push('only the superset\'s row carries X183');
    const cap = plain(fill(w.CH424[1], { name: 'Coco', concept: 'pets', set: 'Indoor' }));
    if (ch && !ch.text.includes(cap)) wrong.push(`its caption reads "${cap}" (CH424)`);
    await chooseRow(p, ch, 'Shared', 'WC5');
    const sent = posts(p, 'move');
    if (sent.length !== 1 || show(sent[0].body) !== show({ node: E('Coco'), from: S('Indoor'), to: S('Shared') })) wrong.push(`one POST of move-element { node, from, to }; got ${show(sent.map((c) => c.body))}`);
    // ADR Consequences, the design guard: a move is one move-element call, never a take-out and an add.
    if (posts(p).length !== 1) wrong.push(`the move is that one call, never a take-out and an add; got ${show(posts(p).map((c) => c.op))}`);
    const going = fill(w.CH422[1], { name: 'Coco', to: 'Shared' });
    if (!textHas(listCard(p), going)) wrong.push(`"${going}" (CH422) stands while the move goes`);
    h.release(null);
    await calm(p);
    const saved = plain(fill(w.CH132[0], { name: 'Coco', set: 'Indoor', to: 'Shared' }));
    const t = toastWith(p, saved);
    if (!t || !t.see) wrong.push(`the toast reads "${saved}" (CH132) with "${w.CH34[0]}"; the toasts read ${show(toastTexts(p))}`);
  });
  await withPage({ world: changeWorld(), answers: { moves: [R500, null] }, at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC5 (a failed check)');
    const mv = named(p, MOVE('Goldie', 'Pets'), rowBox(p, 'Goldie'));
    assert(mv, `the superset selected, Goldie shows "${w.CH421[1]}" named "${MOVE('Goldie', 'Pets')}"`);
    await press(p, mv, 'Goldie\'s move');
    const failed = fill(w.CH424[2], { name: 'Goldie' });
    let ch = chooserIn(p, listCard(p));
    if (!ch || !ch.text.includes(failed) || !ch.retry) wrong.push(`a failed check reads "${failed}" (CH424) with "${w.X33[0]}"; got ${show(ch && ch.text)}`);
    else {
      await press(p, ch.retry, 'Try again');
      ch = chooserIn(p, listCard(p));
      if (reads4(p, 'moves').length !== 2) wrong.push(`"${w.X33[0]}" reads it again; ${reads4(p, 'moves').length} reads`);
      const cap = plain(fill(w.CH424[1], { name: 'Goldie', concept: 'pets', set: 'Pets' }));
      if (!ch || !ch.text.includes(cap) || ch.names.includes('Pets')) wrong.push(`then the chooser lists the sets, less Pets, captioned "${cap}"; got ${show(ch && ch.names)}`);
    }
  });
  await withPage({ world: changeWorld(), answers: { move: ok({ outcome: 'already-moved', node: E('Goldie'), from: S('Pets'), to: S('Cats'), concepts: [], change: null }) }, at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC5 (already-moved)');
    await press(p, named(p, MOVE('Goldie', 'Pets'), rowBox(p, 'Goldie')), 'Goldie\'s move');
    await chooseRow(p, chooserIn(p, listCard(p)), 'Cats', 'WC5');
    const s = plain(fill(w.CH133[0], { name: 'Goldie', to: 'Cats' }));
    const t = toastWith(p, s);
    if (!t || t.see || !t.close || accName(p.env.tree, t.close) !== fill(w.CH240[0], { name: 'Goldie' })) wrong.push(`the toast reads "${s}" (CH133) with "Close" alone, named CH240; the toasts read ${show(toastTexts(p))}`);
  });
  await withPage({ world: changeWorld((x) => x.locks.set(`${E('Goldie')}:${S('Pets')}`, [null, 'firmware-membership'])), answers: { moves: ok({ node: E('Goldie'), refused: null, concepts: [{ concept: PETS(), superset: S('Pets'), moves: [{ from: S('Pets'), refused: 'properties-set', author: null, to: [] }] }] }) }, at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC5 (a move lock)');
    if (named(p, MOVE('Goldie', 'Pets'), rowBox(p, 'Goldie'))) wrong.push('a membership with a move lock in the elements read shows no move');
  });
  assert(!wrong.length, `WC5 (${ADR} Decision 5): ${wrong.join('; ')}`);
}));

// ── WC6 (AC4) ────────────────────────────────────────────────────────────────────────────────────────────────────

test('WC6 (AC4; ADR Decision 5): the × sends the dry run, CH422 standing; one link from the tag\'s set and no concept left takes it out at once, with no card; the toast CH434; the element keeps its other sets', caseOf('WC6', async () => {
  const w = W();
  const wrong = [];
  const dry = hold();
  let n = 0;
  await withPage({ world: changeWorld(), answers: { 'take-out': () => { n += 1; return n === 1 ? dry : null; } }, at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC6');
    const x = named(p, XN('Milo', 'Cats'), rowBox(p, 'Milo'));
    assert(x, `Milo's tag Cats has its × named "${XN('Milo', 'Cats')}"`);
    await press(p, x, 'Milo\'s × on Cats');
    const sent = posts(p, 'take-out');
    if (sent.length !== 1 || show(sent[0].body) !== show({ node: E('Milo'), concept: PETS(), set: S('Cats'), dryRun: true })) wrong.push(`the × sends remove-from-concept { node, concept, set, dryRun: true }; got ${show(sent.map((c) => c.body))}`);
    const going = fill(w.CH422[2], { name: 'Milo', set: 'Cats' });
    if (!textHas(listCard(p), going)) wrong.push(`"${going}" (CH422) stands while the dry run is out`);
    dry.release(null);
    await calm(p);
    const all2 = posts(p, 'take-out');
    if (all2.length !== 2 || show(all2[1].body) !== show({ node: E('Milo'), concept: PETS(), set: S('Cats') })) wrong.push(`one link and no concept left: the take-out goes at once, with the same inputs and no dryRun; got ${show(all2.map((c) => c.body))}`);
    if (textHas(p.env.tree, plain(fill(w.CH426[0], { name: 'Milo', set: 'Cats' })))) wrong.push('no card (CH426)');
    const saved = plain(fill(w.CH434[0], { name: 'Milo', set: 'Cats' }));
    if (!toastWith(p, saved)) wrong.push(`the toast reads "${saved}" (CH434); the toasts read ${show(toastTexts(p))}`);
    const milo = elRow(p, 'Milo');
    if (!milo || show(milo.tagNames) !== show(['Dogs'])) wrong.push(`Milo is out of Cats and still in Dogs; its tags ${show(milo && milo.tagNames)}`);
  });
  assert(!wrong.length, `WC6 (${ADR} Decision 5): ${wrong.join('; ')}`);
}));

// ── WC7 (AC4) ────────────────────────────────────────────────────────────────────────────────────────────────────

test('WC7 (AC4; ADR Decision 6): otherwise the card: CH426 focused, CH427 over the other sets and the concept, CH428 for values, CH429, then "Take" and "Keep" (CH430); Keep or Esc sends nothing and returns focus to the ×; Take reads its second form, toasts CH434 (with CH238), or CH435 when already removed', caseOf('WC7', async () => {
  const w = W();
  const wrong = [];
  const take = hold();
  let n = 0;
  await withPage({ world: changeWorld(), answers: { 'take-out': () => { n += 1; return n === 4 ? take : null; } }, at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC7');
    const xRex = () => named(p, XN('Rex', 'Indoor'), rowBox(p, 'Rex'));
    await press(p, xRex(), 'Rex\'s × on Indoor');
    const title = plain(fill(w.CH426[0], { name: 'Rex', set: 'Indoor' }));
    const lc = listCard(p);
    const titleNode = visibleAll(lc, (x) => flat(vtext(x)) === title && !visibleAll(x, (y) => y !== x && flat(vtext(y)) === title).length)[0];
    if (!titleNode) wrong.push(`the card opens under the row titled "${title}" (CH426); the list reads ${show(flat(vtext(lc)).slice(0, 300))}`);
    else if (focusName(p) !== title) wrong.push(`its title takes focus; focus is on ${show(focusName(p))}`);
    const words = flat(vtext(lc));
    for (const s of [plain(fill(w.CH427[0], { name: 'Rex', set: 'Indoor' })), plain(w.CH429[0]), plain(fill(w.CH430[0], { name: 'Rex', set: 'Indoor' })), plain(fill(w.CH430[2], { name: 'Rex', set: 'Indoor' }))]) if (!words.includes(s)) wrong.push(`the card reads "${s}"`);
    const items = titleNode ? cardItems(p, titleNode) : [];
    if (show(items) !== show(['Dogs'])) wrong.push(`its list holds Dogs, the other set Rex leaves; got ${show(items)}`);
    await press(p, worded(p, plain(fill(w.CH430[2], { name: 'Rex', set: 'Indoor' })), lc), '"Keep"');
    if (textHas(p.env.tree, title)) wrong.push('"Keep" closes the card');
    if (posts(p, 'take-out').length !== 1) wrong.push(`"Keep" sends nothing; ${posts(p, 'take-out').length} take-out calls`);
    if (focusName(p) !== XN('Rex', 'Indoor')) wrong.push(`"Keep" returns focus to the ×; focus is on ${show(focusName(p))}`);
    await press(p, xRex(), 'Rex\'s × on Indoor');
    const t2 = visibleAll(listCard(p), (x) => flat(vtext(x)) === title)[0];
    await keyDown(p, t2, 'Escape');
    if (textHas(p.env.tree, title) || posts(p, 'take-out').length !== 2 || focusName(p) !== XN('Rex', 'Indoor')) wrong.push('Esc closes the card, sends nothing more and returns focus to the ×');
    await press(p, xRex(), 'Rex\'s × on Indoor');
    const go = worded(p, plain(fill(w.CH430[0], { name: 'Rex', set: 'Indoor' })), listCard(p));
    await press(p, go, '"Take"');
    const last = posts(p, 'take-out').slice(-1)[0];
    if (!last || show(last.body) !== show({ node: E('Rex'), concept: PETS(), set: S('Indoor') })) wrong.push(`"Take" sends the take-out with no dryRun; got ${show(last && last.body)}`);
    if (!textHas(listCard(p), plain(fill(w.CH430[1], { name: 'Rex', set: 'Indoor' })))) wrong.push(`the button reads "${fill(w.CH430[1], { name: 'Rex', set: 'Indoor' })}" while it goes`);
    take.release(null);
    await calm(p);
    const saved = plain(fill(w.CH434[1], { name: 'Rex', set: 'Indoor', sets: 'Dogs' }));
    if (!toastWith(p, saved)) wrong.push(`the toast reads "${saved}" (CH434); the toasts read ${show(toastTexts(p))}`);
    const rex = elRow(p, 'Rex');
    if (!rex || show(rex.tagNames) !== show(['Shared'])) wrong.push(`Rex is out of Indoor and Dogs, still in Shared; its tags ${show(rex && rex.tagNames)}`);
  });
  await withPage({ world: changeWorld(), at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC7 (a concept left, with a value)');
    await press(p, named(p, XN('Bo', 'Cats'), rowBox(p, 'Bo')), 'Bo\'s × on Cats');
    const title = plain(fill(w.CH426[0], { name: 'Bo', set: 'Cats' }));
    const tn = visibleAll(listCard(p), (x) => flat(vtext(x)) === title)[0];
    const items = tn ? cardItems(p, tn) : [];
    const concept = plain(fill(w.CH427[2], { concept: 'pets' }));
    if (show(items) !== show([concept])) wrong.push(`Bo's card lists "${concept}" alone; got ${show(items)}`);
    const v = plain(fill(w.CH428[1], { name: 'Bo', concept: 'pets', field: 'breed' }));
    if (!textHas(listCard(p), v)) wrong.push(`the card reads "${v}" (CH428)`);
    const breed = visibleAll(listCard(p), (x) => flat(vtext(x)) === 'breed' && /\bmono\b/.test(String(x.props.className || '')))[0];
    if (!breed) wrong.push('the field breed stands in mono');
    await press(p, worded(p, plain(fill(w.CH430[0], { name: 'Bo', set: 'Cats' })), listCard(p)), '"Take"');
    const saved = [plain(fill(w.CH434[0], { name: 'Bo', set: 'Cats' })), plain(fill(w.CH434[2], { name: 'Bo', concept: 'pets' })), plain(fill(w.CH238[1], { name: 'Bo', concept: 'pets', field: 'breed' }))].join(' ');
    if (!toastWith(p, saved)) wrong.push(`the toast reads "${saved}" (CH434 and CH238); the toasts read ${show(toastTexts(p))}`);
  });
  await withPage({ world: changeWorld(), answers: { 'take-out': [null, ok({ outcome: 'already-removed', node: E('Rex'), concept: PETS(), set: S('Indoor'), links: [], left: [], sections: [], concepts: [] })] }, at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC7 (already removed)');
    await press(p, named(p, XN('Rex', 'Indoor'), rowBox(p, 'Rex')), 'Rex\'s × on Indoor');
    await press(p, worded(p, plain(fill(w.CH430[0], { name: 'Rex', set: 'Indoor' })), listCard(p)), '"Take"');
    const s = plain(fill(w.CH435[0], { name: 'Rex', set: 'Indoor' }));
    const t = toastWith(p, s);
    if (!t || t.see || !t.close || accName(p.env.tree, t.close) !== fill(w.CH240[0], { name: 'Rex' })) wrong.push(`the toast reads "${s}" (CH435) with "Close" alone, named CH240; the toasts read ${show(toastTexts(p))}`);
  });
  assert(!wrong.length, `WC7 (${ADR} Decision 6): ${wrong.join('; ')}`);
}));
/** The card's list: the items of the list that follows its title, by their words. */
function cardItems(p, titleNode) {
  const up = pathTo(p.env.tree, titleNode) || [];
  const card = up.slice().reverse().find((x) => visibleAll(x, (y) => y.type === 'ul' || y.type === 'ol').length) || null;
  if (!card) return [];
  const list = visibleAll(card, (y) => y.type === 'ul' || y.type === 'ol')[0];
  return visibleAll(list, (y) => y.type === 'li').map((li) => flat(vtext(li)));
}

// ── WC8 (AC5) ────────────────────────────────────────────────────────────────────────────────────────────────────

test('WC8 (AC5; ADR Decision 9): "New set" opens the form (CH103), "Put it directly in" on the selected own set alone, else the superset; once made, the tree reads again, the new set is selected alone with one push, and the toast reads CH106', caseOf('WC8', async () => {
  const w = W();
  const wrong = [];
  const cases = [[[S('Cats')], 'Cats'], [[], 'Pets'], [[S('Cats'), S('Dogs')], 'Pets'], [[S('Foxes')], 'Pets']];
  for (const [select, start] of cases) {
    await withPage({ world: changeWorld(), at: setsHref(PETS(), { select }) }, async (p) => {
      const what = `WC8 (${select.length ? select.map((k) => nameIn(p.world, k)).join(' and ') : 'the superset'} selected)`;
      needWorkspace(p, 'pets', what);
      const ns = worded(p, w.CH10[0], treeCard(p));
      assert(ns, `${what}: the tree card shows "${w.CH10[0]}"`);
      await press(p, ns, '"New set"');
      const formTitle = fill(w.CH103[0], { concept: 'pets' });
      if (!textHas(p.env.tree, formTitle)) { wrong.push(`${what}: "New set" opens the form "${formTitle}" (CH103)`); return; }
      const chooser = visibleAll(p.env.tree, (x) => isButton(x) && accName(p.env.tree, x).startsWith(w.CH104[0]))[0];
      const reads = chooser ? accName(p.env.tree, chooser).slice(w.CH104[0].length).trim() : null;
      if (reads !== start) wrong.push(`${what}: "${w.CH104[0]}" starts on ${start}; got ${show(reads)}`);
      if (start !== 'Cats') return;
      const box = visibleAll(p.env.tree, (x) => x.type === 'input' && labelOf(p.env.tree, x) && labelOf(p.env.tree, x).startsWith(w.X127[0]))[0];
      assert(box, `${what}: the form has its Name box`);
      await type(p, box, 'Tabby', 'the Name box');
      const navs = p.router.navs.length;
      const before = workReads(p).length;
      await press(p, worded(p, fill(w.CH105[0], { name: 'Tabby' })), '"Make the set Tabby"');
      const sent = posts(p, 'create');
      if (sent.length !== 1 || show(sent[0].body) !== show({ parent: S('Cats'), name: 'Tabby' })) wrong.push(`${what}: one POST of create-set { parent: Cats, name }; got ${show(sent.map((c) => c.body))}`);
      const made = [...p.world.sets.values()].find((s) => s.name === 'Tabby');
      if (workReads(p).length - before < 3) wrong.push(`${what}: once made, all three reads go again; ${workReads(p).length - before} went`);
      const n = p.router.navs.slice(navs);
      if (!made || n.length !== 1 || n[0].replace || !sameAddress(n[0].to, setsHref(PETS(), { select: [made.key] }))) wrong.push(`${what}: the new set is selected alone, with one push; got ${show(n)}`);
      if (!cards(p.env.tree).listTitle || !cards(p.env.tree).listTitle.includes('Tabby')) wrong.push(`${what}: the list shows Tabby's elements; its title reads ${show(cards(p.env.tree).listTitle)}`);
      const saved = plain(fill(w.CH106[0], { name: 'Tabby', parent: 'Cats' }));
      if (!toastWith(p, saved)) wrong.push(`${what}: the toast reads "${saved}" (CH106); the toasts read ${show(toastTexts(p))}`);
      if (textHas(p.env.tree, formTitle)) wrong.push(`${what}: the form closes`);
    });
  }
  assert(!wrong.length, `WC8 (${ADR} Decision 9): ${wrong.join('; ')}`);
}));

// ── WC9 (AC6) ────────────────────────────────────────────────────────────────────────────────────────────────────

const OTHER = { tapestryKey: K('concept:gadget'), name: 'gadget' };
const BEAGLE = { tapestryKey: K('concept:beagle'), name: 'beagle' };
const panelCases = () => {
  const w = W();
  const tx = (name, set) => ({ title: plain(fill(w.CH436[0], { name, set })) });
  const ad = (name, set) => ({ title: plain(fill(w.CH436[1], { name, set })) });
  const mv = (name, set) => ({ title: plain(fill(w.CH134[0], { name, set })) });
  const cut = (a) => `${a.slice(0, 8)}…`;
  return [
    { what: 'take-out last-concept', act: 'x', el: 'Luna', set: 'Cats', answers: {}, ...tx('Luna', 'Cats'), sentence: fill(w.CH437[0], { name: 'Luna', set: 'Cats' }), ways: [fill(w.CH36[0], { name: 'Luna' })] },
    { what: 'take-out other-concept', act: 'x', el: 'Milo', set: 'Cats', answers: { 'take-out': refusedWith(422, 'other-concept', { other: { tapestryKey: K('concept:wildlife'), name: 'wildlife' }, via: { tapestryKey: S('Foxes'), name: 'Foxes' } }) }, ...tx('Milo', 'Cats'), sentence: fill(w.CH438[0], { name: 'Milo', set: 'Cats', other: 'wildlife', start: 'Foxes' }), ways: [fill(w.CH406[1], { other: 'wildlife' })] },
    { what: 'take-out author-claim', act: 'x', el: 'Milo', set: 'Cats', answers: { 'take-out': refusedWith(422, 'author-claim', { author: 'cd'.repeat(32) }) }, ...tx('Milo', 'Cats'), sentence: fill(w.CH439[0], { name: 'Milo', set: 'Cats', author: cut('cd'.repeat(32)) }), ways: [], hides: true },
    { what: 'take-out firmware-membership, the owner', act: 'x', el: 'Milo', set: 'Cats', answers: { 'take-out': refusedWith(422, 'firmware-membership') }, ...tx('Milo', 'Cats'), sentence: fill(w.CH440[0], { name: 'Milo', set: 'Cats' }), ways: [w.CH330[0]], hides: true, absent: [w.CH340[0]] },
    { what: 'take-out firmware-membership, an admin', role: 'admin', act: 'x', el: 'Milo', set: 'Cats', answers: { 'take-out': refusedWith(422, 'firmware-membership') }, ...tx('Milo', 'Cats'), sentence: fill(w.CH440[0], { name: 'Milo', set: 'Cats' }), ways: [], also: [w.CH331[0]], hides: true },
    { what: 'take-out firmware-membership, sent with safety read off', safety: { locked: false, on: false }, act: 'x', el: 'Milo', set: 'Cats', answers: { 'take-out': refusedWith(422, 'firmware-membership') }, ...tx('Milo', 'Cats'), sentence: fill(w.CH440[0], { name: 'Milo', set: 'Cats' }), ways: [w.CH330[0]], also: [w.CH340[0]], hides: true },
    { what: 'take-out, another code', act: 'x', el: 'Milo', set: 'Cats', answers: { 'take-out': refusedWith(422, 'odd-code') }, ...tx('Milo', 'Cats'), sentence: w.CH54[0], ways: [w.CH53[0]] },
    { what: 'move author-claim (the operation\'s own shape: no author; the element\'s own author names the letter)', act: 'move', el: 'Coco', set: 'Indoor', to: 'Shared', answers: { move: refusedWith(422, 'author-claim', { input: 'node' }) }, ...mv('Coco', 'Indoor'), sentence: fill(w.CH439[0], { name: 'Coco', set: 'Indoor', author: cut(AUTHOR) }), ways: [], hides: true },
    { what: 'move firmware-membership', act: 'move', el: 'Coco', set: 'Indoor', to: 'Shared', answers: { move: refusedWith(422, 'firmware-membership') }, ...mv('Coco', 'Indoor'), sentence: fill(w.CH441[0], { name: 'Coco', set: 'Indoor' }), ways: [w.CH330[0]], hides: true },
    { what: 'move not-in-from', act: 'move', el: 'Coco', set: 'Indoor', to: 'Shared', answers: { move: refusedWith(422, 'not-in-from', { input: 'from' }) }, ...mv('Coco', 'Indoor'), sentence: fill(w.CH442[0], { name: 'Coco', set: 'Indoor' }), ways: [], rereads: true },
    { what: 'move same-set', act: 'move', el: 'Coco', set: 'Indoor', to: 'Shared', answers: { move: refusedWith(422, 'same-set') }, ...mv('Coco', 'Indoor'), sentence: fill(w.CH443[0], { name: 'Coco', set: 'Indoor' }), ways: [] },
    { what: 'move leaves-concept', act: 'move', el: 'Coco', set: 'Indoor', to: 'Shared', answers: { move: refusedWith(422, 'leaves-concept', { input: 'to', other: OTHER }) }, ...mv('Coco', 'Indoor'), sentence: fill(w.CH444[0], { name: 'Coco', set: 'Indoor', to: 'Shared', other: 'gadget' }), ways: [fill(w.CH446[0], { name: 'Coco', to: 'Shared' })] },
    { what: 'move joins-concept', act: 'move', el: 'Coco', set: 'Indoor', to: 'Shared', answers: { move: refusedWith(422, 'joins-concept', { input: 'to', other: OTHER }) }, ...mv('Coco', 'Indoor'), sentence: fill(w.CH445[0], { name: 'Coco', to: 'Shared', other: 'gadget' }), ways: [fill(w.CH446[0], { name: 'Coco', to: 'Shared' })] },
    { what: 'move properties-set', act: 'move', el: 'Coco', set: 'Indoor', to: 'Shared', answers: { move: refusedWith(422, 'properties-set', { input: 'from', other: BEAGLE }) }, ...mv('Coco', 'Indoor'), sentence: fill(w.CH447[0], { set: 'Indoor', concept: 'beagle' }), ways: [] },
    { what: 'move, a refused row from the check', act: 'move', el: 'Coco', set: 'Indoor', answers: { moves: ok({ node: E('Coco'), refused: null, concepts: [{ concept: PETS(), superset: S('Pets'), moves: [{ from: S('Indoor'), refused: 'author-claim', author: AUTHOR, to: [] }] }] }) }, ...mv('Coco', 'Indoor'), sentence: fill(w.CH439[0], { name: 'Coco', set: 'Indoor', author: cut(AUTHOR) }), ways: [], hides: true, noChoice: true },
    { what: 'add invalid-fields, two problems', act: 'add', el: 'Milo', set: 'Indoor', answers: { add: refusedWith(422, 'invalid-fields', { problems: [{ path: '/pets/breed', keyword: 'type' }, { path: '/pets/size', keyword: 'type' }] }) }, ...ad('Milo', 'Indoor'), sentence: fill(w.CH448[0], { name: 'Milo', concept: 'pets', n: 2, set: 'Indoor' }), ways: [fill(w.CH36[0], { name: 'Milo' })] },
    { what: 'add no-schema', act: 'add', el: 'Milo', set: 'Indoor', answers: { add: refusedWith(422, 'no-schema') }, ...ad('Milo', 'Indoor'), sentence: fill(w.CH449[0], { name: 'Milo', concept: 'pets' }), ways: [] },
    { what: 'add protected-concept', act: 'add', el: 'Milo', set: 'Indoor', answers: { add: refusedWith(409, 'protected-concept') }, ...ad('Milo', 'Indoor'), sentence: fill(w.CH47[0], { concept: 'pets' }), ways: [] },
    { what: 'add, the graph not reached', act: 'add', el: 'Milo', set: 'Indoor', answers: { add: [R500, null] }, ...ad('Milo', 'Indoor'), title: w.CH506[0], sentence: w.CH52[0], ways: [w.CH507[0]], reloads: true },
  ];
};
/** Start a change through the page: the × of a tag, a move to a set, or an add to a set. */
async function startChange(p, c, what) {
  const box = rowBox(p, c.el);
  if (c.act === 'x') { await press(p, named(p, XN(c.el, c.set), box), `${what}: the × of ${c.el}'s ${c.set}`); return; }
  if (c.act === 'add') {
    await press(p, named(p, ADD(c.el), box), `${what}: ${c.el}'s "Add to a set…"`);
    await chooseRow(p, chooserIn(p, listCard(p)), c.set, what);
    return;
  }
  await press(p, named(p, MOVE(c.el, c.set), box), `${what}: ${c.el}'s move`);
  if (!c.noChoice) await chooseRow(p, chooserIn(p, listCard(p)), c.to, what);
}

test('WC9 (AC6, AC7; ADR Decision 7, Amendment 1): each refusal opens the panel under the row with the role alert, its title focused (CH436, CH134), its sentence and way on by the guide\'s table, never the operation\'s words; the rest of the list stays', caseOf('WC9', async () => {
  const wrong = [];
  for (const c of panelCases()) {
    const at = c.act === 'move' ? setsHref(PETS(), { select: [S(c.set)] }) : SETS(PETS());
    await withPage({ world: changeWorld(), answers: c.answers, at, role: c.role, safety: c.safety }, async (p) => {
      needWorkspace(p, 'pets', `WC9 (${c.what})`);
      const rowsBefore = listRows(p.env.tree).map((r) => r.name);
      const readsBefore = workReads(p).length;
      await startChange(p, c, `WC9 (${c.what})`);
      const sentence = plain(c.sentence);
      const panel = panelWith(p, sentence);
      if (!panel) { wrong.push(`${c.what}: a panel with the role alert reads "${sentence}"; the alerts read ${show(anyAlert(p))}`); return; }
      if (!panel.text.includes(c.title)) wrong.push(`${c.what}: the panel's title is "${c.title}"`);
      if (focusName(p) !== c.title) wrong.push(`${c.what}: focus moves to the panel's title "${c.title}"; focus is on ${show(focusName(p))}`);
      if (!contains(listCard(p), panel.box) || !underRow(p, panel.box, c.el)) wrong.push(`${c.what}: the panel stands in the list, under ${c.el}'s row`);
      for (const wy of c.ways) if (!panel.controls.includes(plain(wy))) wrong.push(`${c.what}: its way on is "${plain(wy)}"; its controls ${show(panel.controls)}`);
      for (const s of c.also || []) if (!panel.text.includes(plain(s))) wrong.push(`${c.what}: it reads "${plain(s)}" too`);
      for (const s of c.absent || []) if (panel.text.includes(plain(s))) wrong.push(`${c.what}: it does not read "${plain(s)}"`);
      if (textHas(p.env.tree, opWords)) wrong.push(`${c.what}: no panel shows the operation's own words`);
      const rowsAfter = listRows(p.env.tree).map((r) => r.name);
      if (!c.rereads && show(rowsAfter) !== show(rowsBefore)) wrong.push(`${c.what}: the rest of the list stays; it read ${show(rowsBefore)}, now ${show(rowsAfter)}`);
      if (c.rereads && workReads(p).length <= readsBefore) wrong.push(`${c.what}: the list reads the graph again`);
      if (c.hides) {
        const gone = c.act === 'x' ? named(p, XN(c.el, c.set), rowBox(p, c.el)) : named(p, MOVE(c.el, c.set), rowBox(p, c.el));
        if (gone) wrong.push(`${c.what}: after the refusal that ${c.act === 'x' ? '×' : 'move'} no longer shows`);
      }
      if (c.reloads) {
        if (worded(p, W().X33[0], panel.box)) wrong.push(`${c.what}: no "${W().X33[0]}"`);
        const n0 = posts(p).length;
        let reloads = 0;
        const prevReload = global.window.location.reload;
        global.window.location.reload = () => { reloads += 1; };
        try {
          await press(p, worded(p, plain(c.ways[0]), panel.box), `${c.what}: "${c.ways[0]}"`);
        } finally {
          global.window.location.reload = prevReload;
        }
        if (reloads !== 1 || posts(p).length !== n0) wrong.push(`${c.what}: "${c.ways[0]}" reloads with no second request; reloads=${reloads} extra=${posts(p).length - n0}`);
      }
      if (c.retries) {
        const n0 = posts(p).length;
        await press(p, worded(p, plain(c.ways[0]), panel.box), `${c.what}: "Try again"`);
        const again = posts(p).slice(n0);
        if (again.length !== 1 || show(again[0].body) !== show(posts(p)[n0 - 1].body)) wrong.push(`${c.what}: "Try again" sends the same call again; got ${show(again.map((x) => x.body))}`);
      }
    });
  }
  assert(!wrong.length, `WC9 (${ADR} Decision 7, Amendment 1): ${wrong.join('; ')}`);
}));

// ── WC10 (AC6) ───────────────────────────────────────────────────────────────────────────────────────────────────

test('WC10 (AC6; ADR Decisions 4 and 7): "Add {name} to {to}" (CH446) sends that add and saves as an add does; the panel goes when the next change starts, and when its element leaves the result', caseOf('WC10', async () => {
  const w = W();
  const wrong = [];
  await withPage({ world: changeWorld(), answers: { move: refusedWith(422, 'leaves-concept', { input: 'to', other: OTHER }) }, at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC10');
    await startChange(p, { act: 'move', el: 'Coco', set: 'Indoor', to: 'Shared' }, 'WC10');
    const way = worded(p, fill(w.CH446[0], { name: 'Coco', to: 'Shared' }), listCard(p));
    assert(way, `the panel offers "${fill(w.CH446[0], { name: 'Coco', to: 'Shared' })}" (CH446)`);
    await press(p, way, 'CH446');
    const adds = posts(p, 'add');
    if (adds.length !== 1 || show(adds[0].body) !== show({ node: E('Coco'), concept: PETS(), set: S('Shared') })) wrong.push(`CH446 sends add-to-concept { node: Coco, concept, set: Shared }; got ${show(adds.map((c) => c.body))}`);
    const saved = plain(fill(w.CH431[0], { name: 'Coco', set: 'Shared' }));
    if (!toastWith(p, saved)) wrong.push(`it saves as an add does: the toast reads "${saved}"; the toasts read ${show(toastTexts(p))}`);
    if (anyAlert(p).length) wrong.push(`the panel goes once that add starts; the alerts read ${show(anyAlert(p))}`);
  });
  await withPage({ world: changeWorld(), answers: { 'take-out': refusedWith(422, 'odd-code') }, at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC10 (the next change)');
    await startChange(p, { act: 'x', el: 'Milo', set: 'Cats' }, 'WC10');
    if (!panelWith(p, w.CH54[0])) wrong.push('the refusal shows its panel');
    await press(p, named(p, ADD('Coco'), rowBox(p, 'Coco')), 'Coco\'s "Add to a set…"');
    await chooseRow(p, chooserIn(p, listCard(p)), 'Birds', 'WC10');
    if (panelWith(p, w.CH54[0])) wrong.push('the panel goes when the next change starts anywhere in the workspace');
  });
  await withPage({ world: changeWorld(), answers: { 'take-out': refusedWith(422, 'odd-code') }, at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC10 (the element leaves)');
    await startChange(p, { act: 'x', el: 'Coco', set: 'Indoor' }, 'WC10');
    if (!panelWith(p, w.CH54[0])) wrong.push('the refusal shows its panel');
    await pressSet(p, 'Birds', 'WC10');
    if (elRow(p, 'Coco')) wrong.push('the test\'s own fixture is wrong: Coco is not in Birds');
    if (panelWith(p, w.CH54[0])) wrong.push('the panel goes once its element leaves the result');
  });
  assert(!wrong.length, `WC10 (${ADR} Decisions 4 and 7): ${wrong.join('; ')}`);
}));

// ── WC11 (AC7) ───────────────────────────────────────────────────────────────────────────────────────────────────

test('WC11 (AC7; ADR Decision 8): a locked membership has no ×; pointing at its tag\'s name or focusing it opens CH450 by reason, which is also its accessible description; another concept\'s tag too; the lock line (CH451) counts firmware\'s tags, with "Open firmware safety", while any tag has no ×', caseOf('WC11', async () => {
  const w = W();
  const wrong = [];
  const world = changeWorld((x) => {
    x.locks.set(`${E('Milo')}:${S('Cats')}`, ['firmware-membership', 'firmware-membership']);
    x.locks.set(`${E('Luna')}:${S('Cats')}`, ['author-claim', null]);
    x.locks.set(`${E('Bella')}:${S('Dogs')}`, ['firmware-membership', null]);
  });
  await withPage({ world, at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC11');
    const t = p.env.tree;
    for (const [el, set] of [['Milo', 'Cats'], ['Luna', 'Cats'], ['Rusty', 'Foxes']]) if (named(p, XN(el, set), rowBox(p, el))) wrong.push(`${el}'s tag ${set} has no ×`);
    if (!named(p, XN('Milo', 'Dogs'), rowBox(p, 'Milo'))) wrong.push('Milo\'s tag Dogs, with no lock, keeps its ×');
    const hints = [
      ['Milo', 'Cats', fill(w.CH450[0], { name: 'Milo', set: 'Cats' })],
      ['Luna', 'Cats', fill(w.CH450[1], { name: 'Luna', set: 'Cats' })],
      ['Rusty', 'Foxes', fill(w.CH450[4], { set: 'Foxes', other: 'wildlife' })],
    ];
    for (const [el, set, sentence] of hints) {
      const tag = named(p, TAG(set), rowBox(p, el));
      if (!tag) { wrong.push(`${el}'s row has its tag ${set}`); continue; }
      const id = tag.props['aria-describedby'];
      const desc = id ? id.split(/\s+/).map((x) => { const n = byId(p.env.tree, x); return n ? text(n) : ''; }).join(' ') : '';
      if (flat(desc) !== plain(sentence)) wrong.push(`${el}'s tag ${set} is described by "${plain(sentence)}" (CH450); got ${show(flat(desc))}`);
      await pointerMove(p, null, tag);
      const tip = tooltips(p.env.tree).map((x) => flat(vtext(x)));
      if (!tip.includes(plain(sentence))) wrong.push(`pointing at ${el}'s tag ${set} opens the hint "${plain(sentence)}"; the hints read ${show(tip)}`);
      await pointerMove(p, tag, null);
      await focusOn(p, named(p, TAG(set), rowBox(p, el)));
      const tip2 = tooltips(p.env.tree).map((x) => flat(vtext(x)));
      if (!tip2.includes(plain(sentence))) wrong.push(`moving focus to ${el}'s tag ${set} opens the hint; the hints read ${show(tip2)}`);
      await focusOn(p, null);
    }
    const plainTag = named(p, TAG('Dogs'), rowBox(p, 'Milo'));
    if (plainTag && plainTag.props['aria-describedby']) wrong.push('a tag with its × has no hint and no description');
    const first = plain(fill(w.CH451[0], { n: 2 }));
    const second = plain(w.CH451[1]);
    const lc = listCard(p);
    if (!textHas(lc, first)) wrong.push(`the lock line reads "${first}" (CH451: Milo's tag Cats and Bella's tag Dogs are firmware's)`);
    if (!textHas(lc, second)) wrong.push(`the lock line reads "${second}" (CH451)`);
    if (!worded(p, w.CH330[0], lc)) wrong.push(`the owner's lock line offers "${w.CH330[0]}" (CH330)`);
    const line = visibleAll(lc, (x) => flat(vtext(x)).includes(second) && !visibleAll(x, (y) => y !== x && flat(vtext(y)).includes(second)).length)[0];
    const count = visibleAll(lc, (x) => flat(vtext(x)) === countWords(oracle(p.world, PETS()).all))[0];
    const firstRow = listRows(p.env.tree)[0];
    const t2 = p.env.tree;
    if (line && count && firstRow && !(order(t2, line) > order(t2, count) && order(t2, line) < order(t2, firstRow.link))) wrong.push('the lock line stands over the list, under CH413');
  });
  await withPage({ world: changeWorld(), at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC11 (no lock)');
    if (textHas(listCard(p), plain(w.CH451[1]))) wrong.push('with every tag of the result keeping its ×, no lock line');
  });
  await withPage({ world: changeWorld(), at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC11 (another concept\'s tags)');
    if (!textHas(listCard(p), plain(w.CH451[1]))) wrong.push('Rusty\'s and Pip\'s tags of wildlife\'s sets have no ×, so the lock line\'s second sentence stands');
    if (textHas(listCard(p), plain(fill(w.CH451[0], { n: 0 })))) wrong.push('no firmware sentence with no firmware tag');
  });
  assert(!wrong.length, `WC11 (${ADR} Decision 8): ${wrong.join('; ')}`);
}));

// ── WC12 (AC7) ───────────────────────────────────────────────────────────────────────────────────────────────────

test('WC12 (AC7; ADR Decisions 7 and 8): with safety off the read gives firmware\'s memberships no lock and they show their controls; a firmware refusal sent while the page read safety off adds CH340; when the switch moves, the workspace reads again and a control a refusal hid comes back', caseOf('WC12', async () => {
  const w = W();
  const wrong = [];
  await withPage({ world: changeWorld(), answers: { 'take-out': [refusedWith(422, 'firmware-membership'), null] }, at: SETS(PETS()), safety: { locked: false, on: false } }, async (p) => {
    needWorkspace(p, 'pets', 'WC12');
    const x = named(p, XN('Milo', 'Cats'), rowBox(p, 'Milo'));
    assert(x, 'with safety off and no lock in the read, Milo\'s tag Cats has its ×');
    await press(p, x, 'Milo\'s × on Cats');
    const panel = panelWith(p, plain(fill(w.CH440[0], { name: 'Milo', set: 'Cats' })));
    if (!panel || !panel.text.includes(w.CH340[0])) wrong.push(`the panel reads "${w.CH340[0]}" (CH340); got ${show(panel && panel.text)}`);
    if (named(p, XN('Milo', 'Cats'), rowBox(p, 'Milo'))) wrong.push('the refusal hides that ×');
    const before = workReads(p).length;
    await p.setSafety({ version: 1 });
    if (workReads(p).length - before < 3) wrong.push(`when the switch moves (version rises) the workspace reads all three again; ${workReads(p).length - before} reads`);
    if (!named(p, XN('Milo', 'Cats'), rowBox(p, 'Milo'))) wrong.push('when the switch moves, the × the refusal hid comes back (the read gives no lock)');
  });
  assert(!wrong.length, `WC12 (${ADR} Decisions 7 and 8): ${wrong.join('; ')}`);
}));

// ── WC13 (AC8) ───────────────────────────────────────────────────────────────────────────────────────────────────

test('WC13 (AC8): a row\'s tab order is its name, each tag\'s name then its ×, "Add to a set…", "Move out of {set}…", then "Preview"; "New set" ends the tree card; each new control is a button', caseOf('WC13', async () => {
  const w = W();
  const wrong = [];
  await withPage({ world: changeWorld(), at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC13');
    const t = p.env.tree;
    const box = rowBox(p, 'Rex');
    const tokens = visibleAll(box, isFocusable).map((x) => {
      const n = accName(t, x);
      if (isLink(x)) return `name:${flat(vtext(x))}`;
      let m = tplRe(w.CH419[0]).exec(n); if (m) return `tag:${m[1]}`;
      m = tplRe(w.CH418[1]).exec(n); if (m) return `x:${m[2]}`;
      if (n === ADD('Rex')) return 'add';
      if (n === MOVE('Rex', 'Indoor')) return 'move';
      if (flat(vtext(x)) === w.X69[0]) return 'preview';
      return `other:${n}`;
    });
    const want = ['name:Rex', 'tag:Dogs', 'x:Dogs', 'tag:Indoor', 'x:Indoor', 'tag:Shared', 'x:Shared', 'add', 'move', 'preview'];
    if (show(tokens) !== show(want)) wrong.push(`Rex's row, Indoor selected, tabs ${show(want)}; got ${show(tokens)}`);
    for (const x of visibleAll(box, isFocusable).filter((y) => !isLink(y))) if (x.type !== 'button' || (x.props.type && x.props.type !== 'button')) wrong.push(`"${accName(t, x)}" is a <button type="button">, so Enter and Space press it`);
  });
  assert(!wrong.length, `WC13: ${wrong.join('; ')}`);
}));

// ── WC14 (AC8) ───────────────────────────────────────────────────────────────────────────────────────────────────

test('WC14 (AC8): every new target is at least 44 px; under 1024 px a row\'s controls fall under its tags; the card, the panel and the choosers take the list\'s width up to 480 px; every string the workspace shows is a word or data', caseOf('WC14', async () => {
  const w = W();
  const wrong = [];
  const css = cssRules(fs.readFileSync(CSS, 'utf8'));
  const narrowMedia = (m) => !!m && /max-width:\s*(\d+)px/.test(m) && Number(/max-width:\s*(\d+)px/.exec(m)[1]) <= 1023;
  const ruleSays = (el, prop, ok) => css.some((r) => classesOf(el).some((cl) => styles(r, cl)) && declsOf(r.body).some(([k, v]) => k === prop && ok(v, r)));
  const upFrom = (p, el, stop) => { const up = pathTo(p.env.tree, el) || [el]; const i = up.indexOf(stop); return up.slice(i < 0 ? 0 : i).reverse(); };
  const tall = (el) => ['min-height', 'height', 'block-size', 'min-block-size'].some((prop) => ruleSays(el, prop, (v) => pxOfToken(v) >= 44));
  const upTo480 = (p, el, stop) => upFrom(p, el, stop).some((x) => ruleSays(x, 'max-width', (v) => pxOfToken(v) === 480));
  const data = new Set(['⌘', 'Ctrl', 'pets', 'wildlife', 'superset', ...[...petsWorld().sets.values()].map((s) => s.name), ...[...changeWorld().elements.values()].map((e) => e.name), 'Lonely ones']);
  await withPage({ world: changeWorld(), at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC14');
    const box = rowBox(p, 'Coco');
    for (const [label, el] of [['"Add to a set…"', named(p, ADD('Coco'), box)], ['"Move out of Indoor…"', named(p, MOVE('Coco', 'Indoor'), box)]]) {
      if (!el) { wrong.push(`${label} shows on Coco's row`); continue; }
      if (!tall(el)) wrong.push(`${label}'s classes ${show(classesOf(el))} give it a height of at least 44 px`);
      const narrowRule = upFrom(p, el, box).some((x) => css.some((r) => narrowMedia(r.media) && classesOf(x).some((cl) => styles(r, cl))));
      if (!narrowRule) wrong.push(`${label} or the controls around it in the row have a rule under 1024 px (a max-width media query of 1023 px or less) that puts them under the tags`);
    }
    const s1 = strays4(p, data);
    if (s1.length) wrong.push(`every string is a word or data; got ${show(s1.slice(0, 8))}`);
    await press(p, named(p, ADD('Coco'), box), 'Coco\'s "Add to a set…"');
    const ch = chooserIn(p, listCard(p));
    if (ch && !upTo480(p, ch.box, rowBox(p, 'Coco'))) wrong.push('the add\'s chooser takes the list\'s width up to 480 px (a max-width of 480px on it or what holds it in the row)');
    const s2 = strays4(p, data);
    if (s2.length) wrong.push(`with the chooser open, every string is a word or data; got ${show(s2.slice(0, 8))}`);
  });
  await withPage({ world: changeWorld(), answers: { 'take-out': [null, refusedWith(422, 'odd-code')] }, at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC14 (the card and the panel)');
    await press(p, named(p, XN('Rex', 'Indoor'), rowBox(p, 'Rex')), 'Rex\'s × on Indoor');
    const title = plain(fill(w.CH426[0], { name: 'Rex', set: 'Indoor' }));
    const tn = visibleAll(listCard(p), (x) => flat(vtext(x)) === title)[0];
    if (!tn || !upTo480(p, tn, rowBox(p, 'Rex'))) wrong.push('the card takes the list\'s width up to 480 px');
    const s3 = strays4(p, data);
    if (s3.length) wrong.push(`with the card open, every string is a word or data; got ${show(s3.slice(0, 8))}`);
    await press(p, worded(p, plain(fill(w.CH430[0], { name: 'Rex', set: 'Indoor' })), listCard(p)), '"Take"');
    const panel = panelWith(p, w.CH54[0]);
    if (!panel || !upTo480(p, panel.box, rowBox(p, 'Rex'))) wrong.push('the panel takes the list\'s width up to 480 px');
    const s4 = strays4(p, data);
    if (s4.length) wrong.push(`with the panel open, every string is a word or data; got ${show(s4.slice(0, 8))}`);
  });
  assert(!wrong.length, `WC14 (${ADR} Decisions 5 to 8): ${wrong.join('; ')}`);
}));
/** Every visible string of the two cards, the line over them and the toasts that is neither a filled word nor data. */
function strays4(p, data) {
  const w = W();
  const forms = [];
  const add = (f) => { if (typeof f === 'string') forms.push(f); };
  for (const id of Object.keys(w)) if (Array.isArray(w[id])) w[id].forEach(add);
  add(within(w.X43[0], 'name', w.FILLS.setsOf));
  add(within(w.X43[0], 'name', w.FILLS.elementsOf));
  add(within(w.X85[3], 'name', w.FILLS.setsOf));
  const pats = [];
  for (const f of forms) {
    if (/^\{[^{}]+\}$/.test(f.trim())) continue;
    pats.push(tplRe(f));
    for (const seg of f.split('**').map((s) => s.trim()).filter((s) => s && !/^\{[^{}]+\}$/.test(s))) pats.push(tplRe(seg));
  }
  const c = cards(p.env.tree);
  const scopes = [c.tree, c.list, ...visibleAll(p.env.tree, (x) => /explorer-toast\b/.test(String(x.props.className || '')))].filter(Boolean);
  const out = [];
  for (const s of scopes) {
    for (const str of strings(s)) {
      if (/^[\d,]+$/.test(str) || data.has(str) || /^[\s.,;:·]{1,2}$/.test(str) || /^[0-9a-f]{8}$/.test(str) || pats.some((re) => re.test(str))) continue;
      if (str.split(joiner()).length > 1 && str.split(joiner()).every((x) => data.has(x))) continue;
      out.push(str);
    }
  }
  return out;
}

// ── WC15: story 3's cases this story changes ──────────────────────────────────────────────────────────────────────

test('WC15 (ADR Decision 1): the words file holds every id this suite reads, and the harness mounts the workspace with this story\'s fake graph', caseOf('WC15', async () => {
  const k = changeWorld();
  const o = oracle(k, PETS());
  assert(o.all === 16, `the test's own fixture is wrong: the change world's pets holds 16 elements; got ${o.all}`);
  assert(show(byName(ownOf(k, PETS()).map((s) => refOf(k, s))).map((r) => r.name)) === show(OWN), `the test's own fixture is wrong: pets' own sets are ${show(OWN)}`);
  for (const id of ['CH418', 'CH420', 'CH421', 'CH422', 'CH423', 'CH424', 'CH425', 'CH426', 'CH427', 'CH428', 'CH429', 'CH430', 'CH431', 'CH433', 'CH434', 'CH435', 'CH436', 'CH450', 'CH451', 'CH452']) assert(Array.isArray(W()[id]), `the words file has ${id}`);
  await withPage({ world: changeWorld(), at: SETS(PETS()) }, async (p) => {
    sane(p, 'pets');
  });
}));

// ── Review round 1's asks (2026-12-21, David chose "Fix findings first") ───────────────────────────────────────────

/** The Name box of the form of a new set. */
const nameBoxIn = (p) => visibleAll(p.env.tree, (x) => x.type === 'input' && labelOf(p.env.tree, x) && labelOf(p.env.tree, x).startsWith(W().X127[0]))[0] || null;
/** The elements read's answers: after arm(), the next read waits on the hold arm() gives; every other answers from the fake. */
function elementsGate() {
  let next = null;
  return {
    answer: () => { if (!next) return null; const h = next; next = null; return h; },
    arm: () => { next = hold(); return next; },
  };
}
/** The design system's Card that holds the tree card's heading "Sets". */
const treeCardBox = (p) => (pathTo(p.env.tree, cards(p.env.tree).treeHeading) || []).find((x) => x.props['data-ds'] === 'Card') || null;
const narrowMedia4 = (m) => !!m && /max-width:\s*(\d+)px/.test(m) && Number(/max-width:\s*(\d+)px/.exec(m)[1]) <= 1023;

test('WC16 (review round 1: Blocking 1, non-blocking 2 and 3; review round 2: non-blocking 3; ADR Decisions 4 and 9, Departure 2): "Make the set" takes aria-disabled and sends nothing while another change reads back, and takes presses again once it is in; once made, focus is on "New set"; the form folded away while its call goes leaves no change held; a set made while another change reads back is read and selected', caseOf('WC16', async () => {
  const w = W();
  const wrong = [];
  const gate = elementsGate();
  await withPage({ world: changeWorld(), answers: { elements: gate.answer }, at: setsHref(PETS(), { select: [S('Cats')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC16');
    await press(p, worded(p, w.CH10[0], treeCard(p)), '"New set"');
    await type(p, nameBoxIn(p), 'Tabby', 'the Name box');
    const back = gate.arm();
    await press(p, named(p, ADD('Milo'), rowBox(p, 'Milo')), 'Milo\'s "Add to a set…"');
    await chooseRow(p, chooserIn(p, listCard(p)), 'Outdoor', 'WC16');
    if (posts(p, 'add').length !== 1) wrong.push(`(sanity) Milo's add goes; got ${show(posts(p).map((c) => c.kind))}`);
    const label = fill(w.CH105[0], { name: 'Tabby' });
    const make = worded(p, label);
    if (!make) wrong.push(`the form still shows "${label}" while the add reads back`);
    else {
      if (!ariaOff(make)) wrong.push(`while the add reads back, "${label}" takes aria-disabled="true", as every other change control does; got ${show(make.props['aria-disabled'])}`);
      await press(p, make, `"${label}" while the add reads back`);
      if (posts(p, 'create').length) wrong.push(`a press on "${label}" while the add reads back sends nothing; create-set went with ${show(posts(p, 'create').map((c) => c.body))}`);
    }
    back.release(null);
    await calm(p);
    const again = worded(p, label);
    if (!again || ariaOff(again)) wrong.push(`once the add is read back, "${label}" takes presses again; got ${show(again && again.props['aria-disabled'])}`);
    if (again) await press(p, again, `"${label}"`);
    if (posts(p, 'create').length !== 1) wrong.push(`then "${label}" sends create-set once; it went ${posts(p, 'create').length} times`);
    if (focusName(p) !== w.CH10[0]) wrong.push(`once the set is made and the form has closed, focus is on "${w.CH10[0]}", as the Sets table does (non-blocking 2); focus is on ${show(focusName(p))}`);
  });
  const made = hold();
  await withPage({ world: changeWorld(), answers: { create: made }, at: setsHref(PETS(), { select: [S('Cats')] }), narrow: true }, async (p) => {
    needWorkspace(p, 'pets', 'WC16 (under 1024 px)');
    await press(p, worded(p, w.CH10[0], treeCard(p)), '"New set"');
    await type(p, nameBoxIn(p), 'Tabby', 'the Name box');
    await press(p, worded(p, fill(w.CH105[0], { name: 'Tabby' })), '"Make the set Tabby"');
    if (posts(p, 'create').length !== 1) wrong.push(`(sanity) create-set goes; got ${posts(p, 'create').length}`);
    if (!ariaOff(named(p, ADD('Milo'), rowBox(p, 'Milo')))) wrong.push('(sanity) while the form\'s call goes, Milo\'s "Add to a set…" takes aria-disabled');
    await press(p, worded(p, w.CH411[0], treeCard(p)), `"${w.CH411[0]}"`);
    if (textHas(p.env.tree, fill(w.CH103[0], { concept: 'pets' }))) wrong.push('(sanity) folding the tree takes the form away');
    made.release(refusedWith(422, 'odd-code'));
    await calm(p);
    const add = named(p, ADD('Milo'), rowBox(p, 'Milo'));
    if (!add || ariaOff(add)) wrong.push(`the form folded away while its call went, then refused, leaves no change held: Milo's "${w.CH420[0]}" takes presses again (non-blocking 3); got ${show(add && add.props['aria-disabled'])}`);
  });
  // Review round 2, non-blocking 3: the form folded away while create-set goes, an add starts and its sets are read
  // before the set is made, then the set is made while the add's elements read is still out.
  const late = hold();
  const gate2 = elementsGate();
  await withPage({ world: changeWorld(), answers: { create: late, elements: gate2.answer }, at: setsHref(PETS(), { select: [S('Cats')] }), narrow: true }, async (p) => {
    needWorkspace(p, 'pets', 'WC16 (the set made while an add reads back)');
    await press(p, worded(p, w.CH10[0], treeCard(p)), '"New set"');
    await type(p, nameBoxIn(p), 'Tabby', 'the Name box');
    await press(p, worded(p, fill(w.CH105[0], { name: 'Tabby' })), '"Make the set Tabby"');
    await press(p, worded(p, w.CH411[0], treeCard(p)), `"${w.CH411[0]}"`);
    const back = gate2.arm();
    await press(p, named(p, ADD('Milo'), rowBox(p, 'Milo')), 'Milo\'s "Add to a set…"');
    await chooseRow(p, chooserIn(p, listCard(p)), 'Outdoor', 'WC16 (the set made while an add reads back)');
    if (posts(p, 'add').length !== 1) wrong.push(`(sanity) Milo's add goes after the fold; got ${show(posts(p).map((c) => c.kind))}`);
    const going = fill(w.CH422[0], { name: 'Milo', set: 'Outdoor' });
    if (!textHas(listCard(p), going)) wrong.push(`(sanity) "${going}" (CH422) stands while the add reads back`);
    const from = p.f.calls.length;
    late.release(null);
    await calm(p);
    back.release(null);
    await calm(p);
    // Review round 3, non-blocking 4: the set made does not take the add's change over; the add ends as itself.
    const saved = plain(fill(w.CH431[0], { name: 'Milo', set: 'Outdoor' }));
    if (!toastWith(p, saved)) wrong.push(`the add keeps its own change while the set is made, so its toast reads "${saved}" (CH431) once its read-back is in (review round 3, non-blocking 4); the toasts read ${show(toastTexts(p))}`);
    if (textHas(p.env.tree, going)) wrong.push(`and "${going}" (CH422) goes once the add is read back`);
    const made = posts(p, 'create')[0];
    const key = made && made.answer && made.answer.body && made.answer.body.data && made.answer.body.data.set ? made.answer.body.data.set.tapestryKey : null;
    if (!key) { wrong.push('(sanity) create-set answers with the new set'); return; }
    const after = p.f.calls.slice(from).filter((c) => c.method === 'GET').map((c) => c.kind);
    for (const k of ['sets', 'elements', 'links']) if (!after.includes(k)) wrong.push(`once the set is made while the add reads back, the workspace reads ${k} again, so the new set is in the index and in places (non-blocking 3); the reads after it were ${show(after)}`);
    const sel = new URLSearchParams(p.router.location().search).get('select');
    if (sel !== key) wrong.push(`then the new set is selected alone: the address selects ${show(key)}; it reads ${show(p.router.here())}`);
  });
  // Review round 3, non-blocking 1: the form folded away while create-set goes, then Bo's take-out card waits for
  // "Take" when the set is made. The card is a change: it stays while the sets are read again, then goes with Bo's row
  // as the new set is selected, and focus goes with it to the list's title.
  const late3 = hold();
  const gate3 = elementsGate();
  await withPage({ world: changeWorld(), answers: { create: late3, elements: gate3.answer }, at: setsHref(PETS(), { select: [S('Cats')] }), narrow: true }, async (p) => {
    needWorkspace(p, 'pets', 'WC16 (the set made while a card waits)');
    await press(p, worded(p, w.CH10[0], treeCard(p)), '"New set"');
    await type(p, nameBoxIn(p), 'Tabby', 'the Name box');
    await press(p, worded(p, fill(w.CH105[0], { name: 'Tabby' })), '"Make the set Tabby"');
    await press(p, worded(p, w.CH411[0], treeCard(p)), `"${w.CH411[0]}"`);
    await press(p, named(p, XN('Bo', 'Cats'), rowBox(p, 'Bo')), 'Bo\'s × on Cats');
    const title = plain(fill(w.CH426[0], { name: 'Bo', set: 'Cats' }));
    if (!textHas(listCard(p), title)) { wrong.push(`(sanity) after the fold, Bo's take-out out of Cats asks first: "${title}" (CH426); the list reads ${show(flat(vtext(listCard(p))).slice(0, 240))}`); return; }
    const reads = gate3.arm();
    late3.release(null);
    await calm(p);
    if (!textHas(listCard(p), title)) wrong.push(`a set made while Bo's card waits for "Take" leaves the card standing while the sets are read again: the card is a change, which the set does not take over (review round 3, non-blocking 1); the list reads ${show(flat(vtext(listCard(p))).slice(0, 240))}`);
    reads.release(null);
    await calm(p);
    const made = posts(p, 'create')[0];
    const key = made && made.answer && made.answer.body && made.answer.body.data && made.answer.body.data.set ? made.answer.body.data.set.tapestryKey : null;
    const sel = new URLSearchParams(p.router.location().search).get('select');
    if (!key || sel !== key) wrong.push(`then the new set is selected alone: the address selects ${show(key)}; it reads ${show(p.router.here())}`);
    if (textHas(listCard(p), title)) wrong.push('(sanity) the new set does not hold Bo, so the card goes with its row');
    const listTitle = cards(p.env.tree).listTitle;
    if (focusName(p) !== listTitle) wrong.push(`focus was on the card as it went with its row, so focus moves to the list's title "${listTitle}" (ADR Amendment 2); focus is on ${show(focusName(p))}, and the page's focus is on ${p.doc.activeElement === p.doc.body ? 'its body' : 'an element'}`);
  });
  assert(!wrong.length, `WC16 (${ADR} Decisions 4 and 9): ${wrong.join('; ')}`);
}));

test('WC17 (review round 1: non-blocking 1 and 4; review round 2: non-blocking 4; ADR Decision 7): a panel that goes as its element leaves the result, holding focus, leaves focus on the list\'s title, and one that did not hold focus leaves it be; a refusal on a row that already has a panel moves focus to the new panel\'s title', caseOf('WC17', async () => {
  const w = W();
  const wrong = [];
  const world = changeWorld();
  // not-in-from, and the graph no longer holds Coco in Indoor, so the read the refusal starts drops Coco's row.
  const leave = () => {
    const e = world.elements.get(E('Coco'));
    e.sets = e.sets.filter((s) => s !== S('Indoor'));
    world.views.clear();
    return refusedWith(422, 'not-in-from', { input: 'from' });
  };
  // The refusal's read is held (review round 3), so the panel's title holds focus before the read drops Coco's row.
  const reread = elementsGate();
  await withPage({ world, answers: { move: leave, elements: reread.answer }, at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC17 (not-in-from)');
    const held = reread.arm();
    await startChange(p, { act: 'move', el: 'Coco', set: 'Indoor', to: 'Shared' }, 'WC17 (not-in-from)');
    if (posts(p, 'move').length !== 1) wrong.push(`(sanity) the move goes; got ${show(posts(p).map((c) => c.kind))}`);
    const panelTitle = plain(fill(w.CH134[0], { name: 'Coco', set: 'Indoor' }));
    if (focusName(p) !== panelTitle) wrong.push(`(sanity) while the refusal's read is out, focus is on the panel's title "${panelTitle}"; focus is on ${show(focusName(p))}`);
    held.release(null);
    await calm(p);
    if (elRow(p, 'Coco')) wrong.push('(sanity) the read after not-in-from no longer holds Coco in Indoor');
    if (panelWith(p, plain(fill(w.CH442[0], { name: 'Coco', set: 'Indoor' })))) wrong.push('(sanity) the panel goes with its element (Decision 7)');
    const title = cards(p.env.tree).listTitle;
    if (focusName(p) !== title) wrong.push(`the panel held focus as it went, so focus moves to the list's title "${title}" (non-blocking 1); focus is on ${show(focusName(p))}`);
  });
  const refusedRow = ok({ node: E('Coco'), refused: null, concepts: [{ concept: PETS(), superset: S('Pets'), moves: [{ from: S('Indoor'), refused: 'author-claim', author: AUTHOR, to: [] }] }] });
  await withPage({ world: changeWorld(), answers: { add: refusedWith(422, 'no-schema'), moves: refusedRow }, at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC17 (a second panel)');
    await press(p, named(p, ADD('Coco'), rowBox(p, 'Coco')), 'Coco\'s "Add to a set…"');
    const ch = chooserIn(p, listCard(p));
    const to = ch && ch.names[0];
    await chooseRow(p, ch, to, 'WC17 (a second panel)');
    const first = plain(fill(w.CH436[1], { name: 'Coco', set: to }));
    if (focusName(p) !== first) wrong.push(`(sanity) the add's refusal puts focus on its panel's title "${first}"; focus is on ${show(focusName(p))}`);
    await press(p, named(p, MOVE('Coco', 'Indoor'), rowBox(p, 'Coco')), 'Coco\'s "Move out of Indoor…"');
    const sentence = plain(fill(w.CH439[0], { name: 'Coco', set: 'Indoor', author: `${AUTHOR.slice(0, 8)}…` }));
    if (!panelWith(p, sentence)) wrong.push(`(sanity) the check's refused row replaces the panel with "${sentence}"; the alerts read ${show(anyAlert(p))}`);
    const title = plain(fill(w.CH134[0], { name: 'Coco', set: 'Indoor' }));
    if (focusName(p) !== title) wrong.push(`with a panel already under Coco's row, the move's refusal moves focus to its own title "${title}" (non-blocking 4); focus is on ${show(focusName(p))}`);
  });
  // Review round 2, non-blocking 4: focus is on the page's body, as after a click that takes no focus (Safari's), when
  // a new selection drops the panel's row. The panel did not hold focus, so focus is not moved to the list's title.
  await withPage({ world: changeWorld(), answers: { add: refusedWith(422, 'no-schema') }, at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC17 (focus on the body)');
    await press(p, named(p, ADD('Coco'), rowBox(p, 'Coco')), 'Coco\'s "Add to a set…"');
    const ch = chooserIn(p, listCard(p));
    const to = ch && ch.names[0];
    await chooseRow(p, ch, to, 'WC17 (focus on the body)');
    const first = plain(fill(w.CH436[1], { name: 'Coco', set: to }));
    if (focusName(p) !== first) wrong.push(`(sanity) the add's refusal puts focus on its panel's title "${first}"; focus is on ${show(focusName(p))}`);
    p.doc.activeElement = p.doc.body;
    const n = p.focused.length;
    await pressSet(p, 'Birds', 'WC17 (focus on the body)');
    if (elRow(p, 'Coco')) wrong.push('(sanity) Birds does not hold Coco, so its row and panel go');
    const title = cards(p.env.tree).listTitle;
    const moved = p.focused.slice(n).map((x) => accName(p.env.tree, x) || flat(vtext(x)));
    if (moved.includes(title)) wrong.push(`focus was on the page's body, not in the panel, when the selection dropped its row, so focus is not moved to the list's title "${title}" (non-blocking 4); focus() went to ${show(moved)}`);
  });
  assert(!wrong.length, `WC17 (${ADR} Decision 7): ${wrong.join('; ')}`);
}));

test('WC18 (review round 1: Blocking 3, non-blocking 10; ADR Decision 10, AC5, AC8): while the form of a new set is open the tree card grows to hold it at every width and shows what stands past it, its outline keeping a scroll box of its own; under 1024 px a row\'s two choosers keep their own width', caseOf('WC18', async () => {
  const w = W();
  const wrong = [];
  const css = cssRules(fs.readFileSync(CSS, 'utf8'));
  const has = (sel, cls) => new RegExp(`\\.${escRe(cls)}(?![\\w-])`).test(sel);
  await withPage({ world: changeWorld(), at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC18');
    const before = classesOf(treeCardBox(p));
    await press(p, worded(p, w.CH10[0], treeCard(p)), '"New set"');
    const added = classesOf(treeCardBox(p)).filter((c) => !before.includes(c));
    if (!added.length) wrong.push(`while the form is open the tree card takes a class of its own; its classes stay ${show(before)}`);
    else {
      const own = css.filter((r) => !r.media && added.some((cl) => styles(r, cl)));
      const says = (prop, okv) => own.some((r) => declsOf(r.body).some(([k, v]) => k === prop && okv(v)));
      if (!says('height', (v) => v === 'auto')) wrong.push(`a rule at every width gives the card, by ${show(added)}, height: auto, so the form's "Make the set" is not cut off at 1440×800 (Blocking 3)`);
      if (!says('overflow', (v) => v === 'visible')) wrong.push(`a rule at every width gives the card, by ${show(added)}, overflow: visible, so "Put it directly in"'s rows show past the card at 1440×1000 (Blocking 3)`);
      const scroll = css.some((r) => !r.media && splitTop(r.sel).some((s) => /\.explorer-set-scroll(?![\w-])/.test(subjectOf(s)) && added.some((cl) => has(s, cl)))
        && declsOf(r.body).some(([k, v]) => k === 'max-height' && pxOfToken(v) >= 200));
      if (!scroll) wrong.push(`a rule gives the outline's scroll box, under ${show(added)}, a max-height of at least 200 px, so the outline keeps its rows and scrolls while the form stands under it (Blocking 3)`);
    }
    const add = named(p, ADD('Coco'), rowBox(p, 'Coco'));
    const up = add ? (pathTo(p.env.tree, add) || []) : [];
    if (!up.some((x) => classesOf(x).includes('explorer-set-list-controls')) || !up.some((x) => classesOf(x).includes('explorer-chooser-wrap'))) wrong.push('(sanity) a row\'s chooser stands in .explorer-chooser-wrap inside .explorer-set-list-controls');
  });
  const wide = css.some((r) => narrowMedia4(r.media) && styles(r, 'explorer-chooser-wrap') && declsOf(r.body).some(([k, v]) => k === 'width' && v === '100%'));
  if (!wide) wrong.push('(sanity) under 1024 px the Explorer gives .explorer-chooser-wrap width: 100% (the rule a row\'s choosers must not take)');
  const rowRule = css.some((r) => (!r.media || narrowMedia4(r.media)) && splitTop(r.sel).some((s) => /\.explorer-chooser-wrap(?![\w-])/.test(subjectOf(s)) && /\.explorer-set-list-controls(?![\w-])/.test(s))
    && declsOf(r.body).some(([k, v]) => k === 'width' && v === 'auto'));
  if (!rowRule) wrong.push('under 1024 px a rule gives a row\'s choosers (.explorer-chooser-wrap in .explorer-set-list-controls) width: auto over the Explorer\'s 100%, so the row\'s two buttons stand on one line as the drawing has them (non-blocking 10)');
  assert(!wrong.length, `WC18 (${ADR} Decision 10): ${wrong.join('; ')}`);
}));

test('WC19 (review round 1: Blocking 4; the guide\'s list card, items 2 and 3; AC8): with two sets selected the lock line stands after the bar of selected sets and over the rows, so the bar\'s tags and "Clear" come before "Open firmware safety"', caseOf('WC19', async () => {
  const w = W();
  const wrong = [];
  const world = changeWorld((x) => { x.locks.set(`${E('Milo')}:${S('Cats')}`, ['firmware-membership', 'firmware-membership']); });
  await withPage({ world, at: setsHref(PETS(), { select: [S('Cats'), S('Dogs')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC19');
    const lc = listCard(p);
    const t = p.env.tree;
    const clear = visibleAll(lc, (x) => isButton(x) && accName(t, x) === w.CH414[3])[0] || null;
    const open = worded(p, w.CH330[0], lc);
    const firstRow = listRows(t)[0];
    if (!clear) wrong.push(`(sanity) the bar of selected sets shows "${w.CH414[2]}", named "${w.CH414[3]}"`);
    if (!open) wrong.push(`(sanity) the lock line offers "${w.CH330[0]}"; the list reads ${show(flat(vtext(lc)).slice(0, 240))}`);
    if (clear && open && !(order(t, open) > order(t, clear))) wrong.push(`the lock line stands after the bar: "${w.CH414[2]}" comes before "${w.CH330[0]}" in the page and in the tab order`);
    if (open && firstRow && !(order(t, open) < order(t, firstRow.link))) wrong.push('the lock line stands over the rows');
  });
  assert(!wrong.length, `WC19 (the guide's list card): ${wrong.join('; ')}`);
}));

test('WC20 (review round 1: non-blocking 5 and 9, test gaps; ADR Decisions 4 to 6, Departure 3): CH422\'s status region stands a render before its words; CH422 and every change control\'s aria-disabled last through the read-back; a chooser open on another row closes when a change starts; a confirm card goes when another change starts', caseOf('WC20', async () => {
  const w = W();
  const wrong = [];
  const sent = hold();
  const gate = elementsGate();
  await withPage({ world: changeWorld(), answers: { add: sent, elements: gate.answer }, at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC20');
    const going = fill(w.CH422[0], { name: 'Milo', set: 'Outdoor' });
    const trees = [];
    p.commitWatchers.push((tree) => trees.push(tree));
    await press(p, named(p, ADD('Milo'), rowBox(p, 'Milo')), 'Milo\'s "Add to a set…"');
    await chooseRow(p, chooserIn(p, listCard(p)), 'Outdoor', 'WC20');
    p.commitWatchers.length = 0;
    const regionWith = (tree) => visibleAll(tree, (x) => x.props.role === 'status' && flat(vtext(x)) === going)[0] || null;
    const i = trees.findIndex((tr) => regionWith(tr));
    if (i < 0) wrong.push(`"${going}" (CH422) stands in a status region while the add goes`);
    else {
      const prev = i > 0 ? atPlace(trees[i - 1], placeOf(trees[i], regionWith(trees[i]))) : null;
      const was = prev ? { type: prev.type, role: prev.props.role, text: flat(vtext(prev)) } : null;
      if (!prev || prev.props.role !== 'status' || flat(vtext(prev)) !== '') wrong.push(`CH422's status region stands empty a render before its words, so a screen reader hears them, as story 3's status lines (non-blocking 5); a render before, its place held ${show(was)}`);
    }
    const back = gate.arm();
    sent.release(null);
    await calm(p);
    if (posts(p, 'add').length !== 1) wrong.push(`(sanity) the add goes once; got ${posts(p, 'add').length}`);
    if (!textHas(listCard(p), going)) wrong.push(`"${going}" (CH422) stands while the add's read-back is out (Departure 3)`);
    const offs = [named(p, ADD('Coco'), rowBox(p, 'Coco')), named(p, XN('Coco', 'Indoor'), rowBox(p, 'Coco')), worded(p, w.CH10[0], treeCard(p))];
    if (!offs.every(ariaOff)) wrong.push(`while the read-back is out every change control keeps aria-disabled="true" (Departure 3); got ${show(offs.map((x) => (x ? x.props['aria-disabled'] : 'missing')))}`);
    back.release(null);
    await calm(p);
    if (textHas(listCard(p), going)) wrong.push('(sanity) CH422 goes once the read-back is in');
  });
  await withPage({ world: changeWorld(), answers: { 'take-out': hold() }, at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC20 (an open chooser)');
    await press(p, named(p, ADD('Coco'), rowBox(p, 'Coco')), 'Coco\'s "Add to a set…"');
    if (!chooserIn(p, listCard(p))) wrong.push('(sanity) Coco\'s add chooser opens');
    await press(p, named(p, XN('Rex', 'Indoor'), rowBox(p, 'Rex')), 'Rex\'s × on Indoor');
    if (posts(p, 'take-out').length !== 1) wrong.push(`(sanity) Rex's dry run goes; got ${posts(p, 'take-out').length}`);
    if (chooserIn(p, listCard(p))) wrong.push('a chooser open on another row closes when a change starts: one floating thing at a time, and its rows would take presses that do nothing (non-blocking 9)');
  });
  await withPage({ world: changeWorld(), at: SETS(PETS()) }, async (p) => {
    needWorkspace(p, 'pets', 'WC20 (a waiting card)');
    await press(p, named(p, XN('Rex', 'Indoor'), rowBox(p, 'Rex')), 'Rex\'s × on Indoor');
    const cardTitle = plain(fill(w.CH426[0], { name: 'Rex', set: 'Indoor' }));
    if (!textHas(listCard(p), cardTitle)) wrong.push(`(sanity) Rex's take-out asks first: "${cardTitle}"`);
    await press(p, named(p, ADD('Milo'), rowBox(p, 'Milo')), 'Milo\'s "Add to a set…"');
    await chooseRow(p, chooserIn(p, listCard(p)), 'Outdoor', 'WC20 (a waiting card)');
    if (posts(p, 'add').length !== 1) wrong.push('with the card waiting, another row\'s add goes: a card waiting for its reader is no change in flight (Decision 4)');
    if (textHas(listCard(p), cardTitle)) wrong.push('the card goes when another change starts: one change at a time (pinned as it stands)');
    if (posts(p, 'take-out').some((c) => c.body && !c.body.dryRun)) wrong.push('the card sends nothing as it goes');
  });
  assert(!wrong.length, `WC20 (${ADR} Decisions 4 to 6): ${wrong.join('; ')}`);
}));

test('WC21 (review round 1: non-blocking 6; ADR Decisions 7 and 8): when the safety switch moves, a control a refusal hid stays hidden until the workspace\'s reads come back', caseOf('WC21', async () => {
  const w = W();
  const wrong = [];
  const gate = elementsGate();
  await withPage({ world: changeWorld(), answers: { 'take-out': [refusedWith(422, 'firmware-membership'), null], elements: gate.answer }, at: SETS(PETS()), safety: { locked: false, on: false } }, async (p) => {
    needWorkspace(p, 'pets', 'WC21');
    await press(p, named(p, XN('Milo', 'Cats'), rowBox(p, 'Milo')), 'Milo\'s × on Cats');
    if (!panelWith(p, plain(fill(w.CH440[0], { name: 'Milo', set: 'Cats' })))) wrong.push('(sanity) the dry run is refused firmware-membership');
    if (named(p, XN('Milo', 'Cats'), rowBox(p, 'Milo'))) wrong.push('(sanity) the refusal hides that ×');
    const back = gate.arm();
    await p.setSafety({ version: 1 });
    if (named(p, XN('Milo', 'Cats'), rowBox(p, 'Milo'))) wrong.push('while the reads the switch started are out, the × the refusal hid stays hidden: the page does not yet know whether firmware still holds that membership (non-blocking 6)');
    back.release(null);
    await calm(p);
    if (!named(p, XN('Milo', 'Cats'), rowBox(p, 'Milo'))) wrong.push('once the reads are back with no lock, the × comes back');
  });
  assert(!wrong.length, `WC21 (${ADR} Decisions 7 and 8): ${wrong.join('; ')}`);
}));

test('WC22 (review round 1: non-blocking 7; review round 2: non-blocking 1; story 3\'s WP9): a name that holds "**" or a backtick stands as written in the add chooser\'s caption, a refusal\'s panel and its title, the card\'s list and the toast', caseOf('WC22', async () => {
  const w = W();
  const wrong = [];
  const ODD = 'Ti**ny `cat`';
  const KIT = 'Kit**ten';
  const world = changeWorld((x) => {
    const kit = addSet(x, 'pets:Kit**ten', KIT, [S('Cats')]);
    addElement(x, 'pets:Ti**ny', ODD, [S('Cats'), kit, S('Outdoor')]);
  });
  // A template's own marks go; the value goes in as written.
  const as = (template, values) => Object.entries(values).reduce((t, [k, v]) => t.split(`{${k}}`).join(v), plain(template));
  await withPage({ world, answers: { add: refusedWith(422, 'no-schema') }, at: setsHref(PETS(), { select: [S('Cats')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WC22');
    if (!rowBox(p, ODD)) { wrong.push(`(sanity) the list has a row named ${ODD}; it lists ${show(listRows(p.env.tree).map((r) => r.name))}`); return; }
    await press(p, named(p, ADD(ODD), rowBox(p, ODD)), `${ODD}'s "Add to a set…"`);
    const ch = chooserIn(p, listCard(p));
    const cap = as(w.CH423[0], { concept: 'pets', name: ODD });
    if (!ch || !ch.text.includes(cap)) wrong.push(`the add chooser's caption reads "${cap}" (CH423), the name as written; it reads ${show(ch && ch.text)}`);
    if (ch) await chooseRow(p, ch, ch.names[0], 'WC22');
    const sentence = as(w.CH449[0], { name: ODD, concept: 'pets' });
    const al = alertWith(p.env.tree, sentence).alert;
    if (!al) wrong.push(`the panel reads "${sentence}" (CH449), the name as written; the alerts read ${show(anyAlert(p))}`);
    else {
      const head = visibleAll(al, (x) => classesOf(x).includes('explorer-failure-title'))[0];
      const want = as(w.CH436[1], { name: ODD, set: ch.names[0] });
      if (!head || flat(vtext(head)) !== want) wrong.push(`the panel's title reads "${want}" (CH436), the name as written (review round 2, non-blocking 1); it reads ${show(head && flat(vtext(head)))}`);
    }
    await press(p, named(p, XN(ODD, 'Cats'), rowBox(p, ODD)), `${ODD}'s × on Cats`);
    const cardTitle = fill(w.CH426[0], { name: ODD, set: 'Cats' });
    if (!textHas(listCard(p), cardTitle)) wrong.push(`(sanity) the take-out out of Cats asks first: "${cardTitle}"; the list reads ${show(flat(vtext(listCard(p))).slice(0, 240))}`);
    const items = visibleAll(listCard(p), (x) => x.type === 'li').map((x) => flat(vtext(x)));
    if (!items.includes(KIT)) wrong.push(`the card lists the set ${KIT} as written; its items read ${show(items)}`);
    await press(p, worded(p, fill(w.CH430[0], { name: ODD, set: 'Cats' }), listCard(p)), '"Take"');
    const saved = as(w.CH434[1], { name: ODD, set: 'Cats', sets: KIT });
    if (!toastTexts(p).includes(saved)) wrong.push(`the toast reads "${saved}" (CH434), each name as written; the toasts read ${show(toastTexts(p))}`);
  });
  assert(!wrong.length, `WC22 (${ADR} Decision 6; story 3's WP9): ${wrong.join('; ')}`);
}));

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}concept-sets-workspace #4: changes by chooser and menu, the page in Node${NL}`);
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

// The harness is shared with test/tapestry-explorer-sets-workspace-drag.test.js (concept-sets-workspace #5) and
// test/tapestry-explorer-sets-workspace-long-names.test.js (concept-sets-workspace #6).
module.exports = {
  run,
  helpers: {
    ADD, AUTHOR, CSS, E, MOVE, NL, OWN, PETS, S, SETS, W, XN,
    accName, all, anyAlert, ariaOff, assert, atPlace, byName, calm, cards, caseOf, changeWorld, chooserIn, chooseRow, classesOf, contains,
    cssRules, declsOf, elRow, fill, flat, focusName, focusOn, hold, isButton, isField, isFocusable, isLink, isNode, listCard, listRows,
    named, needWorkspace, ok, openRow, oracle, order, outline, ownOf, panelWith, pathTo, placeOf, plain, posts, press, pxOfToken, R403,
    R500, reads4, refOf, refusedWith, rowBox, sane, setsHref, show, splitTop, strays4, strings, styles, subjectOf, text, textHas,
    toastTexts, toastWith, treeCard, type, underRow, viewOf, visibleAll, vtext, withPage, worded, workReads,
  },
};

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
