'use strict';
/**
 * The run folder and run.json (ADR graph-operations-first-slice/0071 Decision 2, story 71 AC2).
 *
 * The folder is --run-dir, or tapestry-checkout-<name> under the system's temp folder, resolved with symlinks followed
 * for the part that exists. It is refused when it exists with anything in it, when another user owns it, when the
 * folder that would hold it doesn't exist, when it is the checkout or lies inside it, and when its path or the
 * checkout's holds a character the server's conf reader stops at. It is made readable by its user alone. run.json is
 * written first and rewritten whole, through a temp file and a rename, each time something starts; it holds no secret.
 *
 * loadRunJson reads run.json back for down and status, and refuses one that another user owns or whose fields are not
 * the shapes up writes, so neither acts on a field nobody checked.
 */

const fs = require('fs');
const path = require('path');
const { NAME } = require('./args');

/**
 * Characters a path may not hold. The renderer refuses " $ ` \ and a line break; getConfigFromFile reads a quoted
 * value up to the first quote of either kind, so a ' would cut the path short there.
 */
const PATH_CHARS_REFUSED = Object.freeze(["'"]);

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
    tmp: path.join(runDir, 'tmp'),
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

/** The first refused character `p` holds, or null. */
function refusedCharIn(p) { return PATH_CHARS_REFUSED.find((c) => String(p).includes(c)) || null; }

/** A refusal when `st` (an lstat or stat) belongs to another user than `uid`; null when it is the caller's or uid is null. */
function ownerProblem(st, uid, what) {
  if (uid === null || uid === undefined || st.uid === uid) return null;
  return `${what} belongs to another user (uid ${st.uid}); give a folder of your own with --run-dir`;
}

/** null when `up` may use the folder, else the reason it may not. Both paths resolved. `uid` is the caller's, or null. */
function runDirProblem(runDir, checkout, { uid = null } = {}) {
  const co = resolvePath(checkout);
  const coChar = refusedCharIn(co);
  if (coChar) return `the checkout's path ${co} holds ${coChar}, which the server's conf reader stops at; use a checkout whose path has none`;
  const runChar = refusedCharIn(runDir);
  if (runChar) return `the run folder ${runDir} holds ${runChar}, which the server's conf reader stops at; give a folder whose path has none`;
  if (inside(runDir, co)) return `the run folder ${runDir} is inside the checkout; give a folder outside it`;
  let st;
  try { st = fs.statSync(runDir); } catch {
    const parent = path.dirname(runDir);
    let pst = null;
    try { pst = fs.statSync(parent); } catch { /* said below */ }
    if (!pst || !pst.isDirectory()) return `the folder that would hold the run folder, ${parent}, does not exist; make it first, or give another --run-dir`;
    return null;
  }
  if (!st.isDirectory()) return `the run folder ${runDir} exists and is not a folder`;
  const owner = ownerProblem(st, uid, `the run folder ${runDir}`);
  if (owner) return owner;
  if (fs.readdirSync(runDir).length > 0) return `the run folder ${runDir} exists and holds something; take it down with down, or give another folder`;
  return null;
}

/** Make the run folder, readable by its user alone. Its parent must exist: up makes the run folder and no other. */
function makeRunDir(runDir) {
  try { fs.mkdirSync(runDir, { mode: 0o700 }); } catch (e) { if (!e || e.code !== 'EEXIST') throw e; }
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

/** The run.json in `runDir`, or null when there is none or it doesn't parse. Checks nothing: see loadRunJson. */
function readRunJson(runDir) {
  try { return JSON.parse(fs.readFileSync(path.join(runDir, RUN_JSON), 'utf8')); } catch { return null; }
}

const HEX32 = /^[0-9a-f]{32}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const CONTAINER_ID = /^[0-9a-f]{12,64}$/;
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isAbsolute = (v) => typeof v === 'string' && v.length > 0 && path.isAbsolute(v) && !v.includes('\0');
const isPort = (v) => Number.isInteger(v) && v >= 1 && v <= 65535;

/** null when `r` has the shapes up writes, else what is wrong with it. */
function runJsonProblem(r) {
  if (!isObject(r)) return 'it is not a JSON object';
  if (typeof r.runId !== 'string' || !HEX32.test(r.runId)) return 'its runId is not 32 hex characters';
  if (typeof r.name !== 'string' || !NAME.test(r.name)) return 'its name is not a name up takes';
  if (!isAbsolute(r.runDir)) return 'its runDir is not an absolute path';
  if (!isAbsolute(r.checkout)) return 'its checkout is not an absolute path';
  if (!isObject(r.ports) || !['server', 'bolt', 'redis'].every((k) => isPort(r.ports[k]))) return 'its ports are not three port numbers';
  if (!Array.isArray(r.containers)) return 'its containers are not a list';
  for (const c of r.containers) {
    if (!isObject(c) || !['neo4j', 'redis'].includes(c.role) || typeof c.name !== 'string') return 'a container entry is not one up writes';
    if (c.id !== null && (typeof c.id !== 'string' || !CONTAINER_ID.test(c.id))) return 'a container id is not 12 to 64 hex characters';
  }
  if (r.server !== null) {
    if (!isObject(r.server) || !Number.isInteger(r.server.pid) || r.server.pid <= 1) return 'its server pid is not an integer above 1';
    if (!Array.isArray(r.server.command) || !r.server.command.every((a) => typeof a === 'string')) return 'its server command is not a list of strings';
    if (r.server.startTime !== undefined && r.server.startTime !== null && typeof r.server.startTime !== 'string') return 'its server start time is not a string';
  }
  if (r.assistant !== null && (!isObject(r.assistant) || typeof r.assistant.pubkey !== 'string' || !HEX64.test(r.assistant.pubkey))) return 'its assistant is not a pubkey';
  if (!Array.isArray(r.admins) || !r.admins.every((a) => typeof a === 'string' && HEX64.test(a))) return 'its admins are not pubkeys in hex';
  if (r.owner !== null && (typeof r.owner !== 'string' || !HEX64.test(r.owner))) return 'its owner is not a pubkey in hex';
  if (r.dockerId !== undefined && r.dockerId !== null && (typeof r.dockerId !== 'string' || !/^[A-Za-z0-9:_.-]{1,200}$/.test(r.dockerId))) return 'its dockerId is not a daemon id';
  return null;
}

/**
 * run.json for down and status: { record } when it is the caller's and has the shapes up writes; { none: true } when
 * there is none; { problem } otherwise. `uid` is the caller's, or null where the platform has none.
 */
function loadRunJson(runDir, { uid = null } = {}) {
  const file = path.join(runDir, RUN_JSON);
  let dirSt;
  let fileSt;
  try { dirSt = fs.statSync(runDir); fileSt = fs.lstatSync(file); } catch { return { none: true }; }
  if (!fileSt.isFile()) return { problem: `the run.json in ${runDir} is not a plain file` };
  const owner = ownerProblem(dirSt, uid, `the run folder ${runDir}`) || ownerProblem(fileSt, uid, `the run.json in ${runDir}`);
  if (owner) return { problem: owner };
  let record;
  try { record = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { problem: `the run.json in ${runDir} is not JSON` }; }
  const problem = runJsonProblem(record);
  if (problem) return { problem: `the run.json in ${runDir} is not one up wrote: ${problem}` };
  return { record };
}

module.exports = {
  RUN_JSON, PATH_CHARS_REFUSED, layout, resolvePath, defaultRunDir, runDirFor, runDirProblem, makeRunDir, makePrivateDir, writePrivate,
  writeRunJson, readRunJson, runJsonProblem, loadRunJson,
};
