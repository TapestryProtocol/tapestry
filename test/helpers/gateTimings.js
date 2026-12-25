'use strict';
/**
 * Measured suite times for the gate engine (ADR test-gate-speed/0001, Amendment 5).
 *
 * test/gate-timings.json is { note, ms: { "<unit name>": <ms> } }: each suite's time from earlier CI runs, taken as
 * the median over a few green runs' logs by test/gate-timings.js. The engine weighs each unit by its time there, and a
 * unit the file doesn't name by the median of the file's times, so a new suite still runs and lands in a part. A share of
 * a suite (Amendment 6) that the file doesn't name weighs its part of what the file says the whole suite takes.
 * GATE_TIMINGS=<path> names another file; a missing or malformed one ends the run before its first suite.
 */

const fs = require('fs');
const path = require('path');

const TEST_DIR = path.resolve(__dirname, '..');
const DEFAULT_FILE = path.join(TEST_DIR, 'gate-timings.json');

function median(values) {
  if (!values.length) return 0;
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : Math.round((v[mid - 1] + v[mid]) / 2);
}

/** Read and check a times file: { timings: { file, ms, fallback } } or { error }. */
function loadTimings(file) {
  const why = (what) => ({ error: `GATE_TIMINGS file ${file} ${what} — it holds { "ms": { "<suite>": <ms> } }, refreshed with npm run gate:timings` });
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { return why(`can't be read (${e.code || e.message})`); }
  let doc;
  try { doc = JSON.parse(text); } catch (e) { return why(`is not JSON (${e.message})`); }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return why('is not a JSON object');
  if (!doc.ms || typeof doc.ms !== 'object' || Array.isArray(doc.ms)) return why('has no "ms" object');
  const bad = Object.entries(doc.ms).filter(([, v]) => typeof v !== 'number' || !Number.isFinite(v) || v <= 0);
  if (bad.length) return why(`has times that aren't positive numbers: ${bad.slice(0, 3).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(', ')}`);
  const ms = doc.ms;
  return { timings: { file, ms, fallback: median(Object.values(ms)) || 1 } };
}

/** GATE_TIMINGS: unset or empty means test/gate-timings.json; otherwise a path, read against the working directory. */
function timingsSetting(raw) {
  return loadTimings(raw === undefined || raw === '' ? DEFAULT_FILE : path.resolve(raw));
}

const timeOf = (timings, name) => (Object.prototype.hasOwnProperty.call(timings.ms, name) ? timings.ms[name] : null);

/**
 * What the times file says the whole of a suite run in shares takes (Amendment 6): the sum of a full set of its shares,
 * from when it had another number of them, or its own row, from before it had any. Null when the file has neither.
 */
function wholeOf(timings, name) {
  const first = Object.keys(timings.ms).filter((k) => k.startsWith(`${name}/share-1-of-`));
  for (const n of first.map((k) => Number(k.slice(k.lastIndexOf('-') + 1))).filter((x) => Number.isInteger(x) && x >= 1)) {
    const rows = Array.from({ length: n }, (_, i) => timeOf(timings, `${name}/share-${i + 1}-of-${n}`));
    if (rows.every((t) => t !== null)) return rows.reduce((x, y) => x + y, 0);
  }
  return timeOf(timings, name);
}

/**
 * A unit's weight: its measured time. For a unit the file doesn't name, the file's median, and for a share of a suite, an
 * equal part of the whole suite's time when the file has it, so a long suite's new shares don't all weigh next to nothing.
 */
function weightOf(timings, u) {
  if (!timings) return 1;
  const own = timeOf(timings, u.name);
  if (own !== null) return own;
  const whole = u.shareOf ? wholeOf(timings, u.shareOf) : null;
  return whole === null ? timings.fallback : whole / u.runOptions.share.count;
}

/**
 * Each unit's median time over CI logs, for the given unit names only (a fixture engine's lines inside a suite's output
 * name units outside the registry). A line is "[i/N] <name>: PASS|SKIP (...) <ms>ms", as the engine prints it, with or
 * without the job, step and timestamp `gh run view --log` puts before it. FAIL lines are left out. Keys come sorted.
 */
function timingsFromLogs(texts, unitNames) {
  const wanted = new Set(unitNames);
  const seen = new Map();
  const line = /\[\d+\/(\d+)\] (\S+): (PASS|SKIP) \(.*\) (\d+)ms\s*$/;
  for (const text of texts) {
    const hits = String(text).split(/\r?\n/).map((l) => line.exec(l)).filter(Boolean);
    // The run's own lines count every unit (N is the whole run's); a smaller N is an engine run inside a suite.
    const whole = hits.reduce((n, m) => Math.max(n, Number(m[1])), 0);
    for (const m of hits) {
      const [, n, name, , ms] = m;
      if (Number(n) !== whole || !wanted.has(name)) continue;
      if (!seen.has(name)) seen.set(name, []);
      seen.get(name).push(Number(ms));
    }
  }
  const out = {};
  for (const name of [...seen.keys()].sort()) out[name] = Math.max(1, median(seen.get(name)));
  return out;
}

module.exports = { DEFAULT_FILE, median, loadTimings, timingsSetting, weightOf, timingsFromLogs };
