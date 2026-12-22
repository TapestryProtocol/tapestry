'use strict';
/**
 * A preload for one external CLI child of test/operations/cli-files-agent-through-cli.test.js (CF18), given through
 * NODE_OPTIONS=--require <this file>. Story test-suite-hermeticity #9.
 *
 * It changes nothing the CLI decides. It changes the file the CLI is sending, at a point the CLI is known to have
 * reached and not passed: once the CLI's first read of that file has returned bytes, and before the CLI sees them. So
 * the file changes size part-way through its send on any machine, at any speed, the way another program writing it
 * would. It wraps `fs.read` on the `fs` module's object, which the CLI's file stream reads through, and reads only
 * CLI_CHANGE_* variables:
 *
 *   CLI_CHANGE_FILE   the file to change (required; with none set, this file does nothing). It is told by its device
 *                     and inode, taken when this preload loads, so a read of any other file is left alone.
 *   CLI_CHANGE_BYTES  how many bytes to add to its end, or, when negative, how many to cut from it.
 *
 * Once it has changed the file it writes <CLI_CHANGE_FILE>.changed, whole (under a temporary name, then renamed), with
 * JSON { afterBytes, size }: how many bytes the CLI's first read returned, and the file's size after the change. The
 * suite reads it to know the change was made, and where.
 */
const fs = require('fs');

const target = process.env.CLI_CHANGE_FILE;
if (target) {
  const by = Number(process.env.CLI_CHANGE_BYTES || 0);
  let id = null;
  try {
    const st = fs.statSync(target);
    id = `${st.dev}:${st.ino}`;
  } catch {
    id = null;
  }
  const realRead = fs.read;
  let changed = false;
  fs.read = function read(fd, ...rest) {
    const cb = rest[rest.length - 1];
    if (changed || id === null || typeof cb !== 'function') return realRead.call(fs, fd, ...rest);
    return realRead.call(fs, fd, ...rest.slice(0, -1), (err, bytesRead, buffer) => {
      if (!changed && !err && bytesRead > 0) {
        let st = null;
        try { st = fs.fstatSync(fd); } catch { st = null; }
        if (st && `${st.dev}:${st.ino}` === id) {
          changed = true;
          if (by > 0) fs.appendFileSync(target, Buffer.alloc(by, 0x48));
          else if (by < 0) fs.truncateSync(target, Math.max(0, st.size + by));
          const marker = `${target}.changed`;
          fs.writeFileSync(`${marker}.part`, JSON.stringify({ afterBytes: bytesRead, size: fs.statSync(target).size }));
          fs.renameSync(`${marker}.part`, marker);
        }
      }
      cb(err, bytesRead, buffer);
    });
  };
}
