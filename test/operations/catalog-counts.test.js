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

// The ways a test could state a count (ADR Decision 7): a label and a bracketed number, as a pin's regex has it; "At a
// glance" with a number after it, as a title or message says it; and "<n> operations" or "<n> graph reads/writes".
const PINS = [
  /\b(At a glance|Graph reads|Graph writes|Raw|Rules|Import|Export|Cache|Lifecycle)\s*\\?\(\s*\d/,
  /At a glance"?\s*(counts\s*|\()\s*\d/,
  /\b\d+ (operations|graph (reads|writes)|rules operations)\b/,
];

test('CC4 [AC1]: no file under test/ that reads the catalog states its total or a group\'s count as a number', () => {
  for (const [p, sample] of [[0, String.raw`/At a glance \(68 operations\)/`], [0, String.raw`/\*\*Rules \(4\):\*\*/`], [0, String.raw`/Graph reads \(11\)/`], [1, '"At a glance" counts 68'], [2, 'and 30 graph writes']]) {
    assert(PINS[p].test(sample), `pattern ${p + 1} catches ${show(sample)}`);
  }
  const files = filesUnder(path.join(ROOT, 'test'))
    .filter((f) => f.endsWith('.js') && f !== __filename && f !== HELPER)
    .filter((f) => /GRAPH_OPERATIONS_CATALOG|operationsCatalog/.test(fs.readFileSync(f, 'utf8')));
  assert(files.some((f) => f.endsWith(path.join('graph', 'adopt.test.js'))) && files.length >= 6, `the scan reads the suites that read the catalog, adopt.test.js among them; read ${files.length}`);
  const hits = [];
  for (const f of files) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
      if (PINS.some((p) => p.test(l))) hits.push(`${path.relative(ROOT, f)}:${i + 1}: ${l.trim().slice(0, 110)}`);
    });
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

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
