'use strict';
/**
 * brains-launcher #1: the repo changes a launched brain needs, which any self-hoster can also use.
 * ADR:   engineering-team/decisions/done/brains-launcher/0001-one-droplet-compose-launcher.md
 * Story: engineering-team/stories/done/brains-launcher/1-launch-a-brain.md
 *
 * Stack-free. The firmware script runs for real against a stub curl on PATH. The readiness handler runs against a fake
 * install state. The entrypoint's wiring is checked on source, as test/strfry-router-first-boot-config.test.js does.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = path.join(__dirname, '..');
const ENTRYPOINT = fs.readFileSync(path.join(REPO, 'docker/entrypoint.sh'), 'utf8');
const COMPOSE = fs.readFileSync(path.join(REPO, 'docker-compose.yml'), 'utf8');
const FIRMWARE_SCRIPT = path.join(REPO, 'tools/firmware-on-boot.sh');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }

/* ── Idle first boot ── */

test('R1: first boot does not copy the old router config, whose streams would run until the app replaced it', () => {
  assert(!/cp\s+\S*setup\/strfry-router-tapestry\.config/.test(ENTRYPOINT),
    'entrypoint.sh must not copy setup/strfry-router-tapestry.config to /etc/');
});

/* ── Firmware on first boot ── */

/** Runs the script with a stub curl. `statuses` are install-status answers, in order; the last repeats. */
/**
 * Runs tools/firmware-on-boot.sh with a stand-in curl first on PATH. An install POST is logged `POST <url>`; a
 * migration's POST (story graph-operations-first-slice #110, ADR 0110 Decision 12) is logged `MIGRATE <url>|<body>|<header>`.
 * installed-firmware-list's answers migrateResult, or nothing with curl's timeout exit (28) when that is null; an array
 * gives one answer a call, the last repeating. tapestry-keys' answers keysResult the same way.
 */
function runFirmwareScript({ statuses, installResults = ['{"success":true}'], tries = 6, marker, migrateResult = '{"success":true,"data":{"state":"done"}}', keysResult = '{"success":true,"data":{"state":"already-applied"}}', migrateTries = 3 }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'firmware-on-boot-'));
  const calls = path.join(dir, 'calls');
  const markerFile = path.join(dir, 'marker');
  if (marker !== undefined) fs.writeFileSync(markerFile, marker);
  fs.writeFileSync(path.join(dir, 'statuses'), statuses.join('\n') + '\n');
  fs.writeFileSync(path.join(dir, 'results'), installResults.join('\n') + '\n');
  const lines = (x) => (Array.isArray(x) ? x : [x]).join('\n') + '\n';
  if (migrateResult !== null) fs.writeFileSync(path.join(dir, 'migrate'), lines(migrateResult));
  if (keysResult !== null) fs.writeFileSync(path.join(dir, 'keys'), lines(keysResult));
  fs.writeFileSync(path.join(dir, 'curl'), `#!/bin/bash
args=("$@"); body=""; header=""
for ((i=0; i<\${#args[@]}; i++)); do
  case "\${args[i]}" in
    -d|--data) body="\${args[i+1]}" ;;
    -H) header="\${args[i+1]}" ;;
  esac
done
case "$*" in
  *lifecycle/migrate*)
    echo "MIGRATE \${@: -1}|$body|$header" >> "${calls}"
    case "$body" in *tapestry-keys*) f="${dir}/keys" ;; *) f="${dir}/migrate" ;; esac
    [ -f "$f" ] || exit 28
    line="$(head -n 1 "$f")"
    [ "$(wc -l < "$f")" -gt 1 ] && sed -i.bak 1d "$f"
    printf '%s' "$line"
    ;;
  *-X\\ POST*)
    echo POST "\${@: -1}" >> "${calls}"
    printf '%s\n' "$body" >> "${dir}/bodies"
    line="$(head -n 1 "${dir}/results")"
    [ "$(wc -l < "${dir}/results")" -gt 1 ] && sed -i.bak 1d "${dir}/results"
    printf '%s' "$line"
    ;;
  *)
    echo GET "\${@: -1}" >> "${calls}"
    line="$(head -n 1 "${dir}/statuses")"
    [ "$(wc -l < "${dir}/statuses")" -gt 1 ] && sed -i.bak 1d "${dir}/statuses"
    printf '%s' "$line"
    ;;
esac
`, { mode: 0o755 });
  const out = spawnSync('bash', [FIRMWARE_SCRIPT], {
    encoding: 'utf8',
    // No FIRMWARE_ON_BOOT_ setting of this process's own reaches the script.
    env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('FIRMWARE_ON_BOOT_'))), PATH: `${dir}:${process.env.PATH}`, FIRMWARE_ON_BOOT_WAIT_SECONDS: '0', FIRMWARE_ON_BOOT_TRIES: String(tries), ...(migrateTries === null ? {} : { FIRMWARE_ON_BOOT_MIGRATE_TRIES: String(migrateTries) }), FIRMWARE_ON_BOOT_MARKER: markerFile },
  });
  const log = fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8').trim().split('\n') : [];
  const written = fs.existsSync(markerFile) ? fs.readFileSync(markerFile, 'utf8') : null;
  // Each install POST's -d body, in order (firmware-safety-switch #1).
  const postBodies = fs.existsSync(path.join(dir, 'bodies')) ? fs.readFileSync(path.join(dir, 'bodies'), 'utf8').split('\n').filter((l) => l !== '') : [];
  return { status: out.status, stdout: out.stdout, posts: log.filter((l) => l.startsWith('POST')), postBodies, migrations: log.filter((l) => l.startsWith('MIGRATE')), log, marker: written };
}

const INSTALLED = '{"success":true,"installed":true,"installedCount":3,"totalCount":3,"activeVersion":"v2"}';
const MISSING = '{"success":true,"installed":false,"installedCount":0,"totalCount":3,"activeVersion":"v2"}';
const NEO4J_DOWN = '{"success":false,"error":"connection refused"}';

test('F1: firmware this script finished installing means no install, so a restart is a no-op', () => {
  const r = runFirmwareScript({ statuses: [INSTALLED], marker: 'v2' });
  assert(r.status === 0, `exit ${r.status}`);
  assert(r.posts.length === 0, `expected no POST, got ${r.posts}`);
});

test('F2: a fresh instance installs once, then finishes and records the version', () => {
  const r = runFirmwareScript({ statuses: [MISSING, INSTALLED] });
  assert(r.status === 0, `exit ${r.status}`);
  assert(r.posts.length === 1, `expected one POST, got ${r.posts}`);
  assert(r.posts[0].endsWith('/api/firmware/install'), `posted to ${r.posts[0]}`);
  assert(r.marker === 'v2', `marker: ${r.marker}`);
});

test('F8: headers with no marker mean an install stopped partway, so it installs again', () => {
  const r = runFirmwareScript({ statuses: [INSTALLED, INSTALLED] });
  assert(r.posts.length === 1, `expected one POST, got ${r.posts}`);
  assert(r.marker === 'v2', `marker: ${r.marker}`);
});

test('F9: a failed install writes no marker', () => {
  const r = runFirmwareScript({ statuses: [INSTALLED], installResults: ['{"success":false,"error":"killed"}'], tries: 3 });
  assert(r.status !== 0, `exit ${r.status}`);
  assert(r.marker === null, `marker: ${r.marker}`);
  assert(r.posts.length === 3, `expected a try each time, got ${r.posts}`);
});

test('F10: a new firmware version installs again', () => {
  const r = runFirmwareScript({ statuses: [INSTALLED, INSTALLED], marker: 'v1' });
  assert(r.posts.length === 1, `expected one POST, got ${r.posts}`);
  assert(r.marker === 'v2', `marker: ${r.marker}`);
});

// Story graph-operations-first-slice #110, the owner's ruling of 2026-12-11 (ADR 0110 Decision 12): every boot runs
// lifecycle migrate --migration installed-firmware-list once firmware is installed; a failed migration doesn't stop it.
const MIGRATE_ROUTE = '/api/tapestry/lifecycle/migrate';
// Review round 1, finding 6: tapestry-keys first, which installed-firmware-list requires (ADR 0110 Decision 8), each
// waiting up to 600 s for its job.
const KEYS_BODY = '{"migration":"tapestry-keys","wait":600}';
const MIGRATE_BODY = '{"migration":"installed-firmware-list","wait":600}';
const parts = (line) => line.slice('MIGRATE '.length).split('|');

test('BT1: firmware already installed: no install, then tapestry-keys and installed-firmware-list, in that order, each POSTed with its body and JSON content type', () => {
  const r = runFirmwareScript({ statuses: [INSTALLED], marker: 'v2' });
  assert(r.status === 0, `exit ${r.status}`);
  assert(r.posts.length === 0, `expected no install POST, got ${r.posts}`);
  assert(r.migrations.length === 2, `expected two migration POSTs, got ${r.migrations}`);
  for (const [line, want] of [[r.migrations[0], KEYS_BODY], [r.migrations[1], MIGRATE_BODY]]) {
    const [url, body, header] = parts(line);
    assert(url.endsWith(MIGRATE_ROUTE) && body === want && /^Content-Type: application\/json$/i.test(header), `the call ${line}; want the body ${want}`);
  }
});

test('BT2: a fresh instance installs, then runs the two migrations once', () => {
  const r = runFirmwareScript({ statuses: [MISSING, INSTALLED] });
  assert(r.status === 0, `exit ${r.status}`);
  assert(r.marker === 'v2', `marker: ${r.marker}`);
  const install = r.log.findIndex((l) => l.startsWith('POST'));
  const migration = r.log.findIndex((l) => l.startsWith('MIGRATE'));
  assert(r.migrations.length === 2 && install >= 0 && migration > install, `install, then the two migrations; got ${r.log}`);
});

test('BT3: a failed or silent migration is logged and the boot goes on; an applied one is named', () => {
  for (const migrateResult of ['{"success":false,"code":"busy"}', null]) {
    const r = runFirmwareScript({ statuses: [MISSING, INSTALLED], migrateResult });
    assert(r.status === 0, `${migrateResult}: exit ${r.status}`);
    assert(r.marker === 'v2', `${migrateResult}: marker ${r.marker}`);
    assert(/migration.*fail|fail.*migration/i.test(r.stdout), `${migrateResult}: stdout says the migration failed; got ${r.stdout}`);
  }
  const r = runFirmwareScript({ statuses: [INSTALLED], marker: 'v2', migrateResult: '{"success":true,"data":{"state":"already-applied"}}' });
  assert(r.status === 0 && /already-applied/.test(r.stdout), `stdout names already-applied; got ${r.status} ${r.stdout}`);
});

test('BT4: an install that never finishes runs no migration', () => {
  const r = runFirmwareScript({ statuses: [INSTALLED], installResults: ['{"success":false,"error":"killed"}'], tries: 3 });
  assert(r.status !== 0, `exit ${r.status}`);
  assert(r.migrations.length === 0, `no migration POST; got ${r.migrations}`);
});

/** The install route's real 500 list-not-written body, from src/api/firmware/installRoute.js in a child. */
function routeListNotWritten() {
  const S = require('./helpers/graphOpsSuite');
  const dir = S.tmp('install-list-bt-');
  const input = { cases: [{ install: { body: { success: true, created: 3 } }, seed: { status: 409, body: { success: false, code: 'busy', error: 'E1' } } }] };
  const r = spawnSync(process.execPath, [path.join(REPO, 'test/helpers/firmwareInstallListChild.js')], { cwd: REPO, env: { ...S.childEnv(dir, { firmwareFolder: 'empty' }), TEST_OWNER: S.OWNER }, input: JSON.stringify(input), encoding: 'utf8', timeout: 60000 });
  const out = JSON.parse(String(r.stdout).split('@@RESULT@@')[1]);
  const res = out.results[0];
  assert(res.status === 500 && res.json.code === 'list-not-written', `the route answers 500 list-not-written; got ${res.status} ${JSON.stringify(res.json)}`);
  return JSON.stringify(res.json);
}

test('BT5 [review round 1, finding 3]: the route\'s real 500 list-not-written body, which holds the install\'s own success, writes no marker; the install is tried again', () => {
  const body = routeListNotWritten();
  assert(body.includes('"success":true'), 'the body holds the install\'s nested success, the case the script has to see past');
  const r = runFirmwareScript({ statuses: [MISSING, MISSING, INSTALLED], installResults: [body, '{"success":true}'] });
  assert(r.status === 0, `exit ${r.status}`);
  assert(r.posts.length === 2, `the install is tried again after the 500; got ${r.posts}`);
  assert(r.marker === 'v2', `the marker is written only after the second, whole install; got ${r.marker}`);
  const once = runFirmwareScript({ statuses: [MISSING], installResults: [body], tries: 2 });
  assert(once.marker === null, `after the 500 alone, no marker; got ${once.marker}`);
});

test('BT7 [review round 2, R2-3]: a migration answer that holds "success":true but doesn\'t start with it is a failure; with no FIRMWARE_ON_BOOT_MIGRATE_TRIES, busy is asked 120 times', () => {
  const late = runFirmwareScript({ statuses: [INSTALLED], marker: 'v2', migrateResult: '{"error":"x","success":true,"data":{"state":"done"}}' });
  assert(late.status === 0 && /installed-firmware-list migration failed/.test(late.stdout) && !/installed-firmware-list migration: /.test(late.stdout), `logged as failed; got ${late.stdout}`);
  const busy = runFirmwareScript({ statuses: [INSTALLED], marker: 'v2', migrateResult: '{"success":false,"code":"busy","error":"held"}', migrateTries: null });
  const list = busy.migrations.filter((l) => parts(l)[1] === MIGRATE_BODY).length;
  assert(busy.status === 0 && list === 120, `120 tries by default; got ${list}`);
});

test('BT6 [review round 1, finding 6]: tapestry-keys still running holds the lock: installed-firmware-list, answered busy, is asked again until it runs', () => {
  const r = runFirmwareScript({
    statuses: [INSTALLED], marker: 'v2',
    keysResult: '{"success":true,"data":{"state":"running"}}',
    migrateResult: ['{"success":false,"code":"busy","error":"held"}', '{"success":false,"code":"busy","error":"held"}', '{"success":true,"data":{"state":"done"}}'],
    migrateTries: 5,
  });
  assert(r.status === 0, `exit ${r.status}`);
  const bodies = r.migrations.map((l) => parts(l)[1]);
  assert(JSON.stringify(bodies) === JSON.stringify([KEYS_BODY, MIGRATE_BODY, MIGRATE_BODY, MIGRATE_BODY]), `keys once, then the list until it runs; got ${bodies}`);
  assert(/installed-firmware-list migration: done/.test(r.stdout), `stdout names it done; got ${r.stdout}`);
  const given = runFirmwareScript({ statuses: [INSTALLED], marker: 'v2', migrateResult: '{"success":false,"code":"busy","error":"held"}', migrateTries: 3 });
  assert(given.status === 0 && given.migrations.length === 1 + 3 && /fail/i.test(given.stdout), `busy throughout: three tries, logged, the boot goes on; got ${given.status} ${given.migrations.length} ${given.stdout}`);
  const other = runFirmwareScript({ statuses: [INSTALLED], marker: 'v2', migrateResult: '{"success":false,"code":"run-tapestry-keys-first","error":"x"}', migrateTries: 3 });
  assert(other.migrations.length === 2 && /fail/i.test(other.stdout), `another refusal isn't asked again; got ${other.migrations.length} ${other.stdout}`);
});

/* ── firmware-safety-switch #1: the boot install keeps the owner's firmware edits ──
 * Story: engineering-team/stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.md (AC-7, AC-4)
 * ADR:   engineering-team/decisions/firmware-safety-switch/0001-reinstall-stops-for-firmware-edits.md (Decision 3)
 * Plan:  engineering-team/stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.test-plan.md
 */
const KEPT_LINE = /^\[firmware-on-boot\] kept the owner's firmware edits\b.*seed-firmware/;
const SKIPPED = '{"success":true,"skipped":"firmware-edits","note":"Ran lifecycle seed-firmware alone, keeping the owner\'s firmware edits.","edits":{"count":2,"nodes":1,"relationships":1,"first":[],"more":2},"list":{"state":"written","version":"1.0.0"}}';

test('BK1 [AC-7; Decision 3]: every install POST asks the route to keep the owner\'s firmware edits: {"keepFirmwareEdits":true}', () => {
  const r = runFirmwareScript({ statuses: [MISSING, MISSING, INSTALLED], installResults: ['{"success":false,"error":"x"}', '{"success":true}'] });
  assert(r.posts.length === 2 && r.postBodies.length === 2, `two install POSTs, each with a body; got ${JSON.stringify(r.posts)} ${JSON.stringify(r.postBodies)}`);
  for (const b of r.postBodies) {
    let parsed = null;
    try { parsed = JSON.parse(b); } catch { /* reported below */ }
    assert(parsed && JSON.stringify(parsed) === '{"keepFirmwareEdits":true}', `the install POST's body is {"keepFirmwareEdits":true}; got ${JSON.stringify(b)}`);
  }
});

test('BK2 [AC-7; Decision 3]: the route\'s skipped firmware-edits answer writes the marker, logs one line saying the edits were kept, then runs the migrations', () => {
  const r = runFirmwareScript({ statuses: [MISSING, INSTALLED], installResults: [SKIPPED] });
  assert(r.status === 0, `exit ${r.status}: ${r.stdout}`);
  assert(r.marker === 'v2', `the marker names the version, so GET /api/ready answers; got ${r.marker}`);
  const lines = r.stdout.split('\n').filter((l) => KEPT_LINE.test(l));
  assert(lines.length === 1, `one line matching ${KEPT_LINE}; got ${JSON.stringify(r.stdout.split('\n'))}`);
  assert(r.migrations.length === 2 && r.log.indexOf(r.migrations[0]) > r.log.indexOf(r.posts[0]), `the two migrations run after the install; got ${JSON.stringify(r.log)}`);
});

test('BK3 [AC-4; Decision 3]: an ordinary install answer logs no line about kept edits', () => {
  const r = runFirmwareScript({ statuses: [MISSING, INSTALLED], installResults: ['{"success":true,"created":3,"list":{"state":"written"}}'] });
  assert(r.status === 0 && r.marker === 'v2', `exit 0 and the marker written; got ${r.status} ${r.marker}`);
  assert(!r.stdout.split('\n').some((l) => /kept the owner's firmware edits/.test(l)), `no kept-edits line; got ${JSON.stringify(r.stdout.split('\n'))}`);
});

test('F3: it waits for Neo4j rather than installing against a database that is down', () => {
  const r = runFirmwareScript({ statuses: [NEO4J_DOWN, '', MISSING, INSTALLED] });
  assert(r.status === 0, `exit ${r.status}`);
  assert(r.posts.length === 1, `expected one POST, got ${r.posts}`);
  assert(r.log.indexOf(r.posts[0]) === 3, `POST came too early: ${r.log}`);
});

test('F4: a failed install is tried again', () => {
  const r = runFirmwareScript({ statuses: [MISSING, MISSING, INSTALLED], installResults: ['{"success":false,"error":"schema"}', '{"success":true}'] });
  assert(r.status === 0, `exit ${r.status}`);
  assert(r.posts.length === 2, `expected two POSTs, got ${r.posts}`);
});

test('F5: it gives up with a non-zero exit, and says so', () => {
  const r = runFirmwareScript({ statuses: [NEO4J_DOWN], tries: 3 });
  assert(r.status !== 0, 'expected a non-zero exit');
  assert(/gave up/i.test(r.stdout), `stdout: ${r.stdout}`);
});

test('F6: the entrypoint runs it only when TAPESTRY_FIRMWARE_ON_BOOT is true, and in the background', () => {
  const m = ENTRYPOINT.match(/if \[ "\$\{TAPESTRY_FIRMWARE_ON_BOOT:-\}" = "true" \]; then\n([\s\S]*?)\nfi/);
  assert(m, 'entrypoint.sh must guard the script on TAPESTRY_FIRMWARE_ON_BOOT');
  assert(/tools\/firmware-on-boot\.sh[^\n]*&\s*$/m.test(m[1]), `must run in the background: ${m[1]}`);
  assert(ENTRYPOINT.indexOf('TAPESTRY_FIRMWARE_ON_BOOT') < ENTRYPOINT.indexOf('exec /usr/bin/supervisord'),
    'the guard must come before supervisord takes over');
});

test('F7: the repo compose file does not turn it on, so existing droplets change nothing', () => {
  assert(!COMPOSE.includes('TAPESTRY_FIRMWARE_ON_BOOT'), 'docker-compose.yml must not set TAPESTRY_FIRMWARE_ON_BOOT');
});

/* ── Readiness ── */

function fakeRes() {
  return {
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  };
}

test('A1: 200 when Neo4j answers and every firmware header is there', async () => {
  const { createReadyHandler } = require('../src/api/firmware/ready');
  const res = fakeRes();
  await createReadyHandler(async () => ({ installedCount: 3, totalCount: 3 }))({}, res);
  assert(res.statusCode === 200 && res.body.ready === true, JSON.stringify(res));
});

test('A2: 503 naming firmware when a header is missing', async () => {
  const { createReadyHandler } = require('../src/api/firmware/ready');
  const res = fakeRes();
  await createReadyHandler(async () => ({ installedCount: 1, totalCount: 3 }))({}, res);
  assert(res.statusCode === 503 && res.body.ready === false && res.body.unmet === 'firmware', JSON.stringify(res));
});

test('A3: 503 naming neo4j when the database does not answer, without its error text', async () => {
  const { createReadyHandler } = require('../src/api/firmware/ready');
  const res = fakeRes();
  await createReadyHandler(async () => { throw new Error('bolt://localhost secret detail'); })({}, res);
  assert(res.statusCode === 503 && res.body.unmet === 'neo4j', JSON.stringify(res));
  assert(!JSON.stringify(res.body).includes('secret detail'), 'error text must not reach the answer');
});

test('A5: with firmware on boot, headers are not enough: the install has to have finished', async () => {
  const { createReadyHandler } = require('../src/api/firmware/ready');
  const state = async () => ({ installedCount: 3, totalCount: 3, activeVersion: 'v2' });
  const call = async (readMarker) => {
    const res = fakeRes();
    await createReadyHandler(state, { onBoot: true, readMarker })({}, res);
    return res;
  };
  const none = await call(() => { throw new Error('no file'); });
  assert(none.statusCode === 503 && none.body.unmet === 'firmware', JSON.stringify(none));
  const old = await call(() => 'v1');
  assert(old.statusCode === 503 && old.body.unmet === 'firmware', JSON.stringify(old));
  const done = await call(() => 'v2\n');
  assert(done.statusCode === 200 && done.body.ready === true, JSON.stringify(done));
});

test('A6: without firmware on boot, nothing looks for the marker, so other instances behave as before', async () => {
  const { createReadyHandler } = require('../src/api/firmware/ready');
  const res = fakeRes();
  await createReadyHandler(async () => ({ installedCount: 3, totalCount: 3, activeVersion: 'v2' }), {
    onBoot: false,
    readMarker: () => { throw new Error('must not be read'); },
  })({}, res);
  assert(res.statusCode === 200, JSON.stringify(res));
});

test('A4: the route is registered and open to anyone', () => {
  const { resolveRouteAccess, ROUTE_ACCESS } = require('../src/middleware/routeAccess');
  assert(resolveRouteAccess('GET', '/api/ready') === 'public', 'must resolve to public');
  assert(ROUTE_ACCESS['GET /api/ready'].kind === 'read', 'must be a read');
  const { registerFirmwareApiRoutes } = require('../src/api/firmware');
  const seen = [];
  registerFirmwareApiRoutes({ get: (p) => seen.push(`GET ${p}`), post: (p) => seen.push(`POST ${p}`) });
  assert(seen.includes('GET /api/ready'), `registered: ${seen}`);
});

/* ── The publish workflow ── */

function publishWorkflow() {
  const file = path.join(REPO, '.github/workflows/publish-image.yml');
  assert(fs.existsSync(file), '.github/workflows/publish-image.yml is missing');
  return fs.readFileSync(file, 'utf8');
}

test('W1: it runs on staging and by hand, never on pull requests, and never cancels a roll under way', () => {
  const wf = publishWorkflow();
  assert(/push:\s*\n\s*branches: \[staging\]/.test(wf), 'a push to staging, and only staging, builds the images (ADR 0001 amendments 1 and 3)');
  assert(!/branches: \[[^\]]*\bmain\b/.test(wf), 'a push to main must not publish an older build for the brains');
  assert(/workflow_dispatch:/.test(wf), 'workflow_dispatch is missing');
  assert(!/pull_request/.test(wf), 'it must not run on pull requests, which could reach the droplet');
  assert(/if: github\.ref == 'refs\/heads\/staging' \|\| \(github\.event_name == 'workflow_dispatch' && github\.ref == 'refs\/heads\/main'\)/.test(wf),
    'running it by hand from a branch other than staging or main must not build or roll');
  assert(/cancel-in-progress: false/.test(wf), 'a newer push must not cancel a roll under way');
});

/** The workflow as data. js-yaml reads `on` as a plain key. */
function publishJobs() {
  const yaml = require('js-yaml');
  const wf = yaml.load(publishWorkflow());
  assert(wf && wf.jobs, 'publish-image.yml has no jobs');
  return wf.jobs;
}
/** True when a job, as YAML text, reaches the droplet: the SSH action or a deploy secret. */
function reachesDroplet(job) {
  const text = JSON.stringify(job);
  return /appleboy\/ssh-action/.test(text) || /secrets\.DEPLOY_/.test(text) || job.environment === 'ninja';
}

/** The push `paths` filter, in order, and GitHub's reading of it: the last pattern a file matches decides, `!` excludes. */
function pushPaths(wf) {
  const block = (wf.match(/push:\s*\n\s*branches: \[staging\]\s*\n\s*paths:\s*\n((?:\s+(?:- .+|#.*)\n)+)/) || [])[1] || '';
  return block.split('\n').map((l) => (l.match(/^\s+- "(.+)"\s*$/) || [])[1]).filter(Boolean);
}
function globToRegExp(glob) {
  const body = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\//g, '\u0000').replace(/\*\*/g, '\u0001').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]')
    .replace(/\u0000/g, '(?:.*/)?').replace(/\u0001/g, '.*');
  return new RegExp(`^${body}$`);
}
function builds(patterns, file) {
  let hit = false;
  for (const p of patterns) {
    const neg = p.startsWith('!');
    if (globToRegExp(neg ? p.slice(1) : p).test(file)) hit = !neg;
  }
  return hit;
}

test('W1b: only a push that changes what a brain runs or serves builds the images (ADR 0001 amendments 2 and 3)', () => {
  const patterns = pushPaths(publishWorkflow());
  assert(patterns.length > 0, 'push to staging needs a paths list');
  for (const f of ['src/api/normalize/nodes.js', 'ui/src/pages/reading/ReadingViews.jsx', 'firmware/elements/x.json', 'Dockerfile',
    'package-lock.json', 'deploy/edge/Caddyfile', 'nostr-search/src/main/kotlin/A.kt', 'docs/information-for-agents.md',
    '.github/workflows/publish-image.yml', 'docker/entrypoint.sh', 'public/pages/manage/x.html']) {
    assert(builds(patterns, f), `${f} changes what a brain runs or serves, so it must build the images`);
  }
  for (const f of ['engineering-team/CHANGELOG.md', 'product-team/prd/x.md', 'ledger/2026-11.md', 'BIBLE.md', 'README.md',
    'docs/HARNESS_REVIEW_HANDOFF_2026-07-02.md', 'ui/src/pages/reading/README.md', 'ui/src/components/items/PlaceView.test.tsx',
    'deploy/launcher/test/brains.test.js', 'scripts/harness-lint.sh', 'test/brains-launcher-repo.test.js', 'protocols/drafts/x.md',
    '.github/workflows/test.yml', 'docker-compose.yml']) {
    assert(!builds(patterns, f), `${f} doesn't change what a brain runs, so it must not build them`);
  }
});

// Top-level paths a brain doesn't run or serve. Sorting every path keeps a new folder the image uses from being missed.
// clients/ is the external CLI, which runs on an agent's own machine (ADR graph-operations-foundation/0006 Decision 10).
// brand/ holds the Tapestry logo's source files, which nothing in the app reads.
const NOT_RUNTIME = new Set(['.claude', '.env.example', '.gitignore', '.github', 'AGENTS.md', 'BIBLE.md', 'CLAUDE.md',
  'CODEBASE_ANALYSIS.md', 'LICENSE', 'MAINTAINERS.md', 'OPEN.md', 'OPERATIONS.md', 'README.md', 'ROADMAP.md', 'SECURITY.md', 'VERIFY_TAG_CORE.md',
  'brand', 'clients', 'concept-sharing-plan.md', 'debug-analyzer-detailed.js', 'design-philosophies', 'docker-compose.dev.yml',
  'docker-compose.override-example.yml', 'docker-compose.yml', 'docs', 'engineering-team', 'ledger', 'playwright.config.js',
  'product-team', 'protocols', 'scripts', 'shell.nix', 'systemd', 'test', 'test-analyzer.js', 'test-data',
  'test-syncwot-structured-logging.sh', 'test-task-end-standardization.sh', 'tests', 'tsconfig.json']);

test('W1c: every top-level path either builds the images or is listed as one the brains do not run', () => {
  const patterns = pushPaths(publishWorkflow());
  const ls = spawnSync('git', ['ls-tree', '--name-only', 'HEAD'], { cwd: REPO, encoding: 'utf8' });
  assert(ls.status === 0, `git ls-tree failed: ${ls.stderr}`);
  const unsorted = ls.stdout.split('\n').filter(Boolean)
    .filter((top) => !NOT_RUNTIME.has(top) && !patterns.some((p) => !p.startsWith('!') && (p === top || p.startsWith(`${top}/`))));
  assert(unsorted.length === 0, `sort these into publish-image.yml's push paths or NOT_RUNTIME here: ${unsorted.join(', ')}`);
});

test('W2: both images are pushed as dogfood and by commit, with layer caching', () => {
  const wf = publishWorkflow();
  for (const image of ['ghcr.io/tapestryprotocol/tapestry', 'ghcr.io/tapestryprotocol/tapestry-nostr-search']) {
    assert(wf.includes(image), `${image} is missing`);
  }
  assert((wf.match(/:dogfood/g) || []).length >= 2, 'both images need the dogfood tag');
  assert((wf.match(/:sha-\$\{\{/g) || []).length >= 2, 'both images need a sha tag');
  assert((wf.match(/type=gha/g) || []).length >= 4, 'both builds need cache-from and cache-to');
  assert(/context: \.\/nostr-search/.test(wf), 'the search image builds from nostr-search/');
  assert(/packages: write/.test(wf), 'pushing to GHCR needs packages: write');
});

test('W3: a roll by hand is its own job, after both images are pushed, and runs the roll script of the commit it fetched', () => {
  const jobs = publishJobs();
  assert(jobs.publish && jobs.roll, 'the workflow needs a publish job and a roll job (ADR 0001 amendment 3)');
  const pushes = jobs.publish.steps.filter((s) => /docker\/build-push-action/.test(s.uses || ''));
  assert(pushes.length === 2, 'the publish job pushes both images');
  assert([].concat(jobs.roll.needs).includes('publish'), 'the roll must wait for both pushes');
  const ssh = jobs.roll.steps.find((s) => /appleboy\/ssh-action/.test(s.uses || ''));
  assert(ssh, 'the roll job reaches the droplet over SSH');
  for (const secret of ['DEPLOY_HOST_NINJA', 'DEPLOY_USER_NINJA', 'DEPLOY_SSH_KEY_NINJA']) {
    assert(JSON.stringify(ssh.with).includes(`secrets.${secret}`), `${secret} is missing`);
  }
  const script = ssh.with.script;
  assert(script.includes('set -euo pipefail'), 'a failed step must stop the script');
  const fetch = script.indexOf('git fetch origin "$REF"');
  const show = script.indexOf('git show "FETCH_HEAD:deploy/host/roll-brains.sh"');
  const run = script.search(/bash "\$\w+" "\$REF"/);
  assert(fetch > -1 && show > fetch && run > show,
    'the step fetches the ref, then runs that commit\'s deploy/host/roll-brains.sh with it, so a hand roll and the night run one script');
  assert(!/<\(/.test(script), 'no process substitution: a failed git show would hand bash an empty script that exits 0');
});

test('W4: the roll has time for three brains to each reach the 15-minute limit, as a new firmware version can make them', () => {
  const jobs = publishJobs();
  const ssh = jobs.roll.steps.find((s) => /appleboy\/ssh-action/.test(s.uses || ''));
  assert(ssh.with.command_timeout === '55m', 'command_timeout must allow three brains at 15 minutes each, plus the pull');
  assert(ssh['timeout-minutes'] === 60, 'the step needs a timeout above command_timeout');
});

test('W6: a push, one that changes this workflow included, builds and publishes and never reaches the droplet (ADR 0001 amendment 3)', () => {
  const jobs = publishJobs();
  assert(!reachesDroplet(jobs.publish), 'the publish job, which every push runs, must name no deploy secret, no SSH and no ninja environment');
  for (const [name, job] of Object.entries(jobs)) {
    if (!reachesDroplet(job)) continue;
    assert(job.if === "github.event_name == 'workflow_dispatch'", `${name} reaches the droplet, so it must run only when started by hand`);
    assert(job.environment === 'ninja', `${name} reads the deploy secrets from the ninja environment (OPERATIONS.md, "Workflow rules")`);
  }
  assert(builds(pushPaths(publishWorkflow()), '.github/workflows/publish-image.yml'),
    'a change to the workflow still builds the images, since the workflow shapes them');
});

test('W7: both images carry the commit they were built from, so the launcher can say which build each brain runs', () => {
  const jobs = publishJobs();
  const pushes = jobs.publish.steps.filter((s) => /docker\/build-push-action/.test(s.uses || ''));
  for (const step of pushes) {
    assert(/^org\.opencontainers\.image\.revision=\$\{\{ github\.sha \}\}$/m.test(step.with.labels || ''),
      `${step.name} needs the label org.opencontainers.image.revision=\${{ github.sha }}`);
  }
});

test('W8: both images are also built for arm64, on an arm64 runner, by a job nothing a brain needs waits for', () => {
  const jobs = publishJobs();
  const { publish, arm64, roll } = jobs;
  assert(arm64, 'the workflow needs an arm64 job');
  assert([].concat(arm64.needs).includes('publish'), 'the arm64 images join the ones the publish job pushed');
  assert(/-arm$/.test(arm64['runs-on']), 'it runs on an arm64 runner: emulating one would take the compile past the time limit');
  assert(![].concat(roll.needs).includes('arm64'), 'the brains run amd64, so a roll must not wait for arm64 or fail with it');
  assert(!/type=gha/.test(JSON.stringify(arm64)), "its cache stays out of GitHub's 10 GB, which the publish job's nearly fills");
  const builds = (job) => job.steps.filter((s) => /docker\/build-push-action/.test(s.uses || ''));
  assert(builds(arm64).length === 2, 'the arm64 job builds both images');
  for (const [i, step] of builds(arm64).entries()) {
    const same = builds(publish)[i];
    for (const key of ['context', 'labels']) assert(step.with[key] === same.with[key], `${step.name}: ${key} differs from ${same.name}`);
    assert((step.with['build-args'] || '').replace('needs.publish', 'steps.commit') === (same.with['build-args'] || ''), `${step.name}: build-args differ from ${same.name}`);
    assert(!step.with.tags, `${step.name} must push no tag of its own: a tag that held arm64 alone would break the brains`);
  }
  const join = arm64.steps.map((s) => s.run || '').join('\n');
  for (const tag of [':dogfood', ':sha-$SHORT']) assert(join.includes(tag), `the joined image needs the tag ${tag}`);
  assert(/imagetools create/.test(join) && /@\$AMD64/.test(join) && /@\$ARM64/.test(join), 'the tags are put on both builds together, each named by its digest');
});

test('W5: a launcher-only change does not rebuild the brain image, which would restart every brain', () => {
  const ignored = fs.readFileSync(path.join(REPO, '.dockerignore'), 'utf8').split('\n');
  assert(ignored.includes('deploy/'), '.dockerignore must leave out deploy/');
});

/* ── The nightly roll on the droplet (ADR 0001 amendment 3) ── */

const HOST = path.join(REPO, 'deploy/host');
const ROLL_SCRIPT = path.join(HOST, 'roll-brains.sh');
const hostFile = (name) => {
  const file = path.join(HOST, name);
  assert(fs.existsSync(file), `deploy/host/${name} is missing`);
  return fs.readFileSync(file, 'utf8');
};

test('H1: the timer rolls the brains at 04:00 New York time every night, and skips a night the box was down', () => {
  const timer = hostFile('brains-roll.timer');
  assert(/^OnCalendar=\*-\*-\* 04:00:00 America\/New_York$/m.test(timer),
    'OnCalendar must be 04:00 in America/New_York, so the hour holds through daylight saving');
  assert(/^Persistent=false$/m.test(timer), 'catching a missed night up at boot would restart the brains during the day');
  assert(/^WantedBy=timers\.target$/m.test(timer), 'the timer must start at boot');
});

test('H2: the timer\'s service runs the roll script on staging, once, after Docker, with time for every brain', () => {
  const service = hostFile('brains-roll.service');
  assert(/^Type=oneshot$/m.test(service), 'Type=oneshot');
  assert(/^Requires=docker\.service$/m.test(service) && /^After=docker\.service/m.test(service), 'it needs Docker up');
  assert(/^ExecStart=\/opt\/tapestry\/deploy\/host\/roll-brains\.sh staging$/m.test(service), 'the night follows staging');
  const limit = (service.match(/^TimeoutStartSec=(\d+)h$/m) || [])[1];
  assert(Number(limit) >= 2, 'six brains at 15 minutes each need more than an hour; a hung roll must still end');
});

/** Runs roll-brains.sh against stubs of every command it reaches. `fail` makes the first call starting with it exit 1. */
function runRollScript(args, { fail, liveCaddyfile = 'old', repoCaddyfile = 'old' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roll-brains-'));
  const bin = path.join(dir, 'bin');
  const repo = path.join(dir, 'tapestry');
  fs.mkdirSync(bin);
  fs.mkdirSync(path.join(repo, 'deploy/edge'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'deploy/edge/Caddyfile'), repoCaddyfile);
  const calls = path.join(dir, 'calls');
  for (const name of ['git', 'docker', 'systemctl', 'install', 'flock', 'sleep', 'cat']) {
    fs.writeFileSync(path.join(bin, name), `#!/bin/bash
line="${name} $*"
echo "$line" >> "${calls}"
if [ -n "\${STUB_FAIL:-}" ] && [ "\${line#"$STUB_FAIL"}" != "$line" ]; then exit 1; fi
if [ "${name}" = "docker" ] && [ "$1" = "exec" ] && [ "$2" = "edge-caddy" ] && [ "$3" = "cat" ]; then
  printf '%s' "\${STUB_LIVE_CADDYFILE:-}"
fi
if [ "${name}" = "cat" ]; then
  printf '%s' "\${STUB_REPO_CADDYFILE:-}"
fi
exit 0
`, { mode: 0o755 });
  }
  const out = spawnSync('bash', [ROLL_SCRIPT, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      TAPESTRY_DIR: repo,
      BRAINS_ROLL_LOCK: path.join(dir, 'lock'),
      STUB_FAIL: fail || '',
      STUB_LIVE_CADDYFILE: liveCaddyfile,
      STUB_REPO_CADDYFILE: repoCaddyfile,
    },
  });
  const log = fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8').trim().split('\n').filter(Boolean) : [];
  fs.rmSync(dir, { recursive: true, force: true });
  return { status: out.status, stdout: out.stdout, stderr: out.stderr, calls: log };
}

const ROLL_STEPS = [
  /^flock -w \d+ 9$/,
  /^git fetch origin staging$/,
  /^git checkout staging$/,
  /^git pull --ff-only origin staging$/,
  /^install -m 0644 deploy\/host\/brains-roll\.service deploy\/host\/brains-roll\.timer \/etc\/systemd\/system\/$/,
  /^systemctl daemon-reload$/,
  /^systemctl enable --now brains-roll\.timer$/,
  /^docker compose -f deploy\/edge\/docker-compose\.yml up -d --build$/,
  /^docker exec edge-launcher node cli\.js list$/,
  /^docker exec edge-launcher node cli\.js roll dogfood$/,
  /^docker exec edge-caddy cat \/etc\/caddy\/Caddyfile$/,
  /^cat deploy\/edge\/Caddyfile$/,
  /^docker image prune -f$/,
];

test('H3: the roll script takes the lock, brings the checkout and the timer up to date, then the edge, then rolls and prunes', () => {
  const r = runRollScript(['staging']);
  assert(r.status === 0, `exit ${r.status}: ${r.stderr}`);
  assert(r.calls.length === ROLL_STEPS.length, `calls:\n${r.calls.join('\n')}`);
  ROLL_STEPS.forEach((step, i) => assert(step.test(r.calls[i]), `step ${i + 1} should match ${step}, got "${r.calls[i]}"`));
});

test('H4: the roll script stops at the first failure, and a roll that stops leaves the old images for a retry', () => {
  const pull = runRollScript(['staging'], { fail: 'git pull' });
  assert(pull.status !== 0, 'a failed pull must fail the run');
  assert(pull.calls.includes('git pull --ff-only origin staging'), `the run should have reached the pull: ${pull.calls}`);
  assert(!pull.calls.some((c) => c.startsWith('docker')), `nothing may roll on a checkout that did not update: ${pull.calls}`);
  const roll = runRollScript(['staging'], { fail: 'docker exec edge-launcher node cli.js roll' });
  assert(roll.status !== 0, 'a roll that stopped on a brain must fail the run, so the journal and a hand run show it');
  assert(roll.calls.includes('docker exec edge-launcher node cli.js roll dogfood'), `the run should have reached the roll: ${roll.calls}`);
  assert(!roll.calls.includes('docker image prune -f'), 'no prune after a failed roll');
  assert(!roll.calls.some((c) => c.includes('restart caddy')), 'no edge restart after a failed roll');
});

test('a changed and valid file restarts the edge after an update that succeeded', () => {
  const r = runRollScript(['staging'], { liveCaddyfile: 'old', repoCaddyfile: 'new' });
  assert(r.status === 0, `exit ${r.status}: ${r.stderr}`);
  const rollIdx = r.calls.indexOf('docker exec edge-launcher node cli.js roll dogfood');
  const validateIdx = r.calls.indexOf('docker exec -i edge-caddy caddy validate --config - --adapter caddyfile');
  const restartIdx = r.calls.indexOf('docker compose -f deploy/edge/docker-compose.yml restart caddy');
  const pruneIdx = r.calls.indexOf('docker image prune -f');
  assert(rollIdx > -1 && validateIdx > rollIdx && restartIdx > validateIdx && pruneIdx > restartIdx,
    `expected roll -> validate -> restart -> prune, got:\n${r.calls.join('\n')}`);
});

test('an unchanged file, a file that is not valid, and an update that failed cause no restart', () => {
  const same = runRollScript(['staging'], { liveCaddyfile: 'same', repoCaddyfile: 'same' });
  assert(same.status === 0);
  assert(!same.calls.some((c) => c.includes('restart caddy')), 'unchanged file must not restart caddy');
  assert(!same.calls.some((c) => c.includes('caddy validate')), 'unchanged file need not validate');

  const invalid = runRollScript(['staging'], {
    liveCaddyfile: 'old',
    repoCaddyfile: 'bad',
    fail: 'docker exec -i edge-caddy caddy validate',
  });
  assert(invalid.status !== 0, 'invalid Caddyfile must fail the run');
  assert(!invalid.calls.some((c) => c.includes('restart caddy')), 'invalid file must not restart caddy');
  assert(!invalid.calls.includes('docker image prune -f'), 'invalid file must stop before prune');

  const failedRoll = runRollScript(['staging'], {
    liveCaddyfile: 'old',
    repoCaddyfile: 'new',
    fail: 'docker exec edge-launcher node cli.js roll',
  });
  assert(failedRoll.status !== 0);
  assert(!failedRoll.calls.some((c) => c.includes('restart caddy')), 'failed roll must not restart caddy');
});

test('H5: the roll script refuses to run without a branch, and touches nothing', () => {
  const r = runRollScript([]);
  assert(r.status !== 0, 'no branch must fail');
  assert(/usage: roll-brains\.sh <branch>/.test(r.stderr), `it should say how to run it: ${r.stderr}`);
  assert(r.calls.length === 0, `it ran: ${r.calls}`);
});

test('H6: the roll script is executable and runs from one function, so the pull that replaces it partway cannot change what runs', () => {
  assert((fs.statSync(ROLL_SCRIPT).mode & 0o111) !== 0, 'deploy/host/roll-brains.sh must be executable: the timer runs it directly');
  const lines = fs.readFileSync(ROLL_SCRIPT, 'utf8').trimEnd().split('\n');
  assert(lines[0] === '#!/usr/bin/env bash', 'a bash shebang');
  assert(lines[lines.length - 1] === 'main "$@"; exit', 'the last line calls main and exits on the same line, so bash reads no further');
});

/* ── The edge ── */

test('E1: www asks for its own certificate, since Caddy otherwise leaves it to the on-demand * site, which refuses it', () => {
  const caddyfile = fs.readFileSync(path.join(REPO, 'deploy/edge/Caddyfile'), 'utf8');
  const www = caddyfile.match(/^www\.[^\n]*\{\n([\s\S]*?)^\}/m);
  assert(www, 'the www site is missing');
  assert(/^\s*tls force_automate\s*$/m.test(www[1]), 'the www site needs "tls force_automate", on one line');
});

test('E2: the launcher comes back from a reboot, whatever signal it was last sent', () => {
  // `docker kill -s HUP` marks a container as manually stopped, and `unless-stopped` then leaves it down after a reboot,
  // which also stops brains answering. It did, on the droplet, on 2026-11-04.
  const edge = fs.readFileSync(path.join(REPO, 'deploy/edge/docker-compose.yml'), 'utf8');
  const launcher = edge.slice(edge.indexOf('  launcher:'), edge.indexOf('\nnetworks:'));
  assert(/restart: always/.test(launcher), 'the launcher needs restart: always');
  for (const file of ['deploy/RUNBOOK.md', 'deploy/launcher/test/integration.sh']) {
    const text = fs.readFileSync(path.join(REPO, file), 'utf8');
    assert(!text.includes('docker kill -s HUP'), `${file} must reload with: docker exec edge-launcher kill -HUP 1`);
  }
});

test('E3: Neo4j Browser reaches Bolt through Caddy, a websocket at the root of a brain and nothing else', () => {
  const caddyfile = fs.readFileSync(path.join(REPO, 'deploy/edge/Caddyfile'), 'utf8');
  const brain = caddyfile.slice(caddyfile.indexOf('*.{$BASE_DOMAIN'));
  const matcher = brain.match(/@bolt \{([\s\S]*?)\}/);
  assert(matcher, 'the brain site needs a @bolt matcher');
  assert(/path \/\s*\n/.test(matcher[1]), '@bolt must match the root only, so /relay stays with the brain');
  assert(/header Upgrade websocket/i.test(matcher[1]), '@bolt must match websocket upgrades only');
  const route = brain.match(/route @bolt \{([\s\S]*?)\n\t\}/);
  assert(route, 'Bolt must be wrapped in route @bolt');
  const check = route[1].indexOf('reverse_proxy brain-{labels.2}-tapestry:80');
  const bolt = route[1].indexOf('reverse_proxy brain-{labels.2}-tapestry:7687');
  assert(check > -1 && bolt > check, 'route @bolt must check port 80 before proxying to port 7687');
  assert(brain.lastIndexOf('reverse_proxy brain-{labels.2}-tapestry:80') > brain.indexOf('route @bolt'), 'everything else still goes to port 80');
});

test('E4: the page gives the address Neo4j Browser connects with', () => {
  const page = fs.readFileSync(path.join(REPO, 'deploy/launcher/public/page.js'), 'utf8');
  assert(/bolt\+s:\/\/\$\{new URL\(d\.url\)\.host\}:443/.test(page), 'the details need the bolt+s:// address');
});

test('E5: the page says when the brains update, and the owner\'s details give the build their brain runs', () => {
  const page = fs.readFileSync(path.join(REPO, 'deploy/launcher/public/page.js'), 'utf8');
  assert(/\['Build', /.test(page), 'the details need a Build row');
  assert(/d\.build \? d\.build\.slice\(0, 9\)/.test(page), 'the Build row shows the commit, short');
  assert(/\['On it since', /.test(page), 'the details need the time the brain moved onto that build');
  const html = fs.readFileSync(path.join(REPO, 'deploy/launcher/public/index.html'), 'utf8');
  assert(/04:00 New York time/.test(html), 'the page says when the brains move onto a new build');
});

/* ── The owner's npub ── */

test('O1: the entrypoint works out the owner npub from any directory', () => {
  // Its own block, run from /, where the entrypoint runs and nostr-tools does not resolve by name. The pair is NIP-19's example.
  const block = ENTRYPOINT.match(/# Calculate owner npub[\s\S]*?\nfi\n/);
  assert(block, 'the owner npub block is missing');
  const script = [
    `BRAINSTORM_MODULE_BASE_DIR="${REPO}/"`,
    'OWNER_PUBKEY=3bf0c63fcb93463407af97a5e5ee64fa883d107ef9e558472c4eb9aaaefa459d',
    block[0],
    'echo "$OWNER_NPUB"',
  ].join('\n');
  const out = spawnSync('bash', ['-c', script], { cwd: '/', encoding: 'utf8' }).stdout.trim();
  assert(out === 'npub180cvv07tjdrrgpa0j7j7tmnyl2yr6yr7l8j4s3evf6u64th6gkwsyjh6w6', `got "${out}"`);
});

/* ── The Neo4j browser link ── */

test('B1: the entrypoint defaults NEO4J_BROWSER_URL to what droplets get today, and exports it', () => {
  assert(ENTRYPOINT.includes('NEO4J_BROWSER_URL="${NEO4J_BROWSER_URL:-http://${DOMAIN_NAME}:7474}"'), 'default missing');
  assert(/^export [^\n]*\bNEO4J_BROWSER_URL\b/m.test(ENTRYPOINT), 'export missing');
});

test('B2: the conf template reads it', () => {
  const t = fs.readFileSync(path.join(REPO, 'config/brainstorm.conf.template'), 'utf8');
  assert(t.includes('export BRAINSTORM_NEO4J_BROWSER_URL="${NEO4J_BROWSER_URL}"'), 'template must use ${NEO4J_BROWSER_URL}');
});

test('the brain template gives the main container longer to stop than the waits inside it add up to', () => {
  const template = fs.readFileSync(path.join(REPO, 'deploy/templates/brain.compose.yml'), 'utf8');
  const conf = fs.readFileSync(path.join(REPO, 'docker/supervisord.conf'), 'utf8');
  const services = template.slice(template.indexOf('\nservices:'));
  const tapestry = services.match(/^ {2}tapestry:\n([\s\S]*?)(?=^ {2}[\w-]+:|^volumes:)/m);
  assert(tapestry, 'tapestry service not found');
  const graceMatch = tapestry[1].match(/^ {4}stop_grace_period:\s*(\d+)s\s*$/m);
  assert(graceMatch, 'tapestry service needs stop_grace_period in seconds');
  const redis = services.match(/^ {2}redis:\n([\s\S]*?)(?=^ {2}[\w-]+:|^volumes:)/m);
  assert(redis && !/stop_grace_period/.test(redis[1]), 'redis keeps Docker default stop wait');
  const grace = Number(graceMatch[1]);
  const sections = [...conf.matchAll(/^\[program:([^\]]+)\]\n([\s\S]*?)(?=^\[|(?![\s\S]))/gm)];
  assert(sections.length > 0, 'no [program:...] sections found in docker/supervisord.conf');
  let total = 0;
  for (const [, , body] of sections) {
    const m = body.match(/^stopwaitsecs\s*=\s*(\d+)\s*$/m);
    total += m ? Number(m[1]) : 10;
  }
  assert(grace >= total + 15, `stop_grace_period (${grace}s) must be at least 15s more than supervisor sum (${total}s)`);
});

test('the runbook says what the search service can\'t do on a private brain', () => {
  const runbook = fs.readFileSync(path.join(REPO, 'deploy/RUNBOOK.md'), 'utf8');
  assert(/search service/i.test(runbook) && /private brain/i.test(runbook) && /relay/i.test(runbook),
    'RUNBOOK.md must note that the optional search service cannot reach a private brain\'s relay');
});

async function run() {
  let pass = 0, fail = 0;
  for (const t of tests) {
    try { await t.fn(); console.log(`  ✓ ${t.name}`); pass++; }
    catch (err) { console.log(`  ✗ ${t.name}`); console.log(`      ${err.message}`); fail++; }
  }
  return { pass, fail, skipped: 0 };
}

module.exports = { run };
