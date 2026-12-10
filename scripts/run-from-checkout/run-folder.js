'use strict';
/**
 * The run folder and run.json (ADR graph-operations-first-slice/0071 Decision 2, story 71 AC2).
 *
 * The folder is --run-dir, or tapestry-checkout-<name> under the system's temp folder, resolved with symlinks followed
 * for the part that exists. It is refused when it exists with anything in it, and when it is the checkout or lies
 * inside it. It is made readable by its user alone. run.json is written first and rewritten whole, through a temp
 * file and a rename, each time something starts; it holds no secret.
 */

const fs = require('fs');
const path = require('path');

const RUN_JSON = 'run.json';

/** Where everything of a run is. */
function layout(runDir) {
  const data = path.join(runDir, 'data');
  return {
    runDir,
    runJson: path.join(runDir, RUN_JSON),
    conf: path.join(runDir, 'brainstorm.conf'),
    neo4jEnv: path.join(runDir, 'neo4j.env'),
    data,
    keys: path.join(data, 'secure-keys'),
    lock: path.join(data, 'backups', '.lock'),
    logs: path.join(runDir, 'logs'),
    serverLog: path.join(runDir, 'logs', 'server.log'),
    router: path.join(runDir, 'router'),
    home: path.join(runDir, 'home'),
  };
}

/** `p` made absolute, with symlinks followed for the part of it that exists. */
function resolvePath(p) {
  let head = path.resolve(p);
  const tail = [];
  for (;;) {
    try {
      return path.join(fs.realpathSync(head), ...tail);
    } catch {
      const parent = path.dirname(head);
      if (parent === head) return path.resolve(p);
      tail.unshift(path.basename(head));
      head = parent;
    }
  }
}

/** The default folder for a name: tapestry-checkout-<name> under `tmpdir`, resolved. */
function defaultRunDir(name, tmpdir) {
  return path.join(resolvePath(tmpdir), `tapestry-checkout-${name}`);
}

/** The folder a command acts on: --run-dir, or the name's default, resolved. */
function runDirFor({ runDir, name }, tmpdir) {
  return runDir ? resolvePath(runDir) : defaultRunDir(name, tmpdir);
}

const inside = (p, dir) => p === dir || p.startsWith(dir.endsWith(path.sep) ? dir : `${dir}${path.sep}`);

/** null when `up` may use the folder, else the reason it may not. Both paths resolved. */
function runDirProblem(runDir, checkout) {
  const co = resolvePath(checkout);
  if (inside(runDir, co)) return `the run folder ${runDir} is inside the checkout; give a folder outside it`;
  let st;
  try { st = fs.statSync(runDir); } catch { return null; }
  if (!st.isDirectory()) return `the run folder ${runDir} exists and is not a folder`;
  if (fs.readdirSync(runDir).length > 0) return `the run folder ${runDir} exists and holds something; take it down with down, or give another folder`;
  return null;
}

/** Make the run folder, readable by its user alone. */
function makeRunDir(runDir) {
  fs.mkdirSync(runDir, { recursive: true, mode: 0o700 });
  fs.chmodSync(runDir, 0o700);
}

/** Make a folder of the run, readable by its user alone. */
function makePrivateDir(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.chmodSync(dir, 0o700);
}

/** Write `text` to `file`, mode 600, through a temp file and a rename. */
function writePrivate(file, text) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, file);
}

function writeRunJson(runDir, record) {
  writePrivate(path.join(runDir, RUN_JSON), `${JSON.stringify(record, null, 2)}\n`);
}

/** The run.json in `runDir`, or null when there is none or it doesn't parse. */
function readRunJson(runDir) {
  try { return JSON.parse(fs.readFileSync(path.join(runDir, RUN_JSON), 'utf8')); } catch { return null; }
}

module.exports = {
  RUN_JSON, layout, resolvePath, defaultRunDir, runDirFor, runDirProblem, makeRunDir, makePrivateDir, writePrivate, writeRunJson, readRunJson,
};
