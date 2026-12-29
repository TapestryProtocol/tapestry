'use strict';
/**
 * tapestry-explorer-change #19, "Place a word in a concept, and take it out": the pure rules the word's card uses, from
 * the outside. src/lib/explorerChange.js (who sees the controls, each line's state, the chooser's rows, the line that
 * says the add, the toasts, the fields a take-out took, the panels, and what answerOf passes on) and the story's words in
 * src/lib/explorerWords.js.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/19-place-a-node.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0019-place-a-node.md
 * Plan:  engineering-team/stories/tapestry-explorer-change/19-place-a-node.test-plan.md
 *
 * Stack-free. Every expected string is read at run time from product-team/guides/tapestry-explorer-design-words.md.
 *
 *   PC1  explorerChange.js exports the ADR's functions and RESERVED_KEYS, which equals _elements.js's X.RESERVED_KEYS
 *   PC2  placeShown: a writer (owner or admin), a page whose place is an element, and takesMemberships === true; false
 *        when any is missing
 *   PC3  lineStates: none for a reserved key; last when one line alone is not reserved, even if refused; none for a
 *        line refused; else remove
 *   PC4  addChoices: rows with takes === true whose tapestryKey is not one of the card's lines, in the list's order
 *   PC5  placeSetChoices: the superset first, then the sets by name without case, then by tapestryKey; the list given is
 *        not changed
 *   PC6  addLine: CH228 with the concept and the card's other concepts in bold, joined ", " then " and "
 *   PC7  addToast: CH72 with the concept, the change entry's id, no "Open {name}", the tick
 *   PC8  takeOutFields: the keys of the pressed concept's section-removed `was`, but name and slug, in their order
 *   PC9  takeOutToast: CH237, then CH238's one-field or many-field form with each field in backticks (mono), none
 *        when no field went; a backtick in a name is dropped; the change entry's id; the tick
 *   PC10 takeOutRefusal: the table of Decision 10 (title, sentence, ways, hide, reread) for firmware-membership,
 *        author-claim, other-concept (with and without other), last-concept, held, unreached and any other code
 *   PC11 addRefusal: Decision 8's table: name-in-use with holder (CH232, CH233, CH234), without holder, held,
 *        unreached and any other code
 *   PC12 answerOf passes on input, holder, author, other and via on refused, each to its shape, and never error;
 *        held keeps its concepts
 *   PW1  WORDS holds CH5, CH6, CH143, CH48 as [title, sentence], CH220 to CH244 (CH229 [ready, before], CH238
 *        [many, one]) but the retired one, and CH336 in its place, equal to the words file
 *
 * Story firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 7; plan
 * engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.test-plan.md) re-aims two cases:
 * the take-out's firmware-membership sentence retires, and CH336 takes its place. PC10's firmware-membership row reads
 * CH336, and PW1 asks WORDS for CH336 in its place.
 *
 * EXPECTED at Test Design: PC1 to PC11 fail at the first function explorerChange.js does not export yet; PC12 at the
 * first field answerOf drops (input and holder are story 15's, ADR 0015 Decision 4; author, other and via this
 * story's); PW1 at the first id WORDS lacks (CH5).
 *
 * EXPECTED NOW (pre-implementation, story firmware-safety-switch #3): PC10 fails at the firmware-membership row, whose
 * sentence is still the retired one rather than CH336; PW1 fails at "WORDS has no CH336". Every other case passes.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB = path.join(ROOT, 'src/lib/explorerChange.js');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ELEMENTS = path.join(ROOT, 'src/operations/catalog/graph/_elements.js');
const ADR = 'ADR tapestry-explorer-change/0019';
const NL = String.fromCharCode(10);
const OTHER = '9a'.repeat(32);
const SECRET = 'Rover per design D9: run graph remove-from-concept with the change log';

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function lib(what) {
  assert(fs.existsSync(LIB), `${what}: src/lib/explorerChange.js does not exist`);
  delete require.cache[require.resolve(LIB)];
  return require(LIB);
}
function fn(mod, name, what) {
  assert(typeof mod[name] === 'function', `${what}: explorerChange.js exports no function ${name} (${ADR}, Implementation notes, "Shared rules")`);
  return mod[name];
}
function wordsModule() {
  delete require.cache[require.resolve(WORDS_JS)];
  return require(WORDS_JS);
}

// ── the words file, read at run time ──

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
const ONE = (id) => words(id)[0];
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
/** A line as a string with its bold marks: a string as given, or a list of parts { text, bold } joined with ** round
 *  each bold part, so either form the Implementer chooses reads the same here. */
function md(x) {
  if (typeof x === 'string') return x;
  if (Array.isArray(x)) return x.map((p) => (typeof p === 'string' ? p : p && p.bold ? `**${p.text}**` : String(p && p.text))).join('');
  return show(x);
}
const cut8 = (s) => `${s.slice(0, 8)}…`;

// ── PC1 ──

test('PC1: explorerChange.js exports the ADR\'s functions, and RESERVED_KEYS equals _elements.js\'s X.RESERVED_KEYS', () => {
  const m = lib('PC1');
  const names = ['placeShown', 'lineStates', 'addChoices', 'placeSetChoices', 'addLine', 'addToast', 'takeOutFields', 'takeOutToast', 'takeOutRefusal', 'addRefusal'];
  const missing = names.filter((n) => typeof m[n] !== 'function');
  assert(missing.length === 0, `PC1: explorerChange.js exports ${show(missing)} (${ADR}, Implementation notes, "Shared rules"); it exports ${show(Object.keys(m))}`);
  const X = require(ELEMENTS);
  assert(Array.isArray(X.RESERVED_KEYS) && X.RESERVED_KEYS.length > 0, `guard: _elements.js exports RESERVED_KEYS; got ${show(X.RESERVED_KEYS)}`);
  assert(same([...(m.RESERVED_KEYS || [])], [...X.RESERVED_KEYS]), `PC1: explorerChange.RESERVED_KEYS is _elements.js's copied (${ADR} Decision 1: the module has no requires, so the Tester pins the copy); want ${show(X.RESERVED_KEYS)}, got ${show(m.RESERVED_KEYS)}`);
  const src = fs.readFileSync(LIB, 'utf8');
  assert(/Story tapestry-explorer-change #19/.test(src), 'PC1: explorerChange.js\'s header has a block "Story tapestry-explorer-change #19" naming the new rules');
});

// ── PC2 to PC6: who sees what, and the add card's lists ──

test('PC2: placeShown is true only for a writer on a page whose place is an element, when the operations take the node', () => {
  const placeShown = fn(lib('PC2'), 'placeShown', 'PC2');
  const data = { node: { tapestryKey: 'tk-rover', own: true }, place: { as: 'element', concept: { tapestryKey: 'tk-dog' } } };
  const cases = [
    ['the owner', 'owner', data, true, true],
    ['an admin', 'admin', data, true, true],
    ['another author\'s word, for the owner', 'owner', { ...data, node: { tapestryKey: 'tk-rex', own: false } }, true, true],
    ['a signed-in reader who may not write', 'signed-in', data, true, false],
    ['a reader with no role', null, data, true, false],
    ['a node the operations refuse (takesMemberships false)', 'owner', data, false, false],
    ['a read that says nothing of it (takesMemberships missing)', 'owner', data, undefined, false],
    ['takesMemberships that is not true but truthy', 'owner', data, 'true', false],
    ['a superset\'s page (place.as superset)', 'owner', { ...data, place: { as: 'superset' } }, true, false],
    ['a page with no place', 'owner', { ...data, place: null }, true, false],
    ['no data', 'owner', null, true, false],
  ];
  const wrong = cases.filter(([, role, d, t, want]) => placeShown(role, d, t) !== want).map(([what, role, d, t, want]) => `${what}: ${want}; got ${show(placeShown(role, d, t))}`);
  assert(wrong.length === 0, `PC2 (${ADR} Decision 1): ${wrong.join('; ')}`);
});

const line = (k, key) => ({ tapestryKey: `tk-${k}`, name: k, key, sets: [] });
const stateOf = (x) => (typeof x === 'string' ? x : x && x.state);

test('PC3: lineStates gives none for a reserved key, last for the one line left, none for a line refused, else remove', () => {
  const lineStates = fn(lib('PC3'), 'lineStates', 'PC3');
  const dog = line('dog', 'dog');
  const cat = line('cat', 'cat');
  const word = line('word', 'word');
  const gc = line('gc', 'graphContext');
  const cases = [
    ['dog and word: dog is the last', [dog, word], [], ['last', 'none']],
    ['word first, then dog', [word, dog], [], ['none', 'last']],
    ['dog, cat and word', [dog, cat, word], [], ['remove', 'remove', 'none']],
    ['dog, cat and a graphContext line', [dog, cat, gc], [], ['remove', 'remove', 'none']],
    ['dog and cat, cat refused', [dog, cat], ['tk-cat'], ['remove', 'none']],
    ['dog and cat, both refused', [dog, cat], ['tk-dog', 'tk-cat'], ['none', 'none']],
    ['dog alone, refused: still the last', [dog], ['tk-dog'], ['last']],
    ['no line', [], [], []],
    // Story node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Amendment 1, point 8): the read says which count.
    ['dog and tapestry value, which doesn\'t count: dog is the last', [{ ...dog, counts: true }, { ...line('tapestry value', 'tapestry value'), counts: false }], [], ['last', 'none']],
    ['dog, cat and atom, which doesn\'t count', [{ ...dog, counts: true }, { ...cat, counts: true }, { ...line('atom', 'atom'), counts: false }], [], ['remove', 'remove', 'none']],
  ];
  const wrong = [];
  for (const [what, rows, refused, want] of cases) {
    const got = lineStates(rows, new Set(refused));
    const states = Array.isArray(got) ? got.map(stateOf) : got;
    if (!same(states, want)) wrong.push(`${what}: ${show(want)}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `PC3 (${ADR} Decision 1): ${wrong.join('; ')}`);
});

test('PC4: addChoices keeps the concepts that take elements and are not one of the card\'s lines, in the list\'s order', () => {
  const addChoices = fn(lib('PC4'), 'addChoices', 'PC4');
  const row = (k, takes) => ({ tapestryKey: `tk-${k}`, name: k, ...(takes === undefined ? {} : { takes }) });
  const rows = [row('breed', true), row('cat', true), row('dog', true), row('word', false), row('set', false), row('farm', true), row('loose', undefined), row('pet', 'yes')];
  const given = JSON.stringify(rows);
  const got = addChoices(rows, ['tk-dog', 'tk-word']);
  const wrong = [];
  if (!Array.isArray(got)) wrong.push(`a list; got ${show(got)}`);
  else {
    if (!same(got.map((r) => r.tapestryKey), ['tk-breed', 'tk-cat', 'tk-farm'])) wrong.push(`breed, cat and farm: takes true, not a line; dog and word are lines; set takes no element; a row with no takes, or takes not true, is left out; got ${show(got.map((r) => r.tapestryKey))}`);
    if (got[0] && got[0].name !== 'breed') wrong.push('each row is the list\'s row');
  }
  if (JSON.stringify(rows) !== given) wrong.push('the list given is not changed');
  const none = addChoices(rows, ['tk-breed', 'tk-cat', 'tk-dog', 'tk-farm']);
  if (!Array.isArray(none) || none.length !== 0) wrong.push(`with every such concept already a line, none (CH225's case); got ${show(none)}`);
  assert(wrong.length === 0, `PC4 (${ADR} Decision 6, design decision 34): ${wrong.join('; ')}`);
});

test('PC5: placeSetChoices puts the superset first, then the sets by name without case, then by tapestryKey', () => {
  const placeSetChoices = fn(lib('PC5'), 'placeSetChoices', 'PC5');
  const s = (k, name, superset = false) => ({ tapestryKey: k, name, address: `39999:x:${k}`, superset, inside: [], elements: 0 });
  const sets = [s('tk-b', 'barn cats'), s('tk-z', 'house cats'), s('tk-s', 'superset for the concept of cats', true), s('tk-h', 'House cats'), s('tk-a', 'barn cats')];
  const given = JSON.stringify(sets);
  const got = placeSetChoices(sets);
  const keys = Array.isArray(got) ? got.map((r) => r.tapestryKey) : got;
  const want = ['tk-s', 'tk-a', 'tk-b', 'tk-h', 'tk-z'];
  const wrong = [];
  if (!same(keys, want)) wrong.push(`superset, then barn cats (tk-a, then tk-b), then House cats and house cats by key; want ${show(want)}, got ${show(keys)}`);
  if (JSON.stringify(sets) !== given) wrong.push('the list given is not changed');
  assert(wrong.length === 0, `PC5 (${ADR} Decision 6): ${wrong.join('; ')}`);
});

test('PC6: addLine is CH228 with the concept and the card\'s other concepts in bold, joined as the card joins sets', () => {
  const addLine = fn(lib('PC6'), 'addLine', 'PC6');
  const t = ONE('CH228');
  const base = { name: 'Rover', concept: 'cat', set: 'superset for the concept of cats' };
  const cases = [
    [['dog'], fill(t, { ...base, current: 'dog' })],
    [['dog', 'fox'], fill(t, { ...base, current: 'dog** and **fox' })],
    [['dog', 'fox', 'pet'], fill(t, { ...base, current: 'dog**, **fox** and **pet' })],
  ];
  const wrong = [];
  for (const [current, want] of cases) {
    const got = md(addLine({ ...base, current }));
    if (got !== want) wrong.push(`with ${show(current)}: ${show(want)}; got ${show(got)}`);
  }
  const house = md(addLine({ ...base, set: 'house cats', current: ['dog'] }));
  if (house !== fill(t, { ...base, set: 'house cats', current: 'dog' })) wrong.push(`the set chosen: house cats; got ${show(house)}`);
  assert(wrong.length === 0, `PC6 (${ADR} Decision 6; words CH228, PlaceInConcept.dc.html lines 194 to 195): ${wrong.join('; ')}`);
});

// ── PC7 to PC9: the toasts ──

const filled = (t) => (t && typeof t.template === 'string' ? fill(t.template, { ...(t.values || {}), name: t.name }) : show(t));
const ADDED = { outcome: 'added', node: 'tk-rover', concept: 'tk-cat', set: null, change: { id: 'tk-change-7', at: '2026-12-15T12:00:00.000Z', operation: 'graph add-to-concept', changes: [] } };

test('PC7: addToast is CH72 with the concept and the change entry\'s id, with no "Open {name}" and the tick', () => {
  const addToast = fn(lib('PC7'), 'addToast', 'PC7');
  const t = addToast(ADDED, { name: 'Rover', concept: 'cat' });
  const wrong = [];
  if (!t || t.template !== ONE('CH72')) wrong.push(`the words are CH72; got ${show(t && t.template)}`);
  if (filled(t) !== fill(ONE('CH72'), { name: 'Rover', concept: 'cat' })) wrong.push(`it reads ${show(fill(ONE('CH72'), { name: 'Rover', concept: 'cat' }))}; got ${show(filled(t))}`);
  if (t && t.open) wrong.push(`no "Open Rover": the reader is on Rover's page; got ${show(t.open)}`);
  if (!show(t).includes('tk-change-7')) wrong.push('"See the change" opens the change entry the add recorded');
  if (t && t.tick === false) wrong.push('an add that saved draws the tick');
  if (t && t.closeLabel && t.closeLabel !== fill(words('CH64')[1], { name: 'Rover' })) wrong.push(`"Close" keeps CH64's accessible name; got ${show(t.closeLabel)}`);
  assert(wrong.length === 0, `PC7 (${ADR} Decision 6): ${wrong.join('; ')}`);
});

const SECTION = (concept, field, was) => ({ change: 'section-removed', node: 'tk-rover', concept, field, was, now: null });
const REMOVED = (changes) => ({ outcome: 'removed', node: 'tk-rover', concept: 'tk-dog', change: { id: 'tk-change-8', at: '2026-12-15T12:00:00.000Z', operation: 'graph remove-from-concept', changes } });
const MEMBERSHIP = { change: 'membership-removed', type: 'HAS_ELEMENT', from: 'tk-dog-superset', to: 'tk-rover', node: 'tk-rover', concept: 'tk-dog' };

test('PC8: takeOutFields lists the pressed concept\'s section\'s keys but name and slug, in their order', () => {
  const takeOutFields = fn(lib('PC8'), 'takeOutFields', 'PC8');
  const change = REMOVED([MEMBERSHIP, SECTION('tk-dog', 'dog', { name: 'Rover', breed: 'golden', slug: 'rover', born: '2021-04-02' }), SECTION('tk-pet', 'pet', { name: 'Rover', slug: 'rover', color: 'red' })]).change;
  const cases = [
    ['dog\'s section', change, 'tk-dog', ['breed', 'born']],
    ['pet\'s section, which went with it', change, 'tk-pet', ['color']],
    ['a concept with no section in the entry', change, 'tk-cat', []],
    ['a section with only its name and slug', REMOVED([SECTION('tk-dog', 'dog', { name: 'Rover', slug: 'rover' })]).change, 'tk-dog', []],
    ['a section whose was is not an object', REMOVED([SECTION('tk-dog', 'dog', 'breed')]).change, 'tk-dog', []],
    ['no change entry', null, 'tk-dog', []],
  ];
  const wrong = cases.filter(([, c, k, want]) => !same(takeOutFields(c, k), want)).map(([what, c, k, want]) => `${what}: ${show(want)}; got ${show(takeOutFields(c, k))}`);
  assert(wrong.length === 0, `PC8 (${ADR} Decision 9, design decision 36): ${wrong.join('; ')}`);
});

test('PC9: takeOutToast is CH237, then CH238 naming the fields that went, each in backticks, with the change entry and the tick', () => {
  const takeOutToast = fn(lib('PC9'), 'takeOutToast', 'PC9');
  const ctx = { name: 'Rover', concept: 'dog', conceptKey: 'tk-dog' };
  const [many, one] = words('CH238');
  const head = fill(ONE('CH237'), { name: 'Rover', concept: 'dog' });
  const cases = [
    ['no field but name and slug', { name: 'Rover', slug: 'rover' }, head],
    ['one field, breed', { name: 'Rover', slug: 'rover', breed: 'golden' }, `${head} ${fill(one, { name: 'Rover', concept: 'dog', field: '`breed`' })}`],
    ['two fields', { name: 'Rover', breed: 'golden', slug: 'rover', born: '2021' }, `${head} ${fill(many, { name: 'Rover', concept: 'dog', fields: '`breed` and `born`' })}`],
    ['three fields', { breed: 'golden', born: '2021', weight: 30 }, `${head} ${fill(many, { name: 'Rover', concept: 'dog', fields: '`breed`, `born` and `weight`' })}`],
    ['a backtick in a field\'s name', { 'br`eed': 'golden' }, `${head} ${fill(one, { name: 'Rover', concept: 'dog', field: '`breed`' })}`],
  ];
  const wrong = [];
  for (const [what, was, want] of cases) {
    const t = takeOutToast(REMOVED([MEMBERSHIP, SECTION('tk-dog', 'dog', was)]), ctx);
    if (filled(t) !== want) wrong.push(`${what}: ${show(want)}; got ${show(filled(t))}`);
    if (!show(t).includes('tk-change-8')) wrong.push(`${what}: "See the change" opens the change entry`);
    if (t && t.open) wrong.push(`${what}: no "Open Rover"`);
    if (t && t.tick === false) wrong.push(`${what}: a take-out that saved draws the tick`);
  }
  assert(wrong.length === 0, `PC9 (${ADR} Decisions 9 and 13; words CH237, CH238; PlaceInConcept.dc.html line 261): ${wrong.join('; ')}`);
});

// ── PC10 and PC11: the panels ──

const body = (code, extra = {}) => ({ success: false, error: SECRET, code, ...extra });
function panel(f, answer, ctx) {
  const p = f(answer, ctx);
  return { p, title: p && md(p.title), sentence: p && md(p.sentence), ways: p && p.ways };
}

test('PC10: takeOutRefusal gives each refusal\'s title, sentence, ways, and whether the line hides its control or the card reads again', () => {
  const m = lib('PC10');
  const takeOutRefusal = fn(m, 'takeOutRefusal', 'PC10');
  const answerOf = fn(m, 'answerOf', 'PC10');
  const ctx = { name: 'Rover', concept: 'dog', conceptKey: 'tk-dog' };
  const T48 = fill(words('CH48')[0], { name: 'Rover', concept: 'dog' });
  const other = { tapestryKey: 'tk-pet', name: 'pet' };
  const via = { tapestryKey: 'tk-walkers', name: 'walkers' };
  const cases = [
    // firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 5 and § 7): CH336 in the retired sentence's place.
    ['firmware-membership', answerOf(409, body('firmware-membership', { input: 'node' })), { title: T48, sentence: fill(ONE('CH336'), { name: 'Rover', concept: 'dog' }), ways: 0, hide: true, reread: false }],
    ['author-claim', answerOf(409, body('author-claim', { input: 'node', author: OTHER })), { title: T48, sentence: fill(ONE('CH243'), { name: 'Rover', concept: 'dog', author: cut8(OTHER) }), ways: 0, hide: true, reread: false }],
    ['other-concept', answerOf(409, body('other-concept', { input: 'concept', other, via })), { title: T48, sentence: fill(ONE('CH244'), { name: 'Rover', concept: 'dog', other: 'pet', set: 'walkers' }), ways: 1, hide: false, reread: false, holds: 'tk-pet' }],
    ['other-concept without other', answerOf(409, body('other-concept', { input: 'concept' })), { title: ONE('CH43'), sentence: ONE('CH54'), ways: 1, hide: false, reread: false }],
    ['last-concept', answerOf(409, body('last-concept', { rule: 'node-has-a-concept' })), { title: T48, sentence: fill(words('CH48')[1], { name: 'Rover', concept: 'dog', kind: 'word' }), ways: 'some', hide: false, reread: true }],
    ['protected-concept', answerOf(403, body('protected-concept', { concepts: ['tk-dog'] })), { title: ONE('CH43'), sentence: fill(ONE('CH47'), { concept: 'dog' }), ways: 0, hide: false, reread: false }],
    ['a 500', answerOf(500, body('failed')), { title: ONE('CH506'), sentence: ONE('CH52'), ways: 1, hide: false, reread: false }],
    ['a failed fetch', answerOf(0, null, 'Failed to fetch'), { title: ONE('CH506'), sentence: ONE('CH52'), ways: 1, hide: false, reread: false }],
    ['reserved-key', answerOf(409, body('reserved-key', { input: 'concept' })), { title: ONE('CH43'), sentence: ONE('CH54'), ways: 1, hide: false, reread: false }],
  ];
  const wrong = [];
  for (const [what, answer, want] of cases) {
    const { p, title, sentence, ways } = panel(takeOutRefusal, answer, ctx);
    if (!p) { wrong.push(`${what}: a panel; got ${show(p)}`); continue; }
    if (title !== want.title) wrong.push(`${what}: title ${show(want.title)}; got ${show(title)}`);
    if (sentence !== want.sentence) wrong.push(`${what}: sentence ${show(want.sentence)}; got ${show(sentence)}`);
    if (!Array.isArray(ways)) wrong.push(`${what}: ways is a list; got ${show(ways)}`);
    else if (want.ways === 'some' ? ways.length < 1 : ways.length !== want.ways) wrong.push(`${what}: ${want.ways} way(s) on; got ${show(ways)}`);
    if (want.holds && !show(ways).includes(want.holds)) wrong.push(`${what}: its way on presses the take-out of ${want.holds}`);
    if (!!p.hide !== want.hide) wrong.push(`${what}: hide ${want.hide}; got ${show(p.hide)}`);
    if (!!p.reread !== want.reread) wrong.push(`${what}: reread ${want.reread}; got ${show(p.reread)}`);
    if (show(p).includes(SECRET)) wrong.push(`${what}: carries none of the operation's words`);
  }
  assert(wrong.length === 0, `PC10 (${ADR} Decision 10's table; firmware-membership's sentence CH336, ADR firmware-safety-switch/0003 § 5): ${wrong.join('; ')}`);
});

test('PC11: addRefusal gives name-in-use its own panel with the holder, and the shared panels otherwise', () => {
  const m = lib('PC11');
  const addRefusal = fn(m, 'addRefusal', 'PC11');
  const answerOf = fn(m, 'answerOf', 'PC11');
  const ctx = { name: 'Rover', concept: 'cat', conceptKey: 'tk-cat' };
  const holder = { tapestryKey: '51e0a7c9-0000-4000-8000-000000000001', name: 'Rover', key: null };
  const unmono = (s) => String(s).split('`').join('');
  const wrong = [];
  const niu = panel(addRefusal, answerOf(409, body('name-in-use', { input: 'node', holder })), ctx);
  if (!niu.p) wrong.push('name-in-use: a panel');
  else {
    if (niu.title !== fill(ONE('CH232'), { name: 'Rover', concept: 'cat' })) wrong.push(`name-in-use: title CH232; got ${show(niu.title)}`);
    const want = fill(ONE('CH233'), { name: 'Rover', concept: 'cat', key: cut8(holder.tapestryKey) });
    if (unmono(niu.sentence) !== want) wrong.push(`name-in-use: sentence CH233 with the holder's key cut to 8 and "…" (PlaceInConcept.dc.html line 131); want ${show(want)}, got ${show(niu.sentence)}`);
    if (!Array.isArray(niu.ways) || niu.ways.length !== 1 || !show(niu.ways).includes(holder.tapestryKey)) wrong.push(`name-in-use: one way on, CH234, opening the holder; got ${show(niu.ways)}`);
  }
  const cases = [
    ['name-in-use without holder', answerOf(409, body('name-in-use', { input: 'node' })), ONE('CH43'), ONE('CH54'), 1],
    ['protected-concept', answerOf(403, body('protected-concept')), ONE('CH43'), fill(ONE('CH47'), { concept: 'cat' }), 0],
    ['a 500', answerOf(500, body('failed')), ONE('CH506'), ONE('CH52'), 1],
    ['made-elsewhere', answerOf(409, body('made-elsewhere', { input: 'concept' })), ONE('CH43'), ONE('CH54'), 1],
  ];
  for (const [what, answer, title, sentence, n] of cases) {
    const x = panel(addRefusal, answer, ctx);
    if (!x.p) { wrong.push(`${what}: a panel`); continue; }
    if (x.title !== title) wrong.push(`${what}: title ${show(title)}; got ${show(x.title)}`);
    if (x.sentence !== sentence) wrong.push(`${what}: sentence ${show(sentence)}; got ${show(x.sentence)}`);
    if (!Array.isArray(x.ways) || x.ways.length !== n) wrong.push(`${what}: ${n} way(s) on; got ${show(x.ways)}`);
    if (show(x.p).includes(SECRET)) wrong.push(`${what}: carries none of the operation's words`);
  }
  assert(wrong.length === 0, `PC11 (${ADR} Decision 8): ${wrong.join('; ')}`);
});

// ── PC12: answerOf ──

test('PC12: answerOf passes on input, holder, author, other and via on refused, each to its shape, never error; held keeps its concepts', () => {
  const answerOf = fn(lib('PC12'), 'answerOf', 'PC12');
  const wrong = [];
  const full = answerOf(409, body('other-concept', {
    input: 'concept', author: OTHER,
    other: { tapestryKey: 'tk-pet', name: 'pet', uuid: 'x' }, via: { tapestryKey: 'tk-walkers', name: null, extra: 1 },
    holder: { tapestryKey: 'tk-lucky', name: 'Lucky', key: null, uuid: 'y' },
  }));
  const want = { kind: 'refused', code: 'other-concept', input: 'concept', author: OTHER, other: { tapestryKey: 'tk-pet', name: 'pet' }, via: { tapestryKey: 'tk-walkers', name: null }, holder: { tapestryKey: 'tk-lucky', name: 'Lucky', key: null } };
  for (const [f, w] of Object.entries(want)) {
    const story15 = ['input', 'holder'].includes(f) ? ' [story 15, ADR 0015 Decision 4]' : '';
    if (!full || !same(full[f], w)) wrong.push(`${f}: ${show(w)}${story15}; got ${show(full && full[f])}`);
  }
  if (full && 'error' in full) wrong.push('a refused answer never carries error');
  if (show(full).includes(SECRET)) wrong.push('a refused answer carries none of the operation\'s words');
  const bad = answerOf(409, body('author-claim', { author: 5, other: 'pet', via: { name: 'walkers' }, holder: ['x'] }));
  for (const f of ['author', 'other', 'via', 'holder']) if (bad && f in bad && bad[f] !== undefined) wrong.push(`${f} of another shape is not passed on; got ${show(bad[f])}`);
  if (!bad || bad.kind !== 'refused' || bad.code !== 'author-claim') wrong.push(`a refused answer keeps kind and code; got ${show(bad)}`);
  const held = answerOf(403, body('protected-concept', { concepts: ['tk-dog'] }));
  if (!same(held, { kind: 'held', concepts: ['tk-dog'] })) wrong.push(`held keeps its concepts, as staging has it; got ${show(held)}`);
  const plain = answerOf(409, body('no-superset'));
  if (!plain || plain.kind !== 'refused' || plain.code !== 'no-superset' || Object.keys(plain).some((k) => !['kind', 'code'].includes(k) && plain[k] !== undefined)) wrong.push(`a refusal with none of them is { kind, code } as before; got ${show(plain)}`);
  assert(wrong.length === 0, `PC12 (${ADR} Decision 4): ${wrong.join('; ')}`);
});

// ── PW1: the words ──

test('PW1: WORDS holds CH5, CH6, CH143, CH48 as [title, sentence], and CH220 to CH244 as the words file gives them, with CH336 in the retired sentence\'s place', () => {
  const { WORDS } = wordsModule();
  const want = { CH5: ONE('CH5'), CH6: ONE('CH6'), CH143: ONE('CH143'), CH48: words('CH48').slice(0, 2) };
  for (let n = 220; n <= 244; n++) {
    // firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 7): the take-out's firmware-membership sentence,
    // 242, retires from WORDS; CH336 takes its place.
    if (n === 242) continue;
    const id = `CH${n}`;
    want[id] = id === 'CH229' || id === 'CH238' ? words(id) : ONE(id);
  }
  want.CH336 = ONE('CH336');
  const wrong = [];
  if (words('CH229').length !== 2) wrong.push(`the words file's CH229 holds [ready, before]; got ${show(words('CH229'))}`);
  if (words('CH238').length !== 2) wrong.push(`the words file's CH238 holds [many, one]; got ${show(words('CH238'))}`);
  if (!/^\{name\} is still an element of \{concept\}$/.test(words('CH48')[0])) wrong.push(`the words file's CH48 leads with its title; got ${show(words('CH48')[0])}`);
  for (const [id, w] of Object.entries(want)) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], w)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(w)} (words file line ${wordsRows().get(id).line})`);
  }
  assert(wrong.length === 0, `PW1 (${ADR} Decision 12; CH336, ADR firmware-safety-switch/0003 § 7): ${wrong.join('; ')}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #19: place a word in a concept, and take it out (the rules)${NL}`);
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
