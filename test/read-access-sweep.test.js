'use strict';
/**
 * The read-access sweep: on a private brain, every door of the app is closed to a stranger unless the list of what is open
 * names it with a reason (story security-auth-exposure #31, ADR security-auth-exposure/0012 Decisions 4 to 6 and 9).
 *
 * Stack-free. test/helpers/readAccessSweepChild.js builds the real app in a child process, reads its routes, static
 * folders and mounts from the app itself, and asks each one over HTTP: as a stranger, a signed-in stranger, an admin, the
 * owner and a local caller, on a private brain and on a public one. It reports what each request answered; this file
 * judges. No list of doors is kept by hand, so a door added later is swept too.
 *
 * What it can't see. Nothing answers before the gate, and every request comes to the app as an ordinary one. The sweep reads
 * routes, folders and mounts, so it doesn't see an `upgrade` handler put on the server in bin/control-panel.js, or an answer
 * given inside a middleware that every request passes. Two tests hold what can be read cheaply: which layers stand above the
 * gate, and that the server only hands requests to the app. A handler added in either place is outside this sweep and needs
 * a test of its own.
 *
 * If this suite names a door you added: it answered a stranger on a private brain. Register it below the gate, in or after
 * buildApp's `app.use(readAccessGate(...))`. A door that everyone must reach needs an entry in ALWAYS_OPEN
 * (src/lib/readAccess.js) and the same entry in test/fixtures/read-access/always-open.json, each with the reason. The
 * fixture's entry also names the doors it is for. A door that answers under an entry and isn't one of them fails too: give
 * it another path.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { makePerson } = require('./helpers/builtApp');

const ROOT = path.resolve(__dirname, '..');
const CHILD = path.join(__dirname, 'helpers/readAccessSweepChild.js');
const FIXTURE = path.join(__dirname, 'fixtures/read-access/always-open.json');
const NL = String.fromCharCode(10);
const CHILD_MS = 180000;
const WHY_LENGTH = 20;
const SHOWN = 25; // how many doors a failure names before it only counts

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);

const STRANGERS = ['a stranger', 'a signed-in stranger'];
const INSIDERS = ['an admin', 'the owner', 'a local caller'];
const { entries: OPEN, catchAll: CATCH_ALL } = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
const samplesOf = (entry) => entry.samples || [entry.path];

let swept = null; // what the child found

// ── The sweep ─────────────────────────────────────────────────────────────────────────────────────────────────────────

function sweep() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'read-access-sweep-'));
  try {
    const at = (...p) => path.join(dir, ...p);
    fs.mkdirSync(at('data', 'generated'), { recursive: true });
    fs.mkdirSync(at('logs'));
    fs.writeFileSync(at('data', 'generated', 'picture.txt'), 'a file in generated/');
    const people = { owner: makePerson(), admin: makePerson(), stranger: makePerson() };
    // Every value the app asks for while it is swept, so that it starts no program to look for one.
    const conf = {
      BRAINSTORM_OWNER_PUBKEY: people.owner.pubkey, BRAINSTORM_ADMIN_PUBKEYS: people.admin.pubkey, SESSION_SECRET: 'sweep-test-secret',
      TASK_QUEUE_ENABLED: 'false', REDIS_HOST: '127.0.0.1', REDIS_PORT: '1',
      NEO4J_URI: 'bolt://127.0.0.1:1', NEO4J_USER: 'neo4j', NEO4J_PASSWORD: 'none', VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF: '0.01',
    };
    fs.writeFileSync(at('brainstorm.conf'), Object.entries(conf).map(([k, v]) => `export ${k}="${v}"${NL}`).join(''));
    fs.writeFileSync(at('scenario.json'), JSON.stringify({
      out: at('result.json'),
      people: Object.fromEntries(Object.entries(people).map(([who, { sk }]) => [who, Buffer.from(sk).toString('hex')])),
      open: OPEN.map((entry) => ({ method: entry.method, pattern: entry.pattern || null, samples: samplesOf(entry) })),
    }));
    const env = {
      ...process.env,
      HOME: dir, TMPDIR: dir, BRAINSTORM_CONF_PATH: at('brainstorm.conf'), BRAINSTORM_BASE_DIR: at('data'), BRAINSTORM_LOG_DIR: at('logs'),
      TAPESTRY_SETTINGS_PATH: at('data', 'settings.json'), BRAINSTORM_SECURE_STORAGE_ENV: at('none.env'), TA_PUBKEY: '22'.repeat(32),
      NEO4J_URI: conf.NEO4J_URI, NEO4J_PASSWORD: conf.NEO4J_PASSWORD, REDIS_HOST: '127.0.0.1', REDIS_PORT: '1',
      // On, so that every entry of the list is there. test/passkey-sign-in.test.js asks the same routes with passkeys off.
      TAPESTRY_PASSKEYS: 'http://localhost:4001',
    };
    for (const k of ['USE_HTTPS', 'TASK_QUEUE_ENABLED', 'SESSION_SECRET', 'TAPESTRY_LOCAL_TRUST', 'CONTROL_PANEL_HOST', 'DOMAIN_NAME', 'ALLOW_INDEXING',
      'BRAINSTORM_OWNER_PUBKEY', 'BRAINSTORM_ADMIN_PUBKEYS', 'BRAINSTORM_READ_ACCESS', 'BRAINSTORM_READ_ACCESS_LEFT_PUBLIC']) delete env[k];
    const child = spawnSync(process.execPath, [CHILD, at('scenario.json')], { cwd: ROOT, env, encoding: 'utf8', timeout: CHILD_MS });
    let result = null;
    try { result = JSON.parse(fs.readFileSync(at('result.json'), 'utf8')); } catch { /* reported below */ }
    if (!result || result.error || child.status !== 0) {
      throw new Error(`the sweep's process ended (exit ${child.status}, ${child.signal || 'no signal'}): ${(result && result.error) || child.stderr.slice(-800)}`);
    }
    return result;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function answersOf(caller, mode, { forwarded = caller !== 'a local caller', above = false } = {}) {
  const found = swept.passes.find((p) => p.caller === caller && p.mode === mode && p.forwarded === forwarded && p.above === above);
  assert(found && found.answers.length === swept.asks.length, `${caller} asked every door of a ${mode} brain`);
  return found.answers;
}

// ── What is judged ────────────────────────────────────────────────────────────────────────────────────────────────────

const doorOf = (ask) => (ask.door === null ? null : swept.doors[ask.door]);
const nameOf = (ask) => {
  const door = doorOf(ask);
  return `${ask.method} ${ask.path}${door ? ` [${door.kind} ${door.name}]` : ` [${ask.what}]`}`;
};
const said = (r) => `${r.status}${r.headers.location ? ` to ${r.headers.location}` : ''}${r.reached ? ', and its handler was reached' : ''}, ${r.size} bytes${r.text ? `: ${r.text.slice(0, 100)}` : ''}`;
function listed(lines) {
  const unique = [...new Set(lines)];
  return `${unique.length}:${NL}          ${unique.slice(0, SHOWN).join(`${NL}          `)}${unique.length > SHOWN ? `${NL}          … and ${unique.length - SHOWN} more` : ''}`;
}

/** Whether the recorded list opens this request. A GET entry covers HEAD. */
function isOpen({ method, path: p }) {
  const asked = method === 'HEAD' ? 'GET' : method;
  return OPEN.some((e) => e.method === asked && (e.pattern ? new RegExp(e.pattern).test(p) : e.path === p));
}

const CLOSED_TEXT = JSON.stringify({ success: false, code: 'sign-in-required', error: 'Sign in as the owner or an admin to open this.' });

/** The closed answer to a request, whole: written out here, and not taken from the app. */
function closedAnswer({ method, path: p, accept }) {
  const page = (method === 'GET' || method === 'HEAD') && !/^\/api\//i.test(p) && accept.includes('text/html');
  const headers = { 'x-powered-by': 'Express', 'cache-control': 'no-store' };
  return page
    ? { status: 302, headers: { ...headers, location: `/sign-in?next=${encodeURIComponent(p)}`, 'content-length': '0' }, text: '' }
    : { status: 401, headers: { ...headers, 'content-type': 'application/json; charset=utf-8', 'content-length': String(CLOSED_TEXT.length) }, text: method === 'HEAD' ? '' : CLOSED_TEXT };
}
/**
 * An answer as one text that two answers can be compared by. An empty body is sent in one of two ways, as a length of 0 or
 * as no chunks, and express-session's way of keeping a session alive picks the second. Both are the same empty answer.
 */
const whole = ({ status, headers: { 'transfer-encoding': chunks, ...rest }, text }) => {
  const headers = chunks === undefined ? rest : text === '' ? { ...rest, 'content-length': '0' } : { ...rest, 'transfer-encoding': chunks };
  return show([status, Object.entries(headers).sort(([a], [b]) => (a < b ? -1 : 1)), text]);
};

/** Every request outside the list that got anything but the closed answer: [{ ask, answer }]. */
function leaks(answers) {
  return swept.asks.map((ask, i) => ({ ask, answer: answers[i] })).filter(({ ask, answer }) => !isOpen(ask) && whole(answer) !== whole(closedAnswer(ask)));
}
const named = (found) => listed(found.map(({ ask, answer }) => `${nameOf(ask)} answered ${said(answer)}`));
const madeUpDoors = (how = 'plain') => swept.doors.filter((d) => d.madeUp === how);
const UNDER_OPEN = 'under an open entry';
const doorsIn = (found) => new Set(found.map(({ ask }) => doorOf(ask)).filter(Boolean));

const calls = (door) => `${door.kind} ${door.name}`;
/** What is wrong with these doors under the open list: each that can answer an open entry's paths and isn't one it is for. */
const intruders = (doors) => doors.flatMap((door) => door.meets.filter((i) => calls(door) !== CATCH_ALL && !OPEN[i].doors.includes(calls(door)))
  .map((i) => `${calls(door)} answers under ${OPEN[i].method} ${OPEN[i].path || OPEN[i].pattern}, which is for ${OPEN[i].doors.join(' and ')}`));

/** Every name that more than one of these doors has. The doors an entry is for go by name, so a second one would pass for the first. */
const sharedNames = (doors) => [...new Set(doors.map(calls).filter((name, i, all) => all.indexOf(name) !== i))];

// ── The doors ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('every door is read from the app, the made-up ones included', () => {
  assert(swept.unread.length === 0, `the sweep can turn each door into a request; it could not for ${listed(swept.unread)}`);
  const names = new Set(swept.doors.filter((d) => d.kind === 'route').map((d) => d.name));
  // The route table names every API route and is held to the app by a suite of its own, so an empty or short walk shows here.
  const { ROUTE_ACCESS } = require('../src/middleware/routeAccess');
  const missing = Object.keys(ROUTE_ACCESS).filter((key) => !key.startsWith('USE ') && !names.has(key));
  assert(names.size > 0 && missing.length === 0, `each route of the route table is a door the sweep found; it missed ${listed(missing)}`);
  assert(swept.doors.some((d) => d.kind === 'folder' && !d.madeUp) && swept.doors.some((d) => d.kind === 'mount' && !d.madeUp), 'and so are the static folders and the mounts');
  assert(show(madeUpDoors().map((d) => d.kind).sort()) === show(['folder', 'mount', 'route', 'route', 'route']), `the made-up doors are found: two routes, a folder, and a mount with a route in it; got ${show(madeUpDoors())}`);
});

test('nothing but the origin rule stands above the gate', () => {
  // A middleware at the root that answers some requests has no path to ask, so its place is held here. The first two are Express's own.
  assert(show(swept.aboveGate) === show(['query', 'expressInit', 'ownOrigin']), `the layers above the gate; got ${show(swept.aboveGate)}`);
});

test('the server hands each request to the app, and has no upgrade handler', () => {
  const code = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, '');
  const start = code('bin/control-panel.js');
  const servers = start.match(/createServer\([^\n]*/g) || [];
  assert(show(servers) === show(['createServer(credentials, app);', 'createServer(app);']), `each server is given the app and nothing else; got ${show(servers)}`);
  for (const [file, text] of [['bin/control-panel.js', start], ['src/app.js', code('src/app.js')]]) {
    const found = text.match(/^.*(?:['"`](?:upgrade|request|connect)['"`]|WebSocket\.?Server|shouldUpgradeCallback).*$/gmi) || [];
    assert(found.length === 0, `${file} adds no handler that takes a request before the app does; got ${show(found.map((l) => l.trim()))}`);
  }
});

test('every door the app has, asked as each of five callers, in both modes', () => {
  const asked = new Set(swept.asks.map((a) => a.door));
  const unasked = swept.doors.filter((_, i) => !asked.has(i)).map((d) => d.name);
  assert(unasked.length === 0, `each door is asked at least once; not ${listed(unasked)}`);
  for (const mode of ['private', 'public']) for (const caller of [...STRANGERS, ...INSIDERS]) answersOf(caller, mode);

  // On a public brain nobody gets the closed answer, a folder's file is the file, and each route's marker is reached. A
  // route that isn't reached was refused by a guard (403), or a folder that is asked first sent the browser on (301).
  for (const caller of [...STRANGERS, ...INSIDERS]) {
    const closed = answersOf(caller, 'public').map((answer, i) => ({ ask: swept.asks[i], answer })).filter(({ answer }) => (answer.text || '').includes('sign-in-required') || /^\/sign-in/.test(answer.headers.location || ''));
    assert(closed.length === 0, `on a public brain ${caller} gets no closed answer; got ${named(closed)}`);
  }
  const answers = answersOf('the owner', 'public');
  const blind = [];
  swept.asks.forEach((ask, i) => {
    const door = doorOf(ask);
    if (!door) return;
    if (door.kind === 'folder' && ask.what === 'a real file') {
      if (isOpen(ask) && door.madeUp !== UNDER_OPEN) blind.push(`${nameOf(ask)} is on the open list, so it can't show that the folder is closed`);
      if (answers[i].status !== 200 || answers[i].sha !== door.sha) blind.push(`${nameOf(ask)} is not the file: ${said(answers[i])}`);
    }
    if (door.kind === 'route' && !door.real && answers[i].reached !== door.name && ![301, 403].includes(answers[i].status)) blind.push(`${nameOf(ask)} did not reach its route: ${said(answers[i])}`);
  });
  assert(blind.length === 0, `on a public brain the owner reaches each door; not ${listed(blind)}`);
  // The web app is built after the tests in CI, so its folder may be empty here. No other may.
  const empty = swept.doors.filter((d) => d.kind === 'folder' && d.file === null).map((d) => d.root);
  assert(empty.every((root) => root === path.join(ROOT, 'dist')), `each folder but dist/ has a real file to ask for; got ${show(empty)}`);

  assert(swept.outside.length === 0, `the app opens no connection while it is swept; got ${listed(swept.outside)}`);
  assert(swept.processes.length === 0, `and starts no program; got ${listed(swept.processes)}`);
});

// ── Strangers ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('on a private brain no door outside the list answers a stranger', () => {
  const found = leaks(answersOf('a stranger', 'private'));
  assert(found.length === 0, `these doors gave a stranger something other than the closed answer, ${named(found)}`);
});

test('on a private brain signing in is not enough', () => {
  const found = leaks(answersOf('a signed-in stranger', 'private'));
  assert(found.length === 0, `these doors gave a signed-in stranger something other than the closed answer, ${named(found)}`);
});

test('a missing path and a closed path answer the same', () => {
  for (const caller of STRANGERS) {
    const answers = answersOf(caller, 'private');
    // Alike but for the address a browser is sent back to: two requests with the same method, prefix and Accept.
    const alike = (ask) => `${ask.method} ${/^\/api\//i.test(ask.path) ? 'api' : 'page'} ${ask.accept}`;
    const plain = (ask, answer) => whole(answer).replaceAll(encodeURIComponent(ask.path), 'THE-PATH');
    const missing = new Map();
    swept.asks.forEach((ask, i) => { if (ask.what === 'missing') missing.set(alike(ask), plain(ask, answers[i])); });
    const told = swept.asks.filter((ask, i) => ask.door !== null && !isOpen(ask) && plain(ask, answers[i]) !== missing.get(alike(ask)));
    assert(told.length === 0, `${caller} can tell these doors from a path that doesn't exist, ${listed(told.map(nameOf))}`);
  }
});

// ── The list ──────────────────────────────────────────────────────────────────────────────────────────────────────────

test('the open list equals its fixture, and each entry has a reason', () => {
  const { ALWAYS_OPEN } = require('../src/lib/readAccess');
  const plain = (e) => show([e.method, e.path || null, e.pattern ? String(e.pattern.source || e.pattern) : null, e.why]);
  const [inCode, recorded] = [ALWAYS_OPEN.map(plain), OPEN.map(plain)];
  const only = (a, b) => a.filter((e) => !b.includes(e));
  assert(show(inCode) === show(recorded), `src/lib/readAccess.js and ${path.relative(ROOT, FIXTURE)} hold the same entries in the same order; only in the code: ${show(only(inCode, recorded))}; only in the fixture: ${show(only(recorded, inCode))}`);
  for (const [where, list] of [['the code', ALWAYS_OPEN], ['the fixture', OPEN]]) {
    for (const e of list) assert(typeof e.why === 'string' && e.why.trim().length >= WHY_LENGTH, `${where}: ${e.method} ${e.path || e.pattern} says why it is open; got ${show(e.why)}`);
  }
  assert(ALWAYS_OPEN.every((e) => !e.pattern || e.pattern.flags === ''), 'a pattern has no flags, so its source is all of it');
});

test('each open entry is met by the doors it is for, and by no other', () => {
  const found = intruders(swept.doors.filter((d) => !d.madeUp));
  assert(found.length === 0, `these doors are open to everyone and the list doesn't say so, ${listed(found)}`);
  const known = new Set(swept.doors.filter((d) => !d.madeUp).map(calls));
  const gone = OPEN.flatMap((e) => e.doors.filter((d) => !known.has(d)).map((d) => `${d}, for ${e.path || e.pattern}`));
  assert(OPEN.every((e) => e.doors.length > 0) && gone.length === 0, `each entry names a door of the app; not ${listed(gone)}`);
  // Seen from the doors as well, or a sweep that finds nothing under any entry would pass. A folder has no file under one until it is built.
  const unmet = OPEN.flatMap((e, i) => swept.doors.filter((d) => !d.madeUp && e.doors.includes(calls(d)) && d.kind === 'route' && !d.meets.includes(i)).map((d) => `${calls(d)}, for ${e.path || e.pattern}`));
  assert(unmet.length === 0, `each route an entry names is found under it; not ${listed(unmet)}`);
});

test('a door added under an open entry fails the sweep by name', () => {
  const doors = madeUpDoors(UNDER_OPEN);
  assert(show(doors.map((d) => d.kind).sort()) === show(['folder', 'mount', 'route']), `a route, a folder and a mount are added under one; got ${show(doors)}`);
  const text = listed(intruders(swept.doors));
  for (const d of doors) assert(text.includes(`${calls(d)} answers under GET ^\\/assets`), `the ${calls(d)} is named; got ${text}`);
  // Why it has to fail here: the gate lets everyone through to it.
  const [route] = doors.filter((d) => d.kind === 'route');
  const i = swept.asks.findIndex((ask) => doorOf(ask) === route);
  for (const caller of STRANGERS) assert(answersOf(caller, 'private')[i].reached === route.name, `control: ${caller} reaches it on a private brain`);
});

test('no two doors have the same name', () => {
  const shared = sharedNames(swept.doors.filter((d) => !d.madeUp));
  assert(shared.length === 0, `the second door with a name is never the one that was judged; these names are used twice, ${listed(shared)}`);
});

test('a second door with the name of an open one fails the sweep', () => {
  const shared = sharedNames(swept.doors);
  assert(show([...shared].sort()) === show([CATCH_ALL, 'route GET /robots.txt'].sort()), `the made-up second catch-all and second GET /robots.txt are named, and nothing else; got ${show(shared)}`);
  // Why it has to fail here: neither meets an entry it isn't for, and the gate lets everyone through to the first.
  assert(intruders(madeUpDoors('with a taken name')).length === 0, 'control: the open entries alone do not show them');
  const i = swept.asks.findIndex((ask) => ask.what === 'the second catch-all');
  for (const caller of STRANGERS) assert(answersOf(caller, 'private')[i].text === show({ madeUp: true }), `control: ${caller} reaches the second catch-all on a private brain`);
});

test('each always-open entry answers', () => {
  for (const entry of OPEN) {
    for (const p of samplesOf(entry)) {
      assert(isOpen({ method: entry.method, path: p }), `control: ${p} is a sample of its entry`);
      for (const caller of STRANGERS) {
        const [closed, open] = [answersOf(caller, 'private'), answersOf(caller, 'public')];
        const asked = swept.asks.map((ask, i) => [ask, i]).filter(([ask]) => ask.what === 'open' && ask.path === p);
        assert(asked.length > 0, `control: ${p} is asked`);
        for (const [ask, i] of asked) {
          assert(whole(closed[i]) !== whole(closedAnswer(ask)), `${nameOf(ask)} is open to ${caller}; got the closed answer`);
          assert(closed[i].status === open[i].status, `${nameOf(ask)} answers ${caller} on a private brain as on a public one; got ${said(closed[i])}, not ${said(open[i])}`);
        }
      }
    }
  }
});

// ── The owner's side ──────────────────────────────────────────────────────────────────────────────────────────────────

test('the owner, an admin and a local caller reach on a private brain what they reach on a public one', () => {
  for (const caller of INSIDERS) {
    const [closed, open] = [answersOf(caller, 'private'), answersOf(caller, 'public')];
    const plain = (r) => show([r.status, r.reached, r.sha]);
    const lost = swept.asks.map((ask, i) => [ask, i]).filter(([ask, i]) => ask.path !== '/robots.txt' && plain(closed[i]) !== plain(open[i]));
    assert(lost.length === 0, `${caller} gets another answer on a private brain, ${listed(lost.map(([ask, i]) => `${nameOf(ask)} answered ${said(closed[i])}; on a public one ${said(open[i])}`))}`);
  }
});

// ── The sweep itself ──────────────────────────────────────────────────────────────────────────────────────────────────

test('the sweep reports leaks when outside callers lose their forwarding header', () => {
  // Without it they are local callers, who may read. A sweep that can't see that couldn't see a leak.
  for (const caller of STRANGERS) {
    const reported = doorsIn(leaks(answersOf(caller, 'private', { forwarded: false })));
    for (const d of madeUpDoors()) assert(reported.has(d), `${caller}: the made-up ${d.kind} ${d.name} is reported`);
    for (const kind of ['route', 'folder', 'mount']) assert([...reported].some((d) => d.kind === kind && !d.madeUp), `${caller}: a ${kind} of the app's own is reported`);
  }
});

test('a made-up route, folder and mount are found, and fail the sweep by name', () => {
  for (const caller of STRANGERS) {
    // Where a new door goes they are found and closed; moved above the gate, they and nothing else are named.
    const below = doorsIn(leaks(answersOf(caller, 'private')));
    assert(madeUpDoors().every((d) => !below.has(d)), `${caller}: below the gate the made-up doors are closed`);
    const found = leaks(answersOf(caller, 'private', { above: true }));
    const text = named(found);
    for (const d of madeUpDoors().filter((x) => x.kind !== 'mount')) assert(text.includes(`[${d.kind} ${d.name}] answered 200`), `${caller}: the made-up ${d.kind} ${d.name} is named as open; got ${text}`);
    const others = [...doorsIn(found)].filter((d) => !d.madeUp).map((d) => d.name);
    assert(others.length === 0, `${caller}: no other door is named; got ${listed(others)}`);
  }
});

async function run() {
  console.log(`${NL}=== read access: the sweep ===`);
  swept = sweep();
  const count = (kind) => swept.doors.filter((d) => d.kind === kind && !d.madeUp).length;
  const requests = swept.passes.reduce((n, p) => n + p.answers.length, 0);
  console.log(`  ${count('route')} routes, ${count('folder')} static folders and ${count('mount')} mounts, and ${swept.doors.filter((d) => d.madeUp).length} made-up doors; ${requests} requests in ${(swept.ms / 1000).toFixed(1)} s`);
  for (const d of swept.doors) if (d.kind === 'folder' && d.file === null) console.log(`  no real file to ask for in ${path.relative(ROOT, d.root)}/: it isn't built here`);
  let pass = 0, fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try { fn(); console.log(`  PASS  ${name}`); pass++; } catch (err) {
      console.log(`  FAIL  ${name}${NL}        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`${NL}read access, the sweep: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0), (err) => { console.error(err); process.exit(1); });

module.exports = { run };
