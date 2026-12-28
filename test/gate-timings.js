'use strict';
/**
 * Refresh test/gate-timings.json from CI logs (ADR test-gate-speed/0001, Amendment 5).
 *
 *   gh run view <run id> --log > run-1.log      (a few recent green runs of the Test workflow)
 *   npm run gate:timings -- run-1.log run-2.log run-3.log
 *
 * Writes each registry suite's median time across the logs, leaving out FAIL lines and lines from an engine a suite
 * ran inside itself. A suite none of the logs ran isn't written; the engine weighs it at the file's median.
 * A suite run in shares (Amendment 6) has a time for each share. Logs from before it had them give the whole file's time,
 * which the engine divides among its shares.
 * --out <file> writes somewhere else.
 */

const fs = require('fs');
const path = require('path');
const { unitsOf } = require('./helpers/gateRunner');
const T = require('./helpers/gateTimings');

const NOTE = 'Each suite\'s median time in ms over green CI runs of the Test workflow, written by npm run gate:timings. ' +
  'The gate weighs each suite by it to split the run into parts and to start the longest first; a suite missing here ' +
  'weighs the median (ADR test-gate-speed/0001, Amendment 5).';

function main(argv) {
  let out = T.DEFAULT_FILE;
  const logs = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') { out = path.resolve(argv[++i] || ''); continue; }
    logs.push(argv[i]);
  }
  if (!logs.length) {
    process.stderr.write('usage: npm run gate:timings -- [--out <file>] <log> [<log> ...]  (logs from gh run view <id> --log)\n');
    return 2;
  }
  const { units } = unitsOf(require('./registry').suites);
  const names = units.map((u) => u.name);
  const wholes = units.filter((u) => u.shareOf).map((u) => u.shareOf);
  const ms = T.timingsFromLogs(logs.map((f) => fs.readFileSync(f, 'utf8')), [...names, ...wholes]);
  if (!Object.keys(ms).length) {
    process.stderr.write(`no suite times found in ${logs.join(', ')}; nothing written\n`);
    return 1;
  }
  fs.writeFileSync(out, `${JSON.stringify({ note: NOTE, ms }, null, 2)}\n`);
  const missing = names.filter((n) => !(n in ms));
  process.stdout.write(`wrote ${Object.keys(ms).length} suite times to ${path.relative(process.cwd(), out) || out}` +
    `${missing.length ? `; ${missing.length} suites not in the logs: ${missing.slice(0, 10).join(', ')}${missing.length > 10 ? ', …' : ''}` : ''}\n`);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
