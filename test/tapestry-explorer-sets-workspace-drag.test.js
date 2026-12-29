'use strict';
/**
 * The sets workspace's drag and drop, the page in Node (concept-sets-workspace #5, Loom A12.16.f).
 *   Story: engineering-team/stories/concept-sets-workspace/5-sets-workspace-drag-and-drop.md (AC1 to AC8)
 *   ADR:   engineering-team/decisions/concept-sets-workspace/0005-sets-workspace-drag-and-drop.md
 *   Plan:  engineering-team/stories/concept-sets-workspace/5-sets-workspace-drag-and-drop.test-plan.md
 *
 * Stack-free. It opens the Explorer's own routes on story 4's harness and fake graph (`helpers` of
 * tapestry-explorer-sets-workspace-changes.test.js: a change applies to the graph, and the reads after it show it) and
 * drags with test/helpers/explorerDrag.js, which stands in for a browser's drag and says which rules it follows. The
 * rules themselves (what each drop does, every form of the line) are tapestry-explorer-sets-workspace-drag-lib.test.js's.
 * Every expected string comes from the words file at run time.
 *
 * What a browser alone can show is not here: a real macOS drag, and with it ⌥'s report in Chrome and Safari; the drag's
 * image; that the rows keep their place as the line changes; colours in Light and Dark. The plan says who checks those.
 *
 *   WD0        the harness: the drag's stand-in follows the browser's rules it names
 *   WD1  (AC1) each row story 4 offers a change to can be dragged, by its name and its ground; no control, chooser or
 *              panel drags it; nor can a row while a change goes, for a reader, under reserved-key or with the tree folded
 *   WD2  (AC1) CH401's third form follows the caption, with ⌥ or Alt; not for a reader, nor when every add is refused
 *   WD3  (AC2) a drop adds: the call, CH422, CH431, the other sets kept, focus on the name; each place of a set; CH433
 *   WD4  (AC3) a drop with {alt} held moves: one move-element; CH132, CH133; up to the superset; the key at the drop
 *   WD5  (AC4) with nothing to move it out of, that drop adds and CH432 says so
 *   WD6  (AC6) list-element-moves goes once a drag, as it starts, only when the drag could move; a late answer is dropped
 *   WD7  (AC5) which sets are muted and which one shows the edge, for each kind of drag
 *   WD8  (AC5) a drop that no row takes sends nothing: those rows, the page around, Esc, a link, a file, another window's
 *   WD9  (AC6) the line: where it stands, its region, each case's words, and no change but when a drop's does
 *   WD10 (AC6) the lines it could show stand hidden beside it, so its block keeps its height
 *   WD11 (AC7) a refused drop: its panel, "Try again" with the same call and toast, CH446, and a hidden move locks the
 *              next drag
 *   WD12 (AC8) under 1024 px it works; no tab stop comes or goes; every string is a word
 *   WD13 (AC3) what the browser is told; {alt} in Safari, in Chrome and on Windows; ⌘ held
 *   WD14 (AC3) Safari alone needs help to scroll near an edge
 *   WD15       nothing on the page changes inside dragstart
 *   WD16       the drag ends when its row left the page, when the element is gone, and at the next press if dragend was
 *              missed; reads that come back meanwhile are followed
 *   WD17       the styles: the grab cursor, the muted text, the edge, the line, the hidden lines
 *   WD18       a drag resting on one row renders nothing again
 *   WD19       a set with no name: the page stands, and the line and the hint read X84 (review round 1)
 *   WD20       a drag event whose target is a text node or the document (review round 1)
 *
 * EXPECTED at Test Design: WD0 passes. Every other case fails at its first drag, because no row can be dragged ("nothing
 * there drags"), but WD2, which fails at CH401's third form.
 */

const fs = require('fs');
const H = require('./tapestry-explorer-sets-workspace-changes.test.js').helpers;
const { dragsOf, matches } = require('./helpers/explorerDrag');
const { pathTo, all } = H;
const {
  ADD, CSS, E, NL, PETS, S, SETS, W, accName, anyAlert, ariaOff, assert, calm, cards, caseOf, changeWorld, chooserIn, chooseRow, classesOf,
  contains, cssRules, declsOf, elRow, fill, flat, focusName, hold, isField, isFocusable, isNode, listCard, listRows, named, needWorkspace,
  ok, openRow, order, outline, panelWith, plain, posts, press, pxOfToken, R403, R500, reads4, refusedWith, rowBox, setsHref, show,
  splitTop, strays4, strings, toastTexts, toastWith, treeCard, type, underRow, visibleAll, vtext, withPage, worded, workReads,
} = H;
const ADR = 'ADR concept-sets-workspace/0005';
const TYPE = 'application/x-tapestry-element';
const APPLE = 'Apple Computer, Inc.';

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

// ── reading the drag ───────────────────────────────────────────────────────────────────────────

const has = (x, cls) => classesOf(x).includes(cls);
/** An element's row, the box that is dragged: .explorer-set-list-row around its name. */
function rowEl(p, name) {
  const r = elRow(p, name);
  return r ? (pathTo(p.env.tree, r.link) || []).slice().reverse().find((x) => has(x, 'explorer-set-list-row')) || null : null;
}
const nameEl = (p, name) => { const r = elRow(p, name); return r ? r.link : null; };
/** The tree's rows as they show now: name, li, the button in it, its place, and how the drag draws it. */
function treeRows(p) {
  const t = p.env.tree;
  return outline(t).map((r) => {
    const li = (pathTo(t, r.button) || []).slice().reverse().find((x) => has(x, 'explorer-set-row')) || r.row;
    return { name: r.name, li, button: r.button, place: li.props['data-set-place'], muted: has(li, 'explorer-set-row-muted'), target: has(li, 'explorer-set-row-target') };
  });
}
const setAt = (p, name, nth = 0) => {
  const r = treeRows(p).filter((x) => x.name === name)[nth];
  assert(r, `the outline has a row ${name}${nth ? ` (${nth + 1})` : ''}; it reads ${show(treeRows(p).map((x) => x.name))}`);
  return r;
};
/** The pointer over a set's row: over its button, as a hand would. */
const on = (p, name, nth = 0) => () => setAt(p, name, nth).button;
const NOSET = () => W().CH402[0];
const mutedNow = (p) => treeRows(p).filter((r) => r.muted).map((r) => r.name);
const targetsNow = (p) => treeRows(p).map((r, i) => (r.target ? `${r.name}@${i}` : null)).filter(Boolean);
const statusIn = (tree) => { const c = cards(tree).tree; return c ? visibleAll(c, (x) => x.props.role === 'status') : []; };
const lineIn = (tree) => { const r = statusIn(tree); return r.length === 1 ? flat(vtext(r[0])) : `(${r.length} status regions in the tree card)`; };
const line = (p) => lineIn(p.env.tree);

const both = (a, b) => `${a} ${b}`;
const L = (i, v = {}) => plain(fill(W().CH453[i], v));
const addLine = (name) => both(L(0, { name }), L(5));
const moveLine = (name, set) => both(L(1, { name, set }), L(6, { set }));
const notMovedLine = (name) => both(L(2, { name }), L(5));
const upLine = (name, alt = '⌥') => L(3, { name, alt });
const failedLine = (name) => L(4, { name });
const checking = (name) => plain(fill(W().CH424[0], { name }));
const lockedLine = (i, v) => both(plain(fill(W().CH450[i], v)), L(6, v));
const said = (id, v) => plain(fill(W()[id][0], v));

/** Start a drag of an element's row, from its ground unless `find` says where. */
async function dragRow(p, D, name, what, opts = {}, find = null) {
  const at = find || (() => rowEl(p, name));
  assert(at(), `${what}: ${name} has a row in the list; it lists ${show(listRows(p.env.tree).map((r) => r.name))}`);
  const d = await D.start(at, opts);
  assert(d, `${what}: ${name}'s row can be dragged (${ADR} Decision 1); nothing there drags`);
  assert(d.row === E(name), `${what}: a drag from there drags ${name}'s row (${ADR} Decision 1); it drags ${d.row || `the ${d.source.type}`}`);
  return d;
}
const openAt = (select) => (select ? setsHref(PETS(), { select: select.map((n) => (n === 'none' ? 'none' : S(n))) }) : SETS(PETS()));
/** A page of pets with a set selected, ready to drag. */
async function dragPage(o, what, body) {
  const { select = null, ...rest } = o;
  await withPage({ world: rest.world || changeWorld(), ...rest, at: openAt(select) }, async (p) => {
    needWorkspace(p, 'pets', what);
    await body(p, dragsOf(p, H));
  });
}
/** Open every set of pets: Pets, the no-set row, Birds, Indoor, Cats, Kittens, Dogs, Outdoor, Dogs, Shared, Wild, Foxes. */
async function openAll(p, what) {
  for (const n of ['Indoor', 'Cats', 'Outdoor', 'Wild']) await openRow(p, n, 0, what);
  const got = treeRows(p).map((r) => r.name);
  const want = ['Pets', NOSET(), 'Birds', 'Indoor', 'Cats', 'Kittens', 'Dogs', 'Outdoor', 'Dogs', 'Shared', 'Wild', 'Foxes'];
  assert(show(got) === show(want), `${what}: the test's own fixture is wrong: the opened outline reads ${show(got)}, the case reads ${show(want)}`);
}
const bodyIs = (call, want) => !!call && show(call.body) === show(want);
const ADDS = (name, set) => ({ node: E(name), concept: PETS(), set: S(set) });
const MOVES = (name, from, to) => ({ node: E(name), from: S(from), to: S(to) });
const tagsOf = (p, name) => { const r = elRow(p, name); return r ? r.tagNames : null; };
/** list-element-moves' answer for one of pets' elements, from one set, to the superset and the own sets less `without`. */
const movesFrom = (name, from, { without = [], refused = null, author = null } = {}) => ok({
  node: E(name), refused: null,
  concepts: [{ concept: PETS(), superset: S('Pets'), moves: [{ from: S(from), refused, author, to: refused ? [] : ['Pets', ...H.OWN].filter((n) => n !== from && !without.includes(n)).map((n) => ({ tapestryKey: S(n), name: n, superset: n === 'Pets' })) }] }],
});

// ── WD0 ─────────────────────────────────────────────────────────────────────────────────────────

test('WD0: the drag\'s stand-in follows the browser\'s rules it names: what a press drags, when a drop comes, what ⌥ and ⌘ do on a Mac, Safari\'s altKey, and dragend on a box that left', caseOf('WD0', async () => {
  const wrong = [];
  const node = (type, props, ...children) => ({ type, props, children });
  const scene = async (o, body) => withPage({ world: changeWorld(), at: SETS(PETS()), ...o }, async (real) => {
    const seen = [];
    const p = { env: { tree: null, settle: async () => {} }, refElements: new Map(), refNodes: new Map(), refLive: new Set(), commitWatchers: [], domListeners: [], handlerErrors: real.handlerErrors };
    const button = node('button', { className: 'b' }, 'press');
    const link = node('a', { href: '/explorer/node/k1', draggable: false }, 'name');
    const row = node('div', { className: 'explorer-set-list-row', draggable: true, onDragStart: (e) => { e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData(TYPE, 'k1'); e.currentTarget.addEventListener('dragend', () => seen.push('dragend'), { once: true }); } }, link, button);
    const loose = node('a', { href: '/elsewhere' }, 'loose');
    const place = node('li', { 'data-set-place': 'a/b' }, node('span', {}, 'set'));
    p.env.tree = node('#root', {}, node('div', {}, row, loose, place));
    let take = 'copy';
    p.domListeners.push({ where: 'document', type: 'dragover', fn: (e) => { const li = e.target.closest('[data-set-place]'); seen.push({ place: li && li.dataset.setPlace, alt: e.altKey, effect: e.dataTransfer.effectAllowed }); if (li && take) { e.preventDefault(); e.dataTransfer.dropEffect = take; } } });
    p.domListeners.push({ where: 'document', type: 'drop', fn: () => seen.push('drop') });
    await body({ p, D: dragsOf(p, H), seen, row, link, button, loose, place, last: () => seen.filter((x) => x.effect).pop(), use: (v) => { take = v; } });
  });
  const want = (got, v, what) => { if (show(got) !== show(v)) wrong.push(`${what}: ${show(v)}; got ${show(got)}`); };
  await scene({}, async ({ D, seen, row, link, button, loose, place, last, use, p }) => {
    const from = async (x) => { const d = await D.start(() => x); const r = d ? d.source === row ? 'row' : d.source.type : null; if (d) await d.esc(); return r; };
    want(await from(link), 'row', 'a press on a link with draggable={false} drags the box around it');
    want(await from(button), 'row', 'a press on a button in a draggable box drags the box, unless the page says otherwise');
    want(await from(loose), 'a', 'a link that doesn\'t say false drags itself');
    want(await from(place), null, 'a press where nothing is draggable drags nothing');
    D.nodeOf(row).draggable = false;
    want(await from(button), null, 'a box whose draggable the page turned off drags nothing');
    D.nodeOf(row).draggable = true;
    const d = await D.start(() => row);
    want([d.types, d.effectAllowed], [[TYPE], 'copyMove'], 'the drag carries what dragstart gave it');
    want(await d.over(() => place.children[0]), true, 'a place that prevents dragover takes the drop');
    want(last(), { place: 'a/b', alt: false, effect: 'copyMove' }, 'dragover without a key');
    await d.over(() => place, { alt: true });
    want(last(), { place: 'a/b', alt: true, effect: 'copy' }, 'on a Mac ⌥ narrows effectAllowed to copy, and Chrome\'s altKey follows it');
    want(await d.over(() => place, { alt: false, meta: true }), false, 'on a Mac ⌘ leaves no copy, so a dropEffect of copy is refused');
    use('move');
    want(await d.over(() => place, { alt: true, meta: false }), false, 'on a Mac a dropEffect of move is refused with ⌥ held');
    use('copy');
    seen.length = 0;
    await d.drop({ alt: false });
    want(seen.filter((x) => typeof x === 'string'), ['drop', 'dragend'], 'a taken drop sends drop, then dragend');
    const e = await D.start(() => row);
    await e.over(() => loose);
    seen.length = 0;
    await e.drop();
    want(seen.filter((x) => typeof x === 'string'), ['dragend'], 'a drop nothing takes sends dragend alone');
    const f = await D.start(() => row);
    p.env.tree.children[0].children.shift();
    seen.length = 0;
    await f.esc();
    want(seen, ['dragend'], 'a box that left the page still hears its own dragend');
  });
  await scene({ vendor: APPLE }, async ({ D, row, place, last }) => {
    const d = await D.start(() => row);
    await d.over(() => place, { alt: true });
    want(last(), { place: 'a/b', alt: false, effect: 'copy' }, 'in Safari altKey keeps its value from the drag\'s start');
  });
  await scene({ platform: 'windows' }, async ({ D, row, place, last }) => {
    const d = await D.start(() => row);
    await d.over(() => place, { alt: true });
    want(last(), { place: 'a/b', alt: true, effect: 'copyMove' }, 'on Windows Alt shows in altKey alone');
  });
  assert(!wrong.length, `WD0: the test's own drag is wrong: ${wrong.join('; ')}`);
}));

// ── WD1 (AC1) ───────────────────────────────────────────────────────────────────────────────────

test('WD1 (AC1; ADR Decision 1): each row story 4 offers an add or a move can be dragged, by its name and its ground, and no other; a press on a control, in a chooser or on a panel drags nothing; no row drags while a change goes, for a reader, under reserved-key or with the tree folded', caseOf('WD1', async () => {
  const w = W();
  const wrong = [];
  /** What a press there drags: an element's key, a tag's type, or null. */
  const drags = async (D, find, opts) => { const d = await D.start(find, opts); if (!d) return null; const got = d.row || `the ${d.source.type}`; await d.esc(); return got; };
  const want = (got, v, what) => { if (got !== v) wrong.push(`${what}: ${v === null ? 'nothing is dragged' : 'the row is dragged'}; got ${show(got)}`); };
  await dragPage({}, 'WD1', async (p, D) => {
    await (await dragRow(p, D, 'Milo', 'WD1')).esc();
    for (const { name } of listRows(p.env.tree)) want(await drags(D, () => rowEl(p, name)), name === 'Every' ? null : E(name), `${name}, ${name === 'Every' ? 'in every own set and not in the superset, with neither control' : 'with a change control'}, its row pressed`);
    const box = () => rowEl(p, 'Milo');
    const inBox = (pred) => () => visibleAll(box(), pred)[0];
    want(await drags(D, () => nameEl(p, 'Milo')), E('Milo'), 'the name, a link (Departure 1)');
    want(await drags(D, inBox((x) => has(x, 'explorer-set-list-tags'))), E('Milo'), 'the ground between the tags');
    for (const [name, what] of [[fill(w.CH419[0], { set: 'Cats' }), 'a tag\'s name'], [fill(w.CH418[1], { name: 'Milo', set: 'Cats' }), 'a tag\'s ×'], [ADD('Milo'), '"Add to a set…"'], [fill(w.AN1[0], { name: 'Milo' }), '"Preview"']]) {
      if (!named(p, name, box())) { wrong.push(`(sanity) Milo's row has ${what}, named "${name}"`); continue; }
      want(await drags(D, () => named(p, name, box())), null, `a press on ${what}`);
    }
    want(await drags(D, () => rowEl(p, 'Milo')), E('Milo'), 'the row again, after presses on its controls');
    const sel = await D.start(() => nameEl(p, 'Milo'), { selection: true });
    if (sel.types.includes(TYPE) || line(p) !== '') wrong.push(`dragging text selected in a row is no drag of the row: it doesn't carry ${TYPE}, and the line stays empty; got ${show(sel.types)}, "${line(p)}"`);
    await sel.esc();
    await press(p, named(p, ADD('Milo'), box()), 'Milo\'s "Add to a set…"');
    const ch = () => chooserIn(p, listCard(p));
    if (!ch() || !contains(box(), ch().box)) wrong.push('(sanity) the chooser opens inside Milo\'s row');
    else {
      want(await drags(D, () => ch().filter), null, 'a press in the open chooser\'s filter box, where text can be selected');
      if (ch()) want(await drags(D, () => visibleAll(ch().box, (x) => x.type === 'label')[0]), null, 'a press on the open chooser\'s own words');
      want(await drags(D, () => nameEl(p, 'Milo')), E('Milo'), 'the name while its chooser is open');
    }
  });
  await dragPage({ select: ['Indoor'] }, 'WD1 (one set selected)', async (p, D) => {
    want(await drags(D, () => rowEl(p, 'Every')), E('Every'), 'Every with Indoor selected, which it can move out of');
    await press(p, named(p, fill(w.CH418[1], { name: 'Rex', set: 'Indoor' }), rowBox(p, 'Rex')), 'Rex\'s × on Indoor');
    if (posts(p, 'take-out').length !== 1) wrong.push('(sanity) Rex\'s take-out asks first, with its card open');
    want(await drags(D, () => rowEl(p, 'Coco')), E('Coco'), 'a row while a take-out\'s card waits on another');
  });
  let next = null;
  const gate = () => { const h = next; next = null; return h; };
  await dragPage({ answers: { add: gate, elements: gate } }, 'WD1 (a change goes)', async (p, D) => {
    const adding = hold();
    const back = hold();
    next = adding;
    await press(p, named(p, ADD('Milo'), rowBox(p, 'Milo')), 'Milo\'s "Add to a set…"');
    await chooseRow(p, chooserIn(p, listCard(p)), 'Birds', 'WD1');
    want(await drags(D, () => rowEl(p, 'Luna')), null, 'a row while an add goes');
    next = back;
    adding.release();
    await calm(p);
    want(await drags(D, () => rowEl(p, 'Luna')), null, 'a row while that add is read back');
    back.release();
    await calm(p);
    want(await drags(D, () => rowEl(p, 'Luna')), E('Luna'), 'a row once the read-back is in');
  });
  await dragPage({ answers: { add: R500 } }, 'WD1 (a panel)', async (p, D) => {
    await press(p, named(p, ADD('Milo'), rowBox(p, 'Milo')), 'Milo\'s "Add to a set…"');
    await chooseRow(p, chooserIn(p, listCard(p)), 'Birds', 'WD1');
    const panel = panelWith(p, plain(w.CH52[0]));
    if (!panel) wrong.push('(sanity) the refused add shows its panel');
    else want(await drags(D, () => panelWith(p, plain(w.CH52[0])).box), null, 'a press on the panel under a row, whose words can be selected');
  });
  await dragPage({ role: 'guest' }, 'WD1 (a reader)', async (p, D) => { for (const n of ['Luna', 'Goldie']) want(await drags(D, () => rowEl(p, n)), null, `${n} for a reader who can't change the graph`); });
  for (const [code, v] of [['reserved-key', null], ['made-elsewhere', E('Coco')]]) {
    await dragPage({ world: changeWorld((x) => x.addRefused.set(PETS(), code)), select: ['Indoor'] }, `WD1 (${code})`, async (p, D) => {
      want(await drags(D, () => rowEl(p, 'Coco')), v, `Coco with Indoor selected, under ${code}${v ? ' (it can still move)' : ''}`);
    });
  }
  await dragPage({ narrow: true }, 'WD1 (folded)', async (p, D) => {
    await press(p, worded(p, w.CH411[0], treeCard(p)), `"${w.CH411[0]}"`);
    want(await drags(D, () => rowEl(p, 'Luna')), null, 'a row with the tree folded away');
    await press(p, worded(p, w.CH411[1], treeCard(p)), `"${w.CH411[1]}"`);
    want(await drags(D, () => rowEl(p, 'Luna')), E('Luna'), 'a row once the tree shows again');
  });
  assert(!wrong.length, `WD1 (${ADR} Decision 1): ${wrong.join('; ')}`);
}));

// ── WD2 (AC1) ───────────────────────────────────────────────────────────────────────────────────

test('WD2 (AC1): the tree card\'s caption gains CH401\'s third form, with ⌥ on a Mac and Alt elsewhere, for a reader who sees change controls; not for one who can\'t write, and not when every add is refused', caseOf('WD2', async () => {
  const w = W();
  const wrong = [];
  const second = (key) => plain(fill(w.CH401[1], { concept: 'pets', key }));
  const third = (alt) => plain(fill(w.CH401[2], { alt }));
  const start = plain(w.CH401[2]).split('{')[0].trim();
  for (const [platform, key, alt] of [['mac', w.KEY.mac, '⌥'], ['windows', w.KEY.other, 'Alt']]) {
    await dragPage({ platform }, 'WD2', async (p) => {
      const s = both(second(key), third(alt));
      if (!visibleAll(treeCard(p), (x) => flat(vtext(x)) === s).length) wrong.push(`${platform}: the caption reads "${s}"; the tree card reads ${show(flat(vtext(treeCard(p))).slice(0, 420))}`);
    });
  }
  for (const [o, what] of [[{ role: 'guest' }, 'a reader who can\'t change the graph'], [{ world: changeWorld((x) => x.addRefused.set(PETS(), 'reserved-key')) }, 'reserved-key'], [{ world: changeWorld((x) => x.addRefused.set(PETS(), 'made-elsewhere')) }, 'a concept made elsewhere, where CH452 shows'], [{ answers: { elements: hold() } }, 'the elements still being read']]) {
    await dragPage(o, 'WD2', async (p) => {
      if (H.textHas(treeCard(p), start)) wrong.push(`${what}: no "${start}…"`);
      if (!visibleAll(treeCard(p), (x) => flat(vtext(x)) === second(w.KEY.mac)).length) wrong.push(`${what}: the caption is CH401's second form alone`);
    });
  }
  assert(!wrong.length, `WD2: ${wrong.join('; ')}`);
}));

// ── WD3 (AC2) ───────────────────────────────────────────────────────────────────────────────────

test('WD3 (AC2; ADR Decision 5): a drop on a set adds the element to it and keeps its other sets, as "Add to a set…" does: one add-to-concept, CH422 while it goes with every change control off, then CH431 and focus on the name; at each place of the set; CH433 when it was already there', caseOf('WD3', async () => {
  const w = W();
  const wrong = [];
  const adding = hold();
  await dragPage({ answers: { add: [adding, null] } }, 'WD3', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD3');
    if (!await d.over(on(p, 'Birds'))) wrong.push('Birds takes the drop');
    const n = workReads(p).length;
    await d.drop();
    const sent = posts(p);
    if (sent.length !== 1 || sent[0].kind !== 'add' || !bodyIs(sent[0], ADDS('Luna', 'Birds'))) wrong.push(`one add-to-concept ${show(ADDS('Luna', 'Birds'))}; got ${show(sent.map((c) => [c.op, c.body]))}`);
    const going = fill(w.CH422[0], { name: 'Luna', set: 'Birds' });
    const at = visibleAll(listCard(p), (x) => flat(vtext(x)) === going)[0];
    if (!at || !underRow(p, at, 'Luna')) wrong.push(`"${going}" (CH422) stands under Luna's row while it goes`);
    for (const name of [ADD('Coco'), ADD('Luna')]) if (!ariaOff(named(p, name, listCard(p)))) wrong.push(`"${name}" takes aria-disabled while it goes`);
    if (line(p) !== '' || mutedNow(p).length || targetsNow(p).length) wrong.push(`the drag is over at the drop: no line, no muted set, no edge; got "${line(p)}", ${show(mutedNow(p))}, ${show(targetsNow(p))}`);
    adding.release();
    await calm(p);
    const saved = said('CH431', { name: 'Luna', set: 'Birds' });
    const t = toastWith(p, saved);
    if (!t || !t.see) wrong.push(`the toast reads "${saved}" (CH431) with "${w.CH34[0]}"; the toasts read ${show(toastTexts(p))}`);
    if (workReads(p).length <= n) wrong.push('the sets and the elements are read back');
    if (show(tagsOf(p, 'Luna')) !== show(['Birds', 'Cats'])) wrong.push(`Luna is in Birds and still in Cats; its tags read ${show(tagsOf(p, 'Luna'))}`);
    if (focusName(p) !== 'Luna') wrong.push(`focus goes to the name Luna; it is on ${show(focusName(p))}`);
  });
  for (const nth of [0, 1]) {
    await dragPage({}, 'WD3 (two places)', async (p, D) => {
      await openAll(p, 'WD3');
      const d = await dragRow(p, D, 'Luna', 'WD3');
      await d.over(on(p, 'Dogs', nth));
      await d.drop();
      const sent = posts(p);
      if (sent.length !== 1 || !bodyIs(sent[0], ADDS('Luna', 'Dogs'))) wrong.push(`a drop on Dogs at its place ${nth + 1} adds to Dogs; got ${show(sent.map((c) => c.body))}`);
    });
  }
  await dragPage({}, 'WD3 (the tree filtered)', async (p, D) => {
    await type(p, visibleAll(treeCard(p), isField)[0], 'kitt', 'the tree\'s filter box');
    if (!treeRows(p).some((r) => r.name === 'Kittens')) wrong.push(`(sanity) the filter shows Kittens, whose holders are closed without it; the tree reads ${show(treeRows(p).map((r) => r.name))}`);
    const d = await dragRow(p, D, 'Luna', 'WD3 (the tree filtered)');
    if (!await d.over(on(p, 'Kittens'))) wrong.push('a set that only the filter shows takes the drop');
    if (!show(targetsNow(p)).includes('Kittens@')) wrong.push(`and shows the edge; the edge is on ${show(targetsNow(p))}`);
    await d.drop();
    const sent = posts(p);
    if (sent.length !== 1 || !bodyIs(sent[0], ADDS('Luna', 'Kittens'))) wrong.push(`and the drop adds to it; got ${show(sent.map((c) => c.body))}`);
  });
  await dragPage({ answers: { add: ok({ outcome: 'already-element', node: E('Luna'), concept: PETS(), set: S('Birds'), concepts: [], change: null }) } }, 'WD3 (already there)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD3');
    await d.over(on(p, 'Birds'));
    await d.drop();
    const s = said('CH433', { name: 'Luna', set: 'Birds' });
    const t = toastWith(p, s);
    if (!t || t.see) wrong.push(`another change came first: the toast reads "${s}" (CH433) without "${w.CH34[0]}"; the toasts read ${show(toastTexts(p))}`);
  });
  assert(!wrong.length, `WD3 (${ADR} Decision 5): ${wrong.join('; ')}`);
}));

// ── WD4 (AC3) ───────────────────────────────────────────────────────────────────────────────────

test('WD4 (AC3; ADR Decision 5): a drop with {alt} held moves the element out of the selected set: one move-element and nothing else, then CH132, or CH133; onto a set that holds it already, up to the superset, and out of the superset from its row or the no-set row; the key at the drop decides', caseOf('WD4', async () => {
  const w = W();
  const wrong = [];
  const cases = [
    { el: 'Luna', select: ['Cats'], from: 'Cats', to: 'Birds', focus: 'title', what: 'to another set' },
    { el: 'Milo', select: ['Cats'], from: 'Cats', to: 'Dogs', focus: 'title', open: true, what: 'to a set that holds it already' },
    { el: 'Coco', select: ['Indoor'], from: 'Indoor', to: 'Cats', focus: 'name', open: true, what: 'to a set below the selected one, so its row stays' },
    { el: 'Luna', select: ['Cats'], from: 'Cats', to: 'Pets', focus: 'title', what: 'up to the superset' },
    { el: 'Goldie', select: null, from: 'Pets', to: 'Birds', focus: 'name', what: 'out of the superset, its row selected' },
    { el: 'Goldie', select: ['none'], from: 'Pets', to: 'Birds', focus: 'title', what: 'out of the superset, the no-set row selected' },
    { el: 'Every', select: ['Cats'], from: 'Cats', to: 'Birds', focus: 'name', what: 'an element that can only move, still in Kittens below, so its row stays' },
  ];
  for (const c of cases) {
    await dragPage({ select: c.select }, `WD4 (${c.what})`, async (p, D) => {
      if (c.open) await openRow(p, 'Indoor', 0, 'WD4');
      const d = await dragRow(p, D, c.el, `WD4 (${c.what})`);
      if (!await d.over(on(p, c.to), { alt: true })) wrong.push(`${c.what}: ${c.to} takes the drop with ⌥ held`);
      await d.drop();
      const sent = posts(p);
      if (sent.length !== 1 || sent[0].kind !== 'move' || !bodyIs(sent[0], MOVES(c.el, c.from, c.to))) wrong.push(`${c.what}: one move-element ${show(MOVES(c.el, c.from, c.to))}, never a take-out and an add; got ${show(sent.map((x) => [x.op, x.body]))}`);
      const s = said('CH132', { name: c.el, set: c.from, to: c.to });
      const t = toastWith(p, s);
      if (!t || !t.see) wrong.push(`${c.what}: the toast reads "${s}" (CH132) with "${w.CH34[0]}"; the toasts read ${show(toastTexts(p))}`);
      const at = c.focus === 'name' ? c.el : cards(p.env.tree).listTitle;
      if (focusName(p) !== at) wrong.push(`${c.what}: focus goes to ${c.focus === 'name' ? 'the name' : 'the list\'s title, its row gone,'} "${at}"; it is on ${show(focusName(p))}`);
    });
  }
  for (const [atStart, atDrop] of [[true, false], [false, true]]) {
    await dragPage({ select: ['Cats'] }, 'WD4 (the key)', async (p, D) => {
      const d = await dragRow(p, D, 'Luna', 'WD4', { alt: atStart });
      await d.over(on(p, 'Shared'), { alt: atStart });
      await d.drop({ alt: atDrop });
      const kinds = posts(p).map((c) => c.kind);
      if (show(kinds) !== show([atDrop ? 'move' : 'add'])) wrong.push(`⌥ ${atStart ? 'held as the drag began and let go before the drop: it adds' : 'pressed only for the drop: it moves'}; got ${show(kinds)}`);
    });
  }
  await dragPage({ select: ['Cats'], answers: { move: ok({ outcome: 'already-moved', node: E('Luna'), from: S('Cats'), to: S('Birds'), concepts: [], change: null }) } }, 'WD4 (already moved)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD4');
    await d.over(on(p, 'Birds'), { alt: true });
    await d.drop();
    const s = said('CH133', { name: 'Luna', to: 'Birds' });
    const t = toastWith(p, s);
    if (!t || t.see) wrong.push(`another change came first: the toast reads "${s}" (CH133) without "${w.CH34[0]}"; the toasts read ${show(toastTexts(p))}`);
  });
  assert(!wrong.length, `WD4 (${ADR} Decision 5): ${wrong.join('; ')}`);
}));

// ── WD5 (AC4) ───────────────────────────────────────────────────────────────────────────────────

test('WD5 (AC4; ADR Decision 5): with several sets selected, or an element not directly in the selected set, a drop with {alt} held adds, leaves no set, and CH432 says it was added, not moved; the same drop without {alt} reads CH431', caseOf('WD5', async () => {
  const w = W();
  const wrong = [];
  const cases = [
    { el: 'Milo', select: ['Cats', 'Dogs'], to: 'Birds', alt: true, tags: ['Birds', 'Cats', 'Dogs'], what: 'two sets selected' },
    { el: 'Tiny', select: ['Indoor'], to: 'Birds', alt: true, tags: ['Birds', 'Kittens'], what: 'an element only in a set below the selected one' },
    { el: 'Nemo', select: ['none'], to: 'Birds', alt: true, tags: null, what: 'an element of no set at all' },
    { el: 'Luna', select: null, to: 'Birds', alt: true, tags: ['Birds', 'Cats'], what: 'the superset\'s row selected, the element in one of its sets' },
    { el: 'Milo', select: ['Cats', 'Dogs'], to: 'Birds', alt: false, tags: ['Birds', 'Cats', 'Dogs'], what: 'two sets selected, without ⌥' },
  ];
  for (const c of cases) {
    await dragPage({ select: c.select }, `WD5 (${c.what})`, async (p, D) => {
      const d = await dragRow(p, D, c.el, `WD5 (${c.what})`);
      await d.over(on(p, c.to), { alt: c.alt });
      await d.drop();
      const sent = posts(p);
      if (sent.length !== 1 || sent[0].kind !== 'add' || !bodyIs(sent[0], ADDS(c.el, c.to))) wrong.push(`${c.what}: one add-to-concept ${show(ADDS(c.el, c.to))}; got ${show(sent.map((x) => [x.op, x.body]))}`);
      const id = c.alt ? 'CH432' : 'CH431';
      const s = said(id, { name: c.el, set: c.to });
      const t = toastWith(p, s);
      if (!t || !t.see) wrong.push(`${c.what}: the toast reads "${s}" (${id}) with "${w.CH34[0]}"; the toasts read ${show(toastTexts(p))}`);
      if (c.tags && show(tagsOf(p, c.el)) !== show(c.tags)) wrong.push(`${c.what}: ${c.el} leaves no set; its tags read ${show(tagsOf(p, c.el))}, want ${show(c.tags)}`);
    });
  }
  await dragPage({ select: ['Cats', 'Dogs'], answers: { add: ok({ outcome: 'already-element', node: E('Milo'), concept: PETS(), set: S('Birds'), concepts: [], change: null }) } }, 'WD5 (already there)', async (p, D) => {
    const d = await dragRow(p, D, 'Milo', 'WD5');
    await d.over(on(p, 'Birds'), { alt: true });
    await d.drop();
    const s = said('CH433', { name: 'Milo', set: 'Birds' });
    if (!toastWith(p, s)) wrong.push(`with ⌥, when another change had put it there: "${s}" (CH433); the toasts read ${show(toastTexts(p))}`);
  });
  assert(!wrong.length, `WD5 (${ADR} Decision 5): ${wrong.join('; ')}`);
}));

// ── WD6 (AC6) ───────────────────────────────────────────────────────────────────────────────────

test('WD6 (AC6; ADR Decision 6, Departure 2): list-element-moves goes once for each drag, as it starts, and only when the drag could move the element; an answer for a drag that has ended is dropped; a refused sign-in goes to the gate', caseOf('WD6', async () => {
  const wrong = [];
  const nodes = (p) => reads4(p, 'moves').map((c) => c.query.get('node'));
  const late = hold();
  await dragPage({ select: ['Cats'], answers: { moves: [late, null] } }, 'WD6', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD6');
    if (show(nodes(p)) !== show([E('Luna')])) wrong.push(`one read of Luna as its drag starts, before the pointer moves; got ${show(nodes(p))}`);
    for (const [set, alt] of [['Birds', false], ['Birds', true], ['Shared', true], ['Pets', false], ['Shared', false]]) await d.over(on(p, set), { alt });
    if (nodes(p).length !== 1) wrong.push(`no more reads while it goes; got ${nodes(p).length}`);
    await d.esc();
    const e = await dragRow(p, D, 'Milo', 'WD6');
    if (show(nodes(p)) !== show([E('Luna'), E('Milo')])) wrong.push(`the next drag reads again, for its own element; got ${show(nodes(p))}`);
    await e.over(on(p, 'Birds'), { alt: true });
    late.release(movesFrom('Luna', 'Cats', { refused: 'author-claim' }));
    await calm(p);
    if (line(p) !== moveLine('Milo', 'Cats')) wrong.push(`the first drag's late answer changes nothing in the second: "${moveLine('Milo', 'Cats')}"; got "${line(p)}"`);
    await e.esc();
  });
  for (const [o, name, what] of [[{ select: null }, 'Luna', 'an element not directly in the superset, its row selected'], [{ select: ['Cats', 'Dogs'] }, 'Milo', 'two sets selected'], [{ select: ['Cats'], world: changeWorld((x) => x.locks.set(`${E('Luna')}:${S('Cats')}`, [null, 'author-claim'])) }, 'Luna', 'a locked membership']]) {
    await dragPage(o, `WD6 (${what})`, async (p, D) => {
      const d = await dragRow(p, D, name, `WD6 (${what})`);
      await d.over(on(p, 'Birds'), { alt: true });
      if (nodes(p).length) wrong.push(`${what}: the answer would decide nothing, so nothing is read; got ${nodes(p).length}`);
      await d.esc();
    });
  }
  await dragPage({ select: ['Cats'], answers: { moves: R403 } }, 'WD6 (the gate)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD6');
    if (!p.status.includes(403)) wrong.push(`a refused sign-in goes to the page's gate, as the chooser's does; it was told ${show(p.status)}`);
    await d.esc();
  });
  assert(!wrong.length, `WD6 (${ADR} Decision 6): ${wrong.join('; ')}`);
}));

// ── WD7 (AC5) ───────────────────────────────────────────────────────────────────────────────────

test('WD7 (AC5; ADR Decisions 3 and 4): from the drag\'s start every place of a set that takes no drop is muted, but never a selected row; the sets the graph would refuse a move to join them once the read is in; only the row under the pointer shows the edge, and only when it takes the drop', caseOf('WD7', async () => {
  const wrong = [];
  const lockCats = (code) => changeWorld((x) => x.locks.set(`${E('Milo')}:${S('Cats')}`, [null, code]));
  const others = ['Wild', 'Foxes'];
  const cases = [
    { what: 'Milo in Cats and Dogs, Cats selected', el: 'Milo', select: ['Cats'], plain: ['Pets', NOSET(), 'Dogs', 'Dogs', ...others], alt: [NOSET(), ...others] },
    { what: 'Milo, Cats and Dogs selected', el: 'Milo', select: ['Cats', 'Dogs'], plain: ['Pets', NOSET(), ...others], alt: ['Pets', NOSET(), ...others] },
    { what: 'Milo, Cats selected and its move locked', el: 'Milo', select: ['Cats'], world: lockCats('firmware-membership'), plain: ['Pets', NOSET(), 'Dogs', 'Dogs', ...others], alt: ['Pets', NOSET(), 'Birds', 'Indoor', 'Kittens', 'Dogs', 'Outdoor', 'Dogs', 'Shared', ...others] },
    { what: 'Goldie, the superset selected', el: 'Goldie', select: null, plain: [NOSET(), ...others], alt: [NOSET(), ...others] },
    { what: 'Goldie, the no-set row selected', el: 'Goldie', select: ['none'], plain: ['Pets', ...others], alt: ['Pets', ...others] },
  ];
  for (const c of cases) {
    await dragPage({ select: c.select, ...(c.world ? { world: c.world } : {}) }, `WD7 (${c.what})`, async (p, D) => {
      await openAll(p, 'WD7');
      if (mutedNow(p).length || targetsNow(p).length) wrong.push(`${c.what}: nothing is muted or edged before a drag`);
      const d = await dragRow(p, D, c.el, `WD7 (${c.what})`);
      if (show(mutedNow(p)) !== show(c.plain)) wrong.push(`${c.what}, as the drag starts: muted ${show(c.plain)}; got ${show(mutedNow(p))}`);
      const n = treeRows(p).length;
      for (const alt of [false, true]) {
        const muted = alt ? c.alt : c.plain;
        for (let i = 0; i < n; i++) {
          const r = treeRows(p)[i];
          const selected = c.select ? c.select.includes(r.name === NOSET() ? 'none' : r.name) : r.name === 'Pets';
          const takes = !muted.includes(r.name) && !selected;
          const got = await d.over(() => treeRows(p)[i].button, { alt });
          if (got !== takes) wrong.push(`${c.what}, ${alt ? 'with' : 'without'} ⌥: ${r.name} ${takes ? 'takes' : 'takes no'} drop`);
          if (show(targetsNow(p)) !== show(takes ? [`${r.name}@${i}`] : [])) wrong.push(`${c.what}, ${alt ? 'with' : 'without'} ⌥, over ${r.name}: ${takes ? 'it alone shows the edge' : 'no row shows the edge'}; got ${show(targetsNow(p))}`);
          if (show(mutedNow(p)) !== show(muted)) { wrong.push(`${c.what}, ${alt ? 'with' : 'without'} ⌥: muted ${show(muted)}; got ${show(mutedNow(p))}`); break; }
        }
      }
      await d.over(on(p, 'Birds'), { alt: false });
      await d.over(null);
      if (targetsNow(p).length) wrong.push(`${c.what}: the edge goes as the pointer leaves the tree`);
      await d.over(() => nameEl(p, c.el));
      if (targetsNow(p).length || d.taken) wrong.push(`${c.what}: the list takes no drop`);
      await d.esc();
      if (mutedNow(p).length || targetsNow(p).length || line(p) !== '') wrong.push(`${c.what}: nothing stays once the drag ends; muted ${show(mutedNow(p))}, edged ${show(targetsNow(p))}, the line "${line(p)}"`);
    });
  }
  const read = hold();
  await dragPage({ select: ['Cats'], answers: { moves: read } }, 'WD7 (the read)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD7');
    await d.over(on(p, 'Shared'), { alt: true });
    if (!d.taken || mutedNow(p).includes('Shared')) wrong.push('until the graph answers, no set is muted for refusing the move, and Shared takes the drop');
    read.release(movesFrom('Luna', 'Cats', { without: ['Shared', 'Pets'] }));
    await calm(p);
    if (show(mutedNow(p)) !== show(['Pets', NOSET(), 'Shared', 'Wild'])) wrong.push(`once it answers, the sets it leaves out are muted too: ${show(['Pets', NOSET(), 'Shared', 'Wild'])}; got ${show(mutedNow(p))}`);
    if (targetsNow(p).length) wrong.push('and Shared, under the pointer, loses its edge');
    if (await d.over(on(p, 'Shared'))) wrong.push('and takes no drop');
    if (!await d.over(on(p, 'Shared'), { alt: false })) wrong.push('without ⌥, Shared still takes the add');
    await d.esc();
  });
  const places = [];
  await dragPage({}, 'WD7 (places)', async (p) => { await openAll(p, 'WD7'); places.push(...treeRows(p).map((r) => r.place)); });
  if (places.some((x) => typeof x !== 'string' || !x) || new Set(places).size !== places.length) wrong.push(`each row of the tree names its own place in data-set-place (Decision 4); got ${show(places)}`);
  assert(!wrong.length, `WD7 (${ADR} Decisions 3 and 4): ${wrong.slice(0, 8).join('; ')}${wrong.length > 8 ? `; and ${wrong.length - 8} more` : ''}`);
}));

// ── WD8 (AC5) ───────────────────────────────────────────────────────────────────────────────────

test('WD8 (AC5; ADR Decisions 2 and 4): a drop on a row that takes none, or outside the tree, sends nothing, even if a browser sent it; nor does Esc; a link, a file and a row of another window are never taken, with a drag here or without', caseOf('WD8', async () => {
  const wrong = [];
  const quiet = (p, what) => { if (posts(p).length) wrong.push(`${what}: nothing is sent; got ${show(posts(p).map((c) => [c.op, c.body]))}`); if (anyAlert(p).length || toastTexts(p).length) wrong.push(`${what}: no panel and no toast`); };
  await dragPage({ select: ['Cats'] }, 'WD8', async (p, D) => {
    await openAll(p, 'WD8');
    for (const [name, alt, what] of [[NOSET(), false, 'the no-set row'], ['Wild', false, 'another concept\'s superset'], ['Foxes', false, 'another concept\'s set'], ['Pets', false, 'the superset\'s row without ⌥'], ['Dogs', false, 'a set that holds it already'], ['Cats', false, 'the selected set'], [NOSET(), true, 'the no-set row with ⌥'], ['Foxes', true, 'another concept\'s set with ⌥'], ['Cats', true, 'the selected set with ⌥']]) {
      for (const how of ['drop', 'forceDrop']) {
        const d = await dragRow(p, D, 'Milo', `WD8 (${what})`);
        await d.over(on(p, name), { alt });
        if (d.taken) wrong.push(`${what} takes no drop`);
        await d[how]();
        quiet(p, `a drop on ${what}`);
        if (line(p) !== '') wrong.push(`the line goes with the drag, on ${what}`);
      }
    }
    for (const [find, what] of [[null, 'the page\'s ground'], [() => cards(p.env.tree).treeHeading, 'the tree card\'s head'], [() => visibleAll(treeCard(p), isField)[0], 'the tree\'s filter box'], [() => nameEl(p, 'Luna'), 'another element\'s row']]) {
      const d = await dragRow(p, D, 'Milo', `WD8 (${what})`);
      await d.over(on(p, 'Birds'));
      await d.over(find);
      if (d.taken) wrong.push(`${what} takes no drop`);
      await d.forceDrop();
      quiet(p, `a drop on ${what}`);
    }
    const esc = await dragRow(p, D, 'Milo', 'WD8 (Esc)');
    await esc.over(on(p, 'Birds'));
    await esc.esc();
    quiet(p, 'Esc over a set that would take it');
    const strangers = [[['text/uri-list', 'text/html', 'text/plain'], 'a link'], [['Files'], 'a file'], [[TYPE], 'a row of another window']];
    for (const [types, what] of strangers) {
      const f = D.foreign(types);
      if (await f.over(on(p, 'Birds'))) wrong.push(`${what} is not taken`);
      if (line(p) !== '' || mutedNow(p).length || targetsNow(p).length) wrong.push(`${what} shows no line, no muted set and no edge`);
      await f.forceDrop();
      quiet(p, `${what} dropped on Birds`);
    }
    for (const effect of ['all', 'copy', 'copyMove']) {
      await dragRow(p, D, 'Milo', 'WD8 (a file, with a row held)');
      const f = D.foreign(['Files'], effect);
      if (await f.over(on(p, 'Birds'))) wrong.push(`a file (${effect}) is not taken while the page still holds a row, whose dragend it missed`);
      if (targetsNow(p).length) wrong.push(`a file (${effect}) shows no edge there`);
      await f.forceDrop();
      quiet(p, `a file (${effect}) dropped while the page still holds a row`);
    }
  });
  assert(!wrong.length, `WD8 (${ADR} Decisions 2 and 4): ${wrong.slice(0, 8).join('; ')}${wrong.length > 8 ? `; and ${wrong.length - 8} more` : ''}`);
}));

// ── WD9 (AC6) ───────────────────────────────────────────────────────────────────────────────────

test('WD9 (AC6; ADR Decisions 3, 4 and 6): the line stands over the filter box in a polite region that is on the page, empty, before any drag; it reads each case\'s words from the start of the drag to its end, and changes only when what a drop would do changes', caseOf('WD9', async () => {
  const wrong = [];
  const is = (p, want, what) => { if (line(p) !== want) wrong.push(`${what}: "${want}"; got "${line(p)}"`); };
  await dragPage({ select: ['Cats'] }, 'WD9', async (p, D) => {
    const before = statusIn(p.env.tree);
    if (before.length !== 1 || flat(vtext(before[0])) !== '') wrong.push(`before a drag the tree card has one status region, empty; got ${show(before.map((x) => flat(vtext(x))))}`);
    const regions = [];
    p.commitWatchers.push((tree) => regions.push(statusIn(tree).length));
    if (before[0] && before[0].props['aria-live'] !== undefined && before[0].props['aria-live'] !== 'polite') wrong.push(`the region is polite; got aria-live ${show(before[0].props['aria-live'])}`);
    const d = await dragRow(p, D, 'Luna', 'WD9');
    is(p, addLine('Luna'), 'as the drag starts');
    const now = statusIn(p.env.tree)[0];
    if (regions.some((n) => n !== 1)) wrong.push(`the words come in the region that was there before, so a screen reader hears them: one region at every render; got ${show(regions)}`);
    const box = visibleAll(treeCard(p), isField)[0];
    if (!box || !now || order(p.env.tree, now) < order(p.env.tree, cards(p.env.tree).treeHeading) || order(p.env.tree, now) > order(p.env.tree, box)) wrong.push('the line stands under the tree card\'s head and over its filter box');
    const heard = [];
    p.commitWatchers.push((tree) => { const s = lineIn(tree); if (heard[heard.length - 1] !== s) heard.push(s); });
    heard.push(line(p));
    const steps = [
      ['Birds', false, addLine('Luna'), 'over a set'], ['Shared', false, addLine('Luna'), 'over the next set'], [NOSET(), false, addLine('Luna'), 'over a row that takes none'],
      ['Pets', false, upLine('Luna'), 'over the superset\'s row, where ⌥ would move it up'], ['Pets', true, moveLine('Luna', 'Cats'), 'the same with ⌥ held'],
      ['Birds', true, moveLine('Luna', 'Cats'), '⌥ held over a set'], ['Wild', true, moveLine('Luna', 'Cats'), '⌥ held over another concept\'s set'], ['Birds', false, addLine('Luna'), '⌥ let go'],
    ];
    for (const [set, alt, want, what] of steps) { await d.over(on(p, set), { alt }); is(p, want, what); }
    await d.over(null, { alt: true });
    is(p, moveLine('Luna', 'Cats'), '⌥ pressed with the pointer outside the tree');
    await d.over(null, { alt: false });
    const want = [addLine('Luna'), upLine('Luna'), moveLine('Luna', 'Cats'), addLine('Luna'), moveLine('Luna', 'Cats'), addLine('Luna')];
    if (show(heard) !== show(want)) wrong.push(`the region says each new line once and nothing between: ${show(want)}; got ${show(heard)}`);
    await d.esc();
    is(p, '', 'once the drag ends');
  });
  const read = hold();
  await dragPage({ select: ['Cats'], answers: { moves: read } }, 'WD9 (reading)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD9');
    is(p, addLine('Luna'), 'without ⌥ while the read goes');
    await d.over(on(p, 'Birds'), { alt: true });
    is(p, checking('Luna'), '⌥ held while the read goes (CH424)');
    await d.over(on(p, 'Pets'), { alt: false });
    is(p, upLine('Luna'), 'over the superset\'s row while the read goes');
    await d.over(on(p, 'Birds'), { alt: true });
    read.release();
    await calm(p);
    is(p, moveLine('Luna', 'Cats'), 'once it answers, the pointer resting');
    await d.esc();
  });
  const cases = [
    { what: 'the read failed', el: 'Luna', select: ['Cats'], answers: { moves: R500 }, alt: failedLine('Luna'), plain: addLine('Luna') },
    { what: 'the set was left before the read (not-in-from)', el: 'Luna', select: ['Cats'], answers: { moves: ok({ node: E('Luna'), refused: null, concepts: [{ concept: PETS(), superset: S('Pets'), moves: [] }] }) }, alt: failedLine('Luna'), plain: addLine('Luna') },
    { what: 'two sets selected', el: 'Milo', select: ['Cats', 'Dogs'], alt: notMovedLine('Milo'), plain: addLine('Milo'), up: addLine('Milo') },
    { what: 'an element below the selected set', el: 'Tiny', select: ['Indoor'], alt: notMovedLine('Tiny'), plain: addLine('Tiny'), up: addLine('Tiny') },
    { what: 'the superset selected', el: 'Goldie', select: null, alt: moveLine('Goldie', 'Pets'), plain: addLine('Goldie'), up: addLine('Goldie') },
    { what: 'the graph refuses the move up', el: 'Luna', select: ['Cats'], answers: { moves: movesFrom('Luna', 'Cats', { without: ['Pets'] }) }, alt: moveLine('Luna', 'Cats'), plain: addLine('Luna'), up: addLine('Luna') },
    { what: 'firmware\'s lock', el: 'Luna', select: ['Cats'], world: changeWorld((x) => x.locks.set(`${E('Luna')}:${S('Cats')}`, ['firmware-membership', 'firmware-membership'])), alt: lockedLine(0, { name: 'Luna', set: 'Cats' }), plain: addLine('Luna'), up: addLine('Luna') },
    { what: 'the read alone refuses it', el: 'Luna', select: ['Cats'], answers: { moves: movesFrom('Luna', 'Cats', { refused: 'author-claim', author: 'ab'.repeat(32) }) }, alt: lockedLine(1, { name: 'Luna', set: 'Cats' }), plain: addLine('Luna'), up: addLine('Luna') },
    { what: 'another concept\'s set selected', el: 'Rusty', select: ['Foxes'], alt: lockedLine(4, { name: 'Rusty', set: 'Foxes', other: 'wildlife' }), plain: addLine('Rusty'), up: addLine('Rusty') },
  ];
  for (const c of cases) {
    await dragPage({ select: c.select, answers: c.answers, ...(c.world ? { world: c.world } : {}) }, `WD9 (${c.what})`, async (p, D) => {
      const d = await dragRow(p, D, c.el, `WD9 (${c.what})`);
      await d.over(on(p, 'Birds'), { alt: false });
      is(p, c.plain, `${c.what}, without ⌥`);
      await d.over(on(p, 'Birds'), { alt: true });
      is(p, c.alt, `${c.what}, ⌥ held`);
      if (c.up) { await d.over(on(p, 'Pets'), { alt: false }); is(p, c.up, `${c.what}, over the superset's row without ⌥`); }
      await d.esc();
    });
  }
  await dragPage({ select: ['Cats'], platform: 'windows' }, 'WD9 (Windows)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD9');
    await d.over(on(p, 'Pets'));
    is(p, upLine('Luna', 'Alt'), 'the fourth form says Alt elsewhere');
    await d.esc();
  });
  assert(!wrong.length, `WD9 (${ADR} Decisions 3, 4 and 6): ${wrong.slice(0, 8).join('; ')}${wrong.length > 8 ? `; and ${wrong.length - 8} more` : ''}`);
}));

// ── WD10 (AC6) ──────────────────────────────────────────────────────────────────────────────────

test('WD10 (AC6; ADR Decision 4): from the drag\'s start every line it could show stands in the tree card hidden from sight and from a screen reader, so the block has the tallest line\'s height; none is left once the drag ends', caseOf('WD10', async () => {
  const wrong = [];
  const read = hold();
  await dragPage({ select: ['Cats'], answers: { moves: read } }, 'WD10', async (p, D) => {
    const hiddenTexts = () => all(treeCard(p), (x) => isNode(x) && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true')).map((x) => flat(H.text(x))).filter(Boolean);
    const lines = [addLine('Luna'), moveLine('Luna', 'Cats'), upLine('Luna'), failedLine('Luna'), checking('Luna')];
    if (hiddenTexts().some((s) => lines.includes(s))) wrong.push('no line stands hidden before a drag');
    const d = await dragRow(p, D, 'Luna', 'WD10');
    const lacks = (what) => { const got = hiddenTexts(); const gone = lines.filter((s) => !got.some((x) => x === s || x.includes(s))); if (gone.length) wrong.push(`${what}, each line this drag could show stands hidden; missing ${show(gone)}`); };
    lacks('as the drag starts');
    if (line(p) !== addLine('Luna')) wrong.push(`and the region says the live line alone; it says "${line(p)}"`);
    await d.over(on(p, 'Birds'), { alt: true });
    read.release();
    await calm(p);
    lacks('once the read is in');
    await d.esc();
    if (hiddenTexts().some((s) => lines.some((x) => s.includes(x)))) wrong.push('none is left once the drag ends');
  });
  assert(!wrong.length, `WD10 (${ADR} Decision 4): ${wrong.join('; ')}`);
}));

// ── WD11 (AC7) ──────────────────────────────────────────────────────────────────────────────────

test('WD11 (AC7; ADR Decision 5): a refused drop shows its panel under the row; "Try again" sends the same call and its toast is the drop\'s; CH446 is an ordinary add; a move the graph refuses for good locks the next drag, with its reason; a drop while the read goes is sent', caseOf('WD11', async () => {
  const w = W();
  const wrong = [];
  const panelFor = (p, sentence, title, el, what) => {
    const x = panelWith(p, plain(sentence));
    if (!x) { wrong.push(`${what}: a panel reads "${plain(sentence)}"; the alerts read ${show(anyAlert(p))}`); return null; }
    if (!x.text.includes(plain(title))) wrong.push(`${what}: its title is "${plain(title)}"`);
    if (!underRow(p, x.box, el)) wrong.push(`${what}: it stands under ${el}'s row`);
    if (focusName(p) !== plain(title)) wrong.push(`${what}: its title takes focus; focus is on ${show(focusName(p))}`);
    return x;
  };
  for (const c of [
    { what: 'an add', el: 'Milo', select: ['Cats', 'Dogs'], alt: false, kind: 'add', title: fill(w.CH436[1], { name: 'Milo', set: 'Birds' }), toast: said('CH431', { name: 'Milo', set: 'Birds' }) },
    { what: 'an add asked as a move', el: 'Milo', select: ['Cats', 'Dogs'], alt: true, kind: 'add', title: fill(w.CH436[1], { name: 'Milo', set: 'Birds' }), toast: said('CH432', { name: 'Milo', set: 'Birds' }) },
    { what: 'a move', el: 'Luna', select: ['Cats'], alt: true, kind: 'move', title: fill(w.CH134[0], { name: 'Luna', set: 'Cats' }), toast: said('CH132', { name: 'Luna', set: 'Cats', to: 'Birds' }) },
  ]) {
    await dragPage({ select: c.select, answers: { [c.kind]: [R500, null] } }, `WD11 (${c.what})`, async (p, D) => {
      const d = await dragRow(p, D, c.el, `WD11 (${c.what})`);
      await d.over(on(p, 'Birds'), { alt: c.alt });
      await d.drop();
      const x = panelFor(p, w.CH52[0], w.CH506[0], c.el, `${c.what}, no clear answer`);
      if (!x) return;
      if (worded(p, w.X33[0], x.box)) wrong.push(`${c.what}: no "${w.X33[0]}"`);
      const reloadBtn = worded(p, w.CH507[0], x.box);
      if (!reloadBtn) { wrong.push(`${c.what}: "${w.CH507[0]}"`); return; }
      let reloads = 0;
      const prevReload = global.window.location.reload;
      global.window.location.reload = () => { reloads += 1; };
      try {
        await press(p, reloadBtn, `${c.what}: "${w.CH507[0]}"`);
      } finally {
        global.window.location.reload = prevReload;
      }
      if (reloads !== 1 || posts(p).length !== 1) wrong.push(`${c.what}: Reload reloads with no second request; reloads=${reloads} posts=${posts(p).length}`);
    });
  }
  await dragPage({ select: ['Cats'], answers: { move: refusedWith(422, 'author-claim', { input: 'node' }) } }, 'WD11 (a lock)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD11');
    await d.over(on(p, 'Birds'), { alt: true });
    await d.drop();
    if (!panelFor(p, fill(w.CH439[0], { name: 'Luna', set: 'Cats', author: `${H.AUTHOR.slice(0, 8)}…` }), fill(w.CH134[0], { name: 'Luna', set: 'Cats' }), 'Luna', 'an author\'s claim')) return;
    const n = reads4(p, 'moves').length;
    const e = await dragRow(p, D, 'Luna', 'WD11 (the next drag)');
    if (await e.over(on(p, 'Birds'), { alt: true })) wrong.push('the next drag of that element takes no ⌥-drop');
    if (line(p) !== lockedLine(1, { name: 'Luna', set: 'Cats' })) wrong.push(`and its line gives the reason: "${lockedLine(1, { name: 'Luna', set: 'Cats' })}"; got "${line(p)}"`);
    if (reads4(p, 'moves').length !== n) wrong.push('and asks the graph nothing');
    if (!await e.over(on(p, 'Birds'), { alt: false })) wrong.push('without ⌥ it can still be added');
    await e.esc();
  });
  const OTHER = { tapestryKey: 'other-concept-key', name: 'gadget' };
  await dragPage({ select: ['Cats'], answers: { moves: hold(), move: refusedWith(422, 'leaves-concept', { input: 'to', other: OTHER }) } }, 'WD11 (while the read goes)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD11');
    await d.over(on(p, 'Birds'), { alt: true });
    await d.drop();
    if (!bodyIs(posts(p)[0], MOVES('Luna', 'Cats', 'Birds'))) wrong.push(`a drop while the read goes still sends the move; got ${show(posts(p).map((c) => [c.op, c.body]))}`);
    const x = panelFor(p, fill(w.CH444[0], { name: 'Luna', set: 'Cats', to: 'Birds', other: 'gadget' }), fill(w.CH134[0], { name: 'Luna', set: 'Cats' }), 'Luna', 'the graph refuses it (leaves-concept)');
    if (!x) return;
    await press(p, worded(p, fill(w.CH446[0], { name: 'Luna', to: 'Birds' }), x.box), 'CH446');
    if (!bodyIs(posts(p, 'add')[0], ADDS('Luna', 'Birds'))) wrong.push(`"${fill(w.CH446[0], { name: 'Luna', to: 'Birds' })}" sends the add; got ${show(posts(p).map((c) => [c.op, c.body]))}`);
    const s = said('CH431', { name: 'Luna', set: 'Birds' });
    if (!toastWith(p, s)) wrong.push(`and reads as an ordinary add, "${s}" (CH431); the toasts read ${show(toastTexts(p))}`);
  });
  await dragPage({ select: ['Cats'], answers: { move: refusedWith(422, 'not-in-from', { input: 'from' }) } }, 'WD11 (not-in-from)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD11');
    await d.over(on(p, 'Birds'), { alt: true });
    const n = workReads(p).length;
    await d.drop();
    panelFor(p, fill(w.CH442[0], { name: 'Luna', set: 'Cats' }), fill(w.CH134[0], { name: 'Luna', set: 'Cats' }), 'Luna', 'another change came first');
    if (workReads(p).length <= n) wrong.push('another change came first: the lists are read again');
  });
  assert(!wrong.length, `WD11 (${ADR} Decision 5): ${wrong.join('; ')}`);
}));

// ── WD12 (AC8) ──────────────────────────────────────────────────────────────────────────────────

test('WD12 (AC8): under 1024 px, with both cards showing, a row drags onto a set; a drag adds and takes away no tab stop, and a row is none; every string shown while one goes is a word of the words file or data', caseOf('WD12', async () => {
  const wrong = [];
  await dragPage({ narrow: true, select: ['Cats'] }, 'WD12 (narrow)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD12');
    await d.over(on(p, 'Birds'), { alt: true });
    if (line(p) !== moveLine('Luna', 'Cats')) wrong.push(`under 1024 px the line reads "${moveLine('Luna', 'Cats')}"; got "${line(p)}"`);
    await d.drop();
    if (!bodyIs(posts(p)[0], MOVES('Luna', 'Cats', 'Birds'))) wrong.push(`under 1024 px the drop moves it; got ${show(posts(p).map((c) => [c.op, c.body]))}`);
  });
  const world = changeWorld((x) => x.locks.set(`${E('Milo')}:${S('Cats')}`, ['firmware-membership', 'firmware-membership']));
  const data = new Set(['⌘', '⌥', 'pets', 'wildlife', ...[...world.sets.values()].map((s) => s.name), ...[...world.elements.values()].map((e) => e.name)]);
  await dragPage({ select: ['Cats'], world }, 'WD12', async (p, D) => {
    const stops = () => [treeCard(p), listCard(p)].flatMap((c) => visibleAll(c, isFocusable)).map((x) => accName(p.env.tree, x));
    const before = stops();
    const d = await dragRow(p, D, 'Luna', 'WD12');
    if (isFocusable(rowEl(p, 'Luna')) || rowEl(p, 'Luna').props.role) wrong.push('the row itself takes no tab stop and no role');
    for (const [name, alt] of [['Birds', false], ['Pets', false], ['Birds', true]]) {
      await d.over(on(p, name), { alt });
      if (show(stops()) !== show(before)) wrong.push(`over ${name}${alt ? ' with ⌥' : ''} the tab stops are the same; got ${show(stops())}`);
      const out = strays4(p, data);
      if (out.length) wrong.push(`over ${name}${alt ? ' with ⌥' : ''} every string is a word or data; not ${show(out)}`);
    }
    await d.esc();
    const e = await dragRow(p, D, 'Milo', 'WD12 (locked)');
    await e.over(on(p, 'Birds'), { alt: true });
    const out = strays4(p, data);
    if (out.length) wrong.push(`the locked line is words and data; not ${show(out)}`);
    await e.esc();
  });
  assert(!wrong.length, `WD12: ${wrong.join('; ')}`);
}));

// ── WD13 (AC3) ──────────────────────────────────────────────────────────────────────────────────

test('WD13 (AC3; ADR Decision 2): the drag carries the element\'s key under its own type and no text, allows copy and move and always asks for copy; {alt} is read from effectAllowed in Safari and from altKey elsewhere; with ⌘ held on a Mac no row takes it or shows the edge', caseOf('WD13', async () => {
  const wrong = [];
  const go = (o, what, body) => dragPage({ select: ['Cats'], ...o }, `WD13 (${what})`, async (p, D) => body(p, D, what));
  await go({}, 'Chrome on a Mac', async (p, D, what) => {
    const d = await dragRow(p, D, 'Luna', what);
    if (show(d.types) !== show([TYPE]) || d.data[TYPE] !== E('Luna')) wrong.push(`the drag carries ${TYPE}, the element's key, and nothing else; got ${show(d.data)}`);
    if (d.effectAllowed !== 'copyMove') wrong.push(`effectAllowed is copyMove; got ${show(d.effectAllowed)}`);
    if (d.image) wrong.push('the browser\'s own drag image is kept');
    for (const alt of [false, true]) { await d.over(on(p, 'Birds'), { alt }); if (d.dropEffect !== 'copy') wrong.push(`dropEffect is copy ${alt ? 'for a move too' : 'for an add'}; got ${show(d.dropEffect)}`); }
    if (await d.over(on(p, 'Birds'), { alt: false, meta: true })) wrong.push('with ⌘ held the browser refuses the drop');
    if (targetsNow(p).length) wrong.push('with ⌘ held no row shows the edge');
    await d.over(on(p, 'Birds'), { meta: false });
    if (!targetsNow(p).length) wrong.push('the edge comes back once ⌘ is let go');
    await d.esc();
  });
  for (const [o, what] of [[{ vendor: APPLE }, 'Safari'], [{}, 'Chrome on a Mac'], [{ platform: 'windows' }, 'Chrome on Windows'], [{ vendor: '', platform: 'windows' }, 'Firefox on Windows']]) {
    for (const [first, last] of [[false, true], [true, false]]) {
      await go(o, what, async (p, D) => {
        const d = await dragRow(p, D, 'Luna', what, { alt: first });
        await d.over(on(p, 'Birds'), { alt: first });
        await d.over(on(p, 'Birds'), { alt: last });
        const want = last ? moveLine('Luna', 'Cats') : addLine('Luna');
        if (line(p) !== want) wrong.push(`${what}, ${last ? 'the key pressed' : 'the key let go'} after the drag began: "${want}"; got "${line(p)}"`);
        await d.drop();
        if (show(posts(p).map((c) => c.kind)) !== show([last ? 'move' : 'add'])) wrong.push(`${what}, ${last ? 'the key pressed' : 'the key let go'} after the drag began: the drop ${last ? 'moves' : 'adds'}; got ${show(posts(p).map((c) => c.kind))}`);
      });
    }
  }
  assert(!wrong.length, `WD13 (${ADR} Decision 2): ${wrong.join('; ')}`);
}));

// ── WD14 (AC3) ──────────────────────────────────────────────────────────────────────────────────

test('WD14 (ADR Decision 4): in Safari a drag held within 20 px of the top or bottom of the tree\'s scroll box scrolls it, and of the window scrolls the window (window.scrollBy); Chrome scrolls by itself, so there the page does neither', caseOf('WD14', async () => {
  const wrong = [];
  for (const [vendor, what] of [[APPLE, 'Safari'], [undefined, 'Chrome']]) {
    await dragPage({ select: ['Cats'], vendor }, `WD14 (${what})`, async (p, D) => {
      p.boxFor = (el) => (has(el, 'explorer-set-scroll') && contains(treeCard(p), el) ? { top: 200, bottom: 500, left: 0, right: 350, width: 350, height: 300 } : null);
      const box = () => D.nodeOf(visibleAll(treeCard(p), (x) => has(x, 'explorer-set-scroll'))[0]);
      const d = await dragRow(p, D, 'Luna', `WD14 (${what})`);
      const step = async (find, y) => { const at = [box().scrollTop, p.scrolls.length]; for (let i = 0; i < 3; i++) await d.over(find, { y }); return { box: Math.sign(box().scrollTop - at[0]), win: Math.sign(p.scrolls.slice(at[1]).reduce((a, b) => a + b, 0)) }; };
      const want = async (find, y, v, where) => { const got = await step(find, y); const w = what === 'Safari' ? v : { box: 0, win: 0 }; if (show(got) !== show(w)) wrong.push(`${what}, ${where}: ${show(w)} (1 down, -1 up, 0 still); got ${show(got)}`); };
      await want(on(p, 'Shared'), 490, { box: 1, win: 0 }, 'the pointer 10 px over the box\'s lower edge');
      await want(on(p, 'Birds'), 350, { box: 0, win: 0 }, 'the pointer in the box\'s middle');
      await want(on(p, 'Birds'), 210, { box: -1, win: 0 }, 'the pointer 10 px under the box\'s upper edge');
      await want(null, 890, { box: 0, win: 1 }, 'the pointer 10 px over the window\'s lower edge');
      await want(null, 10, { box: 0, win: -1 }, 'the pointer 10 px under the window\'s upper edge');
      await d.esc();
      const n = p.scrolls.length;
      await D.foreign(['Files']).over(null, { y: 890 });
      if (p.scrolls.length !== n) wrong.push(`${what}: a file near the window's edge scrolls nothing`);
    });
  }
  assert(!wrong.length, `WD14 (${ADR} Decision 4): ${wrong.join('; ')}`);
}));

// ── WD15 ────────────────────────────────────────────────────────────────────────────────────────

test('WD15 (ADR Decision 2): nothing on the page changes while dragstart runs or before the timer it sets, since a change there can end the drag in Safari; then the line and the muting come', caseOf('WD15', async () => {
  const wrong = [];
  await dragPage({ select: ['Cats'] }, 'WD15', async (p, D) => {
    const drawn = () => show([strings(treeCard(p)), strings(listCard(p)), mutedNow(p), targetsNow(p)]);
    const before = drawn();
    const d = await dragRow(p, D, 'Luna', 'WD15', { holdTimers: true });
    if (drawn() !== before) wrong.push('the tree card and the list look as before the drag until a timer set by dragstart runs');
    await d.runTimers();
    if (line(p) !== addLine('Luna') || !mutedNow(p).length) wrong.push(`then the line and the muted sets show, before any dragover; got "${line(p)}", ${show(mutedNow(p))}`);
    await d.esc();
    const e = await dragRow(p, D, 'Luna', 'WD15 (a short drag)', { holdTimers: true });
    await e.esc();
    await e.runTimers();
    if (line(p) !== '' || mutedNow(p).length) wrong.push(`a drag that ends before its timer runs shows nothing after it; got "${line(p)}", ${show(mutedNow(p))}`);
  });
  assert(!wrong.length, `WD15 (${ADR} Decision 2): ${wrong.join('; ')}`);
}));

// ── WD16 ────────────────────────────────────────────────────────────────────────────────────────

test('WD16 (ADR Decisions 4 and 6): reads that come back during a drag are followed; the drag still ends when its row has left the list, ends by itself when the element is gone, and at the next press if the browser never sent dragend', caseOf('WD16', async () => {
  const wrong = [];
  const again = async (p, world, change) => { change(); world.views.clear(); p.version = (p.version || 0) + 1; await p.setSafety({ version: p.version }); };
  const locked = changeWorld();
  await dragPage({ select: ['Cats'], world: locked }, 'WD16 (a lock comes)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD16');
    await d.over(on(p, 'Birds'), { alt: true });
    if (line(p) !== moveLine('Luna', 'Cats')) wrong.push(`(sanity) the drag moves at first; the line reads "${line(p)}"`);
    await again(p, locked, () => locked.locks.set(`${E('Luna')}:${S('Cats')}`, ['firmware-membership', 'firmware-membership']));
    if (line(p) !== lockedLine(0, { name: 'Luna', set: 'Cats' })) wrong.push(`the switch moved and the reads show a lock: "${lockedLine(0, { name: 'Luna', set: 'Cats' })}"; got "${line(p)}"`);
    if (targetsNow(p).length || !mutedNow(p).includes('Birds')) wrong.push('and Birds, under the pointer, loses its edge and is muted');
    await d.drop();
    if (posts(p).length) wrong.push('and the drop there sends nothing');
  });
  const moved = changeWorld();
  await dragPage({ select: ['Cats'], world: moved }, 'WD16 (its row leaves)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD16');
    await d.over(on(p, 'Shared'), { alt: true });
    await again(p, moved, () => { moved.elements.get(E('Luna')).sets = [S('Birds')]; });
    if (elRow(p, 'Luna')) wrong.push('(sanity) Luna\'s row has left the list of Cats');
    if (line(p) !== notMovedLine('Luna')) wrong.push(`Luna is no longer in Cats, so the drag can only add: "${notMovedLine('Luna')}"; got "${line(p)}"`);
    await d.esc();
    if (line(p) !== '' || mutedNow(p).length) wrong.push(`dragend on the row that left the page still ends the drag; the line reads "${line(p)}"`);
  });
  const lost = changeWorld();
  await dragPage({ select: ['Cats'], world: lost }, 'WD16 (its element goes)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD16');
    await d.over(on(p, 'Birds'));
    const luna = lost.elements.get(E('Luna'));
    await again(p, lost, () => lost.elements.delete(E('Luna')));
    if (line(p) !== '' || mutedNow(p).length || targetsNow(p).length) wrong.push(`the element is gone from the concept, so the drag is over; the line reads "${line(p)}"`);
    if (await d.over(on(p, 'Birds'))) wrong.push('and no row takes it');
    await d.forceDrop();
    if (posts(p).length) wrong.push(`and a drop sends nothing; got ${show(posts(p).map((c) => c.body))}`);
    const e = await dragRow(p, D, 'Milo', 'WD16 (a drag whose element goes and comes back)');
    const milo = lost.elements.get(E('Milo'));
    await again(p, lost, () => lost.elements.delete(E('Milo')));
    await again(p, lost, () => { lost.elements.set(E('Milo'), milo); lost.elements.set(E('Luna'), luna); });
    if (!elRow(p, 'Milo')) wrong.push('(sanity) Milo is in the list again');
    if (line(p) !== '' || mutedNow(p).length) wrong.push(`a drag that ended so stays ended when a later read has the element again; the line reads "${line(p)}"`);
    await e.esc();
  });
  await dragPage({ select: ['Cats'] }, 'WD16 (no dragend)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD16');
    await d.over(on(p, 'Birds'));
    await D.pressDown(() => cards(p.env.tree).treeHeading);
    if (line(p) !== '' || mutedNow(p).length || targetsNow(p).length) wrong.push(`the next press anywhere ends a drag whose dragend never came; the line reads "${line(p)}"`);
    const e = await dragRow(p, D, 'Milo', 'WD16 (after a missed dragend)');
    if (line(p) !== addLine('Milo')) wrong.push(`and the next drag is its own: "${addLine('Milo')}"; got "${line(p)}"`);
    await e.esc();
  });
  await dragPage({ select: ['Cats'] }, 'WD16 (the next drag)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD16');
    await d.over(on(p, 'Birds'), { alt: true });
    if (!targetsNow(p).length) wrong.push('(sanity) Birds shows the edge');
    await d.esc();
    const e = await dragRow(p, D, 'Milo', 'WD16 (the next drag)');
    if (line(p) !== addLine('Milo') || targetsNow(p).length) wrong.push(`the next drag starts with neither the last one's ⌥ nor its row: "${addLine('Milo')}" and no edge; got "${line(p)}", ${show(targetsNow(p))}`);
    await e.esc();
  });
  const lifted = changeWorld((x) => x.locks.set(`${E('Luna')}:${S('Cats')}`, ['firmware-membership', 'firmware-membership']));
  await dragPage({ select: ['Cats'], world: lifted }, 'WD16 (a lock lifts)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD16');
    await d.over(on(p, 'Birds'), { alt: true });
    if (line(p) !== lockedLine(0, { name: 'Luna', set: 'Cats' })) wrong.push(`(sanity) the drag starts locked; the line reads "${line(p)}"`);
    await again(p, lifted, () => lifted.locks.clear());
    if (line(p) !== failedLine('Luna')) wrong.push(`the lock lifts, and nothing has asked where Luna can move: "${failedLine('Luna')}"; got "${line(p)}"`);
    await d.drop();
    const sent = posts(p);
    if (sent.length !== 1 || !bodyIs(sent[0], MOVES('Luna', 'Cats', 'Birds'))) wrong.push(`and the drop moves; got ${show(sent.map((c) => c.body))}`);
  });
  assert(!wrong.length, `WD16 (${ADR} Decisions 4 and 6): ${wrong.join('; ')}`);
}));

// ── WD17 ────────────────────────────────────────────────────────────────────────────────────────

test('WD17 (AC1, AC5, AC6; ADR Decisions 1 and 4): the styles, read against the rendered page: a grab cursor on the rows that drag and no other; a muted row\'s name and count in --text-muted; the edge dashed in --text-link inside the row; the line in --text-body on --surface-muted; the hidden lines hidden', caseOf('WD17', async () => {
  const wrong = [];
  const rules = cssRules(fs.readFileSync(CSS, 'utf8'));
  /** The value a property gets on an element from the rules that match it, the last one winning; null when none does. */
  const valueOf = (p, el, prop) => {
    const path = (pathTo(p.env.tree, el) || []).filter((x) => x.type !== '#root');
    let v = null;
    for (const r of rules) {
      if (r.media || !splitTop(r.sel).some((s) => !/::?(hover|focus|active|before|after|disabled|-webkit)/.test(s) && matches(path, s, splitTop) === true)) continue;
      for (const [k, x] of declsOf(r.body)) if (k === prop) v = x.replace(/\s+/g, ' ');
    }
    return v;
  };
  const world = changeWorld();
  await dragPage({ world }, 'WD17', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD17');
    if (valueOf(p, rowEl(p, 'Luna'), 'cursor') !== 'grab') wrong.push(`Luna's row, which drags, has the grab cursor; got ${show(valueOf(p, rowEl(p, 'Luna'), 'cursor'))}`);
    if (valueOf(p, rowEl(p, 'Every'), 'cursor') === 'grab') wrong.push('Every\'s row, which doesn\'t, has none');
    await d.over(on(p, 'Birds'));
    const wild = setAt(p, 'Wild').li;
    const birds = setAt(p, 'Birds').li;
    for (const cls of ['explorer-set-row-name', 'explorer-set-count']) {
      const of = (li) => visibleAll(li, (x) => has(x, cls))[0];
      if (valueOf(p, of(wild), 'color') !== 'var(--text-muted)') wrong.push(`a muted row's ${cls === 'explorer-set-count' ? 'count' : 'name'} is in --text-muted; got ${show(valueOf(p, of(wild), 'color'))}`);
      if (valueOf(p, of(birds), 'color') === 'var(--text-muted)') wrong.push(`Birds, not muted, keeps its ${cls === 'explorer-set-count' ? 'count' : 'name'}'s color`);
    }
    const edge = valueOf(p, birds, 'outline') || '';
    if (!['dashed', 'var(--line-2)', 'var(--text-link)'].every((x) => edge.split(' ').includes(x))) wrong.push(`the row under the pointer has outline: var(--line-2) dashed var(--text-link); got ${show(edge)}`);
    const off = String(valueOf(p, birds, 'outline-offset') || '');
    if (!/^calc\(\s*(-1\s*\*\s*var\(--[\w-]+\)|var\(--[\w-]+\)\s*\*\s*-1)\s*\)$/.test(off) && !(pxOfToken(off) < 0)) wrong.push(`the edge is drawn inside the row, by a negative outline-offset; got ${show(off)}`);
    if (valueOf(p, wild, 'outline')) wrong.push('no other row has it');
    const region = statusIn(p.env.tree)[0];
    const near = [...(pathTo(treeCard(p), region) || []).slice(1), ...all(region, isNode)];
    const some = (prop, ok2) => near.some((x) => { const v = valueOf(p, x, prop); return v !== null && ok2(v); });
    if (!some('background', (v) => v === 'var(--surface-muted)') && !some('background-color', (v) => v === 'var(--surface-muted)')) wrong.push('the line stands on --surface-muted');
    if (!some('color', (v) => v === 'var(--text-body)')) wrong.push('the line is in --text-body');
    if (some('color', (v) => v === 'var(--text-muted)')) wrong.push('no muted text on that surface');
    if (!some('border-radius', (v) => v === 'var(--radius-lg)')) wrong.push('its corners are --radius-lg');
    if (!some('padding', (v) => v === 'var(--space-2) var(--space-3)')) wrong.push('it has --space-2 and --space-3 inside');
    const hidden = all(treeCard(p), (x) => isNode(x) && x.props['aria-hidden'] && flat(H.text(x)) !== '' && flat(H.text(x)).includes(notMovedLine('Luna')));
    if (!hidden.length) wrong.push('(sanity) the lines this drag could show stand hidden');
    else if (!hidden.some((x) => valueOf(p, x, 'visibility') === 'hidden')) wrong.push('they take their room unseen (visibility: hidden)');
    for (const [x, what] of [[region, 'the line'], [hidden[0], 'a hidden line']]) if (x && valueOf(p, x, 'overflow-wrap') !== 'anywhere') wrong.push(`${what} breaks a long name, such as an npub, rather than run past the card (overflow-wrap: anywhere); got ${show(valueOf(p, x, 'overflow-wrap'))}`);
    await d.esc();
  });
  assert(!wrong.length, `WD17 (${ADR} Decisions 1 and 4): ${wrong.join('; ')}`);
}));

// ── WD18 ────────────────────────────────────────────────────────────────────────────────────────

test('WD18 (ADR Decision 4): a browser sends dragover many times a second: while the row and the key stay the same, nothing renders again', caseOf('WD18', async () => {
  const wrong = [];
  await dragPage({ select: ['Cats'] }, 'WD18', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD18');
    let n = 0;
    p.commitWatchers.push(() => { n += 1; });
    for (const [find, keys, what] of [[on(p, 'Birds'), { alt: false }, 'over Birds'], [on(p, 'Birds'), { alt: true }, 'over Birds with ⌥'], [null, { alt: true }, 'outside the tree with ⌥'], [on(p, 'Wild'), { alt: true }, 'over a row that takes none']]) {
      await d.over(find, keys);
      n = 0;
      for (let i = 0; i < 5; i++) await d.over(find, { y: 300 + i });
      if (n) wrong.push(`resting ${what}: no render; got ${n}`);
    }
    await d.esc();
  });
  assert(!wrong.length, `WD18 (${ADR} Decision 4): ${wrong.join('; ')}`);
}));

// ── WD19 ────────────────────────────────────────────────────────────────────────────────────────

test('WD19 (AC3, AC6; review round 1, Blocking 1): the set an element would leave may have no name: the superset\'s, or the selected set\'s own; the page stands, the line reads X84 for it, and the drop moves', caseOf('WD19', async () => {
  const wrong = [];
  const unnamed = W().X84[0];
  for (const [set, el, select] of [['Pets', 'Goldie', null], ['Cats', 'Luna', ['Cats']]]) {
    const what = set === 'Pets' ? 'the superset has no name' : 'the selected set has none';
    await dragPage({ select, world: changeWorld((x) => { x.sets.get(S(set)).name = null; }) }, `WD19 (${what})`, async (p, D) => {
      const d = await dragRow(p, D, el, `WD19 (${what})`);
      if (line(p) !== addLine(el)) wrong.push(`${what}, as the drag starts: "${addLine(el)}"; got "${line(p)}"`);
      await d.over(on(p, 'Birds'), { alt: true });
      if (line(p) !== moveLine(el, unnamed)) wrong.push(`${what}, ⌥ held: "${moveLine(el, unnamed)}"; got "${line(p)}"`);
      await d.drop();
      const sent = posts(p);
      if (sent.length !== 1 || !bodyIs(sent[0], MOVES(el, set, 'Birds'))) wrong.push(`${what}: the drop sends ${show(MOVES(el, set, 'Birds'))}; got ${show(sent.map((c) => c.body))}`);
    });
  }
  const hinted = changeWorld((x) => { x.sets.get(S('Cats')).name = null; x.locks.set(`${E('Luna')}:${S('Cats')}`, ['firmware-membership', 'firmware-membership']); });
  await dragPage({ world: hinted }, 'WD19 (a locked tag with no name)', async (p) => {
    const hint = plain(fill(W().CH450[0], { name: 'Luna', set: unnamed }));
    if (!strings(p.env.tree).some((s) => flat(s).includes(hint))) wrong.push(`a locked tag whose set has no name is on the page with its hint, "${hint}"`);
  });
  assert(!wrong.length, `WD19 (${ADR} Amendment 1): ${wrong.join('; ')}`);
}));

// ── WD20 ────────────────────────────────────────────────────────────────────────────────────────

test('WD20 (review round 1, Non-blocking 5): a drag event may name a text node or the document as its target: the row around the text takes the drop, the document takes none, and nothing throws', caseOf('WD20', async () => {
  const wrong = [];
  for (const vendor of [undefined, APPLE]) {
    const who = vendor ? 'Safari' : 'Chrome';
    await dragPage({ select: ['Cats'], ...(vendor ? { vendor } : {}) }, `WD20 (${who})`, async (p, D) => {
      const d = await dragRow(p, D, 'Luna', 'WD20');
      if (await d.over(null, { on: 'document' })) wrong.push(`${who}: the document takes no drop`);
      if (!await d.over(on(p, 'Birds'), { on: 'text' })) wrong.push(`${who}: Birds takes the drop when the event names the text in its row`);
      if (!targetsNow(p).length) wrong.push(`${who}: and Birds shows the edge`);
      await d.drop();
      const sent = posts(p);
      if (sent.length !== 1 || !bodyIs(sent[0], ADDS('Luna', 'Birds'))) wrong.push(`${who}: the drop there adds; got ${show(sent.map((c) => c.body))}`);
    });
  }
  await dragPage({ select: ['Cats'] }, 'WD20 (a drop on the document)', async (p, D) => {
    const d = await dragRow(p, D, 'Luna', 'WD20');
    await d.over(null, { on: 'document' });
    await d.forceDrop();
    if (posts(p).length || line(p) !== '') wrong.push(`a drop the browser gives the document sends nothing and ends the drag; got ${show(posts(p).map((c) => c.body))}, "${line(p)}"`);
  });
  assert(!wrong.length, `WD20 (${ADR} Decision 4): ${wrong.join('; ')}`);
}));

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}concept-sets-workspace #5: the sets workspace's drag and drop, the page in Node${NL}`);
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
