'use strict';
/**
 * The rulebook's entries 2, 8 and 9 say which check runs each rule: its own suite, found and run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/116-rulebook-entries-2-8-and-9-say-which-check-runs-them.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/116-rulebook-entries-2-8-and-9-say-which-check-runs-them.test-plan.md
 *
 * Files only: the rulebook, firmware's graph-rule elements and two rule files.
 *
 *   RB1 the preface names rules check's scans and rules check-brain
 *   RB2 entry 2's Check names rules check-brain's R2, which judges the types in use
 *   RB3 entry 8's Check names R1; its Says cites no board id
 *   RB4 entry 9's Check and Enforced by name rules check-brain; its Status stays proposed
 *   RB5 the preface and entries 2, 7, 8 and 9 promise no run and name no board task
 *   RB6 firmware's elements are made from the rulebook and hold no board id
 *   RB7 two rule files' headers no longer say rules check will call the rule
 *   RB8 the suites of rules 2 and 7 no longer say rules check will call the rule
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');

const { ROOT, assert, show } = S;
const { test, run } = S.makeSuite('operations: the rulebook\'s entries 2, 8 and 9 say which check runs each rule');

const RULEBOOK = path.join(ROOT, 'docs/GRAPH_RULES.md');
const ELEMENTS = path.join(ROOT, 'firmware/versions/v1.0.0/concepts/graph-rule/elements');
const BOARD_ID = /\b[A-Z][0-9]+\.[0-9]+(\.[a-z])?\b/g;
const PROMISE = /will (run|call|find|judge)\b|\bis to (run|judge|be run)\b|\bto come\b/;

const text = () => fs.readFileSync(RULEBOOK, 'utf8');
/** The rulebook's preface: everything before the first entry. */
const preface = () => text().slice(0, text().search(/^## 1\. /m));
/** The entry headed "## <n>. `<name>`", up to the next entry. */
function entry(n) {
  const all = text();
  const start = all.search(new RegExp(`^## ${n}\\. \``, 'm'));
  assert(start >= 0, `the rulebook has an entry ${n}`);
  const rest = all.slice(start + 3);
  const next = rest.search(/^## /m);
  return next < 0 ? rest : rest.slice(0, next);
}
/** One field of an entry, with any lines indented under it. */
function field(e, label) {
  const lines = e.split('\n');
  const at = lines.findIndex((l) => l.startsWith(`- **${label}:**`));
  if (at < 0) return '';
  const out = [lines[at]];
  for (let i = at + 1; i < lines.length && (lines[i].startsWith('  ') || lines[i] === ''); i++) out.push(lines[i]);
  return out.join('\n').trim();
}

test('RB1 [AC1]: the preface says rules check calls a rule\'s code for the rules it has a scan for, and rules check-brain runs the firmware\'s rules from src/operations/brain-rules/', () => {
  const p = preface();
  assert(/`rules check` calls it over the graph for each rule it has a scan for/.test(p), `the preface says rules check calls it for the rules it has a scan for; got ${show((p.match(/[^.]*rules check[^.]*\./) || [''])[0])}`);
  assert(/`rules check-brain` runs the firmware's rules/.test(p) && /src\/operations\/brain-rules\//.test(p), 'the preface names rules check-brain and src/operations/brain-rules/');
});

test('RB2 [AC2]: entry 2\'s Check says rules check has no scan for it, and rules check-brain\'s R2 judges the relationship types in use, not each relationship', () => {
  const c = field(entry(2), 'Check');
  assert(/`rules check` has no scan for it/.test(c), `entry 2's Check says rules check has no scan for it; got ${show(c.slice(0, 500))}`);
  assert(/`rules check-brain`'s R2/.test(c) && /types in use/.test(c) && /not each relationship/.test(c), 'it names R2, which judges the types in use, not each relationship');
  assert(/It doesn't judge reserved types or where a relationship came from/.test(c), 'it says R2 judges neither reserved types nor where a relationship came from');
});

test('RB3 [AC3]: entry 8\'s Check says rules check has no scan for it and rules check-brain\'s R1 judges it; its Says cites no board id', () => {
  const e = entry(8);
  const c = field(e, 'Check');
  assert(/`rules check` has no scan for it/.test(c) && /`rules check-brain`'s R1/.test(c), `entry 8's Check names R1 and says rules check has no scan for it; got ${show(c.slice(0, 500))}`);
  assert(/no concept's class thread reaches \(`no-concept`\)/.test(c) && /word's alone reaches \(`only-word`\)/.test(c), 'it gives each of R1\'s two codes with what it means');
  assert(/counts without judging/.test(c) && /person nodes, placeholders and trust-pipeline nodes/.test(c) && /`notJudged`/.test(c), 'it says R1 counts person nodes, placeholders and trust-pipeline nodes in notJudged without judging them');
  assert(/R1 names none of them/.test(c) && !/check names every one/.test(c), 'it says R1 names none of them, and no longer that the check names every one');
  assert(/`graphContext`/.test(c), 'it says R1 sets aside word alone, not a graphContext-keyed concept');
  const ids = field(e, 'Says').match(BOARD_ID) || [];
  assert(ids.length === 0, `entry 8's Says names no board task; got ${show(ids)}`);
});

test('RB4 [AC4]: entry 9\'s Check and Enforced by say rules check-brain runs it, with no guard; its Status stays proposed', () => {
  const e = entry(9);
  assert(/`rules check-brain` runs it over the graph, a concept or one node/.test(field(e, 'Check')) && /graph-operations-first-slice\/0063/.test(field(e, 'Check')), `entry 9's Check names rules check-brain and ADR 0063; got ${show(field(e, 'Check').slice(-400))}`);
  assert(/`rules check` doesn't/.test(field(e, 'Check')), 'entry 9\'s Check says rules check doesn\'t run it');
  assert(/no guard/.test(field(e, 'Enforced by')) && /`rules check-brain`/.test(field(e, 'Enforced by')), `entry 9's Enforced by says no guard, and names rules check-brain; got ${show(field(e, 'Enforced by'))}`);
  assert(/^- \*\*Status:\*\* proposed\.?\s*$/m.test(e), 'entry 9\'s Status stays proposed');
});

test('RB5 [AC5, AC6]: the preface and entries 2, 7, 8 and 9 promise no run and name no board task', () => {
  for (const [what, t] of [['the preface', preface()], ['entry 2', entry(2)], ['entry 7', entry(7)], ['entry 8', entry(8)], ['entry 9', entry(9)]]) {
    const ids = t.match(BOARD_ID) || [];
    assert(ids.length === 0, `${what} names no board task; got ${show(ids)}`);
    assert(!PROMISE.test(t), `${what} promises no run; got ${show((t.match(new RegExp(`[^.]*${PROMISE.source}[^.]*`)) || [''])[0])}`);
  }
});

test('RB6 [AC7]: firmware\'s elements are what node src/firmware/graph-rules.js makes, and those of entries 2, 7, 8 and 9 hold no board id', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'src/firmware/graph-rules.js'), '--check'], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
  assert(r.status === 0, `node src/firmware/graph-rules.js --check answers 0; got ${r.status}: ${show((r.stdout + r.stderr).slice(-600))}`);
  for (const name of ['relationship-type-allowed', 'element-fits-schema', 'node-has-a-concept', 'tapestry-link-names-a-node']) {
    const el = fs.readFileSync(path.join(ELEMENTS, `${name}.json`), 'utf8');
    const ids = el.match(BOARD_ID) || [];
    assert(ids.length === 0, `firmware's ${name}.json names no board task; got ${show(ids)}`);
  }
});

test('RB7 [AC8]: the headers of element-fits-schema.js and node-has-a-concept.js don\'t say rules check will call the rule', () => {
  for (const name of ['element-fits-schema', 'node-has-a-concept']) {
    const src = fs.readFileSync(path.join(ROOT, 'src/operations/rules', `${name}.js`), 'utf8');
    const header = src.slice(0, src.indexOf('*/'));
    assert(!(header.match(BOARD_ID) || []).length && !/rules check[^.]*\bwill\b/.test(header), `${name}.js's header no longer promises a rules check run; got ${show((header.match(/[^.]*rules check[^.]*\./) || [''])[0])}`);
  }
});

test('RB8: the suites of rules 2 and 7 say rules check has no scan for the rule, with no board id', () => {
  for (const name of ['relationship-type-allowed', 'element-fits-schema']) {
    const src = fs.readFileSync(path.join(ROOT, 'test/operations/rules', `${name}.test.js`), 'utf8');
    const header = src.slice(0, src.indexOf('*/'));
    const ids = header.match(BOARD_ID) || [];
    assert(ids.length === 0 && !/rules check[^.]*\bwill\b/.test(header), `${name}.test.js's header names no board task and promises no rules check run; got ${show([ids, (header.match(/[^.]*rules check[^.]*\./) || [''])[0]])}`);
  }
  const efs = fs.readFileSync(path.join(ROOT, 'src/operations/rules/element-fits-schema.js'), 'utf8');
  assert(!/The property operations' reports use this form/.test(efs), 'element-fits-schema.js no longer says the property operations call its node form');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
