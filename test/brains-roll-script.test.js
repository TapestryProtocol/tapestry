'use strict';
/**
 * deploy/host/roll-brains.sh, run whole against stand-ins (brains-launcher ADR 0001 amendment 3; stories 1 and 6).
 *
 * Every command the script reaches (git, docker, systemctl, install, flock, sleep) is a stand-in first on PATH that logs
 * its call. Nothing here starts a container, touches a git repository or opens a port.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROLL_SCRIPT = path.join(__dirname, '..', 'deploy/host/roll-brains.sh');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

const OLD = 'the old file\n';
const NEW = 'the new file\n';
const SERVING = '{"srv0":{"listen":[":443"]}}';

/**
 * Runs the script. `disk` is the checkout's Caddyfile before the run and `fetched` the one git fetch brings, which only
 * the checkout's move (git merge of the fetched commit) writes to disk. `fail` makes every call starting with it exit 1. `refuse` makes `caddy validate` refuse a file
 * with that text. `edgeRunning` is whether docker ps lists the edge before compose brings it up. `servers` is what the
 * running Caddy says it serves; `slowAnswers` is how many times it says nothing first.
 * `calls` holds each call in order; a call that read a file on standard input ends with ` < ` and that file.
 */
function runRollScript(args, { fail = '', disk = OLD, fetched = OLD, refuse = '', edgeRunning = true, servers = SERVING, slowAnswers = 0, noSites = '' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roll-brains-'));
  try {
    const bin = path.join(dir, 'bin');
    const repo = path.join(dir, 'tapestry');
    const caddyfile = path.join(repo, 'deploy/edge/Caddyfile');
    fs.mkdirSync(bin);
    fs.mkdirSync(path.dirname(caddyfile), { recursive: true });
    fs.writeFileSync(caddyfile, disk);
    fs.writeFileSync(path.join(dir, 'fetched'), fetched);
    fs.writeFileSync(path.join(dir, 'slow'), String(slowAnswers));
    const calls = path.join(dir, 'calls');
    for (const name of ['git', 'docker', 'systemctl', 'install', 'flock', 'sleep']) {
      fs.writeFileSync(path.join(bin, name), `#!/bin/bash
line="${name} $*"
input=""
case "$line" in "docker exec -i "*) input="$(/bin/cat)"; echo "$line < $input" >> "$STUB_DIR/calls" ;; *) echo "$line" >> "$STUB_DIR/calls" ;; esac
if [ -n "$STUB_FAIL" ] && [ "\${line#"$STUB_FAIL"}" != "$line" ]; then exit 1; fi
case "$line" in
  "git rev-parse FETCH_HEAD") echo ffffffffffffffffffffffffffffffffffffffff ;;
  "git show ffffffffffffffffffffffffffffffffffffffff:deploy/edge/Caddyfile") /bin/cat "$STUB_DIR/fetched" ;;
  "git merge --ff-only ffffffffffffffffffffffffffffffffffffffff") /bin/cat "$STUB_DIR/fetched" > deploy/edge/Caddyfile ;;
  "docker ps "*) echo edge-launcher; if [ "$STUB_EDGE" = up ]; then echo edge-caddy; fi ;;
  "docker exec -i edge-caddy caddy validate "*) if [ -n "$STUB_REFUSE" ] && [ "$input" = "$STUB_REFUSE" ]; then exit 1; fi ;;
  "docker exec -i edge-caddy caddy adapt "*)
    if [ -n "$STUB_NO_SITES" ] && [ "$input" = "$STUB_NO_SITES" ]; then echo '{"admin":{"listen":"localhost:2019"},"logging":{"logs":{"listen":{}}}}'
    else echo '{"apps":{"http":{"servers":{"srv0":{"listen":[":443"]}}}}}'; fi ;;
  "docker exec edge-caddy wget "*)
    left="$(/bin/cat "$STUB_DIR/slow")"
    if [ "$left" -gt 0 ]; then echo $((left - 1)) > "$STUB_DIR/slow"; exit 1; fi
    printf '%s' "$STUB_SERVERS" ;;
esac
exit 0
`, { mode: 0o755 });
    }
    const out = spawnSync('bash', [ROLL_SCRIPT, ...args], {
      encoding: 'utf8',
      timeout: 60000,
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        TAPESTRY_DIR: repo,
        BRAINS_ROLL_LOCK: path.join(dir, 'lock'),
        STUB_DIR: dir,
        STUB_FAIL: fail,
        STUB_REFUSE: refuse.trim(),
        STUB_NO_SITES: noSites.trim(),
        STUB_EDGE: edgeRunning ? 'up' : 'down',
        STUB_SERVERS: servers,
      },
    });
    const log = fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean) : [];
    return { status: out.status, stdout: out.stdout, stderr: out.stderr, calls: log, disk: fs.readFileSync(caddyfile, 'utf8') };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const LOCK = 'flock -w 3000 9';
const FETCH = 'git fetch origin staging';
const EDGE_UP = 'docker ps --filter status=running --format {{.Names}}';
// The fake git answers `git rev-parse FETCH_HEAD` with this id; the script must check and move to that very commit.
const FETCHED_ID = 'ffffffffffffffffffffffffffffffffffffffff';
const RESOLVE = 'git rev-parse FETCH_HEAD';
const SHOW = `git show ${FETCHED_ID}:deploy/edge/Caddyfile`;
const MERGE = `git merge --ff-only ${FETCHED_ID}`;
const validate = (file) => `docker exec -i edge-caddy caddy validate --config - --adapter caddyfile < ${file.trim()}`;
const adapt = (file) => `docker exec -i edge-caddy caddy adapt --config - --adapter caddyfile < ${file.trim()}`;
const reload = (file) => `docker exec -i edge-caddy caddy reload --config - --adapter caddyfile < ${file.trim()}`;
const CHECKOUT = [
  'git checkout staging',
  MERGE,
  'install -m 0644 deploy/host/brains-roll.service deploy/host/brains-roll.timer /etc/systemd/system/',
  'systemctl daemon-reload',
  'systemctl enable --now brains-roll.timer',
];
const COMPOSE_UP = 'docker compose -f deploy/edge/docker-compose.yml up -d --build';
const LIST = 'docker exec edge-launcher node cli.js list';
const ROLL = 'docker exec edge-launcher node cli.js roll dogfood';
const ASK_CADDY = 'docker exec edge-caddy wget -q -T 2 -O - http://127.0.0.1:2019/config/apps/http/servers';
const PRUNE = 'docker image prune -f';

/** `git show` and the validation it feeds start together, so their two log lines can come in either order. */
function inOrder(calls) {
  const out = [...calls];
  const i = out.indexOf(SHOW);
  if (i > 0 && out[i - 1].startsWith('docker exec -i edge-caddy caddy validate')) [out[i - 1], out[i]] = [out[i], out[i - 1]];
  return out;
}
const wholeRun = (file) => [LOCK, FETCH, RESOLVE, EDGE_UP, SHOW, validate(file), adapt(file), ...CHECKOUT, COMPOSE_UP, LIST, ROLL, validate(file), adapt(file), reload(file), ASK_CADDY, PRUNE];
/** Calls that would take Caddy down, whichever way they are written. */
const stopsCaddy = (calls) => calls.filter((c) => /^docker /.test(c) && /\b(restart|stop|down|kill|rm|pause|--force-recreate)\b/.test(c));
const oneLine = (r, pattern) => assert.equal(r.stderr.split('\n').filter((l) => pattern.test(l)).length, 1, `one line matching ${pattern}, got:\n${r.stderr}`);

test('H3: the roll script takes the lock, brings the checkout and the timer up to date, then the edge, then rolls and prunes', () => {
  const r = runRollScript(['staging'], { fetched: NEW });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(inOrder(r.calls), wholeRun(NEW));
});

test('H4: the roll script stops at the first failure, and a roll that stops leaves the old images for a retry', () => {
  const merge = runRollScript(['staging'], { fail: 'git merge' });
  assert.notEqual(merge.status, 0, 'a checkout that could not move must fail the run');
  assert.equal(merge.calls[merge.calls.length - 1], MERGE, 'nothing may follow a checkout that did not update');
  const roll = runRollScript(['staging'], { fetched: NEW, fail: ROLL });
  assert.notEqual(roll.status, 0, 'a roll that stopped on a brain must fail the run, so the journal and a hand run show it');
  assert.equal(roll.calls[roll.calls.length - 1], ROLL, 'no reload and no prune after a failed roll');
});

test('H5: the roll script refuses to run without a branch, and touches nothing', () => {
  const r = runRollScript([]);
  assert.notEqual(r.status, 0, 'no branch must fail');
  assert.match(r.stderr, /usage: roll-brains\.sh <branch>/);
  assert.deepEqual(r.calls, []);
});

test('a fetched file that Caddy refuses stops the update before the checkout moves', () => {
  const r = runRollScript(['staging'], { fetched: NEW, refuse: NEW });
  assert.notEqual(r.status, 0, 'a refused file must fail the run');
  assert.deepEqual(inOrder(r.calls), [LOCK, FETCH, RESOLVE, EDGE_UP, SHOW, validate(NEW)]);
  assert.equal(r.disk, OLD, 'the checkout keeps the file it had');
  oneLine(r, /^ERROR: .*nothing on this host was changed/);
});

test('a fetched commit without the file stops the update before the checkout moves', () => {
  const r = runRollScript(['staging'], { fail: SHOW });
  assert.notEqual(r.status, 0);
  assert.deepEqual(r.calls.filter((c) => /^(git (checkout|merge|pull)|install|systemctl|docker compose)/.test(c)), []);
  oneLine(r, /^ERROR: .*nothing on this host was changed/);
});

test('a fetched file with no site in it stops the update before the checkout moves', () => {
  const r = runRollScript(['staging'], { fetched: NEW, noSites: NEW });
  assert.notEqual(r.status, 0, 'a file that would leave the edge serving nothing must fail the run');
  assert.deepEqual(inOrder(r.calls), [LOCK, FETCH, RESOLVE, EDGE_UP, SHOW, validate(NEW), adapt(NEW)]);
  assert.equal(r.disk, OLD, 'the checkout keeps the file it had');
  oneLine(r, /^ERROR: .*nothing on this host was changed/);
  oneLine(r, /^The Caddyfile holds no site that listens anywhere$/);

  const adaptFails = runRollScript(['staging'], { fetched: NEW, fail: 'docker exec -i edge-caddy caddy adapt' });
  assert.notEqual(adaptFails.status, 0, 'a Caddy that cannot read the file out must fail the run');
  assert.equal(adaptFails.disk, OLD, 'the checkout keeps the file it had');
});

test('a file with no site in it is never given to the running Caddy', () => {
  // The edge wasn't up before the update, so the file is first looked at after the roll.
  const r = runRollScript(['staging'], { fetched: NEW, noSites: NEW, edgeRunning: false });
  assert.notEqual(r.status, 0, 'a file that would leave the edge serving nothing must fail the run');
  assert.equal(r.calls[r.calls.length - 1], adapt(NEW), 'nothing follows the look at the file');
  assert.ok(!r.calls.some((c) => c.startsWith('docker exec -i edge-caddy caddy reload')), 'no reload');
  assert.deepEqual(stopsCaddy(r.calls), []);
  oneLine(r, /^ERROR: .*was not given to the running Caddy.*mend it before then/);
});

test('the fetched file is validated before compose brings the edge up', () => {
  const r = runRollScript(['staging'], { fetched: NEW });
  const first = r.calls.indexOf(validate(NEW));
  assert.ok(first > -1 && first < r.calls.indexOf('git checkout staging') && first < r.calls.indexOf(COMPOSE_UP), r.calls.join('\n'));
});

test('a failed validation or a failed reload after the roll fails the run and never restarts the edge', () => {
  const reloadFails = runRollScript(['staging'], { fetched: NEW, fail: 'docker exec -i edge-caddy caddy reload' });
  assert.notEqual(reloadFails.status, 0, 'a failed reload must fail the run');
  assert.equal(reloadFails.calls[reloadFails.calls.length - 1], reload(NEW), 'nothing follows a failed reload');
  assert.deepEqual(stopsCaddy(reloadFails.calls), []);
  oneLine(reloadFails, /^ERROR: Caddy did not load .*keeps its previous configuration.*mend it before then/);

  // The edge wasn't up before the update, so the file is first looked at after the roll.
  const refused = runRollScript(['staging'], { fetched: NEW, refuse: NEW, edgeRunning: false });
  assert.notEqual(refused.status, 0, 'a refused file must fail the run');
  assert.equal(refused.calls[refused.calls.length - 1], validate(NEW), 'a refused file is not given to the running Caddy');
  assert.deepEqual(stopsCaddy(refused.calls), []);
  oneLine(refused, /^ERROR: .*was not given to the running Caddy.*mend it before then/);
});

test('an edge that serves nothing after a reload that worked fails the run', () => {
  for (const servers of ['', 'null', '{}', '{"listen":"localhost:2019"}']) {
    const r = runRollScript(['staging'], { fetched: NEW, servers });
    assert.notEqual(r.status, 0, `"${servers}" must fail the run`);
    const asked = r.calls.filter((c) => c === ASK_CADDY).length;
    assert.ok(asked > 1 && asked <= 30, `the wait is bounded: asked ${asked} times`);
    assert.ok(!r.calls.includes(PRUNE), 'no prune');
    assert.deepEqual(stopsCaddy(r.calls), []);
    oneLine(r, /^ERROR: .*edge does not answer/);
  }
  const slow = runRollScript(['staging'], { fetched: NEW, slowAnswers: 2 });
  assert.equal(slow.status, 0, `an edge that answers on the third try is fine: ${slow.stderr}`);
});

test('a night with the same file reloads it and restarts nothing', () => {
  const r = runRollScript(['staging']);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(inOrder(r.calls), wholeRun(OLD));
  assert.deepEqual(stopsCaddy(r.calls), []);
});

test('an edge that is not running is started by the update, and checked after it', () => {
  const r = runRollScript(['staging'], { fetched: NEW, edgeRunning: false });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.calls, [LOCK, FETCH, RESOLVE, EDGE_UP, ...CHECKOUT, COMPOSE_UP, LIST, ROLL, validate(NEW), adapt(NEW), reload(NEW), ASK_CADDY, PRUNE]);
  oneLine(r, /edge is not running/);

  const noDocker = runRollScript(['staging'], { fail: 'docker ps' });
  assert.notEqual(noDocker.status, 0, 'a Docker that does not answer is not the same as an edge that is not running');
  assert.deepEqual(noDocker.calls, [LOCK, FETCH, RESOLVE, EDGE_UP]);
});

test('the script holds no command that stops the edge', () => {
  const code = fs.readFileSync(ROLL_SCRIPT, 'utf8').split('\n').filter((l) => !/^\s*#/.test(l)).join('\n').replace(/\\\n/g, ' ');
  assert.doesNotMatch(code, /\b(restart|stop|down|kill|pause)\b|--force-recreate|docker (?:container )?rm\b/);
  assert.deepEqual(code.match(/docker compose[^\n]*/g), [COMPOSE_UP], 'compose is used once, to bring the edge stack up');
});

async function run() {
  let pass = 0;
  let fail = 0;
  for (const t of tests) {
    try { await t.fn(); console.log(`  ✓ ${t.name}`); pass++; }
    catch (err) { console.log(`  ✗ ${t.name}`); console.log(`      ${err.message}`); fail++; }
  }
  console.log(`\nthe roll script: ${pass} passed, ${fail} failed`);
  return { pass, fail, skipped: 0 };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail ? 1 : 0), (err) => { console.error(err); process.exit(1); });
}

module.exports = { run };
