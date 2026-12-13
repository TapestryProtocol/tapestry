'use strict';
/**
 * Unit tests for P15 failure classification, detail redaction, design words, and Vite alias
 * (`src/lib/explorerFailure.js`, `src/lib/explorerWords.js`, `ui/vite.config.js`).
 *
 *   Story: engineering-team/stories/tapestry-explorer-finish/3-the-page-that-cannot-read-the-graph-and-every-parts-three-states.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-finish/0002-graph-failure-page-and-three-states.md
 *   Plan:  engineering-team/stories/tapestry-explorer-finish/3-the-page-that-cannot-read-the-graph-and-every-parts-three-states.test-plan.md (TSL1-TSL4)
 *
 * Stack-free.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const VITE = path.join(ROOT, 'ui/vite.config.js');
const WORDS_MOD = require(path.join(ROOT, 'src/lib/explorerWords'));
const FAIL = require(path.join(ROOT, 'src/lib/explorerFailure'));

const NL = String.fromCharCode(10);
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);

let wc = null;
function words(id) {
  if (!wc) {
    const rows = new Map();
    let hdr = null;
    fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((l) => {
      if (!l.startsWith('|')) { hdr = null; return; }
      const c = l.split('|').slice(1, -1).map((s) => s.trim());
      if (c[0] === 'Id') { hdr = c; return; }
      if (!hdr || /^-+$/.test(c[0])) return;
      rows.set(c[0], Object.fromEntries(hdr.map((h, i) => [h, c[i]])));
    });
    wc = rows;
  }
  const r = wc.get(id);
  const raw = r && (r['Exact text'] ?? r['Kind line'] ?? r.Sentence ?? r['Accessible name'] ?? r.Words ?? r.Line);
  assert(raw !== undefined, `test bug: words file lacks ${id}`);
  return (String(raw).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}

test('TSL1: WORDS holds verbatim X30, X31, X32, X34, X48, AN10, plus X33 and SHOW_DETAILS', () => {
  const { WORDS, SHOW_DETAILS } = WORDS_MOD;
  const wrong = [];
  for (const id of ['X30', 'X31', 'X32', 'X34', 'X48', 'AN10']) {
    const want = words(id)[0];
    if (WORDS[id] !== want) wrong.push(`WORDS.${id} = ${show(WORDS[id])}, want ${show(want)}`);
  }
  const x33 = words('X33');
  if (WORDS.X33 !== x33[0]) wrong.push(`WORDS.X33 = ${show(WORDS.X33)}, want ${show(x33[0])}`);
  if (SHOW_DETAILS !== x33[1]) wrong.push(`SHOW_DETAILS = ${show(SHOW_DETAILS)}, want ${show(x33[1])}`);
  assert(wrong.length === 0, `TSL1: ${wrong.join('; ')}`);
});

test('TSL2: classifyFailure & isGraphFailure distinguish timeout, graph-unreachable, and part-failed cleanly', () => {
  assert(FAIL.classifyFailure(504, { error: 'Gateway timeout' }) === 'timeout', 'TSL2: 504 -> timeout');
  assert(FAIL.classifyFailure(408, null, null) === 'timeout', 'TSL2: 408 -> timeout');
  assert(FAIL.classifyFailure(500, { code: 'request-timeout' }) === 'timeout', 'TSL2: timeout code');
  assert(FAIL.classifyFailure(0, null, 'AbortError: The user aborted a request') === 'timeout', 'TSL2: aborted -> timeout');

  assert(FAIL.classifyFailure(503, { error: 'Service unavailable' }) === 'graph-unreachable', 'TSL2: 503 -> graph-unreachable');
  assert(FAIL.classifyFailure(502, null) === 'graph-unreachable', 'TSL2: 502 -> graph-unreachable');
  assert(FAIL.classifyFailure(0, null, 'connect ECONNREFUSED') === 'graph-unreachable', 'TSL2: ECONNREFUSED -> graph-unreachable');
  assert(FAIL.classifyFailure(0, null, 'Failed to fetch') === 'part-failed', 'TSL2: generic client network error -> part-failed');
  assert(FAIL.classifyFailure(500, { error: 'Neo4j ServiceUnavailable: ECONNREFUSED' }) === 'graph-unreachable', 'TSL2: neo4j message');

  assert(FAIL.classifyFailure(500, { error: 'Query failed unexpectedly' }) === 'part-failed', 'TSL2: generic 500 -> part-failed');
  assert(FAIL.isGraphFailure({ kind: 'timeout' }) && FAIL.isGraphFailure({ kind: 'graph-unreachable' }), 'TSL2: isGraphFailure true');
  assert(!FAIL.isGraphFailure({ kind: 'part-failed' }) && !FAIL.isGraphFailure(null), 'TSL2: isGraphFailure false');
});

test('TSL3: sanitizeFailureDetail strips URLs, hosts, IPs, filesystem paths, bech32 keys, UUIDs, and hex keys', () => {
  const dirty = 'Neo4j at bolt+s://neo4j.internal.example:7687 (10.20.30.40:7687) failed reading /var/lib/brainstorm/data.mdb for key 01234567-89ab-4cde-8000-000000000001 and nsec1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq000000 and 0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const clean = FAIL.sanitizeFailureDetail(503, { error: dirty }, null);
  assert(clean.startsWith('HTTP 503: '), `TSL3: keeps HTTP status prefix; got ${clean}`);
  for (const forbidden of ['bolt+s://', 'neo4j.internal.example', '7687', '10.20.30.40', '/var/lib/brainstorm', '01234567-89ab-4cde', 'nsec1', '0123456789abcdef']) {
    assert(!clean.includes(forbidden), `TSL3: stripped ${forbidden}; got ${clean}`);
  }
  assert(FAIL.sanitizeFailureDetail(504, { error: 'https://only-a-url.example:9000' }) === 'Request timed out.', 'TSL3: empty after redaction falls back cleanly on timeout');
  assert(FAIL.sanitizeFailureDetail(0, null, 'localhost:7687') === 'Connection failed.', 'TSL3: empty after redaction on status 0');
});

test('TSL4: ui/vite.config.js aliases @tapestry/explorerFailure and includes it in build.commonjsOptions', () => {
  const vite = fs.readFileSync(VITE, 'utf8');
  assert(vite.includes("'@tapestry/explorerFailure'") && vite.includes('../src/lib/explorerFailure.js'), 'TSL4: vite alias present');
  assert(vite.includes('/src\\/lib\\/explorerFailure\\.js/'), 'TSL4: commonjsOptions include present');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-finish #3: Three-states lib tests${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail += 1;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
