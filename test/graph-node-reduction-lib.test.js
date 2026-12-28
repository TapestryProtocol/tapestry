'use strict';
/**
 * What the whole graph's "Node Reduction" says: every word, count, reason, choice, order and filter, from the two answers it
 * reads, worked out by a module with no page.
 *
 *   Story: engineering-team/stories/graph-node-reduction/1-node-reduction.md
 *   ADR:   engineering-team/decisions/graph-node-reduction/0001-one-set-of-rules-a-hundred-words-at-a-time.md
 *          (Decisions 3 to 6)
 *   Plan:  engineering-team/stories/graph-node-reduction/1-node-reduction.test-plan.md
 *
 * Stack-free. What the plan fixes for this suite to read src/lib/explorerNodeReduction.js:
 *   reductionOf(answer, checked, state, WORDS)  answer, graph list-node-status' data; checked, a Map from tapestryKey to
 *     graph check-reduction-states' entry; state, 'checking', 'in' or 'failed' →
 *       headline   the largest line
 *       outOfDate  { line, show }, or null
 *       progress   { line, done, total }, or null once every word is in
 *       states     [{ key, count, words, note }], keys reduced, ready, not-ready, part
 *       way        null, or { lines, reasons: [{ key, words, note, count, only, show, showOnly }] }, most words first
 *       choices    [{ key, template, count, off? }], keys all, ready, not-ready, reduced, old, part
 *       concepts   [{ key, words }], A to Z, one with no name last
 *       reasons    [{ key, words }], each reason met, then `only-` it when it stops a word alone
 *       rows       by name: { id, node, name, under, state: { key, words }, line, why: [{ key, words, names }], picture, … }
 *   reasonWords(key, WORDS)  the panel's words for a reason or `only-` a reason
 *   tableOf(reduction)       the spec explorerTable.js reads; `which` is the concept, `also` the reason
 *
 *   RL1  [AC1 to AC9] the words HA57 to HA74
 *   RL2  [AC1] the headline and the four states
 *   RL3  [AC5] the words out of date
 *   RL4  [AC3] what is in the way: the counts, the words with no other reason, the order, the sentences
 *   RL5  [AC4] every cell
 *   RL6  [AC6] which rows link to the Graphical View
 *   RL7  [AC7] the choices, the concepts and the reasons offered
 *   RL8  [AC7] the order at first, each sort, each way
 *   RL9  [AC3, AC7] each choice, each reason and that reason alone, and the concept keep the rows they count
 *   RL10 [AC8, AC10] while the words are checked, and after it stopped
 *   RL11 a graph with no words, or too many
 *   RL12 a word with no tapestryKey, one too long to send, one the check doesn't find; two words with one key; nothing given
 *        is changed; the Vite alias
 *   RL13 [AC7] explorerTable.js: `also` in the view, the address, the count of filters on and the rows; a table without it is
 *        as it was
 *
 * EXPECTED NOW (pre-implementation): all FAIL. WORDS has no HA57 to HA74, there is no explorerNodeReduction.js, and
 * explorerTable.js knows no `also`.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ADR = 'ADR graph-node-reduction/0001';
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const T = {
  HA57: ['{n} of {m} words are reduced. {r} more can be.', '1 of {m} words is reduced. {r} more can be.', '{n} of {m} words are reduced. {r} more can be, so far.', '1 of {m} words is reduced. {r} more can be, so far.', 'This graph has no words.', 'This graph has too many words to check here.'],
  HA58: ['{n} reduced words are out of date. Their Atoms no longer match their data or their JSON Schemas.', '1 reduced word is out of date. Its Atoms no longer match its data or its JSON Schemas.', 'Show them', 'Show it'],
  HA59: ['Checked {c} of {m} words.', 'Words checked'],
  HA60: ['Reduced', 'Ready', 'Not ready yet', "Part of a concept's structure"],
  HA61: ['They have their Atoms.', 'They can be reduced now.', 'Something is in the way.', "Such as its sets and properties. These aren't reduced."],
  HA62: ['What is in the way', 'A word can have more than one reason, so these add up to more than {n}.', 'Fixing one makes ready the words with no other reason.', 'Reason', 'Words it stops', 'Words with no other reason', 'None'],
  HA63: ['Show the {n} words', 'Show the 1 word', 'Show the {n} words with no other reason', 'Show the 1 word with no other reason'],
  HA64: ['A field is a list', "A JSON Schema it is checked against doesn't validate", 'It has no Tapestry JSON', 'A value is too long', "A value is empty or isn't text", "The word doesn't validate", 'A field has no property node', "A JSON Schema and its property tree don't match", "A JSON Schema can't be used", "A JSON Schema it is checked against can't be checked itself", 'It has no JSON Schema to fit', 'Two fields share a property node', "A property tree can't be read", 'It has no data of its own', "A value is another node's key", "The Explorer can't check it"],
  HA65: ["Lists can't be reduced yet.", 'Fixing one JSON Schema clears this for every word of its concept.', "Its data can't be read, so it may have other reasons too.", 'Over 1,978 bytes.', 'Such as a number, or true or false.', 'Its data fails one of its JSON Schemas.', 'An Atom needs one, to say which field it holds.', 'Such as a field that is in one and not in the other.', 'Its Tapestry JSON is missing, or holds no JSON Schema that works.', "No JSON Schema is there to check it against, or that one can't be used.", 'None of its concepts has one.', "An Atom couldn't say which field it holds.", "One of its property nodes can't be read, or it is too large.", 'There is nothing to make an Atom of.', 'So no Atom can hold it.', 'It has no tapestryKey that the check can use.'],
  HA66: ['A list', "JSON Schema doesn't validate", 'No Tapestry JSON', 'Too long', 'Empty or not text', "Doesn't validate", 'No property node', 'Property tree differs', "JSON Schema can't be used", "JSON Schema can't be checked", 'No JSON Schema', 'Shared property node', "Property tree can't be read", 'No data of its own', "Another node's key", "Can't be checked"],
  HA67: ['All {n}', 'Ready {n}', 'Not ready yet {n}', 'Reduced {n}', 'Out of date {n}', "Part of a concept's structure {n}"],
  HA68: ['Word', 'State', "What's in the way"],
  HA69: ['Reduced', 'Reduced, out of date', 'Ready', 'Not ready yet', 'Part of a concept', 'Not checked yet'],
  HA70: ['Its {a} Atoms match its data.', 'Its 1 Atom matches its data.', 'Its {a} Atoms no longer match its data or its JSON Schemas.', 'Its 1 Atom no longer matches its data or its JSON Schemas.', "It has {a} Atoms. Whether they match its data can't be checked.", "It has 1 Atom. Whether it matches its data can't be checked.", 'Nothing is in the way.', 'It is a {part}.', '{names} and {n} more'],
  HA71: ['concept graph', 'concept header', 'primary property', 'core nodes graph', 'property tree graph', 'properties set', 'JSON Schema', 'superset', 'set', 'property'],
  HA72: ['Graphical View', 'Graphical View of {name}'],
  HA73: ['Words', 'Reason', 'Any or none', 'Only: {reason}', 'Number of reasons', 'Ready first', 'Ready last', 'Fewest first', 'Most first', 'No word fits these filters.'],
  HA74: ['{n} words', '1 word', 'words', 'the words of this graph', 'Reading the words of this graph…'],
};
const KEYS = ['list', 'schema-fails', 'no-json', 'too-long', 'not-text', 'fails', 'no-property-node', 'tree-differs', 'schema-unusable', 'schema-unchecked', 'no-schema', 'shared-property-node', 'tree-unreadable', 'no-data', 'taken-value', 'not-checked'];

function lib(name, wanted = []) {
  const file = path.join(ROOT, 'src/lib', `${name}.js`);
  assert(fs.existsSync(file), `src/lib/${name}.js does not exist yet (${ADR} Decision 4)`);
  const mod = require(file);
  const missing = wanted.filter((w) => typeof mod[w] === 'undefined');
  assert(missing.length === 0, `src/lib/${name}.js exports no ${missing.join(', ')}`);
  return mod;
}
const mod = () => lib('explorerNodeReduction', ['reductionOf', 'reasonWords', 'tableOf']);
const WORDS = () => lib('explorerWords', ['WORDS']).WORDS;
const of = (answer, checked = new Map(), state = 'in') => mod().reductionOf(answer, checked, state, WORDS());
const T_ = require('../src/lib/explorerTable');

// ── the answers, by hand ─────────────────────────────────────────────────────────────────────────

const CONCEPTS = ['word', 'dog', 'cat', null].map((name, i) => ({ tapestryKey: uuid(900 + i), name }));
const row = (n, name, over = {}) => ({ tapestryKey: uuid(n), name, kind: 'word', concepts: [1, 0], orphan: false, key: 'unique', holders: 1, reduced: false, ...over });
const answerOf = (rows, over = {}) => ({ pov: { name: 'everyone' }, total: rows.length, words: rows.filter((r) => r.kind === 'word').length, reduced: 0, orphans: {}, keys: {}, listed: true, concepts: CONCEPTS, rows, ...over });
const READY = { state: 'ready', part: null, atoms: null, reasons: [] };
const reduced = (count, current) => ({ state: 'reduced', part: null, atoms: { count, current }, reasons: [] });
const part = (p) => ({ state: 'part', part: p, atoms: null, reasons: [] });
const not = (...reasons) => ({ state: 'not-ready', part: null, atoms: null, reasons: reasons.map(([reason, names = [], more = 0]) => ({ reason, names, more })) });
const checkedOf = (map) => new Map(Object.entries(map).map(([n, e]) => [uuid(n), { node: uuid(n), ...e }]));

/** One word of each kind; the names run against the order of the states. */
const MIXED = () => answerOf([
  row(1, 'apple'), row(2, 'Birch', { concepts: [2] }), row(3, 'cedar'), row(4, 'daisy', { concepts: [2, 0] }), row(5, 'elm'), row(6, 'fig', { concepts: [3] }),
  row(7, 'gorse'), row(8, null), row(9, 'an orphan', { kind: 'outside', concepts: [], orphan: true }),
]);
const RESULTS = () => checkedOf({
  1: part('superset'), 2: not(['list', ['cat.toys']]), 3: not(['list', ['dog.tags', 'dog.toys', 'dog.beds'], 4], ['schema-fails', ['dog', null]], ['no-json']),
  4: not(['too-long', ['cat.bio']], ['list', ['cat.toys']]), 5: reduced(12, true), 6: READY, 7: reduced(1, false), 8: not(['no-json']),
});
const mixed = (state = 'in') => of(MIXED(), RESULTS(), state);
const view = (r, query = '') => { const spec = mod().tableOf(r); return T_.arrange(r.rows, T_.readView(new URLSearchParams(query), spec), spec).rows.map((x) => x.name); };
const named = (r, name) => r.rows.find((x) => x.name === name);

// ── the tests ────────────────────────────────────────────────────────────────────────────────────

test('RL1: WORDS holds HA57 to HA74 exactly as the test plan gives them', () => {
  const wrong = Object.keys(T).filter((id) => !same(WORDS()[id], T[id])).map((id) => `${id}: want ${show(T[id])}; got ${show(WORDS()[id])}`);
  assert(wrong.length === 0, wrong.join('; '));
  for (const id of ['HA64', 'HA65', 'HA66']) assert(T[id].length === KEYS.length, `${id} has a string for each reason`);
});

test('RL2 [AC1]: the headline counts the words reduced and those that can be, one in its own words, with a comma for thousands; the four states add up to every word, a word out of date among the reduced', () => {
  const r = mixed();
  assert(r.headline === '2 of 8 words are reduced. 1 more can be.', show(r.headline));
  assert(same(r.states, [['reduced', 2], ['ready', 1], ['not-ready', 4], ['part', 1]].map(([key, count], i) => ({ key, count, words: T.HA60[i], note: T.HA61[i] }))), show(r.states));
  const many = answerOf(Array.from({ length: 2500 }, (_, i) => row(i + 1, `w${i}`)));
  assert(of(many, checkedOf(Object.fromEntries(Array.from({ length: 2500 }, (_, i) => [i + 1, i ? READY : reduced(3, true)])))).headline === '1 of 2,500 words is reduced. 2,499 more can be.', 'one, and thousands');
  assert(of(answerOf([row(1, 'a')]), checkedOf({ 1: part('set') })).headline === '0 of 1 words are reduced. 0 more can be.', 'none');
});

test('RL3 [AC5]: a line counts the reduced words whose Atoms are out of date, one in its own words; none says nothing, and Atoms that can\'t be compared are not out of date', () => {
  assert(same(mixed().outOfDate, { line: '1 reduced word is out of date. Its Atoms no longer match its data or its JSON Schemas.', show: 'Show it' }), show(mixed().outOfDate));
  const two = of(answerOf([row(1, 'a'), row(2, 'b')]), checkedOf({ 1: reduced(2, false), 2: reduced(3, false) }));
  assert(same(two.outOfDate, { line: '2 reduced words are out of date. Their Atoms no longer match their data or their JSON Schemas.', show: 'Show them' }), show(two.outOfDate));
  assert(of(answerOf([row(1, 'a'), row(2, 'b')]), checkedOf({ 1: reduced(2, true), 2: reduced(3, null) })).outOfDate === null, 'none');
});

test('RL4 [AC3]: what is in the way counts, for each reason met, the words it stops and those with no other reason, the reason that stops the most first; the sentence that they add up to more stands only when some word has two; with nothing in the way there is none of it', () => {
  const { way } = mixed();
  assert(same(way.reasons.map((x) => [x.key, x.count, x.only, x.show, x.showOnly]), [
    ['list', 3, 1, 'Show the 3 words', 'Show the 1 word with no other reason'],
    ['no-json', 2, 1, 'Show the 2 words', 'Show the 1 word with no other reason'],
    ['schema-fails', 1, 0, 'Show the 1 word', 'Show the 0 words with no other reason'],
    ['too-long', 1, 0, 'Show the 1 word', 'Show the 0 words with no other reason'],
  ]), show(way.reasons));
  assert(same(way.lines, ['A word can have more than one reason, so these add up to more than 4.', T.HA62[2]]), show(way.lines));
  assert(same(of(answerOf([row(1, 'a')]), checkedOf({ 1: not(['list', ['x']]) })).way.lines, [T.HA62[2]]), 'one reason each');
  const all = of(answerOf(KEYS.map((_, i) => row(i + 1, `w${i}`))), checkedOf(Object.fromEntries(KEYS.map((k, i) => [i + 1, not([k])]))));
  assert(same(all.way.reasons.map((x) => [x.key, x.words, x.note]), KEYS.map((k, i) => [k, T.HA64[i], T.HA65[i]])), show(all.way.reasons.map((x) => [x.key, x.words])));
  assert(same(all.rows.map((r) => r.why[0].words).sort(), [...T.HA66].sort()), 'and each in a row');
  assert(of(answerOf([row(1, 'a')]), checkedOf({ 1: READY })).way === null, 'nothing in the way');
});

test('RL5 [AC4]: a row says its concepts, its state and, by state, how its Atoms stand, that nothing is in the way, which part of a concept it is, or each reason with its names and how many more; a concept with no name in its own words; a node that is no word has no row', () => {
  const r = mixed();
  assert(same(r.rows.map((x) => x.name), ['apple', 'Birch', 'cedar', 'daisy', 'elm', 'fig', 'gorse', null]), show(r.rows.map((x) => x.name)));
  for (const [name, under, state, line, why] of [
    ['apple', 'dog · word', ['part', 'Part of a concept'], 'It is a superset.', []],
    ['Birch', 'cat', ['not-ready', 'Not ready yet'], null, [['A list', 'cat.toys']]],
    ['cedar', 'dog · word', ['not-ready', 'Not ready yet'], null, [['A list', 'dog.tags, dog.toys, dog.beds and 4 more'], ["JSON Schema doesn't validate", 'dog, a concept with no name'], ['No Tapestry JSON', null]]],
    ['elm', 'dog · word', ['reduced', 'Reduced'], 'Its 12 Atoms match its data.', []],
    ['fig', 'a concept with no name', ['ready', 'Ready'], 'Nothing is in the way.', []],
    ['gorse', 'dog · word', ['reduced', 'Reduced, out of date'], 'Its 1 Atom no longer matches its data or its JSON Schemas.', []],
  ]) {
    const x = named(r, name);
    assert(same([x.under, x.state.key, x.state.words, x.line, x.why.map((w) => [w.words, w.names])], [under, ...state, line, why]), `${name}: got ${show([x.under, x.state, x.line, x.why])}`);
  }
  for (const [atoms, want] of [[[1, true], 'Its 1 Atom matches its data.'], [[1200, false], 'Its 1,200 Atoms no longer match its data or its JSON Schemas.'], [[5, null], "It has 5 Atoms. Whether they match its data can't be checked."], [[1, null], "It has 1 Atom. Whether it matches its data can't be checked."]]) {
    const x = of(answerOf([row(1, 'a')]), checkedOf({ 1: reduced(...atoms) })).rows[0];
    assert(x.line === want && x.state.words === (atoms[1] === false ? 'Reduced, out of date' : 'Reduced'), show([x.line, x.state]));
  }
  const parts = ['conceptGraph', 'conceptHeader', 'primaryProperty', 'coreNodesGraph', 'propertyTreeGraph', 'properties', 'jsonSchema', 'superset', 'set', 'property'];
  const said = of(answerOf(parts.map((_, i) => row(i + 1, `p${i}`))), checkedOf(Object.fromEntries(parts.map((p, i) => [i + 1, part(p)])))).rows.map((x) => x.line);
  assert(same(said, T.HA71.map((w) => `It is a ${w}.`)), show(said));
});

test('RL6 [AC6]: a ready word and a reduced one, out of date too, link to their Graphical View; no other does', () => {
  assert(same(mixed().rows.filter((x) => x.picture).map((x) => x.name), ['elm', 'fig', 'gorse']), show(mixed().rows.map((x) => [x.name, x.picture])));
});

test('RL7 [AC7]: the choices are All, Ready, Not ready yet, Reduced, Out of date and Part of a concept\'s structure, each counting its rows, one with no rows left out; the panel offers the concepts A to Z, and each reason met, then that reason alone where a word has no other', () => {
  const r = mixed();
  assert(same(r.choices, [['all', 8], ['ready', 1], ['not-ready', 4], ['reduced', 2], ['old', 1], ['part', 1]].map(([key, count], i) => ({ key, template: T.HA67[i], count }))), show(r.choices));
  assert(same(of(answerOf([row(1, 'a')]), checkedOf({ 1: READY })).choices.map((c) => c.key), ['all', 'ready']), 'no empty choice');
  assert(same(r.concepts.map((c) => c.words), ['cat', 'dog', 'word', 'a concept with no name']) && r.concepts[0].key === uuid(902), show(r.concepts));
  const W = Object.fromEntries(KEYS.map((k, i) => [k, T.HA64[i]]));
  assert(same(r.reasons, [['list', W.list], ['only-list', `Only: ${W.list}`], ['no-json', W['no-json']], ['only-no-json', `Only: ${W['no-json']}`], ['schema-fails', W['schema-fails']], ['too-long', W['too-long']]].map(([key, words]) => ({ key, words }))), show(r.reasons));
  assert(mod().reasonWords('only-taken-value', WORDS()) === `Only: ${W['taken-value']}` && mod().reasonWords('fails', WORDS()) === W.fails, 'the words of a reason that no word has');
});

test('RL8 [AC7]: at first the words out of date come first, then ready, reduced, not ready and the parts, each by name whatever its case, one with no name last; every column sorts, each way, and a word with nothing in the way comes last by number of reasons', () => {
  const r = mixed();
  assert(same(view(r), ['gorse', 'fig', 'elm', 'Birch', 'cedar', 'daisy', null, 'apple']), show(view(r)));
  assert(same(view(r, 'dir=desc'), ['apple', 'Birch', 'cedar', 'daisy', null, 'elm', 'fig', 'gorse']), show(view(r, 'dir=desc')));
  assert(same(view(r, 'sort=name'), ['apple', 'Birch', 'cedar', 'daisy', 'elm', 'fig', 'gorse', null]), show(view(r, 'sort=name')));
  assert(same(view(r, 'sort=name&dir=desc'), ['gorse', 'fig', 'elm', 'daisy', 'cedar', 'Birch', 'apple', null]), show(view(r, 'sort=name&dir=desc')));
  assert(same(view(r, 'sort=reasons'), ['Birch', null, 'daisy', 'cedar', 'apple', 'elm', 'fig', 'gorse']), show(view(r, 'sort=reasons')));
  assert(same(view(r, 'sort=reasons&dir=desc'), ['cedar', 'daisy', 'Birch', null, 'apple', 'elm', 'fig', 'gorse']), show(view(r, 'sort=reasons&dir=desc')));
});

test('RL9 [AC3, AC7]: each choice shows the rows it counts, each reason its words, and that reason alone those with no other; the concept, the name and the reason add up', () => {
  const r = mixed();
  const at = (q) => view(r, `sort=name&${q}`);
  for (const c of r.choices) assert(at(`choice=${c.key}`).length === c.count, `${c.key}: ${show(at(`choice=${c.key}`))}`);
  for (const x of r.way.reasons) assert(at(`also=${x.key}`).length === x.count && at(`also=only-${x.key}`).length === x.only, `${x.key}: ${show([at(`also=${x.key}`), at(`also=only-${x.key}`)])}`);
  assert(same(at('also=list'), ['Birch', 'cedar', 'daisy']) && same(at('also=only-list'), ['Birch']), show(at('also=list')));
  assert(same(at(`also=list&which=${uuid(902)}`), ['Birch', 'daisy']) && same(at(`also=list&which=${uuid(902)}&filter=dai`), ['daisy']) && same(at('also=list&choice=ready'), []), 'they add up');
  assert(at('also=nonsense').length === 8, 'an address naming no reason shows all');
});

test('RL10 [AC8, AC10]: while the words are checked each has its row, "Not checked yet" until it is; the counts go on with ", so far"; no result moves a row or is offered as a filter, and the choices that read one wait with no count; after it stopped the counts and filters are of what is known, and still no row moves', () => {
  const some = new Map([...RESULTS()].slice(0, 7).filter(([k]) => k !== uuid(1)));
  const r = of(MIXED(), some, 'checking');
  assert(r.headline === '2 of 8 words are reduced. 1 more can be, so far.' && same(r.progress, { line: 'Checked 6 of 8 words.', done: 6, total: 8 }), show([r.headline, r.progress]));
  assert(same([named(r, 'apple').state, named(r, 'apple').line, named(r, 'apple').why], [{ key: null, words: 'Not checked yet' }, null, []]), show(named(r, 'apple')));
  assert(named(r, 'elm').line === 'Its 12 Atoms match its data.' && r.way.reasons[0].count === 3 && r.outOfDate, 'what is in shows');
  const names = ['apple', 'Birch', 'cedar', 'daisy', 'elm', 'fig', 'gorse', null];
  for (const q of ['', 'sort=state&dir=desc', 'sort=reasons', 'sort=reasons&dir=desc', 'also=list', 'also=only-no-json']) assert(same(view(r, q), names), `${q}: ${show(view(r, q))}`);
  assert(same(r.choices, [{ key: 'all', template: T.HA67[0], count: 8 }, ...[1, 2, 3, 5].map((i) => ({ key: ['all', 'ready', 'not-ready', 'reduced', 'old', 'part'][i], template: T.HA67[i], count: null, off: true }))]), show(r.choices));
  assert(same(r.reasons, []) && r.concepts.length === 4, 'no reason is offered yet, and every concept is');
  assert(of(answerOf([row(1, 'a'), row(2, 'b')]), checkedOf({ 1: reduced(3, true) }), 'checking').headline === '1 of 2 words is reduced. 0 more can be, so far.', 'one');
  const stopped = of(MIXED(), some, 'failed');
  assert(stopped.progress.done === 6 && /so far\.$/.test(stopped.headline) && same(stopped.choices.map((c) => [c.key, c.count]), [['all', 8], ['ready', 1], ['not-ready', 3], ['reduced', 2], ['old', 1]]), show([stopped.progress, stopped.choices]));
  assert(same(view(stopped), names) && same(view(stopped, 'also=list'), ['Birch', 'cedar', 'daisy']), show(view(stopped, 'also=list')));
  assert(mixed().progress === null, 'none once every word is in');
});

test('RL11: a graph with no words says so, and one with too many to list says so; neither has a count, a reason, a choice or a row', () => {
  for (const [answer, headline] of [[answerOf([]), 'This graph has no words.'], [answerOf([], { words: 60000, listed: false }), 'This graph has too many words to check here.']]) {
    assert(same(of(answer), { headline, outOfDate: null, progress: null, states: [], way: null, choices: [], concepts: [], reasons: [], rows: [] }), show(of(answer)));
  }
});

test('RL12: a word whose tapestryKey is missing or too long to send, and one the check finds no word for, are not ready, with the reason that the Explorer can\'t check them, and count as checked; two words with one tapestryKey are two rows with one result; nothing given is changed; the browser finds the module through its alias', () => {
  const answer = answerOf([row(1, 'bay', { tapestryKey: null }), row(2, 'ash', { tapestryKey: 'x'.repeat(101) }), row(3, 'oak'), row(4, 'twin'), row(4, 'twin'), row(5, 'yew')]);
  const checked = checkedOf({ 3: { state: null, part: null, atoms: null, reasons: [] }, 4: READY });
  const before = show([answer, [...checked]]);
  const r = of(answer, checked, 'checking');
  for (const name of ['bay', 'ash', 'oak']) assert(same([named(r, name).state.key, named(r, name).why], ['not-ready', [{ key: 'not-checked', words: "Can't be checked", names: null }]]), show(named(r, name)));
  assert(r.progress.done === 5 && r.states[1].count === 2 && new Set(r.rows.map((x) => x.id)).size === 6 && named(r, 'bay').node === null, show([r.progress, r.states]));
  assert(before === show([answer, [...checked]]), 'nothing given is changed');
  const vite = fs.readFileSync(path.join(ROOT, 'ui/vite.config.js'), 'utf8');
  assert(/'@tapestry\/explorerNodeReduction': explorerNodeReductionCore,/.test(vite) && /\.\.\/src\/lib\/explorerNodeReduction\.js/.test(vite) && vite.includes('/src\\/lib\\/explorerNodeReduction\\.js/'), 'ui/vite.config.js has the alias, and builds the file as CommonJS');
});

test('RL13 [AC7]: a table with `also` reads it from the address and writes it there, counts it among the filters on and drops the rows it doesn\'t keep; a table without it neither reads nor writes one', () => {
  const plain = { choices: ['all', 'x'], sorts: ['name'], sizes: [25], keeps: () => true, name: (r) => r.name, columns: { name: { kind: 'text', value: (r) => r.name } } };
  const spec = { ...plain, also: { values: ['all', 'a', 'b'], keeps: (r, v) => r.has.includes(v) } };
  const rows = [{ name: 'one', has: ['a'] }, { name: 'two', has: ['a', 'b'] }, { name: 'three', has: [] }];
  const at = (q, s = spec) => T_.readView(new URLSearchParams(q), s);
  assert(at('').also === 'all' && at('also=b').also === 'b' && at('also=c').also === 'all' && !('also' in at('also=b', plain)), show([at(''), at('also=b'), at('also=b', plain)]));
  assert(T_.withView(new URLSearchParams('keep=1'), at('also=b'), spec).toString() === 'keep=1&also=b' && T_.withView(new URLSearchParams('keep=1&also=b'), at(''), spec).toString() === 'keep=1', T_.withView(new URLSearchParams('keep=1'), at('also=b'), spec).toString());
  assert(T_.withView(new URLSearchParams('also=b'), at('', plain), plain).toString() === 'also=b', 'a table without it leaves the address alone');
  assert(T_.filtersOn(at('also=b'), spec) === 1 && T_.filtersOn(at(''), spec) === 0 && T_.filtersOn(at('also=b&choice=x&filter=t'), spec) === 3, 'counted');
  const got = T_.arrange(rows, at('also=b'), spec);
  assert(same(got.rows.map((r) => r.name), ['two']) && got.matched === 1 && got.total === 3, show(got));
  assert(T_.arrange(rows, at('also=b', plain), plain).rows.length === 3, 'as it was');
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
  console.log(`\ngraph-node-reduction-lib: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
