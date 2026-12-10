'use strict';
/**
 * Tests for story dlist-watchlist #5 — the automatic adopt's supervisord wrapper, src/pipeline/auto-adopt/run.sh, run
 * in child processes, and its program block in docker/supervisord.conf.
 *
 * Story: engineering-team/stories/dlist-watchlist/5-adopt-automatically-when-an-item-arrives.md (AC5: off on a new
 *        instance; off stops it; on starts it; survives a restart)
 * ADR:   engineering-team/decisions/dlist-watchlist/0005-auto-adopt-program-calls-graph-adopt.md — Decision 1 (the
 *        program block; run.sh: flock -n on <dir>/daemon.lock on fd 8, idles while switch.json's first line lacks
 *        "on":true polling every AUTO_ADOPT_POLL_SECONDS, sources the conf in a subshell and runs node
 *        --max-old-space-size=256 index.js, backs off 1 s doubling to 30 s only after a non-zero exit, never exits by
 *        itself); Implementation notes ("Bash 3.2-compatible, no set -e"); Amendment 1 (Test Design) A1.6 for the
 *        wrapper's seams. Modelled on test/tagging-edges-realtime-wrapper.test.js, whose wrapper this one follows.
 *
 * Intentionally failing until run.sh lands (red phase): the script is looked up lazily in each test.
 *
 * How it runs. Each wrapper is started as supervisord starts it — `bash <repo>/src/pipeline/auto-adopt/run.sh` — in
 * its own process group, from a throwaway working directory, with:
 *   AUTO_ADOPT_STATE_DIR     a temp folder (switch.json and daemon.lock live in it), never /var/lib/brainstorm;
 *   BRAINSTORM_CONF          a temp conf of `export …` lines carrying a marker variable (A1.6: the conf's path, default
 *                            /etc/brainstorm.conf);
 *   AUTO_ADOPT_POLL_SECONDS  1 (3 where a poll sleep must not be mistaken for a backoff of 1 or 2 s);
 *   PATH                     the test's `sleep`, a stub `node` and a `flock` (a logging passthrough to flock(1), or a
 *                            perl shim over flock(2) where flock(1) is missing, as on macOS) before the host's PATH;
 *   NODE_OPTIONS             --require of a guard that makes every TCP connect throw, so that even a wrapper that
 *                            reached a real node by an absolute path could not open ws://127.0.0.1:7777.
 * The stub node records each start (its args, the marker, AUTO_ADOPT_STATE_DIR and the inode fd 8 is open on) and then
 * runs until signalled, exits at once with a chosen code, or holds until released. No real engine, Neo4j, relay or
 * network is involved. Every wrapper's process group is SIGKILLed when its scenario ends, and the temp root removed.
 *
 *   AW1   with no switch.json (a new instance), no node is started, and the wrapper keeps running (AC5)
 *   AW2   with switch.json off, or unreadable, no node is started
 *   AW3   switched on: node --max-old-space-size=256 <the index.js beside run.sh>, after the conf is sourced, with
 *         AUTO_ADOPT_STATE_DIR passed on and fd 8 open on <dir>/daemon.lock; the folder is 0700
 *   AW4   switched on while idle: node starts within a poll or two
 *   AW5   node exiting 0 with the switch still on starts again within a poll, with no backoff
 *   AW6   node exiting 0 after the switch went off is not started again until it is on again (AC5)
 *   AW7   node exiting non-zero backs off 1, 2, 4, 8, 16, 30, 30 s
 *   AW8   a second wrapper on the same folder never starts node; each takes flock -n 8 through PATH
 *   AW9   run.sh is bash-3.2-compatible, has no set -e, and parses under every bash on this host
 *   AW10  docker/supervisord.conf's [program:auto-adopt] block is Decision 1's
 *
 * Review round 1 (ADR Amendment 2; review engineering-team/reviews/dlist-watchlist/5-…md § Findings):
 *   AW11  [A2.1, B1] a switch the wrapper reads as on and the engine as off, node exiting 0 at once: at most about one
 *         start a poll, each after a poll sleep, never a tight loop (run on its own, after the shared scenarios)
 *   AW12  [A2.1, B1] OPERATIONS.md § 12.10 says a clean exit waits a poll
 *   AW13  [A2.7, N5] OPERATIONS.md § 12.10 points to § 12.9's "Installing it locally"
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '..');
const RUN_SH_REL = 'src/pipeline/auto-adopt/run.sh';
const RUN_SH = path.join(REPO, RUN_SH_REL);
const INDEX_JS = path.join(path.dirname(RUN_SH), 'index.js');
const HEAP_FLAG = '--max-old-space-size=256';
const BACKOFF = [1, 2, 4, 8, 16, 30, 30];
const OWNER = 'aa'.repeat(32);
const UNSET = '<unset>';

// ─── harness ─────────────────────────────────────────────────────────────────────────────────────────────────────
const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
class Skip extends Error { constructor(reason) { super(reason); this.skip = true; } }
const show = (v) => { try { return JSON.stringify(v); } catch (_) { return String(v); } };
const firstLine = (e) => String((e && e.message) || e).split('\n')[0];
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(pred, ms) { const end = Date.now() + ms; while (Date.now() < end) { if (pred()) return true; await delay(40); } return !!pred(); }
const rand = () => crypto.randomBytes(4).toString('hex');

function load() {
  try { fs.accessSync(RUN_SH, fs.constants.R_OK); return RUN_SH; } catch (e) { throw new Error(`${RUN_SH_REL} not implemented yet (ADR dlist-watchlist/0005 Decision 1; ${firstLine(e)})`); }
}

let HOST = null;
function host() {
  if (HOST) return HOST;
  const sh = (cmd) => spawnSync('bash', ['-c', cmd], { encoding: 'utf8', timeout: 5000 });
  const probe = sh('printf "%s\\n%s" "$BASH_VERSION" "$(command -v bash)"');
  const ok = !probe.error && probe.status === 0;
  const [version, bashPath] = ok ? probe.stdout.split('\n') : [];
  const which = (n) => { if (!ok) return null; const r = sh(`command -v ${n}`); const p = (r.stdout || '').trim(); return r.status === 0 && p.startsWith('/') ? p : null; };
  const flock = which('flock');
  const perl = which('perl');
  HOST = { bash: ok ? { version, path: bashPath && bashPath.startsWith('/') ? bashPath : 'bash' } : null, flock, perl, sleep: which('sleep') || '/bin/sleep', lockMode: flock ? 'flock' : (perl ? 'shim' : null) };
  return HOST;
}
function needHost() {
  const h = host();
  if (!h.bash) throw new Skip('no bash on this host');
  if (!h.lockMode) throw new Skip('neither flock(1) nor perl on this host');
}

// ─── stubs ───────────────────────────────────────────────────────────────────────────────────────────────────────
/** The stub node: one "start" line per start, then per $AW_STUB_DIR/behaviour(.<n>): run (default), exit:N or hold:N. */
const nodeStub = (realSleep, realNode) => `#!/bin/bash
d="\${AW_STUB_DIR:?AW_STUB_DIR unset}"
nap="${realSleep}"
n=$(( $(cat "$d/count" 2>/dev/null || echo 0) + 1 ))
printf '%s\\n' "$n" > "$d/count"
behaviour="$(cat "$d/behaviour.$n" 2>/dev/null || cat "$d/behaviour" 2>/dev/null)"
trap 'printf "signal\\t%s\\n" "$$" >> "$d/node.log"; exit 0' TERM INT
us=$'\\037'
args=""
for a in "$@"; do args="$args$a$us"; done
ino="$(NODE_OPTIONS= "${realNode}" -e 'try{process.stdout.write(String(require("fs").fstatSync(8,{bigint:true}).ino))}catch(e){process.stdout.write("closed")}' 2>/dev/null)"
printf 'start\\t%s\\t%s\\t%s\\t%s\\t%s\\n' "$$" "\${AW_MARKER-${UNSET}}" "\${AUTO_ADOPT_STATE_DIR-${UNSET}}" "$ino" "$args" >> "$d/node.log"
case "$behaviour" in
  exit:*) exit "\${behaviour#exit:}" ;;
esac
i=0
while [ "$i" -lt 300 ]; do
  case "$behaviour" in
    hold:*) if [ -e "$d/release" ]; then rm -f "$d/release"; exit "\${behaviour#hold:}"; fi ;;
  esac
  "$nap" 0.2
  i=$((i + 1))
done
exit 3
`;

/** flock(1)'s fd form over flock(2), for hosts without flock(1); logs "<args>\t<ok|busy|…>" to $AW_FLOCK_LOG. */
const FLOCK_SHIM = `#!/usr/bin/env perl
use strict; use warnings; use Fcntl qw(:flock);
my @argv = @ARGV;
sub done { my ($res, $code) = @_; if ($ENV{AW_FLOCK_LOG} && open(my $l, '>>', $ENV{AW_FLOCK_LOG})) { print $l join(' ', @argv), "\\t", $res, "\\n"; close $l; } exit $code; }
my ($nb, $sh, $un, $fd) = (0, 0, 0, undef);
my @a = @ARGV;
while (@a) {
  my $x = shift @a;
  if ($x eq '-n' || $x eq '--nb' || $x eq '--nonblock') { $nb = 1 }
  elsif ($x eq '-x' || $x eq '-e' || $x eq '--exclusive') { }
  elsif ($x eq '-s' || $x eq '--shared') { $sh = 1 }
  elsif ($x eq '-u' || $x eq '--unlock') { $un = 1 }
  elsif ($x =~ /^-([nxseu]+)$/) { my $f = $1; $nb = 1 if $f =~ /n/; $sh = 1 if $f =~ /s/; $un = 1 if $f =~ /u/ }
  elsif ($x =~ /^\\d+$/ && !@a) { $fd = $x }
  else { done('unsupported', 64) }
}
done('unsupported', 64) unless defined $fd;
my $fh;
for my $m ('>>&=', '<&=', '+<&=') { last if open($fh, $m, $fd); undef $fh; }
done('bad-fd', 1) unless $fh;
if ($un) { flock($fh, LOCK_UN) ? done('ok', 0) : done('busy', 1) }
my $op = $sh ? LOCK_SH : LOCK_EX;
if ($nb) { flock($fh, $op | LOCK_NB) ? done('ok', 0) : done('busy', 1) }
flock($fh, $op) ? done('ok', 0) : done('busy', 1);
`;
const flockPassthrough = (realFlock) => `#!/bin/bash
"${realFlock}" "$@"
rc=$?
case "$rc" in 0) res=ok ;; 1) res=busy ;; *) res="exit-$rc" ;; esac
if [ -n "\${AW_FLOCK_LOG:-}" ]; then printf '%s\\t%s\\n' "$*" "$res" >> "$AW_FLOCK_LOG"; fi
exit "$rc"
`;
/** The test's sleep: logs its argument; "long" (default) returns at once for 10 s or more; "fast" for its first 12. */
const sleepShim = (realSleep) => `#!/bin/bash
log="\${AW_SLEEP_LOG:?AW_SLEEP_LOG unset}"
n=0
if [ -f "$log" ]; then n=$(( $(wc -l < "$log") )); fi
printf 'sleep\\t%s\\n' "$*" >> "$log"
s="\${1:-0}"
case "$s" in ''|*[!0-9.]*) exec "${realSleep}" "$@" ;; esac
if [ "\${AW_SLEEP_MODE:-long}" = fast ] && [ "$n" -lt 12 ]; then exit 0; fi
w="\${s%%.*}"
if [ "\${w:-0}" -ge 10 ]; then exit 0; fi
exec "${realSleep}" "$@"
`;
/** Loaded into any real node through NODE_OPTIONS: every TCP or TLS connect throws, so nothing reaches a live port. */
const NET_GUARD = `'use strict';
const net = require('net'); const tls = require('tls');
const no = () => { throw new Error('auto-adopt wrapper suite: no real connection may be opened'); };
net.connect = no; net.createConnection = no; net.Socket.prototype.connect = no; tls.connect = no;
`;

let ROOT = null;
let TOOLS = null;
function tools() {
  if (TOOLS) return TOOLS;
  ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'auto-adopt-wrapper-'));
  const dir = (n) => { const p = path.join(ROOT, 'tools', n); fs.mkdirSync(p, { recursive: true }); return p; };
  const nodeBin = dir('node-stub');
  const flockBin = dir('flock');
  const sleepBin = dir('sleep');
  const cwd = dir('cwd');
  const h = host();
  fs.writeFileSync(path.join(nodeBin, 'node'), nodeStub(h.sleep, process.execPath), { mode: 0o755 });
  fs.writeFileSync(path.join(flockBin, 'flock'), h.lockMode === 'flock' ? flockPassthrough(h.flock) : FLOCK_SHIM, { mode: 0o755 });
  fs.writeFileSync(path.join(sleepBin, 'sleep'), sleepShim(h.sleep), { mode: 0o755 });
  const guard = path.join(ROOT, 'tools', 'net-guard.js');
  fs.writeFileSync(guard, NET_GUARD);
  TOOLS = { nodeBin, flockBin, sleepBin, cwd, guard };
  return TOOLS;
}
const canonicalSwitch = (on) => JSON.stringify({ version: 1, on, sweepMinutes: 60, onSince: on ? '2026-12-09T09:00:00.000Z' : null, changedAt: '2026-12-09T09:00:00.000Z', by: { role: 'owner', pubkey: OWNER } });
function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = `${file}.tmp-${rand()}`;
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, file);
}
const setSwitch = (dir, on) => writeAtomic(path.join(dir, 'switch.json'), canonicalSwitch(on));
function readLines(p) { try { return fs.readFileSync(p, 'utf8').split('\n').filter(Boolean); } catch (_) { return []; } }
function inoOf(p) { try { return String(fs.statSync(p, { bigint: true }).ino); } catch (_) { return null; } }

const LIVE = new Set();
let exitHook = false;
/** Start `bash run.sh` as supervisord would, in its own process group, in a scenario folder of its own. */
function spawnWrapper(label, { poll = '1', sleepMode = 'long', behaviour = null, perStart = {}, stateDir = null, switchOn = null, switchText = null } = {}) {
  const t = tools();
  const h = host();
  const base = path.join(ROOT, label);
  const stubDir = path.join(base, 'stub');
  fs.mkdirSync(stubDir, { recursive: true });
  const dir = stateDir || path.join(base, 'state', 'auto-adopt');
  if (switchOn !== null) setSwitch(dir, switchOn);
  if (switchText !== null) writeAtomic(path.join(dir, 'switch.json'), switchText);
  if (behaviour) fs.writeFileSync(path.join(stubDir, 'behaviour'), behaviour);
  for (const [n, b] of Object.entries(perStart)) fs.writeFileSync(path.join(stubDir, `behaviour.${n}`), b);
  const marker = `m-${rand()}`;
  const conf = path.join(base, 'brainstorm.conf');
  writeAtomic(conf, `# test conf\nAW_MARKER="${marker}"\nexport AW_MARKER\n`);
  const env = {
    PATH: [t.sleepBin, t.nodeBin, t.flockBin, process.env.PATH || '/usr/bin:/bin'].join(':'),
    HOME: base, LANG: 'C', LC_ALL: 'C',
    AUTO_ADOPT_STATE_DIR: dir,
    BRAINSTORM_CONF: conf,
    AUTO_ADOPT_POLL_SECONDS: poll,
    NODE_OPTIONS: `--require ${t.guard}`,
    AW_STUB_DIR: stubDir,
    AW_FLOCK_LOG: path.join(stubDir, 'flock.log'),
    AW_SLEEP_LOG: path.join(stubDir, 'sleep.log'),
    AW_SLEEP_MODE: sleepMode,
  };
  if (process.env.TMPDIR) env.TMPDIR = process.env.TMPDIR;
  const child = spawn(h.bash.path, [RUN_SH], { cwd: t.cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const w = { label, child, pid: child.pid, stubDir, dir, marker, out: '', exited: null };
  const keep = (b) => { w.out = (w.out + b.toString('utf8')).slice(-3000); };
  child.stdout.on('data', keep);
  child.stderr.on('data', keep);
  child.on('exit', (code, signal) => { w.exited = { code, signal, at: Date.now() }; });
  LIVE.add(w);
  if (!exitHook) { process.on('exit', () => { for (const x of LIVE) { try { process.kill(-x.pid, 'SIGKILL'); } catch (_) { /* gone */ } } }); exitHook = true; }
  return w;
}
function starts(w) {
  return readLines(path.join(w.stubDir, 'node.log')).filter((l) => l.startsWith('start\t')).map((l) => {
    const f = l.split('\t');
    return { pid: Number(f[1]), marker: f[2], stateDir: f[3], fd8: f[4], args: (f[5] || '').split('\u001f').slice(0, -1) };
  });
}
const sleeps = (w) => readLines(path.join(w.stubDir, 'sleep.log')).map((l) => l.split('\t').slice(1).join('\t'));
const flocks = (w) => readLines(path.join(w.stubDir, 'flock.log')).map((l) => { const i = l.lastIndexOf('\t'); return { args: l.slice(0, i), res: l.slice(i + 1) }; });
async function kill(w) {
  const group = (sig) => { try { process.kill(-w.pid, sig); return true; } catch (_) { return false; } };
  if (!w.exited) group('SIGKILL');
  await waitFor(() => w.exited, 3000);
  if (group(0)) { group('SIGKILL'); await waitFor(() => !group(0), 2000); }
  LIVE.delete(w);
}
const tail = (w) => (w.out.trim() ? `\n        wrapper output (tail): ${show(w.out.trim().slice(-400))}` : '');

// ─── scenarios: run once, concurrently, the first time a test needs one ─────────────────────────────────────────
let SCEN = null;
function scenarios() {
  if (SCEN) return SCEN;
  load();
  needHost();
  tools();
  SCEN = (async () => {
    const out = {};
    const jobs = {
      async missing() {
        const w = spawnWrapper('missing');
        await delay(3000);
        out.missing = { starts: starts(w), exited: w.exited, out: w.out };
        await kill(w);
      },
      async offAndBad() {
        const off = spawnWrapper('off', { switchOn: false });
        const bad = spawnWrapper('bad', { switchText: '{"version":1,"on": true, not json' });
        await delay(3000);
        out.off = { starts: starts(off), exited: off.exited };
        out.bad = { starts: starts(bad), exited: bad.exited };
        await kill(off); await kill(bad);
      },
      async on() {
        const w = spawnWrapper('on', { switchOn: true, behaviour: 'run' });
        await waitFor(() => starts(w).length >= 1, 5000);
        const lockIno = inoOf(path.join(w.dir, 'daemon.lock'));
        let mode = null;
        try { mode = fs.statSync(w.dir).mode & 0o777; } catch (_) { /* none */ }
        out.on = { starts: starts(w), dir: w.dir, marker: w.marker, lockIno, mode, out: w.out };
        await kill(w);
      },
      async flip() {
        const w = spawnWrapper('flip', { switchOn: false, behaviour: 'run' });
        await delay(1500);
        const before = starts(w).length;
        const at = Date.now();
        setSwitch(w.dir, true);
        await waitFor(() => starts(w).length > before, 4000);
        out.flip = { before, started: starts(w).length > before, ms: Date.now() - at, out: w.out };
        await kill(w);
      },
      async clean() {
        const w = spawnWrapper('clean', { switchOn: true, poll: '3', behaviour: 'exit:0' });
        await waitFor(() => starts(w).length >= 3, 9000);
        out.clean = { starts: starts(w), sleeps: sleeps(w), out: w.out };
        await kill(w);
      },
      async offAfter() {
        const w = spawnWrapper('offafter', { switchOn: true, behaviour: 'run', perStart: { 1: 'hold:0' } });
        await waitFor(() => starts(w).length >= 1, 5000);
        setSwitch(w.dir, false);
        fs.writeFileSync(path.join(w.stubDir, 'release'), '');
        await delay(3500);
        const whileOff = starts(w).length;
        setSwitch(w.dir, true);
        await waitFor(() => starts(w).length > whileOff, 4000);
        out.offAfter = { whileOff, after: starts(w).length, out: w.out };
        await kill(w);
      },
      async backoff() {
        const w = spawnWrapper('backoff', { switchOn: true, poll: '3', sleepMode: 'fast', behaviour: 'exit:1' });
        await waitFor(() => sleeps(w).filter((s) => s !== '3').length >= BACKOFF.length, 6000);
        out.backoff = { sleeps: sleeps(w), starts: starts(w).length, out: w.out };
        await kill(w);
      },
      async lock() {
        const dir = path.join(ROOT, 'lock-shared', 'auto-adopt');
        setSwitch(dir, true);
        const a = spawnWrapper('lock-a', { stateDir: dir, behaviour: 'run' });
        await waitFor(() => starts(a).length >= 1, 5000);
        const b = spawnWrapper('lock-b', { stateDir: dir, behaviour: 'run' });
        await delay(3000);
        out.lock = { a: starts(a).length, b: starts(b).length, flocksA: flocks(a), flocksB: flocks(b), outB: b.out };
        await kill(a); await kill(b);
      },
    };
    await Promise.all(Object.values(jobs).map((j) => j().catch((e) => { out.error = (out.error || '') + firstLine(e) + '; '; })));
    return out;
  })();
  return SCEN;
}

// ─── tests ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('AW1 [AC5 "on a new instance it starts off", Decision 1]: with no switch.json, no node is started, and the wrapper keeps running', async () => {
  const s = (await scenarios()).missing;
  assert(s, 'the scenario ran');
  assert(s.starts.length === 0, `no node while off; got ${s.starts.length} start(s)`);
  assert(s.exited === null, `the wrapper never exits by itself; it exited ${show(s.exited)}`);
});

test('AW2 [Decision 1, Decision 2 "unreadable means off"]: with switch.json off, or unreadable, no node is started', async () => {
  const s = await scenarios();
  assert(s.off && s.off.starts.length === 0 && s.off.exited === null, `off: no node, and still running; got ${show(s.off)}`);
  assert(s.bad && s.bad.starts.length === 0 && s.bad.exited === null, `unreadable: no node; got ${show(s.bad)}`);
});

test('AW3 [Decision 1]: switched on — node --max-old-space-size=256 <the index.js beside run.sh>, after the conf is sourced, with AUTO_ADOPT_STATE_DIR passed on and fd 8 open on <dir>/daemon.lock; the folder is 0700', async () => {
  const s = (await scenarios()).on;
  assert(s && s.starts.length >= 1, `node starts while the switch is on${s ? tail({ out: s.out }) : ''}`);
  const st = s.starts[0];
  assert(show(st.args) === show([HEAP_FLAG, INDEX_JS]), `argv: ${HEAP_FLAG} ${INDEX_JS}; got ${show(st.args)}`);
  assert(st.marker === s.marker, `the conf was sourced first (its marker is in node's environment); got ${show(st.marker)}`);
  assert(st.stateDir === s.dir, `AUTO_ADOPT_STATE_DIR is passed on; got ${show(st.stateDir)}`);
  assert(s.lockIno && st.fd8 === s.lockIno, `fd 8 is open on <dir>/daemon.lock (inode ${s.lockIno}); got ${show(st.fd8)}`);
  assert(s.mode === 0o700, `the folder is 0700; got ${s.mode === null ? 'none' : s.mode.toString(8)}`);
});

test('AW4 [Decision 1 "polling every 2 s"]: switched on while idle, node starts within a poll or two', async () => {
  const s = (await scenarios()).flip;
  assert(s && s.before === 0, 'no node before');
  assert(s.started && s.ms <= 3500, `node starts within about two polls of 1 s; took ${s && s.ms} ms${s ? tail({ out: s.out }) : ''}`);
});

test('AW5 [Decision 1 "one difference: it backs off only after a non-zero exit"]: node exiting 0 with the switch still on starts again within a poll, with no backoff sleep', async () => {
  const s = (await scenarios()).clean;
  assert(s && s.starts.length >= 3, `three starts within 9 s at a 3 s poll; got ${s && s.starts.length}${s ? tail({ out: s.out }) : ''}`);
  const other = s.sleeps.filter((x) => x !== '3');
  assert(other.length === 0, `only poll sleeps (3), never a backoff sleep; got ${show(s.sleeps)}`);
});

test('AW6 [AC5 "turning it off stops both", Decision 1]: node exiting 0 after the switch went off is not started again until it is on again', async () => {
  const s = (await scenarios()).offAfter;
  assert(s && s.whileOff === 1, `one start, and none while off; got ${s && s.whileOff}${s ? tail({ out: s.out }) : ''}`);
  assert(s.after === 2, `switched on again, node starts again; got ${s.after} starts`);
});

test('AW7 [Decision 1]: node exiting non-zero backs off 1, 2, 4, 8, 16, 30, 30 s', async () => {
  const s = (await scenarios()).backoff;
  const b = (s ? s.sleeps : []).filter((x) => x !== '3').slice(0, BACKOFF.length);
  assert(show(b) === show(BACKOFF.map(String)), `the backoff sleeps: ${show(BACKOFF)}; got ${show(s && s.sleeps)}${s ? tail({ out: s.out }) : ''}`);
});

test('AW8 [Decision 1 "flock -n on <dir>/daemon.lock (fd 8)"]: a second wrapper on the same folder never starts node; each takes flock -n 8 through PATH', async () => {
  const s = (await scenarios()).lock;
  assert(s && s.a === 1 && s.b === 0, `one engine at a time: the first starts node, the second never does; got ${show(s && { a: s.a, b: s.b })}`);
  const nb = (list) => list.find((f) => /(^|\s)-n(\s|$)/.test(f.args) && /(^|\s)8$/.test(f.args));
  assert(nb(s.flocksA) && nb(s.flocksA).res === 'ok', `the first takes flock -n 8; got ${show(s.flocksA)}`);
  assert(nb(s.flocksB) && nb(s.flocksB).res === 'busy', `the second's flock -n 8 finds it busy; got ${show(s.flocksB)}`);
});

test('AW9 [Implementation notes "Bash 3.2-compatible, no set -e"]: run.sh has no set -e and no bash-4-only syntax, and parses under every bash on this host', () => {
  load();
  const src = fs.readFileSync(RUN_SH, 'utf8');
  const code = src.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  assert(!/^\s*set\s+-[a-z]*e/m.test(code), 'no set -e: the loop must outlive every failure of what it runs');
  const bash4 = [[/\bdeclare\s+-A\b|\blocal\s+-A\b/, 'associative arrays'], [/\$\{[A-Za-z_][A-Za-z0-9_]*(,,|\^\^)\}/, 'case modification'], [/\bmapfile\b|\breadarray\b/, 'mapfile'], [/\|&/, '|&'], [/&>>/, '&>>'], [/\bcoproc\b/, 'coproc']];
  const found = bash4.filter(([re]) => re.test(code)).map(([, w]) => w);
  assert(found.length === 0, `bash-4-only syntax: ${found.join(', ')}`);
  const bashes = [...new Set(['/bin/bash', host().bash && host().bash.path].filter(Boolean))].filter((b) => fs.existsSync(b));
  for (const b of bashes) {
    const r = spawnSync(b, ['-n', RUN_SH], { encoding: 'utf8' });
    assert(r.status === 0, `${b} -n run.sh: ${r.stderr}`);
  }
  assert(!/\/usr\/(local\/)?bin\/node\b|\$\(\s*command -v node/.test(code), 'node is run by its bare name, through PATH');
});

test('AW10 [Decision 1]: docker/supervisord.conf has [program:auto-adopt] as Decision 1 gives it', () => {
  const conf = fs.readFileSync(path.join(REPO, 'docker/supervisord.conf'), 'utf8');
  const start = conf.indexOf('[program:auto-adopt]');
  assert(start >= 0, 'docker/supervisord.conf has a [program:auto-adopt] block');
  const rest = conf.slice(start + 1);
  const end = rest.search(/\n\[/);
  const block = conf.slice(start, end < 0 ? conf.length : start + 1 + end);
  const kv = Object.fromEntries(block.split('\n').slice(1).map((l) => l.trim()).filter((l) => l && !l.startsWith(';') && !l.startsWith('#') && l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
  const want = {
    command: '/bin/bash /usr/local/lib/node_modules/brainstorm/src/pipeline/auto-adopt/run.sh',
    autostart: 'true', autorestart: 'true', startsecs: '2', startretries: '100', stopasgroup: 'true', killasgroup: 'true', stopwaitsecs: '10', priority: '36',
    stdout_logfile: '/var/log/supervisor/auto-adopt.log', stderr_logfile: '/var/log/supervisor/auto-adopt-error.log',
    stdout_logfile_maxbytes: '5MB', stderr_logfile_maxbytes: '5MB', stdout_logfile_backups: '2', stderr_logfile_backups: '2',
  };
  const wrong = Object.entries(want).filter(([k, v]) => kv[k] !== v).map(([k, v]) => `${k}: want ${v}, got ${kv[k] === undefined ? '(none)' : kv[k]}`);
  assert(wrong.length === 0, `the block differs from Decision 1:\n        ${wrong.join('\n        ')}`);
});

// ─── review round 1 (ADR Amendment 2) ────────────────────────────────────────────────────────────────────────────

test('AW11 [Amendment 2.1, review B1]: a switch the wrapper reads as on and the engine as off (sweepMinutes 0), with node exiting 0 at once, starts node at most about once a poll — a poll sleep before each restart — not in a tight loop', async () => {
  load();
  needHost();
  tools();
  // The engine reads sweepMinutes 0 as no switch (story Deviation 3), so the real one would end at once with 0.
  const text = JSON.stringify({ version: 1, on: true, sweepMinutes: 0, onSince: '2026-12-09T09:00:00.000Z', changedAt: '2026-12-09T09:00:00.000Z', by: { role: 'owner', pubkey: OWNER } });
  assert(text.split('\n')[0].includes('"on":true'), 'the fixture\'s first line holds "on":true');
  const w = spawnWrapper('cleanloop', { switchText: text, poll: '1', behaviour: 'exit:0' });
  let n = 0;
  let sl = [];
  try {
    await delay(3500);
    n = starts(w).length;
    sl = sleeps(w);
  } finally {
    await kill(w);
  }
  assert(n >= 2, `node is still started again after a clean exit (within a poll or two); got ${n} start(s)${tail(w)}`);
  assert(n <= 5, `at most about one start a poll (1 s) over 3.5 s; got ${n} starts`);
  const polls = sl.filter((x) => x === '1').length;
  assert(polls >= n - 1, `a poll sleep (1) before each restart; ${n} starts, sleeps ${show(sl.slice(0, 12))}`);
  assert(sl.every((x) => x === '1'), `only poll sleeps, never a backoff after exit 0; got ${show(sl.slice(0, 12))}`);
});

/** OPERATIONS.md § 12.10, from its heading to the next heading. */
function section1210() {
  const ops = fs.readFileSync(path.join(REPO, 'OPERATIONS.md'), 'utf8');
  const start = ops.indexOf('### 12.10 ');
  assert(start >= 0, 'OPERATIONS.md has § 12.10');
  const rest = ops.slice(start + 1);
  const end = rest.search(/\n#{2,3} /);
  return ops.slice(start, end < 0 ? ops.length : start + 1 + end);
}

test('AW12 [Amendment 2.1, review B1]: OPERATIONS.md § 12.10 says the wrapper waits a poll after a clean exit before it starts node again', () => {
  const sec = section1210();
  const sentences = sec.split(/(?<=[.!?])\s+/);
  const says = sentences.find((x) => /\b(clean exit|exits? (with )?0|exits? cleanly|exit 0)\b/i.test(x) && /\b(waits?|naps?|pauses?|sleeps?)\b/i.test(x) && /\bpoll\b/i.test(x));
  assert(says, `a sentence of § 12.10 says that after exit 0 the wrapper waits (naps, pauses) a poll; § 12.10's sentences on exits: ${show(sentences.filter((x) => /exit/i.test(x)))}`);
});

test('AW13 [Amendment 2.7, review N5]: OPERATIONS.md § 12.10 points to § 12.9\'s "Installing it locally" steps for installing auto-adopt without a rebuild', () => {
  const sec = section1210();
  assert(/Installing it locally/.test(sec), `§ 12.10 names § 12.9's "Installing it locally"; got none in ${show(sec.length)} characters`);
  assert(/§\s*12\.9\b|12\.9\b/.test(sec), '§ 12.10 names § 12.9');
});

// ─── run ─────────────────────────────────────────────────────────────────────────────────────────────────────────
async function run() {
  console.log('\n--- auto-adopt wrapper tests (dlist-watchlist #5 — run.sh in child processes, and its program block) ---');
  let pass = 0, fail = 0, skipped = 0;
  const failures = [];
  try {
    for (const [name, fn] of tests) {
      try { await fn(); console.log(`  PASS  ${name}`); pass++; }
      catch (err) {
        if (err && err.skip) { console.log(`  SKIP  ${name} (${err.message})`); skipped++; continue; }
        console.log(`  FAIL  ${name}\n        ${err.message}`); failures.push({ name, message: err.message }); fail++;
      }
    }
  } finally {
    for (const w of [...LIVE]) await kill(w);
    if (ROOT) fs.rmSync(ROOT, { recursive: true, force: true });
    ROOT = null; TOOLS = null; SCEN = null;
  }
  console.log(`\nauto-adopt-wrapper: ${pass} passed, ${fail} failed, ${skipped} skipped`);
  return { pass, fail, skipped, failures };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail === 0 ? 0 : 1)).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { run };
