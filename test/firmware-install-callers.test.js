'use strict';
/**
 * The scripts that start a firmware install and read its answer: an install that names failed or unconfirmed steps
 * (`incomplete` in the answer) is not counted as done.
 *
 * Stack-free: tools/firmware-on-boot.sh runs whole with a stand-in curl first on PATH and a marker file of its own. Of
 * scripts/scratch-stack.sh and scripts/brain-drill.sh only the lines that judge the answer run, cut from the file, since
 * the rest of each needs containers.
 *
 *   FC1  tools/firmware-on-boot.sh: an incomplete install writes no marker, is logged, and is run again; the marker comes
 *        with the first whole install
 *   FC2  it stops after FIRMWARE_ON_BOOT_INCOMPLETE_TRIES incomplete installs (3 when not given): exit 1, no marker, and
 *        a line that says what to do. No migration runs
 *   FC3  a whole install, and one that kept the owner's edits, count as before
 *   FC4  scripts/scratch-stack.sh and scripts/brain-drill.sh take a whole install and stop at an incomplete one, a failed
 *        one, and a failure that holds an install's own success further in
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const BOOT = path.join(ROOT, 'tools/firmware-on-boot.sh');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

const WHOLE = '{"success":true,"pass1":{"results":{},"errors":[]},"pass2":null,"pass3":null,"list":{"state":"written"}}';
const INCOMPLETE = '{"success":true,"pass1":{"results":{},"errors":[],"unconfirmed":[{"step":"1d-core-has-element","slug":"a","code":"outcome-unknown","error":"x"}]},"pass2":null,"pass3":null,"incomplete":{"failed":0,"unconfirmed":1},"list":{"state":"written"}}';
const KEPT = '{"success":true,"skipped":"firmware-edits","note":"n","edits":{"count":1},"list":{"state":"written"}}';
const QUOTED = '{"success":true,"note":"it may say \\"incomplete\\":{ in a text","list":{"state":"written"}}';
const NESTED = '{"success":false,"code":"list-not-written","error":"x","install":{"success":true}}';
const FAILED = '{"success":false,"error":"x"}';

/** tools/firmware-on-boot.sh with a curl that answers install-status as installed and the installs from `installs`, the last repeating. */
function boot(installs, { tries = 8, incompleteTries } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'install-callers-'));
  try {
    const marker = path.join(dir, 'marker');
    fs.writeFileSync(path.join(dir, 'installs'), `${installs.join('\n')}\n`);
    fs.writeFileSync(path.join(dir, 'curl'), `#!/bin/bash
case "$*" in
  *lifecycle/migrate*) echo MIGRATE >> "${dir}/calls"; printf '%s' '{"success":true,"data":{"state":"done"}}' ;;
  *"-X POST"*)
    echo INSTALL >> "${dir}/calls"
    head -n 1 "${dir}/installs" | tr -d '\\n'
    if [ "$(wc -l < "${dir}/installs")" -gt 1 ]; then tail -n +2 "${dir}/installs" > "${dir}/rest"; mv "${dir}/rest" "${dir}/installs"; fi
    ;;
  *) printf '%s' '{"success":true,"installed":true,"activeVersion":"v2"}' ;;
esac
`, { mode: 0o755 });
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('FIRMWARE_ON_BOOT_')));
    const r = spawnSync('bash', [BOOT], {
      encoding: 'utf8',
      timeout: 60000,
      env: {
        ...env, PATH: `${dir}:${process.env.PATH}`, FIRMWARE_ON_BOOT_MARKER: marker, FIRMWARE_ON_BOOT_WAIT_SECONDS: '0', FIRMWARE_ON_BOOT_TRIES: String(tries),
        ...(incompleteTries ? { FIRMWARE_ON_BOOT_INCOMPLETE_TRIES: String(incompleteTries) } : {}),
      },
    });
    const calls = fs.existsSync(path.join(dir, 'calls')) ? fs.readFileSync(path.join(dir, 'calls'), 'utf8').trim().split('\n') : [];
    const count = (what) => calls.filter((c) => c === what).length;
    return { status: r.status, stdout: r.stdout, installs: count('INSTALL'), migrations: count('MIGRATE'), marker: fs.existsSync(marker) ? fs.readFileSync(marker, 'utf8') : null };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('FC1: an incomplete install writes no marker and is run again; the marker comes with the first whole one', () => {
  const r = boot([INCOMPLETE, WHOLE]);
  assert(r.installs === 2, `two installs; got ${r.installs}: ${r.stdout}`);
  assert(r.status === 0 && r.marker === 'v2' && r.migrations === 2, `then done, with the marker and the migrations; got ${JSON.stringify(r)}`);
  assert(/failed or can't be confirmed/.test(r.stdout) && /again is safe/.test(r.stdout), `the log says why it installs again; got ${r.stdout}`);
});

test('FC2: it stops after the given number of incomplete installs, three by default, with no marker', () => {
  for (const [incompleteTries, want] of [[undefined, 3], [2, 2]]) {
    const r = boot([INCOMPLETE], { incompleteTries });
    assert(r.installs === want, `${want} installs; got ${r.installs}: ${r.stdout}`);
    assert(r.status === 1 && r.marker === null && r.migrations === 0, `exit 1, no marker, no migration; got ${JSON.stringify(r)}`);
    assert(/not recorded as installed/.test(r.stdout) && /Settings/.test(r.stdout), `the log says where that leaves it; got ${r.stdout}`);
  }
  const failed = boot([FAILED], { tries: 5 });
  assert(failed.installs === 5 && failed.marker === null, `an install that failed is tried as before; got ${JSON.stringify(failed)}`);
});

test('FC3: a whole install, one that kept the edits, and one whose texts quote the field are each done at once', () => {
  for (const answer of [WHOLE, KEPT, QUOTED]) {
    const r = boot([answer]);
    assert(r.status === 0 && r.installs === 1 && r.marker === 'v2' && r.migrations === 2, `${answer}: got ${JSON.stringify(r)}`);
    assert(!/failed or can't be confirmed/.test(r.stdout), `${answer}: nothing about steps; got ${r.stdout}`);
  }
});

test('FC4: scratch-stack.sh and brain-drill.sh stop at anything but a whole install', () => {
  for (const [file, variable] of [['scripts/scratch-stack.sh', 'out'], ['scripts/brain-drill.sh', 'FIRMWARE_OUT']]) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const from = src.indexOf(`${variable}="$(scurl -m 600 -X POST "$BASE/api/firmware/install")"`);
    const to = src.indexOf('docker exec "$SCRATCH" supervisorctl stop strfry-router', from);
    assert(from > 0 && to > from, `${file}: the lines between the install and the next step`);
    const lines = src.slice(from, to);
    assert(!/docker|curl [^"]*http/.test(lines), `${file}: those lines reach nothing outside; got ${lines}`);
    const judge = (answer) => spawnSync('bash', ['-c', `scurl() { printf '%s' "$ANSWER"; }\nlog() { echo "$*"; }\ndown() { :; }\nBASE=x\n${lines}\necho went-on`], { encoding: 'utf8', env: { PATH: process.env.PATH, ANSWER: answer }, timeout: 20000 });
    for (const answer of [WHOLE, QUOTED]) {
      const r = judge(answer);
      assert(r.status === 0 && /went-on/.test(r.stdout), `${file}: ${answer} goes on; got ${r.status} ${r.stdout} ${r.stderr}`);
    }
    for (const answer of [INCOMPLETE, FAILED, NESTED, '']) {
      const r = judge(answer);
      assert(r.status === 1 && !/went-on/.test(r.stdout), `${file}: ${answer || 'no answer'} stops it; got ${r.status} ${r.stdout} ${r.stderr}`);
    }
  }
});

async function run() {
  let pass = 0;
  let fail = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  PASS  ${t.name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${t.name}\n        ${(err && err.message) || err}`);
      fail++;
    }
  }
  console.log(`\nfirmware-install-callers: ${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
