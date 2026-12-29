'use strict';
/**
 * The sets workspace's change rules: which control shows, what each chooser lists, whether a take-out asks first, and
 * every word of the line, the card, the toasts, the panels, the hints and the lock line (concept-sets-workspace #4,
 * Loom A12.16.e).
 *   Story: engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.md (AC1 to AC8)
 *   ADR:   engineering-team/decisions/concept-sets-workspace/0004-sets-workspace-changes.md (Decisions 1 and 5 to 9,
 *          Amendment 1)
 *   Plan:  engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.test-plan.md (CL, CW, CM)
 *
 * Stack-free: it requires src/lib/explorerSetsWorkspace.js, src/lib/explorerChange.js (setPlaces, for the fixture's
 * places, as the workspace works them out) and src/lib/explorerConcept.js (byName), and reads src/lib/explorerWords.js
 * and the words file. Every expected string comes from product-team/guides/tapestry-explorer-design-words.md at run
 * time, filled with explorerWords.fill.
 *
 * The fixture is story 3's lib fixture: the concept "pets", whose superset is Pets:
 *   Pets ─▶ Indoor, Outdoor, shared, Wild      (shared also sits inside Garden, a set outside the walk)
 *   Indoor ─▶ Cats, Dogs      Outdoor ─▶ Dogs  (Dogs has two parents)
 *   Cats ─▶ Kittens ─▶ Cats                    (a loop)
 *   Wild ─▶ Foxes                              (Wild is the superset of the concept wildlife)
 * The concept's own sets (setPlaces) are Indoor, Outdoor, shared, Cats, Dogs and Kittens. Wild and Foxes are
 * wildlife's.
 *
 * The functions' arguments and results, which the ADR lists by name only, are pinned here:
 *   setOwner(index, places, key) → { mine: true } | { other: { tapestryKey, name } } | {}
 *   tagControls(element, set, ctx) → { takeOut, hint }: hint the filled CH450 sentences, the words' bold marks as
 *     written, joined by one space, or null
 *   tagHintParts(element, set, ctx) → the same sentences as parts, [{ text, bold }], or [] with no hint
 *   rowControls(element, selection, ctx) → { add, move }: move null, or { from, label }, label CH421 filled
 *     where `element` is a list-elements row, `set` one of its `sets` entries, `selection` story 3's { kind, keys }, and
 *     ctx { writes, places, index, gone, selection, addRefused, conceptName }. `gone` is a Map from
 *     "{element}:{set}:take-out" or "{element}:{set}:move" to the refusal code that hid that control (Decision 7).
 *   addChoices(element, index, places) → [{ tapestryKey, name }], A to Z
 *   moveChoices(data, conceptKey, from) → { refused, rows }: data list-element-moves' answer; rows [{ tapestryKey, name,
 *     superset }], the superset first, then A to Z, less `from`; refused the code that refuses the move, else null
 *   takeOutPlan(data, { set, concept }) → { step: 'send' | 'confirm' | 'already', ... }: data the dry run's answer
 *   runsOf(template, values) → [{ text, bold, mono }]: the template's ** and backticks read as marks, each value put in
 *     as written (a string), or as the runs it is (an array of runs), bold or mono where its slot is (review round 1 of
 *     story 4, non-blocking 7)
 *   takeOutRows(plan, index, conceptName) → [runs]: the card's list, each row runs, at most 11 rows
 *   valuesLine(plan, name, conceptName) → CH428 as runs, each field mono, or null
 *   changeToast(kind, outcome, ctx) → { template, name, values, runs, see, closeLabel }: kind add, move or take-out;
 *     outcome answerOf's { kind: 'done', data }; ctx { name, set, to, conceptName, conceptKey, index }. The toast reads
 *     fill(template, { name, ...values }), and `runs` is that toast as runs, every name as written; `see` says whether
 *     "See the change" follows; closeLabel CH240 filled for the answers that changed nothing
 *   refusalPanel(kind, outcome, ctx) → { title, sentence, runs, ways, hideControl, reread, lock }: runs the sentence as
 *     runs, every name as written; outcome answerOf's (with
 *     useChange's lock); ctx { name, set, to, conceptName, author }; ways [{ label, ... }] with label filled; CH447's
 *     {set} the set the refusal's input names (to: the chosen set; else the set it leaves); lock null,
 *     or { cameOn } for firmware-membership, cameOn CH340 when the change was sent while the page read safety off
 *   lockLine(result, ctx) → { firmware, anyLocked }
 *   noAddLine(addRefused, conceptName) → CH452 filled, or null
 *   changingLine(kind, { name, set, to }) → CH422 filled
 *   focusAfter({ control, row }) → 'control' | 'name' | 'title'
 *
 *   CL0  the fixture holds what this header says, and the words file the forms the cases read
 *   CL1  setOwner: own sets and the superset are mine; a set at or below another concept's superset is that concept's;
 *        a core or unknown set, or no places yet, is {}; a loop above a set outside the walk ends
 *   CL2  addChoices: the concept's own sets that don't hold the element directly, A to Z; never the superset or
 *        another concept's set
 *   CL3  rowControls' add: shown only for a writer, with places in, addRefused null and a set to add to
 *   CL4  rowControls' move: one own set selected that holds the element directly, or the superset's or the no-set row
 *        with the superset holding it directly; none for a move lock, a gone move, two sets, another concept's set
 *   CL5  tagControls: the × on the concept's own sets with no take-out lock; CH450 by reason, the move's sentence only
 *        while its set is selected alone and its reason differs; another concept's set; gone; reserved-key
 *   CL6  tagHintParts: the same sentences as parts, {other} bold; a name that holds "**" stays as written
 *   CL7  moveChoices: this concept's row for from, less from, the superset first then A to Z; a refused row; the node
 *        refused; no row for from
 *   CL8  takeOutPlan: send with one link from the tag's set and no concept left; confirm otherwise; already-removed
 *   CL9  takeOutRows: the other sets A to Z, then the concept; past 10 rows, the first 10 and CH57
 *   CL10 valuesLine: CH428 by the number of fields besides name and slug; nothing for none or another concept's section
 *   CL11 changeToast: CH431, CH433, CH132, CH133, CH434's three forms with CH238, CH435; See the change; CH240
 *   CL12 refusalPanel: the guide's table "Refused", row by row, with Amendment 1's other
 *   CL13 lockLine: the firmware count over the whole result; anyLocked while a tag says why it has no ×; none under
 *        reserved-key
 *   CL14 noAddLine, changingLine and focusAfter
 *   CW1  WORDS holds CH420 to CH452 but CH432 as the words file has them (CH432 and CH453 came with story 5, whose
 *        DW1 in tapestry-explorer-sets-workspace-drag-lib.test.js holds them)
 *   CM1  the module exports Decision 1's to 9's functions, names this ADR, and requires nothing of the UI
 *   CL15 (review round 1, non-blocking 7) runsOf; the card's rows, its values line, the toast and the panel as runs,
 *        every name as written though it holds "**" or a backtick
 *   CL16 (review round 2, non-blocking 1) refusalPanel's titleRuns: CH436's two forms and CH134 as runs, the names as
 *        written; title stays their string
 *
 * EXPECTED at Test Design: CL1 to CL14 fail at the first missing function (setOwner, addChoices, …); CW1 at the
 * missing CH420; CM1 at the missing exports and the ADR's name.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB = path.join(ROOT, 'src/lib/explorerSetsWorkspace.js');
const CHANGE = path.join(ROOT, 'src/lib/explorerChange.js');
const CONCEPT = path.join(ROOT, 'src/lib/explorerConcept.js');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR concept-sets-workspace/0004';
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function lib() {
  delete require.cache[require.resolve(LIB)];
  return require(LIB);
}
function fn(name, what, decision) {
  const mod = lib();
  assert(typeof mod[name] === 'function', `${what}: explorerSetsWorkspace.js exports no function ${name} (${ADR} ${decision})`);
  return mod[name];
}
const { fill } = require(WORDS_JS);
const { byName } = require(CONCEPT);
const { setPlaces } = require(CHANGE);

// ── the words file, read at run time ──────────────────────────────────────────────────────────────────────────────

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
  assert(q.length, `the words file's row ${id} holds no quoted string`);
  return q;
}
const w = (id, i = 0) => words(id)[i];
const mono = (f) => `\`${f}\``;
const joinAnd = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);
/** Runs written back with their marks, as the words file writes them: a bold run in **, a mono run in backticks; null
 *  for null. A string stays itself, so a case reads a function that still answers a string. */
const marked = (runs) => {
  if (runs === null || runs === undefined || typeof runs === 'string') return runs === undefined ? null : runs;
  if (!Array.isArray(runs)) return `(not runs: ${JSON.stringify(runs)})`;
  return runs.map((r) => { const t = r.mono ? `\`${r.text}\`` : r.text; return r.bold ? `**${t}**` : t; }).join('');
};

// ── the fixture (story 3's lib fixture) ──────────────────────────────────────────────────────────────────────────

const uuid = (n) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const NAMES = ['pets', 'Pets', 'Indoor', 'Outdoor', 'shared', 'Wild', 'Cats', 'Dogs', 'Kittens', 'Foxes', 'Garden', 'wildlife', 'Cubs', 'LoopA', 'LoopB'];
const K = Object.fromEntries(NAMES.map((n, i) => [n, uuid(0x100 + i)]));
const ref = (n) => ({ tapestryKey: K[n], name: n });
const AUTHOR = 'ab'.repeat(32);

function setRows(extra = []) {
  const row = (name, superset, inside, elements) => ({
    tapestryKey: K[name] || name, name, address: `39999:pk:${name}`, author: 'pk', own: true, superset, inside: inside.map((n) => (K[n] ? ref(n) : { tapestryKey: n, name: n })), elements,
  });
  return [
    row('Pets', true, [], 2),
    row('Indoor', false, ['Pets'], 1),
    row('Outdoor', false, ['Pets'], 2),
    row('shared', false, ['Garden', 'Pets'], 1),
    row('Wild', false, ['Pets'], 0),
    row('Cats', false, ['Indoor', 'Kittens'], 2),
    row('Dogs', false, ['Indoor', 'Outdoor'], 3),
    row('Kittens', false, ['Cats'], 1),
    row('Foxes', false, ['Wild'], 1),
    ...extra.map(([name, inside]) => row(name, false, inside, 0)),
  ];
}
function linkRows(rows) {
  return rows.map((r) => {
    const superset = r.name === 'Pets' || r.name === 'Wild';
    const supersetOf = r.name === 'Pets' ? [ref('pets')] : r.name === 'Wild' ? [ref('wildlife')] : [];
    return { tapestryKey: r.tapestryKey, kind: superset ? 'superset' : 'set', core: superset, deleteRefused: superset ? 'not-a-set' : null, links: [], supersetOf };
  });
}
function world(extra = []) {
  const rows = setRows(extra);
  const links = linkRows(rows);
  const index = lib().indexSets(rows, links, K.pets);
  const places = setPlaces(rows, links, K.Pets);
  return { rows, links, index, places };
}
const ELEMENTS = [
  ['Alpha', ['Pets']], ['Bravo', []], ['Charlie', ['Cats']], ['Delta', ['Dogs']], ['Echo', ['Cats', 'Dogs']],
  ['Foxtrot', ['Kittens']], ['Golf', ['Pets', 'shared']], ['Hotel', ['Foxes']], ['India', ['Outdoor']],
  ['Juliet', ['Indoor', 'Outdoor']], ['kilo', ['Dogs']], ['Lima', ['Indoor', 'Outdoor', 'shared', 'Cats', 'Dogs', 'Kittens']],
];
const EK = Object.fromEntries(ELEMENTS.map(([n], i) => [n, uuid(0x900 + i)]));
/** An element's row, with `locks` giving its memberships' removeRefused and moveRefused by set name: { Cats: [r, m] }. */
function el(name, locks = {}) {
  const [, sets] = ELEMENTS.find(([n]) => n === name);
  return {
    tapestryKey: EK[name], name, address: `39999:${AUTHOR}:${name}`, author: AUTHOR, own: true,
    sets: sets.map((s) => ({ ...ref(s), removeRefused: (locks[s] || [])[0] || null, moveRefused: (locks[s] || [])[1] || null })),
  };
}
const setOf = (row, name) => row.sets.find((s) => s.name === name);
const SUPERSET = { kind: 'superset', keys: [] };
const NONE = { kind: 'none', keys: [] };
const SETS = (...ns) => ({ kind: 'sets', keys: ns.map((n) => K[n]) });
function ctxOf(over = {}) {
  const { index, places } = world();
  return { writes: true, places, index, gone: new Map(), selection: SUPERSET, addRefused: null, conceptName: 'pets', ...over };
}
const goneOf = (entries) => new Map(entries.map(([e, s, what, code]) => [`${EK[e]}:${K[s]}:${what}`, code]));

// ── CL0: the fixture itself ─────────────────────────────────────────────────────────────────────────────────────

test('CL0: the fixture holds what the plan says: pets\' own sets are Indoor, Outdoor, shared, Cats, Dogs and Kittens; Wild is wildlife\'s superset', () => {
  const { index, places } = world();
  const mine = Object.entries(places || {}).filter(([, p]) => p && p.mine).map(([k]) => NAMES.find((n) => K[n] === k)).sort();
  assert(show(mine) === show(['Cats', 'Dogs', 'Indoor', 'Kittens', 'Outdoor', 'shared']), `the test's own fixture is wrong: setPlaces gives pets' own sets ${show(mine)}`);
  const other = index.others.get(K.Wild);
  assert(other && other.tapestryKey === K.wildlife, `the test's own fixture is wrong: indexSets gives Wild's concept ${show(other)}`);
  for (const [id, n] of [['CH421', 2], ['CH422', 3], ['CH427', 3], ['CH428', 2], ['CH434', 3], ['CH436', 2], ['CH448', 2], ['CH450', 7], ['CH452', 3], ['CH238', 2], ['CH406', 2], ['CH53', 2]]) {
    assert(words(id).length === n, `the test reads ${n} forms of ${id} from the words file; it holds ${words(id).length}`);
  }
});

// ── CL1 ──────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CL1 [AC1; ADR Decision 1]: setOwner gives mine for the concept\'s own sets and its superset, other for a set at or below another concept\'s superset, and {} for the rest; a loop ends', () => {
  const setOwner = fn('setOwner', 'CL1', 'Decision 1');
  const { index, places } = world([['Cubs', ['Foxes']], ['LoopA', ['LoopB']], ['LoopB', ['LoopA']]]);
  const wrong = [];
  const want = (key, v, what) => { const got = setOwner(index, places, key); if (show(got) !== show(v)) wrong.push(`${what}: ${show(v)}; got ${show(got)}`); };
  for (const n of ['Indoor', 'Outdoor', 'shared', 'Cats', 'Dogs', 'Kittens']) want(K[n], { mine: true }, `${n}, one of pets' own sets`);
  want(K.Pets, { mine: true }, 'Pets, the superset');
  const wildlife = { other: { tapestryKey: K.wildlife, name: 'wildlife' } };
  want(K.Wild, wildlife, 'Wild, the superset of wildlife');
  want(K.Foxes, wildlife, 'Foxes, a set of wildlife');
  want(K.Cubs, wildlife, 'Cubs, inside Foxes: the nearest superset up its holders is wildlife\'s');
  want(K.LoopA, {}, 'LoopA, in a loop with LoopB that no superset reaches: {} and no endless walk');
  want(uuid(0xdead), {}, 'a key the index doesn\'t hold');
  const got = setOwner(index, null, K.Indoor);
  if (show(got) !== show({})) wrong.push(`Indoor with no places yet (list-set-links still reading): {}; got ${show(got)}`);
  assert(!wrong.length, `CL1 (${ADR} Decision 1): ${wrong.join('; ')}`);
});

// ── CL2 ──────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CL2 [AC2; ADR Decision 1]: addChoices lists the concept\'s own sets that don\'t hold the element directly, A to Z, never the superset or another concept\'s set', () => {
  const addChoices = fn('addChoices', 'CL2', 'Decision 1');
  const { index, places } = world();
  const own = ['Indoor', 'Outdoor', 'shared', 'Cats', 'Dogs', 'Kittens'];
  const wrong = [];
  for (const name of ['Echo', 'Hotel', 'Golf', 'Bravo', 'Lima']) {
    const row = el(name);
    const direct = row.sets.map((s) => s.name);
    const want = byName(own.filter((n) => !direct.includes(n)).map(ref)).map((r) => [r.tapestryKey, r.name]);
    const got = addChoices(row, index, places);
    const seen = Array.isArray(got) ? got.map((r) => [r && r.tapestryKey, r && r.name]) : got;
    if (show(seen) !== show(want)) wrong.push(`${name} (directly in ${show(direct)}): ${show(want.map((x) => x[1]))}; got ${show(Array.isArray(got) ? got.map((r) => r && r.name) : got)}`);
  }
  assert(!wrong.length, `CL2 (${ADR} Decision 1): ${wrong.join('; ')}`);
});

// ── CL3 ──────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CL3 [AC1, AC2; ADR Decisions 1 and 3]: rowControls shows the add only for a writer, with places in, addRefused null and a set to add to', () => {
  const rowControls = fn('rowControls', 'CL3', 'Decision 1');
  const wrong = [];
  const add = (row, over, want, what) => {
    const got = rowControls(row, (over && over.selection) || SUPERSET, ctxOf(over));
    if (!got || got.add !== want) wrong.push(`${what}: add ${want}; got ${show(got && got.add)}`);
  };
  add(el('Echo'), {}, true, 'Echo, with four of pets\' sets not holding it');
  add(el('Lima'), {}, false, 'Lima, in every set of pets\' own');
  add(el('Echo'), { writes: false }, false, 'a reader who doesn\'t write');
  add(el('Echo'), { places: null }, false, 'list-set-links not in yet (no places)');
  add(el('Echo'), { addRefused: 'made-elsewhere' }, false, 'addRefused made-elsewhere');
  add(el('Echo'), { addRefused: 'no-superset' }, false, 'addRefused no-superset');
  add(el('Echo'), { addRefused: 'reserved-key' }, false, 'addRefused reserved-key');
  add(el('Echo'), { addRefused: undefined }, false, 'the elements read\'s first page not in yet (addRefused undefined, Decision 3)');
  assert(!wrong.length, `CL3 (${ADR} Decisions 1 and 3): ${wrong.join('; ')}`);
});

// ── CL4 ──────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CL4 [AC3; ADR Decision 1]: rowControls offers the move from one selected own set that holds the element directly, or from the superset for its row and the no-set row; none for a lock, a gone move, two sets or another concept\'s set', () => {
  const rowControls = fn('rowControls', 'CL4', 'Decision 1');
  const outOf = (set) => fill(w('CH421', 0), { set });
  const into = w('CH421', 1);
  const wrong = [];
  const move = (row, selection, over, want, what) => {
    const got = rowControls(row, selection, ctxOf({ ...over, selection }));
    const m = got ? got.move : '(no answer)';
    if (show(m) !== show(want)) wrong.push(`${what}: move ${show(want)}; got ${show(m)}`);
  };
  move(el('Echo'), SETS('Cats'), {}, { from: K.Cats, label: outOf('Cats') }, 'Echo with Cats selected');
  move(el('Foxtrot'), SETS('Cats'), {}, null, 'Foxtrot, in Kittens below Cats, not directly in Cats');
  move(el('Echo'), SETS('Cats', 'Dogs'), {}, null, 'Echo with Cats and Dogs selected');
  move(el('Golf'), SUPERSET, {}, { from: K.Pets, label: into }, 'Golf, directly in Pets, with the superset\'s row selected');
  move(el('Alpha'), NONE, {}, { from: K.Pets, label: into }, 'Alpha, directly in Pets, with the no-set row selected');
  move(el('Echo'), SUPERSET, {}, null, 'Echo, not directly in Pets, with the superset\'s row selected');
  move(el('Bravo'), NONE, {}, null, 'Bravo, in no set, not even the superset');
  move(el('Echo', { Cats: [null, 'author-claim'] }), SETS('Cats'), {}, null, 'Echo with a move lock on Cats');
  move(el('Golf', { Pets: [null, 'firmware-membership'] }), SUPERSET, {}, null, 'Golf with a move lock on Pets');
  move(el('Echo'), SETS('Cats'), { gone: goneOf([['Echo', 'Cats', 'move', 'author-claim']]) }, null, 'Echo with its move out of Cats gone (Decision 7)');
  move(el('Echo'), SETS('Cats'), { gone: goneOf([['Echo', 'Cats', 'take-out', 'author-claim']]) }, { from: K.Cats, label: outOf('Cats') }, 'Echo with only its take-out from Cats gone');
  move(el('Hotel'), SETS('Foxes'), {}, null, 'Hotel with Foxes, a set of wildlife, selected');
  move(el('Echo'), SETS('Cats'), { addRefused: 'reserved-key' }, null, 'Echo under reserved-key');
  move(el('Echo'), SETS('Cats'), { writes: false }, null, 'a reader who doesn\'t write');
  move(el('Echo'), SETS('Cats'), { places: null }, null, 'no places yet');
  assert(!wrong.length, `CL4 (${ADR} Decision 1): ${wrong.join('; ')}`);
});

// ── CL5 ──────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CL5 [AC4, AC7; ADR Decisions 1 and 8]: tagControls shows the × on the concept\'s own sets with no take-out lock; its hint gives CH450 by reason, the move\'s sentence only while its set is selected alone and its reason differs', () => {
  const tagControls = fn('tagControls', 'CL5', 'Decisions 1 and 8');
  const H = (i, v) => fill(w('CH450', i), v);
  const v = (name, set) => ({ name, set });
  const wrong = [];
  const tag = (row, setName, over, want, what) => {
    const got = tagControls(row, setOf(row, setName), ctxOf(over));
    if (!got || got.takeOut !== want.takeOut || got.hint !== want.hint) wrong.push(`${what}: ${show(want)}; got ${show(got)}`);
  };
  tag(el('Echo'), 'Cats', {}, { takeOut: true, hint: null }, 'Echo in Cats, no lock');
  tag(el('Echo', { Cats: ['firmware-membership', 'firmware-membership'] }), 'Cats', { selection: SETS('Cats') }, { takeOut: false, hint: H(0, v('Echo', 'Cats')) }, 'firmware\'s lock on both, Cats selected: one sentence');
  tag(el('Echo', { Cats: ['author-claim', null] }), 'Cats', {}, { takeOut: false, hint: H(1, v('Echo', 'Cats')) }, 'author-claim');
  tag(el('Echo', { Cats: ['last-concept', null] }), 'Cats', {}, { takeOut: false, hint: H(2, v('Echo', 'Cats')) }, 'last-concept');
  tag(el('Echo', { Cats: ['not-a-set', null] }), 'Cats', {}, { takeOut: false, hint: H(5, v('Echo', 'Cats')) }, 'any other take-out reason');
  tag(el('Echo', { Cats: ['author-claim', 'properties-set'] }), 'Cats', { selection: SETS('Cats') }, { takeOut: false, hint: `${H(1, v('Echo', 'Cats'))} ${H(3, v('Echo', 'Cats'))}` }, 'author-claim, and properties-set for the move, Cats selected: two sentences');
  tag(el('Echo', { Cats: ['author-claim', 'properties-set'] }), 'Cats', {}, { takeOut: false, hint: H(1, v('Echo', 'Cats')) }, 'the same, Cats not selected: the take-out\'s sentence alone');
  tag(el('Echo', { Cats: [null, 'properties-set'] }), 'Cats', { selection: SETS('Cats') }, { takeOut: true, hint: H(3, v('Echo', 'Cats')) }, 'a × but no move, Cats selected');
  tag(el('Echo', { Cats: [null, 'odd-code'] }), 'Cats', { selection: SETS('Cats') }, { takeOut: true, hint: H(6, v('Echo', 'Cats')) }, 'any other move reason, Cats selected');
  tag(el('Echo', { Cats: [null, 'properties-set'] }), 'Cats', { selection: SETS('Cats', 'Dogs') }, { takeOut: true, hint: null }, 'a move lock with two sets selected: no move is offered anyway');
  tag(el('Echo', { Cats: [null, 'properties-set'] }), 'Cats', {}, { takeOut: true, hint: null }, 'a move lock, Cats not selected');
  tag(el('Hotel'), 'Foxes', {}, { takeOut: false, hint: fill(w('CH450', 4), { set: 'Foxes', other: 'wildlife' }) }, 'Hotel in Foxes, a set of wildlife');
  tag(el('Echo'), 'Cats', { gone: goneOf([['Echo', 'Cats', 'take-out', 'author-claim']]) }, { takeOut: false, hint: H(1, v('Echo', 'Cats')) }, 'a take-out gone after author-claim: the code that hid it');
  tag(el('Echo'), 'Cats', { selection: SETS('Cats'), gone: goneOf([['Echo', 'Cats', 'move', 'firmware-membership']]) }, { takeOut: true, hint: H(0, v('Echo', 'Cats')) }, 'a move gone after firmware-membership, Cats selected');
  tag(el('Echo', { Cats: ['firmware-membership', null] }), 'Cats', { addRefused: 'reserved-key' }, { takeOut: false, hint: null }, 'reserved-key: no × and no hint (CH452 says why)');
  tag(el('Echo'), 'Cats', { writes: false }, { takeOut: false, hint: null }, 'a reader who doesn\'t write');
  tag(el('Echo'), 'Cats', { places: null }, { takeOut: false, hint: null }, 'no places yet');
  assert(!wrong.length, `CL5 (${ADR} Decisions 1 and 8): ${wrong.join('; ')}`);
});

// ── CL6 ──────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CL6 [AC7; ADR Decision 8]: tagHintParts gives the hint as parts, {other} bold, and a name that holds "**" stays as written', () => {
  const tagHintParts = fn('tagHintParts', 'CL6', 'Decision 8');
  const { parts } = require(WORDS_JS);
  const wrong = [];
  const hotel = el('Hotel');
  const got = tagHintParts(hotel, setOf(hotel, 'Foxes'), ctxOf());
  const want = parts(w('CH450', 4), { set: 'Foxes', other: 'wildlife' });
  if (show(got) !== show(want)) wrong.push(`Hotel in Foxes: ${show(want)}; got ${show(got)}`);
  const odd = { ...el('Echo', { Cats: ['author-claim', null] }), name: 'Echo **bold**' };
  const got2 = tagHintParts(odd, setOf(odd, 'Cats'), ctxOf());
  const text = Array.isArray(got2) ? got2.map((p) => p.text).join('') : null;
  if (text !== fill(w('CH450', 1), { name: 'Echo **bold**', set: 'Cats' })) wrong.push(`a name holding "**": its parts read the name as written; got ${show(got2)}`);
  if (Array.isArray(got2) && got2.some((p) => p.bold)) wrong.push(`CH450's second form has no bold, and the name's "**" makes none; got ${show(got2)}`);
  const none = tagHintParts(el('Echo'), setOf(el('Echo'), 'Cats'), ctxOf());
  if (show(none) !== show([])) wrong.push(`a tag with its × and its move: []; got ${show(none)}`);
  assert(!wrong.length, `CL6 (${ADR} Decision 8): ${wrong.join('; ')}`);
});

// ── CL7 ──────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CL7 [AC3; ADR Decision 5]: moveChoices lists this concept\'s row for from, less from, the superset first with the rest A to Z; a refused row, a refused node, and no row for from each give a code and no rows', () => {
  const moveChoices = fn('moveChoices', 'CL7', 'Decision 5');
  const to = (n, superset = false) => ({ tapestryKey: K[n], name: n, superset });
  const data = (over = {}) => ({
    node: EK.Echo, refused: null,
    concepts: [
      { concept: K.pets, superset: K.Pets, moves: [{ from: K.Cats, refused: null, author: null, to: [to('shared'), to('Dogs'), to('Cats'), to('Pets', true), to('Indoor')] }, ...(over.moves || [])] },
      { concept: K.wildlife, superset: K.Wild, moves: [{ from: K.Cats, refused: null, author: null, to: [to('Foxes')] }] },
    ],
    ...(over.top || {}),
  });
  const wrong = [];
  const want = (got, v, what) => { if (show(got) !== show(v)) wrong.push(`${what}: ${show(v)}; got ${show(got)}`); };
  want(moveChoices(data(), K.pets, K.Cats), { refused: null, rows: [to('Pets', true), to('Dogs'), to('Indoor'), to('shared')] }, 'Echo out of Cats');
  const locked = data();
  locked.concepts[0].moves[0] = { from: K.Cats, refused: 'firmware-membership', author: null, to: [] };
  want(moveChoices(locked, K.pets, K.Cats), { refused: 'firmware-membership', rows: [] }, 'a row refused firmware-membership');
  want(moveChoices(data({ top: { refused: 'made-elsewhere', concepts: [] } }), K.pets, K.Cats), { refused: 'made-elsewhere', rows: [] }, 'the node refused, whatever the sets');
  want(moveChoices(data(), K.pets, K.Dogs), { refused: 'not-in-from', rows: [] }, 'no row for Dogs: another change came first (pinned here: not-in-from, CH442)');
  assert(!wrong.length, `CL7 (${ADR} Decision 5): ${wrong.join('; ')}`);
});

// ── CL8 to CL10: the take-out ────────────────────────────────────────────────────────────────────────────────────

const dryData = (over = {}) => ({ outcome: 'would-remove', node: EK.Echo, concept: K.pets, set: K.Cats, links: [{ type: 'HAS_ELEMENT', from: K.Cats, to: EK.Echo }], left: [], concepts: [], sections: [], ...over });
const link = (n) => ({ type: 'HAS_ELEMENT', from: K[n] || n, to: EK.Echo });
const LEFT = [{ concept: K.pets, key: 'pets' }];

test('CL8 [AC4; ADR Decision 5]: takeOutPlan sends at once for one link from the tag\'s set and no concept left; asks first otherwise; already-removed sends nothing more', () => {
  const takeOutPlan = fn('takeOutPlan', 'CL8', 'Decision 5');
  const wrong = [];
  const step = (data, want, what) => { const p = takeOutPlan(data, { set: K.Cats, concept: K.pets }); if (!p || p.step !== want) wrong.push(`${what}: step ${want}; got ${show(p)}`); };
  step(dryData(), 'send', 'one link, from Cats, no concept left');
  step(dryData({ left: LEFT }), 'confirm', 'one link from Cats, leaving pets');
  step(dryData({ links: [link('Cats'), link('Kittens')] }), 'confirm', 'two links');
  step(dryData({ links: [link('Kittens')] }), 'confirm', 'one link, not from the tag\'s set');
  step(dryData({ outcome: 'already-removed', links: [] }), 'already', 'already-removed');
  assert(!wrong.length, `CL8 (${ADR} Decision 5): ${wrong.join('; ')}`);
});

test('CL9 [AC4; ADR Decision 6]: takeOutRows lists the other sets the element leaves A to Z, then the concept; past 10 rows, the first 10 and CH57', () => {
  const takeOutPlan = fn('takeOutPlan', 'CL9', 'Decision 5');
  const takeOutRows = fn('takeOutRows', 'CL9', 'Decision 6');
  const conceptRow = fill(w('CH427', 2), { concept: 'pets' });
  const wrong = [];
  const { index } = world();
  const p1 = takeOutPlan(dryData({ links: [link('Cats'), link('Kittens'), link('Dogs')], left: LEFT }), { set: K.Cats, concept: K.pets });
  const r1 = (takeOutRows(p1, index, 'pets') || []).map(marked);
  const want1 = ['Dogs', 'Kittens', conceptRow];
  if (show(r1) !== show(want1)) wrong.push(`links from Cats, Kittens and Dogs, leaving pets: ${show(want1)}; got ${show(r1)}`);
  const many = Array.from({ length: 12 }, (_, i) => `Set ${String(i + 1).padStart(2, '0')}`);
  const big = world(many.map((n) => [n, ['Pets']]));
  const p2 = takeOutPlan(dryData({ links: [link('Cats'), ...many.map((n) => link(n))], left: LEFT }), { set: K.Cats, concept: K.pets });
  const r2 = (takeOutRows(p2, big.index, 'pets') || []).map(marked);
  const want2 = [...many.slice(0, 10), fill(w('CH57'), { n: 3 })];
  if (show(r2) !== show(want2)) wrong.push(`12 other sets and pets, 13 rows: the first 10, then "${fill(w('CH57'), { n: 3 })}"; got ${show(r2)}`);
  assert(!wrong.length, `CL9 (${ADR} Decision 6): ${wrong.join('; ')}`);
});

test('CL10 [AC4; ADR Decisions 2 and 6]: valuesLine names the fields of this concept\'s section besides name and slug, each in mono: CH428 for several, its one-field form for one, nothing for none', () => {
  const takeOutPlan = fn('takeOutPlan', 'CL10', 'Decision 5');
  const valuesLine = fn('valuesLine', 'CL10', 'Decision 6');
  const plan = (sections, left = LEFT) => takeOutPlan(dryData({ left, sections }), { set: K.Cats, concept: K.pets });
  const sec = (fields, concept = K.pets, key = 'pets') => ({ concept, key, fields });
  const wrong = [];
  const want = (p, v, what) => { const got = marked(valuesLine(p, 'Echo', 'pets')); if (got !== v) wrong.push(`${what}: ${show(v)}; got ${show(got)}`); };
  want(plan([sec(['name', 'slug', 'breed', 'size'])]), fill(w('CH428', 0), { name: 'Echo', concept: 'pets', fields: `${mono('breed')} and ${mono('size')}` }), 'breed and size');
  want(plan([sec(['name', 'breed', 'slug', 'size', 'colour'])]), fill(w('CH428', 0), { name: 'Echo', concept: 'pets', fields: `${mono('breed')}, ${mono('size')} and ${mono('colour')}` }), 'three fields, in the section\'s order');
  want(plan([sec(['name', 'slug', 'breed'])]), fill(w('CH428', 1), { name: 'Echo', concept: 'pets', field: mono('breed') }), 'breed alone');
  want(plan([sec(['name', 'slug'])]), null, 'name and slug only');
  want(plan([sec(['breed'], K.wildlife, 'wildlife')]), null, 'another concept\'s section only');
  want(plan([], []), null, 'no concept left, no section');
  assert(!wrong.length, `CL10 (${ADR} Decisions 2 and 6): ${wrong.join('; ')}`);
});

// ── CL11 ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CL11 [AC2, AC3, AC4; ADR Decision 6]: changeToast words each answer: CH431, CH433, CH132, CH133, CH434\'s three forms with CH238, CH435; See the change after a change; CH240 on "Close" when nothing changed', () => {
  const changeToast = fn('changeToast', 'CL11', 'Decision 6');
  const many = ['Alder', 'Birch', 'Cedar', 'Elm', 'Fir'];
  const { index } = world([...many.map((n) => [n, ['Pets']])]);
  const ctx = { name: 'Echo', set: 'Cats', to: 'Dogs', conceptName: 'pets', conceptKey: K.pets, index };
  const done = (data) => ({ kind: 'done', data });
  const nothing = fill(w('CH240'), { name: 'Echo' });
  const wrong = [];
  const toast = (kind, data, want, what) => {
    const t = changeToast(kind, done(data), ctx);
    if (!t || typeof t.template !== 'string') { wrong.push(`${what}: a toast { template, name, values, see, closeLabel }; got ${show(t)}`); return; }
    let text;
    try { text = fill(t.template, { name: t.name, ...(t.values || {}) }); } catch (err) { text = `(fill: ${err.message})`; }
    if (text !== want.text) wrong.push(`${what}: reads ${show(want.text)}; got ${show(text)}`);
    if (t.see !== want.see) wrong.push(`${what}: see ${want.see}; got ${show(t.see)}`);
    if (want.close !== undefined && t.closeLabel !== want.close) wrong.push(`${what}: closeLabel ${show(want.close)}; got ${show(t.closeLabel)}`);
  };
  const v = { name: 'Echo', set: 'Cats' };
  toast('add', { outcome: 'added' }, { text: fill(w('CH431'), v), see: true }, 'added');
  toast('add', { outcome: 'already-element' }, { text: fill(w('CH433'), v), see: false, close: nothing }, 'already-element');
  toast('move', { outcome: 'moved' }, { text: fill(w('CH132'), { name: 'Echo', set: 'Cats', to: 'Dogs' }), see: true }, 'moved');
  toast('move', { outcome: 'already-moved' }, { text: fill(w('CH133'), { name: 'Echo', to: 'Dogs' }), see: false, close: nothing }, 'already-moved');
  const out = (links, left = [], sections = []) => ({ outcome: 'removed', links: links.map(link), left, sections });
  toast('take-out', out(['Cats']), { text: fill(w('CH434', 0), v), see: true }, 'out of Cats alone');
  toast('take-out', out(['Cats', 'Kittens', 'Dogs']), { text: fill(w('CH434', 1), { ...v, sets: 'Dogs and Kittens' }), see: true }, 'out of Cats, Kittens and Dogs');
  toast('take-out', out(['Cats', ...many]), { text: fill(w('CH434', 1), { ...v, sets: joinAnd(['Alder', 'Birch', 'Cedar', '2 more sets']) }), see: true }, 'out of Cats and five more: the first three and "2 more sets"');
  const leftPets = fill(w('CH434', 2), { name: 'Echo', concept: 'pets' });
  toast('take-out', out(['Cats'], LEFT, [{ concept: K.pets, key: 'pets', fields: ['name', 'slug', 'breed'] }]),
    { text: `${fill(w('CH434', 0), v)} ${leftPets} ${fill(w('CH238', 1), { name: 'Echo', concept: 'pets', field: mono('breed') })}`, see: true }, 'out of pets too, with breed');
  toast('take-out', out(['Cats'], LEFT, [{ concept: K.pets, key: 'pets', fields: ['name', 'slug', 'breed', 'size'] }]),
    { text: `${fill(w('CH434', 0), v)} ${leftPets} ${fill(w('CH238', 0), { name: 'Echo', concept: 'pets', fields: `${mono('breed')} and ${mono('size')}` })}`, see: true }, 'out of pets too, with breed and size');
  toast('take-out', out(['Cats'], LEFT, [{ concept: K.pets, key: 'pets', fields: ['name', 'slug'] }]), { text: `${fill(w('CH434', 0), v)} ${leftPets}`, see: true }, 'out of pets too, with only its name and slug');
  toast('take-out', { outcome: 'already-removed', links: [], left: [], sections: [] }, { text: fill(w('CH435'), v), see: false, close: nothing }, 'already-removed');
  assert(!wrong.length, `CL11 (${ADR} Decision 6): ${wrong.join('; ')}`);
});

// ── CL12 ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CL12 [AC6, AC7; ADR Decision 7, Amendment 1]: refusalPanel follows the guide\'s table "Refused": title by change, sentence and ways by code, the controls it hides, the read it starts, and CH340', () => {
  const refusalPanel = fn('refusalPanel', 'CL12', 'Decision 7');
  const ctx = { name: 'Echo', set: 'Cats', to: 'Dogs', conceptName: 'pets', author: AUTHOR };
  const titles = { 'take-out': fill(w('CH436', 0), { name: 'Echo', set: 'Cats' }), add: fill(w('CH436', 1), { name: 'Echo', set: 'Cats' }), move: fill(w('CH134'), { name: 'Echo', set: 'Cats' }) };
  const refused = (code, extra = {}) => ({ kind: 'refused', code, ...extra });
  const nv = { name: 'Echo', set: 'Cats' };
  const open = fill(w('CH36'), { name: 'Echo' });
  const cut = `${AUTHOR.slice(0, 8)}…`;
  const fw = { code: 'firmware-membership' };
  const ROWS = [
    // [what, kind, outcome, sentence, way labels, hideControl, reread, lock]
    ['take-out last-concept', 'take-out', refused('last-concept'), fill(w('CH437'), nv), [open], false, false, null],
    ['take-out other-concept', 'take-out', refused('other-concept', { other: { tapestryKey: K.wildlife, name: 'wildlife' }, via: { tapestryKey: K.Foxes, name: 'Foxes' } }),
      fill(w('CH438'), { ...nv, other: 'wildlife', start: 'Foxes' }), [fill(w('CH406', 1), { other: 'wildlife' })], false, false, null],
    ['take-out author-claim', 'take-out', refused('author-claim', { author: 'cd'.repeat(32) }), fill(w('CH439'), { ...nv, author: `${'cd'.repeat(4)}…` }), [], true, false, null],
    ['move author-claim, no author in the refusal', 'move', refused('author-claim'), fill(w('CH439'), { ...nv, author: cut }), [], true, false, null],
    ['take-out firmware-membership, sent while safety read off', 'take-out', refused('firmware-membership', { lock: { ...fw, sentOff: true } }), fill(w('CH440'), nv), [], true, false, { cameOn: w('CH340') }],
    ['take-out firmware-membership, sent while safety read on', 'take-out', refused('firmware-membership', { lock: { ...fw, sentOff: false } }), fill(w('CH440'), nv), [], true, false, { cameOn: null }],
    ['move firmware-membership', 'move', refused('firmware-membership', { lock: { ...fw, sentOff: true } }), fill(w('CH441'), nv), [], true, false, { cameOn: w('CH340') }],
    ['move not-in-from', 'move', refused('not-in-from'), fill(w('CH442'), nv), [], false, true, null],
    ['move same-set', 'move', refused('same-set'), fill(w('CH443'), nv), [], false, false, null],
    ['move leaves-concept', 'move', refused('leaves-concept', { other: { tapestryKey: uuid(0x777), name: 'gadget' } }), fill(w('CH444'), { ...nv, to: 'Dogs', other: 'gadget' }), [fill(w('CH446'), { name: 'Echo', to: 'Dogs' })], false, false, null],
    ['move joins-concept', 'move', refused('joins-concept', { other: { tapestryKey: uuid(0x777), name: 'gadget' } }), fill(w('CH445'), { name: 'Echo', to: 'Dogs', other: 'gadget' }), [fill(w('CH446'), { name: 'Echo', to: 'Dogs' })], false, false, null],
    ['move properties-set, from', 'move', refused('properties-set', { input: 'from', other: { tapestryKey: uuid(0x778), name: 'beagle' } }), fill(w('CH447'), { set: 'Cats', concept: 'beagle' }), [], false, false, null],
    ['move properties-set, to (pinned here: {set} is the end the refusal names)', 'move', refused('properties-set', { input: 'to', other: { tapestryKey: uuid(0x778), name: 'beagle' } }), fill(w('CH447'), { set: 'Dogs', concept: 'beagle' }), [], false, false, null],
    ['add invalid-fields, two problems', 'add', { kind: 'fields', code: 'invalid-fields', problems: [{ path: 'a' }, { path: 'b' }] }, fill(w('CH448', 0), { ...nv, concept: 'pets', n: 2 }), [open], false, false, null],
    ['add value-not-allowed, one problem', 'add', { kind: 'fields', code: 'value-not-allowed', problems: [{ path: 'a' }] }, fill(w('CH448', 1), { ...nv, concept: 'pets' }), [open], false, false, null],
    ['add no-schema', 'add', refused('no-schema'), fill(w('CH449'), { name: 'Echo', concept: 'pets' }), [], false, false, null],
    ['add protected-concept', 'add', { kind: 'held' }, fill(w('CH47'), { concept: 'pets' }), [], false, false, null],
    ['move, the graph not reached', 'move', { kind: 'unreached' }, w('CH52'), [w('CH507', 0)], false, false, null],
    ['take-out, another code', 'take-out', refused('odd-code'), w('CH54'), [w('CH53', 0)], false, false, null],
  ];
  const wrong = [];
  for (const [what, kind, outcome, sentence, ways, hide, reread, lock] of ROWS) {
    let p;
    try { p = refusalPanel(kind, outcome, ctx); } catch (err) { wrong.push(`${what}: threw ${err.message}`); continue; }
    if (!p) { wrong.push(`${what}: no panel`); continue; }
    const wantTitle = outcome && outcome.kind === 'unreached' ? w('CH506') : titles[kind];
    if (p.title !== wantTitle) wrong.push(`${what}: title ${show(wantTitle)}; got ${show(p.title)}`);
    if (p.sentence !== sentence) wrong.push(`${what}: sentence ${show(sentence)}; got ${show(p.sentence)}`);
    const labels = Array.isArray(p.ways) ? p.ways.map((x) => x && x.label) : p.ways;
    if (show(labels) !== show(ways)) wrong.push(`${what}: ways ${show(ways)}; got ${show(labels)}`);
    if (p.hideControl !== hide) wrong.push(`${what}: hideControl ${hide}; got ${show(p.hideControl)}`);
    if (p.reread !== reread) wrong.push(`${what}: reread ${reread}; got ${show(p.reread)}`);
    if (show(p.lock === undefined ? null : p.lock) !== show(lock)) wrong.push(`${what}: lock ${show(lock)}; got ${show(p.lock)}`);
  }
  assert(!wrong.length, `CL12 (${ADR} Decision 7, Amendment 1): ${wrong.join('; ')}`);
});

// ── CL13 ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CL13 [AC7; ADR Decision 8]: lockLine counts firmware\'s tags over the whole result, and says anyLocked while a tag says why it has no ×; none under reserved-key', () => {
  const lockLine = fn('lockLine', 'CL13', 'Decision 8');
  const result = [
    el('Echo', { Cats: ['firmware-membership', 'firmware-membership'], Dogs: ['firmware-membership', null] }),
    el('Charlie', { Cats: ['firmware-membership', null] }),
    el('Delta'),
    el('Juliet', { Indoor: ['author-claim', null] }),
  ];
  const wrong = [];
  const want = (rows, over, v, what) => { const got = lockLine(rows, ctxOf(over)); if (!got || got.firmware !== v.firmware || got.anyLocked !== v.anyLocked) wrong.push(`${what}: ${show(v)}; got ${show(got)}`); };
  want(result, {}, { firmware: 3, anyLocked: true }, 'three firmware tags and an author\'s');
  want([el('Delta'), el('Juliet', { Indoor: ['author-claim', null] })], {}, { firmware: 0, anyLocked: true }, 'an author\'s lock alone');
  want([el('Delta'), el('Echo')], {}, { firmware: 0, anyLocked: false }, 'no lock');
  want([el('Hotel')], {}, { firmware: 0, anyLocked: true }, 'Hotel\'s tag of wildlife\'s Foxes, with no × and its hint');
  want([el('Echo')], { gone: goneOf([['Echo', 'Cats', 'take-out', 'author-claim']]) }, { firmware: 0, anyLocked: true }, 'a × gone after a refusal');
  want(result, { addRefused: 'reserved-key' }, { firmware: 0, anyLocked: false }, 'reserved-key: no lock line (CH452 says why)');
  assert(!wrong.length, `CL13 (${ADR} Decision 8): ${wrong.join('; ')}`);
});

// ── CL14 ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CL14 [AC1, AC2, AC3, AC4; ADR Decisions 1, 4 and 9]: noAddLine gives CH452 by reason; changingLine CH422 by change; focusAfter the control, else the name, else the title', () => {
  const noAddLine = fn('noAddLine', 'CL14', 'Decision 1');
  const changingLine = fn('changingLine', 'CL14', 'Decision 4');
  const focusAfter = fn('focusAfter', 'CL14', 'Decision 9');
  const wrong = [];
  const want = (got, v, what) => { if (got !== v) wrong.push(`${what}: ${show(v)}; got ${show(got)}`); };
  want(noAddLine('reserved-key', 'word'), fill(w('CH452', 0), { concept: 'word' }), 'reserved-key');
  want(noAddLine('made-elsewhere', 'pets'), fill(w('CH452', 1), { concept: 'pets' }), 'made-elsewhere');
  want(noAddLine('no-superset', 'pets'), fill(w('CH452', 2), { concept: 'pets' }), 'no-superset');
  want(noAddLine(null, 'pets'), null, 'null');
  want(changingLine('add', { name: 'Echo', set: 'Cats' }), fill(w('CH422', 0), { name: 'Echo', set: 'Cats' }), 'an add');
  want(changingLine('move', { name: 'Echo', set: 'Cats', to: 'Dogs' }), fill(w('CH422', 1), { name: 'Echo', to: 'Dogs' }), 'a move');
  want(changingLine('take-out', { name: 'Echo', set: 'Cats' }), fill(w('CH422', 2), { name: 'Echo', set: 'Cats' }), 'a take-out');
  want(focusAfter({ control: true, row: true }), 'control', 'the control still shows on its row');
  want(focusAfter({ control: false, row: true }), 'name', 'the control has gone, the row stays');
  want(focusAfter({ control: false, row: false }), 'title', 'the row has left the result');
  assert(!wrong.length, `CL14 (${ADR} Decisions 1, 4 and 9): ${wrong.join('; ')}`);
});

// ── CW1, CM1 ─────────────────────────────────────────────────────────────────────────────────────────────────────

test('CW1 [AC8; ADR Implementation notes]: WORDS holds CH420 to CH452 but CH432, each equal to the words file\'s row, an array where it has several forms', () => {
  delete require.cache[require.resolve(WORDS_JS)];
  const { WORDS } = require(WORDS_JS);
  const wrong = [];
  for (let i = 420; i <= 452; i++) {
    const id = `CH${i}`;
    if (id === 'CH432') continue;
    const q = words(id);
    const want = q.length === 1 ? q[0] : q;
    if (show(WORDS[id]) !== show(want)) wrong.push(`${id}: ${WORDS[id] === undefined ? 'missing' : show(WORDS[id])}, want ${show(want)}`);
  }
  assert(!wrong.length, `CW1: src/lib/explorerWords.js (${ADR}): ${wrong.join('; ')}`);
});

test('CM1 [ADR Implementation notes]: explorerSetsWorkspace.js exports Decisions 1 to 9\'s functions, names this ADR, and requires nothing of the UI', () => {
  const NEW = ['setOwner', 'tagControls', 'rowControls', 'addChoices', 'moveChoices', 'takeOutPlan', 'takeOutRows', 'valuesLine', 'changeToast', 'refusalPanel', 'tagHintParts', 'lockLine', 'noAddLine', 'changingLine', 'focusAfter'];
  const mod = lib();
  const src = fs.readFileSync(LIB, 'utf8');
  const wrong = [];
  for (const name of NEW) if (typeof mod[name] !== 'function') wrong.push(`exports ${name}`);
  if (!src.includes(ADR)) wrong.push(`names ${ADR}`);
  const reqs = [...src.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  const bad = reqs.filter((r) => !/^\.\/[\w.-]+$/.test(r));
  if (bad.length) wrong.push(`requires only modules beside it in src/lib; got ${show(bad)}`);
  if (/\bfrom\s+['"]react|\bdocument\.|\bwindow\./.test(src)) wrong.push('touches no React, document or window');
  assert(!wrong.length, `CM1 (${ADR}): ${wrong.join('; ')}`);
});

// ── CL15 (review round 1's non-blocking 7) ──────────────────────────────────────────────────────────────────────

test('CL15 [review round 1, non-blocking 7; story 3\'s CL6]: runsOf reads a template\'s marks and puts each value in as written; the card\'s rows, its values line, the toast and the panel come as runs, a name that holds "**" or a backtick standing as written', () => {
  const runsOf = fn('runsOf', 'CL15', 'Decision 6');
  const takeOutPlan = fn('takeOutPlan', 'CL15', 'Decision 5');
  const takeOutRows = fn('takeOutRows', 'CL15', 'Decision 6');
  const valuesLine = fn('valuesLine', 'CL15', 'Decision 6');
  const changeToast = fn('changeToast', 'CL15', 'Decision 6');
  const refusalPanel = fn('refusalPanel', 'CL15', 'Decision 7');
  const ODD = 'Ti**ny `cat`';
  const run = (text, bold = false, mono = false) => ({ text, bold, mono });
  const wrong = [];
  const same = (got, want, what) => { if (show(got) !== show(want)) wrong.push(`${what}: ${show(want)}; got ${show(got)}`); };
  same(runsOf('**Saved.** {name} is in `{set}`.', { name: ODD, set: 'Cats' }), [run('Saved.', true), run(` ${ODD} is in `), run('Cats', false, true), run('.')], 'runsOf: the template\'s marks read, the name as written');
  same(runsOf('in **{concept}** and {fields}.', { concept: ODD, fields: [run('a', false, true), run(' and '), run('b', false, true)] }),
    [run('in '), run(ODD, true), run(' and '), run('a', false, true), run(' and '), run('b', false, true), run('.')], 'runsOf: a value in a bold slot bold and as written; a value given as runs put in as those runs');
  const { index } = world([[ODD, ['Cats']]]);
  const plan = takeOutPlan(dryData({ links: [link('Cats'), link(ODD)], left: LEFT, sections: [{ concept: K.pets, key: 'pets', fields: ['name', 'slug', 'br**eed'] }] }), { set: K.Cats, concept: K.pets });
  same(takeOutRows(plan, index, 'pets'), [[run(ODD)], [run('the concept '), run('pets', true)]], 'takeOutRows: a set\'s name as written, the concept\'s row with its bold');
  same(valuesLine(plan, ODD, 'pets'), runsOf(w('CH428', 1), { name: ODD, concept: 'pets', field: [run('br**eed', false, true)] }), 'valuesLine: the name as written and the field mono as written');
  const t = changeToast('take-out', { kind: 'done', data: { outcome: 'removed', links: [link('Cats'), link(ODD)], left: [], sections: [] } }, { name: ODD, set: 'Cats', conceptName: 'pets', conceptKey: K.pets, index, setKey: K.Cats });
  same(t && t.runs, runsOf(w('CH434', 1), { name: ODD, set: 'Cats', sets: ODD }), 'changeToast: runs, every name as written');
  const leftT = changeToast('take-out', { kind: 'done', data: { outcome: 'removed', links: [link('Cats')], left: LEFT, sections: [{ concept: K.pets, key: 'pets', fields: ['name', 'slug', 'breed', 'size'] }] } }, { name: ODD, set: 'Cats', conceptName: 'pets', conceptKey: K.pets, index, setKey: K.Cats });
  const fieldsRuns = [run('breed', false, true), run(' and '), run('size', false, true)];
  same(leftT && leftT.runs, runsOf(`${w('CH434', 0)} ${w('CH434', 2)} ${w('CH238', 0)}`, { name: ODD, set: 'Cats', concept: 'pets', fields: fieldsRuns }), 'changeToast: the concept left too, its fields mono and the separators plain');
  const p = refusalPanel('add', { kind: 'refused', code: 'no-schema' }, { name: ODD, set: 'Cats', conceptName: 'pets' });
  same(p && p.runs, runsOf(w('CH449'), { name: ODD, concept: 'pets' }), 'refusalPanel: the sentence as runs, the name as written');
  const q = refusalPanel('move', { kind: 'refused', code: 'author-claim' }, { name: ODD, set: 'Cats', conceptName: 'pets', author: AUTHOR });
  same(q && q.runs, runsOf(w('CH439'), { name: ODD, set: 'Cats', author: `${AUTHOR.slice(0, 8)}…` }), 'refusalPanel: CH439 as runs');
  const u = refusalPanel('move', { kind: 'unreached' }, { name: ODD, set: 'Cats', conceptName: 'pets' });
  same(u && u.runs, runsOf(w('CH52'), {}), 'refusalPanel: a sentence with no slot as runs');
  assert(!wrong.length, `CL15 (${ADR} Decisions 6 and 7): ${wrong.join('; ')}`);
});

// ── CL16 (review round 2's non-blocking 1) ──────────────────────────────────────────────────────────────────────

test('CL16 [review round 2, non-blocking 1]: refusalPanel gives its title as runs too, so a name that holds "**" or a backtick stands as written in the panel\'s title', () => {
  const runsOf = fn('runsOf', 'CL16', 'Decision 6');
  const refusalPanel = fn('refusalPanel', 'CL16', 'Decision 7');
  const ODD = 'Ti**ny `cat`';
  const KIT = 'Kit**ten';
  const wrong = [];
  const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) wrong.push(`${what}: want ${JSON.stringify(want)}; got ${JSON.stringify(got)}`); };
  const ctx = { name: ODD, set: KIT, to: 'Cats', conceptName: 'pets' };
  for (const [kind, tpl] of [['add', w('CH436', 1)], ['take-out', w('CH436', 0)], ['move', w('CH134')]]) {
    const p = refusalPanel(kind, { kind: 'refused', code: 'same-set' }, ctx);
    same(p && p.titleRuns, runsOf(tpl, { name: ODD, set: KIT }), `refusalPanel('${kind}').titleRuns: the title as runs, each name as written`);
    if (!p || typeof p.title !== 'string') wrong.push(`refusalPanel('${kind}').title stays a string; got ${JSON.stringify(p && p.title)}`);
  }
  assert(!wrong.length, `CL16 (${ADR} Decision 7): ${wrong.join('; ')}`);
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}concept-sets-workspace #4: the sets workspace's change rules${NL}`);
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

// The fixture and the words reader are shared with test/tapestry-explorer-sets-workspace-drag-lib.test.js
// (concept-sets-workspace #5).
module.exports = {
  run,
  helpers: {
    AUTHOR, EK, ELEMENTS, K, NONE, SETS, SUPERSET, ctxOf, el, goneOf, marked, ref, setOf, show, uuid, w, words, wordsRows, world,
  },
};

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
