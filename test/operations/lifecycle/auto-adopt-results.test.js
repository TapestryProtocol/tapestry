'use strict';
/**
 * lifecycle auto-adopt-results — its own suite, run by test/operations.test.js (ADR graph-operations-foundation/0001
 * Decision 12).
 *   Story: engineering-team/stories/dlist-watchlist/5-adopt-automatically-when-an-item-arrives.md (AC4: the owner sees
 *          what it did; AC5: who may read it; AC6: written down)
 *   ADR:   engineering-team/decisions/dlist-watchlist/0005-auto-adopt-program-calls-graph-adopt.md (Decisions 2, 8, 9
 *          and 10; Amendment 1 (Test Design) A1.5 and A1.6)
 *
 * Intentionally failing until src/operations/catalog/lifecycle/auto-adopt-results.js lands (red phase).
 *
 * The fixtures are the three files as the ADR describes them, written into AUTO_ADOPT_STATE_DIR inside each instance:
 * switch.json (Decision 2's canonical form), results.json ({ version, items, problems, dropped }, Decision 8) and
 * status.json (Decision 9). Stack-free: every service endpoint is dead, so an answer at all shows the read touches
 * neither Neo4j nor a relay.
 *
 *   AR1  the declaration: a lifecycle read for the owner and admins; limit 1–200 (default 50), cursor, outcome
 *        (adopted, skipped or failed); invalid-cursor
 *   AR2  on a new instance: off, every 60 minutes, not running, nothing done, no problem
 *   AR3  with the trigger on and running: whether it is on, the last arrival, the last sweep, the next sweep, and
 *        each item newest first with its outcome, reason, detail and via (AC4 first and second bullets)
 *   AR4  a repeated skip is one line, with when it was last tried and how often (AC4 third bullet)
 *   AR5  a problem that stops it shows with its words, and the problems the record kept (AC4 fourth bullet)
 *   AR6  on, but not seen for more than 90 s: running false, problem not-running, saying how to look
 *   AR7  off: nextSweepDueAt null, and no not-running
 *   AR8  an unreadable switch.json reads as off, with problem switch-unreadable
 *   AR9  limit and cursor page through the items; a cursor this read didn't give is refused invalid-cursor
 *   AR10 outcome narrows the items to one outcome
 *   AR11 limit outside 1–200 is refused invalid-input
 *   AR12 who may read: a visitor 401, a stranger 403, an admin; the shell with no sign-in
 *   AR13 its description says what it shows, and that the trigger uses the owner's Watchlist and rank through graph
 *        adopt (AC6)
 *
 * Review round 1 (ADR Amendment 2; review engineering-team/reviews/dlist-watchlist/5-…md § Findings):
 *   AR14 [A2.6, N4: story Deviation 3] a switch.json whose first line holds "on":true but whose sweepMinutes is 0
 *        reads as off, with problem switch-unreadable (pins behaviour that already holds)
 */

const fs = require('fs');
const path = require('path');
const F = require('../../helpers/lifecycleFakes');

const { suite, assert, show, OWNER } = F;
const S = suite('lifecycle auto-adopt-results');
const test = S.test;
const ROUTE = '/api/tapestry/lifecycle/auto-adopt-results';
const DECL = path.join(F.ROOT, 'src/operations/catalog/lifecycle/auto-adopt-results.js');
const NEED = [[DECL, 'ADR dlist-watchlist/0005 Decision 10']];
const SEC = 1000;
const MIN = 60 * SEC;
const AVI = 'a7'.repeat(32);
const VIN = 'f2'.repeat(32);
const HEADER = `39998:${VIN}:rabbit-breed`;
const ANSWER_KEYS = ['on', 'sweepMinutes', 'onSince', 'changedAt', 'by', 'running', 'startedAt', 'seenAt', 'watching', 'lastArrivalAt', 'lastSweep', 'nextSweepDueAt', 'queued', 'dropped', 'problem', 'problems', 'items', 'cursor'];
const SET_UP_WORDS = "graph adopt can't run on this instance yet: the Watchlist for DLists concept (39998:<TA>:watchlist-for-dlists) isn't in the graph";

const get = (id, caller, query = '') => ({ id, method: 'GET', url: `${ROUTE}${query}`, caller });
const stateDir = (inst) => path.join(inst.dir, 'auto-adopt');
const ENV = (inst) => ({ AUTO_ADOPT_STATE_DIR: stateDir(inst) });
const iso = (ms) => new Date(ms).toISOString();
const addr = (d) => `39999:${AVI}:${d}`;

function write(inst, name, text) {
  fs.mkdirSync(stateDir(inst), { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(stateDir(inst), name), text, { mode: 0o600 });
}
const switchText = (on, { sweepMinutes = 60, onSince = '2026-12-09T09:00:00.000Z' } = {}) =>
  JSON.stringify({ version: 1, on, sweepMinutes, onSince: on ? onSince : null, changedAt: '2026-12-09T09:00:00.000Z', by: { role: 'owner', pubkey: OWNER } });

/** A record line as Decision 8 describes it. */
function line(item, o) {
  const adopted = o.outcome === 'adopted';
  return {
    item, author: AVI, via: o.via, list: o.via === 'sweep' ? HEADER : null, outcome: o.outcome, reason: o.reason || null,
    detail: o.detail || null, path: adopted ? 'own-element' : null, element: adopted ? `el-${item.slice(-6)}` : null,
    externalSource: adopted ? `xs-${item.slice(-6)}` : null, change: adopted ? `chg-${item.slice(-6)}` : null,
    rank: o.rank === undefined ? (adopted ? 7 : null) : o.rank, firstAt: iso(o.firstAt), lastTriedAt: iso(o.lastTriedAt || o.firstAt), tries: o.tries || 1,
  };
}
/** Five lines, newest first by firstAt then by item: a, then b and c (one firstAt), then d, then e. */
function fixture(now) {
  const items = [
    line(addr('a-lionhead'), { outcome: 'adopted', via: 'arrival', firstAt: now - 60 * MIN }),
    line(addr('b-satin'), { outcome: 'skipped', via: 'sweep', reason: 'rank-too-low', detail: 'rank-too-low: 2 is below the cutoff, 5', rank: 2, firstAt: now - 120 * MIN, lastTriedAt: now - 10 * MIN, tries: 3 }),
    line(addr('c-rex'), { outcome: 'adopted', via: 'sweep', firstAt: now - 120 * MIN }),
    line(addr('d-scroll'), { outcome: 'failed', via: 'sweep', reason: 'no-schema', detail: 'no-schema: the concept has no schema', firstAt: now - 180 * MIN }),
    line(addr('e-vinney'), { outcome: 'skipped', via: 'arrival', reason: 'no-rank', detail: 'no-assertion: the provider has no assertion for this author', firstAt: now - 240 * MIN }),
  ];
  return { version: 1, items, problems: [{ code: 'crowded', words: 'second 1700000000 was crowded', firstAt: iso(now - 120 * MIN), lastAt: iso(now - 60 * MIN), tries: 2 }], dropped: 0 };
}
function statusOf(now, o = {}) {
  const started = now - 2 * 3600 * SEC;
  return {
    version: 1, startedAt: iso(started), seenAt: iso(o.seenAt === undefined ? now - 10 * SEC : o.seenAt), connected: true, watching: [HEADER],
    lastArrivalAt: iso(now - 60 * MIN),
    lastSweep: { startedAt: iso(now - 10 * MIN), finishedAt: iso(now - 10 * MIN + 4 * SEC), covered: true, counts: { adopted: 0, skipped: 1, failed: 0 }, headers: [HEADER] },
    sweepRunning: false, nextSweepDueAt: iso(now + 50 * MIN), queued: 0, dropped: 0, problem: o.problem === undefined ? null : o.problem,
  };
}
const NOW = () => Date.now();

function running() {
  return S.setup('running', {
    mustExist: NEED, env: ENV,
    before: (inst) => {
      const now = NOW();
      write(inst, 'switch.json', switchText(true));
      write(inst, 'results.json', JSON.stringify(fixture(now)));
      write(inst, 'status.json', JSON.stringify(statusOf(now)));
      return { now };
    },
    scenario: () => ({
      requests: [
        get('all', 'owner'), get('page1', 'owner', '?limit=2'), get('skipped', 'admin', '?outcome=skipped'),
        get('bad-cursor', 'owner', '?cursor=bm90LWEtY3Vyc29y'), get('limit0', 'owner', '?limit=0'), get('limit201', 'owner', '?limit=201'),
        get('visitor', 'visitor'), get('stranger', 'stranger'), get('admin', 'admin'),
      ],
      cli: [{ id: 'cli', argv: ['lifecycle', 'auto-adopt-results', '--limit', '1'] }],
    }),
  });
}

test('AR1 [Decision 10]: the declaration is a lifecycle read for the owner and admins: limit 1–200 (default 50), cursor, outcome (adopted, skipped or failed); invalid-cursor is among its refusals', () => {
  for (const [abs, why] of NEED) if (!fs.existsSync(abs)) throw new Error(`${path.relative(F.ROOT, abs)} does not exist yet (${why})`);
  const { loadOperations } = require(path.join(F.ROOT, 'src/operations/index.js'));
  const op = loadOperations().operations.find((o) => o.group === 'lifecycle' && o.name === 'auto-adopt-results');
  assert(op, 'lifecycle auto-adopt-results is among the loaded operations');
  assert(op.kind === 'read' && op.method === 'GET' && op.access === 'owner-and-admins' && op.route === ROUTE, `a GET read for the owner and admins at ${ROUTE}; got ${show({ kind: op.kind, method: op.method, access: op.access, route: op.route })}`);
  const { limit, cursor, outcome } = op.inputs;
  assert(limit && limit.schema.type === 'integer' && limit.schema.minimum === 1 && limit.schema.maximum === 200 && limit.schema.default === 50, `limit: 1–200, default 50; got ${show(limit)}`);
  assert(cursor && cursor.schema.type === 'string', `cursor: a string; got ${show(cursor)}`);
  assert(outcome && show([...(outcome.schema.enum || [])].sort()) === show(['adopted', 'failed', 'skipped']), `outcome: adopted, skipped or failed; got ${show(outcome)}`);
  assert(op.refusals.some((r) => r.code === 'invalid-cursor' && r.status === 400), `invalid-cursor (400) is among its refusals; got ${show(op.refusals.map((r) => r.code))}`);
  const props = (op.result.schema && op.result.schema.properties) || {};
  const missing = ANSWER_KEYS.filter((k) => !props[k]);
  assert(missing.length === 0, `the result declares every field Decision 10 lists; missing ${show(missing)}`);
});

test('AR2 [AC5 "on a new instance it starts off", Decision 2]: with no files at all — off, every 60 minutes, not running, no sweep due, no items, no problem', async () => {
  const { run } = await S.setup('new', { mustExist: NEED, env: ENV, scenario: () => ({ requests: [get('new', 'owner')] }) });
  const d = S.okData(run, 'new');
  for (const k of ANSWER_KEYS) assert(Object.prototype.hasOwnProperty.call(d, k), `the answer has ${k}; got ${show(Object.keys(d))}`);
  assert(d.on === false && d.sweepMinutes === 60 && d.onSince === null && d.running === false && d.nextSweepDueAt === null && d.lastSweep === null && d.lastArrivalAt === null,
    `off, 60, never on, not running, nothing due; got ${show(d)}`);
  assert(Array.isArray(d.items) && d.items.length === 0 && d.cursor === null && d.problem === null && Array.isArray(d.problems) && d.problems.length === 0, `no items, no problem; got ${show(d)}`);
});

test('AR3 [AC4 first and second bullets]: on and running — the switch, the last arrival, the last sweep and the next, and each item newest first with its outcome, reason, detail and via', async () => {
  const { run } = await running();
  const d = S.okData(run, 'all');
  assert(d.on === true && d.sweepMinutes === 60 && d.onSince === '2026-12-09T09:00:00.000Z' && d.by && d.by.role === 'owner' && d.running === true,
    `on, every 60 minutes, since when, by whom, running; got ${show({ on: d.on, sweepMinutes: d.sweepMinutes, onSince: d.onSince, by: d.by, running: d.running })}`);
  assert(d.lastArrivalAt && d.lastSweep && d.lastSweep.startedAt && d.lastSweep.finishedAt && d.lastSweep.covered === true && d.nextSweepDueAt,
    `when it last acted on an arrival, the last sweep (started, finished) and the next; got ${show({ lastArrivalAt: d.lastArrivalAt, lastSweep: d.lastSweep, nextSweepDueAt: d.nextSweepDueAt })}`);
  assert(show(d.watching) === show([HEADER]), `what it watches; got ${show(d.watching)}`);
  const order = (d.items || []).map((x) => x.item);
  const want = ['a-lionhead', 'b-satin', 'c-rex', 'd-scroll', 'e-vinney'].map(addr);
  assert(show(order) === show(want), `newest first by firstAt, then by item; want ${show(want)}, got ${show(order)}`);
  const by = Object.fromEntries(d.items.map((x) => [x.item, x]));
  const a = by[addr('a-lionhead')];
  assert(a.outcome === 'adopted' && a.via === 'arrival' && a.list === null && a.path === 'own-element' && a.change === 'chg-onhead' && a.element === 'el-onhead', `an adoption on arrival, with its element and change entry; got ${show(a)}`);
  const dd = by[addr('d-scroll')];
  assert(dd.outcome === 'failed' && dd.reason === 'no-schema' && /no-schema/.test(dd.detail) && dd.via === 'sweep' && dd.list === HEADER, `a failure by a sweep, with its reason and detail; got ${show(dd)}`);
  assert(d.cursor === null, `all five fit in the default page: cursor null; got ${show(d.cursor)}`);
});

test('AR4 [AC4 third bullet]: a repeated skip is one line, with the time it was last tried and how many tries', async () => {
  const { run, extra } = await running();
  const d = S.okData(run, 'all');
  const b = (d.items || []).filter((x) => x.item === addr('b-satin'));
  assert(b.length === 1 && b[0].tries === 3 && b[0].lastTriedAt === iso(extra.now - 10 * MIN) && b[0].firstAt === iso(extra.now - 120 * MIN) && b[0].reason === 'rank-too-low',
    `one line, tried 3 times, last 10 minutes ago, first 2 hours ago; got ${show(b)}`);
});

test('AR5 [AC4 fourth bullet, Decision 9]: a problem that stops the trigger shows with its words, beside the problems the record kept', async () => {
  const { run } = await S.setup('problem', {
    mustExist: NEED, env: ENV,
    before: (inst) => {
      const now = NOW();
      write(inst, 'switch.json', switchText(true));
      write(inst, 'results.json', JSON.stringify({ ...fixture(now), problems: [{ code: 'not-set-up', words: SET_UP_WORDS, firstAt: iso(now - 60 * MIN), lastAt: iso(now - MIN), tries: 2 }] }));
      write(inst, 'status.json', JSON.stringify(statusOf(now, { problem: { code: 'not-set-up', words: SET_UP_WORDS } })));
    },
    scenario: () => ({ requests: [get('p', 'owner')] }),
  });
  const d = S.okData(run, 'p');
  assert(d.problem && d.problem.code === 'not-set-up' && d.problem.words === SET_UP_WORDS, `problem { code, words } as status.json holds it; got ${show(d.problem)}`);
  assert(Array.isArray(d.problems) && d.problems.some((p) => p.code === 'not-set-up' && p.tries === 2 && p.lastAt), `and the record's problems, each with its tries and last time; got ${show(d.problems)}`);
});

test('AR6 [Decision 10 "on, but not running"]: on, but status.json not refreshed for more than 90 s — running false, and problem not-running saying the program isn\'t running, the image may be older, and supervisorctl status auto-adopt shows why', async () => {
  const { run } = await S.setup('stale', {
    mustExist: NEED, env: ENV,
    before: (inst) => {
      const now = NOW();
      write(inst, 'switch.json', switchText(true));
      write(inst, 'status.json', JSON.stringify(statusOf(now, { seenAt: now - 5 * MIN })));
    },
    scenario: () => ({ requests: [get('stale', 'owner')] }),
  });
  const d = S.okData(run, 'stale');
  assert(d.on === true && d.running === false, `on, not running; got ${show({ on: d.on, running: d.running })}`);
  assert(d.problem && d.problem.code === 'not-running', `problem not-running; got ${show(d.problem)}`);
  const w = String(d.problem.words || '');
  assert(/supervisorctl status auto-adopt/.test(w) && /image/i.test(w) && /isn't running|is not running|not running/i.test(w), `its words say it isn't running, the image may be older, and supervisorctl status auto-adopt shows why; got ${show(w)}`);
});

test('AR7 [Decision 10]: off — nextSweepDueAt is null, and not seeing the program is no problem', async () => {
  const { run } = await S.setup('off', {
    mustExist: NEED, env: ENV,
    before: (inst) => {
      const now = NOW();
      write(inst, 'switch.json', switchText(false));
      write(inst, 'status.json', JSON.stringify(statusOf(now, { seenAt: now - 3 * 3600 * SEC })));
      write(inst, 'results.json', JSON.stringify(fixture(now)));
    },
    scenario: () => ({ requests: [get('off', 'owner')] }),
  });
  const d = S.okData(run, 'off');
  assert(d.on === false && d.onSince === null && d.nextSweepDueAt === null, `off: nextSweepDueAt null; got ${show({ on: d.on, nextSweepDueAt: d.nextSweepDueAt })}`);
  assert(d.problem === null, `no not-running while off; got ${show(d.problem)}`);
  assert((d.items || []).length === 5, 'what it did while on is still there to read');
});

test('AR8 [Decision 2 "unreadable means off, and the results read reports switch-unreadable"]: an unreadable switch.json reads as off, with problem switch-unreadable', async () => {
  const { run } = await S.setup('unreadable', {
    mustExist: NEED, env: ENV,
    before: (inst) => { write(inst, 'switch.json', '{"version":1,"on":tru'); },
    scenario: () => ({ requests: [get('u', 'owner')] }),
  });
  const d = S.okData(run, 'u');
  assert(d.on === false && d.sweepMinutes === 60, `off, 60; got ${show({ on: d.on, sweepMinutes: d.sweepMinutes })}`);
  assert(d.problem && d.problem.code === 'switch-unreadable' && typeof d.problem.words === 'string' && d.problem.words.length > 0, `problem switch-unreadable, in words; got ${show(d.problem)}`);
});

test('AR14 [Amendment 2.6, review N4: story Deviation 3]: a switch.json whose first line holds "on":true but whose sweepMinutes is outside 5–1440 (0) reads as off, with problem switch-unreadable', async () => {
  const text = switchText(true, { sweepMinutes: 0 });
  assert(text.includes('"on":true'), 'the fixture holds "on":true, as the wrapper reads it');
  const { run } = await S.setup('out-of-range', {
    mustExist: NEED, env: ENV,
    before: (inst) => { write(inst, 'switch.json', text); },
    scenario: () => ({ requests: [get('o', 'owner')] }),
  });
  const d = S.okData(run, 'o');
  assert(d.on === false && d.sweepMinutes === 60, `off, 60; got ${show({ on: d.on, sweepMinutes: d.sweepMinutes })}`);
  assert(d.problem && d.problem.code === 'switch-unreadable', `problem switch-unreadable; got ${show(d.problem)}`);
});

test('AR9 [Decision 10 "its cursor"]: limit and cursor page through the items, newest first, and the last page\'s cursor is null; a cursor this read didn\'t give is refused invalid-cursor', async () => {
  const { inst, run } = await running();
  const p1 = S.okData(run, 'page1');
  assert(show(p1.items.map((x) => x.item)) === show(['a-lionhead', 'b-satin'].map(addr)) && typeof p1.cursor === 'string' && p1.cursor.length > 0, `limit=2: the two newest, and a cursor; got ${show({ items: p1.items.map((x) => x.item), cursor: p1.cursor })}`);
  const r2 = F.runHarness({ scenarios: [{ lifecycleFake: { stateFile: inst.state }, requests: [get('page2', 'owner', `?limit=2&cursor=${encodeURIComponent(p1.cursor)}`)] }] }, { ...inst.env, ...ENV(inst) }, S.base());
  const p2 = S.okData(r2, 'page2');
  assert(show(p2.items.map((x) => x.item)) === show(['c-rex', 'd-scroll'].map(addr)) && typeof p2.cursor === 'string', `the next two; got ${show({ items: p2.items.map((x) => x.item), cursor: p2.cursor })}`);
  const r3 = F.runHarness({ scenarios: [{ lifecycleFake: { stateFile: inst.state }, requests: [get('page3', 'owner', `?limit=2&cursor=${encodeURIComponent(p2.cursor)}`)] }] }, { ...inst.env, ...ENV(inst) }, S.base());
  const p3 = S.okData(r3, 'page3');
  assert(show(p3.items.map((x) => x.item)) === show([addr('e-vinney')]) && p3.cursor === null, `the last one, cursor null; got ${show({ items: p3.items.map((x) => x.item), cursor: p3.cursor })}`);
  const bad = F.pick(run, 'bad-cursor');
  assert(bad.status === 400 && bad.body.code === 'invalid-cursor', `a cursor it didn't give: 400 invalid-cursor; got ${bad.status} ${show(bad.body)}`);
});

test('AR10 [Decision 10]: outcome=skipped answers only the skipped items, newest first', async () => {
  const { run } = await running();
  const d = S.okData(run, 'skipped');
  assert(show((d.items || []).map((x) => x.item)) === show(['b-satin', 'e-vinney'].map(addr)), `the two skipped; got ${show((d.items || []).map((x) => [x.item, x.outcome]))}`);
});

test('AR11 [Decision 10]: limit 0 or 201 is refused invalid-input', async () => {
  const { run } = await running();
  for (const id of ['limit0', 'limit201']) {
    const r = F.pick(run, id);
    assert(r.status === 400 && r.body.code === 'invalid-input' && r.body.input === 'limit', `${id}: 400 invalid-input on limit; got ${r.status} ${show(r.body)}`);
  }
});

test('AR12 [AC4 "the owner or an admin, through the CLI, /docs or an agent", AC5]: a visitor is refused 401 and a stranger 403; an admin reads it; the command reads it with no sign-in', async () => {
  const { run } = await running();
  assert(F.pick(run, 'visitor').status === 401 && F.pick(run, 'stranger').status === 403, `visitor 401, stranger 403; got ${F.pick(run, 'visitor').status}, ${F.pick(run, 'stranger').status}`);
  assert((S.okData(run, 'admin').items || []).length === 5, 'an admin reads the five');
  const c = F.pick(run, 'cli');
  let j = null;
  try { j = JSON.parse(c.stdout); } catch { /* reported below */ }
  assert(c.code === 0 && j && j.success && j.data.items.length === 1 && j.data.items[0].item === addr('a-lionhead') && typeof j.data.cursor === 'string',
    `\`tapestry lifecycle auto-adopt-results --limit 1\` reads the newest; got ${show(c.code)} ${show(String(c.stdout).slice(0, 300))}`);
});

test('AR13 [AC6 "their words say what the trigger does, when it acts and that it uses the owner\'s Watchlist and rank"]: the description', () => {
  for (const [abs, why] of NEED) if (!fs.existsSync(abs)) throw new Error(`${path.relative(F.ROOT, abs)} does not exist yet (${why})`);
  const { loadOperations } = require(path.join(F.ROOT, 'src/operations/index.js'));
  const op = loadOperations().operations.find((o) => o.group === 'lifecycle' && o.name === 'auto-adopt-results');
  assert(op, 'lifecycle auto-adopt-results is loaded');
  const words = `${op.summary}\n${op.description}`;
  const want = [
    [/graph adopt/, 'that the trigger runs graph adopt'],
    [/Watchlist/, "the owner's Watchlist"],
    [/\brank\b/, "the owner's rank"],
    [/arriv/i, 'arrivals'],
    [/sweep/i, 'sweeps'],
    [/30 days/, 'that at least 30 days are kept'],
    [/newest first/i, 'newest first'],
    [/once|one line/i, 'that a repeated skip shows once'],
    [/lifecycle auto-adopt\b|`auto-adopt`|auto-adopt to turn|turn it on/i, 'how to turn it on and off'],
  ];
  const missing = want.filter(([re]) => !re.test(words)).map(([, why]) => why);
  assert(missing.length === 0, `its words must say: ${missing.join('; ')}\n        got: ${show(words).slice(0, 600)}`);
});

module.exports = { run: () => S.run() };
if (require.main === module) S.run().then(({ fail }) => process.exit(fail ? 1 : 0));
