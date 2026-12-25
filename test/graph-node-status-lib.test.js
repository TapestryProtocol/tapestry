'use strict';
/**
 * The whole graph's Health Audit sub-tab "Node Status": its words, and what src/lib/explorerNodeStatus.js makes of the two
 * reads' answers: the four checks, the buttons, the lines over the table, the rows, and the table's spec.
 *
 *   Story: engineering-team/stories/graph-health-overview/2-node-status.md
 *   ADR:   engineering-team/decisions/graph-health-overview/0002-node-status-one-read-for-the-rows-and-one-for-validation.md
 *          (Decisions 1 to 5)
 *   Plan:  engineering-team/stories/graph-health-overview/2-node-status.test-plan.md
 *
 * Stack-free. The answers are written by hand, in the shape of the ADR's Decisions 1 and 4.
 *
 * What the plan fixes: explorerNodeStatus.js exports
 *   wordKeys(answer)  the tapestryKeys to send to graph check-validation: each word's, once, none for a word without one
 *   statusOf(answer, checked, state, WORDS)
 *     answer   graph list-node-status' data
 *     checked  a Map from tapestryKey to graph check-validation's entry: what has arrived
 *     state    'checking', 'in' or 'failed'
 *     → { checks, lines, choices, concepts, rows }
 *       checks    [{ id, label, mark, line }], ids orphans, validation, uniqueness, reduction; mark null for none
 *       lines     the text over the table: what it leaves out
 *       choices   [{ key, template, count }], keys all, orphan, fails, unchecked, key, reduced
 *       concepts  [{ key, words }], A to Z, one with no name last, for the panel
 *       rows      by name: { id, node, name, under, orphan, validation, unique, reduced, … }; id is the row's own, node its
 *                 tapestryKey or null; orphan and unique are { mark, words, line }, as is validation, whose mark is null
 *                 where there is no result; reduced is { is, words }
 *   tableOf(status)   the spec explorerTable.js reads for this table; its `which` is the concept
 *
 *   NL1  [AC1 to AC7] the words HA40 to HA54
 *   NL2  [AC1] Orphans: the mark, the sentence and the kinds, one of a kind in its own words
 *   NL3  [AC1, AC3] Validation once done: fails, unchecked, passes; nothing to check against counts as neither
 *   NL4  [AC4] Validation while it runs, and after it stopped: no mark, the counts so far
 *   NL5  [AC1] Uniqueness
 *   NL6  [AC1] Reduction: never a mark
 *   NL7  [AC2] the lines: what is left out, and a list cut short
 *   NL8  [AC2, AC3] every cell
 *   NL9  [AC5] the choices, with their counts; one with no rows left out
 *   NL10 [AC5] the order at first, each sort, each way
 *   NL11 [AC4] while validation runs, its results change no order
 *   NL12 [AC5] each choice, the concept and the name keep the rows they say
 *   NL13 [AC2] too many to list
 *   NL15 [AC2, AC3, AC5] from the review: a node in a concept that is no word; a tapestryKey too long to send; a word
 *        check-validation doesn't find; a concept with an empty tapestryKey
 *   NL14 which words are sent; two nodes with one key; nothing given is changed; the Vite alias
 *
 * EXPECTED NOW (pre-implementation): all FAIL. WORDS has no HA40 to HA54, and there is no explorerNodeStatus.js.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ADR = 'ADR graph-health-overview/0002';
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const T = {
  HA40: ['Every node here is in some concept.', '{n} nodes are in no concept: {kinds}.', '1 node is in no concept: {kinds}.', '{n} nodes are in no concept.', '1 node is in no concept.'],
  HA41: ['{n} tags', '1 tag', '{n} change entries', '1 change entry', '{n} people', '1 person', '{n} score cards', '1 score card', '{n} others', '1 other'],
  HA42: ["{n} of {m} words don't validate.", "1 of {m} words doesn't validate.", 'No word fails its JSON Schemas.', "{n} can't be checked.", 'This graph has no words.'],
  HA43: ["Checked {c} of {m} words. {n} don't validate so far.", "Checked {c} of {m} words. 1 doesn't validate so far."],
  HA44: ['All {n} nodes have a tapestryKey, and each is unique.', 'This graph has {n} nodes.', '{n} nodes have no tapestryKey.', '1 node has no tapestryKey.', '{n} tapestryKeys are on more than one node.', '1 tapestryKey is on more than one node.', "Whether each tapestryKey is unique wasn't checked, because this graph is too large."],
  HA45: ['{n} of {m} words are in their reduced state.', '1 of {m} words is in its reduced state.'],
  HA46: ['The table leaves out {n} nodes, such as tags, change entries, people and score cards. The orphans among them are counted above.', 'The table leaves out 1 node that is not a word.', 'Only {m} of the {n} nodes with no tapestryKey have a row.', 'Only {m} of the {n} nodes that share a tapestryKey have a row.', 'This graph has more than 50,000 words and orphans, too many to list here.', 'Not checked, because this graph has too many words to list.'],
  HA47: ['All {n}', 'Orphans {n}', "Don't validate {n}", "Can't be checked {n}", 'tapestryKey problems {n}', 'Reduced {n}'],
  HA48: ['Node', 'Orphan', 'Validation', 'tapestryKey', 'Reduced'],
  HA49: ['Orphan', 'No', 'Not checked yet', 'No JSON Schema to check against', "Can't be checked", 'Missing', 'Not unique', 'Unique', 'Reduced', 'Not reduced'],
  HA50: ['Outside every concept', 'It has no Tapestry JSON.', "Doesn't fit {names}.", "The JSON Schema of {names} can't be used.", "The JSON Schemas of {names} can't be used.", "Its Tapestry JSON can't be read.", 'It holds no JSON document.', 'It has no tapestryKey.', '{n} nodes have it.', 'Its tapestryKey is too long to check.', 'The Explorer could not find it to check.'],
  HA51: ['Concept', 'Reduced first', 'Reduced last', 'No node fits these filters.', 'a concept with no name'],
  HA52: ['{n} nodes', '1 node', 'nodes', 'the nodes of this graph'],
  HA53: '{a} to {b} of {m} that fit the filters, of {n}',
  HA54: 'The Explorer could not check every word.',
  HA55: 'You can use this when the Explorer has checked every word.',
};

function lib(name, wanted = []) {
  const file = path.join(ROOT, 'src/lib', `${name}.js`);
  assert(fs.existsSync(file), `src/lib/${name}.js does not exist yet (${ADR} Decision 5)`);
  const mod = require(file);
  const missing = wanted.filter((w) => typeof mod[w] === 'undefined');
  assert(missing.length === 0, `src/lib/${name}.js exports no ${missing.join(', ')}`);
  return mod;
}
const mod = () => lib('explorerNodeStatus', ['wordKeys', 'statusOf', 'tableOf']);
const status = (answer, checked = new Map(), state = 'in') => mod().statusOf(answer, checked, state, lib('explorerWords', ['WORDS']).WORDS);
const { arrange, readView } = require('../src/lib/explorerTable');

// ── the answers, by hand ─────────────────────────────────────────────────────────────────────────────────────────

const CONCEPTS = ['word', 'dog', 'cat', null].map((name, i) => ({ tapestryKey: uuid(900 + i), name }));
const row = (n, name, over = {}) => ({ tapestryKey: uuid(n), name, kind: 'word', concepts: [1, 0], orphan: false, key: 'unique', holders: 1, reduced: false, ...over });
const orphan = (n, name, over = {}) => row(n, name, { kind: 'outside', concepts: [], orphan: true, ...over });
const NO_ORPHANS = { total: 0, tags: 0, changes: 0, people: 0, cards: 0, others: 0 };
const FINE = { outcome: 'passes', missing: 0, shared: 0, sharers: 0 };
function answerOf(rows, over = {}) {
  const words = rows.filter((r) => r.kind === 'word');
  return { pov: { name: 'everyone' }, total: rows.length, words: words.length, reduced: words.filter((r) => r.reduced).length, orphans: { ...NO_ORPHANS, total: rows.filter((r) => r.orphan).length, others: rows.filter((r) => r.orphan).length }, keys: FINE, listed: true, concepts: CONCEPTS, rows, ...over };
}
const ref = (i) => CONCEPTS[i];
const entry = (outcome, causes = [], concepts = []) => ({ outcome, causes, concepts: concepts.map(ref) });
const PASS = entry('passes');
const MISFIT = entry('fails', ['does-not-fit'], [1]);
const CANT = entry('unchecked', ['schema'], [2]);
const NOTHING = entry(null);
const checkedOf = (map) => new Map(Object.entries(map).map(([n, e]) => [uuid(n), { node: uuid(n), ...e }]));
const check = (s, id) => { const c = s.checks.find((x) => x.id === id); return [c.mark, c.line]; };

/** One row of each kind; the names run against the order of the problems. */
const MIXED = () => answerOf([
  row(1, 'apple', { reduced: true }), row(2, 'Birch', { concepts: [2] }), row(3, 'cedar'), row(4, 'daisy', { concepts: [2, 0] }),
  row(5, 'elm', { key: 'shared', holders: 2 }), orphan(6, 'fern'), row(null, 'gorse', { tapestryKey: null, key: 'missing', holders: null }), orphan(8, null),
]);
const RESULTS = () => checkedOf({ 1: PASS, 2: NOTHING, 3: MISFIT, 4: CANT, 5: PASS });
const view = (s, query = '') => { const spec = mod().tableOf(s); return arrange(s.rows, readView(new URLSearchParams(query), spec), spec).rows.map((r) => r.name); };

// ── the tests ────────────────────────────────────────────────────────────────────────────────────────────────────

test('NL1: WORDS holds HA40 to HA54 exactly as the test plan gives them', () => {
  const { WORDS } = lib('explorerWords', ['WORDS']);
  const wrong = Object.keys(T).filter((id) => !same(WORDS[id], T[id])).map((id) => `${id}: want ${show(T[id])}; got ${show(WORDS[id])}`);
  assert(wrong.length === 0, wrong.join('; '));
});

test('NL2 [AC1]: Orphans passes with none; else it fails, and its sentence counts them and each kind there is, one in its own words, and no kinds where all are others', () => {
  const said = (orphans) => check(status(answerOf([], { orphans: { ...NO_ORPHANS, ...orphans } })), 'orphans');
  for (const [orphans, want] of [
    [{}, ['passes', 'Every node here is in some concept.']],
    [{ total: 28038, tags: 20631, changes: 6537, people: 855, others: 15 }, ['fails', '28,038 nodes are in no concept: 20,631 tags, 6,537 change entries, 855 people and 15 others.']],
    [{ total: 5, tags: 1, changes: 1, people: 1, cards: 1, others: 1 }, ['fails', '5 nodes are in no concept: 1 tag, 1 change entry, 1 person, 1 score card and 1 other.']],
    [{ total: 740754, cards: 740754 }, ['fails', '740,754 nodes are in no concept: 740,754 score cards.']],
    [{ total: 1, tags: 1 }, ['fails', '1 node is in no concept: 1 tag.']],
    [{ total: 12, others: 12 }, ['fails', '12 nodes are in no concept.']],
    [{ total: 1, others: 1 }, ['fails', '1 node is in no concept.']],
  ]) assert(same(said(orphans), want), `${show(orphans)}: want ${show(want)}; got ${show(said(orphans))}`);
  assert(same(status(MIXED()).checks.map((c) => [c.id, c.label]), [['orphans', 'Orphans'], ['validation', 'Validation'], ['uniqueness', 'Uniqueness'], ['reduction', 'Reduction']]), 'the four checks, in order');
});

test('NL3 [AC1, AC3]: once every word is in, Validation fails when any word fails, and says "Could not be checked" when none fails and some can\'t be; a word with nothing to check against is neither, and one with no tapestryKey can\'t be checked', () => {
  const said = (rows, results) => check(status(answerOf(rows), checkedOf(results)), 'validation');
  const three = [row(1, 'a'), row(2, 'b'), row(3, 'c')];
  for (const [rows, results, want] of [
    [three, { 1: PASS, 2: MISFIT, 3: MISFIT }, ['fails', "2 of 3 words don't validate."]],
    [three, { 1: PASS, 2: MISFIT, 3: CANT }, ['fails', "1 of 3 words doesn't validate. 1 can't be checked."]],
    [three, { 1: PASS, 2: CANT, 3: CANT }, ['unchecked', "No word fails its JSON Schemas. 2 can't be checked."]],
    [three, { 1: PASS, 2: NOTHING, 3: NOTHING }, ['passes', 'No word fails its JSON Schemas.']],
    [[row(1, 'a'), row(2, 'b', { tapestryKey: null, key: 'missing' })], { 1: PASS }, ['unchecked', "No word fails its JSON Schemas. 1 can't be checked."]],
    [[orphan(1, 'a')], {}, [null, 'This graph has no words.']],
  ]) assert(same(said(rows, results), want), `want ${show(want)}; got ${show(said(rows, results))}`);
});

test('NL4 [AC4, AC7]: while validation runs, and after it stopped, it has no mark and says how many words are checked and how many have failed so far; the other three are as they will be', () => {
  for (const state of ['checking', 'failed']) {
    const at = (results) => status(MIXED(), checkedOf(results), state);
    // gorse, with no tapestryKey, is not asked about, so it counts as checked from the start.
    assert(same(check(at({}), 'validation'), [null, "Checked 1 of 6 words. 0 don't validate so far."]), show(check(at({}), 'validation')));
    assert(same(check(at({ 1: PASS, 3: MISFIT }), 'validation'), [null, "Checked 3 of 6 words. 1 doesn't validate so far."]), show(check(at({ 1: PASS, 3: MISFIT }), 'validation')));
    for (const id of ['orphans', 'uniqueness', 'reduction']) assert(same(check(at({}), id), check(status(MIXED(), RESULTS()), id)), `${state}: ${id} stands`);
  }
});

test('NL5 [AC1]: Uniqueness counts every node; it fails for a missing key or a shared one, each counted, one in its own words; where shared keys were not looked for, it says so, and fails still for a missing one', () => {
  const said = (keys, total = 31309) => check(status(answerOf([], { total, keys: { ...FINE, ...keys } })), 'uniqueness');
  for (const [keys, want] of [
    [{}, ['passes', 'All 31,309 nodes have a tapestryKey, and each is unique.']],
    [{ outcome: 'fails', missing: 1, shared: 1, sharers: 2 }, ['fails', 'This graph has 31,309 nodes. 1 node has no tapestryKey. 1 tapestryKey is on more than one node.']],
    [{ outcome: 'fails', missing: 1200 }, ['fails', 'This graph has 31,309 nodes. 1,200 nodes have no tapestryKey.']],
    [{ outcome: 'fails', shared: 3, sharers: 7 }, ['fails', 'This graph has 31,309 nodes. 3 tapestryKeys are on more than one node.']],
    [{ outcome: 'unchecked', shared: null, sharers: null }, ['unchecked', 'This graph has 31,309 nodes. Whether each tapestryKey is unique wasn\'t checked, because this graph is too large.']],
    [{ outcome: 'fails', missing: 2, shared: null, sharers: null }, ['fails', 'This graph has 31,309 nodes. 2 nodes have no tapestryKey. Whether each tapestryKey is unique wasn\'t checked, because this graph is too large.']],
  ]) assert(same(said(keys), want), `${show(keys)}: want ${show(want)}; got ${show(said(keys))}`);
});

test('NL6 [AC1]: Reduction says how many words are in their reduced state, and never has a mark', () => {
  for (const [reduced, words, want] of [[1, 3253, '1 of 3,253 words is in its reduced state.'], [0, 3253, '0 of 3,253 words are in their reduced state.'], [3253, 3253, '3,253 of 3,253 words are in their reduced state.']]) {
    const got = check(status(answerOf([], { reduced, words })), 'reduction');
    assert(same(got, [null, want]), `want ${show(want)}; got ${show(got)}`);
  }
});

test('NL7 [AC2]: a line says how many nodes the table leaves out, and none does where it leaves out none; more say when a problem\'s list is cut short', () => {
  const some = (over) => status(answerOf([row(1, 'a', { key: 'shared', holders: 9 }), row(2, 'b', { tapestryKey: null, key: 'missing' })], over)).lines;
  assert(same(some({ keys: { outcome: 'fails', missing: 1, shared: 1, sharers: 1 } }), []), show(some({})));
  assert(same(some({ total: 31309, keys: { outcome: 'fails', missing: 1, shared: 1, sharers: 1 } }), ['The table leaves out 31,307 nodes, such as tags, change entries, people and score cards. The orphans among them are counted above.']), show(some({ total: 31309 })));
  const cut = some({ total: 3, keys: { outcome: 'fails', missing: 201, shared: 5, sharers: 1201 } });
  assert(same(cut, ['The table leaves out 1 node that is not a word.', 'Only 1 of the 201 nodes with no tapestryKey have a row.', 'Only 1 of the 1,201 nodes that share a tapestryKey have a row.']), show(cut));
});

test('NL8 [AC2, AC3]: a row says its concepts or that it is outside every concept, whether it is an orphan, its validation with the reason, its tapestryKey and whether it is reduced', () => {
  const s = status(MIXED(), RESULTS());
  const cells = (name) => { const r = s.rows.find((x) => x.name === name); return [r.under, [r.orphan.mark, r.orphan.words], [r.validation.mark, r.validation.words, r.validation.line], [r.unique.mark, r.unique.words, r.unique.line], r.reduced.words]; };
  const [NO, UNIQUE] = [['passes', 'No'], ['passes', 'Unique', null]];
  for (const [name, want] of Object.entries({
    apple: ['dog · word', NO, ['passes', 'Passes', null], UNIQUE, 'Reduced'],
    Birch: ['cat', NO, [null, 'No JSON Schema to check against', null], UNIQUE, 'Not reduced'],
    cedar: ['dog · word', NO, ['fails', 'Fails', "Doesn't fit dog."], UNIQUE, 'Not reduced'],
    daisy: ['cat · word', NO, ['unchecked', "Can't be checked", "The JSON Schema of cat can't be used."], UNIQUE, 'Not reduced'],
    elm: ['dog · word', NO, ['passes', 'Passes', null], ['fails', 'Not unique', '2 nodes have it.'], 'Not reduced'],
    fern: ['Outside every concept', ['fails', 'Orphan'], [null, 'No JSON Schema to check against', null], UNIQUE, 'Not reduced'],
    gorse: ['dog · word', NO, ['unchecked', "Can't be checked", 'It has no tapestryKey.'], ['fails', 'Missing', null], 'Not reduced'],
  })) assert(same(cells(name), want), `${name}: want ${show(want)}; got ${show(cells(name))}`);
  const valid = (e) => { const r = status(answerOf([row(1, 'a')]), checkedOf({ 1: e })).rows[0].validation; return [r.mark, r.line]; };
  for (const [e, want] of [
    [entry('fails', ['no-json']), ['fails', 'It has no Tapestry JSON.']],
    [entry('fails', ['does-not-fit'], [1, 2, 0]), ['fails', "Doesn't fit dog, cat and word."]],
    [entry('fails', ['does-not-fit'], [3]), ['fails', "Doesn't fit a concept with no name."]],
    [entry('unchecked', ['schema'], [1, 2]), ['unchecked', "The JSON Schemas of dog and cat can't be used."]],
    [entry('unchecked', ['unreadable-json']), ['unchecked', "Its Tapestry JSON can't be read."]],
    [entry('unchecked', ['no-document']), ['unchecked', 'It holds no JSON document.']],
    [entry('unchecked', ['schema', 'unreadable-json'], [1]), ['unchecked', "The JSON Schema of dog can't be used. Its Tapestry JSON can't be read."]],
  ]) assert(same(valid(e), want), `want ${show(want)}; got ${show(valid(e))}`);
  const early = status(MIXED(), new Map(), 'checking').rows.map((r) => [r.name, r.validation.mark, r.validation.words]);
  assert(same(early.filter(([, , w]) => w === 'Not checked yet').map(([n, m]) => [n, m]), ['apple', 'Birch', 'cedar', 'daisy', 'elm'].map((n) => [n, null])), `not reached yet; got ${show(early)}`);
  const unknown = status(answerOf([row(1, 'a', { key: 'unchecked' })])).rows[0].unique;
  assert(same([unknown.mark, unknown.words], ['unchecked', "Can't be checked"]), show(unknown));
});

test('NL9 [AC5]: the choices are All, Orphans, Don\'t validate, Can\'t be checked, tapestryKey problems and Reduced, each counting its rows; one with no rows is left out, All apart; while validation runs, the two that read it stand with no count and can\'t be used, and once it has stopped they count what is known', () => {
  const said = (s) => s.choices.map((c) => c.template.replace('{n}', c.count));
  assert(same(said(status(MIXED(), RESULTS())), ['All 8', 'Orphans 2', "Don't validate 1", "Can't be checked 2", 'tapestryKey problems 2', 'Reduced 1']), show(said(status(MIXED(), RESULTS()))));
  for (const results of [new Map(), RESULTS()]) {
    const { choices } = status(MIXED(), results, 'checking');
    assert(same(choices.map((c) => [c.key, c.count, c.off === true]), [['all', 8, false], ['orphan', 2, false], ['fails', null, true], ['unchecked', null, true], ['key', 2, false], ['reduced', 1, false]]), show(choices));
  }
  assert(same(said(status(MIXED(), new Map(), 'failed')), ['All 8', 'Orphans 2', "Can't be checked 1", 'tapestryKey problems 2', 'Reduced 1']), show(said(status(MIXED(), new Map(), 'failed'))));
  assert(same(said(status(answerOf([]))), ['All 0']), 'an empty graph');
});

test('NL10 [AC5]: at first the order is orphans, tapestryKey problems, words that fail, words that can\'t be checked, then the rest, each by name whatever its case, one with no name last; every column sorts, each way', () => {
  const s = status(MIXED(), RESULTS());
  const SPEC = mod().tableOf(s);
  assert(same(SPEC.sorts, ['problem', 'name', 'orphan', 'validation', 'key', 'reduced']) && same(SPEC.sizes, [25, 50, 100]), show([SPEC.sorts, SPEC.sizes]));
  for (const [query, want] of [
    ['', ['fern', null, 'elm', 'gorse', 'cedar', 'daisy', 'apple', 'Birch']],
    ['dir=desc', ['apple', 'Birch', 'daisy', 'cedar', 'elm', 'gorse', 'fern', null]],
    ['sort=name', ['apple', 'Birch', 'cedar', 'daisy', 'elm', 'fern', 'gorse', null]],
    ['sort=name&dir=desc', ['gorse', 'fern', 'elm', 'daisy', 'cedar', 'Birch', 'apple', null]],
    ['sort=orphan', ['fern', null, 'apple', 'Birch', 'cedar', 'daisy', 'elm', 'gorse']],
    ['sort=validation', ['cedar', 'daisy', 'gorse', 'apple', 'elm', 'Birch', 'fern', null]],
    ['sort=key', ['elm', 'gorse', 'apple', 'Birch', 'cedar', 'daisy', 'fern', null]],
    ['sort=reduced', ['apple', 'Birch', 'cedar', 'daisy', 'elm', 'fern', 'gorse', null]],
  ]) assert(same(view(s, query), want), `?${query}: want ${show(want)}; got ${show(view(s, query))}`);
});

test('NL11 [AC4]: until validation is done, sorting by problem or by validation leaves its results out, so no row moves as they arrive; that holds after it stopped too', () => {
  const byProblem = ['fern', null, 'elm', 'gorse', 'apple', 'Birch', 'cedar', 'daisy'];
  const byName = ['apple', 'Birch', 'cedar', 'daisy', 'elm', 'fern', 'gorse', null];
  for (const state of ['checking', 'failed']) for (const results of [new Map(), checkedOf({ 3: MISFIT }), RESULTS()]) {
    const s = status(MIXED(), results, state);
    assert(same(view(s), byProblem), `${state}, by problem: got ${show(view(s))}`);
    assert(same(view(s, 'sort=validation'), byName), `${state}, by validation: got ${show(view(s, 'sort=validation'))}`);
  }
});

test('NL12 [AC5]: each choice keeps the rows it counts; the concept keeps the nodes in it; the two and the name add up; an address naming a concept that is not here shows all', () => {
  const s = status(MIXED(), RESULTS());
  for (const [query, want] of [
    ['choice=orphan', ['fern', null]], ['choice=fails', ['cedar']], ['choice=unchecked', ['gorse', 'daisy']], ['choice=key', ['elm', 'gorse']], ['choice=reduced', ['apple']],
    [`sort=name&which=${uuid(902)}`, ['Birch', 'daisy']], [`choice=unchecked&which=${uuid(902)}`, ['daisy']], ['filter=C&sort=name', ['Birch', 'cedar']],
  ]) assert(same(view(s, query), want), `?${query}: want ${show(want)}; got ${show(view(s, query))}`);
  assert(view(s, `which=${uuid(777)}`).length === 8, 'an unknown concept');
  assert(same(s.concepts, [[902, 'cat'], [901, 'dog'], [900, 'word'], [903, 'a concept with no name']].map(([k, words]) => ({ key: uuid(k), words }))), `the panel's concepts, A to Z; got ${show(s.concepts)}`);
});

test('NL13 [AC2]: with too many to list, a line says so, there are no rows, no choices and no words to send, Validation says it was not checked, with no mark, and the other counts stand', () => {
  const s = status(answerOf([], { total: 4000000, words: 60000, reduced: 2, listed: false, concepts: [], orphans: { ...NO_ORPHANS, total: 7, tags: 7 } }));
  assert(same([s.lines, s.rows, s.choices], [['This graph has more than 50,000 words and orphans, too many to list here.'], [], []]), show([s.lines, s.rows.length, s.choices]));
  assert(same(check(s, 'validation'), [null, 'Not checked, because this graph has too many words to list.']) && check(s, 'orphans')[0] === 'fails' && check(s, 'uniqueness')[0] === 'passes' && check(s, 'reduction')[1].startsWith('2 of 60,000 words'), show(s.checks));
});

test('NL14: each word\'s key is sent once, an orphan\'s and a missing one not; two words with one key both take its result, as rows of their own; nothing given is changed; the browser finds the module through its alias', () => {
  const twins = answerOf([row(1, 'one', { key: 'shared', holders: 2 }), row(1, 'two', { key: 'shared', holders: 2 }), orphan(3, 'x'), row(4, 'four'), row(null, 'n', { tapestryKey: null, key: 'missing' })]);
  const freeze = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
  freeze(twins);
  assert(same(mod().wordKeys(twins), [uuid(1), uuid(4)]), show(mod().wordKeys(twins)));
  const { rows, checks } = status(twins, checkedOf({ 1: MISFIT, 4: PASS }));
  assert(same(rows.filter((r) => r.validation.mark === 'fails').map((r) => [r.name, r.node]), [['one', uuid(1)], ['two', uuid(1)]]) && new Set(rows.map((r) => r.id)).size === 5, show(rows.map((r) => [r.id, r.name])));
  assert(checks[1].line === "2 of 4 words don't validate. 1 can't be checked.", checks[1].line);
  const vite = fs.readFileSync(path.join(ROOT, 'ui/vite.config.js'), 'utf8');
  assert(/'@tapestry\/explorerNodeStatus':/.test(vite) && vite.includes('/src\\/lib\\/explorerNodeStatus'), 'ui/vite.config.js has the alias and the commonjs include');
});

test('NL15 [AC2, AC3, AC5]: a node that a concept reaches and that is no word doesn\'t say it is outside every concept; a word whose tapestryKey is too long is not sent, and one that check-validation finds no word for can\'t be checked, each with its reason; a concept with an empty tapestryKey is no choice, so a plain address filters nothing', () => {
  const [longest, long] = ['x'.repeat(100), 'x'.repeat(101)];
  const answer = answerOf([
    row(1, 'plain'), row(2, 'gone'), row(3, 'long', { tapestryKey: long }), row(4, 'longest', { tapestryKey: longest }),
    row(null, 'held tag', { tapestryKey: null, kind: 'tag-node', concepts: [], key: 'missing' }), orphan(5, 'stray'),
  ]);
  answer.concepts = [...answer.concepts, { tapestryKey: '', name: 'keyless' }];
  answer.rows[0].concepts = [answer.concepts.length - 1];
  assert(same(mod().wordKeys(answer), [uuid(1), uuid(2), longest]), show(mod().wordKeys(answer).map((k) => k.length)));
  const s = status(answer, new Map([[uuid(1), { node: uuid(1), ...PASS }], [uuid(2), { node: uuid(2), outcome: null, causes: ['no-word'], concepts: [] }], [longest, { node: longest, ...PASS }]]));
  const of = (name) => s.rows.find((r) => r.name === name);
  assert(same([of('held tag').under, of('held tag').orphan.words, of('stray').under], [null, 'No', 'Outside every concept']), show([of('held tag').under, of('stray').under]));
  const said = (name) => [of(name).validation.mark, of(name).validation.words, of(name).validation.line];
  assert(same(said('long'), ['unchecked', "Can't be checked", 'Its tapestryKey is too long to check.']), show(said('long')));
  assert(same(said('gone'), ['unchecked', "Can't be checked", 'The Explorer could not find it to check.']), show(said('gone')));
  assert(same(check(s, 'validation'), ['unchecked', "No word fails its JSON Schemas. 2 can't be checked."]), show(check(s, 'validation')));
  assert(same(check(status(answer, new Map(), 'checking'), 'validation'), [null, "Checked 1 of 4 words. 0 don't validate so far."]), 'the one not sent counts as checked, so the count ends at every word');
  assert(s.concepts.every((c) => c.key !== '') && view(s).length === 6 && of('plain').under === 'keyless', show([s.concepts, view(s)]));
});

async function run() {
  let passed = 0;
  let failed = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); passed++; } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      failed++;
    }
  }
  console.log(`\ngraph-node-status-lib: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
