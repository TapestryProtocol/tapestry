'use strict';
/**
 * A preload for test/helpers/operationsHarness.js (spec.preload) — story firmware-safety-switch #2, ADR
 * firmware-safety-switch/0002 (AC-3, AC-10). It lets one harness run flip the owner's firmware safety switch between two
 * requests, with no restart of the process that serves them, as the owner's PUT /api/firmware-safety does on a running
 * instance.
 *
 * A request that carries the header X-Test-Firmware-Safety has the settings file the child reads
 * (process.env.TAPESTRY_SETTINGS_PATH) rewritten just before it is sent:
 *   'off'     firmwareSafety: { on: false }
 *   'on'      firmwareSafety: { on: true }
 *   'absent'  the firmwareSafety key taken out
 * Every other key of the file is kept as it was (the admin list among them). The header itself reaches the server and
 * is ignored there. It changes nothing else, reads no module under src/, and writes no other file.
 *
 * It wraps http.request, which the harness's send() calls for every request, so the rewrite happens in the harness's
 * own process before the request leaves it.
 */

const fs = require('fs');
const http = require('http');

const HEADER = 'x-test-firmware-safety';

function rewrite(value) {
  const file = process.env.TAPESTRY_SETTINGS_PATH;
  if (!file) throw new Error('firmwareSafetyFlip: TAPESTRY_SETTINGS_PATH is not set');
  let current = {};
  try { current = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { current = {}; }
  if (!current || typeof current !== 'object' || Array.isArray(current)) current = {};
  if (value === 'off') current.firmwareSafety = { on: false };
  else if (value === 'on') current.firmwareSafety = { on: true };
  else if (value === 'absent') delete current.firmwareSafety;
  else throw new Error(`firmwareSafetyFlip: unknown value ${JSON.stringify(value)}`);
  fs.writeFileSync(file, JSON.stringify(current, null, 2) + '\n');
}

const original = http.request;
http.request = function request(options, ...rest) {
  if (options && typeof options === 'object' && options.headers) {
    const key = Object.keys(options.headers).find((k) => k.toLowerCase() === HEADER);
    if (key) rewrite(String(options.headers[key]));
  }
  return original.call(this, options, ...rest);
};

module.exports = { HEADER };
