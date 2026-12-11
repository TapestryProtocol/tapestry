'use strict';
/**
 * rules repair — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/45-property-has-one-parent.md (AC5's repair refusals,
 *          AC8's listing, /docs, callers and command)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0045-property-has-one-parent.md (Decisions 4 and 6
 *          to 10; Amendment 1)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/45-property-has-one-parent.test-plan.md
 *
 * Story graph-operations-first-slice #106 (ADR graph-operations-first-slice/0106 Decision 7) takes rule 11's fix out of
 * rules repair, with firmwareOverride and firmware-concept, so the tests of that fix went (RP1 to RP12) and the rest
 * run on test/helpers/wordTypesGraph.js's seed, over word-types-hold-concept-keys, the one rule the repair runs.
 * retired-rules.test.js RF7 holds the refusal of rule 11, and RF15 that its property writes still refuse a tangled
 * tree; word-types-check-and-repair.test.js WC7 and WC8 and word-types-repair.test.js hold what the repair does.
 *
 * Stack-free: the real catalog, with the spy on everything that signs or reads a key. Each run starts from its own copy
 * of the seed. A violation's id comes from rules check, run first on the same copy, as an agent gets one.
 *
 *   RP13 the refusals: bad-target, unknown-violation, unknown-rule, not-checkable, unknown-node; each changes nothing
 *   RP14 callers: 401, 403, 415; an admin's repair is the admin's; nothing is signed
 *   RP15 tapestry rules repair --violation repairs with no sign-in, recorded as the command's
 *   RP16 listed as a write with no guards, its repeatKey, inputs and refusals, and its /docs entry
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const W = require('../../helpers/wordTypesGraph');
const G = require('../../helpers/graphFake');
const PC = require('../../helpers/protectedGraph');

const { ROOT, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: rules repair');

const DECL = path.join(ROOT, 'src/operations/catalog/rules/repair.js');
const ROUTE = '/api/tapestry/rules/repair';
const CHECK = '/api/tapestry/rules/check';
const RULE = W.RULE;
const NOBODY = '00000000-0000-4000-8000-0000000000cb';

let seeded = null;
async function seed() {
  if (!seeded) seeded = await W.seedWordTypes('rules-repair');
  return seeded;
}
async function copy() {
  const ctx = await seed();
  const file = path.join(tmp('rules-repair-'), 'graph.json');
  G.writeState(file, S.readState(ctx.file));
  return { ctx, file };
}
const post = (id, body, caller = 'owner', extra = {}) => ({ id, method: 'POST', url: ROUTE, caller, body, ...extra });
const runOn = (file, requests, { cli = [], spy = true } = {}) => S.answered(S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: path.dirname(file) }));

/** The violations rules check gives on `file` → `<node's name>:<key>` → its id. */
function idsOn(ctx, file, scope = 'graph') {
  const r = runOn(file, [{ id: 'check', method: 'GET', url: `${CHECK}?scope=${encodeURIComponent(scope)}&rules=${RULE}&limit=200`, caller: 'owner' }], { spy: false });
  const x = r.req('check');
  assert(x.status === 200 && x.body.success, `rules check must answer; got ${x.status} ${show(x.body).slice(0, 400)}`);
  return Object.fromEntries(x.body.data.violations.map((v) => [`${W.nameIn(ctx.k, v.node.tapestryKey)}:${v.key}`, v.id]));
}
function needDecl(x) {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/rules/repair.js does not exist yet (ADR graph-operations-first-slice/0045 Decision 6): POST ${ROUTE} answered ${x.status}`);
}
function ok(r, id) {
  const x = r.req(id);
  needDecl(x);
  assert(x.status === 200 && x.body && x.body.success && x.body.data, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body.data;
}
function refused(r, id, status, code) {
  const x = r.req(id);
  needDecl(x);
  assert(x.status === status && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body;
}
const entries = (s) => s.nodes.filter((n) => n.labels.includes('GraphChange'));

// ── the main run, over one copy, in order ──
let aRun = null;
async function mainRun() {
  if (aRun) return aRun;
  const { ctx, file } = await copy();
  const ids = idsOn(ctx, file);
  const before = S.readState(file);
  const requests = [
    post('r-neither', {}),
    post('r-both', { violation: ids['walker:hound'], rule: RULE, scope: 'graph' }),
    post('r-rule-only', { rule: RULE }),
    post('r-garbage', { violation: 'nonsense' }),
    post('r-bad-digest', { violation: `${RULE}:${ctx.k.rex}:zz` }),
    post('r-violation-rule', { violation: `no-such-rule:${ctx.k.rex}:0123456789ab` }),
    post('r-unknown-rule', { rule: 'no-such-rule', scope: 'graph' }),
    post('r-not-checkable', { rule: 'element-fits-schema', scope: 'graph' }),
    post('r-nobody', { rule: RULE, scope: NOBODY }),
    post('visitor', { violation: ids['walker:hound'] }, 'visitor'),
    post('stranger', { violation: ids['walker:hound'] }, 'stranger'),
    post('wrong-type', null, 'owner', { contentType: 'text/plain', rawBase64: Buffer.from('violation').toString('base64') }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' },
  ];
  const r = runOn(file, requests, { cli: [{ id: 'cli', argv: ['rules', 'repair', '--violation', ids['halfChamp:hound']] }] });
  const after = S.readState(file);
  aRun = { ctx, file, ids, before, after, r };
  return aRun;
}

test('RP13 [AC5, Decisions 4 and 6, step 1]: the refusals, each changing nothing', async () => {
  const { r, before, after } = await mainRun();
  // Their words say a violation's id, as the input violation and rules check's violations do (story
  // graph-operations-first-slice #67, AC1).
  for (const [id, code] of [['r-neither', 'bad-target'], ['r-both', 'bad-target'], ['r-rule-only', 'bad-target'], ['r-garbage', 'unknown-violation'], ['r-bad-digest', 'unknown-violation']]) {
    const body = refused(r, id, 400, code);
    assert(/a violation's id/.test(body.error) && !/\bfindings?\b/i.test(body.error), `${id}: ${code}'s words say a violation's id, never finding; got ${show(body.error)}`);
  }
  refused(r, 'r-violation-rule', 400, 'unknown-rule');
  refused(r, 'r-unknown-rule', 400, 'unknown-rule');
  const n = refused(r, 'r-not-checkable', 409, 'not-checkable');
  // Story 88, AC4: it names the rule, the rules a check runs and rules check-brain, and no board id. Stories
  // graph-operations-first-slice #101 and #106: the rule a check runs is one, the five dropped rules being retired.
  assert(/rules check-brain/.test(n.error) && n.error.includes(`Today a check runs ${RULE};`) && !n.error.includes('set-has-a-parent') && !n.error.includes('property-has-one-parent') && !/\bA\d+\.\d+/.test(n.error),
    `not-checkable names the one rule a check runs and rules check-brain, and no board id; got ${show(n.error)}`);
  refused(r, 'r-nobody', 404, 'unknown-node');
  const repairs = (s) => entries(s).filter((e) => e.props.operation === 'rules repair').length;
  // The main run's one write is the command's (RP15); the refusals add none.
  assert(repairs(after) - repairs(before) === 1, `only the repair that changed something is recorded; got ${repairs(after) - repairs(before)}`);
});

test('RP14 [AC8]: callers: 401, 403, 415; an admin\'s repair is the admin\'s; nothing is signed', async () => {
  const { r } = await mainRun();
  needDecl(r.req('visitor'));
  assert(r.req('visitor').status === 401 && r.req('stranger').status === 403 && r.req('wrong-type').status === 415, `401, 403 and 415; got ${r.req('visitor').status} ${r.req('stranger').status} ${r.req('wrong-type').status}`);
  assert(Array.isArray(r.spy) && r.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(r.spy)}`);
  const { ctx, file } = await copy();
  const ids = idsOn(ctx, file);
  const a = runOn(file, [post('admin', { violation: ids['walker:hound'] }, 'admin')]);
  const d = ok(a, 'admin');
  assert(d.outcome === 'repaired' && d.change.by.role === 'admin' && d.change.by.pubkey === ADMIN, `the admin's repair is recorded as the admin's; got ${show(d.change && d.change.by)}`);
});

test('RP15 [AC8]: tapestry rules repair --violation repairs with no sign-in, recorded as the command\'s', async () => {
  const { ctx, r, file, ids } = await mainRun();
  const c = r.cmd('cli');
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/rules/repair.js does not exist yet (ADR 0045 Decision 6): the command exited ${c.code}`);
  assert(c.code === 0, `the command exits 0; got ${c.code} ${String(c.stdout).slice(0, 300)} ${String(c.stderr).slice(0, 300)}`);
  const body = JSON.parse(c.stdout);
  assert(body.data.outcome === 'repaired' && show(body.data.change.by) === show({ role: 'local', pubkey: null }), `repaired, the entry naming the command; got ${show(body).slice(0, 400)}`);
  assert(show(body.data.fixed.map((x) => [x.id, x.key])) === show([[ids['halfChamp:hound'], 'hound']]), `it gave halfChamp hound's key; got ${show(body.data.fixed)}`);
  assert(!idsOn(ctx, file, ctx.k.halfChamp)['halfChamp:hound'], 'a check of halfChamp afterwards no longer names it for hound');
});

test('RP16 [AC8]: listed as a write with no guards, its repeatKey, inputs and refusals, and its /docs entry', async () => {
  const { r } = await mainRun();
  needDecl(r.req('list'));
  const e = ((r.req('list').body.data || {}).operations || []).find((o) => o.group === 'rules' && o.name === 'repair');
  assert(e, `rules repair is listed; problems: ${show((r.req('list').body.data || {}).problems)}`);
  // Story #106 (ADR 0106 Decision 7): firmwareOverride and firmware-concept went with rule 11's fix.
  assert(e.kind === 'write' && e.access === 'owner-and-admins' && show(e.guards) === show([]) && show(e.repeatKey) === show(['violation', 'rule', 'scope']),
    `a write for the owner and admins, no guards, repeatKey [violation, rule, scope]; got ${show({ kind: e.kind, access: e.access, guards: e.guards, repeatKey: e.repeatKey })}`);
  assert(show(Object.keys(PC.ownInputs(e.inputs)).sort()) === show(['rule', 'scope', 'violation']), `inputs violation, rule and scope; got ${show(Object.keys(e.inputs || {}))}`);
  const codes = (e.refusals || []).map((x) => x.code);
  for (const code of ['bad-target', 'unknown-violation', 'unknown-rule', 'not-checkable', 'unknown-node', 'changed-since-check', 'wrong-content-type', 'sign-in-required', 'not-allowed']) assert(codes.includes(code), `its refusals include ${code}; got ${show(codes)}`);
  assert(!codes.includes('firmware-concept'), `its refusals don't include firmware-concept; got ${show(codes)}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify(p ? Object.keys(p) : null));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('rules-repair-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && show(JSON.parse(line)) === show(['post']), `/docs has POST ${ROUTE}; got ${line} ${(child.stderr || '').slice(-300)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
