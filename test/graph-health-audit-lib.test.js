'use strict';
/**
 * The whole graph's Health Audit sub-tab "JSON Schemas and Property Trees": its words, the rows it makes of graph
 * check-json-schemas' answer (src/lib/explorerJsonSchemas.js), and what src/lib/explorerTable.js gains for it.
 *
 *   Story: engineering-team/stories/graph-health-audit/1-json-schemas-and-property-trees.md
 *   ADR:   engineering-team/decisions/graph-health-audit/0001-one-paged-read-judges-every-json-schema.md
 *   Plan:  engineering-team/stories/graph-health-audit/1-json-schemas-and-property-trees.test-plan.md
 *
 * Stack-free. The concepts are written by hand, in the shape of ADR Decision 1.
 *
 * What the plan fixes: explorerJsonSchemas.js exports auditOf(concepts, WORDS) and TABLE.
 *   auditOf → { summary, choices, without, rows }. summary and without are text, without null when every concept has a
 *     JSON Schema. choices is [{ key, template, count }], keys all, match, differs, no-section, unchecked and several.
 *     A row is { key, concept, name, of, firmware, hasSuperset, problem, schema, primary, tree, match }: key and concept
 *     are tapestryKeys, of is "1 of 2" or null, problem is true or false, schema, primary and match are
 *     { mark, words, line }, line null or text, and tree is { words }.
 *   TABLE is the spec that explorerTable.js reads for this table's view and rows.
 *   explorerTable.js: a spec may hold sizes (the view's `size`), which { values, keeps(row, value) } (the view's
 *     `which`), and keeps(row, choice).
 *
 *   JL1  [AC1, AC5] the words HA25 to HA36
 *   JL2  [AC1] rows: one for each JSON Schema, "1 of 2" for a concept with two, none for a concept with none; by name
 *   JL3  [AC1] the line that names the concepts with none
 *   JL4  [AC2, AC3] every result as its cells: marks, words and the reason
 *   JL5  [AC2] fields that differ, each kind counted in words, one in its own
 *   JL6  [AC2] the property tree's words
 *   JL12 [AC2] a property tree too large to count in leaves the cell empty, whatever Match's reason (review finding 1)
 *   JL7  [AC4] more than one JSON Schema: every row a problem, its Match its own
 *   JL8  [AC5] the summary and the choices, with their counts
 *   JL9  [AC6] the table: problems first, then by name; each sort both ways; each choice; firmware or not
 *   JL10       the module changes nothing it is given; its Vite alias
 *   JT1  [AC6] explorerTable: size in the view and the address
 *   JT2  [AC6] arrange and totalLine by the view's size
 *   JT3  [AC6] keeps and which: rows that fit more than one choice, and the second filter
 *   JT4        a table with none of the three reads, writes and arranges as before
 *
 * EXPECTED NOW (pre-implementation): all FAIL but JT4, a guard. WORDS has no HA25 to HA36, there is no
 * explorerJsonSchemas.js, and explorerTable.js knows no size, which or keeps.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ADR = 'ADR graph-health-audit/0001';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** The ADR's Decision 6 table, with Amendment 1's spelling of it and its HA36. */
const T = {
  HA25: 'This concept has {n} JSON Schema nodes. A concept should have one.',
  HA26: '{n} of {m} JSON Schemas match their property trees.',
  HA27: ['All {n}', 'Match {n}', 'Differ {n}', 'No section {n}', "Can't be compared {n}", 'More than one on a concept {n}'],
  HA28: ['{n} concepts have no JSON Schema, so they have no row: {names}.', '1 concept has no JSON Schema, so it has no row: {names}.'],
  HA29: ['Concept', 'JSON Schema', 'Primary property', 'Property tree', 'Match'],
  HA30: ['Present', 'None', "Can't be used", 'Missing', 'More than one', 'Match', 'Differs', 'No section', "Can't be compared", 'None needed'],
  HA31: '{i} of {n}',
  HA32: ['{h} of {f} fields', '{h} of 1 field', 'No fields, so none needed', 'No fields to look for'],
  HA33: ['{n} fields have no property node.', '1 field has no property node.', '{n} property nodes have no field in the JSON Schema.', '1 property node has no field in the JSON Schema.', '{n} fields have another type in the property tree.', '1 field has another type in the property tree.'],
  HA34: ['Sort and filter', 'Hide sort and filter', '{n} filters on', '1 filter on', 'Which concepts', 'All concepts', 'Firmware concepts', 'Not firmware', 'Sort by', 'Any problem', 'Order', 'Rows', 'Problems first', 'Problems last', 'Clear the filters'],
  HA35: 'No JSON Schema fits these filters.',
  HA36: ['{n} JSON Schemas', '1 JSON Schema', 'JSON Schemas', 'the JSON Schemas of this graph'],
};

function lib(name, wanted = []) {
  const file = path.join(ROOT, 'src/lib', `${name}.js`);
  assert(fs.existsSync(file), `src/lib/${name}.js does not exist yet (${ADR} Decision 5)`);
  const mod = require(file);
  const missing = wanted.filter((w) => typeof mod[w] === 'undefined');
  assert(missing.length === 0, `src/lib/${name}.js exports no ${missing.join(', ')}`);
  return mod;
}
const audit = (concepts) => lib('explorerJsonSchemas', ['auditOf']).auditOf(concepts, lib('explorerWords', ['WORDS']).WORDS);
const TABLE = () => lib('explorerJsonSchemas', ['TABLE']).TABLE;

// ── graph check-json-schemas' concepts, by hand ──────────────────────────────────────────────────────────────────

const PASS = { outcome: 'passes', cause: null };
const NONE = { schema: 0, tree: 0, type: 0 };
const MATCH = { ...PASS, blockedBy: null, unreadable: 0, differences: NONE };
const blocked = (by) => ({ ...MATCH, outcome: 'unchecked', cause: 'blocked', blockedBy: by });
let made = 100;
const js = (over = {}) => { made += 1; return { tapestryKey: uuid(made), name: `JSON schema ${made}`, tapestryJson: PASS, usable: { ...PASS, problem: null }, propertyTree: { ...PASS, primaryProperties: [uuid(4)] }, propertyTreeMatch: MATCH, fields: { named: 3, held: 3 }, ...over }; };
const concept = (n, name, schemas, over = {}) => ({ tapestryKey: uuid(n), name, key: name, firmware: false, hasSuperset: true, schemas, ...over });

const fields = (named, held) => ({ fields: { named, held } });
const differs = (d, named, held) => ({ propertyTreeMatch: { ...MATCH, outcome: 'fails', cause: 'differs', differences: { ...NONE, ...d } }, ...fields(named, held) });
const noSection = { propertyTreeMatch: { ...MATCH, outcome: 'fails', cause: 'no-section' }, fields: null };
const lost = (cause) => ({ tapestryJson: { outcome: 'fails', cause }, usable: { outcome: 'unchecked', cause: 'blocked', problem: null }, propertyTreeMatch: blocked('tapestryJson'), fields: null });
const unusable = (cause, problem = null) => ({ usable: { outcome: 'fails', cause, problem }, propertyTreeMatch: blocked('usable'), fields: null });
const noPrimary = { propertyTree: { outcome: 'fails', cause: 'none', primaryProperties: [] }, propertyTreeMatch: blocked('propertyTree'), ...fields(3, 0) };
const twoPrimaries = { propertyTree: { outcome: 'fails', cause: 'several', primaryProperties: [uuid(4), uuid(5)] }, propertyTreeMatch: blocked('propertyTree') };

const row1 = (over) => { const { rows } = audit([concept(1, 'dog', [js(over)])]); assert(rows.length === 1, `one row; got ${rows.length}`); return rows[0]; };
const cell = (c) => [c.mark, c.words, c.line];

// ── the tests ────────────────────────────────────────────────────────────────────────────────────────────────────

test('JL1 [AC1, AC5]: WORDS holds HA25 to HA36 exactly as the ADR gives them, one string as a string and several as a list', () => {
  const { WORDS } = lib('explorerWords', ['WORDS']);
  const wrong = Object.keys(T).filter((id) => !same(WORDS[id], T[id])).map((id) => `${id}: want ${show(T[id])}; got ${show(WORDS[id])}`);
  assert(wrong.length === 0, wrong.join('; '));
});

test('JL2 [AC1]: rows come by concept name, without case, a concept with no name last: one for each JSON Schema, keyed by it, with its concept\'s key, name, firmware and hasSuperset; a concept with two has two, "1 of 2" and "2 of 2", side by side though another concept shares its name; one with none has no row', () => {
  const two = [js(), js()];
  const { rows } = audit([
    concept(9, null, [js()]), concept(3, 'twin', two), concept(5, 'Bee', [js()], { firmware: true }), concept(7, 'bare', []),
    concept(2, 'twin', [js(), js()]), concept(8, 'ant', [js()], { hasSuperset: false }),
  ]);
  assert(same(rows.map((r) => [r.name, r.concept, r.of]), [['ant', uuid(8), null], ['Bee', uuid(5), null], ['twin', uuid(2), '1 of 2'], ['twin', uuid(2), '2 of 2'], ['twin', uuid(3), '1 of 2'], ['twin', uuid(3), '2 of 2'], [null, uuid(9), null]]), show(rows.map((r) => [r.name, r.concept, r.of])));
  assert(same(rows.slice(4, 6).map((r) => r.key), two.map((s) => s.tapestryKey)), 'each row is keyed by its JSON Schema');
  assert(same(rows.map((r) => r.firmware), [false, true, false, false, false, false, false]) && same(rows.map((r) => r.hasSuperset), [false, true, true, true, true, true, true]), 'firmware and hasSuperset are the concept\'s');
});

test('JL3 [AC1]: the concepts with no JSON Schema are counted and named by name in one line: "2 concepts have no JSON Schema, so they have no row: atom and tapestry value.", three as "a, b and c", one in its own words, one with no name as "no name of its own"; null when each has one', () => {
  const none = (names) => audit([concept(1, 'dog', [js()]), ...names.map((n, i) => concept(20 + i, n, []))]).without;
  for (const [names, want] of [
    [['tapestry value', 'atom'], '2 concepts have no JSON Schema, so they have no row: atom and tapestry value.'],
    [['c', 'a', 'b'], '3 concepts have no JSON Schema, so they have no row: a, b and c.'],
    [['atom'], '1 concept has no JSON Schema, so it has no row: atom.'],
    [[null], '1 concept has no JSON Schema, so it has no row: no name of its own.'],
    [[], null],
  ]) assert(none(names) === want, `want ${show(want)}; got ${show(none(names))}`);
});

test('JL4 [AC2, AC3]: each result gives its cells: "JSON Schema" is Present, None or Can\'t be used; "Primary property" is Present, Missing or More than one; "Match" is Match, Differs, No section or Can\'t be compared, with the mark check-concept\'s outcome has, and each but Match gives the reason that the concept\'s own tab gives', () => {
  const PROBLEM = 'data/type must be equal to one of the allowed values';
  const P = ['passes', 'Present'];
  const cant = (why) => ['unchecked', "Can't be compared", why];
  for (const [label, over, schema, primary, match] of [
    ['a match', {}, P, P, ['passes', 'Match', null]],
    ['nothing in the Tapestry LMDB', lost('missing'), ['fails', 'None'], P, cant('The Tapestry LMDB holds no Tapestry JSON for this JSON Schema.')],
    ['something unreadable there', lost('unreadable'), ['fails', "Can't be used"], P, cant("The Tapestry LMDB holds something for this JSON Schema that can't be read as JSON.")],
    ['no jsonSchema in it', unusable('no-section'), ['fails', "Can't be used"], P, cant('Its Tapestry JSON has no jsonSchema section.')],
    ['one that doesn\'t compile', unusable('no-compile', PROBLEM), ['fails', "Can't be used"], P, cant(`Its jsonSchema section can't be used as a JSON Schema: ${PROBLEM}`)],
    ['no primary property', noPrimary, P, ['fails', 'Missing'], cant('No primary property is joined to it.')],
    ['two primary properties', twoPrimaries, P, ['fails', 'More than one'], cant('More than one primary property is joined to it.')],
    ['nothing stored, and no primary property', { ...lost('missing'), propertyTree: noPrimary.propertyTree }, ['fails', 'None'], ['fails', 'Missing'], cant('The Tapestry LMDB holds no Tapestry JSON for this JSON Schema.')],
    ['no section', noSection, P, P, ['fails', 'No section', 'It has no section for its own concept.']],
    ['two property nodes that name no field', { propertyTreeMatch: { ...MATCH, outcome: 'unchecked', cause: 'unreadable', unreadable: 2 } }, P, P, cant("2 of its property nodes don't say which field they stand for.")],
    ['one that names none', { propertyTreeMatch: { ...MATCH, outcome: 'unchecked', cause: 'unreadable', unreadable: 1 } }, P, P, cant("1 of its property nodes doesn't say which field it stands for.")],
    ['a tree too large', { propertyTreeMatch: { ...MATCH, outcome: 'unchecked', cause: 'too-large' } }, P, P, cant('Its property tree is too large to check.')],
  ]) {
    const r = row1(over);
    const got = [cell(r.schema).slice(0, 2), cell(r.primary).slice(0, 2), cell(r.match)];
    assert(same(got, [schema, primary, match]), `${label}: want ${show([schema, primary, match])}; got ${show(got)}`);
    assert(r.problem === (label !== 'a match'), `${label}: problem is ${label !== 'a match'}`);
  }
});

test('JL5 [AC2]: fields that differ read "Differs", and the line counts each kind there is, those with no property node first, then property nodes with no field, then those of another type, one in its own words', () => {
  for (const [d, line] of [
    [{ schema: 3 }, '3 fields have no property node.'],
    [{ schema: 1 }, '1 field has no property node.'],
    [{ tree: 2 }, '2 property nodes have no field in the JSON Schema.'],
    [{ type: 1200 }, '1,200 fields have another type in the property tree.'],
    [{ schema: 1, tree: 1, type: 1 }, '1 field has no property node. 1 property node has no field in the JSON Schema. 1 field has another type in the property tree.'],
  ]) {
    const got = cell(row1(differs(d, 5, 2)).match);
    assert(same(got, ['fails', 'Differs', line]), `${show(d)}: want ${show(line)}; got ${show(got)}`);
  }
});

test('JL6 [AC2]: "Property tree" reads "2 of 5 fields", "0 of 1 field", "No fields, so none needed" for a JSON Schema with none, and "No fields to look for" with no section or no usable JSON Schema', () => {
  for (const [label, over, want] of [
    ['two of five', differs({ schema: 3 }, 5, 2), '2 of 5 fields'], ['none of one', differs({ schema: 1 }, 1, 0), '0 of 1 field'], ['1,200', fields(1200, 1200), '1,200 of 1,200 fields'],
    ['no fields', fields(0, 0), 'No fields, so none needed'], ['no section', noSection, 'No fields to look for'], ['nothing stored', lost('missing'), 'No fields to look for'], ['no primary property', noPrimary, '0 of 3 fields'],
  ]) assert(row1(over).tree.words === want, `${label}: want ${show(want)}; got ${show(row1(over).tree)}`);
});

test('JL12 [AC2]: with a property tree too large to count in, "Property tree" is empty, whatever Match\'s reason, and sorts last; a JSON Schema with no fields still says so', () => {
  const large = { propertyTreeMatch: { ...MATCH, outcome: 'unchecked', cause: 'too-large' }, ...fields(3, null) };
  for (const [label, over, want] of [['too large', large, null], ['too large, with two primary properties', { ...twoPrimaries, ...fields(3, null) }, null], ['too large, with no fields', { ...large, ...fields(0, null) }, 'No fields, so none needed']]) {
    assert(row1(over).tree.words === want, `${label}: want ${show(want)}; got ${show(row1(over).tree)}`);
  }
  assert(row1(large).share === null, `with no share to sort by; got ${show(row1(large).share)}`);
});

test('JL7 [AC4]: of a concept with two JSON Schemas, both rows are problems, also when both match, and each keeps its own Match', () => {
  const { rows } = audit([concept(1, 'horse', [js(), js(noPrimary)]), concept(2, 'pair', [js(), js()]), concept(3, 'sound', [js()])]);
  assert(same(rows.map((r) => [r.name, r.problem, r.match.words]), [['horse', true, 'Match'], ['horse', true, "Can't be compared"], ['pair', true, 'Match'], ['pair', true, 'Match'], ['sound', false, 'Match']]), show(rows.map((r) => [r.name, r.problem, r.match.words])));
});

/** Seven JSON Schemas of six concepts, and one concept with none. */
const MIXED = () => [
  concept(1, 'ape', [js(fields(2, 2))], { firmware: true }), concept(2, 'bat', [js(differs({ schema: 3 }, 4, 1))]), concept(3, 'cat', [js(noSection)], { firmware: true }),
  concept(4, 'dog', [js(lost('missing'))]), concept(5, 'eel', [js(), js(noPrimary)]), concept(6, 'fly', [js(fields(0, 0))]), concept(7, 'gnu', []),
];

test('JL8 [AC5]: the summary counts the rows that match, "3 of 7 JSON Schemas match their property trees."; the choices are All, Match and each kind of problem there is, with their counts, More than one counting both rows; on a graph with no problem, All and Match alone, 0 matches included', () => {
  const a = audit(MIXED());
  assert(a.summary === '3 of 7 JSON Schemas match their property trees.', show(a.summary));
  assert(same(a.choices.map((c) => [c.key, c.template, c.count]), [['all', T.HA27[0], 7], ['match', T.HA27[1], 3], ['differs', T.HA27[2], 1], ['no-section', T.HA27[3], 1], ['unchecked', T.HA27[4], 2], ['several', T.HA27[5], 2]]), show(a.choices));
  assert(same(audit([concept(1, 'a', [js()])]).choices.map((c) => [c.key, c.count]), [['all', 1], ['match', 1]]), 'no choice for a problem no row has');
  assert(same(audit([concept(1, 'a', [js(noSection)])]).choices.map((c) => [c.key, c.count]), [['all', 1], ['match', 0], ['no-section', 1]]), 'Match stays, with 0');
});

test('JL9 [AC6]: TABLE opens on problems first, then by name, and turns round; each column sorts both ways, a row with no fields to count last either way; each choice keeps its rows, a row of two JSON Schemas under its result and under More than one; firmware or not keeps its own', () => {
  const T1 = lib('explorerTable', ['arrange', 'readView']);
  const { rows } = audit(MIXED());
  const names = (query) => { const v = T1.readView(new URLSearchParams(query), TABLE()); return T1.arrange(rows, v, TABLE()).rows.map((r) => r.name + (r.of ? r.of[0] : '')).join(' '); };
  for (const [query, want] of [
    ['', 'bat cat dog eel1 eel2 ape fly'], ['dir=desc', 'ape fly bat cat dog eel1 eel2'],
    ['sort=name', 'ape bat cat dog eel1 eel2 fly'], ['sort=name&dir=desc', 'fly eel1 eel2 dog cat bat ape'],
    ['sort=schema', 'dog ape bat cat eel1 eel2 fly'], ['sort=schema&dir=desc', 'ape bat cat eel1 eel2 fly dog'],
    ['sort=primary', 'eel2 ape bat cat dog eel1 fly'],
    ['sort=match', 'cat dog eel2 bat ape eel1 fly'], ['sort=match&dir=desc', 'ape eel1 fly bat dog eel2 cat'],
    ['choice=match', 'eel1 ape fly'], ['choice=differs', 'bat'], ['choice=no-section', 'cat'], ['choice=unchecked', 'dog eel2'], ['choice=several', 'eel1 eel2'],
    ['which=firmware', 'cat ape'], ['which=not-firmware', 'bat dog eel1 eel2 fly'], ['which=firmware&choice=match', 'ape'],
    ['filter=E', 'eel1 eel2 ape'], ['filter=e&choice=several&which=firmware', ''],
  ]) assert(names(query) === want, `?${query}: want ${show(want)}; got ${show(names(query))}`);
  const tree = names('sort=tree').split(' ');
  assert(tree.slice(0, 2).join(' ') === 'eel2 bat' && tree.slice(-2).join(' ') === 'cat dog', `sort=tree: the smallest share of fields first, and cat and dog, with none to look for, last; got ${show(tree)}`);
  assert(names('sort=tree&dir=desc').endsWith('cat dog'), `and last the other way too; got ${show(names('sort=tree&dir=desc'))}`);
  assert(same(TABLE().sizes, [25, 50, 100]), `25, 50 or 100 rows a page; got ${show(TABLE().sizes)}`);
});

test('JL10: auditOf changes nothing in the concepts it is given; with none at all it gives no row and no line; ui/vite.config.js aliases @tapestry/explorerJsonSchemas to src/lib/explorerJsonSchemas.js and lists it in build.commonjsOptions.include', () => {
  const given = MIXED();
  const before = show(given);
  audit(given);
  assert(show(given) === before, 'the concepts are as they were');
  const none = audit([]);
  assert(none.rows.length === 0 && none.without === null, show(none));
  const vite = fs.readFileSync(path.join(ROOT, 'ui/vite.config.js'), 'utf8');
  assert(/['"]@tapestry\/explorerJsonSchemas['"]\s*:/.test(vite), 'ui/vite.config.js has the alias');
  assert((vite.match(/include:\s*\[.*\]/g) || []).join(' ').includes('explorerJsonSchemas'), 'and its place in build.commonjsOptions.include');
});

// ── explorerTable.js ─────────────────────────────────────────────────────────────────────────────────────────────

const PLAIN = { choices: ['all', 'odd'], sorts: ['name'], name: (r) => r.name, choice: (r) => (r.n % 2 ? 'odd' : 'even'), columns: { name: { kind: 'text', value: (r) => r.name } } };
const FULL = { ...PLAIN, choices: ['all', 'odd', 'three'], sizes: [25, 50, 100], which: { values: ['all', 'low', 'high'], keeps: (r, v) => (v === 'low') === (r.n <= 30) }, keeps: (r, c) => (c === 'odd' ? r.n % 2 === 1 : r.n % 3 === 0) };
const ROWS = (n) => Array.from({ length: n }, (_, i) => ({ n: i + 1, name: `row ${String(i + 1).padStart(3, '0')}` }));
const table = () => lib('explorerTable', ['readView', 'viewParams', 'withView', 'arrange', 'totalLine']);

test('JT1 [AC6]: a spec with sizes gives the view a size, and one with which a which, the first of each unless the address names another it holds; viewParams writes each that is not the first, and withView puts them in the place of the old', () => {
  const { readView, viewParams, withView } = table();
  const view = (q) => readView(new URLSearchParams(q), FULL);
  for (const [q, size, which] of [['', 25, 'all'], ['size=50&which=low', 50, 'low'], ['size=100', 100, 'all'], ['size=30&which=mid', 25, 'all'], ['size=050', 25, 'all']]) assert(view(q).size === size && view(q).which === which, `?${q}: want ${show([size, which])}; got ${show(view(q))}`);
  assert(viewParams(view(''), FULL).toString() === '', `the first of each stays out; got ${viewParams(view(''), FULL)}`);
  const out = viewParams({ ...view(''), size: 50, which: 'high' }, FULL);
  assert(out.get('size') === '50' && out.get('which') === 'high', String(out));
  const moved = withView(new URLSearchParams('graph=k&size=50&which=low&page=2'), view('size=100'), FULL);
  assert(same([moved.getAll('graph'), moved.getAll('size'), moved.getAll('which'), moved.getAll('page')], [['k'], ['100'], [], []]), String(moved));
});

test('JT2 [AC6]: arrange pages by the view\'s size and clamps to the pages it leaves; totalLine counts by it: "1 to 50 of 60", all 60 on a page of 100, and with a filter on, "m of n" when they fit one page', () => {
  const { arrange, readView, totalLine } = table();
  const at = (q, rows = ROWS(60)) => { const v = readView(new URLSearchParams(q), FULL); const a = arrange(rows, v, FULL); return [a.rows.length, a.page, a.pages, a.start, a.end, totalLine(a, v)]; };
  for (const [q, want] of [
    ['', [25, 1, 3, 1, 25, { id: 'X72', values: { a: 1, b: 25, n: 60 } }]],
    ['size=50', [50, 1, 2, 1, 50, { id: 'X72', values: { a: 1, b: 50, n: 60 } }]],
    ['size=50&page=9', [10, 2, 2, 51, 60, { id: 'X72', values: { a: 51, b: 60, n: 60 } }]],
    ['size=100', [60, 1, 1, 1, 60, { id: 'L20', values: { n: 60 } }]],
    ['choice=odd', [25, 1, 2, 1, 25, { id: 'X74', values: { a: 1, b: 25, m: 30, n: 60 } }]],
    ['choice=odd&size=50', [30, 1, 1, 1, 30, { id: 'X73', values: { m: 30, n: 60 } }]],
  ]) assert(same(at(q), want), `?${q}: want ${show(want)}; got ${show(at(q))}`);
});

test('JT3 [AC6]: a spec with keeps lets a row fit more than one choice; which is a filter beside the choice and the name, and the total line counts it as one', () => {
  const { arrange, readView, totalLine } = table();
  const at = (q) => { const v = readView(new URLSearchParams(q), FULL); const a = arrange(ROWS(60), v, FULL); return [a.matched, a.total, totalLine(a, v)]; };
  const six = arrange(ROWS(9), readView(new URLSearchParams('choice=three'), FULL), FULL).rows.map((r) => r.n);
  const odd = arrange(ROWS(9), readView(new URLSearchParams('choice=odd'), FULL), FULL).rows.map((r) => r.n);
  assert(same([six, odd], [[3, 6, 9], [1, 3, 5, 7, 9]]), `3 and 9 are in both; got ${show([six, odd])}`);
  assert(same(at('which=low'), [30, 60, { id: 'X74', values: { a: 1, b: 25, m: 30, n: 60 } }]), show(at('which=low')));
  assert(same(at('which=low&choice=three'), [10, 60, { id: 'X73', values: { m: 10, n: 60 } }]), show(at('which=low&choice=three')));
});

test('JT4: a spec with none of the three has no size and no which in its view, whatever the address says, keeps them in the address as parts of someone else\'s, pages by 25, and keeps the rows whose choice it is', () => {
  const { readView, viewParams, withView, arrange, totalLine } = table();
  const v = readView(new URLSearchParams('size=50&which=low&choice=odd'), PLAIN);
  assert(same(Object.keys(v), ['filter', 'choice', 'sort', 'dir', 'page']), show(v));
  assert(viewParams(v, PLAIN).toString() === 'choice=odd', String(viewParams(v, PLAIN)));
  assert(withView(new URLSearchParams('size=50&page=2'), v, PLAIN).toString() === 'size=50&choice=odd', String(withView(new URLSearchParams('size=50&page=2'), v, PLAIN)));
  const a = arrange(ROWS(60), v, PLAIN);
  assert(a.rows.length === 25 && a.matched === 30 && a.pages === 2 && totalLine(a, v).id === 'X74', show([a.rows.length, a.matched, a.pages]));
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
  console.log(`\ngraph-health-audit-lib: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
