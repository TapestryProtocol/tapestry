'use strict';
/**
 * Asks src/lib/readAccess.js in a process of its own, for test/read-access-policy.test.js. Never required in-process:
 * src/config/settings.js fixes the settings path when it loads, so the environment has to be there first.
 *
 *   node test/helpers/readAccessChild.js <steps as JSON>
 *
 * It takes the steps in order and writes one answer for each, as a JSON array, to stdout:
 *
 *   { do: 'start' }                     recordFirstStart(); answers the lines it logged
 *   { do: 'read' }                      getReadAccess()
 *   { do: 'may', callers: [req, …] }    mayRead() for each
 *   { do: 'write', file, text }         writes a file; text null removes it
 *   { do: 'env', name, value }          sets a variable; value null removes it
 *   { do: 'deny', file }                looking at this path fails with EACCES from here on; file null ends it
 *   { do: 'refuse', on }                 putting a file in place fails with EACCES from here on; on false ends it
 *   { do: 'save', mode }              saveOwnerChoice(mode): whether it was saved
 *   { do: 'tries' }                     how many times it was tried so far
 *   { do: 'wait', seconds }             moves the process's own clock on
 *   { do: 'processes' }                 how many processes were started so far, by any function of child_process
 */

const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const lines = [];
for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = (...a) => { lines.push(a.join(' ')); };

let processes = 0;
for (const name of ['exec', 'execFile', 'execSync', 'execFileSync', 'spawn', 'spawnSync', 'fork']) {
  cp[name] = () => { processes += 1; throw new Error(`${name} was called`); };
}

let denied = null;
for (const name of ['lstatSync', 'statSync']) {
  const real = fs[name];
  fs[name] = (file, ...rest) => {
    if (denied !== null && String(file) === denied) throw Object.assign(new Error('refused by the test'), { code: 'EACCES' });
    return real.call(fs, file, ...rest);
  };
}

let refusing = false;
let tries = 0;
const rename = fs.renameSync;
fs.renameSync = (...a) => {
  tries += 1;
  if (refusing) throw Object.assign(new Error('refused by the test'), { code: 'EACCES' });
  return rename.apply(fs, a);
};

let waited = 0;
const uptime = process.uptime;
process.uptime = () => uptime.call(process) + waited;

const access = require(path.resolve(__dirname, '../../src/lib/readAccess'));

const STEPS = {
  start: () => { lines.length = 0; access.recordFirstStart(); return lines.slice(); },
  read: () => access.getReadAccess(),
  may: ({ callers }) => callers.map((req) => access.mayRead(req)),
  write: ({ file, text }) => (text === null ? fs.rmSync(file, { force: true }) : fs.writeFileSync(file, text)),
  env: ({ name, value }) => { if (value === null) delete process.env[name]; else process.env[name] = value; },
  deny: ({ file }) => { denied = file; },
  refuse: ({ on }) => { refusing = on; },
  save: ({ mode }) => access.saveOwnerChoice(mode).saved,
  tries: () => tries,
  wait: ({ seconds }) => { waited += seconds; },
  processes: () => processes,
};

const answers = JSON.parse(process.argv[2]).map((step) => {
  const answer = STEPS[step.do](step);
  return answer === undefined ? null : answer;
});
process.stdout.write(JSON.stringify(answers));
