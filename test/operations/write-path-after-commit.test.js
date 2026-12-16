'use strict';
/**
 * The write path's work after the commit — its own suite, run by test/operations.test.js, which finds every suite under
 * test/operations/.
 *   Story: engineering-team/stories/tapestry-explorer-change/20-edit-a-word.md (AC4, "Saved, and shown at once": the
 *          stored JSON in line after the write, every caller)
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0020-edit-a-word.md (Decision 1: applyWrite runs
 *          `afterCommit`; declaration.js validates it)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/20-edit-a-word.test-plan.md
 *
 * Stack-free. A fixture catalog holds graph link-after, a write through the path like write-path.test.js's link-pair
 * (it MERGEs a CITES relationship, and can refuse after writing), that declares afterCommit. The hook records each run in
 * globalThis.__opsRuns['after-commit'] (the harness's `runs`): the inputs it got, whether `data` carried the change entry,
 * whether the graph fake's state file, the committed graph, already held the relationship, and the context's caller.
 * It answers `data` with `after: true`, or throws when the call's hook input says so. The graph is
 * test/helpers/graphFake.js's.
 *
 *   WA1  a write that changes the graph runs afterCommit once, after its commit: the hook sees the committed change and
 *        the change entry, and the answer is what the hook returned
 *   WA2  a write that changes nothing (already-there, change null) runs it too: once, after a commit that succeeded
 *   WA3  a refusal by a guard, or by apply after it wrote, never runs it; the refusal is answered as before
 *   WA4  a hook that throws: the saved change is answered as apply gave it, with its entry, never as a failure, and the
 *        throw is logged as "[operations] graph link-after: work after the commit failed: …"
 *   WA5  a write whose first attempt meets a vanished node runs again, and the hook still runs once, after the attempt
 *        that committed
 *   WA6  the command runs it too: callOperation's one write path serves the route and the command alike
 *   WA7  the loader leaves out a declaration whose afterCommit is not a function, and one with afterCommit and no apply
 *   WA8  writeStep, which graph batch runs for each step, never runs afterCommit
 *
 * EXPECTED at Test Design: WA1, WA2, WA4 to WA8 fail (WA1, WA2, WA5, WA6 at the hook that never ran; WA4 at the missing log
 * line; WA7 at declarations the loader keeps; WA8 passes today, since nothing runs the hook yet, and holds the rule once it
 * does). WA3 passes today and holds the rule once the hook runs.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the write path runs work after the commit');

const REFUSAL = path.join(ROOT, 'src/operations/refusal.js');
const ROUTE = '/api/tapestry/graph/link-after';
const LIST = '/api/tapestry/operations';
const RULE = 'relationship-type-allowed';
const ADR = 'ADR tapestry-explorer-change/0020 Decision 1';

// ── the fixture catalog ──
const linkAfter = `'use strict';
const fs = require('fs');
const path = require('path');
const { refusal } = require(${JSON.stringify(REFUSAL)});
/** Whether the committed graph (the graph fake's state file) holds a CITES from the node keyed from to the one keyed to. */
function committed(from, to) {
  let spec = {};
  try { spec = JSON.parse(fs.readFileSync(path.resolve(process.argv[2]), 'utf8')); } catch { return null; }
  const files = (spec.scenarios || []).map((s) => s.graphFake && s.graphFake.stateFile).filter(Boolean);
  for (const f of files) {
    let g;
    try { g = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }
    const eid = (k) => ((g.nodes || []).find((n) => n.props && n.props.tapestryKey === k) || {}).eid;
    const a = eid(from); const b = eid(to);
    if (a === undefined || b === undefined) continue;
    return (g.rels || []).some((r) => r.type === 'CITES' && r.from === a && r.to === b);
  }
  return null;
}
module.exports = {
  group: 'graph', name: 'link-after', kind: 'write', access: 'owner-and-admins',
  summary: 'A fixture write through the write path, with work after its commit',
  inputs: {
    from: { schema: { type: 'string' }, required: true },
    to: { schema: { type: 'string' }, required: true },
    type: { schema: { type: 'string' } },
    mode: { schema: { type: 'string', enum: ['normal', 'refuse-after-write'] } },
    hook: { schema: { type: 'string', enum: ['answer', 'throw'] } },
  },
  result: { description: 'What it did', schema: { type: 'object', properties: { outcome: { type: 'string' }, after: { type: 'boolean' }, change: { type: 'object', nullable: true } } } },
  refusals: [{ code: 'fixture-refused', status: 422, when: 'mode is refuse-after-write' }],
  guards: [{ rule: '${RULE}', items: (inputs) => [{ type: inputs.type || 'CITES', from: inputs.from, to: inputs.to }] }],
  repeatKey: ['from', 'to'],
  async apply(inputs, ctx) {
    globalThis.__opsRuns = globalThis.__opsRuns || {};
    globalThis.__opsRuns['link-after-apply'] = (globalThis.__opsRuns['link-after-apply'] || 0) + 1;
    const r = await ctx.tx.run('MATCH (a:TapestryNode {tapestryKey: $from}), (b:TapestryNode {tapestryKey: $to}) MERGE (a)-[r:CITES]->(b) RETURN count(r) AS n', { from: inputs.from, to: inputs.to });
    if (inputs.mode === 'refuse-after-write') throw refusal('fixture-refused', 'The fixture refused after writing.');
    const created = r.counters.relationshipsCreated > 0;
    return { data: { outcome: created ? 'added' : 'already-there' }, changes: created ? [{ change: 'relationship-added', type: 'CITES', from: inputs.from, to: inputs.to }] : [] };
  },
  async afterCommit(data, inputs, context) {
    globalThis.__opsRuns = globalThis.__opsRuns || {};
    const runs = (globalThis.__opsRuns['after-commit'] = globalThis.__opsRuns['after-commit'] || []);
    runs.push({
      from: inputs && inputs.from, to: inputs && inputs.to,
      outcome: data && data.outcome,
      hadChange: !!(data && data.change && typeof data.change.id === 'string'),
      committed: committed(inputs && inputs.from, inputs && inputs.to),
      caller: context && context.caller ? (context.caller.role || null) : null,
    });
    if (inputs && inputs.hook === 'throw') throw new Error('the fixture hook broke after the commit');
    return { ...data, after: true };
  },
};
`;
const applyBody = `async apply() { return { data: {}, changes: [] }; }`;
const runBody = `async run() { return {}; }`;
const withChange = `{ schema: { type: 'object', properties: { change: { type: 'object', nullable: true } } } }`;
const decl = (name, kind, fields) => `'use strict';
module.exports = {
  group: 'graph', name: '${name}', kind: '${kind}', access: 'owner-and-admins', summary: 'A fixture declaration',
  inputs: { from: { schema: { type: 'string' } } },
  ${fields}
};
`;
const FIXTURES = {
  'graph/link-after.js': linkAfter,
  'graph/after-not-a-function.js': decl('after-not-a-function', 'write', `result: ${withChange}, repeatKey: ['from'], ${applyBody}, afterCommit: 'later'`),
  'graph/after-with-run.js': decl('after-with-run', 'write', `result: ${withChange}, ${runBody}, async afterCommit(d) { return d; }`),
  'graph/read-with-after.js': decl('read-with-after', 'read', `result: { schema: { type: 'object' } }, ${runBody}, async afterCommit(d) { return d; }`),
};
let CATALOG = null;
function catalog() {
  if (CATALOG) return CATALOG;
  CATALOG = tmp('after-commit-catalog-');
  for (const [rel, text] of Object.entries(FIXTURES)) {
    const f = path.join(CATALOG, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, text);
  }
  return CATALOG;
}

// ── one harness run, shared ──
let RUN = null;
function main() {
  if (RUN) return RUN;
  const dir = tmp('after-commit-');
  const seed = S.seedGraph();
  const file = seed.file(dir);
  const k = seed.keys;
  const post = (id, body) => ({ id, app: 'fixture', method: 'POST', url: ROUTE, caller: 'owner', body });
  const r = S.runHarness({
    fixtureDir: catalog(),
    scenarios: [{
      requests: [{ id: 'list', app: 'fixture', method: 'GET', url: LIST, caller: 'owner' }],
    }, {
      graphFake: { stateFile: file },
      requests: [
        post('wa1-add', { from: k.A, to: k.B }),
        post('wa2-again', { from: k.A, to: k.B }),
        post('wa3-guard', { from: k.B, to: k.A, type: 'HAS_ELEMENT' }),
        post('wa3-refuse', { from: k.B, to: k.A, mode: 'refuse-after-write' }),
        post('wa4-throw', { from: k.A, to: k.U, hook: 'throw' }),
      ],
      cli: [{ id: 'wa6-cli', catalog: 'fixture', argv: ['graph', 'link-after', '--from', k.B, '--to', k.U] }],
    }],
  }, { dir });
  RUN = { r, file, k, a: S.answered(r) };
  return RUN;
}
/** A run whose first attempt meets a vanished node (failures.entityNotFound: 1), so the write runs twice (WA5). */
let VANISHED = null;
function vanished() {
  if (VANISHED) return VANISHED;
  const dir = tmp('after-commit-vanished-');
  const seed = S.seedGraph();
  seed.state.failures = { entityNotFound: 1 };
  const file = seed.file(dir);
  const k = seed.keys;
  const r = S.runHarness({
    fixtureDir: catalog(),
    scenarios: [{ graphFake: { stateFile: file }, requests: [{ id: 'wa5', app: 'fixture', method: 'POST', url: ROUTE, caller: 'owner', body: { from: k.A, to: k.B } }] }],
  }, { dir });
  VANISHED = { r, file, k, a: S.answered(r) };
  return VANISHED;
}

const hookRuns = (r) => ((r.data && r.data.runs && r.data.runs['after-commit']) || []);
const problemFor = (list, file) => (((list.body && list.body.data && list.body.data.problems) || []).find((p) => p.file === file));
const leftOut = (list) => {
  const p = problemFor(list, 'graph/link-after.js');
  return p ? ` (the loader left graph/link-after.js out: ${p.problem})` : '';
};

test('WA1: a write that changes the graph runs afterCommit once, after its commit, and answers what the hook returned', () => {
  const { r, k, a } = main();
  const x = a.req('wa1-add');
  assert(x.status === 200 && x.body.data && x.body.data.outcome === 'added', `the write answers 200 added; got ${x.status} ${show(x.body)}${leftOut(a.req('list'))}`);
  const mine = hookRuns(r).filter((h) => h.from === k.A && h.to === k.B && h.outcome === 'added');
  assert(mine.length === 1, `WA1 (${ADR}): applyWrite runs the declaration's afterCommit once after the commit; it ran ${mine.length} time(s) for the first add (all runs: ${show(hookRuns(r))})`);
  assert(mine[0].committed === true, `WA1: when the hook runs, the change is committed: the graph fake's saved graph already holds the CITES; got ${show(mine[0])}`);
  assert(mine[0].hadChange === true, `WA1: the hook gets the data attempt resolved, the change entry included; got ${show(mine[0])}`);
  assert(mine[0].caller === 'owner', `WA1: the hook gets the call's context, its caller the owner; got ${show(mine[0].caller)}`);
  assert(x.body.data.after === true, `WA1: the answer is what afterCommit returned (it adds after: true); got ${show(x.body.data)}`);
  assert(x.body.data.change && typeof x.body.data.change.id === 'string', `WA1: the answer still carries the change entry; got ${show(x.body.data.change)}`);
});

test('WA2: a write that changes nothing runs afterCommit too, once, after a commit that succeeded', () => {
  const { r, k, a } = main();
  const x = a.req('wa2-again');
  assert(x.status === 200 && x.body.data.outcome === 'already-there' && x.body.data.change === null, `the repeat answers 200 already-there with change null; got ${x.status} ${show(x.body)}`);
  const mine = hookRuns(r).filter((h) => h.from === k.A && h.to === k.B && h.outcome === 'already-there');
  assert(mine.length === 1, `WA2 (${ADR}): "it runs once, after the commit that succeeded", whatever apply changed; got ${mine.length} run(s)`);
  assert(x.body.data.after === true, `WA2: the answer is the hook's; got ${show(x.body.data)}`);
});

test('WA3: a refusal by a guard, or by apply after it wrote, never runs afterCommit', () => {
  const { r, k, a } = main();
  const g = a.req('wa3-guard');
  assert(g.status === 409 && g.body.code === 'reserved-type', `the guard refuses HAS_ELEMENT: 409 reserved-type; got ${g.status} ${show(g.body)}`);
  const x = a.req('wa3-refuse');
  assert(x.status === 422 && x.body.code === 'fixture-refused', `apply's refusal after it wrote is answered at its status; got ${x.status} ${show(x.body)}`);
  // The path under test ran: the same suite's add reached the hook (WA1), so its absence here is the refusal's doing.
  const refusedRuns = hookRuns(r).filter((h) => h.from === k.B && h.to === k.A);
  assert(refusedRuns.length === 0, `WA3 (${ADR}): no hook runs for a refused write, which committed nothing; got ${show(refusedRuns)}`);
});

test('WA4: a hook that throws still answers the saved change as apply gave it, and the throw is logged', () => {
  const { r, k, a, file } = main();
  const x = a.req('wa4-throw');
  assert(x.status === 200, `WA4 (${ADR}): "a saved change is never answered as a failure": 200; got ${x.status} ${show(x.body)}`);
  assert(x.body.data.outcome === 'added' && x.body.data.change && typeof x.body.data.change.id === 'string', `WA4: the answer is apply's data with its entry; got ${show(x.body.data)}`);
  assert(x.body.data.after === undefined, `WA4: the hook threw, so nothing it would have added is answered; got ${show(x.body.data)}`);
  const g = S.readState(file);
  assert(S.relsOf(g, 'CITES').some((y) => y.from === k.A && y.to === k.U), 'WA4: the change stays saved: the graph holds the CITES from A to U');
  const ran = hookRuns(r).filter((h) => h.from === k.A && h.to === k.U);
  assert(ran.length === 1, `WA4: the hook ran once before it threw; got ${show(ran)}`);
  const err = String(r.child.stderr || '');
  assert(/\[operations\] graph link-after: work after the commit failed: .*the fixture hook broke after the commit/.test(err),
    `WA4: the throw is logged "[operations] graph link-after: work after the commit failed: <its message>" (${ADR}); stderr's last lines: ${show(err.split('\n').slice(-6))}`);
});

test('WA5: a write whose first attempt met a vanished node runs again, and its hook runs once, after the attempt that committed', () => {
  const { r, k, a, file } = vanished();
  const x = a.req('wa5');
  assert(x.status === 200 && x.body.data.outcome === 'added', `the second attempt commits: 200 added; got ${x.status} ${show(x.body)}`);
  const rolledBack = (S.readState(file).log || []).filter((e) => e.call === 'rollback' && /EntityNotFound|deleted|vanish/i.test(String(e.error)));
  assert(rolledBack.length === 1, `the path under test ran: the first attempt failed EntityNotFound and rolled back, so the write ran again; the log's rollbacks: ${show(rolledBack)}`);
  const ran = hookRuns(r).filter((h) => h.from === k.A && h.to === k.B);
  assert(ran.length === 1 && ran[0].committed === true, `WA5 (${ADR}): "outside the retry for a vanished node": one run, after the commit; got ${show(ran)}`);
});

test('WA6: the command runs afterCommit too', () => {
  const { r, k, a } = main();
  const c = a.cmd('wa6-cli');
  assert(c.code === 0, `the command answers with exit 0; got ${c.code} ${c.stdout} ${c.stderr}`);
  const body = JSON.parse(c.stdout);
  assert(body.data && body.data.after === true, `WA6 (${ADR}; owner decision 1: every caller): the command's answer is the hook's; got ${show(body.data)}`);
  const ran = hookRuns(r).filter((h) => h.from === k.B && h.to === k.U);
  assert(ran.length === 1 && ran[0].caller === 'local', `WA6: one run, its caller the command's; got ${show(ran)}`);
});

test('WA7: the loader leaves out an afterCommit that is not a function, and an afterCommit with no apply', () => {
  const { a } = main();
  const list = a.req('list');
  assert(list.status === 200, `the list answers 200; got ${list.status}`);
  for (const f of ['graph/after-not-a-function.js', 'graph/after-with-run.js', 'graph/read-with-after.js']) {
    const p = problemFor(list, f);
    assert(p && /afterCommit/.test(p.problem), `WA7 (${ADR}: "afterCommit, when given, must be a function, and only a declaration with apply may have one"): ${f} is left out with a problem naming afterCommit; its problem: ${show(p || null)}`);
  }
  assert(!problemFor(list, 'graph/link-after.js'), `WA7: a write with apply and a function afterCommit loads; got ${show(problemFor(list, 'graph/link-after.js'))}`);
});

test('WA8: writeStep, which graph batch runs for each step, never runs afterCommit', () => {
  const dir = tmp('after-commit-step-');
  const child = spawnSync(process.execPath, ['-e', `
    const { writeStep } = require(${JSON.stringify(path.join(ROOT, 'src/operations/write.js'))});
    let hooked = 0; let applied = 0;
    const op = { group: 'graph', name: 'step-fixture', declaration: {
      async apply() { applied += 1; return { data: { outcome: 'done' }, changes: [] }; },
      async afterCommit(d) { hooked += 1; return { ...d, after: true }; },
    } };
    const tx = { read: async () => [], run: async () => ({ rows: [], counters: {} }) };
    writeStep(tx, op, {}, { caller: { role: 'local', pubkey: null } }, new Date().toISOString())
      .then((data) => process.stdout.write('RESULT:' + JSON.stringify({ data, hooked, applied })))
      .catch((e) => process.stdout.write('RESULT:' + JSON.stringify({ error: String(e && e.message) })));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the step check must run: ${(child.stderr || '').slice(-400)}`);
  const out = JSON.parse(line);
  assert(!out.error, `writeStep runs the fixture step: ${out.error}`);
  assert(out.applied === 1, `the path under test ran: writeStep called apply once; got ${show(out)}`);
  assert(out.hooked === 0 && out.data.after === undefined, `WA8 (${ADR}: "writeStep, which batch runs, never runs it"); got ${show(out)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
