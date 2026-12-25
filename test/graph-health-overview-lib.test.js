'use strict';
/**
 * The whole graph's Health Audit "Overview": its words, the graph's mark that auditOf gains, and the pure module that
 * makes the five rows.
 *
 *   Story: engineering-team/stories/graph-health-overview/1-json-schemas-on-the-overview.md (OL1 to OL8), and
 *          engineering-team/stories/graph-health-overview/3-node-status-on-the-overview.md (OL9 to OL13)
 *   ADR:   engineering-team/decisions/graph-health-overview/0001-the-overview-counts-with-the-sub-tabs-own-module.md
 *          engineering-team/decisions/graph-health-overview/0003-the-overview-runs-node-status-own-reader.md
 *   Plan:  beside each story, …test-plan.md
 *
 * Stack-free.
 *
 * What the plan fixes:
 *   auditOf(concepts, WORDS).mark   'fails' | 'unchecked' | 'passes' | null with no row
 *   explorerGraphHealth.overviewOf({ schemas, nodes }, WORDS) → { line, rows }
 *        schemas  { state, audit }: the read's state, 'reading', 'in' or 'failed', and auditOf's answer or null
 *        nodes    { state, status, words }: the first read's state, explorerNodeStatus.js's statusOf answer or null, and how
 *                 far validation is: 'checking', 'in' or 'failed'
 *        line     the overall line
 *        rows     five rows { id, label, state, mark, line, links }. id: orphans, validation, uniqueness, jsonSchemas,
 *                 reduction. state: 'reading', 'failed', 'checking', 'stopped' or 'in'. links: { words, part, choice }, part
 *                 the sub-tab, choice a key of its table's choices, or null for the whole table. A row that is 'reading' or
 *                 'failed' has mark null, line null and no links: the tab draws the state there.
 *   statusOf's check validation has short: true when the graph has too many words to list, and only then.
 *
 *   OL1 [AC3, AC4, AC7] the three new strings
 *   OL2 [AC1]           five rows in order
 *   OL3 [AC3]           the mark, for each kind of fault alone
 *   OL4 [AC3]           a failure outweighs what could not be checked; a concept with none changes nothing
 *   OL5 [AC3, AC4]      the line and the links; a kind with none is left out
 *   OL6 [AC5]           the line, counts and order are auditOf's own, over many mixes
 *   OL7 [AC3, AC6]      no JSON Schema; no audit yet
 *   OL8                 it changes nothing it is given; the Vite alias
 *
 *   Story #3:
 *   OL9  [AC3]          the four new strings, HA56
 *   OL10 [AC1, AC2, AC6] the four rows are statusOf's checks, with its choices as links to Node Status
 *   OL11 [AC4, AC5]     each row's state, and what a row shows in it
 *   OL12 [AC3, AC4]     the overall line, for every mix of results
 *   OL13 [AC3]          a check with nothing to check isn't counted; a graph with too many words couldn't be checked
 *
 * EXPECTED NOW (before story #3's implementation): OL1 PASSES; all others FAIL. overviewOf takes the audit alone, and there
 * is no HA56.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const { WORDS } = require(path.join(ROOT, 'src/lib/explorerWords.js'));
const { auditOf } = require(path.join(ROOT, 'src/lib/explorerJsonSchemas.js'));
const { statusOf, wordKeys } = require(path.join(ROOT, 'src/lib/explorerNodeStatus.js'));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const NOT_READ = { state: 'reading', status: null, words: 'checking' };
/** The Overview of both reads. */
function overview(schemas, nodes) {
  let got;
  try { got = require(path.join(ROOT, 'src/lib/explorerGraphHealth.js')).overviewOf({ schemas, nodes }, WORDS); } catch (e) { got = `an error, ${e.message}`; }
  assert(got && typeof got.line === 'string' && Array.isArray(got.rows), `overviewOf gives { line, rows } (ADR graph-health-overview/0003 Decision 2); got ${show(got).slice(0, 200)}`);
  return got;
}
/** Its rows with the audit in, or still read, and the nodes not read yet. */
const overviewOf = (audit) => overview({ state: audit ? 'in' : 'reading', audit }, NOT_READ).rows;
const linksOf = (row) => row.links.map((l) => [l.words, l.part, l.choice]);

// ── graph check-json-schemas' concepts, by hand ──────────────────────────────────────────────────────────────────

const PASS = { outcome: 'passes', cause: null };
const NONE = { schema: 0, tree: 0, type: 0 };
const MATCH = { ...PASS, blockedBy: null, unreadable: 0, differences: NONE };
const blocked = (by) => ({ ...MATCH, outcome: 'unchecked', cause: 'blocked', blockedBy: by });
let made = 100;
const js = (over = {}) => { made += 1; return { tapestryKey: uuid(made), name: `JSON schema ${made}`, tapestryJson: PASS, usable: { ...PASS, problem: null }, propertyTree: { ...PASS, primaryProperties: [uuid(4)] }, propertyTreeMatch: MATCH, fields: { named: 3, held: 3 }, ...over }; };
let n = 0;
const concept = (...schemas) => { n += 1; return { tapestryKey: uuid(n), name: `concept ${n}`, key: `concept ${n}`, firmware: false, hasSuperset: true, schemas }; };

const differs = { propertyTreeMatch: { ...MATCH, outcome: 'fails', cause: 'differs', differences: { ...NONE, schema: 3 } }, fields: { named: 5, held: 2 } };
const noSection = { propertyTreeMatch: { ...MATCH, outcome: 'fails', cause: 'no-section' }, fields: null };
const nothingStored = { tapestryJson: { outcome: 'fails', cause: 'missing' }, usable: { outcome: 'unchecked', cause: 'blocked', problem: null }, propertyTreeMatch: blocked('tapestryJson'), fields: null };
const unusable = { usable: { outcome: 'fails', cause: 'no-section', problem: null }, propertyTreeMatch: blocked('usable'), fields: null };
const noPrimary = { propertyTree: { outcome: 'fails', cause: 'none', primaryProperties: [] }, propertyTreeMatch: blocked('propertyTree'), fields: { named: 3, held: 0 } };
const tooLarge = { propertyTreeMatch: { ...MATCH, outcome: 'unchecked', cause: 'too-large' }, fields: { named: 3, held: null } };
const unreadable = { propertyTreeMatch: { ...MATCH, outcome: 'unchecked', cause: 'unreadable', unreadable: 2 } };

const audit = (...concepts) => auditOf(concepts, WORDS);
const jsonRow = (a) => overviewOf(a).find((r) => r.id === 'jsonSchemas');
const FULL = ['Open the full table', 'json-schemas', null];
const jsonLink = (words, choice) => [words, 'json-schemas', choice];

// ── Node Status's two answers, by hand ───────────────────────────────────────────────────────────────────────────

const NO_ORPHANS = { total: 0, tags: 0, changes: 0, people: 0, cards: 0, others: 0 };
const FINE = { outcome: 'passes', missing: 0, shared: 0, sharers: 0 };
const node = (i, over = {}) => ({ tapestryKey: uuid(5000 + i), name: `node ${i}`, kind: 'word', concepts: [0], orphan: false, key: 'unique', holders: 1, reduced: false, ...over });
const answer = (rows, over = {}) => ({ total: rows.length, words: rows.filter((r) => r.kind === 'word').length, reduced: rows.filter((r) => r.reduced).length, orphans: NO_ORPHANS, keys: FINE, listed: true, concepts: [{ tapestryKey: uuid(4999), name: 'dog' }], rows, ...over });
const entry = (outcome, causes = []) => ({ outcome, causes, concepts: [] });
const checkedOf = (map) => new Map(Object.entries(map).map(([i, e]) => [uuid(5000 + Number(i)), e]));
const nodesOf = (a, checked = new Map(), words = 'in') => ({ state: 'in', status: statusOf(a, checked, words, WORDS), words });

/** Four words, one of each result, one reduced; an orphan with a row and 1,199 without; a word with no tapestryKey. */
const MIXED = () => answer([node(1), node(2), node(3), node(4, { reduced: true }), node(5, { tapestryKey: null, key: 'missing', holders: null }), node(6, { kind: 'outside', concepts: [], orphan: true })],
  { total: 1300, orphans: { ...NO_ORPHANS, total: 1200, tags: 1199, others: 1 }, keys: { ...FINE, outcome: 'fails', missing: 1 } });
const RESULTS = () => checkedOf({ 1: entry('passes'), 2: entry('fails', ['no-json']), 3: entry('unchecked', ['unreadable-json']), 4: entry(null) });
/** A graph where every check passes. */
const SOUND = () => answer([node(1), node(2)]);
const SOUND_RESULTS = () => checkedOf({ 1: entry('passes'), 2: entry('passes') });
const schemasIn = (...concepts) => ({ state: 'in', audit: audit(...concepts) });
const both = () => overview(schemasIn(concept(js())), nodesOf(MIXED(), RESULTS()));
const rowIn = (o, id) => o.rows.find((x) => x.id === id);

// ── the tests ────────────────────────────────────────────────────────────────────────────────────────────────────

test('OL1 [AC3, AC4, AC7]: WORDS holds HA37 "This graph has no JSON Schemas.", HA38 "Open the full table" and HA39 "Database stats"', () => {
  assert(same([WORDS.HA37, WORDS.HA38, WORDS.HA39], ['This graph has no JSON Schemas.', 'Open the full table', 'Database stats']), show([WORDS.HA37, WORDS.HA38, WORDS.HA39]));
});

test('OL2 [AC1]: five rows: "Orphans", "Validation", "Uniqueness", "JSON Schemas and Property Trees", "Reduction", whatever is in', () => {
  const want = [['orphans', 'Orphans'], ['validation', 'Validation'], ['uniqueness', 'Uniqueness'], ['jsonSchemas', 'JSON Schemas and Property Trees'], ['reduction', 'Reduction']];
  for (const rows of [overviewOf(audit(concept(js()))), overviewOf(null), both().rows]) assert(same(rows.map((r) => [r.id, r.label]), want), show(rows.map((r) => [r.id, r.label])));
  assert(!show([overviewOf(null), both()]).includes('Not built yet'), 'no check is "Not built yet"');
});

test('OL3 [AC3; ADR Decision 2]: beside one that matches, any single result that fails makes the graph\'s mark "fails", also where Match itself could not be checked; a property tree too large, or that can\'t be read, makes it "unchecked"; two that match on one concept make it "fails"', () => {
  for (const [label, over, want] of [
    ['all match', {}, 'passes'], ['differs', differs, 'fails'], ['no section', noSection, 'fails'], ['nothing stored', nothingStored, 'fails'],
    ['one that can\'t be used', unusable, 'fails'], ['no primary property', noPrimary, 'fails'], ['too large', tooLarge, 'unchecked'], ['a tree that can\'t be read', unreadable, 'unchecked'],
  ]) {
    const a = audit(concept(js()), concept(js(over)));
    assert(a.mark === want && jsonRow(a).mark === want, `${label}: want ${want}; auditOf gives ${show(a.mark)}`);
  }
  assert(audit(concept(js(), js())).mark === 'fails', 'two that match on one concept');
});

test('OL4 [AC3]: a failure outweighs what could not be checked, in either order; a concept with no JSON Schema changes no mark and is not mentioned', () => {
  assert(audit(concept(js(tooLarge)), concept(js(differs))).mark === 'fails' && audit(concept(js(differs)), concept(js(tooLarge))).mark === 'fails', 'fails, in either order');
  const a = audit(concept(js()), concept());
  assert(a.mark === 'passes' && same(jsonRow(a), jsonRow(audit(concept(js())))), show(jsonRow(a)));
});

test('OL5 [AC3, AC4]: the row reads "1 of 6 JSON Schemas match their property trees.", then links each kind of problem, with its count and its choice, then the full table; when all match it links the full table alone', () => {
  const row = jsonRow(audit(concept(js()), concept(js(differs)), concept(js(differs)), concept(js(noSection)), concept(js(noPrimary)), concept(js(tooLarge))));
  assert(row.line === '1 of 6 JSON Schemas match their property trees.', show(row.line));
  assert(same(linksOf(row), [jsonLink('Differ 2', 'differs'), jsonLink('No section 1', 'no-section'), jsonLink("Can't be compared 2", 'unchecked'), FULL]), show(row.links));
  const several = jsonRow(audit(concept(js(), js())));
  assert(same(linksOf(several), [jsonLink('More than one on a concept 2', 'several'), FULL]), show(several.links));
  const fine = jsonRow(audit(concept(js())));
  assert(fine.line === '1 of 1 JSON Schemas match their property trees.' && same(linksOf(fine), [FULL]), show(fine));
});

test('OL6 [AC5]: over every mix of two concepts, the line is the sub-tab\'s summary, and the links are its problem choices, in its order with its counts', () => {
  const kinds = [{}, differs, noSection, nothingStored, unusable, noPrimary, tooLarge, unreadable];
  for (const x of kinds) for (const y of kinds) for (const a of [audit(concept(js(x)), concept(js(y))), audit(concept(js(x), js(y)))]) {
    const row = jsonRow(a);
    const want = a.choices.filter((c) => c.key !== 'all' && c.key !== 'match').map((c) => jsonLink(c.template.replace('{n}', c.count), c.key));
    assert(row.line === a.summary && same(linksOf(row), [...want, FULL]) && row.mark === a.mark, show([row, a.choices]));
    assert((row.mark === 'passes') === (want.length === 0), `it passes just when no problem is counted: ${show(row)}`);
  }
});

test('OL7 [AC3, AC6]: with no JSON Schema the row says "This graph has no JSON Schemas.", with no mark and the full table\'s link; with no audit yet it has no mark, no line and no link, and the other rows are as ever', () => {
  for (const a of [audit(), audit(concept())]) {
    const row = jsonRow(a);
    assert(a.mark === null && row.mark === null && row.line === 'This graph has no JSON Schemas.' && same(linksOf(row), [FULL]), show(row));
  }
  const rows = overviewOf(null);
  const row = rows.find((r) => r.id === 'jsonSchemas');
  assert(rows.length === 5 && row.mark === null && row.line === null && same(row.links, []), show(row));
  const others = (list) => list.filter((r) => r.id !== 'jsonSchemas');
  assert(same(others(rows), others(overviewOf(audit(concept(js()))))), 'the other rows');
});

test('OL8: overviewOf changes nothing it is given; ui/vite.config.js aliases @tapestry/explorerGraphHealth and lists it in build.commonjsOptions.include', () => {
  const a = audit(concept(js(differs)), concept(js()));
  const nodes = nodesOf(MIXED(), RESULTS());
  const before = show([a, nodes]);
  overview({ state: 'in', audit: a }, nodes);
  assert(show([a, nodes]) === before, 'the audit and the status are as they were');
  const vite = fs.readFileSync(path.join(ROOT, 'ui/vite.config.js'), 'utf8');
  assert(/['"]@tapestry\/explorerGraphHealth['"]\s*:/.test(vite) && (vite.match(/include:\s*\[.*\]/g) || []).join(' ').includes('explorerGraphHealth'), 'the alias and its place in include');
});

test('OL9 [AC3]: WORDS holds HA56, the overall line\'s four sentences', () => {
  const want = ['All {m} checks pass.', "{n} of {m} checks don't pass.", "1 of {m} checks doesn't pass.", "{n} couldn't be checked."];
  assert(same(WORDS.HA56, want), `want ${show(want)}; got ${show(WORDS.HA56)}`);
});

test('OL10 [AC1, AC2, AC6]: the four rows have the marks and sentences of Node Status, and link its choices, each with its count: orphans; the words that fail, then those that can\'t be checked; tapestryKey problems; the reduced words; a kind with no row is left out, though it is counted in the sentence', () => {
  const said = (o) => o.rows.filter((r) => r.id !== 'jsonSchemas').map((r) => [r.id, r.mark, r.line, linksOf(r)]);
  const at = (words, choice) => [words, 'node-status', choice];
  const want = [
    ['orphans', 'fails', '1,200 nodes are in no concept: 1,199 tags and 1 other.', [at('Orphans 1', 'orphan')]],
    ['validation', 'fails', "1 of 5 words doesn't validate. 2 can't be checked.", [at("Don't validate 1", 'fails'), at("Can't be checked 2", 'unchecked')]],
    ['uniqueness', 'fails', 'This graph has 1,300 nodes. 1 node has no tapestryKey.', [at('tapestryKey problems 1', 'key')]],
    ['reduction', null, '1 of 5 words is in its reduced state.', [at('Reduced 1', 'reduced')]],
  ];
  assert(same(said(both()), want), `want ${show(want)}; got ${show(said(both()))}`);
  const tagsOnly = nodesOf(answer([node(1)], { orphans: { ...NO_ORPHANS, total: 9, tags: 9 } }), checkedOf({ 1: entry('passes') }));
  assert(same(said(overview(schemasIn(), tagsOnly)).map(([, mark, , links]) => [mark, links]), [['fails', []], ['passes', []], ['passes', []], [null, []]]), 'nine orphans with no row, and no problem elsewhere: no link');
  const many = Array.from({ length: 1234 }, (_, i) => node(i, { reduced: true }));
  assert(same(linksOf(rowIn(overview(schemasIn(), nodesOf(answer(many), new Map(), 'checking')), 'reduction')), [at('Reduced 1,234', 'reduced')]), 'thousands with a comma');
});

test('OL11 [AC4, AC5]: a row says its own state: while its read is out, or after it failed, it has no mark, sentence or link, and the other read\'s rows stand; while validation runs, or after it stopped, its row counts what is checked, with no mark and no link, and the other rows are as they will be', () => {
  const done = nodesOf(MIXED(), RESULTS());
  const empty = (r) => r.mark === null && r.line === null && same(r.links, []);
  for (const state of ['reading', 'failed']) {
    const a = overview(schemasIn(concept(js())), { state, status: null, words: 'checking' });
    for (const r of a.rows) assert(r.id === 'jsonSchemas' ? r.state === 'in' && r.mark === 'passes' : r.state === state && empty(r), `nodes ${state}: ${show(r)}`);
    const b = overview({ state, audit: null }, done);
    for (const r of b.rows) assert(r.id === 'jsonSchemas' ? r.state === state && empty(r) : r.state === 'in' && r.line, `schemas ${state}: ${show(r)}`);
  }
  for (const [words, state] of [['checking', 'checking'], ['failed', 'stopped']]) {
    const o = overview(schemasIn(concept(js())), nodesOf(MIXED(), checkedOf({ 1: entry('passes'), 2: entry('fails', ['no-json']) }), words));
    const v = rowIn(o, 'validation');
    assert(same([v.state, v.mark, v.line, v.links], [state, null, "Checked 3 of 5 words. 1 doesn't validate so far.", []]), show(v));
    for (const id of ['orphans', 'uniqueness', 'reduction', 'jsonSchemas']) assert(same(rowIn(o, id), rowIn(overview(schemasIn(concept(js())), done), id)), `${words}: ${id} stands; got ${show(rowIn(o, id))}`);
  }
  assert(both().rows.every((r) => r.state === 'in'), 'with all in, each is in');
});

test('OL12 [AC3, AC4]: the overall line says "Checking…" until every check has ended; then that all pass, or how many don\'t, one in its own words, and how many couldn\'t be checked: a mark that says so, a read that failed, or validation that stopped; Reduction never counts', () => {
  const good = schemasIn(concept(js()));
  const bad = schemasIn(concept(js(differs)));
  const cant = schemasIn(concept(js(tooLarge)));
  const sound = nodesOf(SOUND(), SOUND_RESULTS());
  const orphaned = nodesOf(answer([node(1)], { orphans: { ...NO_ORPHANS, total: 1, tags: 1 } }), checkedOf({ 1: entry('passes') }));
  const mixed = nodesOf(MIXED(), RESULTS());
  const stopped = nodesOf(SOUND(), checkedOf({ 1: entry('passes') }), 'failed');
  const gone = { state: 'failed', status: null, words: 'checking' };
  for (const [label, schemas, nodes, want] of [
    ['all pass', good, sound, 'All 4 checks pass.'],
    ['one fails', bad, sound, "1 of 4 checks doesn't pass."],
    ['another one', good, orphaned, "1 of 4 checks doesn't pass."],
    ['two', bad, orphaned, "2 of 4 checks don't pass."],
    ['three', good, mixed, "3 of 4 checks don't pass."],
    ['all four', bad, mixed, "4 of 4 checks don't pass."],
    ['one can\'t be checked', cant, sound, "1 couldn't be checked."],
    ['one fails, one can\'t be checked', cant, orphaned, "1 of 4 checks doesn't pass. 1 couldn't be checked."],
    ['the JSON Schemas not read', { state: 'failed', audit: null }, mixed, "3 of 4 checks don't pass. 1 couldn't be checked."],
    ['the nodes not read', bad, gone, "1 of 4 checks doesn't pass. 3 couldn't be checked."],
    ['neither read', { state: 'failed', audit: null }, gone, "4 couldn't be checked."],
    ['validation stopped', good, stopped, "1 couldn't be checked."],
    ['shared keys not looked for', good, nodesOf(answer([node(1)], { keys: { outcome: 'unchecked', missing: 0, shared: null, sharers: null } }), checkedOf({ 1: entry('passes') })), "1 couldn't be checked."],
    ['the JSON Schemas still read', { state: 'reading', audit: null }, mixed, 'Checking…'],
    ['the nodes still read', bad, NOT_READ, 'Checking…'],
    ['one read failed, the other out', { state: 'failed', audit: null }, NOT_READ, 'Checking…'],
    ['validation runs', bad, nodesOf(MIXED(), new Map(), 'checking'), 'Checking…'],
  ]) { const { line } = overview(schemas, nodes); assert(line === want, `${label}: want ${show(want)}; got ${show(line)}`); }
});

test('OL13 [AC3]: with no JSON Schema, or no word, that check isn\'t counted; with too many words to list, validation couldn\'t be checked: its row says why, with no mark, and statusOf\'s check says short: true, which no other does', () => {
  const none = nodesOf(answer([]));
  const lineOf = (schemas, nodes) => overview(schemas, nodes).line;
  assert(lineOf(schemasIn(), nodesOf(SOUND(), SOUND_RESULTS())) === 'All 3 checks pass.', 'no JSON Schema');
  assert(lineOf(schemasIn(concept(js())), none) === 'All 3 checks pass.' && lineOf(schemasIn(), none) === 'All 2 checks pass.', show([lineOf(schemasIn(concept(js())), none), lineOf(schemasIn(), none)]));
  const vast = nodesOf(answer([], { total: 4000000, words: 60000, listed: false, concepts: [] }));
  const o = overview(schemasIn(concept(js())), vast);
  assert(o.line === "1 couldn't be checked." && same([rowIn(o, 'validation').mark, rowIn(o, 'validation').line], [null, 'Not checked, because this graph has too many words to list.']), show(o));
  const short = (nodes) => nodes.status.checks.filter((c) => c.short === true).map((c) => c.id);
  assert(same([short(vast), short(none), short(nodesOf(MIXED(), RESULTS()))], [['validation'], [], []]), show([short(vast), short(none)]));
  assert(wordKeys(answer([])).length === 0, 'guard: nothing to send');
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
  console.log(`\ngraph-health-overview-lib: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
