'use strict';
/**
 * The sets workspace's drag rules: which row can be dragged, what a drop on a set would do, which sets are muted, and
 * every word of the drag line (concept-sets-workspace #5, Loom A12.16.f).
 *   Story: engineering-team/stories/concept-sets-workspace/5-sets-workspace-drag-and-drop.md (AC1 to AC8)
 *   ADR:   engineering-team/decisions/concept-sets-workspace/0005-sets-workspace-drag-and-drop.md (Decisions 1 to 5)
 *   Plan:  engineering-team/stories/concept-sets-workspace/5-sets-workspace-drag-and-drop.test-plan.md (DL, DW, DM)
 *
 * Stack-free: it requires src/lib/explorerSetsWorkspace.js and src/lib/explorerWords.js. Every expected string comes
 * from product-team/guides/tapestry-explorer-design-words.md at run time. The fixture (the concept "pets", its sets, its
 * twelve elements) and the words reader are story 4's lib suite's (tapestry-explorer-sets-workspace-changes-lib.test.js,
 * whose header draws the sets).
 *
 * The functions' arguments and results, which the ADR lists in part, are pinned here:
 *   canDrag(element, selection, ctx) → true or false: ctx is story 4's, with two more: `conceptKey` (moveChoices needs
 *     it to find this concept's row in the read) and `alt`, {alt}'s word from altWord, for CH453's fourth form
 *   dragFacts(element, selection, ctx, read) → { name, from, mode, reason, adds, moves, read }
 *     read, given: null (no read), or { state: 'reading' | 'in' | 'failed', data }, data list-element-moves' answer
 *     from: { key, name } or null.  mode: 'add', 'move' or 'locked'.  adds and moves: keys, in any order (an array or a
 *     Set). `moves` means something only while mode is 'move'.  read: 'reading', 'in' or 'failed' while mode is 'move'
 *   dropKind(facts, row, alt) → 'add', 'add-not-moved', 'move' or null, row one of outlineRows'
 *   dragMuted(facts, row, alt, selected) → true or false
 *   dragLine(facts, alt, overSuperset) → [{ text, bold }]; two forms of the words are joined by one space
 *   dragLines(facts) → [those parts], every line the drag can show from these facts. No line leaves when the read is in
 *     (the line's block would shrink, and the rows would move). A reason only the read knows need not be among them
 *     before it is in: it is rare, and its longer sentence would make every other drag's block taller
 *   altHeld(event, vendor) → true or false: event { altKey, dataTransfer: { effectAllowed } }
 *   altWord(platform) → "⌥" or "Alt"
 *   edgeStep(y, top, bottom) → px to scroll: under 0 within 20 px of the top, over 0 within 20 px of the bottom, 0
 *     between and outside the box
 *   changeToast('add', outcome, ctx) reads ctx.asked: 'move' gives CH432 when the answer is `added`
 *
 *   DL0  the fixture: the forms each word has, and the rows of the outline
 *   DL1  canDrag: an add or a move offered; never for a reader, reserved-key, no places, an element with neither
 *   DL2  dragFacts' from and mode: one own set, the superset by its row and the no-set row; two sets; not directly there
 *   DL3  dragFacts' adds and moves: before, with and without the read; addRefused; the superset; a refused set
 *   DL4  a locked membership: by the elements read, by a refusal of this visit, by the read, by another concept's set;
 *        not-in-from is a failed read
 *   DL5  dropKind: the ADR's table, over every row of the outline, for each mode
 *   DL6  dragMuted: whatever takes no drop, but never a selected row
 *   DL7  dragLine: the ADR's table; the reason's words by its code; {other} bold; a name as written; a nameless element
 *   DL8  dragLines: every line the drag can show, and none leaves when the read comes in
 *   DL9  the drag and the choosers agree, over every element, selection and lock
 *   DL10 altHeld: Safari by effectAllowed, everywhere else by altKey
 *   DL11 edgeStep and altWord
 *   DL12 changeToast: CH432 for an add that was asked as a move
 *   DL13 a set, an element or another concept with no name reads X84, and nothing throws (review round 1)
 *   DW1  WORDS holds CH432 and CH453 as the words file has them, and CH401's three forms
 *   DM1  the module exports the functions, names this ADR and the WebKit bug, and requires nothing of the UI
 *
 * EXPECTED at Test Design: DL0 passes (it checks the test itself). DL1 to DL11 fail at the first missing function,
 * DL12 at the toast (CH431 for CH432), DW1 at the missing CH432, DM1 at the missing exports.
 */

const fs = require('fs');
const path = require('path');
const H = require('./tapestry-explorer-sets-workspace-changes-lib.test.js').helpers;

const { AUTHOR, EK, ELEMENTS, K, NONE, SETS, SUPERSET, el, goneOf, marked, ref, show, w, words, world } = H;
const ROOT = path.resolve(__dirname, '..');
const LIB = path.join(ROOT, 'src/lib/explorerSetsWorkspace.js');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR concept-sets-workspace/0005';
const NL = String.fromCharCode(10);
const { fill } = require(WORDS_JS);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
function lib() {
  delete require.cache[require.resolve(LIB)];
  return require(LIB);
}
function fn(name, what, decision) {
  const mod = lib();
  assert(typeof mod[name] === 'function', `${what}: explorerSetsWorkspace.js exports no function ${name} (${ADR} ${decision})`);
  return mod[name];
}

const OWN = ['Indoor', 'Outdoor', 'shared', 'Cats', 'Dogs', 'Kittens'];
const nameOfKey = (k) => Object.keys(K).find((n) => K[n] === k) || k;
const ctxOf = (over) => ({ ...H.ctxOf({}), conceptKey: K.pets, alt: '⌥', ...over });
/** Keys as sorted names, from an array or a Set; the thing itself when it is neither. */
const namesIn = (v) => (v && typeof v !== 'string' && typeof v[Symbol.iterator] === 'function' ? [...v].map(nameOfKey).sort() : v);
const sorted = (list) => list.slice().sort();
const lineText = (parts) => (Array.isArray(parts) ? parts.map((p) => (p && typeof p.text === 'string' ? p.text : `(no text: ${show(p)})`)).join('') : `(not parts: ${show(parts)})`);
const plain = (s) => String(s).split('**').join('');
/** Every row of pets' outline, each set opened. */
function outline(index) {
  const places = new Set();
  let rows = [];
  for (let i = 0; i < 6; i++) {
    rows = lib().outlineRows(index, places, '');
    rows.forEach((r) => { if (r.hasKids) places.add(r.place); });
  }
  return rows;
}
const rowNamed = (index, name) => outline(index).find((r) => (name === 'none' ? r.kind === 'none' : r.name === name));
const labelOf = (r) => (r.kind === 'none' ? 'the no-set row' : r.name);
/** list-element-moves' answer: pets' row for `from`, to the superset and pets' own sets less `without`. */
function movesData(from, { without = [], refused = null, nodeRefused = null, author = null, noRow = false } = {}) {
  const to = [{ ...ref('Pets'), superset: true }, ...OWN.map((n) => ({ ...ref(n), superset: false }))].filter((t) => t.name !== from && !without.includes(t.name));
  const row = { from: K[from], refused, author, to: refused ? [] : to };
  return {
    node: EK.Echo, refused: nodeRefused,
    concepts: nodeRefused ? [] : [{ concept: K.wildlife, superset: K.Wild, moves: [] }, { concept: K.pets, superset: K.Pets, moves: noRow ? [] : [row] }],
  };
}
const READING = { state: 'reading', data: null };
const FAILED = { state: 'failed', data: null };
const IN = (data) => ({ state: 'in', data });
const values = (name, set) => ({ name, set, alt: '⌥' });
const L453 = (i, v) => fill(w('CH453', i), v);

// ── DL0 ─────────────────────────────────────────────────────────────────────────────────────────

test('DL0: the words have the forms these cases read, and pets\' outline opens to the rows the cases name', () => {
  for (const [id, n] of [['CH401', 3], ['CH424', 3], ['CH450', 7], ['CH453', 7]]) assert(words(id).length === n, `the test reads ${n} forms of ${id} from the words file; it holds ${words(id).length}`);
  assert(words('CH431').length === 1 && words('CH432').length === 1 && words('CH433').length === 1, 'CH431, CH432 and CH433 each hold one form');
  const got = outline(world().index).map(labelOf);
  const want = ['Pets', 'the no-set row', 'Indoor', 'Cats', 'Kittens', 'Cats', 'Dogs', 'Outdoor', 'Dogs', 'shared', 'Wild', 'Foxes'];
  assert(show(got) === show(want), `the test's own fixture is wrong: the outline reads ${show(got)}, the cases read ${show(want)}`);
});

// ── DL1 ─────────────────────────────────────────────────────────────────────────────────────────

test('DL1 [AC1; ADR Decision 1]: canDrag is true where story 4 offers the row an add or a move, and false for a reader, under reserved-key, before the places are in, and for an element with neither', () => {
  const canDrag = fn('canDrag', 'DL1', 'Decision 1');
  const wrong = [];
  const want = (row, selection, over, v, what) => { const got = canDrag(row, selection, ctxOf({ ...over, selection })); if (got !== v) wrong.push(`${what}: ${v}; got ${show(got)}`); };
  want(el('Echo'), SUPERSET, {}, true, 'Echo, with sets to add to');
  want(el('Lima'), SUPERSET, {}, false, 'Lima, in every own set and not directly in the superset');
  want(el('Lima'), SETS('Cats'), {}, true, 'Lima with Cats selected: it can only move');
  want(el('Echo'), SETS('Cats'), { addRefused: 'made-elsewhere' }, true, 'every add refused, but Echo can move out of Cats');
  want(el('Echo'), SUPERSET, { addRefused: 'made-elsewhere' }, false, 'every add refused, and nothing to move it out of');
  want(el('Echo'), SETS('Cats'), { addRefused: 'reserved-key' }, false, 'under reserved-key');
  want(el('Echo'), SETS('Cats'), { writes: false }, false, 'a reader who doesn\'t write');
  want(el('Echo'), SETS('Cats'), { places: null }, false, 'before list-set-links is in');
  want(el('Lima', { Cats: [null, 'firmware-membership'] }), SETS('Cats'), {}, false, 'Lima with Cats selected and its move locked');
  assert(!wrong.length, `DL1 (${ADR} Decision 1): ${wrong.join('; ')}`);
});

// ── DL2 ─────────────────────────────────────────────────────────────────────────────────────────

test('DL2 [AC3, AC4; ADR Decision 3]: dragFacts takes `from` from the one selected set, or the superset for its row and the no-set row, only when that set holds the element directly; else the mode is add', () => {
  const dragFacts = fn('dragFacts', 'DL2', 'Decision 3');
  const wrong = [];
  const want = (name, selection, from, mode, what) => {
    const f = dragFacts(el(name), selection, ctxOf({ selection }), mode === 'move' ? READING : null);
    if (!f || show(f.from) !== show(from ? { key: K[from], name: from } : null)) wrong.push(`${what}: from ${from || 'null'}; got ${show(f && f.from)}`);
    if (!f || f.mode !== mode) wrong.push(`${what}: mode ${mode}; got ${show(f && f.mode)}`);
    if (!f || f.name !== name) wrong.push(`${what}: name ${name}; got ${show(f && f.name)}`);
  };
  want('Echo', SETS('Cats'), 'Cats', 'move', 'Echo with Cats selected');
  want('Foxtrot', SETS('Cats'), null, 'add', 'Foxtrot, in Kittens below Cats, not directly in Cats');
  want('Echo', SETS('Cats', 'Dogs'), null, 'add', 'Echo with Cats and Dogs selected');
  want('Golf', SUPERSET, 'Pets', 'move', 'Golf, directly in the superset, its row selected');
  want('Alpha', NONE, 'Pets', 'move', 'Alpha, directly in the superset, the no-set row selected');
  want('Echo', SUPERSET, null, 'add', 'Echo, not directly in the superset, its row selected');
  want('Bravo', NONE, null, 'add', 'Bravo, in no set, not even the superset');
  assert(!wrong.length, `DL2 (${ADR} Decision 3): ${wrong.join('; ')}`);
});

// ── DL3 ─────────────────────────────────────────────────────────────────────────────────────────

test('DL3 [AC2, AC3, AC5; ADR Decision 3]: adds are the own sets that don\'t hold the element directly, none when every add is refused; moves are the superset and the own sets less `from` until the read is in, then those the graph lists', () => {
  const dragFacts = fn('dragFacts', 'DL3', 'Decision 3');
  const wrong = [];
  const facts = (name, selection, over, read) => dragFacts(el(name), selection, ctxOf({ ...over, selection }), read);
  const keys = (got, want, what) => { if (show(namesIn(got)) !== show(sorted(want))) wrong.push(`${what}: ${show(sorted(want))}; got ${show(namesIn(got))}`); };
  const lacks = (name) => { const direct = ELEMENTS.find(([n]) => n === name)[1]; return OWN.filter((n) => !direct.includes(n)); };
  for (const name of ['Echo', 'Golf', 'Bravo', 'Hotel']) keys(facts(name, SUPERSET, {}, null).adds, lacks(name), `${name}'s adds`);
  keys(facts('Lima', SETS('Cats'), {}, READING).adds, [], 'Lima, in every own set: adds');
  keys(facts('Echo', SETS('Cats'), { addRefused: 'made-elsewhere' }, READING).adds, [], 'every add refused: adds');
  const all = ['Pets', ...OWN.filter((n) => n !== 'Cats')];
  keys(facts('Echo', SETS('Cats'), {}, READING).moves, all, 'while the read is out: moves');
  keys(facts('Echo', SETS('Cats'), {}, FAILED).moves, all, 'after a failed read: moves');
  keys(facts('Echo', SETS('Cats'), {}, IN(movesData('Cats'))).moves, all, 'the read lists every set: moves (Dogs, which holds Echo already, among them)');
  keys(facts('Echo', SETS('Cats'), {}, IN(movesData('Cats', { without: ['shared', 'Pets'] }))).moves, all.filter((n) => !['shared', 'Pets'].includes(n)), 'the graph leaves out shared and the superset: moves');
  keys(facts('Golf', SUPERSET, {}, READING).moves, OWN, 'Golf out of the superset: moves (never the superset itself)');
  for (const [read, state] of [[READING, 'reading'], [FAILED, 'failed'], [IN(movesData('Cats')), 'in']]) {
    const got = facts('Echo', SETS('Cats'), {}, read).read;
    if (got !== state) wrong.push(`read is ${state}; got ${show(got)}`);
  }
  assert(!wrong.length, `DL3 (${ADR} Decision 3): ${wrong.join('; ')}`);
});

// ── DL4 ─────────────────────────────────────────────────────────────────────────────────────────

test('DL4 [AC5, AC6; ADR Decisions 3 and 6]: the mode is locked when the membership refuses a move: by the elements read, by a refusal of this visit, by the read, or as another concept\'s set; not-in-from is a failed read, not a lock', () => {
  const dragFacts = fn('dragFacts', 'DL4', 'Decision 3');
  const wrong = [];
  const want = (f, mode, from, what) => {
    if (!f || f.mode !== mode) wrong.push(`${what}: mode ${mode}; got ${show(f && f.mode)}`);
    if (!f || !f.from || f.from.key !== K[from]) wrong.push(`${what}: from ${from}; got ${show(f && f.from)}`);
  };
  const go = (row, selection, over, read) => dragFacts(row, selection, ctxOf({ ...over, selection }), read);
  want(go(el('Echo', { Cats: ['firmware-membership', 'firmware-membership'] }), SETS('Cats'), {}, null), 'locked', 'Cats', 'firmware\'s lock in the elements read');
  want(go(el('Echo'), SETS('Cats'), { gone: goneOf([['Echo', 'Cats', 'move', 'author-claim']]) }, null), 'locked', 'Cats', 'a move refused on this visit');
  want(go(el('Echo'), SETS('Cats'), { gone: goneOf([['Echo', 'Cats', 'take-out', 'author-claim']]) }, READING), 'move', 'Cats', 'only the take-out refused on this visit');
  want(go(el('Hotel'), SETS('Foxes'), {}, null), 'locked', 'Foxes', 'Foxes, a set of wildlife');
  want(go(el('Golf', { Pets: [null, 'author-claim'] }), SUPERSET, {}, null), 'locked', 'Pets', 'a lock on the superset');
  want(go(el('Echo'), SETS('Cats'), {}, IN(movesData('Cats', { refused: 'author-claim', author: AUTHOR }))), 'locked', 'Cats', 'the read refuses the row');
  want(go(el('Echo'), SETS('Cats'), {}, IN(movesData('Cats', { nodeRefused: 'firmware-node' }))), 'locked', 'Cats', 'the read refuses the node');
  const notIn = go(el('Echo'), SETS('Cats'), {}, IN(movesData('Cats', { noRow: true })));
  want(notIn, 'move', 'Cats', 'no row for Cats in the read (another change came first)');
  if (!notIn || notIn.read !== 'failed') wrong.push(`no row for Cats in the read counts as a failed read; got ${show(notIn && notIn.read)}`);
  if (notIn && show(namesIn(notIn.moves)) !== show(sorted(['Pets', ...OWN.filter((n) => n !== 'Cats')]))) wrong.push(`and nothing is left out for it; moves ${show(namesIn(notIn.moves))}`);
  assert(!wrong.length, `DL4 (${ADR} Decisions 3 and 6): ${wrong.join('; ')}`);
});

// ── DL5 ─────────────────────────────────────────────────────────────────────────────────────────

/** Four drags, one for each column of the ADR's table, with the sets a drop goes to. */
function drags(dragFacts) {
  const go = (row, selection, over, read) => dragFacts(row, selection, ctxOf({ ...over, selection }), read);
  return [
    { what: 'Echo with two sets selected (add)', facts: go(el('Echo'), SETS('Cats', 'Dogs'), {}, null), selected: ['Cats', 'Dogs'], plainTo: ['Indoor', 'Outdoor', 'shared', 'Kittens'], altTo: ['Indoor', 'Outdoor', 'shared', 'Kittens'], altKind: 'add-not-moved' },
    { what: 'Echo with Cats selected (move), the graph leaving out shared', facts: go(el('Echo'), SETS('Cats'), {}, IN(movesData('Cats', { without: ['shared'] }))), selected: ['Cats'], plainTo: ['Indoor', 'Outdoor', 'shared', 'Kittens'], altTo: ['Pets', 'Indoor', 'Outdoor', 'Dogs', 'Kittens'], altKind: 'move' },
    { what: 'Echo with Cats selected (move), the superset refused', facts: go(el('Echo'), SETS('Cats'), {}, IN(movesData('Cats', { without: ['Pets'] }))), selected: ['Cats'], plainTo: ['Indoor', 'Outdoor', 'shared', 'Kittens'], altTo: ['Indoor', 'Outdoor', 'shared', 'Dogs', 'Kittens'], altKind: 'move' },
    { what: 'Golf with the superset selected (move)', facts: go(el('Golf'), SUPERSET, {}, READING), selected: ['Pets'], plainTo: ['Indoor', 'Outdoor', 'Cats', 'Dogs', 'Kittens'], altTo: OWN, altKind: 'move' },
    { what: 'Echo with Cats selected (locked)', facts: go(el('Echo', { Cats: [null, 'author-claim'] }), SETS('Cats'), {}, null), selected: ['Cats'], plainTo: ['Indoor', 'Outdoor', 'shared', 'Kittens'], altTo: [], altKind: null },
    { what: 'Lima with Cats selected (it can only move)', facts: go(el('Lima'), SETS('Cats'), {}, READING), selected: ['Cats'], plainTo: [], altTo: ['Pets', 'Indoor', 'Outdoor', 'shared', 'Dogs', 'Kittens'], altKind: 'move' },
  ];
}

test('DL5 [AC2 to AC5; ADR Decision 3\'s table]: dropKind, for every row of the outline: a plain drop adds to a set in adds; with {alt} it moves to a row in moves, or adds and says so when there is nothing to move it out of; the no-set row, another concept\'s sets and a locked membership take none', () => {
  const dropKind = fn('dropKind', 'DL5', 'Decision 3');
  const dragFacts = fn('dragFacts', 'DL5', 'Decision 3');
  const { index } = world();
  const wrong = [];
  for (const d of drags(dragFacts)) {
    for (const r of outline(index)) {
      for (const alt of [false, true]) {
        const takes = r.kind !== 'none' && (alt ? d.altTo : d.plainTo).includes(r.name);
        const want = takes ? (alt ? d.altKind : 'add') : null;
        const got = dropKind(d.facts, r, alt);
        if (got !== want) wrong.push(`${d.what}, ${alt ? 'with' : 'without'} {alt}, on ${labelOf(r)} (${r.place.split('/').map(nameOfKey).join('/')}): ${show(want)}; got ${show(got)}`);
      }
    }
  }
  assert(!wrong.length, `DL5 (${ADR} Decision 3): ${wrong.slice(0, 8).join('; ')}${wrong.length > 8 ? `; and ${wrong.length - 8} more` : ''}`);
});

// ── DL6 ─────────────────────────────────────────────────────────────────────────────────────────

test('DL6 [AC5; ADR Decision 3]: dragMuted is true for each row that takes no drop, but never for a selected row, which keeps its text on its tint', () => {
  const dragMuted = fn('dragMuted', 'DL6', 'Decision 3');
  const dragFacts = fn('dragFacts', 'DL6', 'Decision 3');
  const { index } = world();
  const wrong = [];
  for (const d of drags(dragFacts)) {
    for (const r of outline(index)) {
      for (const alt of [false, true]) {
        const selected = r.kind !== 'none' && d.selected.includes(r.name);
        const takes = r.kind !== 'none' && (alt ? d.altTo : d.plainTo).includes(r.name);
        const got = dragMuted(d.facts, r, alt, selected);
        if (got !== (!takes && !selected)) wrong.push(`${d.what}, ${alt ? 'with' : 'without'} {alt}, ${labelOf(r)}${selected ? ' (selected)' : ''}: ${!takes && !selected}; got ${show(got)}`);
      }
    }
  }
  assert(!wrong.length, `DL6 (${ADR} Decision 3): ${wrong.slice(0, 8).join('; ')}${wrong.length > 8 ? `; and ${wrong.length - 8} more` : ''}`);
});

// ── DL7 ─────────────────────────────────────────────────────────────────────────────────────────

test('DL7 [AC6; ADR Decision 3\'s table]: dragLine says what a drop will do, by the case, with CH453, CH424 and CH450; {other} is bold, and a name with "**" stays as written', () => {
  const dragLine = fn('dragLine', 'DL7', 'Decision 3');
  const dragFacts = fn('dragFacts', 'DL7', 'Decision 3');
  const wrong = [];
  const go = (row, selection, over, read) => dragFacts(row, selection, ctxOf({ ...over, selection }), read);
  const want = (facts, alt, over, text, what) => { const got = lineText(dragLine(facts, alt, over)); if (got !== text) wrong.push(`${what}: "${text}"; got "${got}"`); };
  const two = (a, b) => `${a} ${b}`;
  const v = values('Echo', 'Cats');
  const plainLine = two(L453(0, v), L453(5, v));
  const moving = go(el('Echo'), SETS('Cats'), {}, IN(movesData('Cats')));
  want(moving, false, false, plainLine, 'without {alt}: the first form, then the sixth');
  want(moving, false, true, L453(3, v), 'without {alt}, over the superset\'s row, where {alt} would move it up: the fourth form alone');
  want(moving, true, false, two(L453(1, v), L453(6, v)), '{alt} held, and the drop would move: the second form, then the seventh');
  want(moving, true, true, two(L453(1, v), L453(6, v)), 'the same over the superset\'s row');
  want(go(el('Echo'), SETS('Cats'), { alt: 'Alt' }, READING), false, true, L453(3, { ...v, alt: 'Alt' }), 'the same where {alt} is "Alt"');
  const reading = go(el('Echo'), SETS('Cats'), {}, READING);
  want(reading, true, false, fill(w('CH424', 0), v), '{alt} held while the read goes: CH424\'s first form');
  want(reading, false, false, plainLine, 'without {alt} while the read goes');
  want(reading, false, true, L453(3, v), 'without {alt}, over the superset\'s row, while the read goes');
  want(go(el('Echo'), SETS('Cats'), {}, FAILED), true, false, L453(4, v), '{alt} held after the read failed: the fifth form');
  const noSuper = go(el('Echo'), SETS('Cats'), {}, IN(movesData('Cats', { without: ['Pets'] })));
  want(noSuper, false, true, plainLine, 'over the superset\'s row when the graph refuses a move up: the first form, then the sixth');
  const adding = go(el('Echo'), SETS('Cats', 'Dogs'), {}, null);
  want(adding, true, false, two(L453(2, v), L453(5, v)), '{alt} held with two sets selected: the third form, then the sixth');
  want(adding, false, true, plainLine, 'over the superset\'s row with nothing to move it out of: the first form, then the sixth');
  const golf = go(el('Golf'), SUPERSET, {}, IN(movesData('Pets')));
  want(golf, false, true, two(L453(0, values('Golf', 'Pets')), L453(5, values('Golf', 'Pets'))), 'over the superset\'s row when it is the selected set');
  want(golf, true, false, two(L453(1, values('Golf', 'Pets')), L453(6, values('Golf', 'Pets'))), '{alt} held on an element of the superset: {set} is the superset');
  for (const [code, i] of [['firmware-membership', 0], ['author-claim', 1], ['properties-set', 3], ['some-new-code', 6]]) {
    const reason = plain(fill(w('CH450', i), v));
    want(go(el('Echo', { Cats: [null, code] }), SETS('Cats'), {}, null), true, false, two(reason, L453(6, v)), `{alt} held on a membership locked by ${code}: CH450's form ${i + 1}, then the seventh form`);
    want(go(el('Echo'), SETS('Cats'), { gone: goneOf([['Echo', 'Cats', 'move', code]]) }, null), true, false, two(reason, L453(6, v)), `the same after a move refused on this visit (${code})`);
    want(go(el('Echo'), SETS('Cats'), {}, IN(movesData('Cats', { refused: code }))), true, false, two(reason, L453(6, v)), `the same when only the read refuses it (${code})`);
    want(go(el('Echo', { Cats: [null, code] }), SETS('Cats'), {}, null), false, true, plainLine, `without {alt} the locked drag (${code}) reads the first form, then the sixth, over the superset's row too`);
  }
  const foxes = go(el('Hotel'), SETS('Foxes'), {}, null);
  const fv = { ...values('Hotel', 'Foxes'), other: 'wildlife' };
  const got = dragLine(foxes, true, false);
  const other = marked(got);
  if (other !== two(fill(w('CH450', 4), fv), L453(6, fv))) wrong.push(`{alt} held with Foxes, a set of wildlife, selected: "${two(fill(w('CH450', 4), fv), L453(6, fv))}", {other} bold; got "${other}"`);
  const odd = { ...el('Echo'), name: 'Ec**ho `x`' };
  const oddLine = lineText(dragLine(go(odd, SETS('Cats'), {}, null), false, false));
  if (!oddLine.includes('Ec**ho `x`')) wrong.push(`a name is shown as written, marks and all: "Ec**ho \`x\`"; got "${oddLine}"`);
  const nameless = { ...el('Echo'), name: null };
  let said;
  try { said = lineText(dragLine(go(nameless, SETS('Cats'), {}, null), false, false)); } catch (err) { said = `(threw: ${err.message})`; }
  const unnamed = require(WORDS_JS).WORDS.X84;
  if (said !== two(L453(0, { name: unnamed }), L453(5, {}))) wrong.push(`an element with no name reads "${unnamed}" (X84), as its row does; got "${said}"`);
  assert(!wrong.length, `DL7 (${ADR} Decision 3): ${wrong.join('; ')}`);
});

// ── DL8 ─────────────────────────────────────────────────────────────────────────────────────────

test('DL8 [AC6; ADR Decisions 3 and 4]: dragLines gives every line the drag can show, so the line\'s block can be as high as the tallest from the start, and no line leaves when the read is in', () => {
  const dragLines = fn('dragLines', 'DL8', 'Decision 3');
  const dragLine = fn('dragLine', 'DL8', 'Decision 3');
  const dragFacts = fn('dragFacts', 'DL8', 'Decision 3');
  const wrong = [];
  const go = (row, selection, read) => dragFacts(row, selection, ctxOf({ selection }), read);
  const texts = (facts) => { const got = dragLines(facts); return Array.isArray(got) ? got.map(lineText) : [`(not a list: ${show(got)})`]; };
  const reads = [READING, FAILED, IN(movesData('Cats'))].map((r) => go(el('Echo'), SETS('Cats'), r));
  const reach = new Set(reads.flatMap((f) => [[false, false], [false, true], [true, false], [true, true]].map(([a, o]) => lineText(dragLine(f, a, o)))));
  if (reach.size !== 5) wrong.push(`(sanity) a drag that could move can show five lines; the test found ${reach.size}`);
  for (const f of reads) {
    const have = texts(f);
    const missing = [...reach].filter((t) => !have.includes(t));
    if (missing.length) wrong.push(`a drag that could move, its read ${f && f.read}: dragLines holds every line it can show; it lacks ${show(missing)}`);
  }
  const before = texts(reads[0]);
  const after = texts(go(el('Echo'), SETS('Cats'), IN(movesData('Cats', { without: ['Pets', 'shared'] }))));
  const left = before.filter((t) => !after.includes(t));
  if (left.length) wrong.push(`once the read is in, leaving out the superset, no line leaves (the block would shrink under the pointer); ${show(left)} did`);
  for (const [f, what] of [[go(el('Echo'), SETS('Cats', 'Dogs'), null), 'a drag that can only add'], [go(el('Echo', { Cats: [null, 'author-claim'] }), SETS('Cats'), null), 'a locked drag'], [go(el('Golf'), SUPERSET, READING), 'a drag out of the superset']]) {
    const have = texts(f);
    const missing = [[false, false], [false, true], [true, false]].map(([a, o]) => lineText(dragLine(f, a, o))).filter((t) => !have.includes(t));
    if (missing.length) wrong.push(`${what}: dragLines holds every line it can show; it lacks ${show(missing)}`);
  }
  assert(!wrong.length, `DL8 (${ADR} Decisions 3 and 4): ${wrong.join('; ')}`);
});

// ── DL9 ─────────────────────────────────────────────────────────────────────────────────────────

test('DL9 [AC8; ADR Decision 3]: the drag and the choosers agree over every element, selection and lock: a move for one is a move for the other, a drop adds where "Add to a set…" would, and canDrag is one or the other', () => {
  const dragFacts = fn('dragFacts', 'DL9', 'Decision 3');
  const canDrag = fn('canDrag', 'DL9', 'Decision 1');
  const { rowControls, addChoices } = lib();
  const wrong = [];
  let moves = 0;
  let locked = 0;
  const selections = [['the superset', SUPERSET], ['the no-set row', NONE], ...[...OWN, 'Foxes', 'Wild'].map((n) => [n, SETS(n)]), ['Cats and Dogs', SETS('Cats', 'Dogs')]];
  for (const [name, sets] of ELEMENTS) {
    for (const [label, selection] of selections) {
      for (const lock of [null, 'author-claim']) {
        for (const addRefused of [null, 'made-elsewhere']) {
          const row = el(name, lock ? Object.fromEntries(sets.map((s) => [s, [null, lock]])) : {});
          const ctx = ctxOf({ selection, addRefused });
          const rc = rowControls(row, selection, ctx);
          const f = dragFacts(row, selection, ctx, null);
          const what = `${name}, ${label} selected${lock ? ', every move locked' : ''}${addRefused ? ', every add refused' : ''}`;
          if ((f.mode === 'move') !== !!rc.move) wrong.push(`${what}: the chooser ${rc.move ? 'offers' : 'offers no'} move, the drag's mode is ${f.mode}`);
          if (rc.move) { moves += 1; if (!f.from || f.from.key !== rc.move.from) wrong.push(`${what}: both leave ${nameOfKey(rc.move.from)}; the drag leaves ${show(f.from)}`); }
          if (f.mode === 'locked') locked += 1;
          const adds = rc.add ? addChoices(row, ctx.index, ctx.places).map((r) => r.name).sort() : [];
          if (show(namesIn(f.adds)) !== show(adds)) wrong.push(`${what}: the add chooser lists ${show(adds)}, the drag adds to ${show(namesIn(f.adds))}`);
          if (canDrag(row, selection, ctx) !== !!(rc.add || rc.move)) wrong.push(`${what}: canDrag is ${!!(rc.add || rc.move)}`);
        }
      }
    }
  }
  if (!moves || !locked) wrong.push(`(sanity) the cases hold moves and locks; got ${moves} and ${locked}`);
  assert(!wrong.length, `DL9 (${ADR} Decisions 1 and 3): ${wrong.slice(0, 6).join('; ')}${wrong.length > 6 ? `; and ${wrong.length - 6} more` : ''}`);
});

// ── DL10 ────────────────────────────────────────────────────────────────────────────────────────

test('DL10 [AC3; ADR Decision 2]: altHeld reads effectAllowed in Safari, whose altKey is wrong during a drag, and altKey everywhere else', () => {
  const altHeld = fn('altHeld', 'DL10', 'Decision 2');
  const wrong = [];
  const e = (altKey, effectAllowed) => ({ altKey, dataTransfer: { effectAllowed } });
  const APPLE = 'Apple Computer, Inc.';
  for (const [vendor, altKey, effect, want, what] of [
    [APPLE, false, 'copy', true, 'Safari, {alt} pressed after the drag began: altKey still false'],
    [APPLE, true, 'copyMove', false, 'Safari, {alt} let go during the drag: altKey still true'],
    [APPLE, true, 'copy', true, 'Safari, {alt} held'],
    [APPLE, false, 'copyMove', false, 'Safari, no {alt}'],
    [APPLE, false, 'move', false, 'Safari with ⌘ held'],
    ['Google Inc.', true, 'copyMove', true, 'Chrome on Windows, {alt} held'],
    ['Google Inc.', true, 'copy', true, 'Chrome on a Mac, {alt} held'],
    ['Google Inc.', false, 'copy', false, 'Chrome, a drag narrowed to copy by something else'],
    ['', true, 'copyMove', true, 'Firefox, whose vendor is empty, {alt} held'],
    ['', false, 'copyMove', false, 'Firefox, no {alt}'],
    [undefined, true, 'copyMove', true, 'no vendor at all, {alt} held'],
  ]) {
    const got = altHeld(e(altKey, effect), vendor);
    if (got !== want) wrong.push(`${what}: ${want}; got ${show(got)}`);
  }
  assert(!wrong.length, `DL10 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

// ── DL11 ────────────────────────────────────────────────────────────────────────────────────────

test('DL11 [AC1, AC3; ADR Decision 4, Implementation notes]: edgeStep scrolls up within 20 px of a box\'s top and down within 20 px of its bottom, and nowhere else; altWord is "⌥" on a Mac and "Alt" elsewhere', () => {
  const edgeStep = fn('edgeStep', 'DL11', 'Decision 4');
  const altWord = fn('altWord', 'DL11', 'Implementation notes');
  const wrong = [];
  const sign = (n) => (typeof n === 'number' && Number.isFinite(n) ? Math.sign(n) : n);
  for (const [y, want, what] of [[101, -1, 'just under the top'], [119, -1, '19 px under the top'], [121, 0, '21 px under the top'], [250, 0, 'the middle'], [379, 0, '21 px over the bottom'], [381, 1, '19 px over the bottom'], [399, 1, 'just over the bottom'], [60, 0, 'above the box'], [440, 0, 'below the box']]) {
    const got = sign(edgeStep(y, 100, 400));
    if (got !== want) wrong.push(`${what} (${y} in 100 to 400): ${want < 0 ? 'up' : want > 0 ? 'down' : 'no step'}; got ${show(edgeStep(y, 100, 400))}`);
  }
  const m = fs.readFileSync(WORDS_MD, 'utf8').match(/\{alt\} is "([^"]+)" on a Mac and "([^"]+)" elsewhere/);
  assert(m, 'the words file says what {alt} is on a Mac and elsewhere (section 4.9\'s preamble)');
  for (const [platform, want] of [['MacIntel', m[1]], ['macOS', m[1]], ['Win32', m[2]], ['Windows', m[2]], ['Linux x86_64', m[2]], ['', m[2]]]) {
    if (altWord(platform) !== want) wrong.push(`altWord(${show(platform)}) is "${want}"; got ${show(altWord(platform))}`);
  }
  assert(!wrong.length, `DL11 (${ADR} Decision 4): ${wrong.join('; ')}`);
});

// ── DL12 ────────────────────────────────────────────────────────────────────────────────────────

test('DL12 [AC4; ADR Decision 5]: an add that was asked as a move toasts CH432 with "See the change"; the same add from a chooser CH431; a set that already held it CH433 either way', () => {
  const { changeToast } = lib();
  const wrong = [];
  const toast = (outcome, asked) => { const t = changeToast('add', { data: { outcome } }, { name: 'Echo', set: 'Indoor', ...(asked ? { asked } : {}) }); return { said: fill(t.template, { name: t.name, ...t.values }), runs: marked(t.runs), see: t.see }; };
  const v = { name: 'Echo', set: 'Indoor' };
  for (const [outcome, asked, id, see] of [['added', 'move', 'CH432', true], ['added', undefined, 'CH431', true], ['already-element', 'move', 'CH433', false], ['already-element', undefined, 'CH433', false]]) {
    const got = toast(outcome, asked);
    const want = fill(w(id), v);
    if (got.said !== want || got.runs !== want || got.see !== see) wrong.push(`${outcome}${asked ? ', asked as a move' : ''}: "${want}" (${id}), ${see ? 'with' : 'without'} "See the change"; got ${show(got)}`);
  }
  assert(!wrong.length, `DL12 (${ADR} Decision 5): ${wrong.join('; ')}`);
});

// ── DL13 ────────────────────────────────────────────────────────────────────────────────────────

test('DL13 [AC3, AC6; review round 1, Blocking 1 and Non-blocking 6]: a set, an element or another concept with no name reads X84 wherever the drag, a chooser\'s label or a tag\'s hint names it, and nothing throws', () => {
  const M = lib();
  const unnamed = require(WORDS_JS).WORDS.X84;
  const wrong = [];
  const { rows, links, places } = world();
  const bare = rows.map((r) => ({ ...r, name: null, inside: r.inside.map((h) => ({ ...h, name: null })) }));
  const index = M.indexSets(bare, links.map((l) => ({ ...l, supersetOf: l.supersetOf.map((c) => ({ ...c, name: null })) })), K.pets);
  const row = (name, lock, own) => ({ ...el(name, Object.fromEntries(ELEMENTS.find(([n]) => n === name)[1].map((s) => [s, [lock, lock]]))), name: own ? name : null });
  const noNames = (e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, name: null })) });
  const ctx = (selection) => ctxOf({ index, places, selection });
  const said = (what, make) => { try { return make(); } catch (err) { wrong.push(`${what}: threw "${err.message}"`); return null; } };
  const want = (got, text, what) => { if (got !== null && got !== text) wrong.push(`${what}: "${text}"; got "${got}"`); };
  const v = (name, set) => ({ name, set, alt: '⌥' });

  const golf = noNames(row('Golf', null, true));
  want(said('a drag out of a superset with no name', () => lineText(M.dragLine(M.dragFacts(golf, SUPERSET, ctx(SUPERSET), IN(movesData('Pets'))), true, false))), `${L453(1, v('Golf', unnamed))} ${L453(6, v('Golf', unnamed))}`, 'a drag out of a superset with no name, {alt} held');
  const echo = noNames(row('Echo', null, true));
  want(said('a selected set with no name: its move\'s label', () => M.rowControls(echo, SETS('Cats'), ctx(SETS('Cats'))).move.label), fill(w('CH421', 0), { set: unnamed }), 'a selected set with no name: its move\'s label');
  want(said('a drag out of a selected set with no name', () => lineText(M.dragLine(M.dragFacts(echo, SETS('Cats'), ctx(SETS('Cats')), IN(movesData('Cats'))), true, false))), `${L453(1, v('Echo', unnamed))} ${L453(6, v('Echo', unnamed))}`, 'a drag out of a selected set with no name, {alt} held');
  const hotel = noNames(row('Hotel', null, true));
  const others = { name: 'Hotel', set: unnamed, other: unnamed };
  want(said('a set of a concept with no name: the locked line', () => lineText(M.dragLine(M.dragFacts(hotel, SETS('Foxes'), ctx(SETS('Foxes')), null), true, false))), `${plain(fill(w('CH450', 4), others))} ${L453(6, others)}`, 'a set of a concept with no name: the locked line');
  want(said('its tag\'s hint', () => lineText(M.tagHintParts(hotel, hotel.sets[0], ctx(SUPERSET)))), plain(fill(w('CH450', 4), others)), 'its tag\'s hint');
  const lockedEcho = noNames(row('Echo', 'firmware-membership', false));
  want(said('a locked tag of a set with no name, on an element with none', () => lineText(M.tagHintParts(lockedEcho, lockedEcho.sets[0], ctx(SUPERSET)))), plain(fill(w('CH450', 0), { name: unnamed, set: unnamed })), 'a locked tag of a set with no name, on an element with none');

  // Every element, selection, lock and read, with nothing named.
  const selections = [SUPERSET, NONE, ...[...OWN, 'Foxes', 'Wild'].map((n) => SETS(n)), SETS('Cats', 'Dogs')];
  for (const [name] of ELEMENTS) {
    for (const selection of selections) {
      for (const lock of [null, 'firmware-membership', 'author-claim', 'some-new-code']) {
        const e = noNames(row(name, lock, false));
        const c = ctx(selection);
        const what = `${name}, ${show(selection.keys.map(nameOfKey))} selected, lock ${lock}`;
        said(what, () => {
          M.rowControls(e, selection, c);
          M.lockLine([e], c);
          for (const s of e.sets) { M.tagControls(e, s, c); M.tagHintParts(e, s, c); }
          for (const read of [null, READING, FAILED, ...selection.keys.map((k) => IN(movesData(nameOfKey(k)))), ...selection.keys.map((k) => IN(movesData(nameOfKey(k), { refused: 'author-claim' })))]) {
            const f = M.dragFacts(e, selection, c, read);
            for (const parts of [...M.dragLines(f), ...[[false, false], [false, true], [true, false], [true, true]].map(([a, o]) => M.dragLine(f, a, o))]) {
              if (/null|undefined|\{/.test(lineText(parts))) throw new Error(`a line reads "${lineText(parts)}"`);
            }
          }
        });
      }
    }
  }
  assert(!wrong.length, `DL13 (${ADR} Decision 3, Amendment 1): ${wrong.slice(0, 8).join('; ')}${wrong.length > 8 ? `; and ${wrong.length - 8} more` : ''}`);
});

// ── DW1, DM1 ────────────────────────────────────────────────────────────────────────────────────

test('DW1 [AC8; ADR Implementation notes]: WORDS holds CH432, CH453 as its seven forms and CH401\'s three, each equal to the words file\'s', () => {
  delete require.cache[require.resolve(WORDS_JS)];
  const { WORDS } = require(WORDS_JS);
  const wrong = [];
  for (const id of ['CH401', 'CH432', 'CH453']) {
    const q = words(id);
    const want = q.length === 1 ? q[0] : q;
    if (show(WORDS[id]) !== show(want)) wrong.push(`${id}: ${WORDS[id] === undefined ? 'missing' : show(WORDS[id])}, want ${show(want)}`);
  }
  assert(!wrong.length, `DW1: src/lib/explorerWords.js (${ADR}): ${wrong.join('; ')}`);
});

test('DM1 [ADR Implementation notes]: explorerSetsWorkspace.js exports the drag\'s functions, names this ADR and the WebKit bug altHeld works around, and still requires nothing of the UI', () => {
  const NEW = ['canDrag', 'dragFacts', 'dropKind', 'dragMuted', 'dragLine', 'dragLines', 'altHeld', 'altWord', 'edgeStep'];
  const mod = lib();
  const src = fs.readFileSync(LIB, 'utf8');
  const wrong = NEW.filter((n) => typeof mod[n] !== 'function').map((n) => `exports ${n}`);
  if (!src.includes(ADR)) wrong.push(`names ${ADR}`);
  if (!/202418/.test(src)) wrong.push('names WebKit bug 202418, so the workaround can go when it is fixed (ADR Consequences)');
  const bad = [...src.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]).filter((r) => !/^\.\/[\w.-]+$/.test(r));
  if (bad.length) wrong.push(`requires only modules beside it in src/lib; got ${show(bad)}`);
  if (/\bfrom\s+['"]react|\bdocument\.|\bwindow\.|\bnavigator\./.test(src)) wrong.push('touches no React, document, window or navigator');
  assert(!wrong.length, `DM1 (${ADR}): ${wrong.join('; ')}`);
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}concept-sets-workspace #5: the sets workspace's drag rules${NL}`);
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
