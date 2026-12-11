'use strict';
/**
 * rules check — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/45-property-has-one-parent.md (AC2, AC5's check
 *          refusals, AC8's listing, /docs, callers and command)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0045-property-has-one-parent.md (Decisions 2 to 5;
 *          Amendment 1)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/45-property-has-one-parent.test-plan.md
 *
 * Stack-free: the real catalog, over test/helpers/propertyParentsGraph.js's seed (it says what the graph holds, and
 * checks itself against the rule restated in plain JavaScript). Every request runs on a copy of the seed's state, so a
 * read is compared with the graph it read.
 *
 * Story graph-operations-first-slice #106 (ADR graph-operations-first-slice/0106) retires property-has-one-parent from
 * the check, so the tests of its findings went: CK1 to CK4 and CK7. What a check does with any rule's findings (the
 * answer's fields, ids, pages, scopes) is held by word-types-check-and-repair.test.js WC1 to WC5 and by
 * check-by-rule.test.js BR1 to BR8; what the rule's file finds is held by property-has-one-parent.test.js. The rest run
 * the one rule left, word-types-hold-concept-keys, which finds nothing over this seed.
 *
 *   CK5  rules: the one rule when left out; unknown-rule and not-checkable, naming the rule, the rule the check runs
 *        and rules check-brain, and no board id (story 88, AC4)
 *   CK6  unknown-node: a scope naming no node, a change entry or a tag; missing-input for no scope
 *   CK8  a check changes nothing and records nothing
 *   CK9  callers: 401 signed out, 403 neither owner nor admin; the admin's check answers as the owner's
 *   CK10 listed as a read for the owner and admins, with its inputs and refusals, and its /docs entry
 *   CK11 tapestry rules check --scope graph answers as the route does, with no sign-in
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const P = require('../../helpers/propertyGraph');
const PG = require('../../helpers/propertyParentsGraph');
const G = require('../../helpers/graphFake');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: rules check');

const DECL = path.join(ROOT, 'src/operations/catalog/rules/check.js');
const ROUTE = '/api/tapestry/rules/check';
// Story #106 (ADR 0106 Decision 2): the one rule the check runs.
const RULE = 'word-types-hold-concept-keys';
const NOBODY = '00000000-0000-4000-8000-0000000000cb';

let seeded = null;
async function seed() {
  if (!seeded) seeded = await PG.preparePropertyParents('rules-check');
  return seeded;
}
/** A copy of the seed's state in a directory of its own, optionally changed first. */
async function copy(mutate = null) {
  const ctx = await seed();
  const s = S.readState(ctx.file);
  if (mutate) mutate(s, ctx);
  const file = path.join(tmp('rules-check-'), 'graph.json');
  G.writeState(file, s);
  return { ctx, file };
}
const q = (params) => Object.entries(params).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => `${k}=${encodeURIComponent(x)}`) : v === undefined ? [] : [`${k}=${encodeURIComponent(v)}`])).join('&');
const get = (id, params, caller = 'owner') => ({ id, method: 'GET', url: `${ROUTE}?${q(params)}`, caller });
function needDecl(x) {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/rules/check.js does not exist yet (ADR graph-operations-first-slice/0045 Decision 5): GET ${ROUTE} answered ${x.status}`);
}
function ok(r, id) {
  const x = r.req(id);
  needDecl(x);
  assert(x.status === 200 && x.body && x.body.success && x.body.data, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}
function refused(r, id, status, code) {
  const x = r.req(id);
  needDecl(x);
  assert(x.status === status && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body;
}

let main = null;
/** One run over a copy of the seed: the checks, the refusals, the callers and the listing. */
async function mainRun() {
  if (main) return main;
  const { ctx, file } = await copy();
  const before = S.readState(file);
  const entry = before.nodes.find((n) => n.labels.includes('GraphChange'));
  const tag = before.nodes.find((n) => n.labels.includes('NostrEventTag') && typeof n.props.tapestryKey === 'string');
  assert(entry && tag, 'the seed holds a change entry and a tag with a tapestryKey');
  const requests = [
    get('graph', { scope: 'graph', rules: [RULE], limit: 200 }),
    get('graph-all', { scope: 'graph', limit: 200 }),
    get('r-unknown-rule', { scope: 'graph', rules: ['no-such-rule'] }),
    get('r-not-checkable', { scope: 'graph', rules: ['element-fits-schema'] }),
    get('r-nobody', { scope: NOBODY }),
    get('r-entry', { scope: entry.props.tapestryKey }),
    get('r-tag', { scope: tag.props.tapestryKey }),
    get('r-no-scope', {}),
    get('visitor', { scope: 'graph', rules: [RULE] }, 'visitor'),
    get('stranger', { scope: 'graph', rules: [RULE] }, 'stranger'),
    get('admin', { scope: 'graph', rules: [RULE], limit: 200 }, 'admin'),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' },
  ];
  const r = P.runOn(file, requests, [{ id: 'cli', argv: ['rules', 'check', '--scope', 'graph', '--rules', RULE, '--limit', '200'] }]);
  const after = S.readState(file);
  main = { ctx, file, r, before, after, entry, tag };
  return main;
}

test('CK5 [AC5, Decision 5; story 88, AC4]: rules: the one rule when left out; unknown-rule and not-checkable, naming the rule, the rule the check runs and rules check-brain', async () => {
  const { r } = await mainRun();
  // Story graph-operations-first-slice #47 (ADR 0047 Decision 5): left out, rules are every rule with a scan that the
  // check runs. Stories #101 and #106 (ADR 0101 Decision 13, ADR 0106 Decision 2) retire the others: one is left.
  const all = ok(r, 'graph-all');
  assert(show(all.rules) === show([RULE]), `left out, rules are the one rule the check runs; got ${show(all.rules)}`);
  assert(show(all.violations) === show(ok(r, 'graph').violations) && all.judged === ok(r, 'graph').judged, 'left out, the check answers what naming the rule answers');
  const u = refused(r, 'r-unknown-rule', 400, 'unknown-rule');
  assert(/no-such-rule/.test(u.error) && u.error.includes(RULE), `unknown-rule names the rule asked for and the rules there are; got ${show(u.error)}`);
  const n = refused(r, 'r-not-checkable', 409, 'not-checkable');
  assert(/element-fits-schema/.test(n.error) && n.error.includes(`Today a check runs ${RULE};`) && /rules check-brain/.test(n.error), `not-checkable names the rule, the rule the check runs and rules check-brain (story 88, AC4); got ${show(n.error)}`);
  assert(!n.error.includes('set-has-a-parent') && !n.error.includes('property-has-one-parent'), `the rule it names as run is the one: not a retired one; got ${show(n.error)}`);
  assert(!/\bA\d+\.\d+/.test(n.error), `not-checkable names no board id (story 88, AC4); got ${show(n.error)}`);
});

test('CK6 [AC5, Decision 4]: unknown-node for a scope naming no node, a change entry or a tag; missing-input for no scope', async () => {
  const { r } = await mainRun();
  for (const id of ['r-nobody', 'r-entry', 'r-tag']) {
    const b = refused(r, id, 404, 'unknown-node');
    assert(/scope/.test(b.error) || b.input === 'scope', `${id}'s refusal names the scope; got ${show(b)}`);
  }
  refused(r, 'r-no-scope', 400, 'missing-input');
});

test('CK8 [AC2]: a check changes nothing and records nothing', async () => {
  const { r, before, after } = await mainRun();
  ok(r, 'graph');
  assert(P.same(P.graphOf(before), P.graphOf(after)), 'the graph after the checks is the graph before them');
  assert(after.nodes.filter((n) => n.labels.includes('GraphChange')).length === before.nodes.filter((n) => n.labels.includes('GraphChange')).length, 'no change entry was recorded');
});

test('CK9 [AC8]: callers: 401 signed out, 403 neither owner nor admin; the admin\'s check answers as the owner\'s', async () => {
  const { r } = await mainRun();
  needDecl(r.req('visitor'));
  assert(r.req('visitor').status === 401 && r.req('stranger').status === 403, `401 and 403; got ${r.req('visitor').status} ${r.req('stranger').status}`);
  assert(show(ok(r, 'admin')) === show(ok(r, 'graph')), "the admin's check answers what the owner's does");
});

test('CK10 [AC8]: listed as a read for the owner and admins, with its inputs and refusals, and its /docs entry', async () => {
  const { r } = await mainRun();
  const e = ((ok(r, 'list') || {}).operations || []).find((o) => o.group === 'rules' && o.name === 'check');
  assert(e, `rules check is listed; problems: ${show((r.req('list').body.data || {}).problems)}`);
  assert(e.kind === 'read' && e.access === 'owner-and-admins', `a read for the owner and admins; got ${show({ kind: e.kind, access: e.access })}`);
  const ins = e.inputs || {};
  assert(show(Object.keys(ins).sort()) === show(['cursor', 'limit', 'rules', 'scope']) && ins.scope.required === true, `inputs scope (required), rules, limit and cursor; got ${show(ins)}`);
  const codes = (e.refusals || []).map((x) => x.code);
  for (const code of ['unknown-node', 'unknown-rule', 'not-checkable', 'invalid-cursor', 'missing-input', 'sign-in-required', 'not-allowed']) assert(codes.includes(code), `its refusals include ${code}; got ${show(codes)}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify(p ? Object.keys(p) : null));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('rules-check-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && show(JSON.parse(line)) === show(['get']), `/docs has GET ${ROUTE}; got ${line} ${(child.stderr || '').slice(-300)}`);
});

test('CK11 [AC8]: tapestry rules check --scope graph answers as the route does, with no sign-in', async () => {
  const { r } = await mainRun();
  const c = r.cmd('cli');
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/rules/check.js does not exist yet (ADR 0045 Decision 5): the command exited ${c.code}`);
  assert(c.code === 0, `the command exits 0; got ${c.code} ${String(c.stdout).slice(0, 300)} ${String(c.stderr).slice(0, 300)}`);
  const body = JSON.parse(c.stdout);
  assert(show(body.data) === show(ok(r, 'graph')), `the command answers what the route does; got ${show(body.data).slice(0, 400)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
