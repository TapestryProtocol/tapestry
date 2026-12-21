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
 *   CLI_HOLD_NO_LINK=1  a link onto a file named config.json.lock throws ENOTSUP, as on a filesystem with no hard
 *                   links, so the CLI's other way of making its lock is taken (ADR 0006 Decision 2).
 *
 * Whenever making a file named config.json.lock fails with EEXIST (a link onto it, or a write with flag wx), it writes
 * <tag>.met-lock once: the run met a lock another run held.
 */
const fs = require('fs');
const path = require('path');

const dir = process.env.CLI_HOLD_DIR;
if (dir) {
  const tag = process.env.CLI_HOLD_TAG || String(process.pid);
  const marker = (name, text = '') => fs.writeFileSync(path.join(dir, `${tag}.${name}`), text);
  const isLock = (p) => typeof p === 'string' && path.basename(p) === 'config.json.lock';
  const wait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  let held = false;
  let met = false;
  const metLock = (e) => { if (e && e.code === 'EEXIST' && !met) { met = true; marker('met-lock'); } };

  const realRename = fs.renameSync;
  fs.renameSync = function renameSync(from, to) {
    if (process.env.CLI_HOLD === '1' && !held && typeof to === 'string' && path.basename(to) === 'config.json') {
      held = true;
      marker('held', String(process.pid));
      const go = path.join(dir, `${tag}.go`);
      for (let waited = 0; !fs.existsSync(go) && waited < 60000; waited += 5) wait(5);
    }
    return realRename.call(this, from, to);
  };

  const realLink = fs.linkSync;
  fs.linkSync = function linkSync(existing, target) {
    if (isLock(target) && process.env.CLI_HOLD_NO_LINK === '1') {
      const e = new Error(`ENOTSUP: operation not supported, link '${existing}' -> '${target}'`);
      e.code = 'ENOTSUP';
      e.syscall = 'link';
      throw e;
    }
    try { return realLink.call(this, existing, target); } catch (e) { if (isLock(target)) metLock(e); throw e; }
  };

  const realWrite = fs.writeFileSync;
  fs.writeFileSync = function writeFileSync(file, data, options) {
    try { return realWrite.call(this, file, data, options); } catch (e) { if (isLock(file)) metLock(e); throw e; }
  };
}
