'use strict';
/**
 * The external CLI's writes of config.json take a lock — run by test/operations.test.js.
 *   Story: engineering-team/stories/test-suite-hermeticity/8-key-new-profile-keeps-its-entry.md
 *   ADR:   engineering-team/decisions/test-suite-hermeticity/0006-cli-config-writes-take-a-lock.md
 *   Plan:  engineering-team/stories/test-suite-hermeticity/8-key-new-profile-keeps-its-entry.test-plan.md
 *
 * Stack-free: no instance, no network. The CLI is clients/cli/bin/tapestry.js, run as a child with PATH, a temporary
 * HOME and a TAPESTRY_HOME of the case's own. Where a case needs a run held between its read of config.json and its
 * write, or needs to see a run meet the lock, the child gets test/helpers/cliConfigWriteHold.js through NODE_OPTIONS,
 * which marks those moments in files and changes nothing the CLI decides. No verdict here reads a clock: a held run is
 * released when the other run has ended or has met the lock, and the waits for markers are failure bounds only.
 *
 *   CL1  a run held part-way through its write doesn't drop the profile of a run that ended meanwhile, with hard links
 *        and with hard links refused                                                                     [AC1]
 *   CL2  tapestry use and key new --profile keep each other's writes, either one held                    [AC3]
 *   CL3  a run killed with its write held leaves its lock, which later runs take over; six runs at once beside a lock
 *        whose process is gone all keep their profiles                                                    [AC4]
 *   CL4  a run that can't take the lock gives up in bounded time and says why, leaving the home as it was; reading
 *        config.json doesn't wait on the lock                                                             [AC5, AC6]
 *   CL5  updateConfig: a lock from this process's pid under another token is taken over; a change that writes nothing
 *        or throws leaves config.json as it was; writeConfig keeps the rest; no lock is left; a lock that holds another
 *        run's token when the write ends is left                                             [ADR 0006 Decisions 1, 3, 4]
 *   CL6  a run that moves another run's live lock aside, judging it stale, puts it back: both keep their profiles, with
 *        hard links and with hard links refused                                  [AC1; ADR 0006 Decision 3, step 3]
 *   CL7  a lock that a run linked into place, though the link reported EEXIST, is the run's: it writes at once
 *                                                                                            [ADR 0006 Amendment 1]
 *   CL8  a temporary record whose write fails after the file was made is removed, and the run fails plainly, leaving
 *        the home as it was                                              [AC5; ADR 0006 Decision 2, Amendment 1]
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const S = require('../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the external CLI\'s writes of config.json take a lock');

const CLI_DIR = path.join(ROOT, 'clients/cli');
const BIN = path.join(CLI_DIR, 'bin/tapestry.js');
const IDENTITY_FILE = path.join(CLI_DIR, 'src/identity.js');
const HOLD = path.join(ROOT, 'test/helpers/cliConfigWriteHold.js');
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));
const ORIGIN = 'http://localhost:7778';
const HOST = os.hostname();

// ── Homes, runs and markers ───────────────────────────────────────────────────────────────────────────────────────

const newHome = () => path.join(tmp('cl-new-'), 'tapestry-home');
function homeWith(config, keys = {}) {
  const home = path.join(tmp('cl-home-'), 'tapestry-home');
  fs.mkdirSync(path.join(home, 'keys'), { recursive: true, mode: 0o700 });
  fs.chmodSync(home, 0o700);
  fs.chmodSync(path.join(home, 'keys'), 0o700);
  if (config !== undefined) { fs.writeFileSync(path.join(home, 'config.json'), `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 }); fs.chmodSync(path.join(home, 'config.json'), 0o600); }
  for (const [name, sk] of Object.entries(keys)) { fs.writeFileSync(path.join(home, 'keys', name), `${NT.nip19.nsecEncode(sk)}\n`, { mode: 0o600 }); fs.chmodSync(path.join(home, 'keys', name), 0o600); }
  return home;
}
const configOf = (home) => { const f = path.join(home, 'config.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; };
const LOCK = (home) => path.join(home, 'config.json.lock');
/** The lock's files left in a home: the lock, its temporary files, and moved stale locks (ADR 0006 Decisions 2, 3). */
const lockFilesIn = (home) => (fs.existsSync(home) ? fs.readdirSync(home).filter((f) => /^config\.json\.lock/.test(f) || /^\.config\.json\.lock\./.test(f)) : []);
function placeLock(home, record) {
  fs.writeFileSync(LOCK(home), typeof record === 'string' ? record : `${JSON.stringify(record)}\n`, { mode: 0o600 });
}
/** A pid that no process has: above every system's pid limit, and checked. */
function deadPid() {
  for (let p = 2147483646; p > 2147483546; p--) {
    try { process.kill(p, 0); } catch (e) { if (e.code === 'ESRCH') return p; }
  }
  throw new Error('no pid without a process found');
}
/** Every file under dir with its mode and bytes, to see that nothing changed. */
function snapshot(dir) {
  const out = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const st = fs.statSync(p);
      if (e.isDirectory()) { out[`${path.relative(dir, p)}/`] = (st.mode & 0o777).toString(8); walk(p); } else out[path.relative(dir, p)] = `${(st.mode & 0o777).toString(8)}:${fs.readFileSync(p).toString('base64')}`;
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  return show(out);
}

let BASE_HOME = null;
const running = new Set();
/** One CLI run. Resolves { code, signal, stdout, stderr }, and `ended` turns true when it has ended. */
function cli(args, { home, env = {} } = {}) {
  if (!BASE_HOME) BASE_HOME = tmp('cl-base-');
  const childEnv = { PATH: process.env.PATH, HOME: BASE_HOME, ...(home ? { TAPESTRY_HOME: home } : {}), ...env };
  const state = { ended: false };
  const p = new Promise((resolve) => {
    const child = spawn(process.execPath, [BIN, ...args], { cwd: BASE_HOME, env: childEnv, stdio: ['ignore', 'pipe', 'pipe'] });
    running.add(child);
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => child.kill('SIGKILL'), 30000);
    child.on('close', (code, signal) => { clearTimeout(timer); running.delete(child); state.ended = true; resolve({ code, signal, stdout, stderr }); });
  });
  p.state = state;
  return p;
}
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const said = (r) => `exit ${r.code}${r.signal ? ` (${r.signal})` : ''}; stdout ${show(String(r.stdout).slice(-300))}; stderr ${show(String(r.stderr).slice(-500))}`;
const NO_STACK = (r) => !/\n\s+at /.test(r.stderr) && !/^tapestry: /m.test(r.stderr);

/** The preload's environment for one run (test/helpers/cliConfigWriteHold.js). */
function holdEnv(dir, tag, { hold = false, start = false, takeover = false, noLink = false, lockEexist = false, tmpFail = null } = {}) {
  return {
    NODE_OPTIONS: `--require "${HOLD}"`,
    CLI_HOLD_DIR: dir,
    CLI_HOLD_TAG: tag,
    ...(hold ? { CLI_HOLD: '1' } : {}),
    ...(start ? { CLI_HOLD_START: '1' } : {}),
    ...(takeover ? { CLI_HOLD_TAKEOVER: '1' } : {}),
    ...(noLink ? { CLI_HOLD_NO_LINK: '1' } : {}),
    ...(lockEexist ? { CLI_HOLD_LOCK_EEXIST: '1' } : {}),
    ...(tmpFail ? { CLI_HOLD_TMP_FAIL: tmpFail } : {}),
  };
}
const marked = (dir, tag, name) => fs.existsSync(path.join(dir, `${tag}.${name}`));
const release = (dir, tag, name = 'go') => fs.writeFileSync(path.join(dir, `${tag}.${name}`), '');
/** The pid a marker holds, or 0 until it holds one: a marker is read only once it names a process. */
function pidIn(dir, tag, name) {
  let text = '';
  try { text = fs.readFileSync(path.join(dir, `${tag}.${name}`), 'utf8'); } catch { return 0; }
  return /^[1-9][0-9]*$/.test(text) ? Number(text) : 0;
}
/** Wait until cond() holds, polling every 5 ms. The 25 s cap is a failure bound, never a verdict. */
async function until(cond, what) {
  for (let waited = 0; ; waited += 5) {
    if (cond()) return;
    if (waited >= 25000) throw new Error(`waited 25 s for ${what}, and it didn't happen`);
    await new Promise((r) => setTimeout(r, 5));
  }
}
/** A run's profile is in config.json, naming its key file, and the file is there. */
const holdsProfile = (home, name) => { const p = (configOf(home).profiles || {})[name]; return !!p && p.keyFile === `keys/${name}` && fs.existsSync(path.join(home, 'keys', name)); };

/**
 * Two runs in one home: `first` held at its rename onto config.json, then `second` started; `first` released once
 * `second` has ended or has met the lock. Returns both results and whether `second` met the lock.
 */
async function heldThenOther(home, first, second, { noLink = false } = {}) {
  const dir = tmp('cl-marks-');
  const a = cli(first.args, { home, env: holdEnv(dir, 'first', { hold: true, noLink }) });
  let b = null;
  try {
    await until(() => marked(dir, 'first', 'held') || a.state.ended, 'the first run to reach its write of config.json');
    if (a.state.ended) assert(false, `the first run (${show(first.args)}) was held at its write of config.json; it ended instead: ${said(await a)}`);
    b = cli(second.args, { home, env: holdEnv(dir, 'second', { noLink }) });
    await until(() => b.state.ended || marked(dir, 'second', 'met-lock'), 'the second run to end or to meet the lock');
  } finally {
    release(dir, 'first');
  }
  const [ra, rb] = await Promise.all([a, b]);
  return { ra, rb, metLock: marked(dir, 'second', 'met-lock') };
}

// ── CL1: a held writer doesn't drop a profile another run reported made (AC1) ─────────────────────────────────────

test('CL1 [AC1]: a key new --profile run held between its read of config.json and its write doesn\'t drop the profile of a run that ended meanwhile: both keep their profiles, the second run met the lock, and no lock file is left; with hard links and with hard links refused', async () => {
  for (const noLink of [false, true]) {
    const way = noLink ? 'hard links refused' : 'hard links';
    const h = newHome();
    const { ra, rb, metLock } = await heldThenOther(h, { args: ['key', 'new', '--profile', 'held'] }, { args: ['key', 'new', '--profile', 'late'] }, { noLink });
    for (const [name, r] of [['held', ra], ['late', rb]]) {
      assert(r.code === 0 && NO_STACK(r), `${way}: run '${name}' exits 0; ${said(r)}`);
      assert(holdsProfile(h, name), `${way}: run '${name}' exited 0, so its profile is in config.json and names its key file; config holds ${show(Object.keys(configOf(h).profiles || {}))}`);
      assert(json(r.stdout) && json(r.stdout).profile === name, `${way}: run '${name}' printed its profile; ${said(r)}`);
    }
    assert(metLock, `${way}: the second run met the lock the held run held while its write was held (ADR 0006 Decision 2)`);
    assert(lockFilesIn(h).length === 0, `${way}: no lock file is left in the home; found ${show(lockFilesIn(h))}`);
  }
});

// ── CL2: tapestry use and key new --profile keep each other's writes (AC3) ────────────────────────────────────────

test('CL2 [AC3]: tapestry use and key new --profile writing at the same time keep each other\'s writes, whichever is held part-way: the instance and the profile are both in config.json, and no lock file is left', async () => {
  const use = { args: ['use', ORIGIN], what: 'use' };
  const keyNew = { args: ['key', 'new', '--profile', 'mine'], what: 'key new --profile' };
  for (const [first, second] of [[use, keyNew], [keyNew, use]]) {
    const way = `${first.what} held, ${second.what} beside it`;
    const h = newHome();
    const { ra, rb, metLock } = await heldThenOther(h, first, second);
    for (const [r, x] of [[ra, first], [rb, second]]) assert(r.code === 0 && NO_STACK(r), `${way}: ${x.what} exits 0; ${said(r)}`);
    const c = configOf(h);
    assert(c.instance === ORIGIN, `${way}: use exited 0, so config.json holds its instance; config is ${show(c)}`);
    assert(holdsProfile(h, 'mine'), `${way}: key new --profile exited 0, so config.json holds its profile; config is ${show(c)}`);
    assert(metLock, `${way}: ${second.what} met the lock while ${first.what} was held (ADR 0006 Decision 1)`);
    assert(lockFilesIn(h).length === 0, `${way}: no lock file is left; found ${show(lockFilesIn(h))}`);
  }
});

// ── CL3: a run that died doesn't block the home (AC4) ─────────────────────────────────────────────────────────────

test('CL3 [AC4]: a run killed with its write held leaves its lock, and later key new --profile and use runs take it over and write; six runs at once beside a lock whose process is gone all keep their profiles, and no lock file is left', async () => {
  // A run killed part-way through its write.
  const h = newHome();
  const dir = tmp('cl-marks-');
  const killed = cli(['key', 'new', '--profile', 'killed'], { home: h, env: holdEnv(dir, 'killed', { hold: true }) });
  let pid = null;
  try {
    // Signal only a pid read whole from the marker: a pid of 0 would signal this suite's own process group.
    await until(() => pidIn(dir, 'killed', 'held') > 0 || killed.state.ended, 'the run to reach its write of config.json');
    if (killed.state.ended) assert(false, `the run was held at its write of config.json; it ended instead: ${said(await killed)}`);
    pid = pidIn(dir, 'killed', 'held');
    if (!(pid > 0)) assert(false, `the held run's marker names its pid; it holds ${show(fs.readFileSync(path.join(dir, 'killed.held'), 'utf8'))}`);
    process.kill(pid, 'SIGKILL');
  } finally {
    if (!pid) release(dir, 'killed');
  }
  const k = await killed;
  assert(k.signal === 'SIGKILL', `the held run was killed; ${said(k)}`);
  const left = fs.existsSync(LOCK(h)) ? json(fs.readFileSync(LOCK(h), 'utf8')) : null;
  assert(left && left.pid === pid && left.host === HOST, `the run killed while its write was held left config.json.lock naming its pid ${pid} and this host (ADR 0006 Decision 2); found ${show(left)}`);
  const [after, use] = await Promise.all([cli(['key', 'new', '--profile', 'after'], { home: h }), cli(['use', ORIGIN], { home: h })]);
  assert(after.code === 0 && NO_STACK(after), `key new --profile after a killed run exits 0; ${said(after)}`);
  assert(use.code === 0 && NO_STACK(use), `use after a killed run exits 0; ${said(use)}`);
  assert(holdsProfile(h, 'after') && configOf(h).instance === ORIGIN, `both writes are in config.json; config is ${show(configOf(h))}`);
  assert(lockFilesIn(h).length === 0, `the killed run's lock was taken over and no lock file is left; found ${show(lockFilesIn(h))}`);

  // Six runs at once beside a lock whose process is gone.
  const s = homeWith(undefined);
  const gone = deadPid();
  placeLock(s, { pid: gone, host: HOST, token: '0123456789abcdef', since: '2026-12-21T00:00:00.000Z' });
  const names = [0, 1, 2, 3, 4, 5].map((i) => `stale-${i}`);
  const runs = await Promise.all(names.map((n) => cli(['key', 'new', '--profile', n], { home: s })));
  runs.forEach((r, i) => {
    assert(r.code === 0 && NO_STACK(r), `beside a lock of pid ${gone}, which no process has, ${names[i]} exits 0; ${said(r)}`);
    assert(holdsProfile(s, names[i]), `${names[i]} exited 0, so its profile is in config.json; config holds ${show(Object.keys(configOf(s).profiles || {}))}`);
  });
  assert(lockFilesIn(s).length === 0, `the stale lock was taken over and no lock file is left; found ${show(lockFilesIn(s))}`);
});

// ── CL4: a run that can't take the lock gives up and says why (AC5, AC6) ──────────────────────────────────────────

test('CL4 [AC5, AC6]: a run that can\'t take the lock exits 3 within its bound, naming config.json, its lock and who holds it, prints no npub, removes its key file and leaves the home as it was: a lock of a live process, a lock from another host, a lock that doesn\'t parse; key list and key show answer while the lock is held', async () => {
  const KP = NT.generateSecretKey();
  const kpPub = NT.getPublicKey(KP);
  const live = homeWith({ instance: 'http://localhost:9999', profiles: { p: { keyFile: 'keys/p' } } }, { p: KP });
  placeLock(live, { pid: process.pid, host: HOST, token: 'fedcba9876543210', since: '2026-12-21T01:02:03.000Z' });
  const elsewhere = homeWith(undefined);
  placeLock(elsewhere, { pid: deadPid(), host: 'another-machine.invalid', token: '00112233aabbccdd', since: '2026-12-21T01:02:03.000Z' });
  const unreadable = homeWith(undefined);
  placeLock(unreadable, '');
  const before = { live: snapshot(live), elsewhere: snapshot(elsewhere), unreadable: snapshot(unreadable) };

  const [x, u, y, z, list, keyShow] = await Promise.all([
    cli(['key', 'new', '--profile', 'x'], { home: live }),
    cli(['use', ORIGIN], { home: live }),
    cli(['key', 'new', '--profile', 'y'], { home: elsewhere }),
    cli(['key', 'new', '--profile', 'z'], { home: unreadable }),
    cli(['key', 'list'], { home: live }),
    cli(['key', 'show'], { home: live, env: { TAPESTRY_PROFILE: 'p' } }),
  ]);

  const names = (home, r, why) => {
    assert(r.stderr.includes(path.join(home, 'config.json')) && r.stderr.includes(LOCK(home)), `${why}: the message names config.json and its lock, ${LOCK(home)}; ${said(r)}`);
  };
  assert(x.code === 3 && x.stdout === '' && NO_STACK(x), `key new --profile beside a live process's lock exits 3, printing nothing on stdout and no stack trace; ${said(x)}`);
  names(live, x, 'key new --profile, live lock');
  assert(x.stderr.includes(`process ${process.pid}`) && x.stderr.includes(HOST), `the message names the holder, process ${process.pid} on ${HOST}; ${said(x)}`);
  assert(x.stderr.includes("profile 'x' wasn't added") && x.stderr.includes('The key made for it was removed'), `the message says the profile wasn't added and its key was removed; ${said(x)}`);
  assert(u.code === 3 && NO_STACK(u), `use beside a live process's lock exits 3, with no stack trace; ${said(u)}`);
  names(live, u, 'use, live lock');
  assert(y.code === 3 && y.stdout === '' && NO_STACK(y), `key new --profile beside another host's lock exits 3; ${said(y)}`);
  names(elsewhere, y, 'key new --profile, another host');
  assert(y.stderr.includes('another-machine.invalid'), `the message names the other host; ${said(y)}`);
  assert(z.code === 3 && z.stdout === '' && NO_STACK(z), `key new --profile beside a lock that doesn't parse exits 3; ${said(z)}`);
  names(unreadable, z, 'key new --profile, lock that does not parse');
  assert(z.stderr.includes("its lock doesn't say which"), `the message says the lock doesn't say who holds it; ${said(z)}`);
  for (const [k, home] of [['live', live], ['elsewhere', elsewhere], ['unreadable', unreadable]]) {
    assert(snapshot(home) === before[k], `the ${k} home is as it was: config.json, its lock and keys/ unchanged, and no key file or lock file left; before ${before[k]}, after ${snapshot(home)}`);
  }

  // Reading config.json doesn't take the lock (AC6), and the reads ran: they found profile p.
  const listed = json(list.stdout);
  const row = listed && (listed.profiles || []).find((p) => p.name === 'p');
  assert(list.code === 0 && row && row.pubkey === kpPub, `key list answers while the lock is held, listing profile p; ${said(list)}`);
  assert(keyShow.code === 0 && json(keyShow.stdout) && json(keyShow.stdout).pubkey === kpPub, `key show as profile p answers while the lock is held; ${said(keyShow)}`);
  for (const home of [live, elsewhere, unreadable]) fs.rmSync(LOCK(home), { force: true });
});

// ── CL5: updateConfig (ADR 0006 Decisions 1, 3 and 4) ──────────────────────────────────────────────────────────────

test('CL5 [ADR 0006 Decisions 1, 3, 4]: updateConfig takes over a lock of this process\'s own pid under another token; a change that returns null or throws leaves config.json as it was; writeConfig merges the top level; no lock is left after any of them; a lock holding another run\'s token when the write ends is left', () => {
  delete require.cache[require.resolve(IDENTITY_FILE)];
  const identity = require(IDENTITY_FILE);
  assert(typeof identity.updateConfig === 'function', `clients/cli/src/identity.js exports updateConfig (ADR 0006 Decision 1); it exports ${show(Object.keys(identity))}`);

  const h = homeWith({ profiles: { a: { keyFile: 'keys/a' } } });
  placeLock(h, { pid: process.pid, host: HOST, token: '0000000000000000', since: '2026-12-21T00:00:00.000Z' });
  identity.updateConfig(h, (c) => ({ ...c, instance: ORIGIN }));
  assert(configOf(h).instance === ORIGIN && configOf(h).profiles.a.keyFile === 'keys/a', `a lock of this process's pid under another token is a run that died with this pid, so it is taken over and the change written; config is ${show(configOf(h))}`);
  assert(lockFilesIn(h).length === 0, `no lock file is left; found ${show(lockFilesIn(h))}`);

  const bytes = fs.readFileSync(path.join(h, 'config.json'), 'utf8');
  let seen = null;
  identity.updateConfig(h, (c) => { seen = c; return null; });
  assert(seen && seen.instance === ORIGIN, `the change is given config.json as read under the lock; it got ${show(seen)}`);
  assert(fs.readFileSync(path.join(h, 'config.json'), 'utf8') === bytes && lockFilesIn(h).length === 0, 'a change that returns null writes nothing and leaves no lock');

  let thrown = null;
  try { identity.updateConfig(h, () => { throw new Error('the change refused'); }); } catch (e) { thrown = e; }
  assert(thrown && thrown.message === 'the change refused', `a change's error comes out of updateConfig as it was; got ${show(thrown && thrown.message)}`);
  assert(fs.readFileSync(path.join(h, 'config.json'), 'utf8') === bytes && lockFilesIn(h).length === 0, 'a change that throws writes nothing and leaves no lock');

  identity.writeConfig(h, { instance: 'http://localhost:1' });
  const c = configOf(h);
  assert(c.instance === 'http://localhost:1' && c.profiles && c.profiles.a && c.profiles.a.keyFile === 'keys/a', `writeConfig sets the key it is given and keeps the rest; config is ${show(c)}`);
  assert(lockFilesIn(h).length === 0, `writeConfig leaves no lock; found ${show(lockFilesIn(h))}`);

  // A run removes only its own lock (Decision 4): a lock that holds another run's token when the write ends is left.
  const other = `${JSON.stringify({ pid: process.pid, host: HOST, token: 'abcdefabcdef0123', since: '2026-12-21T02:00:00.000Z' })}\n`;
  identity.updateConfig(h, () => { placeLock(h, other); return null; });
  const kept = fs.existsSync(LOCK(h)) ? fs.readFileSync(LOCK(h), 'utf8') : null;
  assert(kept === other, `a run leaves a lock that holds another run's token when its write ends (ADR 0006 Decision 4); the lock holds ${show(kept)}`);
  fs.rmSync(LOCK(h), { force: true });
});

// ── CL6: a lock moved aside by mistake is put back (ADR 0006 Decision 3, step 3) ──────────────────────────────────

test('CL6 [AC1; ADR 0006 Decision 3]: a run that judged a lock stale and then moves another run\'s live lock aside puts it back, so the holder keeps the lock and both runs keep their profiles, the mover met the live lock after its takeover, and no lock file is left; with hard links and with hard links refused', async () => {
  for (const noLink of [false, true]) {
    const way = noLink ? 'hard links refused' : 'hard links';
    const h = homeWith(undefined);
    placeLock(h, { pid: deadPid(), host: HOST, token: '0123456789abcdef', since: '2026-12-21T00:00:00.000Z' });
    const dir = tmp('cl-marks-');
    // The holder starts first and is held before it first tries the lock, so that its start-up falls outside the
    // mover's wait for the lock (ADR 0006 Decision 2, step 4).
    const holder = cli(['key', 'new', '--profile', 'holder'], { home: h, env: holdEnv(dir, 'holder', { start: true, hold: true, noLink }) });
    let mover = null;
    try {
      await until(() => marked(dir, 'holder', 'at-start') || holder.state.ended, 'the holder to be held before it tries the lock');
      if (holder.state.ended) assert(false, `${way}: the holder was held before it tried the lock; it ended instead: ${said(await holder)}`);
      // The mover judges the stale lock stale and is held before it moves it.
      mover = cli(['key', 'new', '--profile', 'mover'], { home: h, env: holdEnv(dir, 'mover', { takeover: true, noLink }) });
      await until(() => marked(dir, 'mover', 'at-takeover') || mover.state.ended, 'the mover to be held at its takeover');
      if (mover.state.ended) assert(false, `${way}: the mover was held before it moved the stale lock; it ended instead: ${said(await mover)}`);
      // The holder takes the stale lock over itself, takes the lock, and is held at its write.
      release(dir, 'holder', 'go-start');
      await until(() => marked(dir, 'holder', 'held') || holder.state.ended, 'the holder to be held at its write of config.json');
      if (holder.state.ended) assert(false, `${way}: the holder was held at its write of config.json; it ended instead: ${said(await holder)}`);
      // Released, the mover moves the holder's live lock aside. It must put it back, and then meet it.
      release(dir, 'mover', 'go-takeover');
      await until(() => mover.state.ended || marked(dir, 'mover', 'met-lock-after-takeover'), 'the mover to end or to meet the lock after its takeover');
    } finally {
      release(dir, 'holder', 'go-start');
      release(dir, 'mover', 'go-takeover');
      release(dir, 'holder');
    }
    const [rm, rh] = await Promise.all([mover, holder]);
    for (const [name, r] of [['mover', rm], ['holder', rh]]) {
      assert(r.code === 0 && NO_STACK(r), `${way}: run '${name}' exits 0; ${said(r)}`);
      assert(holdsProfile(h, name), `${way}: run '${name}' exited 0, so its profile is in config.json and names its key file; config holds ${show(Object.keys(configOf(h).profiles || {}))}`);
    }
    assert(marked(dir, 'mover', 'met-lock-after-takeover'), `${way}: the mover put the holder's lock back and met it, so it waited for the holder's write (ADR 0006 Decision 3, step 3)`);
    assert(lockFilesIn(h).length === 0, `${way}: no lock file is left; found ${show(lockFilesIn(h))}`);
  }
});

// ── CL7: a lock whose making reported EEXIST is the run's own (ADR 0006 Amendment 1) ───────────────────────────────

// A wx open that reports EEXIST though it succeeded throws before its write, so its lock holds no record and no rule
// can call it the run's own (ADR 0006 Amendment 1, More that is left): this case has hard links only.
test('CL7 [ADR 0006 Amendment 1]: a run whose link of the lock succeeded but reported EEXIST, as NFS can on a retried call, finds its own token in the lock and writes at once: it exits 0 with its profile, and no lock file is left', async () => {
  const h = newHome();
  const dir = tmp('cl-marks-');
  const r = await cli(['key', 'new', '--profile', 'mine'], { home: h, env: holdEnv(dir, 'mine', { lockEexist: true }) });
  assert(marked(dir, 'mine', 'lock-eexist'), `the preload reported EEXIST for a lock the run linked; ${said(r)}`);
  assert(r.code === 0 && NO_STACK(r), `the run exits 0, holding the lock it made; ${said(r)}`);
  assert(holdsProfile(h, 'mine'), `the run exited 0, so its profile is in config.json; config holds ${show(Object.keys(configOf(h).profiles || {}))}`);
  assert(lockFilesIn(h).length === 0, `no lock file is left; found ${show(lockFilesIn(h))}`);
});

// ── CL8: a temporary record whose write fails is removed (ADR 0006 Decision 2, Amendment 1) ───────────────────────

test('CL8 [AC5; ADR 0006 Decision 2]: a run whose temporary record fails to write after the file was made, as on a full disk, exits 3 naming config.json and the error, prints no npub, removes its key file and its temporary record, and leaves the home as it was', async () => {
  const h = homeWith({ instance: 'http://localhost:9999' });
  const before = snapshot(h);
  const dir = tmp('cl-marks-');
  const r = await cli(['key', 'new', '--profile', 'full'], { home: h, env: holdEnv(dir, 'full', { tmpFail: 'ENOSPC' }) });
  assert(marked(dir, 'full', 'tmp-failed'), `the preload failed the temporary record's write; ${said(r)}`);
  assert(r.code === 3 && r.stdout === '' && NO_STACK(r), `the run exits 3, printing nothing on stdout and no stack trace; ${said(r)}`);
  assert(r.stderr.includes(path.join(h, 'config.json')) && r.stderr.includes('ENOSPC') && r.stderr.includes("profile 'full' wasn't added"), `the message names config.json, the error and the profile not added; ${said(r)}`);
  assert(snapshot(h) === before, `the home is as it was: no key file, no temporary record and no lock left; before ${before}, after ${snapshot(h)}`);
});

async function runAll() {
  try { return await run(); } finally { for (const c of running) { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
