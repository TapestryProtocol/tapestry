'use strict';
/**
 * One command starts an instance from a checkout, and one takes it down — run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/71-run-from-a-checkout.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0071-run-from-a-checkout.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/71-run-from-a-checkout.test-plan.md
 *
 * Stack-free. It starts no container and calls no `docker`: scripts/run-from-checkout.js exports main(argv, world),
 * and the suite hands it a world of stand-ins (the `world()` below): a docker runner that records every argument list
 * and answers from a table, a Neo4j session that records every statement, a server spawn and a process table that
 * record what they are asked, a random source that counts up, and a clock that moves only when the command sleeps.
 * The run folders are temp folders the suite makes and removes. The conf is rendered by the real
 * tools/render-conf-template.js, the key is stored by the real SecureKeyStorage, and the server's own readers
 * (getConfigFromFile, getAdminPubkeys, instance-paths, instance-access, the store, lifecycle's folders) run in child
 * processes against what `up` wrote. The only sockets it opens are loopback listeners of its own (RP2).
 *
 *   RA1-RA3  the command and its arguments                         [AC1]
 *   RF1-RF4  the run folder and run.json                           [AC2]
 *   RD1-RD3  the containers                                        [AC3]
 *   RP1-RP3  the ports                                             [AC4]
 *   RS1-RS2  the secrets                                           [AC5]
 *   RK1-RK3  the assistant's key                                   [AC6]
 *   RC1-RC5  the constraints and indexes                           [AC7]
 *   RN1-RN6  the conf                                              [AC8]
 *   RE1-RE5  the server's environment and its spawn                [AC9]
 *   RU1-RU7  ready, or cleaned up                                  [AC10]
 *   RX1-RX12 down removes what up made, and only that              [AC11]
 *   RT1-RT2  status                                                [AC12]
 *   RW1-RW3  the world: docker, the server's spawn, the process table   [AC3, AC9, AC11]
 *   RDOC1-3  the doc                                               [AC13]
 *   RG1-RG2  the rest is untouched; the script names only its own  [AC15]
 */

const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');
const { filesUnder } = require('../helpers/discoverSuites');

const { ROOT, NL, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: one command starts an instance from a checkout, and one takes it down');

const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));

const SCRIPT = path.join(ROOT, 'scripts/run-from-checkout.js');
const PARTS = path.join(ROOT, 'scripts/run-from-checkout');
const EXAMPLE = path.join(ROOT, 'config/brainstorm.conf.from-checkout.example');
const TEMPLATE = path.join(ROOT, 'config/brainstorm.conf.template');
const SETUP_SCHEMA = path.join(ROOT, 'setup/neo4jConstraintsAndIndexes.sh');
const EXPECTED_SCHEMA = path.join(ROOT, 'src/api/status/queries/expectedNeo4jSchema.js');
const KEY_STORE = path.join(ROOT, 'src/utils/secureKeyStorage.js');
const DEV_DOC = path.join(ROOT, 'docs/DEVELOPMENT.md');
const CONTROL_PANEL = path.join(ROOT, 'bin/control-panel.js');
const WORKER = path.join(ROOT, 'src/operations/catalog/lifecycle/_worker.js');
const LABEL = 'tapestry.run-from-checkout.run';

const read = (abs) => fs.readFileSync(abs, 'utf8');
const rel = (abs) => path.relative(ROOT, abs).split(path.sep).join('/');
const mode = (abs) => fs.statSync(abs).mode & 0o777;
const real = (p) => fs.realpathSync(p);
const HEX64 = /^[0-9a-f]{64}$/;

/** The script, or the reason it can't be used yet. */
function script() {
  if (!fs.existsSync(SCRIPT)) throw new Error('scripts/run-from-checkout.js does not exist yet (ADR 0071 Decision 1)');
  return require(SCRIPT);
}
/** One of the script's parts, or the reason it can't be used yet. */
function part(name) {
  const file = path.join(PARTS, `${name}.js`);
  if (!fs.existsSync(file)) throw new Error(`scripts/run-from-checkout/${name}.js does not exist yet (ADR 0071 Decision 1)`);
  return require(file);
}

/** A key pair of the suite's own, made fresh. */
function keyPair() {
  const sk = NT.generateSecretKey();
  const hex = NT.getPublicKey(sk);
  return { sk, hex, npub: NT.nip19.npubEncode(hex), nsec: NT.nip19.nsecEncode(sk) };
}
const ADMIN = keyPair();
const ADMIN2 = keyPair();
const OWNER = keyPair();

/** Run fn with each of `vars` set in the environment (undefined deletes it), restoring each afterwards. */
async function withEnv(vars, fn) {
  const saved = {};
  for (const [k, v] of Object.entries(vars)) {
    saved[k] = Object.prototype.hasOwnProperty.call(process.env, k) ? process.env[k] : undefined;
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
  try { return await fn(); } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
}

/** Run fn with console.log and console.error captured; { result, text }. */
async function captured(fn) {
  const log = console.log;
  const error = console.error;
  let text = '';
  console.log = (...a) => { text += `${a.join(' ')}${NL}`; };
  console.error = (...a) => { text += `${a.join(' ')}${NL}`; };
  try { return { result: await fn(), text }; } finally { console.log = log; console.error = error; }
}

/** A folder for a run: a path under a fresh temp folder, not made yet. */
function freshRunDir(leaf = 'run') { return path.join(real(tmp('rfc-')), leaf); }

// ── The stand-ins ──────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A world for main(argv, world). Options:
 *   existing           container names docker answers as existing
 *   failRun            'neo4j' or 'redis': that `docker run` fails
 *   neo4jNeverAnswers  RETURN 1 always throws
 *   redisNeverAnswers  Redis never answers PING
 *   failStatement      the schema statement of this name throws
 *   missing            a name SHOW CONSTRAINTS and SHOW INDEXES leave out
 *   failSpawn          the server's spawn throws
 *   serverExits        the server's process is dead once spawned
 *   serverNeverAnswers GET /api/auth/status never answers
 *   serverNeverLogs    the server's log never gets the lines bin/control-panel.js writes once it listens
 *   ignoresTerm        the server's process outlives a term signal
 *   uid                the caller's user id the world gives (the suite's own by default)
 *   interruptWhen(w)   true once the command should see an interrupt
 *   random, portFree, env, tmpdir, SecureKeyStorage, docker(args, w), httpReady(url, w)  overrides
 * Each container answers `docker logs` with a line of stdout and one of stderr naming it, and `docker info` answers the
 * daemon id w.daemonId.
 */
function world(o = {}) {
  const w = {
    calls: [], containers: {}, procs: {}, spawned: [], kills: [], cypher: [], connects: [],
    made: { constraints: [], indexes: [] }, stdoutText: '', stderrText: '', t: 0, seq: 0,
  };
  let k = 0;
  w.random = o.random || ((n) => { k++; const b = Buffer.alloc(n); for (let i = 0; i < n; i++) b[i] = (k * 31 + i * 7) & 255; return b; });
  w.now = () => w.t;
  w.sleep = async (ms) => { w.t += ms; };
  w.tmpdir = o.tmpdir || real(tmp('rfc-tmpdir-'));
  w.checkout = ROOT;
  w.execPath = process.execPath;
  w.env = o.env || { PATH: process.env.PATH || '/usr/bin:/bin', LANG: 'en_US.UTF-8' };
  w.portFree = o.portFree || (async () => true);
  w.tcpPing = async () => !o.redisNeverAnswers;
  w.httpReady = o.httpReady ? async (url) => o.httpReady(url, w) : async () => !o.serverNeverAnswers;
  w.uid = o.uid !== undefined ? o.uid : (typeof process.getuid === 'function' ? process.getuid() : null);
  w.daemonId = 'stand-in-daemon-1';
  w.interrupted = () => (o.interruptWhen ? !!o.interruptWhen(w) : false);
  w.print = (s) => { w.stdoutText += s; };
  w.say = (s) => { w.stderrText += s; };
  if (o.SecureKeyStorage) w.SecureKeyStorage = o.SecureKeyStorage;

  const full = (id) => Object.keys(w.containers).find((x) => x === id || x.startsWith(id));
  w.docker = (args) => {
    assert(Array.isArray(args) && args.every((a) => typeof a === 'string'), `docker is called with an argument list of strings; got ${show(args)}`);
    w.calls.push(args.slice());
    if (o.docker) { const r = o.docker(args, w); if (r) return r; }
    const ok = (stdout = '') => ({ status: 0, stdout, stderr: '' });
    const no = (stderr) => ({ status: 1, stdout: '', stderr });
    if (args[0] === 'ps' && args.includes('{{.Names}}')) {
      const names = [...Object.values(w.containers).filter((c) => !c.removed).map((c) => c.name), ...(o.existing || [])];
      return ok(names.map((n) => `${n}${NL}`).join(''));
    }
    if (args[0] === 'run') {
      const name = args[args.indexOf('--name') + 1];
      const role = name.endsWith('-neo4j') ? 'neo4j' : 'redis';
      if (o.failRun === role) return no('docker: Error response from daemon: the stand-in refused');
      const label = args[args.indexOf('--label') + 1] || '';
      const id = `${role === 'neo4j' ? 'a' : 'b'}${String(++w.seq).padStart(63, '0')}`;
      w.containers[id] = { name, label: label.slice(label.indexOf('=') + 1), running: true, removed: false };
      return ok(`${id}${NL}`);
    }
    if (args[0] === 'info') return ok(`${w.daemonId}${NL}`);
    if (args[0] === 'container' && args[1] === 'inspect') {
      const asked = args[args.length - 1];
      const id = full(asked);
      if (!id || w.containers[id].removed) return no(`Error: No such container: ${asked}`);
      const c = w.containers[id];
      const labels = c.label ? { 'com.example.note': 'a label with spaces', [LABEL]: c.label } : null;
      return ok(`${id} ${c.running} ${JSON.stringify(labels)}${NL}`);
    }
    if (args[0] === 'logs') {
      const id = full(args[args.length - 1]);
      if (!id || w.containers[id].removed) return no('Error: No such container');
      return { status: 0, stdout: `out of ${w.containers[id].name}${NL}`, stderr: `err of ${w.containers[id].name}${NL}` };
    }
    if (args[0] === 'ps' && args.includes('-q')) {
      const f = args[args.indexOf('--filter') + 1];
      const kv = f.slice('label='.length);
      const want = kv.slice(kv.indexOf('=') + 1);
      const ids = Object.keys(w.containers).filter((id) => !w.containers[id].removed && w.containers[id].label === want);
      return ok(ids.map((id) => `${id}${NL}`).join(''));
    }
    if (args[0] === 'rm') {
      const id = full(args[args.length - 1]);
      if (!id || w.containers[id].removed) return no('Error: No such container');
      w.containers[id].removed = true;
      w.containers[id].running = false;
      return ok(`${id}${NL}`);
    }
    return no(`the stand-in has no answer for: docker ${args.join(' ')}`);
  };

  w.neo4j = {
    connect: ({ uri, user, password }) => {
      w.connects.push({ uri, user, password });
      return {
        run: async (cypher) => {
          w.cypher.push(cypher);
          if (/^RETURN 1\b/.test(cypher)) { if (o.neo4jNeverAnswers) throw new Error('the stand-in refused the connection'); return [{ ok: 1 }]; }
          const m = /^CREATE (CONSTRAINT|INDEX) (\S+)/.exec(cypher);
          if (m) {
            if (o.failStatement === m[2]) throw new Error('the stand-in refused the statement');
            (m[1] === 'CONSTRAINT' ? w.made.constraints : w.made.indexes).push(m[2]);
            return [];
          }
          if (/^SHOW CONSTRAINTS/.test(cypher)) return w.made.constraints.filter((n) => n !== o.missing).map((name) => ({ name }));
          if (/^SHOW INDEXES/.test(cypher)) return [...w.made.indexes, ...w.made.constraints].filter((n) => n !== o.missing).map((name) => ({ name }));
          throw new Error(`the stand-in has no answer for ${cypher}`);
        },
        close: async () => {},
      };
    },
  };

  w.spawnServer = (spec) => {
    if (o.failSpawn) throw new Error('the stand-in refused the spawn');
    const pid = 61000 + w.spawned.length;
    w.spawned.push(spec);
    w.procs[pid] = { alive: !o.serverExits, command: [spec.command, ...spec.args].join(' '), startTime: 'Wed Dec  9 10:00:00 2026' };
    if (!o.serverNeverLogs) {
      const port = spec.env.CONTROL_PANEL_PORT;
      fs.appendFileSync(spec.log, `Brainstorm Control Panel running on HTTP port ${port}${NL}Listening on 127.0.0.1 (CONTROL_PANEL_HOST).${NL}`);
    }
    return { pid };
  };
  const live = (pid) => !!(w.procs[pid] && w.procs[pid].alive);
  w.processes = {
    alive: (pid) => live(pid),
    commandLine: (pid) => (live(pid) ? w.procs[pid].command : null),
    startTime: (pid) => (live(pid) && w.procs[pid].startTime ? w.procs[pid].startTime : null),
    procStartTime: (pid) => (live(pid) && Number.isFinite(w.procs[pid].procStart) ? w.procs[pid].procStart : null),
    kill: (pid, signal) => {
      w.kills.push([pid, signal]);
      if (w.procs[pid] && !(o.ignoresTerm && signal === 'SIGTERM')) w.procs[pid].alive = false;
    },
  };
  return w;
}

/** A whole `up` with the stand-ins: { code, w, dir, record, conf }. */
async function upWith(o = {}, extra = []) {
  const w = world(o);
  const dir = o.dir || freshRunDir();
  const argv = ['up', '--admin', ADMIN.npub, '--run-dir', dir, ...extra];
  if (o.beforeMain) o.beforeMain(w, dir);
  const code = await script().main(argv, w);
  const runJson = path.join(dir, 'run.json');
  const record = fs.existsSync(runJson) ? JSON.parse(read(runJson)) : null;
  const confFile = path.join(dir, 'brainstorm.conf');
  const conf = fs.existsSync(confFile) ? read(confFile) : null;
  return { code, w, dir, record, conf };
}

/** A conf's value for a key, as the conf writes it (quotes stripped). */
function confValue(text, key) {
  const m = new RegExp(`^(?:export )?${key}=(.*)$`, 'm').exec(text);
  if (!m) return null;
  const v = m[1];
  return /^(["']).*\1$/.test(v) ? v.slice(1, -1) : v;
}

/** The secrets a run's conf holds. */
function secretsOf(conf) {
  return { password: confValue(conf, 'NEO4J_PASSWORD'), session: confValue(conf, 'SESSION_SECRET') };
}

/** Run `code` in a child node with `env`, from `cwd`; the JSON it writes to stdout. console.log is silenced first. */
function child(code, env, cwd) {
  const r = spawnSync(process.execPath, ['-e', `console.log = () => {}; console.error = () => {}; ${code}`], { env, cwd, encoding: 'utf8', timeout: 60000 });
  assert(r.status === 0, `the child failed (${r.status}): ${(r.stderr || '').split(NL).slice(-6).join(' | ')}`);
  return JSON.parse(r.stdout);
}

/** A minimal environment for a child that reads a conf: no setting of the suite's own reaches it. */
function bareEnv(extra) {
  return { PATH: process.env.PATH, HOME: real(tmp('rfc-home-')), ...extra };
}

// ── AC1: the command ───────────────────────────────────────────────────────────────────────────────────────────────

test('RA1: up takes --admin as npub or hex (to one hex), twice, and every other flag; down and status take --name and --run-dir alone', () => {
  const { parseArgs } = part('args');
  const a = parseArgs(['up', '--admin', ADMIN.npub]);
  const b = parseArgs(['up', '--admin', ADMIN.hex.toUpperCase()]);
  assert(a.command === 'up' && show(a.admins) === show([ADMIN.hex]) && show(b.admins) === show([ADMIN.hex]), `npub and hex parse to one hex; got ${show([a.admins, b.admins])}`);
  const c = parseArgs(['up', '--admin', ADMIN.npub, '--admin', ADMIN2.hex, '--owner', OWNER.npub, '--name', 'two-1', '--run-dir', '/x/y',
    '--port', '1234', '--bolt-port=2345', '--redis-port', '3456']);
  assert(show(c.admins) === show([ADMIN.hex, ADMIN2.hex]), `two --admin give two; got ${show(c.admins)}`);
  assert(c.owner === OWNER.hex && c.name === 'two-1' && c.runDir === '/x/y' && c.port === 1234 && c.boltPort === 2345 && c.redisPort === 3456,
    `every flag of up parses; got ${show(c)}`);
  const d = parseArgs(['up', '--admin', ADMIN.hex]);
  assert(d.owner === null && d.name === 'default' && d.runDir === null, `defaults: no owner, name default, no run folder; got ${show(d)}`);
  for (const cmd of ['down', 'status']) {
    const p = parseArgs([cmd, '--name', 'abc', '--run-dir', '/r']);
    assert(p.command === cmd && p.name === 'abc' && p.runDir === '/r', `${cmd} takes --name and --run-dir; got ${show(p)}`);
    for (const flag of [['--admin', ADMIN.hex], ['--owner', ADMIN.hex], ['--port', '1'], ['--bolt-port', '1'], ['--redis-port', '1']]) {
      let threw = null;
      try { parseArgs([cmd, ...flag]); } catch (e) { threw = e; }
      assert(threw && threw.exitCode === 2, `${cmd} refuses ${flag[0]} as a usage error; got ${threw ? threw.message : 'no refusal'}`);
    }
  }
});

test('RA2: each usage error exits 2 with one line, no call to docker and no folder made', async () => {
  const bad = [
    [], ['launch'], ['up', '--admin', ADMIN.hex, '--frobnicate', 'x'], ['up', '--admin'], ['up'],
    ['up', '--admin', ADMIN.hex.slice(1)], ['up', '--admin', `${ADMIN.npub.slice(0, -1)}${ADMIN.npub.endsWith('q') ? 'p' : 'q'}`],
    ['up', '--admin', ADMIN.nsec], ['up', '--admin', ADMIN.hex, '--port', '0'], ['up', '--admin', ADMIN.hex, '--port', '70000'],
    ['up', '--admin', ADMIN.hex, '--port', 'abc'], ['up', '--admin', ADMIN.hex, '--name', 'Abc'], ['up', '--admin', ADMIN.hex, '--name', 'a/b'],
    ['up', '--admin', ADMIN.hex, '--name', 'a'.repeat(25)], ['up', '--admin', ADMIN.hex, '--name', ''],
    ['up', '--admin', ADMIN.hex, '--name', '-ab'], ['up', '--admin', ADMIN.hex, '--name=-ab'],
    ['up', '--admin', ADMIN.hex, '--port', '17778', '--bolt-port', '17778'], ['up', '--admin', ADMIN.hex, '--redis-port', '17687'],
    ['up', '--admin', ADMIN.hex, '--run-dir='], ['down', '--run-dir='], ['status', '--run-dir='],
    ['up', '--admin', ADMIN.hex, '--name', 'a', '--name', 'b'], ['up', '--admin', ADMIN.hex, '--port', '1234', '--port=1235'],
    ['down', '--name', 'a', '--name', 'b'], ['up', '--admin', ADMIN.hex, '--owner', OWNER.hex, '--owner', OWNER.hex],
  ];
  for (const argv of bad) {
    const w = world();
    const dir = freshRunDir();
    const code = await script().main([...argv, ...(argv[0] === 'up' && !argv.includes('--run-dir') ? ['--run-dir', dir] : [])], w);
    assert(code === 2, `${show(argv)}: exit 2; got ${code}`);
    assert(w.stderrText.trim().split(NL).length === 1, `${show(argv)}: one line on stderr; got ${show(w.stderrText)}`);
    assert(w.stdoutText === '', `${show(argv)}: nothing on stdout; got ${show(w.stdoutText)}`);
    assert(w.calls.length === 0, `${show(argv)}: no call to docker; got ${show(w.calls)}`);
    assert(!fs.existsSync(dir) && fs.readdirSync(w.tmpdir).length === 0, `${show(argv)}: no folder made`);
  }
});

test('RA3: a bad --admin, a bad --owner and an nsec are named by their flag, never by the value given', async () => {
  const cases = [
    [['--admin', 'f'.repeat(63)], '--admin', 'f'.repeat(63)],
    [['--admin', ADMIN.hex, '--owner', 'npub1notakey'], '--owner', 'npub1notakey'],
    [['--admin', ADMIN.nsec], '--admin', ADMIN.nsec],
    [['--admin', ADMIN.hex, '--owner', OWNER.nsec], '--owner', OWNER.nsec],
  ];
  for (const [flags, flag, value] of cases) {
    const w = world();
    const code = await script().main(['up', ...flags, '--run-dir', freshRunDir()], w);
    assert(code === 2 && w.stderrText.includes(flag), `${flag}: exit 2, named; got ${code} ${show(w.stderrText)}`);
    assert(!w.stderrText.includes(value) && !w.stderrText.includes(value.slice(5, 25)), `${flag}: the value given is never printed; got ${show(w.stderrText)}`);
  }
});

// ── AC2: the run folder ────────────────────────────────────────────────────────────────────────────────────────────

test('RF1: the default folder is tapestry-checkout-<name> under the temp folder; --run-dir wins', async () => {
  const { defaultRunDir } = part('run-folder');
  const t = real(tmp('rfc-t-'));
  assert(defaultRunDir('default', t) === path.join(t, 'tapestry-checkout-default'), `got ${defaultRunDir('default', t)}`);
  assert(defaultRunDir('two', t) === path.join(t, 'tapestry-checkout-two'), `got ${defaultRunDir('two', t)}`);
  const w = world();
  const code = await script().main(['up', '--admin', ADMIN.hex], w);
  assert(code === 0 && fs.existsSync(path.join(w.tmpdir, 'tapestry-checkout-default', 'run.json')), `up with no --run-dir uses the temp folder; got ${code} ${w.stderrText}`);
  const dir = freshRunDir();
  const w2 = world({ tmpdir: w.tmpdir });
  await script().main(['up', '--admin', ADMIN.hex, '--name', 'other', '--run-dir', dir], w2);
  assert(fs.existsSync(path.join(dir, 'run.json')) && !fs.existsSync(path.join(w.tmpdir, 'tapestry-checkout-other')), '--run-dir wins over the name\'s default');
});

test('RF2: a folder that holds a file, one inside the checkout, a symlink into it and the checkout itself are refused; an empty one is taken', async () => {
  const full = real(tmp('rfc-full-'));
  fs.writeFileSync(path.join(full, 'x'), 'x');
  const links = real(tmp('rfc-link-'));
  fs.symlinkSync(ROOT, path.join(links, 'checkout'));
  const inside = path.join(ROOT, `.rfc-should-not-exist-${process.pid}`);
  const viaLink = path.join(links, 'checkout', `.rfc-should-not-exist-${process.pid}`);
  for (const [dir, what] of [[full, 'a folder holding a file'], [inside, 'a folder inside the checkout'], [viaLink, 'a symlink into the checkout'], [ROOT, 'the checkout']]) {
    const w = world();
    const code = await script().main(['up', '--admin', ADMIN.hex, '--run-dir', dir], w);
    assert(code === 1, `${what}: refused with exit 1; got ${code} ${show(w.stderrText)}`);
    assert(w.calls.length === 0, `${what}: no call to docker; got ${show(w.calls)}`);
  }
  assert(!fs.existsSync(inside), 'nothing made inside the checkout');
  assert(show(fs.readdirSync(full)) === show(['x']), 'the full folder is as it was');
  const empty = real(tmp('rfc-empty-'));
  const r = await upWith({ dir: empty });
  assert(r.code === 0 && r.record, `an empty existing folder is taken; got ${r.code} ${r.w.stderrText}`);
});

test('RF5: a run folder whose parent doesn\'t exist, or that another user owns, is refused with nothing made; down and status refuse another user\'s run.json', async () => {
  const missingParent = path.join(real(tmp('rfc-parent-')), 'not-made', 'run');
  const w = world();
  const code = await script().main(['up', '--admin', ADMIN.hex, '--run-dir', missingParent], w);
  assert(code === 1 && w.stderrText.includes('does not exist') && w.calls.length === 0, `a missing parent: exit 1, said, no call; got ${code} ${show(w.stderrText)}`);
  assert(!fs.existsSync(path.dirname(missingParent)), 'no parent folder made');
  const empty = real(tmp('rfc-theirs-'));
  const uid = typeof process.getuid === 'function' ? process.getuid() : 0;
  const w2 = world({ uid: uid + 1 });
  const code2 = await script().main(['up', '--admin', ADMIN.hex, '--run-dir', empty], w2);
  assert(code2 === 1 && /another user/.test(w2.stderrText) && w2.calls.length === 0 && fs.readdirSync(empty).length === 0, `another user's folder: refused; got ${code2} ${show(w2.stderrText)}`);
  const r = await upWith();
  for (const cmd of ['down', 'status']) {
    const w3 = world({ uid: uid + 1 });
    const before = filesUnder(r.dir).length;
    const c = await script().main([cmd, '--run-dir', r.dir], w3);
    assert(c === 1 && /another user/.test(w3.stderrText) && w3.calls.length === 0 && w3.stdoutText === '', `${cmd}: another user's run.json refused; got ${c} ${show(w3.stderrText)}`);
    assert(filesUnder(r.dir).length === before, `${cmd}: nothing changed`);
  }
});

test('RF3: after the folder step the folder is mode 700 and run.json (600) holds the run id, name, folder, checkout and ports, before any call to docker', async () => {
  let seen = null;
  const dir = freshRunDir();
  const r = await upWith({
    dir,
    docker: (args, w) => {
      if (w.calls.length === 1) {
        const f = path.join(dir, 'run.json');
        seen = { exists: fs.existsSync(f), dirMode: fs.existsSync(dir) ? mode(dir) : null, fileMode: fs.existsSync(f) ? mode(f) : null, record: fs.existsSync(f) ? JSON.parse(read(f)) : null };
      }
      return null;
    },
  }, ['--name', 'rf3']);
  assert(r.code === 0, `up succeeds; got ${r.code} ${r.w.stderrText}`);
  assert(seen && seen.exists, 'run.json is there before the first call to docker');
  assert(seen.dirMode === 0o700 && seen.fileMode === 0o600, `modes 700 and 600; got ${show(seen)}`);
  const rec = seen.record;
  assert(/^[0-9a-f]{32}$/.test(rec.runId), `a run id of 32 hex characters; got ${show(rec.runId)}`);
  assert(rec.name === 'rf3' && rec.runDir === dir && rec.checkout === ROOT, `name, folder, checkout; got ${show(rec)}`);
  assert(show(rec.ports) === show({ server: 17778, bolt: 17687, redis: 16379 }), `the ports; got ${show(rec.ports)}`);
});

test('RF4: run.json after a whole up holds the containers, the pid, the command line, the assistant, the admins and the owner, and no secret', async () => {
  const r = await upWith({}, ['--owner', OWNER.npub, '--admin', ADMIN2.hex]);
  assert(r.code === 0, `up succeeds; got ${r.code} ${r.w.stderrText}`);
  const rec = r.record;
  const ids = Object.keys(r.w.containers);
  assert(rec.containers.length === 2 && rec.containers.every((c) => ids.includes(c.id)), `both containers' ids; got ${show(rec.containers)}`);
  assert(rec.containers.map((c) => c.name).sort().join() === ['tapestry-checkout-default-neo4j', 'tapestry-checkout-default-redis'].join(), `both names; got ${show(rec.containers)}`);
  assert(Number.isInteger(rec.server.pid) && Array.isArray(rec.server.command) && rec.server.command.includes(CONTROL_PANEL), `the pid and the command line; got ${show(rec.server)}`);
  assert(rec.server.startTime === r.w.procs[rec.server.pid].startTime, `the server's start time, as ps gives it; got ${show(rec.server.startTime)}`);
  assert(rec.dockerId === r.w.daemonId, `the id of the Docker daemon up used; got ${show(rec.dockerId)}`);
  assert(mode(path.join(r.dir, 'tmp')) === 0o700 && r.w.spawned[0].env.TMPDIR === path.join(r.dir, 'tmp'), 'the server\'s TMPDIR is the run\'s tmp/, mode 700');
  assert(HEX64.test(rec.assistant.pubkey), `the assistant's pubkey; got ${show(rec.assistant)}`);
  assert(show(rec.admins) === show([ADMIN.hex, ADMIN2.hex]) && rec.owner === OWNER.hex, `admins and owner in hex; got ${show([rec.admins, rec.owner])}`);
  const { password, session } = secretsOf(r.conf);
  const text = read(path.join(r.dir, 'run.json'));
  assert(password && session && !text.includes(password) && !text.includes(session), 'run.json holds neither secret');
});

// ── AC3: the containers ────────────────────────────────────────────────────────────────────────────────────────────

test('RD1: the two docker run argument lists', async () => {
  const r = await upWith({}, ['--name', 'rd1', '--bolt-port', '27687', '--redis-port', '26379', '--port', '27778']);
  assert(r.code === 0, `up succeeds; got ${r.code} ${r.w.stderrText}`);
  const runs = r.w.calls.filter((c) => c[0] === 'run');
  assert(runs.length === 2, `two docker run; got ${show(runs)}`);
  const [neo, red] = runs;
  const label = `${LABEL}=${r.record.runId}`;
  assert(neo[1] === '-d' && neo[neo.indexOf('--name') + 1] === 'tapestry-checkout-rd1-neo4j' && neo[neo.indexOf('--label') + 1] === label, `neo4j: run -d, name, label; got ${show(neo)}`);
  const ps = (a) => a.filter((x, i) => a[i - 1] === '-p' || a[i - 1] === '--publish');
  assert(show(ps(neo)) === show(['127.0.0.1:27687:7687']), `neo4j publishes bolt on 127.0.0.1 alone; got ${show(ps(neo))}`);
  assert(neo[neo.indexOf('--env-file') + 1] === path.join(r.dir, 'neo4j.env'), `--env-file is the run's neo4j.env; got ${show(neo)}`);
  const has = (a, re) => a.some((x) => re.test(x));
  assert(neo[neo.indexOf('--memory') + 1] === '2g', `a memory limit of 2g; got ${show(neo)}`);
  assert(has(neo, /^NEO4J_server_memory_heap_max__size=768m$/) && has(neo, /^NEO4J_server_memory_heap_initial__size=768m$/) && has(neo, /^NEO4J_server_memory_pagecache_size=384m$/),
    `heap 768m and page cache 384m; got ${show(neo)}`);
  assert(has(neo, /^NEO4J_dbms_usage__report_enabled=false$/), `usage reporting off; got ${show(neo)}`);
  assert(has(neo, /^NEO4J_PLUGINS=\["apoc"\]$/), `APOC from the image; got ${show(neo)}`);
  assert(neo[neo.length - 1] === 'neo4j:5.26', `the image last; got ${neo[neo.length - 1]}`);
  const { password } = secretsOf(r.conf);
  assert(!neo.some((x) => x.includes(password)) && !neo.some((x) => /NEO4J_AUTH/.test(x)), 'no argument holds the password or NEO4J_AUTH');
  assert(red[1] === '-d' && red[red.indexOf('--name') + 1] === 'tapestry-checkout-rd1-redis' && red[red.indexOf('--label') + 1] === label, `redis: run -d, name, label; got ${show(red)}`);
  assert(show(ps(red)) === show(['127.0.0.1:26379:6379']) && red[red.length - 1] === 'redis:7-alpine', `redis on 127.0.0.1 alone, image last; got ${show(red)}`);
  for (const a of runs) {
    for (const bad of ['--rm', '-P', '--publish-all', '--privileged', '-v', '--volume', '--mount']) assert(!a.includes(bad), `no ${bad}; got ${show(a)}`);
    assert(!a.some((x, i) => (x === '--network' || x === '--net') && a[i + 1] === 'host') && !a.includes('--network=host'), `no host network; got ${show(a)}`);
  }
});

test('RD2: a container of either name already there: up refuses, and runs, removes, stops and kills nothing', async () => {
  for (const name of ['tapestry-checkout-rd2-neo4j', 'tapestry-checkout-rd2-redis']) {
    const r = await upWith({ existing: [name] }, ['--name', 'rd2']);
    assert(r.code === 1 && r.w.stderrText.includes(name), `${name}: refused, named; got ${r.code} ${show(r.w.stderrText)}`);
    const acted = r.w.calls.filter((c) => ['run', 'rm', 'stop', 'kill'].includes(c[0]) || (c[0] === 'container' && ['rm', 'stop', 'kill'].includes(c[1])));
    assert(acted.length === 0, `${name}: no run, rm, stop or kill; got ${show(acted)}`);
  }
  const r = await upWith({ existing: ['tapestry-checkout-rd2-neo4j-old', 'xtapestry-checkout-rd2-redis'] }, ['--name', 'rd2']);
  assert(r.code === 0, `a name that only holds the run's is not the run's; got ${r.code} ${r.w.stderrText}`);
});

test('RD3: every call through a whole up and a whole down is docker with an argument list, and none is a shell', async () => {
  const r = await upWith();
  assert(r.code === 0, `up succeeds; got ${r.code} ${r.w.stderrText}`);
  const code = await script().main(['down', '--run-dir', r.dir], r.w);
  assert(code === 0, `down succeeds; got ${code} ${r.w.stderrText}`);
  assert(r.w.calls.length > 0, 'calls were recorded');
  for (const c of r.w.calls) {
    assert(!['sh', 'bash', '-c', '/bin/sh'].includes(c[0]) && !c.includes('-c'), `no shell: ${show(c)}`);
  }
  const src = [SCRIPT, ...filesUnder(PARTS)].map(read).join(NL);
  assert(!/shell\s*:\s*true/.test(src), 'no spawn with shell: true');
  assert(!/\bexecSync\b/.test(src) && !/\{[^}]*\bexec\b[^}]*\}\s*=\s*require\(['"]child_process['"]\)/.test(src) && !/child_process['"]\)\.exec\b/.test(src),
    'no exec or execSync from child_process, which run a shell');
});

test('RD4: inspect reads the run\'s label by its key from JSON: no label is no run id, a label with spaces shifts nothing, and an answer it can\'t read throws', () => {
  const { inspect, INSPECT_FORMAT } = part('docker');
  const id = 'f'.repeat(64);
  const answer = (stdout) => () => ({ status: 0, stdout, stderr: '' });
  assert(/json \.Config\.Labels/.test(INSPECT_FORMAT), `the labels are asked for as JSON; got ${show(INSPECT_FORMAT)}`);
  for (const labels of ['null', '{}', '{"other":"x"}']) {
    const got = inspect(answer(`${id} true ${labels}${NL}`), 'x');
    assert(got && got.id === id && got.runId === null && got.running === true, `${labels}: no run id; got ${show(got)}`);
  }
  const got = inspect(answer(`${id} false {"a b":"c d e",${show(LABEL)}:${show('1'.repeat(32))}}${NL}`), 'x');
  assert(got.runId === '1'.repeat(32) && got.running === false, `the label by its key; got ${show(got)}`);
  for (const bad of [`${id}  true${NL}`, `${id} true {not json}${NL}`, `nothex true {}${NL}`, '']) {
    let threw = false;
    try { inspect(answer(bad), 'x'); } catch { threw = true; }
    assert(threw, `an answer it can't read throws: ${show(bad)}`);
  }
  assert(inspect(() => ({ status: 1, stdout: '', stderr: 'Error: No such container: x' }), 'x') === null, 'no such container is gone');
  let threw = null;
  try { inspect(() => ({ status: 1, stdout: '', stderr: 'Cannot connect to the Docker daemon' }), 'x'); } catch (e) { threw = e; }
  assert(threw && /Cannot connect/.test(threw.message), `any other failure throws, naming docker's words; got ${threw ? threw.message : 'no throw'}`);
});

// ── AC4: the ports ─────────────────────────────────────────────────────────────────────────────────────────────────

/** A port free on 127.0.0.1 now. */
function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
}

test('RP1: the defaults are 17778, 17687 and 16379', () => {
  const p = part('args').parseArgs(['up', '--admin', ADMIN.hex]);
  assert(p.port === 17778 && p.boltPort === 17687 && p.redisPort === 16379, `got ${show(p)}`);
});

test('RP2: a taken port is refused before anything starts, naming the port and its flag', async () => {
  const { portFree } = part('ports');
  for (const flag of ['--port', '--bolt-port', '--redis-port']) {
    const ports = { '--port': await freePort(), '--bolt-port': await freePort(), '--redis-port': await freePort() };
    const holder = net.createServer();
    await new Promise((resolve) => holder.listen(ports[flag], '127.0.0.1', resolve));
    try {
      const dir = freshRunDir();
      const w = world({ portFree });
      const code = await script().main(['up', '--admin', ADMIN.hex, '--run-dir', dir, ...Object.entries(ports).flat().map(String)], w);
      assert(code === 1, `${flag} taken: exit 1; got ${code} ${w.stderrText}`);
      assert(w.stderrText.includes(String(ports[flag])) && w.stderrText.includes(flag), `${flag}: the message names ${ports[flag]} and ${flag}; got ${show(w.stderrText)}`);
      assert(w.calls.length === 0, `${flag}: no call to docker; got ${show(w.calls)}`);
    } finally { await new Promise((resolve) => holder.close(resolve)); }
  }
});

test('RP3: two runs named a and b with their own ports share no container, port or folder', () => {
  const { parseArgs } = part('args');
  const { defaultRunDir } = part('run-folder');
  const { containerNames } = part('docker');
  const a = parseArgs(['up', '--admin', ADMIN.hex, '--name', 'a']);
  const b = parseArgs(['up', '--admin', ADMIN.hex, '--name', 'b', '--port', '17779', '--bolt-port', '17688', '--redis-port', '16380']);
  const names = [...Object.values(containerNames('a')), ...Object.values(containerNames('b'))];
  const ports = [a.port, a.boltPort, a.redisPort, b.port, b.boltPort, b.redisPort];
  assert(new Set(names).size === 4 && new Set(ports).size === 6, `distinct names and ports; got ${show([names, ports])}`);
  assert(defaultRunDir('a', os.tmpdir()) !== defaultRunDir('b', os.tmpdir()), 'distinct folders');
});

// ── AC5: the secrets ───────────────────────────────────────────────────────────────────────────────────────────────

test('RS1: the password and the session secret are each 64 hex characters, and differ between two runs', async () => {
  const crypto = require('crypto');
  const one = await upWith({ random: crypto.randomBytes });
  const two = await upWith({ random: crypto.randomBytes });
  const s1 = secretsOf(one.conf);
  const s2 = secretsOf(two.conf);
  for (const s of [s1, s2]) assert(HEX64.test(s.password) && HEX64.test(s.session) && s.password !== s.session, `64 hex each; got lengths ${show([s.password && s.password.length, s.session && s.session.length])}`);
  assert(s1.password !== s2.password && s1.session !== s2.session, 'two runs, two of each');
  const { makeSecrets } = part('conf');
  const a = makeSecrets(crypto.randomBytes);
  const b = makeSecrets(crypto.randomBytes);
  assert(HEX64.test(a.neo4jPassword) && HEX64.test(a.sessionSecret) && a.neo4jPassword !== b.neo4jPassword, `makeSecrets from the system's random source; got ${show(Object.keys(a))}`);
});

test('RS2: only brainstorm.conf and neo4j.env hold a secret, each mode 600; no output and no argument does', async () => {
  const r = await upWith();
  assert(r.code === 0, `up succeeds; got ${r.code} ${r.w.stderrText}`);
  const { password, session } = secretsOf(r.conf);
  const holders = filesUnder(r.dir).filter((f) => { const t = read(f); return t.includes(password) || t.includes(session); }).map((f) => path.relative(r.dir, f)).sort();
  assert(show(holders) === show(['brainstorm.conf', 'neo4j.env']), `the files that hold a secret; got ${show(holders)}`);
  const env = read(path.join(r.dir, 'neo4j.env'));
  assert(env.includes(password) && !env.includes(session), 'neo4j.env holds the password alone');
  assert(mode(path.join(r.dir, 'brainstorm.conf')) === 0o600 && mode(path.join(r.dir, 'neo4j.env')) === 0o600, 'both mode 600');
  const said = r.w.stdoutText + r.w.stderrText;
  assert(!said.includes(password) && !said.includes(session), 'nothing printed holds a secret');
  const args = [...r.w.calls.flat(), ...r.w.spawned.flatMap((s) => [s.command, ...s.args])];
  assert(!args.some((a) => a.includes(password) || a.includes(session)), 'no argument holds a secret');
});

// ── AC6: the assistant's key ───────────────────────────────────────────────────────────────────────────────────────

test('RK1: the key store holds a master key (64 hex, 600) and the assistant, which a new SecureKeyStorage reads back', async () => {
  const r = await upWith();
  assert(r.code === 0, `up succeeds; got ${r.code} ${r.w.stderrText}`);
  const keys = path.join(r.dir, 'data', 'secure-keys');
  const master = path.join(keys, '.master-key');
  assert(/^[0-9a-f]{64}\s*$/.test(read(master)) && mode(master) === 0o600, `.master-key is 64 hex, mode 600; mode ${mode(master).toString(8)}`);
  const file = path.join(keys, 'tapestry-assistant.json');
  assert(fs.existsSync(file), 'tapestry-assistant.json is there');
  const { SecureKeyStorage } = require(KEY_STORE);
  const back = await withEnv({ RELAY_KEY_MASTER_KEY: undefined, RELAY_KEY_STORAGE: undefined }, async () => (await captured(() => new SecureKeyStorage({ storagePath: keys }).getRelayKeys('tapestry-assistant'))).result);
  assert(back && back.pubkey === r.record.assistant.pubkey && back.pubkey === confValue(r.conf, 'BRAINSTORM_RELAY_PUBKEY'), `the stored pubkey is run.json's and the conf's; got ${show(back && back.pubkey)}`);
  assert(NT.nip19.decode(back.npub).data === back.pubkey && confValue(r.conf, 'BRAINSTORM_RELAY_NPUB') === back.npub, 'the npub decodes to it, and the conf names it');
  const stored = read(file);
  assert(HEX64.test(back.privkey) && !stored.includes(back.privkey) && !stored.includes(back.nsec), 'the file holds the secret key in neither form');
  const said = r.w.stdoutText + r.w.stderrText;
  assert(!said.includes(back.privkey) && !said.includes(back.nsec), 'up printed neither');
});

test('RK2: with RELAY_KEY_MASTER_KEY in the environment, the stored key still opens with the file\'s master key alone', async () => {
  const { makeAssistantKey } = part('assistant-key');
  const dir = real(tmp('rfc-keys-'));
  const keys = path.join(dir, 'secure-keys');
  const made = await withEnv({ RELAY_KEY_MASTER_KEY: 'ff'.repeat(32), RELAY_KEY_STORAGE: 'sqlite' }, async () => (await captured(() => makeAssistantKey({ keysDir: keys, random: require('crypto').randomBytes }))).result);
  const { SecureKeyStorage } = require(KEY_STORE);
  const back = await withEnv({ RELAY_KEY_MASTER_KEY: undefined, RELAY_KEY_STORAGE: undefined }, async () => (await captured(() => new SecureKeyStorage({ storagePath: keys }).getRelayKeys('tapestry-assistant'))).result);
  assert(back && back.pubkey === made.pubkey, `opens with the file's master key; got ${show(back && back.pubkey)} for ${made.pubkey}`);
});

test('RK3: two runs make two keys, and the key step prints no secret', async () => {
  const { makeAssistantKey } = part('assistant-key');
  const { SecureKeyStorage } = require(KEY_STORE);
  const made = [];
  for (let i = 0; i < 2; i++) {
    const keys = path.join(real(tmp('rfc-keys-')), 'secure-keys');
    const { result, text } = await withEnv({ RELAY_KEY_MASTER_KEY: undefined, RELAY_KEY_STORAGE: undefined }, () => captured(() => makeAssistantKey({ keysDir: keys, random: require('crypto').randomBytes })));
    const back = (await captured(() => new SecureKeyStorage({ storagePath: keys }).getRelayKeys('tapestry-assistant'))).result;
    assert(!text.includes(back.privkey) && !text.includes(back.nsec), 'the step printed no secret');
    assert(!show(result).includes(back.privkey) && !show(result).includes(back.nsec), 'the step answers no secret');
    made.push(result.pubkey);
  }
  assert(HEX64.test(made[0]) && made[0] !== made[1], `two keys; got ${show(made)}`);
});

test('RK4: a key that reads back as another key is refused', async () => {
  const { makeAssistantKey } = part('assistant-key');
  const { SecureKeyStorage } = require(KEY_STORE);
  class Swapped extends SecureKeyStorage {
    async getRelayKeys(slot) { const k = await super.getRelayKeys(slot); const other = keyPair(); return { ...k, pubkey: other.hex, npub: other.npub }; }
  }
  let err = null;
  try { await captured(() => makeAssistantKey({ keysDir: path.join(real(tmp('rfc-keys-')), 'secure-keys'), random: require('crypto').randomBytes, SecureKeyStorage: Swapped })); } catch (e) { err = e; }
  assert(err && /read back/.test(err.message), `refused; got ${err ? err.message : 'no refusal'}`);
});

// ── AC7: the constraints and indexes ───────────────────────────────────────────────────────────────────────────────

test('RC1: the setup script\'s statements are 26, 8 constraints and 18 indexes, each CREATE … IF NOT EXISTS', () => {
  const { readStatements } = part('schema');
  const st = readStatements(read(SETUP_SCHEMA));
  assert(st.length === 26, `26 statements; got ${st.length}`);
  assert(st.filter((s) => s.startsWith('CREATE CONSTRAINT ')).length === 8 && st.filter((s) => s.startsWith('CREATE INDEX ')).length === 18, `8 and 18; got ${show(st.map((s) => s.slice(0, 18)))}`);
  for (const s of st) assert(s.trim() === s && s.length > 0 && s.includes(' IF NOT EXISTS ') && !s.includes(';'), `each a whole statement: ${show(s)}`);
});

test('RC2: their names are exactly EXPECTED_CONSTRAINTS and EXPECTED_INDEXES, none twice', () => {
  const { readStatements, statementNames } = part('schema');
  const { constraints, indexes } = statementNames(readStatements(read(SETUP_SCHEMA)));
  const { EXPECTED_CONSTRAINTS, EXPECTED_INDEXES } = require(EXPECTED_SCHEMA);
  const same = (a, b) => a.length === b.length && new Set(a).size === a.length && [...a].sort().join() === [...b].sort().join();
  assert(same(constraints, EXPECTED_CONSTRAINTS), `constraints: ${show(constraints)} vs ${show(EXPECTED_CONSTRAINTS)}`);
  assert(same(indexes, EXPECTED_INDEXES), `indexes: ${show(indexes)} vs ${show(EXPECTED_INDEXES)}`);
});

test('RC3: the reader reads the text it is given: a 27th statement is read, and a text with no CYPHER_COMMAND throws', () => {
  const { readStatements } = part('schema');
  const text = read(SETUP_SCHEMA).replace(/^CYPHER_COMMAND="/m, 'CYPHER_COMMAND="\nCREATE INDEX extra_one IF NOT EXISTS FOR (n:Extra) ON (n.one);');
  assert(readStatements(text).length === 27, `27; got ${readStatements(text).length}`);
  let threw = false;
  try { readStatements('#!/bin/bash\necho nothing here\n'); } catch { threw = true; }
  assert(threw, 'no CYPHER_COMMAND throws');
});

test('RC4: each statement runs once, alone, in order; a name SHOW leaves out is refused and named', async () => {
  const { readStatements, applySchema } = part('schema');
  const st = readStatements(read(SETUP_SCHEMA));
  const w = world();
  const db = w.neo4j.connect({ uri: 'bolt://127.0.0.1:9', user: 'neo4j', password: 'x' });
  await applySchema(db, st);
  const creates = w.cypher.filter((c) => c.startsWith('CREATE '));
  assert(show(creates) === show(st), 'each statement once, alone, in the script\'s order');
  const w2 = world({ missing: 'tags_address' });
  let err = null;
  try { await applySchema(w2.neo4j.connect({}), st); } catch (e) { err = e; }
  assert(err && err.message.includes('tags_address'), `refused, naming the name; got ${err ? err.message : 'no refusal'}`);
  const w3 = world({ missing: 'nostrUser_hops' });
  err = null;
  try { await applySchema(w3.neo4j.connect({}), st); } catch (e) { err = e; }
  assert(err && err.message.includes('nostrUser_hops'), `an index left out is refused too; got ${err ? err.message : 'no refusal'}`);
  const r = await upWith({ missing: 'nostrEvent_kind' });
  assert(r.code === 1 && r.w.stderrText.includes('nostrEvent_kind'), `up stops there; got ${r.code} ${show(r.w.stderrText)}`);
});

// ── Shared: what the branch changed ────────────────────────────────────────────────────────────────────────────────

function git(args) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}
/** The files this branch changed against its base, or null when there is no base to diff against. */
function changedOnBranch() {
  let base = null;
  for (const ref of ['origin/staging', 'origin/main']) { base = git(['merge-base', 'HEAD', ref]); if (base) break; }
  if (!base) return null;
  return [
    ...(git(['diff', '--name-only', base]) || '').split(NL),
    ...(git(['ls-files', '--others', '--exclude-standard']) || '').split(NL),
  ].filter(Boolean);
}

test('RC5: the setup script is not changed', () => {
  const changed = changedOnBranch();
  if (!changed) { console.log('        (no origin/staging or origin/main to diff against)'); return 'skip'; }
  assert(!changed.includes('setup/neo4jConstraintsAndIndexes.sh'), 'setup/neo4jConstraintsAndIndexes.sh is unchanged');
});

// ── AC8: the conf ──────────────────────────────────────────────────────────────────────────────────────────────────

/** The example rendered for a run of the suite's own: { text, runDir, values }. */
function renderedFor(o = {}) {
  const { confValues, renderConf } = part('conf');
  const runDir = o.runDir || freshRunDir();
  const values = confValues({
    checkout: ROOT, runDir, ports: { server: 17778, bolt: 17687, redis: 16379 },
    admins: o.admins || [ADMIN.hex, ADMIN2.hex], owner: o.owner === undefined ? null : o.owner,
    assistant: { pubkey: 'dd'.repeat(32), npub: NT.nip19.npubEncode('dd'.repeat(32)) },
    secrets: { neo4jPassword: 'a1'.repeat(32), sessionSecret: 'b2'.repeat(32) },
  });
  return { text: renderConf(values), runDir, values };
}

test('RN1: the rendered example: no ${ left, every relay ws://127.0.0.1:9, and the server\'s reader answers the run\'s values', () => {
  const { text, runDir } = renderedFor();
  assert(!text.includes('${'), 'no reference left');
  const relayKeys = ['BRAINSTORM_RELAY_URL', 'BRAINSTORM_DEFAULT_WOT_RELAYS', 'BRAINSTORM_WOT_RELAYS', 'BRAINSTORM_DEFAULT_NIP85_RELAYS', 'BRAINSTORM_NIP85_RELAYS',
    'BRAINSTORM_DEFAULT_NIP85_HOME_RELAY', 'BRAINSTORM_NIP85_HOME_RELAY', 'BRAINSTORM_DEFAULT_POPULAR_GENERAL_PURPOSE_RELAYS', 'BRAINSTORM_POPULAR_GENERAL_PURPOSE_RELAYS'];
  for (const k of relayKeys) assert(confValue(text, k) === 'ws://127.0.0.1:9', `${k} is ws://127.0.0.1:9; got ${show(confValue(text, k))}`);
  const urls = text.match(/wss?:\/\/[^\s'",]+/g) || [];
  assert(urls.every((u) => u === 'ws://127.0.0.1:9'), `no other relay; got ${show([...new Set(urls)])}`);
  const conf = path.join(real(tmp('rfc-conf-')), 'brainstorm.conf');
  fs.writeFileSync(conf, text);
  const keys = ['TASK_QUEUE_ENABLED', 'BRAINSTORM_PUBLISH_LOCAL_ONLY', 'NEO4J_URI', 'REDIS_HOST', 'REDIS_PORT', 'NEO4J_PASSWORD', 'SESSION_SECRET',
    'BRAINSTORM_BASE_DIR', 'BRAINSTORM_LOG_DIR', 'BRAINSTORM_RELAY_PUBKEY', 'BRAINSTORM_MODULE_BASE_DIR'];
  const got = child(`const { getConfigFromFile } = require(${show(path.join(ROOT, 'src/utils/config.js'))}); process.stdout.write(JSON.stringify(Object.fromEntries(${show(keys)}.map((k) => [k, getConfigFromFile(k)]))));`,
    bareEnv({ BRAINSTORM_CONF_PATH: conf }), path.dirname(conf));
  const want = {
    TASK_QUEUE_ENABLED: 'false', BRAINSTORM_PUBLISH_LOCAL_ONLY: 'true', NEO4J_URI: 'bolt://127.0.0.1:17687', REDIS_HOST: '127.0.0.1', REDIS_PORT: '16379',
    NEO4J_PASSWORD: 'a1'.repeat(32), SESSION_SECRET: 'b2'.repeat(32), BRAINSTORM_BASE_DIR: path.join(runDir, 'data'), BRAINSTORM_LOG_DIR: path.join(runDir, 'logs'),
    BRAINSTORM_RELAY_PUBKEY: 'dd'.repeat(32), BRAINSTORM_MODULE_BASE_DIR: `${ROOT}/`,
  };
  assert(show(got) === show(want), `getConfigFromFile answers the run's values;${NL}got  ${show(got)}${NL}want ${show(want)}`);
});

test('RN2: getAdminPubkeys() over the rendered conf answers the admins, in hex, alone; the owner reads unassigned, or the owner\'s hex', () => {
  for (const owner of [null, OWNER.hex]) {
    const { text } = renderedFor({ owner });
    const dir = real(tmp('rfc-conf-'));
    const conf = path.join(dir, 'brainstorm.conf');
    fs.writeFileSync(conf, text);
    const got = child(`const c = require(${show(path.join(ROOT, 'src/utils/config.js'))}); process.stdout.write(JSON.stringify({ admins: c.getAdminPubkeys(), owner: c.getOwnerPubkey() }));`,
      bareEnv({ BRAINSTORM_CONF_PATH: conf, BRAINSTORM_BASE_DIR: path.join(dir, 'data') }), dir);
    assert(show(got.admins) === show([ADMIN.hex, ADMIN2.hex]), `the admins; got ${show(got.admins)}`);
    assert(got.owner === (owner || 'unassigned'), `the owner; got ${show(got.owner)}`);
    assert(confValue(text, 'BRAINSTORM_MANAGER_PUBKEYS') === '', `no admin is also made a manager; got ${show(confValue(text, 'BRAINSTORM_MANAGER_PUBKEYS'))}`);
  }
});

test('RN3: no line of the rendered conf names /var/lib, /var/log, /etc/ or /usr/local', () => {
  const { text } = renderedFor();
  const bad = text.split(NL).filter((l) => !l.startsWith('#') && /\/var\/lib|\/var\/log|\/etc\/|\/usr\/local/.test(l));
  assert(bad.length === 0, `got ${show(bad)}`);
  const comments = text.split(NL).filter((l) => /\/var\/lib|\/var\/log|\/etc\/|\/usr\/local/.test(l));
  assert(comments.length === 0, `no comment names one either; got ${show(comments)}`);
});

/** The keys config/brainstorm.conf.template sets that the example leaves out, each with its reason. */
const LEFT_OUT = {
  BRAINSTORM_NODE_BIN: 'read by the container\'s shell scripts alone, which a run from a checkout does not start; its value would be a path outside the run folder',
  STRFRY_PLUGINS_BASE: 'strfry is not run',
  STRFRY_PLUGINS_DATA: 'strfry is not run',
  BRAINSTORM_NEO4J_BROWSER_URL: 'Neo4j\'s browser port is not published',
};

test('RN4: every key the template sets is in the example, or in the suite\'s list of those left out with a reason', () => {
  const keysOf = (t) => new Set([...t.matchAll(/^(?:export )?([A-Z_][A-Z0-9_]*)=/gm)].map((m) => m[1]));
  const template = keysOf(read(TEMPLATE));
  const example = keysOf(read(EXAMPLE));
  const missing = [...template].filter((k) => !example.has(k) && !LEFT_OUT[k]);
  assert(missing.length === 0, `in the template, not in the example or the list: ${show(missing)}`);
  const stale = Object.keys(LEFT_OUT).filter((k) => example.has(k) || !template.has(k));
  assert(stale.length === 0, `the list names keys the example has or the template lacks: ${show(stale)}`);
  for (const k of ['REDIS_HOST', 'REDIS_PORT', 'BRAINSTORM_RELAY_PUBKEY', 'BRAINSTORM_RELAY_NPUB', 'BRAINSTORM_PUBLISH_LOCAL_ONLY']) assert(example.has(k), `the example sets ${k}`);
});

test('RN5: a run folder whose path holds a $ is refused by the renderer, which names the variable and not the path', async () => {
  const runDir = path.join(real(tmp('rfc-dollar-')), 'run$HOME');
  let err = null;
  try { renderedFor({ runDir }); } catch (e) { err = e; }
  assert(err && /BRAINSTORM_BASE_DIR/.test(err.message) && !err.message.includes(runDir) && !err.message.includes('run$HOME'), `the renderer's refusal; got ${err ? err.message : 'no refusal'}`);
  const r = await upWith({ dir: runDir });
  assert(r.code === 1 && /BRAINSTORM_BASE_DIR/.test(r.w.stderrText), `up stops at the conf; got ${r.code} ${show(r.w.stderrText)}`);
  assert(r.w.calls.filter((c) => c[0] === 'run').length === 0, 'nothing started');
});

test('RN7: a run folder or a checkout whose path holds \' is refused, naming the character, before anything is made', async () => {
  const quoted = path.join(real(tmp("rfc-it's-")), 'run');
  const r = await upWith({ dir: quoted });
  assert(r.code === 1 && r.w.stderrText.includes("holds '") && r.w.calls.length === 0 && !fs.existsSync(quoted), `the run folder: refused; got ${r.code} ${show(r.w.stderrText)}`);
  const w = world();
  w.checkout = path.join(real(tmp('rfc-co-')), "it's-a-checkout");
  const dir = freshRunDir();
  const code = await script().main(['up', '--admin', ADMIN.hex, '--run-dir', dir], w);
  assert(code === 1 && w.stderrText.includes("holds '") && /checkout/.test(w.stderrText) && w.calls.length === 0 && !fs.existsSync(dir), `the checkout: refused; got ${code} ${show(w.stderrText)}`);
});

test('RN8: the renderer gets the run\'s values alone, never the caller\'s environment', async () => {
  const { renderConf } = part('conf');
  const template = path.join(real(tmp('rfc-tpl-')), 'marker.template');
  fs.writeFileSync(template, `export X="\${RFC_MARKER}"${NL}`);
  let err = null;
  let out = null;
  await withEnv({ RFC_MARKER: 'marker' }, async () => { try { out = renderConf({}, { template }); } catch (e) { err = e; } });
  assert(err && !(out || '').includes('marker'), `a variable only the caller has is not the renderer's; got ${show(out)}`);
});

test('RN6: bash -n passes on the rendered conf', () => {
  const { text } = renderedFor({ owner: OWNER.hex });
  const conf = path.join(real(tmp('rfc-conf-')), 'brainstorm.conf');
  fs.writeFileSync(conf, text);
  const r = spawnSync('bash', ['-n', conf], { encoding: 'utf8' });
  assert(r.status === 0, `bash -n: ${r.status}`);
});

// ── AC9: the server ────────────────────────────────────────────────────────────────────────────────────────────────

const DECISION_6 = ['BRAINSTORM_CONF_PATH', 'BRAINSTORM_ROUTER_CONFIG_PATH', 'TAPESTRY_LMDB_LEGACY_PATH', 'BRAINSTORM_SECURE_STORAGE_ENV', 'HOME',
  'CONTROL_PANEL_HOST', 'CONTROL_PANEL_PORT', 'TAPESTRY_LOCAL_TRUST', 'TAPESTRY_API_BASE', 'MEILI_URL', 'TMPDIR'];

/** The environment built for a run of the suite's own, from `callerEnv`. */
function envFor(callerEnv) {
  const { parseConf, serverEnv } = part('conf');
  const { text, runDir } = renderedFor();
  const assignments = parseConf(text);
  return { env: serverEnv({ callerEnv, assignments, runDir, port: 17778 }), assignments, runDir, text };
}

test('RE1: the environment has exactly PATH, LANG, the conf\'s assignments and Decision 6\'s eleven', () => {
  const { env, assignments } = envFor({ PATH: '/usr/bin:/bin', LANG: 'C.UTF-8' });
  const want = new Set(['PATH', 'LANG', ...assignments.map(([k]) => k), ...DECISION_6]);
  const got = new Set(Object.keys(env));
  const extra = [...got].filter((k) => !want.has(k));
  const lacking = [...want].filter((k) => !got.has(k));
  assert(extra.length === 0 && lacking.length === 0, `extra ${show(extra)}, lacking ${show(lacking)}`);
});

test('RE2: nothing else of the caller\'s environment reaches the server', () => {
  const caller = {
    PATH: '/usr/bin:/bin', LANG: 'C.UTF-8', TAPESTRY_LOCAL_TRUST: 'on', TA_PUBKEY: 'ee'.repeat(32), RELAY_KEY_MASTER_KEY: 'ff'.repeat(32),
    NEO4J_PASSWORD: 'caller-password', BRAINSTORM_BASE_DIR: '/var/lib/brainstorm', NODE_ENV: 'production', TAPESTRY_SECURE_KEYS_DIR: '/k', RFC_MARKER: 'marker',
  };
  const { env, runDir } = envFor(caller);
  assert(env.TAPESTRY_LOCAL_TRUST === 'off' && env.NEO4J_PASSWORD === 'a1'.repeat(32) && env.BRAINSTORM_BASE_DIR === path.join(runDir, 'data'), `the run's own values win; got ${show([env.TAPESTRY_LOCAL_TRUST, env.BRAINSTORM_BASE_DIR])}`);
  for (const k of ['TA_PUBKEY', 'RELAY_KEY_MASTER_KEY', 'NODE_ENV', 'TAPESTRY_SETTINGS_PATH', 'TAPESTRY_LMDB_PATH', 'TAPESTRY_BACKUPS_DIR', 'TAPESTRY_SECURE_KEYS_DIR', 'RFC_MARKER']) {
    assert(!(k in env), `${k} is not set`);
  }
  assert(env.PATH === caller.PATH && env.LANG === caller.LANG, 'PATH and LANG are the caller\'s');
  assert(env.CONTROL_PANEL_HOST === '127.0.0.1' && env.CONTROL_PANEL_PORT === '17778' && env.TAPESTRY_API_BASE === 'http://127.0.0.1:17778' && env.MEILI_URL === 'http://127.0.0.1:9',
    `the run's settings; got ${show([env.CONTROL_PANEL_HOST, env.CONTROL_PANEL_PORT, env.TAPESTRY_API_BASE, env.MEILI_URL])}`);
  assert(env.HOME === path.join(runDir, 'home') && env.BRAINSTORM_CONF_PATH === path.join(runDir, 'brainstorm.conf'), 'HOME and the conf are in the run folder');
});

test('RE3: given that environment, the server\'s own readers put every place under the run folder, one key folder, loopback, trust off', () => {
  const { env, runDir } = envFor({ PATH: process.env.PATH, LANG: 'C.UTF-8' });
  fs.mkdirSync(path.join(runDir, 'home'), { recursive: true });
  const r = (p) => show(path.join(ROOT, p));
  const got = child(`
    const ip = require(${r('src/lib/instance-paths.js')});
    const ia = require(${r('src/lib/instance-access.js')});
    const store = require(${r('src/lib/tapestry-store.js')});
    const ls = require(${r('src/operations/catalog/lifecycle/_store.js')});
    const li = require(${r('src/operations/catalog/lifecycle/_identity.js')});
    const settings = require(${r('src/config/settings.js')});
    process.stdout.write(JSON.stringify({
      places: { data: ip.dataDir(), logs: ip.logDir(), conf: ip.confPath(), router: ip.routerConfigPath(), secureEnv: ip.secureStorageEnvFiles(),
        store: store.storePath(), legacy: store.legacyPath(), backups: ls.backupsDir(), lifecycleKeys: li.keysDir(), serverKeys: ip.dataPath('secure-keys'),
        settings: settings.SETTINGS_PATH },
      host: ia.listenHost(), trust: ia.localTrustOn(), problems: ia.problems(),
    }));`, env, path.join(runDir, 'home'));
  const outside = Object.entries(got.places).flatMap(([k, v]) => [].concat(v).map((p) => [k, p])).filter(([, p]) => !p.startsWith(`${runDir}/`));
  assert(outside.length === 0, `every place under the run folder; outside: ${show(outside)}`);
  assert(got.places.lifecycleKeys === got.places.serverKeys, `one key folder; got ${show([got.places.lifecycleKeys, got.places.serverKeys])}`);
  assert(got.host === '127.0.0.1' && got.trust === false && show(got.problems) === '[]', `loopback, trust off, no problem; got ${show([got.host, got.trust, got.problems])}`);
});

test('RE4: the conf reader stops on a line that is a command, and answers what getConfigFromFile does for every assignment', () => {
  const { parseConf } = part('conf');
  for (const line of ['rm -rf x', 'X=$(id)', 'X=`id`', '`id`', 'export X="$(id)"', 'X=a;id', 'X=a b']) {
    let threw = false;
    try { parseConf(`export A="1"${NL}${line}${NL}`); } catch { threw = true; }
    assert(threw, `stops on ${show(line)}`);
  }
  const { text } = renderedFor({ owner: OWNER.hex });
  const assignments = parseConf(text);
  const conf = path.join(real(tmp('rfc-conf-')), 'brainstorm.conf');
  fs.writeFileSync(conf, text);
  const names = assignments.map(([k]) => k);
  const theirs = child(`const { getConfigFromFile } = require(${show(path.join(ROOT, 'src/utils/config.js'))}); process.stdout.write(JSON.stringify(Object.fromEntries(${show(names)}.map((k) => [k, getConfigFromFile(k, '')]))));`,
    bareEnv({ BRAINSTORM_CONF_PATH: conf }), path.dirname(conf));
  const differ = assignments.filter(([k, v]) => theirs[k] !== v && !(v === '' && theirs[k] === ''));
  assert(differ.length === 0, `the two readers differ on ${show(differ.map(([k, v]) => [k, v, theirs[k]]))}`);
});

test('RE5: the spawn is node with the checkout\'s bin/control-panel.js and --run-id, detached, from home/, its output to logs/server.log', async () => {
  const r = await upWith();
  assert(r.code === 0 && r.w.spawned.length === 1, `one spawn; got ${r.code} ${r.w.stderrText}`);
  const s = r.w.spawned[0];
  assert(s.command === process.execPath && show(s.args) === show([CONTROL_PANEL, `--run-id=${r.record.runId}`]), `got ${show([s.command, s.args])}`);
  assert(s.detached === true && s.cwd === path.join(r.dir, 'home') && s.log === path.join(r.dir, 'logs', 'server.log'), `got ${show({ detached: s.detached, cwd: s.cwd, log: s.log })}`);
  assert(show(r.record.server.command) === show([s.command, ...s.args]), 'run.json records the command line');
  assert(s.env.CONTROL_PANEL_HOST === '127.0.0.1' && s.env.TAPESTRY_LOCAL_TRUST === 'off' && !('TA_PUBKEY' in s.env), 'the environment built for the run');
});

// ── AC10: ready, or cleaned up ─────────────────────────────────────────────────────────────────────────────────────

test('RU1: up prints one line of JSON on stdout: the name, the folder, the URL, the assistant, the admins and the owner; exit 0', async () => {
  const { result: r, text: consoleText } = await captured(() => upWith({}, ['--owner', OWNER.hex, '--name', 'ru1', '--port', '27779']));
  assert(consoleText === '', `nothing of up reaches the process's console, so stdout holds the JSON alone; got ${show(consoleText)}`);
  assert(r.code === 0, `exit 0; got ${r.code} ${r.w.stderrText}`);
  const lines = r.w.stdoutText.split(NL).filter(Boolean);
  assert(lines.length === 1, `one line on stdout; got ${show(r.w.stdoutText)}`);
  const o = JSON.parse(lines[0]);
  assert(o.name === 'ru1' && o.runDir === r.dir && o.url === 'http://127.0.0.1:27779' && o.assistantPubkey === r.record.assistant.pubkey
    && show(o.admins) === show([ADMIN.hex]) && o.owner === OWNER.hex, `got ${show(o)}`);
  assert(r.w.stderrText.length > 0, 'progress goes to stderr');
  assert(r.w.cypher.includes('RETURN 1') || r.w.cypher.some((c) => /^RETURN 1\b/.test(c)), 'it waited for Neo4j through the driver');
  const c = r.w.connects[0];
  assert(c && c.uri === 'bolt://127.0.0.1:17687' && c.user === 'neo4j' && c.password === secretsOf(r.conf).password, `the driver gets the run's address and password; got ${show(c && c.uri)}`);
});

/** What a failed up left: the removals it made, the containers it had started, whether it stopped the server. */
function leftBy(r) {
  const removed = r.w.calls.filter((c) => c[0] === 'rm').map((c) => c[c.length - 1]).sort();
  const started = Object.keys(r.w.containers).sort();
  return { removed, started };
}

test('RU2: a failure at each step: exit 1, each container started is removed and no other, the server stopped, the folder kept', async () => {
  class FailingStore { constructor() { throw new Error('the stand-in key store refused'); } }
  const cases = [
    ['the first container', { failRun: 'neo4j' }, 0],
    ['the second container', { failRun: 'redis' }, 1],
    ['Neo4j never answering', { neo4jNeverAnswers: true }, 2],
    ['a statement', { failStatement: 'nostrUser_hops' }, 2],
    ['the key', { SecureKeyStorage: FailingStore }, 0],
    ['the conf', { dir: path.join(real(tmp('rfc-dollar-')), 'run$x') }, 0],
    ['the spawn', { failSpawn: true }, 2],
    ['the server exiting before it answers', { serverExits: true }, 2],
    ['the server never answering', { serverNeverAnswers: true }, 2],
  ];
  for (const [what, o, nStarted] of cases) {
    const r = await upWith(o);
    assert(r.code === 1, `${what}: exit 1; got ${r.code} ${show(r.w.stderrText)}`);
    const { removed, started } = leftBy(r);
    assert(started.length === nStarted, `${what}: ${nStarted} started; got ${show(started)}`);
    assert(show(removed) === show(started), `${what}: removes exactly those started; removed ${show(removed)}, started ${show(started)}`);
    for (const c of r.w.calls.filter((x) => x[0] === 'rm')) assert(c[1] === '-fv', `${what}: rm -fv; got ${show(c)}`);
    for (const pid of Object.keys(r.w.procs)) assert(!r.w.procs[pid].alive, `${what}: the server is stopped`);
    if (what === 'the server never answering') assert(r.w.kills.some(([, s]) => s === 'SIGTERM'), `${what}: a term signal`);
    if (what === 'the server exiting before it answers') assert(/exited before it answered/.test(r.w.stderrText) && r.w.t < 60000, `${what}: said at once; got ${show(r.w.stderrText)}`);
    if (what === 'Neo4j never answering') assert(/180 seconds/.test(r.w.stderrText) && r.w.t < 200000, `${what}: gives up after three minutes; got ${r.w.t} ms`);
    assert(fs.existsSync(path.join(r.dir, 'run.json')), `${what}: the folder and run.json stay`);
    assert(r.w.stderrText.includes(r.dir) && /down/.test(r.w.stderrText), `${what}: says where the folder is and that down removes it; got ${show(r.w.stderrText)}`);
    assert(r.w.stdoutText === '', `${what}: nothing on stdout`);
  }
});

test('RU3: an interrupt between two steps cleans up the same way', async () => {
  const r = await upWith({ interruptWhen: (w) => Object.keys(w.containers).length === 1 });
  assert(r.code === 1, `exit 1; got ${r.code}`);
  const { removed, started } = leftBy(r);
  assert(started.length === 1 && show(removed) === show(started), `the one started is removed; got ${show({ removed, started })}`);
  assert(r.w.calls.filter((c) => c[0] === 'run').length === 1, 'the second container never starts');
  assert(fs.existsSync(path.join(r.dir, 'run.json')), 'the folder stays');
  const r2 = await upWith({ interruptWhen: (w) => w.spawned.length === 1 });
  assert(r2.code === 1 && Object.values(r2.w.procs).every((p) => !p.alive) && show(leftBy(r2).removed) === show(leftBy(r2).started), 'after the spawn: the server stopped, both removed');
});

test('RU4: a failed up cleans up from its own record: another run\'s run.json, containers and server put in its folder are not touched', async () => {
  const otherId = 'e'.repeat(32);
  const otherContainer = `d${'1'.repeat(63)}`;
  const otherPid = 65000;
  let planted = false;
  const r = await upWith({
    docker: (args, w) => {
      if (args[0] !== 'run' || !args.includes('tapestry-checkout-default-redis') || planted) return null;
      // Between this up's first container and its second, its folder comes to hold another run's record and things.
      planted = true;
      const dir = JSON.parse(read(path.join(w.dirOfRun, 'run.json'))).runDir;
      w.containers[otherContainer] = { name: 'tapestry-checkout-default-neo4j', label: otherId, running: true, removed: false };
      w.procs[otherPid] = { alive: true, command: `${process.execPath} ${CONTROL_PANEL} --run-id=${otherId}` };
      fs.writeFileSync(path.join(dir, 'run.json'), JSON.stringify({
        runId: otherId, name: 'default', runDir: dir, checkout: ROOT, ports: { server: 17778, bolt: 17687, redis: 16379 },
        containers: [{ role: 'neo4j', name: 'tapestry-checkout-default-neo4j', id: otherContainer }], server: { pid: otherPid, command: [] },
        assistant: null, admins: [ADMIN.hex], owner: null,
      }));
      return { status: 1, stdout: '', stderr: 'docker: Error response from daemon: the stand-in refused' };
    },
    beforeMain: (w, dir) => { w.dirOfRun = dir; },
  });
  assert(planted && r.code === 1, `the second container fails and up exits 1; got ${r.code} ${show(r.w.stderrText)}`);
  assert(!r.w.containers[otherContainer].removed, 'the other run\'s container is not removed');
  assert(r.w.procs[otherPid].alive && !r.w.kills.some(([p]) => p === otherPid), `the other run's server gets no signal; got ${show(r.w.kills)}`);
  const own = Object.keys(r.w.containers).filter((id) => id !== otherContainer);
  assert(own.length === 1 && r.w.containers[own[0]].removed, 'the container this up started is removed');
});

test('RU5: a port that answers while the server\'s log never says it listens is not ready: up exits 1 and cleans up; the log\'s lines must name the port', async () => {
  const r = await upWith({ serverNeverLogs: true });
  assert(r.code === 1 && r.w.stdoutText === '', `exit 1, nothing on stdout; got ${r.code}`);
  assert(r.w.stderrText.includes(path.join(r.dir, 'logs', 'server.log')) && /another program/.test(r.w.stderrText), `the failure names the log and another program; got ${show(r.w.stderrText)}`);
  assert(Object.values(r.w.procs).every((p) => !p.alive) && show(leftBy(r).removed) === show(leftBy(r).started), 'the server stopped, both containers removed');
  const { logSaysReady } = part('server');
  const lines = `Brainstorm Control Panel running on HTTP port 17778${NL}Listening on 127.0.0.1 (CONTROL_PANEL_HOST).${NL}`;
  assert(logSaysReady(lines, 17778) && !logSaysReady(lines, 17779), 'the lines name the run\'s port');
  assert(!logSaysReady(`Brainstorm Control Panel running on HTTP port 17778${NL}`, 17778), 'both lines are needed');
  assert(!logSaysReady(`Brainstorm Control Panel running on HTTP port 17778${NL}Listening on every interface (CONTROL_PANEL_HOST is not set).${NL}`, 17778), 'a server on every interface is not ready');
  const dies = await upWith({ httpReady: (url, w) => { const pid = Object.keys(w.procs)[0]; if (pid) w.procs[pid].alive = false; return true; } });
  assert(dies.code === 1, `a server that dies as its port answers is not ready; got ${dies.code}`);
});

test('RU6: Neo4j\'s container stopping during the wait fails at once, and each container\'s log is kept in logs/<role>.log (600), which the failure names', async () => {
  const r = await upWith({
    neo4jNeverAnswers: true,
    docker: (args, w) => {
      if (args[0] === 'container' && args[1] === 'inspect') {
        const id = Object.keys(w.containers).find((x) => x.startsWith('a'));
        if (id) w.containers[id].running = false;
      }
      return null;
    },
  });
  assert(r.code === 1 && r.w.t < 60000, `fails well before three minutes; got ${r.code} after ${r.w.t} ms`);
  const neoLog = path.join(r.dir, 'logs', 'neo4j.log');
  const redisLog = path.join(r.dir, 'logs', 'redis.log');
  assert(r.w.stderrText.includes(`the Neo4j container stopped; its log is kept in ${neoLog}`) && !r.w.stderrText.includes('docker logs'), `the failure names the file; got ${show(r.w.stderrText)}`);
  for (const [file, name] of [[neoLog, 'tapestry-checkout-default-neo4j'], [redisLog, 'tapestry-checkout-default-redis']]) {
    assert(fs.existsSync(file) && mode(file) === 0o600, `${rel(file)} kept, mode 600`);
    assert(read(file) === `out of ${name}${NL}err of ${name}${NL}`, `${path.basename(file)} holds the container's stdout and stderr; got ${show(read(file))}`);
  }
  const logsCall = r.w.calls.findIndex((c) => c[0] === 'logs');
  const rmCall = r.w.calls.findIndex((c) => c[0] === 'rm');
  assert(logsCall !== -1 && logsCall < rmCall, 'the logs are read before the containers are removed');
  const early = await upWith({ failRun: 'neo4j' });
  assert(early.code === 1 && !fs.existsSync(path.join(early.dir, 'logs', 'neo4j.log')) && !early.w.calls.some((c) => c[0] === 'logs'), 'no container started, no log asked for');
});

test('RU7: Redis never answering fails the wait, naming Redis, and cleans up', async () => {
  const r = await upWith({ redisNeverAnswers: true });
  assert(r.code === 1 && /Redis did not answer/.test(r.w.stderrText), `got ${r.code} ${show(r.w.stderrText)}`);
  assert(show(leftBy(r).removed) === show(leftBy(r).started) && leftBy(r).started.length === 2, 'both removed');
  assert(!r.w.cypher.some((c) => c.startsWith('CREATE ')), 'no statement ran before Redis answered');
});

// ── AC11: down ─────────────────────────────────────────────────────────────────────────────────────────────────────

test('RX1: down after up stops the pid, removes the two ids with rm -fv and deletes the folder; a server that ignores the term is killed after ten seconds', async () => {
  const r = await upWith();
  const pid = r.record.server.pid;
  const before = r.w.calls.length;
  const code = await script().main(['down', '--run-dir', r.dir], r.w);
  assert(code === 0, `exit 0; got ${code} ${r.w.stderrText}`);
  assert(show(r.w.kills) === show([[pid, 'SIGTERM']]), `a term signal to the pid; got ${show(r.w.kills)}`);
  const rms = r.w.calls.slice(before).filter((c) => c[0] === 'rm');
  assert(show(rms.map((c) => c.slice(0, 2))) === show([['rm', '-fv'], ['rm', '-fv']]) && show(rms.map((c) => c[2]).sort()) === show(r.record.containers.map((c) => c.id).sort()), `rm -fv on both; got ${show(rms)}`);
  assert(!fs.existsSync(r.dir), 'the folder is gone');
  const s = await upWith({ ignoresTerm: true });
  const t0 = s.w.t;
  const code2 = await script().main(['down', '--run-dir', s.dir], s.w);
  assert(code2 === 0 && show(s.w.kills.map(([, sig]) => sig)) === show(['SIGTERM', 'SIGKILL']) && s.w.t - t0 >= 10000, `term, ten seconds, kill; got ${show(s.w.kills)} after ${s.w.t - t0} ms`);
});

test('RX2: a pid that is another program, another run\'s or another checkout\'s is left, named, and down exits 1 with the folder kept', async () => {
  const r = await upWith();
  const pid = r.record.server.pid;
  const id = r.record.runId;
  const others = [
    'vim notes.txt',
    `${process.execPath} ${CONTROL_PANEL} --run-id=${'0'.repeat(32)}`,
    `${process.execPath} /elsewhere/checkout/bin/control-panel.js --run-id=${id}`,
    `${process.execPath} ${CONTROL_PANEL} --run-id=${id}0`,
    `${process.execPath} ${CONTROL_PANEL}.old --run-id=${id}`,
    `${process.execPath} /x${CONTROL_PANEL} --run-id=${id}`,
  ];
  for (const command of others) {
    r.w.procs[pid] = { alive: true, command };
    r.w.kills = [];
    const code = await script().main(['down', '--run-dir', r.dir], r.w);
    assert(code === 1, `${show(command)}: exit 1; got ${code}`);
    assert(r.w.kills.length === 0, `${show(command)}: no signal; got ${show(r.w.kills)}`);
    assert(r.w.stderrText.includes(String(pid)), `${show(command)}: the pid is named`);
    assert(fs.existsSync(path.join(r.dir, 'run.json')), `${show(command)}: the folder stays`);
  }
  const { planDown } = part('down');
  const plan = planDown({ runDir: r.dir, record: r.record, docker: r.w.docker, processes: r.w.processes });
  assert(plan.processes.some((p) => p.pid === pid && p.action === 'leave'), `the plan leaves the pid; got ${show(plan.processes)}`);
});

test('RX3: a recorded id with another run\'s label is left and named; a labelled id never recorded is removed; a gone id is skipped', async () => {
  const r = await upWith();
  const [neoId, redisId] = r.record.containers.map((c) => c.id);
  r.w.containers[neoId].label = 'f'.repeat(32);
  r.w.containers[redisId].removed = true;
  const stray = `c${'0'.repeat(63)}`;
  r.w.containers[stray] = { name: 'tapestry-checkout-default-neo4j', label: r.record.runId, running: true, removed: false };
  const before = r.w.calls.length;
  const code = await script().main(['down', '--run-dir', r.dir], r.w);
  const rms = r.w.calls.slice(before).filter((c) => c[0] === 'rm').map((c) => c[2]);
  assert(show(rms) === show([stray]), `only the labelled stray is removed; got ${show(rms)}`);
  assert(code === 1 && r.w.stderrText.includes(neoId.slice(0, 12)), `exit 1, the mislabelled id named; got ${code} ${show(r.w.stderrText)}`);
  assert(fs.existsSync(path.join(r.dir, 'run.json')), 'the folder stays');
  for (const id of rms) assert(r.w.containers[id].label === r.record.runId, 'every rm names a container whose label is this run\'s');
});

test('RX4: a lifecycle lock holder running the checkout\'s _worker.js is stopped; another program is left', async () => {
  const r = await upWith();
  const lock = path.join(r.dir, 'data', 'backups', '.lock');
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  const job = '20261209T000000Z-abcd';
  fs.writeFileSync(lock, JSON.stringify({ runId: job, op: 'migrate', holders: [{ pid: r.record.server.pid, startTime: null }, { pid: 70001, startTime: 500 }, { pid: 70002 }, { pid: 70003 }, { pid: 70004, startTime: 600 }, { pid: 0 }, { pid: -1 }, { pid: '70001' }, null] }));
  r.w.procs[0] = { alive: true, command: 'the process group' };
  r.w.procs[-1] = { alive: true, command: 'every process' };
  r.w.procs[70001] = { alive: true, command: `${process.execPath} ${WORKER} ${job}`, procStart: 500 };
  r.w.procs[70002] = { alive: true, command: 'sleep 100' };
  r.w.procs[70003] = { alive: true, command: `${process.execPath} ${WORKER} 20261209T000000Z-ffff` };
  r.w.procs[70004] = { alive: true, command: `${process.execPath} ${WORKER} ${job}`, procStart: 999 };
  const { planDown } = part('down');
  const plan = planDown({ runDir: r.dir, record: r.record, docker: r.w.docker, processes: r.w.processes });
  const of = (pid) => plan.processes.find((p) => p.pid === pid);
  assert(of(70001) && of(70001).action === 'stop', `the worker is stopped; got ${show(plan.processes)}`);
  assert(of(70002) && of(70002).action === 'leave', `the other program is left; got ${show(plan.processes)}`);
  assert(of(70003) && of(70003).action === 'leave', `a worker of another lifecycle run (another run's, from this checkout) is left; got ${show(plan.processes)}`);
  assert(!of(70004), `a holder whose start time differs from the lock's is gone, and its pid another process's; got ${show(plan.processes)}`);
  assert(!of(0) && !of(-1) && plan.processes.length === 4, `a holder that is no pid above 1 is no holder; got ${show(plan.processes)}`);
  assert(plan.processes.filter((p) => p.pid === r.record.server.pid).length === 1, 'the server is in the plan once');
  await script().main(['down', '--run-dir', r.dir], r.w);
  assert(r.w.kills.some(([p]) => p === 70001) && !r.w.kills.some(([p]) => [70002, 70003, 70004].includes(p)), `signals: ${show(r.w.kills)}`);
  assert(r.w.stderrText.includes('70002') && r.w.stderrText.includes('70003'), 'the programs left are named');
});

test('RX5: a run.json copied into another folder deletes and stops nothing; something left running keeps the folder', async () => {
  const r = await upWith();
  const other = real(tmp('rfc-other-'));
  fs.copyFileSync(path.join(r.dir, 'run.json'), path.join(other, 'run.json'));
  const before = r.w.calls.length;
  const code = await script().main(['down', '--run-dir', other], r.w);
  assert(code === 1 && fs.existsSync(path.join(other, 'run.json')) && fs.existsSync(r.dir), `nothing deleted; got ${code}`);
  assert(r.w.calls.length === before && r.w.kills.length === 0, 'no call and no signal');
  const s = await upWith({ ignoresTerm: true });
  s.w.processes.kill = (pid, sig) => { s.w.kills.push([pid, sig]); };
  const code2 = await script().main(['down', '--run-dir', s.dir], s.w);
  assert(code2 === 1 && fs.existsSync(path.join(s.dir, 'run.json')), `a server that won't stop keeps the folder; got ${code2}`);
});

test('RX6: no run.json: nothing called, nothing deleted, exit 1; a second down answers the same', async () => {
  const empty = real(tmp('rfc-none-'));
  fs.writeFileSync(path.join(empty, 'keep'), 'k');
  const w = world();
  const code = await script().main(['down', '--run-dir', empty], w);
  assert(code === 1 && w.calls.length === 0 && fs.existsSync(path.join(empty, 'keep')), `got ${code} ${show(w.calls)}`);
  const r = await upWith();
  assert(await script().main(['down', '--run-dir', r.dir], r.w) === 0, 'the first down');
  const before = r.w.calls.length;
  r.w.stderrText = '';
  const again = await script().main(['down', '--run-dir', r.dir], r.w);
  assert(again === 1 && r.w.calls.length === before && /nothing/i.test(r.w.stderrText), `the second finds nothing and says so; got ${again} ${show(r.w.stderrText)}`);
  const w3 = world();
  assert(await script().main(['down', '--name', 'never-made'], w3) === 1 && w3.calls.length === 0, 'down by a name never run');
});

test('RX7: a Docker that fails: an inspect error is no "gone" and a failed label search is no "none"; each is named, the folder kept, exit 1', async () => {
  const cases = [
    ['inspect', (args) => (args[0] === 'container' ? { status: 1, stdout: '', stderr: 'Cannot connect to the Docker daemon at unix:///var/run/docker.sock' } : null)],
    ['the label search', (args) => (args[0] === 'ps' && args.includes('-q') ? { status: 1, stdout: '', stderr: 'Cannot connect to the Docker daemon at unix:///var/run/docker.sock' } : null)],
  ];
  for (const [what, fail] of cases) {
    const r = await upWith();
    r.w.stderrText = '';
    const before = r.w.calls.length;
    const saved = r.w.docker;
    r.w.docker = (args) => fail(args) || saved(args);
    const code = await script().main(['down', '--run-dir', r.dir], r.w);
    assert(code === 1 && fs.existsSync(path.join(r.dir, 'run.json')), `${what}: exit 1, the folder kept; got ${code}`);
    assert(/Cannot connect/.test(r.w.stderrText), `${what}: Docker's words are named; got ${show(r.w.stderrText)}`);
    const rms = r.w.calls.slice(before).filter((c) => c[0] === 'rm').map((c) => c[2]);
    if (what === 'inspect') assert(rms.length === 0, `${what}: nothing removed; got ${show(rms)}`);
    else assert(show(rms.sort()) === show(r.record.containers.map((c) => c.id).sort()), `${what}: the recorded ones, inspected, are removed; got ${show(rms)}`);
    const out = JSON.parse(r.w.stdoutText.split(NL).filter(Boolean).pop());
    assert(out.folderDeleted === false && out.left.length > 0, `${what}: the output says what was left; got ${show(out)}`);
  }
});

test('RX8: the server\'s pid with another start time than up recorded is a reused pid: left, named, no signal, exit 1', async () => {
  const r = await upWith();
  const pid = r.record.server.pid;
  r.w.procs[pid].startTime = 'Thu Dec 10 09:00:00 2026';
  const code = await script().main(['down', '--run-dir', r.dir], r.w);
  assert(code === 1 && r.w.kills.length === 0 && /reused/.test(r.w.stderrText) && r.w.stderrText.includes(String(pid)), `got ${code} ${show(r.w.kills)} ${show(r.w.stderrText)}`);
  r.w.stdoutText = '';
  assert(await script().main(['status', '--run-dir', r.dir], r.w) === 0 && JSON.parse(r.w.stdoutText).server.ours === false, 'status: not ours');
});

test('RX9: before the kill the pid is checked again: a server that ignores the term and whose pid then runs another program gets no kill', async () => {
  const r = await upWith({ ignoresTerm: true });
  const pid = r.record.server.pid;
  const kill = r.w.processes.kill;
  r.w.processes.kill = (p, sig) => { kill(p, sig); if (sig === 'SIGTERM') r.w.procs[p] = { alive: true, command: 'vim notes.txt', startTime: 'Thu Dec 10 09:00:00 2026' }; };
  await script().main(['down', '--run-dir', r.dir], r.w);
  assert(show(r.w.kills) === show([[pid, 'SIGTERM']]), `the term alone; got ${show(r.w.kills)}`);
  assert(r.w.procs[pid].alive, 'the other program runs on');
  const { stopProcess } = part('server');
  const w = world();
  w.procs[5] = { alive: true, command: 'x' };
  let asked = 0;
  const how = await stopProcess(5, { processes: w.processes, clock: w, stillOurs: () => { asked++; return false; } });
  assert(how === 'reused' && w.kills.length === 0 && asked === 1, `a pid that fails the check at once gets no signal; got ${how} ${show(w.kills)}`);
});

test('RX10: a run.json whose fields are not what up writes is refused with exit 1 by down and status, and touches nothing', async () => {
  const someoneElses = `e${'0'.repeat(63)}`;
  const base = (dir) => ({
    runId: '1'.repeat(32), name: 'x', runDir: dir, checkout: ROOT, ports: { server: 17778, bolt: 17687, redis: 16379 },
    containers: [], server: null, assistant: null, admins: [ADMIN.hex], owner: null,
  });
  const bad = [
    ['a run id of "true"', (r) => ({ ...r, runId: 'true', containers: [{ role: 'neo4j', name: 'someone-elses', id: someoneElses }] })],
    ['an empty run id', (r) => ({ ...r, runId: '' })],
    ['no checkout', (r) => { const { checkout, ...rest } = r; return rest; }],
    ['a relative checkout', (r) => ({ ...r, checkout: 'tapestry' })],
    ['a relative runDir', (r) => ({ ...r, runDir: 'run' })],
    ['a pid of 0', (r) => ({ ...r, server: { pid: 0, command: [] } })],
    ['a pid of -1', (r) => ({ ...r, server: { pid: -1, command: [] } })],
    ['a pid of 1', (r) => ({ ...r, server: { pid: 1, command: [] } })],
    ['a pid as text', (r) => ({ ...r, server: { pid: '61000', command: [] } })],
    ['a container id that is a name', (r) => ({ ...r, containers: [{ role: 'neo4j', name: 'n', id: 'someone-elses' }] })],
    ['two ports', (r) => ({ ...r, ports: { server: 1, bolt: 2 } })],
    ['an admin as an npub', (r) => ({ ...r, admins: [ADMIN.npub] })],
    ['an array', () => []],
  ];
  for (const [what, make] of bad) {
    for (const cmd of ['down', 'status']) {
      const dir = real(tmp('rfc-bad-'));
      fs.writeFileSync(path.join(dir, 'run.json'), JSON.stringify(make(base(dir))));
      const w = world();
      w.containers[someoneElses] = { name: 'someone-elses', label: '', running: true, removed: false };
      w.procs[61000] = { alive: true, command: 'vim' };
      const code = await script().main([cmd, '--run-dir', dir], w);
      assert(code === 1, `${what}, ${cmd}: exit 1; got ${code} ${show(w.stderrText)}`);
      assert(w.calls.length === 0 && w.kills.length === 0 && w.stdoutText === '', `${what}, ${cmd}: no call, no signal, no output; got ${show(w.calls)}`);
      assert(/not one up wrote|not a JSON object/.test(w.stderrText) && /nothing was changed/.test(w.stderrText), `${what}, ${cmd}: said; got ${show(w.stderrText)}`);
      assert(fs.existsSync(path.join(dir, 'run.json')), `${what}, ${cmd}: the folder stays`);
    }
  }
  const elsewhere = real(tmp('rfc-bad-'));
  const linked = real(tmp('rfc-bad-'));
  fs.writeFileSync(path.join(elsewhere, 'run.json'), JSON.stringify(base(linked)));
  fs.symlinkSync(path.join(elsewhere, 'run.json'), path.join(linked, 'run.json'));
  const wl = world();
  assert(await script().main(['down', '--run-dir', linked], wl) === 1 && wl.calls.length === 0 && /not a plain file/.test(wl.stderrText), `a run.json that is a symlink is refused; got ${show(wl.stderrText)}`);
  const dir = real(tmp('rfc-bad-'));
  fs.writeFileSync(path.join(dir, 'run.json'), '{ not json');
  const w = world();
  assert(await script().main(['down', '--run-dir', dir], w) === 1 && w.calls.length === 0 && fs.existsSync(path.join(dir, 'run.json')), 'a run.json that is not JSON is refused, and kept');
});

test('RX11: carryOut deletes the folder only when its run.json names that folder and that run', async () => {
  const { carryOut } = part('down');
  const w = world();
  for (const [what, onDisk] of [['another run', (dir) => ({ runDir: dir, runId: '2'.repeat(32) })], ['another folder', () => ({ runDir: '/elsewhere', runId: '1'.repeat(32) })], ['no run.json', null]]) {
    const dir = real(tmp('rfc-carry-'));
    if (onDisk) fs.writeFileSync(path.join(dir, 'run.json'), JSON.stringify(onDisk(dir)));
    else fs.writeFileSync(path.join(dir, 'keep'), 'k');
    const out = await carryOut({ runDir: dir, runId: '1'.repeat(32), processes: [], containers: [] }, { docker: w.docker, processes: w.processes, clock: w });
    assert(out.folderDeleted === false && fs.existsSync(dir), `${what}: the folder stays`);
  }
  const dir = real(tmp('rfc-carry-'));
  fs.writeFileSync(path.join(dir, 'run.json'), JSON.stringify({ runDir: dir, runId: '1'.repeat(32) }));
  const out = await carryOut({ runDir: dir, runId: '1'.repeat(32), processes: [], containers: [] }, { docker: w.docker, processes: w.processes, clock: w });
  assert(out.folderDeleted === true && !fs.existsSync(dir), 'its own run: deleted');
});

test('RX12: Docker answering from another daemon than up used, or not at all: down and status refuse and touch nothing', async () => {
  const r = await upWith();
  r.w.daemonId = 'stand-in-daemon-2';
  for (const cmd of ['down', 'status']) {
    const before = r.w.calls.length;
    r.w.stderrText = '';
    r.w.stdoutText = '';
    const code = await script().main([cmd, '--run-dir', r.dir], r.w);
    const calls = r.w.calls.slice(before);
    assert(code === 1 && /another daemon/.test(r.w.stderrText) && show(calls) === show([['info', '--format', '{{.ID}}']]) && r.w.kills.length === 0, `${cmd}: refused after info alone; got ${code} ${show(calls)} ${show(r.w.stderrText)}`);
  }
  r.w.daemonId = 'stand-in-daemon-1';
  const saved = r.w.docker;
  r.w.docker = (args) => (args[0] === 'info' ? { status: 1, stdout: '', stderr: 'Cannot connect to the Docker daemon' } : saved(args));
  const code = await script().main(['down', '--run-dir', r.dir], r.w);
  assert(code === 1 && fs.existsSync(path.join(r.dir, 'run.json')) && r.w.kills.length === 0, `no answer: refused, kept; got ${code}`);
});

// ── AC12: status ───────────────────────────────────────────────────────────────────────────────────────────────────

test('RT1: status names the run, the pid alive, both containers running, the keys; no secret; only info, inspect and ps; nothing changed', async () => {
  const r = await upWith({}, ['--owner', OWNER.hex]);
  const snap = () => filesUnder(r.dir).map((f) => [path.relative(r.dir, f), fs.statSync(f).mtimeMs, read(f)]);
  const before = snap();
  const nCalls = r.w.calls.length;
  r.w.stdoutText = '';
  const code = await script().main(['status', '--run-dir', r.dir], r.w);
  assert(code === 0, `exit 0; got ${code} ${r.w.stderrText}`);
  const o = JSON.parse(r.w.stdoutText);
  assert(o.name === 'default' && o.runDir === r.dir && o.url === 'http://127.0.0.1:17778', `the run; got ${show(o)}`);
  assert(o.server && o.server.pid === r.record.server.pid && o.server.alive === true && o.server.ours === true, `the server; got ${show(o.server)}`);
  assert(o.containers.length === 2 && o.containers.every((c) => c.running === true && c.ours === true), `the containers; got ${show(o.containers)}`);
  assert(o.assistantPubkey === r.record.assistant.pubkey && show(o.admins) === show([ADMIN.hex]) && o.owner === OWNER.hex, `the keys; got ${show(o)}`);
  const { password, session } = secretsOf(r.conf);
  assert(!r.w.stdoutText.includes(password) && !r.w.stdoutText.includes(session), 'no secret');
  const calls = r.w.calls.slice(nCalls);
  assert(calls.length > 0 && calls.every((c) => c[0] === 'ps' || c[0] === 'info' || (c[0] === 'container' && c[1] === 'inspect')), `only info, inspect and ps; got ${show(calls)}`);
  assert(show(snap()) === show(before), 'no file changed');
});

test('RT2: status says ours only for the run\'s own: a live pid of another program and a container with another label are not', async () => {
  const r = await upWith();
  r.w.procs[r.record.server.pid] = { alive: true, command: 'vim notes.txt', startTime: r.w.procs[r.record.server.pid].startTime };
  r.w.containers[r.record.containers[0].id].label = 'f'.repeat(32);
  r.w.containers[r.record.containers[1].id].label = '';
  r.w.stdoutText = '';
  assert(await script().main(['status', '--run-dir', r.dir], r.w) === 0, 'exit 0');
  const o = JSON.parse(r.w.stdoutText);
  assert(o.server.alive === true && o.server.ours === false, `the pid: alive, not ours; got ${show(o.server)}`);
  assert(o.containers.length === 2 && o.containers.every((c) => c.running === true && c.ours === false), `the containers: not ours; got ${show(o.containers)}`);
});

// ── The world: what the script acts through on the machine ───────────────────────────────────────────────────────

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('RW1: the world runs docker by its argument list, with no shell: each argument arrives whole and none is run', async () => {
  const { docker } = part('world');
  const bin = real(tmp('rfc-bin-'));
  const marker = path.join(bin, 'marker');
  fs.writeFileSync(path.join(bin, 'docker'), `#!/bin/sh${NL}printf '%s\\n' "$@"${NL}printf 'its stderr${NL}' >&2${NL}exit 3${NL}`, { mode: 0o755 });
  const args = ['container', 'inspect', 'a b', `$(touch ${marker})`, `; touch ${marker}`, "it's", '*'];
  const r = await withEnv({ PATH: `${bin}${path.delimiter}${process.env.PATH}` }, async () => docker(args));
  assert(r.status === 3 && r.stderr.trim() === 'its stderr', `docker's status and stderr; got ${show(r)}`);
  assert(show(r.stdout.split(NL).slice(0, -1)) === show(args), `each argument whole; got ${show(r.stdout)}`);
  assert(!fs.existsSync(marker), 'no argument was run by a shell');
  const none = await withEnv({ PATH: real(tmp('rfc-nobin-')) }, async () => docker(['ps']));
  assert(none.status !== 0 && /could not be run/.test(none.stderr), `no docker on PATH is a failure, said; got ${show(none)}`);
});

test('RW2: the world\'s spawn appends the server\'s output to its log at mode 600, a log already there at 644 included', async () => {
  const { spawnServer, processes } = part('world');
  for (const already of [false, true]) {
    const dir = real(tmp('rfc-spawn-'));
    const log = path.join(dir, 'server.log');
    if (already) { fs.writeFileSync(log, `before${NL}`); fs.chmodSync(log, 0o644); }
    const { pid } = spawnServer({ command: process.execPath, args: ['-e', 'console.log("from the child")'], cwd: dir, env: { PATH: process.env.PATH }, detached: true, log });
    assert(Number.isInteger(pid) && mode(log) === 0o600, `${already ? 'a log already there' : 'a new log'}: mode 600; got ${mode(log).toString(8)}`);
    for (let i = 0; i < 100 && (processes.alive(pid) || !read(log).includes('from the child')); i++) await pause(50);
    assert(read(log).endsWith(`from the child${NL}`) && read(log).startsWith(already ? 'before' : 'from'), `the output appended; got ${show(read(log))}`);
  }
});

test('RW3: the world\'s process table reads a whole command line and a start time, and counts another user\'s pid as alive, which down leaves', async () => {
  const { processes } = part('world');
  const long = `${'x'.repeat(300)} with spaces ${'y'.repeat(300)}`;
  const kid = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)', long], { stdio: 'ignore' });
  try {
    let line = null;
    for (let i = 0; i < 100; i++) { line = processes.commandLine(kid.pid); if (line && line.includes(long)) break; await pause(20); }
    assert(line && line.includes(long) && line.includes(process.execPath), `the whole command line; got ${show(line && line.slice(0, 120))}`);
    const t = processes.startTime(kid.pid);
    assert(typeof t === 'string' && /^[A-Z][a-z]{2} [A-Z][a-z]{2} +\d{1,2} \d\d:\d\d:\d\d \d{4}$/.test(t), `a start time from ps, as lstart gives it; got ${show(t)}`);
    assert(processes.alive(kid.pid), 'a child of ours is alive');
  } finally { kid.kill('SIGKILL'); }
  assert(processes.alive(1) === true, 'pid 1, another user\'s, is alive');
  assert(processes.commandLine(999999999) === null && processes.startTime(999999999) === null && processes.alive(999999999) === false, 'no such pid: dead, no line, no time');
  const { planDown } = part('down');
  const plan = planDown({ runDir: real(tmp('rfc-pid1-')), record: { checkout: ROOT, runId: '1'.repeat(32), server: { pid: 2, command: [] }, containers: [] }, docker: world().docker, processes: { ...processes, alive: (pid) => (pid === 2 ? processes.alive(1) : processes.alive(pid)), commandLine: (pid) => processes.commandLine(pid === 2 ? 1 : pid), startTime: () => null } });
  assert(plan.processes[0].action === 'leave', `another user's live pid is left, never read as gone; got ${show(plan.processes)}`);
});

// ── AC13: the doc ──────────────────────────────────────────────────────────────────────────────────────────────────

/** The section "Run an instance from a checkout" of docs/DEVELOPMENT.md, to the next heading of its level or above. */
function docSection() {
  const text = read(DEV_DOC);
  const m = /^(#+) Run an instance from a checkout\s*$/m.exec(text);
  assert(m, 'docs/DEVELOPMENT.md has the heading "Run an instance from a checkout"');
  const level = m[1].length;
  const rest = text.slice(m.index + m[0].length);
  const next = new RegExp(`^#{1,${level}} `, 'm').exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

test('RDOC1: the section gives the commands, the order of the first migration, the two settings, the label, and that brains run in the container', () => {
  const s = docSection();
  for (const needle of ['scripts/run-from-checkout.js up --admin', 'scripts/run-from-checkout.js down', 'npm ci', 'tapestry key new', 'TAPESTRY_HOME', 'tapestry use', 'tapestry whoami',
    'lifecycle migrate --migration tapestry-keys', 'lifecycle seed-firmware', 'CONTROL_PANEL_HOST', 'TAPESTRY_LOCAL_TRUST', 'CONFIGURATION.md', LABEL]) {
    assert(s.includes(needle), `the section holds ${show(needle)}`);
  }
  assert(s.indexOf('lifecycle migrate --migration tapestry-keys') < s.indexOf('lifecycle seed-firmware'), 'the migration comes before the first seed-firmware');
  assert(/brains?\b[^.]*\bcontainer/i.test(s), 'it says brains run in the container');
  assert(/\]\(\.\/CONFIGURATION\.md[#)]/.test(s) || /\]\(CONFIGURATION\.md[#)]/.test(s), 'a link to CONFIGURATION.md');
});

test('RDOC2: the section lists what a run from a checkout does not run, and POST /api/firmware/install beside lifecycle seed-firmware', () => {
  const s = docSection();
  for (const needle of ['strfry', 'router', 'Meilisearch', 'UI', 'lifecycle backup', 'restore', 'install path', 'POST /api/firmware/install']) {
    assert(s.includes(needle), `the section names ${show(needle)}`);
  }
  const line = s.split(NL).find((l) => l.includes('POST /api/firmware/install'));
  assert(line && line.includes('lifecycle seed-firmware'), `firmware install's line points to lifecycle seed-firmware; got ${show(line)}`);
});

test('RDOC3: every flag the parser knows is in the section, and every flag the section gives the command is one it knows', () => {
  const { FLAGS } = part('args');
  const known = new Set(Object.values(FLAGS).flat());
  const s = docSection();
  for (const f of known) assert(s.includes(f), `the section names ${f}`);
  const shown = (s.match(/run-from-checkout\.js[^`\n]*/g) || []).flatMap((l) => l.match(/--[a-z][a-z-]*/g) || []);
  const unknown = shown.filter((f) => !known.has(f));
  assert(unknown.length === 0, `flags shown with the command that it doesn't know: ${show(unknown)}`);
});

test('RDOC4: the section\'s example values are the parser\'s: an npub for --admin, the default ports, the URL for tapestry use; it says Redis has no password and names the constraints route', () => {
  const { DEFAULTS } = part('args');
  const s = docSection();
  assert(s.includes('node scripts/run-from-checkout.js up --admin <npub>') && !/--admin <nsec>/.test(s), 'up is shown with an npub');
  assert(s.includes(`tapestry use http://127.0.0.1:${DEFAULTS.port}`), `tapestry use names the default port ${DEFAULTS.port}`);
  assert(s.includes(`\`--port <n>\`, \`--bolt-port <n>\` and \`--redis-port <n>\`: ${DEFAULTS.port}, ${DEFAULTS.boltPort} and ${DEFAULTS.redisPort} by default`), 'the three default ports, in the parser\'s order');
  assert(s.includes(`http://127.0.0.1:${DEFAULTS.port}\` unless you gave \`--port\``), 'the URL up prints');
  assert(/Redis has no password/.test(s) && /whose users you trust/.test(s), 'it says Redis has no password, and for which machine the instance is');
  const line = s.split(NL).find((l) => l.includes('GET /api/status/neo4j-constraints'));
  assert(line && line.includes('cypher-shell') && line.includes('docker exec'), `the constraints route is in the list, with what to do instead; got ${show(line)}`);
  for (const f of ['neo4j.log', 'redis.log', 'tmp/']) assert(s.includes(f), `the run folder's ${f} is named`);
});

// ── AC15: the rest is untouched ────────────────────────────────────────────────────────────────────────────────────

const UNTOUCHED_DIRS = ['src', 'bin', 'lib', 'docker', 'setup', 'firmware', 'clients'];
const UNTOUCHED_FILES = ['Dockerfile', 'docker-compose.yml', 'docker-compose.dev.yml', 'docker-compose.override-example.yml', 'config/brainstorm.conf.template',
  'tools/render-conf-template.js', 'docs/GRAPH_RULES.md'];

test('RG1: the branch changes nothing under src/, bin/, lib/, docker/, setup/, firmware/ or clients/, nor the container\'s files', () => {
  const changed = changedOnBranch();
  if (!changed) { console.log('        (no origin/staging or origin/main to diff against)'); return 'skip'; }
  const touched = changed.filter((f) => UNTOUCHED_FILES.includes(f) || UNTOUCHED_DIRS.some((d) => f.startsWith(`${d}/`)));
  assert(touched.length === 0, `changed: ${show(touched)}`);
});

test('RG2: the script names no container but its own, no image but the two, and none of the container\'s paths', () => {
  const files = [SCRIPT, ...filesUnder(PARTS)];
  assert(files.length > 1 && files.every((f) => fs.existsSync(f)), 'the script and its parts are there');
  for (const f of files) {
    const t = read(f);
    for (const bad of ['brain-', 'second-brain', 'tapestry-scratch', '/var/lib/brainstorm', '/etc/brainstorm', '/usr/local/lib/node_modules']) {
      assert(!t.includes(bad), `${rel(f)} holds ${show(bad)}`);
    }
    assert(!/['"`]tapestry['"`]/.test(t), `${rel(f)} names a container called tapestry`);
    const images = [...t.matchAll(/['"`]([a-z][a-z0-9._/-]*:[a-z0-9][a-z0-9._-]*)['"`]/g)].map((m) => m[1]).filter((x) => !/^(https?|wss?|bolt|file):/.test(x));
    const others = images.filter((x) => x !== 'neo4j:5.26' && x !== 'redis:7-alpine');
    assert(others.length === 0, `${rel(f)} names an image other than the two: ${show(others)}`);
  }
  const dockerText = read(path.join(PARTS, 'docker.js'));
  const names = [...dockerText.matchAll(/'--name',\s*([^\],]+)/g)].map((m) => m[1].trim());
  assert(names.length > 0 && names.every((n) => !/^['"`]/.test(n)), `every --name docker.js passes is computed, never a literal; got ${show(names)}`);
  const { containerNames, PREFIX } = part('docker');
  assert(PREFIX === 'tapestry-checkout-' && show(containerNames('x')) === show({ neo4j: 'tapestry-checkout-x-neo4j', redis: 'tapestry-checkout-x-redis' }), 'names are built from the prefix');
});

module.exports = { run };

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
