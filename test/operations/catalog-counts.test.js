'use strict';
/**
 * The catalog's counts come from its own rows — test-suite-hermeticity #5.
 *   Story: engineering-team/stories/test-suite-hermeticity/5-operation-counts-come-from-the-catalog.md
 *   ADR:   engineering-team/decisions/test-suite-hermeticity/0003-operation-counts-come-from-the-catalog.md
 *   Plan:  engineering-team/stories/test-suite-hermeticity/5-operation-counts-come-from-the-catalog.test-plan.md
 *
 * The guard suite of the ADR's test-change carve-out: Phase 4 edits the six suites that pinned the counts and the
 * catalog, and never this file or test/helpers/operationsCatalog.js. Stack-free: it reads files and loads the
 * operation declarations, which opens nothing (ADR graph-operations-foundation/0001 Decision 10).
 *
 *   CC1  the repo's catalog: sections 1 to 8, their rows, and "At a glance" agrees with them        [AC2, AC4]
 *   CC2  every operation the loader registers has a row in its group's section                      [AC4]
 *   CC3  the registry check names a missing row, and goes by group                                  [AC4]
 *   CC4  no file under test/ that reads the catalog states a count as a number                      [AC1]
 *   CC5  two writes merged into a total raised by one are caught; raised by two, nothing is         [AC3]
 *   CC6  the same for two reads in a one-line group                                                 [AC3]
 *   CC7  each operation the six suites guard: its row removed, or its name dropped, is caught       [AC3, AC5]
 *   CC8  the parser reports what it can't read instead of skipping it                               [AC2]
 *   CC9  the scan catches a count however a test states it, and leaves prose alone        [AC1, Amendment 1.1]
 *   CC10 a row counts however it is spaced; any other table line is reported               [AC2, Amendment 1.2]
 *   CC11 a line in "At a glance" that is no bullet is reported                             [AC2, Amendment 1.3]
 *   CC12 countedProblems says each fault once                                              [AC5, Amendment 1.4]
 *   CC13 the heading's form, assert calls, a destructured total; pins tied to the parser   [AC1, Amendment 2.1-2.3]
 *   CC14 tables as GFM reads them                                                          [AC2, Amendment 2.4]
 *   CC15 a pipe line outside a table, or in a code fence, is reported, never counted       [AC2, Amendment 3.1]
 *
 * Story tapestry-explorer-read #5 (ADR tapestry-explorer-read/0005 Decision 2; plan
 * engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.test-plan.md)
 * adds three graph reads, which VN9, CK17 and NC9 guard with countedProblems: GUARDED gains them, so CC7 checks their
 * rows and their names in "At a glance" as it checks the six suites'. No count is pinned (CC4); CC1 and CC2 count the
 * catalog's rows and the loader's operations whatever their number.
 * EXPECTED NOW for that story: CC7 fails, since the catalog's §1 has no row for list-validation-nodes, check-node or
 * list-node-concepts; every other test passes.
 *
 * Story tapestry-explorer-read #7 (ADR tapestry-explorer-read/0007 Decision 2 and Consequences; plan
 * engineering-team/stories/tapestry-explorer-read/7-the-failing-words-of-a-concept.test-plan.md) adds one graph read,
 * which CE11 guards with countedProblems: GUARDED gains check-elements. No count is pinned (CC4): the docs' counts are
 * the Implementer's to write.
 * EXPECTED NOW for that story: CC7 fails, since the catalog's §1 has no row for check-elements and "At a glance" does
 * not list it; every other test passes.
 *
 * Story tapestry-explorer-change #5 (ADR tapestry-explorer-change/0005 Implementation notes; plan
 * engineering-team/stories/tapestry-explorer-change/5-the-name-is-taken.test-plan.md) adds one graph read, which LK1
 * guards with countedProblems: GUARDED gains lookup-name. The catalog's §1 row and its name in "At a glance", with the
 * counts raised, are the Implementer's to write (the ADR lists docs/GRAPH_OPERATIONS_CATALOG.md under "Server"); no
 * count is pinned here (CC4).
 * EXPECTED NOW for that story: CC7 fails, since the catalog's §1 has no row for lookup-name; every other test passes.
 * Once the declaration exists and before the row does, CC2 fails too, naming graph lookup-name.
 *
 * Story tapestry-explorer-validation #1 (ADR tapestry-explorer-validation/0001 Decisions 1 and 2, and Consequences,
 * "Catalog and counts"; plan engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.test-plan.md)
 * adds two graph reads, which LW10 and CN9 guard with countedProblems: GUARDED gains list-words and check-nodes. The
 * catalog's §1 rows, their names in "At a glance" and the counts raised by two are the Implementer's to write; no count
 * is pinned here (CC4).
 * EXPECTED NOW for that story: CC7 fails, since the catalog's §1 has no row for list-words or check-nodes; every other
 * test passes. Once the declarations exist and before the rows do, CC2 fails too, naming graph list-words and graph
 * check-nodes.
 *
 * Story node-reduction #1 (ADR node-reduction/0001 Decision 1 and Implementation notes; plan
 * engineering-team/stories/node-reduction/1-readiness-checklist.test-plan.md) adds one graph read, which CR15 guards
 * with countedProblems: GUARDED gains check-reduction-readiness. The catalog's §1 row after check-node's, its name in
 * "At a glance" and the counts raised by one are the Implementer's to write; no count is pinned here (CC4).
 * EXPECTED NOW for that story: CC7 fails, since the catalog's §1 has no row for check-reduction-readiness; every other
 * test passes. Once the declaration exists and before the row does, CC2 fails too, naming graph
 * check-reduction-readiness.
 *
 * Story node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Decision 1 and Implementation notes; plan
 * engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.test-plan.md) adds one graph write, which CA19
 * guards with countedProblems: GUARDED gains create-atoms. The catalog's §2 row, its name in "At a glance" and the counts
 * raised by one are the Implementer's to write; no count is pinned here (CC4).
 * EXPECTED NOW for that story: CC7 fails, since the catalog's §2 has no row for create-atoms; every other test passes.
 * Once the declaration exists and before the row does, CC2 fails too, naming graph create-atoms.
 *
 * Story concept-health-audit #1 (ADR concept-health-audit/0001 Implementation notes; plan
 * engineering-team/stories/concept-health-audit/1-core-nodes-orphans-and-property-tree.test-plan.md) adds one graph read,
 * which HC14 guards with countedProblems: GUARDED gains check-concept. The catalog's §1 row, its name in "At a glance"
 * and the counts raised by one are the Implementer's to write; no count is pinned here (CC4).
 * EXPECTED NOW for that story: CC7 fails, since the catalog's §1 has no row for check-concept; every other test passes.
 *
 * Story node-reduction-verdict #3 (ADR node-reduction-verdict/0003 Decision 1 and Implementation notes; plan
 * engineering-team/stories/node-reduction-verdict/3-the-picture-of-a-words-atoms.test-plan.md) adds one graph read, which
 * DA18 guards with countedProblems: GUARDED gains describe-atoms. Its row, its name and the counts raised by one are the
 * Implementer's to write; no count is pinned here (CC4).
 * EXPECTED NOW for that story: CC7 fails, since the catalog's §1 has no row for describe-atoms; every other test passes.
 *
 * Story graph-operations-first-slice #135 (ADR graph-operations-first-slice/0135 Implementation notes; plan
 * engineering-team/stories/graph-operations-first-slice/135-promote-an-element-to-a-concept.test-plan.md) adds one graph
 * write, which PR25 guards with countedProblems: GUARDED gains promote-to-concept. Its row, its name and the counts raised
 * by one are the Implementer's to write; no count is pinned here (CC4).
 * EXPECTED NOW for that story: CC7 fails, since the catalog's §2 has no row for promote-to-concept; every other test
 * passes.
 */

const fs = require('fs');
const path = require('path');
const S = require('../helpers/graphOpsSuite');
const C = require('../helpers/operationsCatalog');
const { filesUnder } = require('../helpers/discoverSuites');

const { ROOT, assert, show } = S;
const { test, run } = S.makeSuite('operations: the catalog\'s counts');

const HELPER = path.join(ROOT, 'test/helpers/operationsCatalog.js');
const TEXT = C.readCatalog();

// The operations the six suites guard, by the "At a glance" label of their section (ADR Decision 8).
const GUARDED = [
  ['DS14', 'Graph writes', ['declare-shared', 'wire-to-shared', 'defer-sharing']],
  ['EN29', 'Graph writes', ['unenumerate']],
  ['MF15', 'Graph writes', ['mark-field', 'unmark-field', 'map-fields']],
  ['LM23', 'Graph reads', ['list-misfits']],
  ['CB15', 'Rules', ['list-rules', 'check', 'check-brain', 'repair']],
  ['AD40', 'Graph writes', ['adopt']],
  ['VN9/CK17/NC9', 'Graph reads', ['list-validation-nodes', 'check-node', 'list-node-concepts']],
  ['CE11', 'Graph reads', ['check-elements']],
  ['NR1', 'Graph reads', ['list-node-relationships']],
  ['DR/FR', 'Graph reads', ['describe-relationship', 'find-relationship-record']],
  ['LL8', 'Graph reads', ['list-node-links']],
  ['DNW/LN', 'Graph reads', ['describe-non-word', 'lookup-nodes']],
  // Story tapestry-explorer-change #5 (ADR tapestry-explorer-change/0005 Implementation notes): lookup-name's suite, LK1.
  ['LK1', 'Graph reads', ['lookup-name']],
  // Story tapestry-explorer-validation #1 (ADR tapestry-explorer-validation/0001 Decisions 1 and 2): list-words' suite,
  // LW10, and check-nodes', CN9.
  ['LW10/CN9', 'Graph reads', ['list-words', 'check-nodes']],
  // Story node-reduction #1 (ADR node-reduction/0001 Decision 1 and Implementation notes): check-reduction-readiness'
  // suite, CR15.
  ['CR15', 'Graph reads', ['check-reduction-readiness']],
  // Story node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Decision 1): create-atoms' suite, CA19.
  ['CA19', 'Graph writes', ['create-atoms']],
  // Story concept-health-audit #1 (ADR concept-health-audit/0001 Implementation notes): check-concept's suite, HC14.
  ['HC14', 'Graph reads', ['check-concept']],
  // Story graph-health-audit #1 (ADR graph-health-audit/0001 Decision 1): check-json-schemas' suite, CJ9.
  ['CJ9', 'Graph reads', ['check-json-schemas']],
  // Story graph-health-overview #2 (ADR graph-health-overview/0002 Decisions 1 and 4): NS10 and CV7, their own suites.
  ['NS10', 'Graph reads', ['list-node-status']],
  ['CV7', 'Graph reads', ['check-validation']],
  // Story graph-node-reduction #1 (ADR graph-node-reduction/0001 Decision 2): its own suite, RS9.
  ['RS9', 'Graph reads', ['check-reduction-states']],
  // Story node-reduction-verdict #3 (ADR node-reduction-verdict/0003 Decision 1): describe-atoms' suite, DA18.
  ['DA18', 'Graph reads', ['describe-atoms']],
  // Story graph-operations-first-slice #135 (ADR graph-operations-first-slice/0135): its own suite, PR25.
  ['PR25', 'Graph writes', ['promote-to-concept']],
];

// ── changed copies of the catalog's text; each throws when its anchor is gone, so a reworded catalog fails loudly ──

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function sectionOf(text, label) {
  const s = C.catalogRows(text).sections.find((x) => x.label === label);
  if (!s) throw new Error(`fixture: no section titled ${label}`);
  return s;
}

/** The line indexes of a group's "At a glance" bullet: its own line and its sub-bullets. */
function bulletLines(lines, label) {
  const at = lines.findIndex((l) => l.startsWith(`- **${label} (`));
  if (at < 0) throw new Error(`fixture: no "At a glance" bullet for ${label}`);
  const out = [at];
  for (let i = at + 1; i < lines.length && /^\s+- /.test(lines[i]); i++) out.push(i);
  return out;
}

function addRow(text, label, after, name) {
  const lines = text.split('\n');
  const s = sectionOf(text, label);
  const i = lines.findIndex((l, n) => n >= s.from && n < s.to && l.startsWith(`| \`${after}\` |`));
  if (i < 0) throw new Error(`fixture: §${s.section} has no row for ${after}`);
  lines.splice(i + 1, 0, `| \`${name}\` | A fixture's operation | — | — |`);
  return lines.join('\n');
}

function removeRow(text, label, op) {
  const lines = text.split('\n');
  const s = sectionOf(text, label);
  const i = lines.findIndex((l, n) => n >= s.from && n < s.to && l.startsWith(`| \`${op}\` |`));
  if (i < 0) throw new Error(`fixture: §${s.section} has no row for ${op}`);
  lines.splice(i, 1);
  return lines.join('\n');
}

function addName(text, label, after, name) {
  const lines = text.split('\n');
  const re = new RegExp(`(?<=[\\s,])${esc(after)}(?=[,;.]|$)`);
  const i = bulletLines(lines, label).find((n) => re.test(lines[n]));
  if (i === undefined) throw new Error(`fixture: ${label}'s bullet doesn't list ${after}`);
  lines[i] = lines[i].replace(re, `${after}, ${name}`);
  return lines.join('\n');
}

function dropName(text, label, op) {
  const lines = text.split('\n');
  const later = new RegExp(`, ${esc(op)}(?=[,;.]|$)`);
  const first = new RegExp(`(?<=: |:\\*\\* )${esc(op)}, `);
  const i = bulletLines(lines, label).find((n) => later.test(lines[n]) || first.test(lines[n]));
  if (i === undefined) throw new Error(`fixture: ${label}'s bullet doesn't list ${op}`);
  lines[i] = later.test(lines[i]) ? lines[i].replace(later, '') : lines[i].replace(first, '');
  return lines.join('\n');
}

function raiseTotal(text, by) {
  const m = text.match(/^## At a glance \((\d+) operations\)$/m);
  if (!m) throw new Error('fixture: no "At a glance (<n> operations)" heading');
  return text.replace(m[0], `## At a glance (${Number(m[1]) + by} operations)`);
}

function raiseGroup(text, label, by) {
  const re = new RegExp(`^- \\*\\*${esc(label)} \\((\\d+)`, 'm');
  const m = text.match(re);
  if (!m) throw new Error(`fixture: no "At a glance" count for ${label}`);
  return text.replace(re, `- **${label} (${Number(m[1]) + by}`);
}

const stated = (text) => C.atAGlance(text).total;
const statedOf = (text, label) => (C.atAGlance(text).bullets.find((b) => b.label === label) || {}).stated;

// ── the tests ─────────────────────────────────────────────────────────────────────────────────────────────────────

test('CC1 [AC2, AC4]: the repo\'s catalog has sections 1 to 8, each with rows and an "At a glance" bullet that agrees with them, and its planned operations count', () => {
  const R = C.catalogRows(TEXT);
  const G = C.atAGlance(TEXT);
  assert(R.problems.length === 0 && G.problems.length === 0, `the parser reads the catalog whole; got ${show([...R.problems, ...G.problems])}`);
  assert(show(R.sections.map((s) => s.section)) === show([1, 2, 3, 4, 5, 6, 7, 8]), `sections 1 to 8; got ${show(R.sections.map((s) => s.section))}`);
  for (const s of R.sections) {
    const rows = R.rows.filter((r) => r.section === s.section);
    assert(rows.length > 0, `§${s.section} ${s.label} has rows`);
    assert(G.bullets.some((b) => b.label === s.label), `"At a glance" has a ${s.label} bullet`);
  }
  // A name repeats across groups, and each of its rows counts (ADR Decision 2).
  assert(R.rows.some((r) => r.section === 2 && r.name === 'delete-node') && R.rows.some((r) => r.section === 3 && r.name === 'delete-node'), 'delete-node counts in §2 and in §3');
  const problems = C.countProblems(TEXT);
  assert(problems.length === 0, `"At a glance" agrees with the rows; got ${show(problems)}`);
  assert(G.total === R.rows.length, `the stated total is the number of rows; got ${G.total} and ${R.rows.length}`);
  // Planned rows count: these are rows, and nothing registers them (story, The catch).
  const ops = require(path.join(ROOT, 'src/operations')).loadOperations().operations;
  const planned = R.rows.filter((r) => !ops.some((o) => o.group === r.group && o.name === r.name));
  for (const [group, name] of [['graph', 'orient'], ['graph', 'class-thread-path'], ['raw', 'cypher'], ['lifecycle', 'wipe']]) {
    assert(planned.some((r) => r.group === group && r.name === name), `${group} ${name} is a row nothing registers, and it counts; planned rows: ${show(planned.map((r) => `${r.group} ${r.name}`))}`);
  }
});

test('CC2 [AC4]: every operation the loader registers has a row in a section of its own group', () => {
  const ops = require(path.join(ROOT, 'src/operations')).loadOperations().operations;
  for (const [group, name] of [['lifecycle', 'status'], ['graph', 'adopt'], ['rules', 'check-brain'], ['export', 'nostr']]) {
    assert(ops.some((o) => o.group === group && o.name === name), `the loader registers ${group} ${name}, so the check below has something to check`);
  }
  const unlisted = C.unlistedOperations(TEXT, ops);
  assert(unlisted.length === 0, `each registered operation has a catalog row; ${unlisted.length} have none:\n        ${unlisted.join('\n        ')}`);
});

test('CC3 [AC4]: the registry check names an operation with no row, goes by group, and passes one that has its row', () => {
  const named = C.unlistedOperations(TEXT, [
    { group: 'graph', name: 'zz-fixture', file: 'graph/zz-fixture.js' },
    { group: 'lifecycle', name: 'check', file: 'lifecycle/check.js' },
    { group: 'rules', name: 'check', file: 'rules/check.js' },
    { group: 'lifecycle', name: 'wipe', file: 'lifecycle/wipe.js' },
  ]);
  assert(named.length === 2, `two of the four have no row in their group; got ${show(named)}`);
  assert(named.some((x) => /^graph zz-fixture\b/.test(x)), `it names graph zz-fixture; got ${show(named)}`);
  assert(named.some((x) => /^lifecycle check\b/.test(x)), `it names lifecycle check, whose name is a row only in rules and cache; got ${show(named)}`);
});

// The ways a test could state a count (ADR Decision 7, as Amendments 1.1 and 2 have it). Patterns 1 to 4 and 6 are
// case-insensitive and allow up to two backslashes before a bracket, as a `new RegExp` string has them: an "At a glance"
// label and a bracketed number; "At a glance" with a number after it; "counts <n> operations"; "<n> graph reads/writes"
// or "<n> rules operations"; the heading's own "(<n> operations)".
const LABELS = 'At a glance|Graph reads|Graph writes|Raw|Rules|Import|Export|Cache|Lifecycle';
const PINS = [
  new RegExp(String.raw`\b(${LABELS})\s*\\{0,2}\(\s*\d`, 'i'),
  /At a glance"?\s*(counts\s*|\\{0,2}\()\s*\d/i,
  /\bcounts\s+\d+\s+operations\b/i,
  /\b\d+\s+(graph\s+(reads|writes)|rules\s+operations)\b/i,
  /\\{0,2}\(\s*\d+\s+operations\s*\\{0,2}\)/i,
];
// Pattern 5 (Amendment 2.2), in a file that requires the parser: a number compared with a count the parser gives (total
// or stated, or the length of rows, names or bullets), by an operator or an assert call, either way round, on a line
// tied to the parser's results. Case-sensitive, as JavaScript names are.
const COUNT = String.raw`(?:(?<![\w$])(?:total|stated)|\b(?:rows|names|bullets)\.length)\b`;
const EQUAL = String.raw`\b(?:strictEqual|equal|deepStrictEqual|deepEqual|notStrictEqual|notEqual)\(`;
const PARSER_PINS = [
  new RegExp(String.raw`${COUNT}\s*[!=]==?\s*\d`),
  new RegExp(String.raw`\b\d+\s*[!=]==?\s*[\w.$()'"\[\]]*${COUNT}`),
  new RegExp(String.raw`${EQUAL}\s*[^,]*${COUNT}\s*,\s*\d`),
  new RegExp(String.raw`${EQUAL}\s*\d+\s*,\s*[^,)]*${COUNT}`),
];
const PARSER_CALL = /\b(?:atAGlance|catalogRows)\(/;
const nameIn = (name) => new RegExp(String.raw`(?<![\w$.])${name.replace(/\$/g, '\\$')}(?![\w$])`);

/**
 * The names a file binds to the parser's results (Amendment 2.2): declared from atAGlance( or catalogRows(,
 * destructuring included, or from a name already bound, as far as the file's declarations go.
 */
function parserBound(text) {
  const decls = [...String(text).matchAll(/\b(?:const|let|var)\s+(\{[^}]*\}|\[[^\]]*\]|[\w$]+)\s*=\s*([^;\n]*)/g)].map((m) => [m[1], m[2]]);
  const namesOf = (lhs) => (/^[{[]/.test(lhs) ? lhs.slice(1, -1).split(',').map((x) => x.split(':').pop().split('=')[0].replace(/^\s*\.\.\./, '').trim()) : [lhs])
    .filter((n) => /^[\w$]+$/.test(n));
  const bound = new Set();
  for (let grew = true; grew;) {
    grew = false;
    for (const [lhs, rhs] of decls) {
      if (!PARSER_CALL.test(rhs) && ![...bound].some((n) => nameIn(n).test(rhs))) continue;
      for (const n of namesOf(lhs)) if (!bound.has(n)) { bound.add(n); grew = true; }
    }
  }
  return bound;
}

/** Whether a line of a test file states a count; `parser` says whether the file requires the parser, `bound` what it binds. */
function statesACount(line, { parser = false, bound = new Set() } = {}) {
  if (PINS.some((p) => p.test(line))) return true;
  if (!parser || !PARSER_PINS.some((p) => p.test(line))) return false;
  return PARSER_CALL.test(line) || [...bound].some((n) => nameIn(n).test(line));
}

/** Each line of a test file's text that states a count, as { n (1-based), text }. */
function pinsIn(text) {
  const parser = /operationsCatalog/.test(text);
  const bound = parser ? parserBound(text) : new Set();
  return String(text).split('\n').map((l, i) => ({ n: i + 1, text: l })).filter((h) => statesACount(h.text, { parser, bound }));
}

// A parser-using file's first lines, so a sample is judged in a file's context (ADR Amendment 2.2): G, R, g, b, total
// and bullets come from the parser's results; counted comes from countedProblems, whose sentences are no count.
const PREAMBLE = [
  "const OC = require('../../helpers/operationsCatalog');",
  'const c = OC.readCatalog();',
  'const G = OC.atAGlance(c);',
  'const R = OC.catalogRows(c);',
  "const g = G.bullets.find((x) => x.label === 'Graph writes');",
  'const b = G.bullets[0];',
  'const { total, bullets } = OC.atAGlance(c);',
  "const counted = OC.countedProblems(c, 'Rules', ['check']);",
].join('\n');
const inFile = (line, parser) => (parser ? `${PREAMBLE}\n${line}` : line);
const caught = (line, parser) => pinsIn(inFile(line, parser)).some((h) => h.text === line);

test('CC4 [AC1]: no file under test/ that reads the catalog states its total or a group\'s count as a number', () => {
  for (const sample of [String.raw`/At a glance \(68 operations\)/`, String.raw`/\*\*Rules \(4\):\*\*/`, String.raw`/Graph reads \(11\)/`, '"At a glance" counts 68', 'and 30 graph writes']) {
    assert(caught(sample, false), `the scan catches ${show(sample)}`);
  }
  const files = filesUnder(path.join(ROOT, 'test'))
    .filter((f) => f.endsWith('.js') && f !== __filename && f !== HELPER)
    .filter((f) => /GRAPH_OPERATIONS_CATALOG|operationsCatalog/.test(fs.readFileSync(f, 'utf8')));
  assert(files.some((f) => f.endsWith(path.join('graph', 'adopt.test.js'))) && files.length >= 6, `the scan reads the suites that read the catalog, adopt.test.js among them; read ${files.length}`);
  const hits = [];
  for (const f of files) {
    for (const h of pinsIn(fs.readFileSync(f, 'utf8'))) hits.push(`${path.relative(ROOT, f)}:${h.n}: ${h.text.trim().slice(0, 110)}`);
  }
  assert(hits.length === 0, `no test states a count; take it from test/helpers/operationsCatalog.js instead. ${hits.length} lines do:\n        ${hits.join('\n        ')}`);
});

test('CC5 [AC3]: two branches that each add a write on its own line, merged with the total and Graph writes raised by one, are caught; raised by two, they are not', () => {
  const N = stated(TEXT);
  const W = statedOf(TEXT, 'Graph writes');
  let both = addRow(TEXT, 'Graph writes', 'delete-concept', 'zz-alpha');
  both = addRow(both, 'Graph writes', 'remove-relationship', 'zz-beta');
  both = addName(both, 'Graph writes', 'delete-concept', 'zz-alpha');
  both = addName(both, 'Graph writes', 'remove-relationship', 'zz-beta');
  const merged = raiseGroup(raiseTotal(both, 1), 'Graph writes', 1);
  const p = C.countProblems(merged);
  assert(p.includes(`"At a glance" says ${N + 1} operations, and sections 1 to 8 have ${N + 2} rows`), `the total is caught, with both numbers; got ${show(p)}`);
  assert(p.includes(`"At a glance" says Graph writes (${W + 1}), and §2 has ${W + 2} rows`), `Graph writes' count is caught, with both numbers; got ${show(p)}`);
  const right = raiseGroup(raiseTotal(both, 2), 'Graph writes', 2);
  assert(C.countProblems(right).length === 0, `the merge done right raises both by two and passes; got ${show(C.countProblems(right))}`);
});

test('CC6 [AC3]: two reads added to the one-line Graph reads, merged with its count raised by one, are caught; raised by two, they are not', () => {
  const N = stated(TEXT);
  const G = statedOf(TEXT, 'Graph reads');
  let both = addRow(TEXT, 'Graph reads', 'walk', 'zz-gamma');
  both = addRow(both, 'Graph reads', 'history', 'zz-delta');
  both = addName(both, 'Graph reads', 'walk', 'zz-gamma');
  both = addName(both, 'Graph reads', 'history', 'zz-delta');
  const p = C.countProblems(raiseGroup(raiseTotal(both, 1), 'Graph reads', 1));
  assert(p.includes(`"At a glance" says ${N + 1} operations, and sections 1 to 8 have ${N + 2} rows`), `the total is caught; got ${show(p)}`);
  assert(p.includes(`"At a glance" says Graph reads (${G + 1}), and §1 has ${G + 2} rows`), `Graph reads' count is caught; got ${show(p)}`);
  const right = raiseGroup(raiseTotal(both, 2), 'Graph reads', 2);
  assert(C.countProblems(right).length === 0, `done right, it passes; got ${show(C.countProblems(right))}`);
});

test('CC7 [AC3, AC5]: for each operation the six suites guard, its row removed or its name dropped from "At a glance" is caught by the check that suite runs', () => {
  for (const [suite, label, ops] of GUARDED) {
    const whole = C.countedProblems(TEXT, label, ops);
    assert(whole.length === 0, `${suite}'s check passes on the catalog as it is; got ${show(whole)}`);
    for (const op of ops) {
      const noRow = C.countedProblems(removeRow(TEXT, label, op), label, ops);
      assert(noRow.some((x) => x.includes(`has no row for ${op}`)), `${suite}: ${op}'s row removed is named; got ${show(noRow)}`);
      assert(C.countProblems(removeRow(TEXT, label, op)).length > 0, `${suite}: ${op}'s row removed breaks the counts too`);
      const noName = C.countedProblems(dropName(TEXT, label, op), label, ops);
      assert(noName.some((x) => x.includes(`doesn't list ${op}`)), `${suite}: ${op} dropped from "At a glance" is named; got ${show(noName)}`);
    }
  }
});

test('CC8 [AC2]: the parser reports a prose word in a names list, a count not in "(<n>)", a missing bullet, a missing section and an extra one, instead of skipping them', () => {
  const cases = [
    ['a prose word', TEXT.replace(/(\*\*Lifecycle \(\d+\):\*\* [^.]*?)(\w[\w-]*)\./, '$1$2 and others.'), /lists "[^"]*and others", which is not an operation name/],
    ['a count in words', TEXT.replace(/\*\*Cache \(\d+\):\*\*/, '**Cache (three):**'), /not in the form/],
    ['no Cache bullet', TEXT.replace(/^- \*\*Cache \(\d+\):\*\*.*\n/m, ''), /§7 Cache has \d+ rows and no bullet/],
    ['no section 7', TEXT.replace(/^## 7\. Cache$/m, '### Cache'), /no section 7/],
    ['a section 9 of groups', TEXT.replace(/^## 9\. Today's routes/m, "## 9. Signing\n\n## 10. Today's routes"), /a section 9, "Signing", before "Today's routes"/],
  ];
  for (const [what, copy, expect] of cases) {
    assert(copy !== TEXT, `fixture: the copy with ${what} differs from the catalog`);
    const p = C.countProblems(copy);
    assert(p.some((x) => expect.test(x)), `${what} is reported; got ${show(p)}`);
  }
});

// ── review round 1's findings (ADR Amendment 1) ───────────────────────────────────────────────────────────────────

test('CC9 [AC1, Amendment 1.1; review findings 1 and 2]: the scan catches a count however a test states it, and not prose that only mentions operations', () => {
  const pins = [
    ['a number compared with the parser\'s total', 'assert(OC.atAGlance(c).total === 71, "the total");', true],
    ['a number compared with a bullet\'s stated count', 'assert(g.stated === 30);', true],
    ['the number first', 'assert(30 === b.stated);', true],
    ['a number compared with the rows\' length', 'assert(OC.catalogRows(c).rows.length === 71);', true],
    ['a count in a new RegExp string', String.raw`assert(new RegExp('Graph writes \\(30\\)').test(glance));`, false],
    ['a case-insensitive regex', String.raw`assert(/at a glance \(71 operations\)/i.test(catalog));`, false],
    ['a label with a capital', 'the catalog has 30 Graph writes', false],
    ['a lowercase label and a bracketed number', String.raw`assert(/graph writes \(30\)/i.test(glance));`, false],
    ['"At a glance" in quotes, then a bracket in a RegExp string', String.raw`new RegExp('"At a glance" \\(71')`, false],
    ['"counts" and a number of operations', 'its heading counts 71 operations', false],
    ['"At a glance" with a number after it', '"At a glance" counts 71', false],
  ];
  for (const [what, line, parser] of pins) assert(caught(line, parser), `the scan catches ${what}: ${show(line)}`);
  const prose = [
    ['a count of something else', 'the loader registers 51 operations', true],
    ['a page size', 'reads 50 operations per page', false],
    ['an answer\'s total, in a file that doesn\'t require the parser', 'assert(answer.total === 3);', false],
    ['rule numbers', 'the rulebook\'s rules 7 and 10', false],
  ];
  for (const [what, line, parser] of prose) {
    const hits = pinsIn(inFile(line, parser));
    assert(hits.length === 0, `the scan leaves ${what} alone: ${show(line)}; it caught ${show(hits.map((h) => h.text))}`);
  }
});

test('CC10 [AC2, Amendment 1.2; review finding 3]: a row counts however its first cell is spaced, and a table line that is no row, header or separator is reported', () => {
  for (const [what, line] of [['two spaces after the pipe', '|  `walk` |'], ['no space before the second pipe', '| `walk`|']]) {
    const copy = TEXT.replace(/^\| `walk` \|/m, line);
    assert(copy !== TEXT, `fixture: the copy with ${what} differs`);
    assert(C.catalogRows(copy).rows.some((r) => r.section === 1 && r.name === 'walk'), `${what}: walk's row still counts`);
    assert(C.countProblems(copy).length === 0, `${what}: nothing to report; got ${show(C.countProblems(copy))}`);
  }
  const unquoted = TEXT.replace(/^\| `walk` \|/m, '| walk |');
  const p = C.countProblems(unquoted);
  assert(p.some((x) => /^§1 Graph reads, line \d+: a table line that is not an operation's row, its header or its separator: "\| walk \|/.test(x)), `an unquoted name is reported with its section and line; got ${show(p)}`);
});

test('CC11 [AC2, Amendment 1.3; review finding 4]: a line in "At a glance" that is neither a bullet nor a sub-bullet is reported', () => {
  const copy = TEXT.replace(/^(- \*\*Graph reads \(\d+\):\*\*.*)$/m, '$1\n  list-misfits, walk.');
  assert(copy !== TEXT, 'fixture: the copy with a continuation line differs');
  const p = C.countProblems(copy);
  assert(p.some((x) => /^"At a glance", line \d+: a line that is neither a bullet nor a sub-bullet: "  list-misfits, walk\."/.test(x)), `a wrapped continuation is reported; got ${show(p)}`);
});

test('CC12 [AC5, Amendment 1.4; review finding 8]: countedProblems says each fault once, and names the suite\'s own operation', () => {
  const once = (list, re) => list.filter((x) => re.test(x)).length;
  const noName = C.countedProblems(dropName(TEXT, 'Graph writes', 'adopt'), 'Graph writes', ['adopt']);
  assert(once(noName, /doesn't list adopt\b/) === 1, `adopt dropped from "At a glance": one sentence says so; got ${show(noName)}`);
  const noRow = C.countedProblems(removeRow(TEXT, 'Graph writes', 'adopt'), 'Graph writes', ['adopt']);
  assert(once(noRow, /has no row for adopt\b/) === 1, `adopt's row removed: one sentence names it; got ${show(noRow)}`);
  const neither = C.countedProblems(dropName(removeRow(TEXT, 'Graph writes', 'adopt'), 'Graph writes', 'adopt'), 'Graph writes', ['adopt']);
  assert(once(neither, /has no row for adopt\b/) === 1 && once(neither, /doesn't list adopt\b/) === 1, `both gone: one sentence for each; got ${show(neither)}`);
  assert(new Set(noName).size === noName.length && new Set(noRow).size === noRow.length && new Set(neither).size === neither.length, 'no sentence is given twice');
});

// ── review round 2's findings (ADR Amendment 2) ───────────────────────────────────────────────────────────────────

test('CC13 [AC1, Amendment 2.1-2.3; round 2, findings 1 to 3]: the scan catches the heading\'s form, the assert calls and a destructured total, ties a pin to the parser\'s results, and has a sample only each feature catches', () => {
  const pins = [
    ['the heading\'s form in a regex', String.raw`assert(/\(71 operations\)/.test(c));`, false],
    ['the heading\'s form in a RegExp string', String.raw`assert(new RegExp('\\(71 operations\\)').test(c));`, false],
    ['assert.strictEqual with the total', 'assert.strictEqual(G.total, 71);', true],
    ['assert.equal, the number first', 'assert.equal(71, G.total);', true],
    ['a destructured total', 'assert(total === 71);', true],
    ['the bullets\' length', 'assert(G.bullets.length === 8);', true],
    ['a bullet\'s names\' length', 'assert(g.names.length === 30);', true],
    ['!==', "if (G.total !== 71) throw new Error('the total');", true],
    ['==', 'assert(G.total == 71);', true],
    ['"at a glance" in lower case, then a number', '"at a glance" counts 71', false],
    ['"Counts" and "Operations" in capitals', 'its heading Counts 71 Operations', false],
  ];
  for (const [what, line, parser] of pins) assert(caught(line, parser), `the scan catches ${what}: ${show(line)}`);
  const prose = [
    ['an operation\'s own answer', 'assert(answer.total === 3);', true],
    ['an answer\'s total in an assert call', 'assert.strictEqual(res.body.total, 3);', true],
    ['an emptiness check', 'assert(rows.length === 0);', true],
    ['the parser\'s problems', "assert(R.problems.length === 0, R.problems.join('; '));", true],
    ['countedProblems\' sentences', "assert(counted.length === 0, counted.join('; '));", true],
    ['a page size in brackets', 'reads a page (50 operations per page)', false],
  ];
  for (const [what, line, parser] of prose) {
    const hits = pinsIn(inFile(line, parser));
    assert(hits.length === 0, `the scan leaves ${what} alone: ${show(line)}; it caught ${show(hits.map((h) => h.text))}`);
  }
});

test('CC14 [AC2, Amendment 2.4; round 2, finding 4]: a table is read as GFM reads it: a row needs no leading pipe and may be indented up to three spaces, and any other line in it is reported', () => {
  const walkRow = TEXT.split('\n').find((l) => /^\| `walk` \|/.test(l));
  assert(walkRow, 'fixture: §1 has walk\'s row');
  for (const [what, line] of [['no leading pipe', walkRow.replace(/^\| /, '')], ['indented one space', ` ${walkRow}`], ['indented three spaces', `   ${walkRow}`]]) {
    const copy = TEXT.replace(walkRow, line);
    assert(copy !== TEXT, `fixture: the copy with ${what} differs`);
    assert(C.catalogRows(copy).rows.some((r) => r.section === 1 && r.name === 'walk'), `${what}: walk's row still counts`);
    assert(C.countProblems(copy).length === 0, `${what}: nothing to report; got ${show(C.countProblems(copy))}`);
  }
  const lines = TEXT.split('\n');
  const end = lines.findIndex((l, i) => i > lines.indexOf(walkRow) && !l.trim());
  for (const [what, copy] of [
    ['a heading right after the table', lines.map((l, i) => (i === end ? '### More on the reads\n' : l)).join('\n')],
    ['"---" under a paragraph, a heading and no delimiter', lines.map((l, i) => (i === end ? '\nA paragraph.\n---\n' : l)).join('\n')],
  ]) {
    assert(copy !== TEXT, `fixture: the copy with ${what} differs`);
    assert(C.countProblems(copy).length === 0, `${what}: nothing to report; got ${show(C.countProblems(copy))}`);
  }
  const s1 = lines.findIndex((l) => /^## 1\. /.test(l));
  const header = lines.findIndex((l, i) => i > s1 && /^\| Operation \|/.test(l));
  const renamed = lines.map((l, i) => (i === header ? l.replace('| Operation |', '| Name |') : l)).join('\n');
  for (const [what, copy, quoted] of [
    ['an unquoted name with no leading pipe', TEXT.replace(walkRow, walkRow.replace(/^\| `walk` /, 'walk ')), '"walk |'],
    ['a prose line inside a table', TEXT.replace(walkRow, `${walkRow}\nSee the reads above.`), '"See the reads above."'],
    ['a header whose first cell is not Operation', renamed, '"| Name |'],
  ]) {
    assert(copy !== TEXT, `fixture: the copy with ${what} differs`);
    const p = C.countProblems(copy);
    const re = new RegExp(`^§1 Graph reads, line \\d+: a table line that is not an operation's row, its header or its separator: ${quoted.replace(/[|.]/g, '\\$&')}`);
    assert(p.some((x) => re.test(x)), `${what} is reported with its section and line; got ${show(p)}`);
  }
});

// ── review round 3's finding 1 (ADR Amendment 3) ──────────────────────────────────────────────────────────────────

test('CC15 [AC2, Amendment 3.1; round 3, finding 1]: a pipe line outside a table, after its blank line or inside a code fence, is reported and never counted', () => {
  const lines = TEXT.split('\n');
  const walk = lines.findIndex((l) => /^\| `walk` \|/.test(l));
  const end = lines.findIndex((l, i) => i > walk && !l.trim());
  assert(walk > 0 && end > walk, 'fixture: §1 has walk\'s row and a blank line after its table');
  const outside = 'a line that starts with "\\|" outside a table, which GFM renders as no row';
  for (const [what, insert, stray, reported] of [
    ['a row after the table\'s blank line', ['', '| `zz-stray` | after the table |', ''], 'zz-stray', ['"| `zz-stray`']],
    ['a table inside a code fence', ['', '```', '| Operation | Note |', '|---|---|', '| `zz-fenced` | an example |', '```', ''], 'zz-fenced', ['"| Operation |', '"|---|---|"', '"| `zz-fenced`']],
  ]) {
    const copy = lines.map((l, i) => (i === end ? insert.join('\n') : l)).join('\n');
    assert(copy !== TEXT, `fixture: the copy with ${what} differs`);
    assert(!C.catalogRows(copy).rows.some((r) => r.name === stray), `${what}: ${stray} is not counted as a row`);
    const p = C.countProblems(copy);
    for (const start of reported) {
      const re = new RegExp(`^§1 Graph reads, line \\d+: ${outside}: ${start.replace(/[|.`]/g, '\\$&')}`);
      assert(p.some((x) => re.test(x)), `${what}: ${show(start)} is reported as outside a table; got ${show(p)}`);
    }
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
