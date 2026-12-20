'use strict';
/**
 * The write path's rolled-back answer — its own suite, run by test/operations.test.js, which finds every suite under
 * test/operations/.
 *   Story: engineering-team/stories/concept-sets-workspace/1-remove-from-concept-dry-run.md (AC1, AC2: a dry run
 *          changes and records nothing, and answers what the write would)
 *   ADR:   engineering-team/decisions/concept-sets-workspace/0001-remove-from-concept-dry-run.md (Decision 3: when apply
 *          answers dryRun: true, writeStep records no entry and throws RolledBack, so the transaction rolls back, and
 *          applyWrite answers its data; inside a batch it throws an Error instead)
 *   Plan:  engineering-team/stories/concept-sets-workspace/1-remove-from-concept-dry-run.test-plan.md
 *
 * Stack-free. A fixture catalog holds graph link-dry, a write through the path like write-path-after-commit.test.js's
 * link-after: it MERGEs a CITES relationship and answers it as a change, and with `dry: true` it answers the same data
 * and changes with dryRun: true. With `mode: 'bad-change'` its change has no kebab-case name. It declares afterCommit,
 * which counts its runs in globalThis.__opsRuns['dry-after'] (the harness's `runs`), and counts apply's runs in
 * globalThis.__opsRuns['dry-apply']. The graph is test/helpers/graphFake.js's.
 *
 *   WR1  a write whose apply answers dryRun: true writes nothing and records nothing: the answer is apply's data with
 *        change null, and the transaction rolls back
 *   WR2  the same write without dry then commits, records its entry and runs afterCommit; the dry run ran no afterCommit
 *   WR3  a dry run's changes are checked as any write's: one with no kebab-case name fails, and nothing is kept
 *   WR4  the guard runs before a dry run's apply, as before any write's
 *   WR5  the command answers a dry run as the route does
 *   WR6  writeStep without a batch throws RolledBack, which write.js exports, carrying apply's data with change null,
 *        and records no entry
 *   WR7  writeStep inside a batch throws an Error naming the operation and the batch, never a RolledBack
 *
 * EXPECTED at Test Design: WR1, WR2, WR5, WR6 and WR7 fail, since the path doesn't know dryRun yet. WR1 and WR5 fail at
 * the change entry recorded and the CITES committed, WR2 at already-there, WR6 at the missing export and WR7 at a step
 * that resolves. WR3 and WR4 pass today, and hold the rule once the path knows dryRun.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the write path rolls back a dry run');

const ROUTE = '/api/tapestry/graph/link-dry';
const RULE = 'relationship-type-allowed';
const ADR = 'ADR concept-sets-workspace/0001 Decision 3';
const WRITE = path.join(ROOT, 'src/operations/write.js');

// ── the fixture catalog ──
const linkDry = `'use strict';
module.exports = {
  group: 'graph', name: 'link-dry', kind: 'write', access: 'owner-and-admins',
  summary: 'A fixture write through the write path that can answer a dry run',
  inputs: {
    from: { schema: { type: 'string' }, required: true },
    to: { schema: { type: 'string' }, required: true },
    type: { schema: { type: 'string' } },
    dry: { schema: { type: 'boolean' } },
    mode: { schema: { type: 'string', enum: ['normal', 'bad-change'] } },
  },
  result: { description: 'What it did', schema: { type: 'object', properties: { outcome: { type: 'string' }, change: { type: 'object', nullable: true } } } },
  refusals: [],
  guards: [{ rule: '${RULE}', items: (inputs) => [{ type: inputs.type || 'CITES', from: inputs.from, to: inputs.to }] }],
  repeatKey: ['from', 'to'],
  async apply(inputs, ctx) {
    globalThis.__opsRuns = globalThis.__opsRuns || {};
    globalThis.__opsRuns['dry-apply'] = (globalThis.__opsRuns['dry-apply'] || 0) + 1;
    const r = await ctx.tx.run('MATCH (a:TapestryNode {tapestryKey: $from}), (b:TapestryNode {tapestryKey: $to}) MERGE (a)-[r:CITES]->(b) RETURN count(r) AS n', { from: inputs.from, to: inputs.to });
    const created = r.counters.relationshipsCreated > 0;
    const name = inputs.mode === 'bad-change' ? 'Not Kebab' : 'relationship-added';
    const changes = created ? [{ change: name, type: 'CITES', from: inputs.from, to: inputs.to }] : [];
    const data = { outcome: created ? 'added' : 'already-there' };
    return inputs.dry === true ? { data, changes, dryRun: true } : { data, changes };
  },
  async afterCommit(data) {
    globalThis.__opsRuns = globalThis.__opsRuns || {};
    globalThis.__opsRuns['dry-after'] = (globalThis.__opsRuns['dry-after'] || 0) + 1;
    return data;
  },
};
`;
let CATALOG = null;
function catalog() {
  if (CATALOG) return CATALOG;
  CATALOG = tmp('rolled-back-catalog-');
  const f = path.join(CATALOG, 'graph/link-dry.js');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, linkDry);
  return CATALOG;
}

// ── one harness run, shared ──
let RUN = null;
function main() {
  if (RUN) return RUN;
  const dir = tmp('rolled-back-');
  const seed = S.seedGraph();
  const file = seed.file(dir);
  const k = seed.keys;
  const before = S.readState(file);
  const post = (id, body) => ({ id, app: 'fixture', method: 'POST', url: ROUTE, caller: 'owner', body });
  const r = S.runHarness({
    fixtureDir: catalog(),
    scenarios: [{
      graphFake: { stateFile: file },
      requests: [
        post('wr1-dry', { from: k.A, to: k.B, dry: true }),
        post('wr2-real', { from: k.A, to: k.B }),
        post('wr3-bad', { from: k.A, to: k.U, dry: true, mode: 'bad-change' }),
        post('wr4-guard', { from: k.B, to: k.A, type: 'HAS_ELEMENT', dry: true }),
      ],
      cli: [{ id: 'wr5-cli', catalog: 'fixture', argv: ['graph', 'link-dry', '--from', k.B, '--to', k.U, '--dry', 'true'] }],
    }],
  }, { dir });
  RUN = { r, file, k, before, a: S.answered(r) };
  return RUN;
}

const runs = (r, name) => ((r.data && r.data.runs && r.data.runs[name]) || 0);
const cites = (g, from, to) => S.relsOf(g, 'CITES').some((y) => y.from === from && y.to === to);
const entriesIn = (g) => g.nodes.filter((n) => n.labels.includes('GraphChange'));
function transactions(log, from = 0) {
  const out = [];
  let cur = null;
  for (const l of log.slice(from)) {
    if (l.call === 'begin') cur = { steps: [] };
    else if (l.call === 'commit' || l.call === 'rollback') { if (cur) out.push({ end: l.call, steps: cur.steps }); cur = null; } else if (cur) cur.steps.push(l);
  }
  return out;
}

test('WR1: a write whose apply answers dryRun: true writes and records nothing, and answers apply\'s data with change null', () => {
  const { r, a, k, file, before } = main();
  const x = a.req('wr1-dry');
  assert(runs(r, 'dry-apply') >= 1, `the path under test ran: the fixture's apply ran; runs ${show(r.data && r.data.runs)}`);
  assert(x.status === 200 && x.body.data && x.body.data.outcome === 'added', `the dry run answers apply's data, 200 added; got ${x.status} ${show(x.body)}`);
  assert(x.body.data.change === null, `WR1 (${ADR}): no change entry is recorded for a dry run: change null; got ${show(x.body.data.change).slice(0, 200)}`);
  assert(!('dryRun' in x.body.data), `the answer is apply's data alone, with no dryRun key in it; got ${show(x.body.data)}`);
  // The first transaction of the run is wr1-dry's: it runs the MERGE, then rolls back.
  const first = transactions(S.readState(file).log || [], (before.log || []).length)[0];
  assert(first && first.steps.some((e) => e.call === 'tx.run' && e.kind === 'merge'), `the path under test ran: the run's first transaction, wr1-dry's, runs the MERGE; got ${show(first).slice(0, 400)}`);
  assert(first.end === 'rollback', `WR1 (${ADR}): the dry run's transaction rolls back; it ended ${show(first.end)}`);
  const g = S.readState(file);
  assert(entriesIn(g).length === entriesIn(before).length + 1, `one entry is recorded in the whole run, the real write's (WR2), and none for the two dry runs; ${entriesIn(before).length} before, ${entriesIn(g).length} after`);
  assert(!cites(g, k.B, k.U), 'the command\'s dry run (WR5) left no CITES from B to U either');
});

test('WR2: the same write without dry then commits, records its entry and runs afterCommit; the dry run ran none', () => {
  const { r, a, k, file } = main();
  const x = a.req('wr2-real');
  assert(x.status === 200 && x.body.data.outcome === 'added', `WR2 (${ADR}): the dry run before it committed nothing, so the real write adds the CITES: 200 added, never already-there; got ${x.status} ${show(x.body)}`);
  assert(x.body.data.change && typeof x.body.data.change.id === 'string', `the real write records its entry; got ${show(x.body.data.change)}`);
  assert(cites(S.readState(file), k.A, k.B), 'and the CITES from A to B is committed');
  assert(runs(r, 'dry-after') === 1, `afterCommit ran once, for the real write, and never for a dry run, which committed nothing (${ADR}); it ran ${runs(r, 'dry-after')} time(s)`);
});

test('WR3: a dry run\'s changes are checked as any write\'s: one with no kebab-case name fails, and nothing is kept', () => {
  const { a, k, file } = main();
  const x = a.req('wr3-bad');
  assert(x.status === 500 && /kebab-case/.test(String(x.body && x.body.error)), `a change with no kebab-case name fails the write, dry or not; got ${x.status} ${show(x.body).slice(0, 300)}`);
  assert(!cites(S.readState(file), k.A, k.U), 'and its CITES from A to U is not kept');
});

test('WR4: the guard runs before a dry run\'s apply, as before any write\'s', () => {
  const { a, k, file } = main();
  const x = a.req('wr4-guard');
  assert(x.status === 409 && x.body.code === 'reserved-type' && x.body.rule === RULE, `the guard refuses HAS_ELEMENT for the dry run as for the write: 409 reserved-type; got ${x.status} ${show(x.body).slice(0, 300)}`);
  assert(!S.relsOf(S.readState(file), 'CITES').some((y) => y.from === k.B && y.to === k.A), 'and nothing is written');
});

test('WR5: the command answers a dry run as the route does, writing nothing', () => {
  const { a, k, file } = main();
  const c = a.cmd('wr5-cli');
  assert(c.code === 0, `the command exits 0; got ${c.code} ${c.stdout} ${c.stderr}`);
  const body = JSON.parse(c.stdout);
  assert(body.data && body.data.outcome === 'added' && body.data.change === null, `WR5 (${ADR}): the command's dry run answers apply's data with change null; got ${show(body).slice(0, 300)}`);
  assert(!cites(S.readState(file), k.B, k.U), 'and the CITES from B to U is not committed');
});

/** writeStep over a fixture step whose apply answers a dry run, in a child; → its RESULT. */
function step(batch) {
  const child = spawnSync(process.execPath, ['-e', `
    const W = require(${JSON.stringify(WRITE)});
    let applied = 0; const runs = [];
    const op = { group: 'graph', name: 'step-dry', declaration: {
      async apply() { applied += 1; return { data: { outcome: 'would-do' }, changes: [{ change: 'relationship-added', type: 'CITES', from: 'a', to: 'b' }], dryRun: true }; },
    } };
    const tx = { read: async () => [], run: async (q) => { runs.push(String(q).slice(0, 120)); return { rows: [], counters: {} }; } };
    W.writeStep(tx, op, {}, { caller: { role: 'local', pubkey: null } }, new Date().toISOString(), ${batch ? "{ id: 'b-1', index: 0 }" : 'null'})
      .then((data) => process.stdout.write('RESULT:' + JSON.stringify({ resolved: true, data, applied, runs })))
      .catch((e) => process.stdout.write('RESULT:' + JSON.stringify({
        resolved: false, applied, runs,
        exported: typeof W.RolledBack === 'function',
        rolledBack: typeof W.RolledBack === 'function' && e instanceof W.RolledBack,
        isError: e instanceof Error,
        message: e && e.message ? String(e.message) : null,
        data: e && e.data !== undefined ? e.data : null,
      })));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('rolled-back-step-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the step check must run: ${(child.stderr || '').slice(-400)}`);
  return JSON.parse(line);
}

test('WR6: writeStep without a batch throws RolledBack, which write.js exports, carrying apply\'s data with change null, and records no entry', () => {
  const out = step(false);
  assert(out.applied === 1, `the path under test ran: writeStep called apply once; got ${show(out)}`);
  assert(out.resolved === false && out.exported === true && out.rolledBack === true, `WR6 (${ADR}): writeStep throws an instance of write.js's exported RolledBack, so the transaction rolls back; got ${show(out)}`);
  assert(out.data && out.data.outcome === 'would-do' && out.data.change === null, `its data is apply's, with change null; got ${show(out.data)}`);
  assert(!out.runs.some((q) => /GraphChange/.test(q)), `no change entry is written; its statements: ${show(out.runs)}`);
});

test('WR7: writeStep inside a batch throws an Error naming the operation and the batch, never a RolledBack', () => {
  const out = step(true);
  assert(out.applied === 1, `the path under test ran: writeStep called apply once; got ${show(out)}`);
  assert(out.resolved === false && out.isError === true && out.rolledBack === false, `WR7 (${ADR}): a batch can't roll back one step alone, so writeStep throws an Error, not a RolledBack; got ${show(out)}`);
  assert(/graph step-dry/.test(String(out.message)) && /batch/.test(String(out.message)), `its words name the operation and the batch; got ${show(out.message)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
