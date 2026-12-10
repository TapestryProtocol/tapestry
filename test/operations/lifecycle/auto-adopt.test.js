'use strict';
/**
 * lifecycle auto-adopt — its own suite, run by test/operations.test.js (ADR graph-operations-foundation/0001
 * Decision 12).
 *   Story: engineering-team/stories/dlist-watchlist/5-adopt-automatically-when-an-item-arrives.md (AC5: the switch;
 *          AC6: written down)
 *   ADR:   engineering-team/decisions/dlist-watchlist/0005-auto-adopt-program-calls-graph-adopt.md (Decisions 2, 10
 *          and 11; the Standing rules table; Amendment 1 (Test Design))
 *
 * Intentionally failing until src/operations/catalog/lifecycle/auto-adopt.js lands (red phase): every harness run
 * checks the declaration exists first, so each test fails with "… does not exist yet".
 *
 * Stack-free: each harness run is a child with an instance of its own (test/helpers/lifecycleFakes.js), every service
 * endpoint dead, and AUTO_ADOPT_STATE_DIR set to a folder inside that instance. Nothing reads or writes
 * /var/lib/brainstorm, and nothing opens a relay.
 *
 *   AA1   the declaration: a lifecycle write with run (no apply), for the owner and admins, inputs on (boolean) and
 *         sweepMinutes (integer 5–1440), both optional, and the refusal nothing-asked (400)
 *   AA2   on a new instance, the owner turns it on: the answer, and switch.json in its canonical form, 0600 in 0700 (AC5)
 *   AA3   turning it off: on false, onSince null, and no "on":true anywhere in the file (AC5)
 *   AA4   onSince is kept while it stays on; sweepMinutes changes alone
 *   AA5   a call that changes nothing writes nothing and answers changed: false
 *   AA6   neither input: refused nothing-asked (400), nothing written
 *   AA7   sweepMinutes outside 5–1440, or not an integer, is refused invalid-input; 5 and 1440 are taken
 *   AA8   an unreadable switch.json is overwritten, so turning it off always works
 *   AA9   who may call: a visitor 401, a stranger 403, an admin by pubkey; the shell with no sign-in, as local (AC5)
 *   AA10  the setting survives a restart: a later process reads it (AC5)
 *   AA11  neither operation signs, reads a key, or loads store.js when the catalog loads (L4, Standing rules)
 *   AA12  its description says what the trigger does, when, that it uses the owner's Watchlist and rank, that the
 *         program sees a change within about 2 s and that turning it on starts the first sweep at once (AC6)
 *   AA13  written down: the catalog's § 8 rows, "At a glance (70 operations)", "Lifecycle (8)", the lifecycle group's
 *         line, and OPERATIONS.md's section for the program (AC6, Decision 11)
 */

const fs = require('fs');
const path = require('path');
const F = require('../../helpers/lifecycleFakes');

const { suite, assert, show, OWNER, ADMIN } = F;
const S = suite('lifecycle auto-adopt');
const test = S.test;
const ROUTE = '/api/tapestry/lifecycle/auto-adopt';
const RESULTS = '/api/tapestry/lifecycle/auto-adopt-results';
const DECL = path.join(F.ROOT, 'src/operations/catalog/lifecycle/auto-adopt.js');
const NEED = [[DECL, 'ADR dlist-watchlist/0005 Decision 10']];
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/;
const KEYS = ['version', 'on', 'sweepMinutes', 'onSince', 'changedAt', 'by'];

const post = (id, caller, body) => ({ id, method: 'POST', url: ROUTE, caller, body: body === undefined ? {} : body });
const stateDir = (inst) => path.join(inst.dir, 'auto-adopt');
const switchFile = (inst) => path.join(stateDir(inst), 'switch.json');
const ENV = (inst) => ({ AUTO_ADOPT_STATE_DIR: stateDir(inst) });
const modeOf = (p) => fs.statSync(p).mode & 0o777;
const inoOf = (p) => fs.statSync(p, { bigint: true }).ino;
const switchText = (o) => JSON.stringify({ version: 1, on: o.on, sweepMinutes: o.sweepMinutes || 60, onSince: o.on ? (o.onSince || '2026-12-01T00:00:00.000Z') : null, changedAt: '2026-12-01T00:00:00.000Z', by: { role: 'owner', pubkey: OWNER } });
function writeSwitch(inst, o) {
  fs.mkdirSync(stateDir(inst), { recursive: true, mode: 0o700 });
  fs.writeFileSync(switchFile(inst), typeof o === 'string' ? o : switchText(o), { mode: 0o600 });
}
function needDecl() { for (const [abs, why] of NEED) if (!fs.existsSync(abs)) throw new Error(`${path.relative(F.ROOT, abs)} does not exist yet (${why})`); }
/** The file's text, checked to be one canonical compact switch: Decision 2's keys, in order, and nothing else. */
function canonical(inst) {
  const text = fs.readFileSync(switchFile(inst), 'utf8');
  const body = text.replace(/\n$/, '');
  assert(!body.includes('\n'), `switch.json is one line of compact JSON; got ${show(text)}`);
  const j = JSON.parse(body);
  assert(show(Object.keys(j)) === show(KEYS), `its keys, in order: ${KEYS.join(', ')}; got ${show(Object.keys(j))}`);
  assert(show(Object.keys(j.by)) === show(['role', 'pubkey']), `by is { role, pubkey }; got ${show(j.by)}`);
  assert(JSON.stringify(j) === body, `compact, with no spaces; got ${show(body)}`);
  return { text, j };
}

function onFromNew() {
  return S.setup('on-from-new', {
    mustExist: NEED,
    env: ENV,
    scenario: () => ({
      requests: [post('on', 'owner', { on: true })],
    }),
  });
}

test('AA1 [Decision 10, Standing rules]: the declaration is a lifecycle write with run and no apply, for the owner and admins; on (boolean) and sweepMinutes (integer 5–1440) are optional; nothing-asked is declared 400', () => {
  needDecl();
  const { loadOperations } = require(path.join(F.ROOT, 'src/operations/index.js'));
  const { operations, problems } = loadOperations();
  assert(problems.length === 0, `the catalog loads with no problems (L1); got ${show(problems)}`);
  const op = operations.find((o) => o.group === 'lifecycle' && o.name === 'auto-adopt');
  assert(op, 'lifecycle auto-adopt is among the loaded operations');
  assert(op.kind === 'write' && op.method === 'POST' && op.access === 'owner-and-admins' && op.route === ROUTE && op.command === 'tapestry lifecycle auto-adopt',
    `a POST write for the owner and admins at ${ROUTE}; got ${show({ kind: op.kind, method: op.method, access: op.access, route: op.route, command: op.command })}`);
  assert(typeof op.declaration.run === 'function' && op.declaration.apply === undefined, 'it keeps run and declares no apply: a lifecycle write, not the graph write path (W1)');
  const { on, sweepMinutes } = op.inputs;
  assert(on && on.schema.type === 'boolean' && on.required !== true, `on: an optional boolean; got ${show(on)}`);
  assert(sweepMinutes && sweepMinutes.schema.type === 'integer' && sweepMinutes.schema.minimum === 5 && sweepMinutes.schema.maximum === 1440 && sweepMinutes.required !== true,
    `sweepMinutes: an optional integer, 5 to 1440; got ${show(sweepMinutes)}`);
  assert(show(Object.keys(op.inputs).sort()) === show(['on', 'sweepMinutes']), `no other inputs; got ${show(Object.keys(op.inputs))}`);
  const r = op.declaredRefusals.find((x) => x.code === 'nothing-asked');
  assert(r && r.status === 400, `nothing-asked (400) is declared; got ${show(op.declaredRefusals)}`);
  const props = (op.result.schema && op.result.schema.properties) || {};
  for (const k of ['on', 'sweepMinutes', 'onSince', 'changedAt', 'by', 'changed']) assert(props[k], `the result declares ${k}; got ${show(Object.keys(props))}`);
});

test('AA2 [AC5 "on a new instance it starts off", Decision 2]: on a new instance the owner turns it on; the answer, and switch.json in its canonical form, 0600 in a 0700 folder', async () => {
  const { inst, run } = await onFromNew();
  const d = S.okData(run, 'on');
  assert(d.on === true && d.sweepMinutes === 60 && ISO_RE.test(d.onSince) && ISO_RE.test(d.changedAt) && d.changed === true,
    `{ on: true, sweepMinutes: 60 (the default), onSince, changedAt, changed: true }; got ${show(d)}`);
  assert(d.by && d.by.role === 'owner' && d.by.pubkey === OWNER, `by the owner, by pubkey; got ${show(d.by)}`);
  const { text, j } = canonical(inst);
  assert(text.split('\n')[0].includes('"on":true'), 'its first line holds "on":true, which the wrapper reads');
  assert(j.version === 1 && j.on === true && j.sweepMinutes === 60 && j.onSince === d.onSince && j.changedAt === d.changedAt && j.by.role === 'owner' && j.by.pubkey === OWNER, `the file says what the answer says; got ${show(j)}`);
  assert(modeOf(stateDir(inst)) === 0o700 && modeOf(switchFile(inst)) === 0o600, `folder 0700, file 0600; got ${modeOf(stateDir(inst)).toString(8)}, ${modeOf(switchFile(inst)).toString(8)}`);
  const extra = fs.readdirSync(stateDir(inst)).filter((n) => n !== 'switch.json');
  assert(extra.length === 0, `an atomic write leaves no temp file, and the switch writes nothing else; found ${show(extra)}`);
});

test('AA3 [AC5 "turning it off", Decision 2]: turning it off — on false, onSince null — leaves no "on":true anywhere in the file', async () => {
  const { inst, run } = await S.setup('off', {
    mustExist: NEED, env: ENV,
    before: (i) => { writeSwitch(i, { on: true, sweepMinutes: 30 }); },
    scenario: () => ({ requests: [post('off', 'admin', { on: false })] }),
  });
  const d = S.okData(run, 'off');
  assert(d.on === false && d.onSince === null && d.sweepMinutes === 30 && d.changed === true, `{ on: false, onSince: null, sweepMinutes kept }; got ${show(d)}`);
  assert(d.by && d.by.role === 'admin' && d.by.pubkey === ADMIN, `by the admin; got ${show(d.by)}`);
  const { text, j } = canonical(inst);
  assert(!text.includes('"on":true') && j.on === false && j.onSince === null, `no "on":true in the file; got ${show(text)}`);
});

test('AA4 [Decision 10]: onSince is set when off turns on and kept while it stays on; sweepMinutes alone changes only it', async () => {
  const SINCE = '2026-12-05T08:00:00.000Z';
  const { inst, run } = await S.setup('minutes', {
    mustExist: NEED, env: ENV,
    before: (i) => { writeSwitch(i, { on: true, onSince: SINCE }); },
    scenario: () => ({ requests: [post('minutes', 'owner', { sweepMinutes: 15 })] }),
  });
  const d = S.okData(run, 'minutes');
  assert(d.on === true && d.sweepMinutes === 15 && d.onSince === SINCE && d.changed === true, `on kept, onSince kept, sweepMinutes 15; got ${show(d)}`);
  const { j } = canonical(inst);
  assert(j.sweepMinutes === 15 && j.onSince === SINCE && j.on === true, `the file too; got ${show(j)}`);
});

test('AA5 [Decision 10 "a call that changes nothing writes nothing"]: on: true while on, with the same minutes, answers changed: false and leaves the file as it was', async () => {
  const SINCE = '2026-12-05T08:00:00.000Z';
  let before = null;
  const { inst, run } = await S.setup('same', {
    mustExist: NEED, env: ENV,
    before: (i) => { writeSwitch(i, { on: true, onSince: SINCE }); before = { text: fs.readFileSync(switchFile(i), 'utf8'), ino: inoOf(switchFile(i)) }; },
    scenario: () => ({ requests: [post('same', 'owner', { on: true, sweepMinutes: 60 })] }),
  });
  const d = S.okData(run, 'same');
  assert(d.changed === false && d.on === true && d.onSince === SINCE && d.sweepMinutes === 60, `changed: false, and the switch as it is; got ${show(d)}`);
  assert(fs.readFileSync(switchFile(inst), 'utf8') === before.text && inoOf(switchFile(inst)) === before.ino, 'the file is not written: same text, same inode');
});

test('AA6 [Decision 10, owner question 4]: neither on nor sweepMinutes is refused nothing-asked (400), and nothing is written', async () => {
  const { inst, run } = await S.setup('nothing', {
    mustExist: NEED, env: ENV,
    scenario: () => ({ requests: [post('nothing', 'owner', {})] }),
  });
  const r = F.pick(run, 'nothing');
  assert(r.status === 400 && r.body.code === 'nothing-asked', `400 nothing-asked; got ${r.status} ${show(r.body)}`);
  assert(!fs.existsSync(switchFile(inst)), 'no switch.json is written');
});

test('AA7 [Decision 10, owner question 4]: sweepMinutes 4, 1441 or 7.5 is refused invalid-input; 5 and 1440 are taken', async () => {
  const { run } = await S.setup('bounds', {
    mustExist: NEED, env: ENV,
    scenario: () => ({
      requests: [
        post('four', 'owner', { sweepMinutes: 4 }), post('big', 'owner', { sweepMinutes: 1441 }), post('frac', 'owner', { sweepMinutes: 7.5 }),
        post('five', 'owner', { sweepMinutes: 5 }), post('day', 'owner', { sweepMinutes: 1440 }),
      ],
    }),
  });
  for (const id of ['four', 'big', 'frac']) {
    const r = F.pick(run, id);
    assert(r.status === 400 && r.body.code === 'invalid-input' && r.body.input === 'sweepMinutes', `${id}: 400 invalid-input on sweepMinutes; got ${r.status} ${show(r.body)}`);
  }
  assert(S.okData(run, 'five').sweepMinutes === 5, 'five minutes is taken');
  const day = S.okData(run, 'day');
  assert(day.sweepMinutes === 1440 && day.on === false, `a day is taken, and the switch stays off; got ${show(day)}`);
});

test('AA8 [Decision 10 "an unreadable file is overwritten"]: over an unreadable switch.json, turning it off works and leaves a canonical file', async () => {
  const { inst, run } = await S.setup('unreadable', {
    mustExist: NEED, env: ENV,
    before: (i) => { writeSwitch(i, '{"on":true, this is not JSON'); },
    scenario: () => ({ requests: [post('off', 'owner', { on: false })] }),
  });
  const d = S.okData(run, 'off');
  assert(d.on === false && d.onSince === null && d.sweepMinutes === 60, `off, with the default minutes; got ${show(d)}`);
  const { text } = canonical(inst);
  assert(!text.includes('"on":true'), `the unreadable file is replaced; got ${show(text)}`);
});

test('AA9 [AC5 "only the owner or an admin … the shell with no sign-in"]: a visitor is refused 401 and a stranger 403; an admin is named by pubkey; the command works with no sign-in, as local with no pubkey', async () => {
  const { inst, run } = await S.setup('access', {
    mustExist: NEED, env: ENV,
    scenario: () => ({
      requests: [post('visitor', 'visitor', { on: true }), post('stranger', 'stranger', { on: true })],
      cli: [{ id: 'cli', argv: ['lifecycle', 'auto-adopt', '--on', 'true'] }],
    }),
  });
  assert(F.pick(run, 'visitor').status === 401 && F.pick(run, 'stranger').status === 403, `visitor 401, stranger 403; got ${F.pick(run, 'visitor').status}, ${F.pick(run, 'stranger').status}`);
  const c = F.pick(run, 'cli');
  let j = null;
  try { j = JSON.parse(c.stdout); } catch { /* reported below */ }
  assert(c.code === 0 && j && j.success && j.data.on === true && j.data.by && j.data.by.role === 'local' && j.data.by.pubkey === null,
    `\`tapestry lifecycle auto-adopt --on true\` turns it on, by local with no pubkey; got ${show(c.code)} ${show(String(c.stdout).slice(0, 400))}`);
  const { j: file } = canonical(inst);
  assert(file.on === true && file.by.role === 'local' && file.by.pubkey === null, `the file names local, pubkey null; got ${show(file)}`);
});

test('AA10 [AC5 "the setting survives a restart and a redeploy"]: the switch is a file in AUTO_ADOPT_STATE_DIR, so a later process reads it as it was left', async () => {
  const { inst, run } = await S.setup('restart', {
    mustExist: NEED, env: ENV,
    scenario: () => ({ requests: [post('on', 'owner', { on: true, sweepMinutes: 30 })] }),
  });
  const d = S.okData(run, 'on');
  const later = F.runHarness({ scenarios: [{ lifecycleFake: { stateFile: inst.state }, requests: [{ id: 'read', method: 'GET', url: RESULTS, caller: 'owner' }, post('again', 'owner', { sweepMinutes: 30 })] }] }, { ...inst.env, ...ENV(inst) }, S.base());
  const again = S.okData(later, 'again');
  assert(again.changed === false && again.on === true && again.onSince === d.onSince, `a new process finds it on, since the same time: changed false; got ${show(again)}`);
  const read = F.pick(later, 'read');
  assert(read.status === 200 && read.body.data && read.body.data.on === true && read.body.data.sweepMinutes === 30, `and auto-adopt-results reads it on, every 30 minutes; got ${read.status} ${show(read.body).slice(0, 300)}`);
});

test('AA11 [Standing rules: L4, "graph operations never sign"]: neither operation signs or reads a key, and loading the catalog doesn\'t load store.js', async () => {
  needDecl();
  const { spawnSync } = require('child_process');
  const script = [
    `require(${show(path.join(F.ROOT, 'src/operations/index.js'))}).loadOperations();`,
    `const hit = Object.keys(require.cache).filter((k) => /pipeline[\\\\/]auto-adopt[\\\\/]/.test(k));`,
    `process.stdout.write('RESULT:' + JSON.stringify(hit) + '\\n');`,
  ].join('\n');
  const r = spawnSync(process.execPath, ['-e', script], { cwd: F.ROOT, env: { ...process.env, AUTO_ADOPT_STATE_DIR: path.join(S.base(), 'l4') }, encoding: 'utf8', timeout: 60000 });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('RESULT:'));
  assert(line, `the loader child printed no result (exit ${r.status}): ${(r.stderr || '').slice(-400)}`);
  const hit = JSON.parse(line.slice(7));
  assert(hit.length === 0, `loading the catalog loads nothing of src/pipeline/auto-adopt/ (store.js is required inside run); loaded ${show(hit.map((k) => path.relative(F.ROOT, k)))}`);
  const inst = await F.makeInstance(S.base(), { name: 'spy', owner: OWNER, admins: [ADMIN] });
  const spied = F.runHarness({ spy: true, scenarios: [{ lifecycleFake: { stateFile: inst.state }, requests: [post('on', 'owner', { on: true }), { id: 'read', method: 'GET', url: RESULTS, caller: 'owner' }, post('off', 'owner', { on: false })] }] }, { ...inst.env, AUTO_ADOPT_STATE_DIR: path.join(inst.dir, 'auto-adopt') }, S.base());
  S.okData(spied, 'on');
  S.okData(spied, 'off');
  const spy = (spied.data && spied.data.spy) || [];
  assert(Array.isArray(spy) && spy.length === 0, `nothing signs, reads a key or runs strfry; the spy saw ${show(spy).slice(0, 400)}`);
});

test('AA12 [AC6 "their words say what the trigger does, when it acts and that it uses the owner\'s Watchlist and rank", Decision 10]: the description', () => {
  needDecl();
  const { loadOperations } = require(path.join(F.ROOT, 'src/operations/index.js'));
  const op = loadOperations().operations.find((o) => o.group === 'lifecycle' && o.name === 'auto-adopt');
  assert(op, 'lifecycle auto-adopt is loaded');
  const words = `${op.summary}\n${op.description}`;
  const want = [
    [/graph adopt/, 'that it runs graph adopt'],
    [/Watchlist/, "that it uses the owner's Watchlist"],
    [/\brank\b/, "that it uses the owner's rank"],
    [/arriv/i, 'that it acts when an item arrives'],
    [/sweep/i, 'that it sweeps on a schedule'],
    [/\b2 s(econds)?\b|two seconds/, 'that the program sees a change within about 2 s'],
    [/first sweep[^.]*at once|at once[^.]*first sweep/i, 'that turning it on starts the first sweep at once'],
    [/auto-adopt-results/, 'that lifecycle auto-adopt-results shows what it did'],
    [/off/, 'that it starts off'],
  ];
  const missing = want.filter(([re]) => !re.test(words)).map(([, why]) => why);
  assert(missing.length === 0, `its words must say: ${missing.join('; ')}\n        got: ${show(words).slice(0, 600)}`);
});

test('AA13 [AC6, Decision 11]: written down — § 8 rows for both naming ADR dlist-watchlist/0005, "At a glance (70 operations)", "Lifecycle (8)", the lifecycle group\'s line, and OPERATIONS.md\'s section for the program', () => {
  const catalog = fs.readFileSync(path.join(F.ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  const s8 = catalog.slice(catalog.indexOf('## 8.'), catalog.indexOf('## 9.'));
  for (const op of ['auto-adopt', 'auto-adopt-results']) {
    const row = s8.split('\n').find((l) => l.startsWith(`| \`${op}\` |`)) || '';
    assert(row && /dlist-watchlist\/0005/.test(row), `§ 8 has a row for ${op} naming ADR dlist-watchlist/0005; got ${show(row.slice(0, 300))}`);
  }
  // 68 since story dlist-watchlist #4 added graph adopt; 70 since story dlist-watchlist #5 added lifecycle auto-adopt and
  // auto-adopt-results (ADR dlist-watchlist/0005 Decision 11).
  assert(/At a glance \(70 operations\)/.test(catalog), `"At a glance" counts 70 operations (68 until this story); got ${show((catalog.match(/At a glance \(\d+ operations\)/) || [''])[0])}`);
  const glance = catalog.slice(catalog.indexOf('## At a glance'), catalog.indexOf('## 1.'));
  const life = glance.split('\n').find((l) => /\*\*Lifecycle \(/.test(l)) || '';
  assert(/\*\*Lifecycle \(8\):\*\*/.test(life) && /\bauto-adopt\b/.test(life) && /\bauto-adopt-results\b/.test(life), `"Lifecycle (8)", listing auto-adopt and auto-adopt-results; got ${show(life)}`);
  delete require.cache[require.resolve(path.join(F.ROOT, 'src/operations/groups.js'))];
  const { GROUPS } = require(path.join(F.ROOT, 'src/operations/groups.js'));
  assert(GROUPS.lifecycle === "The instance's lifecycle: backup, restore, firmware, migrations, status, and the work it does by itself.", `the lifecycle group's line (Decision 11); got ${show(GROUPS.lifecycle)}`);
  const ops = fs.readFileSync(path.join(F.ROOT, 'OPERATIONS.md'), 'utf8');
  for (const [re, why] of [[/supervisorctl status auto-adopt/, 'supervisorctl status auto-adopt'], [/\/var\/lib\/brainstorm\/auto-adopt/, 'its files, /var/lib/brainstorm/auto-adopt'], [/auto-adopt\.log/, 'its log, auto-adopt.log'], [/image roll|next roll|rolls? (its|the) image/i, 'that a brain gets it at its next image roll']]) {
    assert(re.test(ops), `OPERATIONS.md's section for the program names ${why}`);
  }
});

module.exports = { run: () => S.run() };
if (require.main === module) S.run().then(({ fail }) => process.exit(fail ? 1 : 0));
