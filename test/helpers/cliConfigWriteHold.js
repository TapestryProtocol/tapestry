'use strict';
/**
 * A preload for one external CLI child of test/operations/cli-config-lock.test.js, given through
 * NODE_OPTIONS=--require <this file>. Story test-suite-hermeticity #8, ADR test-suite-hermeticity/0006.
 *
 * It changes nothing the CLI decides. It wraps three calls on the `fs` module's object, which the CLI makes through
 * it, and reads only CLI_HOLD_* variables:
 *
 *   CLI_HOLD_DIR    the folder for this run's marker files (required; with none set, this file does nothing)
 *   CLI_HOLD_TAG    this run's name in its marker files
 *   CLI_HOLD=1      hold the run at its first rename onto a file named config.json: write <tag>.held, holding this
 *                   process's pid, then wait until <tag>.go exists (polled every 5 ms, for 60 s at most), then rename.
 *                   So the run is held after it read config.json to change it and before its write lands.
 *   CLI_HOLD_START=1  hold the run at its first write of the lock's temporary record (.config.json.lock.<token>.tmp),
 *                   before it first tries the lock: write <tag>.at-start, then wait until <tag>.go-start exists.
 *   CLI_HOLD_TAKEOVER=1  hold the run at its first rename of a file named config.json.lock aside: write
 *                   <tag>.at-takeover, then wait until <tag>.go-takeover exists, then rename. So the run is held after
 *                   it judged a lock stale and before it moves it (ADR 0006 Decision 3, step 1).
 *   CLI_HOLD_NO_LINK=1  a link onto a file named config.json.lock throws ENOTSUP, as on a filesystem with no hard
 *                   links, so the CLI's other way of making its lock is taken (ADR 0006 Decision 2).
 *   CLI_HOLD_LOCK_EEXIST=1  the first link onto a file named config.json.lock that succeeds then throws EEXIST, as NFS
 *                   can report a retried link that in fact succeeded; writes <tag>.lock-eexist (ADR 0006 Amendment 1).
 *   CLI_HOLD_TMP_FAIL=<code>  the first write of the lock's temporary record (.config.json.lock.<token>.tmp) makes the
 *                   file, empty, then throws an error with that code, as a full disk does; writes <tag>.tmp-failed
 *                   (ADR 0006 Decision 2, Amendment 1).
 *
 * Whenever making a file named config.json.lock fails with EEXIST (a link onto it, or a write with flag wx), it writes
 * <tag>.met-lock once: the run met a lock another run held. After a run held by CLI_HOLD_TAKEOVER is released, the
 * next such failure also writes <tag>.met-lock-after-takeover once.
 *
 * Every marker is written whole, under a temporary name and then renamed, so a reader never sees it half-written.
 */
const fs = require('fs');
const path = require('path');

const dir = process.env.CLI_HOLD_DIR;
if (dir) {
  const realRename = fs.renameSync;
  const realLink = fs.linkSync;
  const realWrite = fs.writeFileSync;
  const tag = process.env.CLI_HOLD_TAG || String(process.pid);
  const marker = (name, text = '') => {
    const file = path.join(dir, `${tag}.${name}`);
    realWrite.call(fs, `${file}.part`, text);
    realRename.call(fs, `${file}.part`, file);
  };
  const isLock = (p) => typeof p === 'string' && path.basename(p) === 'config.json.lock';
  const isLockTmp = (p) => typeof p === 'string' && /^\.config\.json\.lock\..+\.tmp$/.test(path.basename(p));
  const wait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  const waitFor = (name, ms) => {
    const go = path.join(dir, `${tag}.${name}`);
    for (let waited = 0; !fs.existsSync(go) && waited < ms; waited += 5) wait(5);
  };
  let held = false;
  let heldAtStart = false;
  let heldAtTakeover = false;
  let afterTakeover = false;
  let met = false;
  let metAfter = false;
  let eexistReported = false;
  let tmpFailed = false;
  const metLock = (e) => {
    if (!e || e.code !== 'EEXIST') return;
    if (!met) { met = true; marker('met-lock'); }
    if (afterTakeover && !metAfter) { metAfter = true; marker('met-lock-after-takeover'); }
  };
  const errorOf = (code, syscall, p) => {
    const e = new Error(`${code}: (a test's preload) ${syscall} '${p}'`);
    e.code = code;
    e.syscall = syscall;
    return e;
  };
  /** CLI_HOLD_LOCK_EEXIST: after the first link made, say EEXIST, as a retried call can. */
  const reportEexist = (p, syscall) => {
    if (process.env.CLI_HOLD_LOCK_EEXIST === '1' && !eexistReported) {
      eexistReported = true;
      marker('lock-eexist');
      throw errorOf('EEXIST', syscall, p);
    }
  };

  fs.renameSync = function renameSync(from, to) {
    if (process.env.CLI_HOLD === '1' && !held && typeof to === 'string' && path.basename(to) === 'config.json') {
      held = true;
      marker('held', String(process.pid));
      waitFor('go', 60000);
    }
    if (process.env.CLI_HOLD_TAKEOVER === '1' && !heldAtTakeover && isLock(from)) {
      heldAtTakeover = true;
      marker('at-takeover', String(process.pid));
      waitFor('go-takeover', 60000);
      afterTakeover = true;
    }
    return realRename.call(this, from, to);
  };

  fs.linkSync = function linkSync(existing, target) {
    if (isLock(target) && process.env.CLI_HOLD_NO_LINK === '1') throw errorOf('ENOTSUP', 'link', target);
    let out;
    try { out = realLink.call(this, existing, target); } catch (e) { if (isLock(target)) metLock(e); throw e; }
    if (isLock(target)) reportEexist(target, 'link');
    return out;
  };

  fs.writeFileSync = function writeFileSync(file, data, options) {
    if (isLockTmp(file) && process.env.CLI_HOLD_START === '1' && !heldAtStart) {
      heldAtStart = true;
      marker('at-start', String(process.pid));
      waitFor('go-start', 60000);
    }
    if (isLockTmp(file) && process.env.CLI_HOLD_TMP_FAIL && !tmpFailed) {
      tmpFailed = true;
      realWrite.call(this, file, '', options);
      marker('tmp-failed');
      throw errorOf(process.env.CLI_HOLD_TMP_FAIL, 'write', file);
    }
    try { return realWrite.call(this, file, data, options); } catch (e) { if (isLock(file)) metLock(e); throw e; }
  };
}
