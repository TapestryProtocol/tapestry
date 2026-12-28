'use strict';
/**
 * Unit tests for a concept's tab "Health Audit" in src/lib: its words in explorerWords.js, its address, and the pure
 * module explorerConceptHealth.js (healthOf, the mapping from graph check-concept's answer to marks, words and links).
 *
 *   Story: engineering-team/stories/concept-health-audit/1-core-nodes-orphans-and-property-tree.md
 *   ADR:   engineering-team/decisions/concept-health-audit/0001-one-read-checks-a-concept.md (Decisions 4 to 6)
 *   Plan:  engineering-team/stories/concept-health-audit/1-core-nodes-orphans-and-property-tree.test-plan.md (HL1-HL12)
 *
 * Stack-free. The words are the ADR's Decision 6 table, which the owner approved as written on 2026-12-23, and
 * Amendment 1's HA24, which waits for him with the test plan. The tests of
 * healthOf build what they expect from that table, so one fails on healthOf and not on a missing word.
 *
 * What healthOf gives (the plan, "Names this plan fixes"): { verdict: { mark, line }, more, rows }. A row is
 * { id, label, mark, entries }, its mark null for a check not built. An entry is { schema, lines, details, links }:
 * schema { tapestryKey, name } when the concept has more than one JSON Schema node, else null; details each
 * { line, node }, node the tapestryKey its line links to, or null; links each { words, tab } or { words, stored }. A line
 * is parts { text }, as explorerReduction.js's lines are, and may be bold in part.
 *
 *   HL1  [AC1] the address: TABS ends with health-audit after graphical; conceptPath and tabOf take it; it is no table step
 *   HL2  [AC2 to AC6] WORDS holds HA11 to HA24 exactly as the ADR's table gives them
 *   HL3  [AC2] the answer: HA12 by outcome and count with its mark, and HA13 with 3
 *   HL4  [AC2] six rows in order, labelled HA14; the last three read HA15 and have no mark, no details and no link
 *   HL5  [AC3] Core nodes: HA16; each missing role in a line of its own, in words; HA21; a link to Core nodes
 *   HL6  [AC4] Orphans: HA17 by count; each node in the details, linked to its page; HA21; HA18 by count, on a pass too;
 *        HA24 when more are counted than listed
 *   HL7  [AC5] the tree: HA19; no JSON Schema node
 *   HL8  [AC5, AC6] each fault of the tree, with its words, its link and whether HA21 shows (ADR Decision 5's table)
 *   HL9  [AC5, AC6] fields that differ: how many, each in the details; HA22 for the assistant's concept, HA21 for another's
 *   HL10 [AC5] jsonTag: HA20 and a link to Stored JSON when it differs, on a pass too; nothing otherwise
 *   HL11 [AC5] two JSON Schemas: an entry for each, named; one: no name
 *              Since graph-health-audit #1, HA25 stands before them (HL11 and HL2 FAIL until it does)
 *   HL12       the answer is left as it was; the Vite alias
 *
 * EXPECTED NOW (pre-implementation): HL1 to HL12 FAIL. TABS holds eight tabs, WORDS has no HA11 to HA24, there is no
 * src/lib/explorerConceptHealth.js, and ui/vite.config.js has no alias for it.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ADR = 'ADR concept-health-audit/0001';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const fill = (tmpl, vals = {}) => tmpl.replace(/\{([^{}]+)\}/g, (_, k) => String(vals[k])).replace(/\*\*/g, '');
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** The ADR's Decision 6 table, and Amendment 1's one string. */
const T = {
  HA11: 'Health Audit',
  HA12: ['All {m} checks pass.', "{n} of {m} checks don't pass.", "1 of {m} checks doesn't pass."],
  HA13: "{k} more checks aren't built yet.",
  HA14: ['Core nodes', 'Orphans', 'JSON Schema and property tree', 'Validation', 'Uniqueness', 'Reduction'],
  HA15: 'Not built yet',
  HA16: ['All 8 core nodes are here.', '{n} of its 8 core nodes are here.', '{role}: no node with a tapestryKey holds this role', 'All {m} core nodes that a concept from a file has are here.'],
  HA17: ['Each of its {m} core nodes, sets and properties is an element of some concept.', '{n} of its {m} core nodes, sets and properties are elements of no concept.', '1 of its {m} core nodes, sets and properties is an element of no concept.'],
  HA18: ['{n} are elements of the concept **word** alone. The graph rules report them.', '1 is an element of the concept **word** alone. The graph rules report it.'],
  HA19: ['They have the same fields, with the same types.', 'This concept has no JSON Schema node.'],
  HA20: 'The json tag node holds a different JSON Schema. This check goes by the Tapestry LMDB.',
  HA21: "The Explorer can't fix this yet.",
  HA22: 'The next change to a property there brings the two in line.',
  HA23: ['Open Core nodes', 'Open Properties', 'Open Stored JSON'],
  /** Amendment 1, point 4. */
  HA24: 'The list shows the first {m}.',
  /** ADR graph-health-audit/0001 Decision 3. */
  HA25: 'This concept has {n} JSON Schema nodes. A concept should have one.',
};
/** The words of the tree's other reasons, as the Node reduction tab has them (X276, X277, X291 to X294). */
const X = {
  X276: ['The Tapestry LMDB holds no Tapestry JSON for this JSON Schema.', "The Tapestry LMDB holds something for this JSON Schema that can't be read as JSON."],
  X277: ['Its Tapestry JSON has no jsonSchema section.', "Its jsonSchema section can't be used as a JSON Schema: {problem}"],
  X291: ['No primary property is joined to it.', 'More than one primary property is joined to it.'],
  X292: ['{n} fields differ.', '1 field differs.', 'It has no section for its own concept.'],
  X294: ["{n} of its property nodes don't say which field they stand for.", "1 of its property nodes doesn't say which field it stands for.", 'Its property tree is too large to check.'],
};

function lib(name, wanted = []) {
  const file = path.join(ROOT, 'src/lib', `${name}.js`);
  assert(fs.existsSync(file), `src/lib/${name}.js does not exist yet (${ADR} Decision 4)`);
  const mod = require(file);
  const missing = wanted.filter((w) => typeof mod[w] === 'undefined');
  assert(missing.length === 0, `src/lib/${name}.js exports no ${missing.join(', ')}`);
  return mod;
}
const health = (answer) => lib('explorerConceptHealth', ['healthOf']).healthOf(answer, lib('explorerWords', ['WORDS']).WORDS);
const lineText = (line) => (Array.isArray(line) ? line.map((p) => p && p.text).join('') : line).replace(/\*\*/g, '');
const texts = (entry) => entry.lines.map(lineText);

// ── answers of graph check-concept, by hand (ADR Decision 1) ─────────────────────────────────────────────────────

const PASS = { outcome: 'passes', cause: null };
const KEY = uuid(1);
const TREE = { ...PASS, primaryProperties: [uuid(4)] };
const MATCH = { ...PASS, blockedBy: null, unreadable: 0, differences: [] };
const blocked = (by) => ({ outcome: 'unchecked', cause: 'blocked', blockedBy: by, unreadable: 0, differences: [] });
const schema = (over = {}, n = 3) => ({ tapestryKey: uuid(n), name: `JSON schema ${n}`, tapestryJson: PASS, usable: { ...PASS, problem: null }, propertyTree: TREE, propertyTreeMatch: MATCH, jsonTag: 'same', ...over });
const orphan = (n, as) => ({ tapestryKey: uuid(n), name: `node ${n}`, address: null, author: null, own: true, as });
function answer({ byAssistant = true, coreNodes = { ...PASS, missing: [] }, orphans = { ...PASS, judged: 13, count: 0, nodes: [], wordAlone: 0 }, schemas = [schema()], tree = null } = {}) {
  const propertyTree = tree || { ...PASS, schemas };
  const outs = [coreNodes, orphans, propertyTree].map((r) => r.outcome);
  return {
    concept: { tapestryKey: KEY, name: 'dog', key: 'dog', byAssistant }, pov: { name: 'everyone', observer: null, cutoff: null, scored: null },
    answer: { outcome: outs.includes('fails') ? 'fails' : outs.includes('unchecked') ? 'unchecked' : 'passes', notPassing: outs.filter((o) => o !== 'passes').length, total: 3 },
    coreNodes, orphans, propertyTree,
  };
}
const bad = (outcome, schemas) => ({ outcome, cause: 'schemas', schemas });
const lost = (nodes, more = {}) => ({ outcome: 'fails', cause: 'no-concept', judged: 13, count: nodes.length, nodes, wordAlone: 0, ...more });
const row = (a, id) => {
  const r = health(a).rows.find((x) => x.id === id);
  assert(r, `there is a row ${id}`);
  return r;
};
const only = (r) => { assert(r.entries.length === 1, `${r.id} has one entry; got ${r.entries.length}`); return r.entries[0]; };
const TO = { core: { words: T.HA23[0], tab: 'core' }, properties: { words: T.HA23[1], tab: 'properties' }, stored: (n = 3) => ({ words: T.HA23[2], stored: uuid(n) }) };
function entryIs(label, e, { lines, links, details = [] }) {
  assert(same(texts(e), lines), `${label}: lines: want ${show(lines)}; got ${show(texts(e))}`);
  const got = e.links.map((l) => (l.tab ? { words: l.words, tab: l.tab } : { words: l.words, stored: l.stored }));
  assert(same(got, links), `${label}: links (${ADR} Decision 5): want ${show(links)}; got ${show(got)}`);
  assert(same(e.details.map((d) => lineText(d.line)), details), `${label}: details: want ${show(details)}; got ${show(e.details.map((d) => lineText(d.line)))}`);
}

// ── the tests ────────────────────────────────────────────────────────────────────────────────────────────────────

test('HL1 [AC1]: TABS ends with health-audit, ninth, after graphical; conceptPath gives its address, tabOf and pageOf read it back, and it is no step of a route', () => {
  const A = lib('explorerAddress', ['TABS', 'conceptPath', 'tabOf', 'pageOf']);
  assert(A.TABS.length === 9 && same(A.TABS.slice(-2), ['graphical', 'health-audit']), `TABS=${show(A.TABS)}`);
  const address = `/explorer/concept/${KEY}/health-audit`;
  assert(A.conceptPath(KEY, 'health-audit') === address, A.conceptPath(KEY, 'health-audit'));
  assert(A.tabOf('health-audit') === 'health-audit', show(A.tabOf('health-audit')));
  const page = A.pageOf(address, '?route=concepts');
  assert(page.kind === 'concept' && page.key === KEY && page.tab === 'health-audit' && page.route.length === 1, show(page));
  assert(!A.TABLE_STEPS.includes('health-audit'), 'the tab is no table');
  assert(A.pageOf('/explorer/health-audit', '').kind === 'health-audit', "the whole graph's Health Audit keeps its address");
});

test('HL2: WORDS holds HA11 to HA25 exactly as the ADR gives them, one string as a string and several as a list', () => {
  const { WORDS } = lib('explorerWords', ['WORDS']);
  const wrong = Object.keys(T).filter((id) => !same(WORDS[id], T[id])).map((id) => `${id}: want ${show(T[id])}; got ${show(WORDS[id])}`);
  assert(wrong.length === 0, wrong.join('; '));
});

test('HL3 [AC2]: the answer reads "All 3 checks pass.", "2 of 3 checks don\'t pass." or "1 of 3 checks doesn\'t pass.", with the mark of its outcome, unchecked too; then "3 more checks aren\'t built yet."', () => {
  const missing = { outcome: 'fails', cause: 'missing', missing: ['coreNodesGraph'] };
  const none = { outcome: 'unchecked', cause: 'no-schema-node', schemas: [] };
  for (const [a, mark, line] of [
    [answer(), 'passes', fill(T.HA12[0], { m: 3 })],
    [answer({ coreNodes: missing }), 'fails', fill(T.HA12[2], { m: 3 })],
    [answer({ coreNodes: missing, tree: none }), 'fails', fill(T.HA12[1], { n: 2, m: 3 })],
    [answer({ tree: none }), 'unchecked', fill(T.HA12[2], { m: 3 })],
  ]) {
    const h = health(a);
    assert(h.verdict.mark === mark && lineText(h.verdict.line) === line, `want ${show([mark, line])}; got ${show([h.verdict.mark, lineText(h.verdict.line)])}`);
    assert(lineText(h.more) === fill(T.HA13, { k: 3 }), `then ${show(fill(T.HA13, { k: 3 }))}; got ${show(lineText(h.more))}`);
  }
});

test('HL4 [AC2]: six rows, Core nodes, Orphans, JSON Schema and property tree, Validation, Uniqueness and Reduction; the first three carry their check\'s mark, and the last three read "Not built yet" with no mark, no details and no link', () => {
  const { rows } = health(answer({ coreNodes: { outcome: 'fails', cause: 'missing', missing: ['superset'] }, tree: { outcome: 'unchecked', cause: 'no-schema-node', schemas: [] } }));
  assert(same(rows.map((r) => r.id), ['coreNodes', 'orphans', 'propertyTree', 'validation', 'uniqueness', 'reduction']), show(rows.map((r) => r.id)));
  assert(same(rows.map((r) => lineText(r.label)), T.HA14), show(rows.map((r) => r.label)));
  assert(same(rows.map((r) => r.mark), ['fails', 'passes', 'unchecked', null, null, null]), show(rows.map((r) => r.mark)));
  for (const r of rows.slice(3)) entryIs(r.id, only(r), { lines: [T.HA15], links: [] });
});

test('HL5 [AC3, AC6]: Core nodes reads "All 8 core nodes are here."; with two roles empty, "6 of its 8 core nodes are here.", a line for each role in the Core nodes table\'s words, and "The Explorer can\'t fix this yet.", with a link to Core nodes', () => {
  entryIs('all eight', only(row(answer(), 'coreNodes')), { lines: [T.HA16[0]], links: [] });
  entryIs("a file's three", only(row(answer({ coreNodes: { ...PASS, missing: [], expected: 3 } }), 'coreNodes')), { lines: [fill(T.HA16[3], { m: 3 })], links: [] });
  const e = only(row(answer({ coreNodes: { outcome: 'fails', cause: 'missing', missing: ['jsonSchema', 'coreNodesGraph'] } }), 'coreNodes'));
  entryIs('two missing', e, { lines: [fill(T.HA16[1], { n: 6 }), fill(T.HA16[2], { role: 'JSON Schema' }), fill(T.HA16[2], { role: 'core nodes graph' }), T.HA21], links: [TO.core] });
});

test('HL6 [AC4, AC6]: Orphans says how many were judged, and how many are in no concept, one in its own words; the details name each, linked to its page; nodes in word alone are counted under it, on a pass too, and a null count says nothing; when more are counted than listed, it says how many the list shows', () => {
  const pass = (wordAlone) => answer({ orphans: { ...PASS, judged: 13, count: 0, nodes: [], wordAlone } });
  const all = fill(T.HA17[0], { m: 13 });
  entryIs('none', only(row(pass(0), 'orphans')), { lines: [all], links: [] });
  entryIs('word\'s address unknown', only(row(pass(null), 'orphans')), { lines: [all], links: [] });
  entryIs('two in word alone', only(row(pass(2), 'orphans')), { lines: [all, fill(T.HA18[0], { n: 2 })], links: [] });
  entryIs('one in word alone', only(row(pass(1), 'orphans')), { lines: [all, fill(T.HA18[1])], links: [] });
  const one = only(row(answer({ orphans: lost([orphan(21, 'set')]) }), 'orphans'));
  entryIs('one orphan', one, { lines: [fill(T.HA17[2], { m: 13 }), T.HA21], links: [], details: ['node 21'] });
  const two = only(row(answer({ orphans: lost([orphan(21, 'set'), { ...orphan(22, 'superset'), name: null }], { wordAlone: 1 }) }), 'orphans'));
  entryIs('two orphans, one with no name', two, { lines: [fill(T.HA17[1], { n: 2, m: 13 }), T.HA21, fill(T.HA18[1])], links: [], details: ['node 21', 'no name of its own'] });
  assert(same(two.details.map((d) => d.node), [uuid(21), uuid(22)]), `each links to its node; got ${show(two.details.map((d) => d.node))}`);
  const listed = Array.from({ length: 200 }, (_, i) => orphan(1000 + i, 'set'));
  const many = only(row(answer({ orphans: lost(listed, { count: 1620, judged: 1700 }) }), 'orphans'));
  assert(same(texts(many), [fill(T.HA17[1], { n: '1,620', m: '1,700' }), fill(T.HA24, { m: 200 }), T.HA21]) && many.details.length === 200, `every orphan is counted, with its comma, and 200 are listed (${ADR} Amendment 1, point 4); got ${show(texts(many))} and ${many.details.length} details`);
  const all200 = only(row(answer({ orphans: lost(listed) }), 'orphans'));
  assert(!texts(all200).includes(fill(T.HA24, { m: 200 })), 'and it says nothing of the list when it holds them all');
});

test('HL7 [AC5]: the tree reads "They have the same fields, with the same types." when it passes; with no JSON Schema node, could not be checked, "This concept has no JSON Schema node.", a link to Core nodes and "The Explorer can\'t fix this yet."', () => {
  entryIs('a match', only(row(answer(), 'propertyTree')), { lines: [T.HA19[0]], links: [] });
  const r = row(answer({ tree: { outcome: 'unchecked', cause: 'no-schema-node', schemas: [] } }), 'propertyTree');
  assert(r.mark === 'unchecked', show(r.mark));
  entryIs('no JSON Schema node', only(r), { lines: [T.HA19[1], T.HA21], links: [TO.core] });
});

test('HL8 [AC5, AC6]: each fault of a JSON Schema gives its reason in the Node reduction tab\'s words, once, "The Explorer can\'t fix this yet.", and the link of the ADR\'s table: Stored JSON for what the Tapestry LMDB holds and for a section that isn\'t there, Core nodes for a primary property, Properties for property nodes; a row that another row stops adds nothing', () => {
  const PROBLEM = 'data/type must be equal to one of the allowed values';
  const none = { outcome: 'fails', cause: 'none', primaryProperties: [] };
  const missing = { tapestryJson: { outcome: 'fails', cause: 'missing' }, usable: { outcome: 'unchecked', cause: 'blocked', problem: null }, propertyTreeMatch: blocked('tapestryJson'), jsonTag: null };
  const cases = [
    ['no Tapestry JSON', 'unchecked', missing, [X.X276[0]], [TO.stored()]],
    ['an unreadable one', 'unchecked', { ...missing, tapestryJson: { outcome: 'fails', cause: 'unreadable' } }, [X.X276[1]], [TO.stored()]],
    ['no jsonSchema in it', 'unchecked', { usable: { outcome: 'fails', cause: 'no-section', problem: null }, propertyTreeMatch: blocked('usable'), jsonTag: null }, [X.X277[0]], [TO.stored()]],
    ['one that doesn\'t compile', 'unchecked', { usable: { outcome: 'fails', cause: 'no-compile', problem: PROBLEM }, propertyTreeMatch: blocked('usable'), jsonTag: null }, [fill(X.X277[1], { problem: PROBLEM })], [TO.stored()]],
    ['no primary property', 'fails', { propertyTree: none, propertyTreeMatch: blocked('propertyTree') }, [X.X291[0]], [TO.core]],
    ['two primary properties', 'fails', { propertyTree: { outcome: 'fails', cause: 'several', primaryProperties: [uuid(4), uuid(5)] }, propertyTreeMatch: blocked('propertyTree') }, [X.X291[1]], [TO.core]],
    ['no section for its concept', 'fails', { propertyTreeMatch: { ...MATCH, outcome: 'fails', cause: 'no-section' } }, [X.X292[2]], [TO.stored()]],
    ['two property nodes that name no field', 'unchecked', { propertyTreeMatch: { ...MATCH, outcome: 'unchecked', cause: 'unreadable', unreadable: 2 } }, [fill(X.X294[0], { n: 2 })], [TO.properties]],
    ['one property node that names no field', 'unchecked', { propertyTreeMatch: { ...MATCH, outcome: 'unchecked', cause: 'unreadable', unreadable: 1 } }, [X.X294[1]], [TO.properties]],
    ['a tree too large', 'unchecked', { propertyTreeMatch: { ...MATCH, outcome: 'unchecked', cause: 'too-large' } }, [X.X294[2]], [TO.properties]],
    ['no Tapestry JSON and no primary property', 'fails', { ...missing, propertyTree: none }, [X.X276[0], X.X291[0]], [TO.stored(), TO.core]],
  ];
  for (const [label, outcome, over, lines, links] of cases) entryIs(label, only(row(answer({ tree: bad(outcome, [schema(over)]) }), 'propertyTree')), { lines: [...lines, T.HA21], links });
});

test('HL9 [AC5, AC6]: fields that differ are counted and listed in the Node reduction tab\'s words, with a link to Properties; a concept of this instance\'s assistant reads "The next change to a property there brings the two in line.", and another author\'s "The Explorer can\'t fix this yet."', () => {
  const differs = (list) => bad('fails', [schema({ propertyTreeMatch: { ...MATCH, outcome: 'fails', cause: 'differs', differences: list } })]);
  const D = [{ path: 'dog.age', only: null, schemaType: 'number', treeType: 'string' }, { path: 'dog.coat', only: 'schema', schemaType: 'string', treeType: null }, { path: 'dog.tail', only: 'tree', schemaType: null, treeType: 'string' }];
  const said = ['dog.age: number in the JSON Schema, string in the property tree', 'dog.coat: only in the JSON Schema', 'dog.tail: only in the property tree'];
  entryIs('its own concept', only(row(answer({ tree: differs(D) }), 'propertyTree')), { lines: [fill(X.X292[0], { n: 3 }), T.HA22], links: [TO.properties], details: said });
  entryIs('another author\'s', only(row(answer({ byAssistant: false, tree: differs(D.slice(1, 2)) }), 'propertyTree')), { lines: [X.X292[1], T.HA21], links: [TO.properties], details: [said[1]] });
});

test('HL13 [AC6; Amendment 2]: fields that differ in a concept whose properties can\'t be changed read "The Explorer can\'t fix this yet.", whoever made it', () => {
  const D = [{ path: 'dog.coat', only: 'schema', schemaType: 'string', treeType: null }];
  const tree = (changeRefused) => ({ ...bad('fails', [schema({ propertyTreeMatch: { ...MATCH, outcome: 'fails', cause: 'differs', differences: D } })]), changeRefused });
  const said = ['dog.coat: only in the JSON Schema'];
  entryIs('refused', only(row(answer({ tree: tree('not-wrapped') }), 'propertyTree')), { lines: [X.X292[1], T.HA21], links: [TO.properties], details: said });
  entryIs('taken', only(row(answer({ tree: tree(null) }), 'propertyTree')), { lines: [X.X292[1], T.HA22], links: [TO.properties], details: said });
});

test('HL10 [AC5]: a json tag node that holds a different JSON Schema is said, with a link to its Stored JSON, and the row keeps its mark; one that holds the same, none or one that doesn\'t read says nothing', () => {
  const r = row(answer({ schemas: [schema({ jsonTag: 'differs' })] }), 'propertyTree');
  assert(r.mark === 'passes', `the result doesn't change; got ${r.mark}`);
  entryIs('differs', only(r), { lines: [T.HA19[0], T.HA20], links: [TO.stored()] });
  for (const jsonTag of ['same', 'none', 'unreadable']) entryIs(jsonTag, only(row(answer({ schemas: [schema({ jsonTag })] }), 'propertyTree')), { lines: [T.HA19[0]], links: [] });
  const both = bad('fails', [schema({ jsonTag: 'differs', propertyTreeMatch: { ...MATCH, outcome: 'fails', cause: 'no-section' } })]);
  entryIs('no section, and a tag that differs', only(row(answer({ tree: both }), 'propertyTree')), { lines: [X.X292[2], T.HA21, T.HA20], links: [TO.stored()] });
});

test('HL11 [AC5]: a concept with two JSON Schema nodes reads "This concept has 2 JSON Schema nodes. A concept should have one." first, that the Explorer can\'t fix it, and a link to Core nodes (ADR graph-health-audit/0001 Decision 3), also when both pass; then an entry for each, in the answer\'s order, with the JSON Schema it is about, the one that passes too; with one, the entry names none and says nothing of how many', () => {
  assert(only(row(answer(), 'propertyTree')).schema === null, 'one JSON Schema is not named');
  const several = (schemas) => ({ outcome: 'fails', cause: 'several-schemas', changeRefused: null, schemas });
  const first = { lines: [fill(T.HA25, { n: 2 }), T.HA21], links: [TO.core] };
  const both = row(answer({ tree: several([schema(), schema({}, 9)]) }), 'propertyTree');
  assert(both.mark === 'fails' && both.entries.length === 3 && both.entries[0].schema === null, `a fail, and three entries, the first about no one JSON Schema; got ${show([both.mark, both.entries.length])}`);
  entryIs('two that match', both.entries[0], first);
  entryIs('the first that matches', both.entries[1], { lines: [T.HA19[0]], links: [] });
  const all3 = row(answer({ tree: several([schema(), schema({ propertyTree: { outcome: 'fails', cause: 'none', primaryProperties: [] }, propertyTreeMatch: blocked('propertyTree') }, 9)]) }), 'propertyTree');
  assert(all3.entries.length === 3, `three entries; got ${all3.entries.length}`);
  entryIs('two, one of them faulty', all3.entries[0], first);
  const r = { entries: all3.entries.slice(1) };
  assert(same(r.entries.map((e) => [e.schema.tapestryKey, e.schema.name]), [[uuid(3), 'JSON schema 3'], [uuid(9), 'JSON schema 9']]), show(r.entries.map((e) => e.schema)));
  entryIs('the first', r.entries[0], { lines: [T.HA19[0]], links: [] });
  entryIs('the second', r.entries[1], { lines: [X.X291[0], T.HA21], links: [TO.core] });
});

test('HL12: healthOf changes nothing in the answer it is given; ui/vite.config.js aliases @tapestry/explorerConceptHealth to src/lib/explorerConceptHealth.js and lists it in build.commonjsOptions.include', () => {
  const a = answer({ orphans: lost([orphan(21, 'set')]) });
  const before = show(a);
  health(a);
  assert(show(a) === before, 'the answer is as it was');
  const vite = fs.readFileSync(path.join(ROOT, 'ui/vite.config.js'), 'utf8');
  assert(/['"]@tapestry\/explorerConceptHealth['"]\s*:/.test(vite), 'ui/vite.config.js has the alias');
  const include = (vite.match(/include:\s*\[.*\]/g) || []).join(' ');
  assert(include.includes('explorerReduction') && include.includes('explorerConceptHealth'), 'and its place in build.commonjsOptions.include, beside explorerReduction');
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
  console.log(`\nconcept-health-audit-lib: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
