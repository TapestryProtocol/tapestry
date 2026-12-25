'use strict';
/**
 * What the write path's suites share (story graph-operations-foundation #4, ADR graph-operations-foundation/0004):
 * the callers, a child environment with every service endpoint dead, a run of test/helpers/operationsHarness.js, a
 * graph seeded for test/helpers/graphFake.js, the suite runner every suite under test/operations/ exports, and the
 * sentence every no-assistant-key refusal of the graph operations ends with (story 97).
 *
 * The seeded graph holds this instance's relationship type concept, `39998:<TA>:relationship-type`, with the TA the
 * child environment sets (TA_PUBKEY), and its elements, each with its json tag as firmware makes them:
 *   - three of firmware's types: HAS_ELEMENT, REFERENCES and AUTHORS (each reserved, ADR Decision 6);
 *   - two an admin declared: CITES and DEPENDS_ON, one of them under a set below the concept's superset;
 *   - one whose json is an LMDB reference (`lmdb:<key>`), when the test gives it a store (lmdb: true): RELIES_ON;
 *   - one whose json doesn't parse (BROKEN's), and one whose json names no alias (NO_ALIAS's);
 * and these nodes, each with a tapestryKey and the shared label: A and B (concept-graph nodes), U (a NostrUser), and
 * G, an existing change entry, which no write may name.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { emptyState, readState, writeState } = require('./graphFake');

const ROOT = path.resolve(__dirname, '..', '..');
const HARNESS = path.join(ROOT, 'test/helpers/operationsHarness.js');
const NL = String.fromCharCode(10);
const OWNER = 'aa'.repeat(32);
const ADMIN = 'bb'.repeat(32);
const STRANGER = 'cc'.repeat(32);
const TA = 'dd'.repeat(32);
const DEAD = 'http://127.0.0.1:9';
const HANDLE = `39998:${TA}:relationship-type`;
const SPAWN = { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 };

const temps = [];
function tmp(prefix) { const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix)); temps.push(d); return d; }
function cleanup() { while (temps.length) { try { fs.rmSync(temps.pop(), { recursive: true, force: true }); } catch { /* best effort */ } } }

function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);

/**
 * The sentence every no-assistant-key refusal of the graph operations ends with (story 97 AC1). It is written out here,
 * not read from the source's constant, so a change to that constant fails the suites that hold the refusals whole.
 */
const MAKES_KEY = "The assistant key is made when an instance is set up: setup/create_nostr_identity.sh makes one when a container starts with none in secure storage, and node scripts/run-from-checkout.js up makes one for each run from a checkout. lifecycle status says when an instance has none.";
/** The install advice a no-assistant-key refusal never gives (story 97 AC4): the words of it that `text` holds, any case. */
function installAdviceIn(text) {
  const lower = String(text).toLowerCase();
  return ['seed-firmware', 'install it first', '/api/firmware/install'].filter((w) => lower.includes(w));
}

/**
 * An environment with the owner and the admin configured, the TA set, and every service endpoint dead. firmwareFolder
 * (story graph-operations-first-slice #93, ADR graph-operations-first-slice/0093 Decision 6) sets TAPESTRY_FIRMWARE_DIR:
 * 'empty' makes <dir>/no-firmware, an empty folder, and a path is that path; left out, the variable is as it was.
 */
function childEnv(dir, { firmwareFolder } = {}) {
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  fs.writeFileSync(conf, [
    `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"`,
    'export NEO4J_URI="bolt://127.0.0.1:9"',
    'export REDIS_HOST="127.0.0.1"',
    'export REDIS_PORT="9"',
  ].join(NL) + NL);
  fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [ADMIN] }));
  const env = {
    ...process.env,
    BRAINSTORM_CONF_PATH: conf,
    TAPESTRY_SETTINGS_PATH: settings,
    BRAINSTORM_BASE_DIR: dir,
    TAPESTRY_LMDB_PATH: path.join(dir, 'lmdb'),
    TAPESTRY_BACKUPS_DIR: path.join(dir, 'backups'),
    BRAINSTORM_BASE_URL: DEAD,
    TAPESTRY_BASE: DEAD,
    MEILI_URL_HOST: DEAD,
    TA_PUBKEY: TA,
    // Every service endpoint dead here as well as in the conf, so nothing can fall back to a live instance's.
    NEO4J_URI: 'bolt://127.0.0.1:9',
    REDIS_HOST: '127.0.0.1',
    REDIS_PORT: '9',
    HOME: dir,
  };
  delete env.TASK_QUEUE_ENABLED;
  if (firmwareFolder === 'empty') {
    const none = path.join(dir, 'no-firmware');
    fs.mkdirSync(none, { recursive: true });
    env.TAPESTRY_FIRMWARE_DIR = none;
  } else if (typeof firmwareFolder === 'string' && firmwareFolder) {
    env.TAPESTRY_FIRMWARE_DIR = firmwareFolder;
  }
  return env;
}

/**
 * Every LMDB store under a run's folder but the one childEnv gives it, the folder <dir>/lmdb, relative to dir, at any
 * depth, sorted: each folder that holds a data.mdb ('.' for dir itself), and each file X with a file X-lock beside it,
 * the pair lmdb keeps for a path with an extension, whatever the extension. A run's home folder is dir too, so the
 * store's old default place, $HOME/.tapestry/lmdb, is one of those looked at. It lists names only, follows no link, and
 * throws for a dir that isn't there (ADR test-suite-hermeticity/0004 Decision 1, Amendments 1.4 and 2.1).
 */
function strayStores(dir) {
  const found = [];
  const walk = (folder) => {
    const entries = fs.readdirSync(folder, { withFileTypes: true });
    const rel = path.relative(dir, folder);
    if (rel !== 'lmdb' && entries.some((e) => e.isFile() && e.name === 'data.mdb')) found.push(rel || '.');
    const files = new Set(entries.filter((e) => e.isFile()).map((e) => e.name));
    for (const e of entries) {
      if (e.isFile() && files.has(`${e.name}-lock`)) found.push(path.join(rel, e.name));
      if (e.isDirectory()) walk(path.join(folder, e.name));
    }
  };
  walk(dir);
  return found.sort();
}

/**
 * Run the harness on `spec` in a child process; { child, data, dir }.
 *
 * Story tapestry-explorer-change #20 (ADR tapestry-explorer-change/0020 Decisions 1 and 2, Consequences): every run
 * preloads test/helpers/refreshFromGraphStub.js first, so a write whose afterCommit refreshes the stored Tapestry JSON
 * (update-node, create-element, add-to-concept) meets a stand-in for src/lib/tapestry-derive.js's refreshFromGraph,
 * which reads through neo4j-driver and the LMDB, never the graph fake. It answers spec.refreshStub's outcome, 'refreshed'
 * by default, and records each call in the result's runs.refreshFromGraph. spec.refreshStub 'real' leaves it out.
 *
 * Every run has two time limits. The harness's own timer, spec.timeoutMs or INNER_MS, ends a run that waits, and writes
 * what it has. The child's, which stops a run that keeps the process busy, is `timeout` when the call gives one, and
 * otherwise OUTER_MS, or MARGIN_MS above the harness's own when that is later. spawnSync reads 0 as no limit, so only a
 * number above 0 counts as given.
 */
const INNER_MS = 100000;
const OUTER_MS = 120000;
const MARGIN_MS = 20000;
const msGiven = (v) => (Number.isFinite(v) && v > 0 ? v : null);
const REFRESH_STUB = path.join(ROOT, 'test/helpers/refreshFromGraphStub.js');
function runHarness(spec, { dir = tmp('graph-ops-'), env = null, timeout = null, killSignal = 'SIGTERM' } = {}) {
  const specFile = path.join(dir, 'spec.json');
  const outFile = path.join(dir, 'out.json');
  const preload = spec.refreshStub === 'real' ? spec.preload : [REFRESH_STUB, ...(Array.isArray(spec.preload) ? spec.preload : [])];
  const innerTimeout = msGiven(spec.timeoutMs) || INNER_MS;
  const outerTimeout = msGiven(timeout) || Math.max(OUTER_MS, innerTimeout + MARGIN_MS);
  fs.writeFileSync(specFile, JSON.stringify({ owner: OWNER, admin: ADMIN, stranger: STRANGER, ...spec, timeoutMs: innerTimeout, ...(preload ? { preload } : {}) }));
  const child = spawnSync(process.execPath, [HARNESS, specFile, outFile], { ...SPAWN, cwd: ROOT, env: env || childEnv(dir), timeout: outerTimeout, killSignal });
  let data = null;
  try { data = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported by the caller */ }
  return { child, data, dir };
}

/**
 * What the harness answered: its scenarios' requests by id, its commands by id, the spy's record and its own error,
 * if it stopped partway. `req(id)` and `cmd(id)` throw, naming that error, when the one asked for never ran.
 */
function answered(r) {
  const timedOut = r.child && r.child.error && r.child.error.code === 'ETIMEDOUT';
  const tail = (r.child && r.child.stderr ? r.child.stderr : '').split(NL).slice(-8).join(' | ');
  assert(r.data, timedOut
    ? `the harness timed out (${r.child.error.message || 'ETIMEDOUT'}): ${tail}`
    : `the harness wrote no result${r.child && r.child.error ? ` (${r.child.error.message || r.child.error.code})` : ''}: ${tail}`);
  const requests = {};
  const cli = {};
  for (const s of r.data.scenarios || []) {
    for (const q of s.requests) requests[q.id] = q;
    for (const c of s.cli) cli[c.id] = c;
  }
  const error = r.data.error || null;
  const req = (id) => { assert(requests[id], `request ${id} never ran${error ? `: the harness stopped: ${error}` : ''}`); return requests[id]; };
  const cmd = (id) => { assert(cli[id], `command ${id} never ran${error ? `: the harness stopped: ${error}` : ''}`); return cli[id]; };
  return { requests, cli, spy: r.data.spy || null, error, req, cmd };
}

// ── a seeded graph ──
const key = () => crypto.randomUUID();

/**
 * A state for test/helpers/graphFake.js, with the relationship type concept and the nodes above.
 * @returns {{ state, keys: { A, B, U, G }, file: (dir) => string }}
 */
function seedGraph({ lmdbKey = null, extraDeclared = [], noConcept = false } = {}) {
  const s = emptyState();
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props }; s.nodes.push(n); return n; };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const element = (holder, { slug, name, alias, category = 'custom', json }) => {
    const e = add(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: `39999:${TA}:${slug.toLowerCase()}`, name, slug, tapestryKey: key() });
    const value = json !== undefined ? json : JSON.stringify({
      word: { slug, name, wordTypes: ['word', 'relationshipType'] },
      relationshipType: { slug, alias, name, category, nodeFromType: 'node', nodeToType: 'node' },
    });
    const tag = add(['NostrEventTag'], { type: 'json', value });
    link(e, 'HAS_TAG', tag);
    link(holder, 'HAS_ELEMENT', e);
    return e;
  };
  if (!noConcept) {
    const header = add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: HANDLE, name: 'relationship type', tapestryKey: key() });
    const superset = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:relationship-type-superset`, name: 'relationship types', tapestryKey: key() });
    link(header, 'IS_THE_CONCEPT_FOR', superset);
    const custom = add(['Set', 'TapestryNode'], { uuid: `39999:${TA}:custom-relationship-types`, name: 'custom relationship types', tapestryKey: key() });
    link(superset, 'IS_A_SUPERSET_OF', custom);
    element(superset, { slug: 'CLASS_THREAD_TERMINATION', name: 'class thread termination', alias: 'HAS_ELEMENT', category: 'classThread' });
    element(superset, { slug: 'REFERENCES', name: 'references', alias: 'REFERENCES', category: 'nostr' });
    element(superset, { slug: 'AUTHORS', name: 'authors', alias: 'AUTHORS', category: 'nostr' });
    element(superset, { slug: 'CITES', name: 'cites', alias: 'CITES' });
    element(custom, { slug: 'DEPENDS_ON', name: 'depends on', alias: 'DEPENDS_ON' });
    element(superset, { slug: 'BROKEN', name: 'broken', alias: 'BROKEN', json: '{"relationshipType": {"alias": "BROK' });
    element(superset, { slug: 'NO_ALIAS', name: 'no alias', alias: 'NO_ALIAS', json: JSON.stringify({ word: { slug: 'NO_ALIAS', name: 'no alias' }, relationshipType: { slug: 'NO_ALIAS', name: 'no alias' } }) });
    if (lmdbKey) element(superset, { slug: 'RELIES_ON', name: 'relies on', alias: 'RELIES_ON', json: `lmdb:${lmdbKey}` });
    for (const d of extraDeclared) element(superset, d);
  }
  const A = add(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: `39999:${TA}:node-a`, name: 'node a', tapestryKey: key() });
  const B = add(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: `39999:${TA}:node-b`, name: 'node b', tapestryKey: key() });
  const U = add(['NostrUser', 'TapestryNode'], { pubkey: 'ee'.repeat(32), tapestryKey: key() });
  const G = add(['GraphChange', 'TapestryNode'], {
    tapestryKey: key(), at: '2026-01-01T00:00:00.000Z', byRole: 'owner', byPubkey: OWNER, operation: 'graph add-relationship',
    keys: [], changes: '[]',
  });
  const keys = { A: A.props.tapestryKey, B: B.props.tapestryKey, U: U.props.tapestryKey, G: G.props.tapestryKey };
  return {
    state: s,
    keys,
    /** Write the state to <dir>/graph.json and return its path. */
    file(dir) { const f = path.join(dir, 'graph.json'); writeState(f, s); return f; },
  };
}

/** The relationships of `type` in a state, as { from, to } by tapestryKey. */
function relsOf(s, type) {
  const keyOf = (eid) => (s.nodes.find((n) => n.eid === eid) || { props: {} }).props.tapestryKey;
  return s.rels.filter((r) => r.type === type).map((r) => ({ from: keyOf(r.from), to: keyOf(r.to) }));
}
/** The change entries in a state, newest last as they were made, with `changes` parsed. */
function entriesOf(s) {
  return s.nodes.filter((n) => n.labels.includes('GraphChange')).map((n) => {
    let changes = n.props.changes;
    try { changes = JSON.parse(n.props.changes); } catch { /* left as it is */ }
    return { labels: n.labels, ...n.props, changes };
  });
}

// ── reading source (story graph-operations-first-slice #93's source checks) ──
const REGEX_AFTER_WORD = new Set(['return', 'typeof', 'case', 'in', 'of', 'instanceof', 'new', 'delete', 'void', 'throw', 'else', 'do', 'yield', 'await']);
/**
 * JavaScript source with its comments taken out and every line kept, so a line number still names the same line: a
 * block comment leaves its line breaks. Strings, template literals (with what their ${…} hold read as code) and regular
 * expression literals are kept as they are, so a // or a quote inside one isn't taken for a comment or a string.
 */
function stripComments(src) {
  let i = 0;
  let out = '';
  const n = src.length;
  const regexAllowed = () => {
    const t = out.replace(/\s+$/, '');
    if (!t) return true;
    const ch = t[t.length - 1];
    if (/[\w$]/.test(ch)) { const m = t.match(/[A-Za-z_$][\w$]*$/); return !!m && REGEX_AFTER_WORD.has(m[0]); }
    return ch !== ')' && ch !== ']';
  };
  function template() {
    while (i < n) {
      const c = src[i];
      if (c === '\\') { out += src.slice(i, i + 2); i += 2; continue; }
      if (c === '`') { out += c; i++; return; }
      if (c === '$' && src[i + 1] === '{') { out += '${'; i += 2; code(true); if (i < n) { out += '}'; i++; } continue; }
      out += c; i++;
    }
  }
  function code(inBraces) {
    let depth = 0;
    while (i < n) {
      const c = src[i];
      const d = src[i + 1];
      if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); const end = e < 0 ? n : e + 2; out += src.slice(i, end).replace(/[^\n]/g, ''); i = end; continue; }
      if (c === "'" || c === '"') { let j = i + 1; while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') j++; j++; } out += src.slice(i, j + 1); i = j + 1; continue; }
      if (c === '`') { out += c; i++; template(); continue; }
      if (c === '/' && regexAllowed()) {
        let j = i + 1;
        let inClass = false;
        while (j < n && src[j] !== '\n') {
          if (src[j] === '\\') { j += 2; continue; }
          if (src[j] === '[') inClass = true;
          else if (src[j] === ']') inClass = false;
          else if (src[j] === '/' && !inClass) break;
          j++;
        }
        j++;
        while (j < n && /[a-z]/i.test(src[j])) j++;
        out += src.slice(i, j); i = j; continue;
      }
      if (inBraces) { if (c === '{') depth++; else if (c === '}') { if (depth === 0) return; depth--; } }
      out += c; i++;
    }
  }
  code(false);
  return out;
}
/**
 * For each match of `pattern` in `text` (comments stripped first by the caller), the name of the function it is inside,
 * or null: inside is between the line `function <name>(` (or `async function <name>(`) and the next line that starts
 * with `function ` or `async function `. → the names, one per match, in order.
 */
function functionsHolding(text, pattern) {
  const re = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
  const out = [];
  let current = null;
  for (const line of text.split('\n')) {
    const m = line.match(/^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/);
    if (m) current = m[1];
    else if (/^(?:async\s+)?function\b/.test(line)) current = null;
    for (const _ of line.matchAll(re)) out.push(current); // eslint-disable-line no-unused-vars
  }
  return out;
}

/** The suite runner every suite under test/operations/ exports (ADR graph-operations-foundation/0001 Decision 12). */
function makeSuite(title) {
  const tests = [];
  function test(name, fn) { tests.push([name, fn]); }
  async function run() {
    console.log(`${NL}=== ${title} ===`);
    let pass = 0, fail = 0, skipped = 0;
    const failures = [];
    for (const [name, fn] of tests) {
      try {
        const r = await fn();
        if (r === 'skip') { console.log(`  SKIP  ${name}`); skipped++; } else { console.log(`  PASS  ${name}`); pass++; }
      } catch (err) {
        console.log(`  FAIL  ${name}${NL}        ${err.message}`);
        failures.push({ name, message: err.message });
        fail++;
      }
    }
    cleanup();
    console.log(`${NL}${title}: ${pass} passed, ${fail} failed, ${skipped} skipped`);
    return { pass, fail, failures, skipped };
  }
  return { test, run };
}

module.exports = {
  ROOT, NL, OWNER, ADMIN, STRANGER, TA, HANDLE, DEAD,
  MAKES_KEY, installAdviceIn,
  tmp, assert, show, childEnv, strayStores, stripComments, functionsHolding, runHarness, answered, seedGraph, relsOf, entriesOf, readState, makeSuite,
};
