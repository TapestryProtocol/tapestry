'use strict';
/**
 * The whole graph's Health Audit "Overview": its words, the graph's mark that auditOf gains, and the pure module that
 * makes the five rows.
 *
 *   Story: engineering-team/stories/graph-health-overview/1-json-schemas-on-the-overview.md
 *   ADR:   engineering-team/decisions/graph-health-overview/0001-the-overview-counts-with-the-sub-tabs-own-module.md
 *   Plan:  engineering-team/stories/graph-health-overview/1-json-schemas-on-the-overview.test-plan.md
 *
 * Stack-free.
 *
 * What the plan fixes:
 *   auditOf(concepts, WORDS).mark   'fails' | 'unchecked' | 'passes' | null with no row
 *   explorerGraphHealth.overviewOf(audit | null, WORDS)
 *        five rows { id, label, mark, line, links }. id: orphans, validation, uniqueness, jsonSchemas, reduction.
 *        links: { words, choice }, choice a key of the table's choices, or null for the whole table. With no audit the
 *        JSON Schemas row has mark null, line null and no links: the tab draws the read's state there.
 *
 *   OL1 [AC3, AC4, AC7] the three new strings
 *   OL2 [AC1, AC2]      five rows in order; the four not built
 *   OL3 [AC3]           the mark, for each kind of fault alone
 *   OL4 [AC3]           a failure outweighs what could not be checked; a concept with none changes nothing
 *   OL5 [AC3, AC4]      the line and the links; a kind with none is left out
 *   OL6 [AC5]           the line, counts and order are auditOf's own, over many mixes
 *   OL7 [AC3, AC6]      no JSON Schema; no audit yet
 *   OL8                 it changes nothing it is given; the Vite alias
 *
 * EXPECTED NOW (pre-implementation): all FAIL. There is no mark, no HA37 to HA39 and no explorerGraphHealth.js.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const { WORDS } = require(path.join(ROOT, 'src/lib/explorerWords.js'));
const { auditOf } = require(path.join(ROOT, 'src/lib/explorerJsonSchemas.js'));

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function overviewOf(audit) {
  const file = path.join(ROOT, 'src/lib/explorerGraphHealth.js');
  assert(fs.existsSync(file), 'src/lib/explorerGraphHealth.js does not exist yet (ADR graph-health-overview/0001 Decision 3)');
  return require(file).overviewOf(audit, WORDS);
}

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
const FULL = { words: 'Open the full table', choice: null };

// ── the tests ────────────────────────────────────────────────────────────────────────────────────────────────────

test('OL1 [AC3, AC4, AC7]: WORDS holds HA37 "This graph has no JSON Schemas.", HA38 "Open the full table" and HA39 "Database stats"', () => {
  assert(same([WORDS.HA37, WORDS.HA38, WORDS.HA39], ['This graph has no JSON Schemas.', 'Open the full table', 'Database stats']), show([WORDS.HA37, WORDS.HA38, WORDS.HA39]));
});

test('OL2 [AC1, AC2]: five rows: "Orphans", "Validation", "Uniqueness", "JSON Schemas and Property Trees", "Reduction"; each but the fourth says "Not built yet", with no mark and no link', () => {
  const rows = overviewOf(audit(concept(js())));
  assert(same(rows.map((r) => [r.id, r.label]), [['orphans', 'Orphans'], ['validation', 'Validation'], ['uniqueness', 'Uniqueness'], ['jsonSchemas', 'JSON Schemas and Property Trees'], ['reduction', 'Reduction']]), show(rows.map((r) => [r.id, r.label])));
  const rest = rows.filter((r) => r.id !== 'jsonSchemas').map((r) => [r.mark, r.line, r.links]);
  assert(same(rest, Array(4).fill([null, 'Not built yet', []])), show(rest));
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
  assert(same(row.links, [{ words: 'Differ 2', choice: 'differs' }, { words: 'No section 1', choice: 'no-section' }, { words: "Can't be compared 2", choice: 'unchecked' }, FULL]), show(row.links));
  const several = jsonRow(audit(concept(js(), js())));
  assert(same(several.links, [{ words: 'More than one on a concept 2', choice: 'several' }, FULL]), show(several.links));
  const fine = jsonRow(audit(concept(js())));
  assert(fine.line === '1 of 1 JSON Schemas match their property trees.' && same(fine.links, [FULL]), show(fine));
});

test('OL6 [AC5]: over every mix of two concepts, the line is the sub-tab\'s summary, and the links are its problem choices, in its order with its counts', () => {
  const kinds = [{}, differs, noSection, nothingStored, unusable, noPrimary, tooLarge, unreadable];
  for (const x of kinds) for (const y of kinds) for (const a of [audit(concept(js(x)), concept(js(y))), audit(concept(js(x), js(y)))]) {
    const row = jsonRow(a);
    const want = a.choices.filter((c) => c.key !== 'all' && c.key !== 'match').map((c) => ({ words: c.template.replace('{n}', c.count), choice: c.key }));
    assert(row.line === a.summary && same(row.links, [...want, FULL]) && row.mark === a.mark, show([row, a.choices]));
    assert((row.mark === 'passes') === (want.length === 0), `it passes just when no problem is counted: ${show(row)}`);
  }
});

test('OL7 [AC3, AC6]: with no JSON Schema the row says "This graph has no JSON Schemas.", with no mark and the full table\'s link; with no audit yet it has no mark, no line and no link, and the other rows are as ever', () => {
  for (const a of [audit(), audit(concept())]) {
    const row = jsonRow(a);
    assert(a.mark === null && row.mark === null && row.line === 'This graph has no JSON Schemas.' && same(row.links, [FULL]), show(row));
  }
  const rows = overviewOf(null);
  const row = rows.find((r) => r.id === 'jsonSchemas');
  assert(rows.length === 5 && row.mark === null && row.line === null && same(row.links, []), show(row));
  const others = (list) => list.filter((r) => r.id !== 'jsonSchemas');
  assert(same(others(rows), others(overviewOf(audit(concept(js()))))), 'the other rows');
});

test('OL8: overviewOf changes nothing in the audit it is given; ui/vite.config.js aliases @tapestry/explorerGraphHealth and lists it in build.commonjsOptions.include', () => {
  const a = audit(concept(js(differs)), concept(js()));
  const before = show(a);
  overviewOf(a);
  assert(show(a) === before, 'the audit is as it was');
  const vite = fs.readFileSync(path.join(ROOT, 'ui/vite.config.js'), 'utf8');
  assert(/['"]@tapestry\/explorerGraphHealth['"]\s*:/.test(vite) && (vite.match(/include:\s*\[.*\]/g) || []).join(' ').includes('explorerGraphHealth'), 'the alias and its place in include');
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
