'use strict';
/**
 * A stand-in for src/lib/neo4j-driver.js, for the stories that move queries from cypher-shell to the Bolt driver (story
 * security-auth-exposure #22, ADR security-auth-exposure/0010 Decision 10). Test-only. It goes in require.cache at the
 * helper's resolved path, so a call site that requires the helper when it calls it (Decision 9) reaches it, whenever it
 * was installed.
 *
 *   install({ rules, engine, marker })  puts the stand-in in require.cache, keeping what was there, and returns the api:
 *     setRules(rules)     the rules for the calls that follow
 *     setEngine(engine)   { state } to run statements on test/helpers/cypherEngine.js over that graph, or null
 *     takeCalls()         the calls recorded since the last take
 *     uninstall()         puts back what was in require.cache before
 *     module              the stand-in's exports, as a call site gets them
 *   failure(kind, { marker, cypher })  a Neo4jError of that kind, as the driver would give it
 *   KINDS               { kind: { code, reason } }, the failure kinds and the reason reasonOf gives each
 *
 * Its exports: runCypher, streamCypher and explainCypher (reads), writeCypher and writeStatements (writes), closeDriver
 * (recorded), toJS and wholeNumber (the real ones; wholeNumber since story security-auth-exposure #23), and getDriver,
 * which throws: a call site that reaches for the driver itself is outside ADR 0010.
 *
 * Each call is recorded as { fn, access, cypher, params, txConfig }, access being 'read' or 'write'. writeStatements is
 * one record, { fn, access: 'write', statements: [{ cypher, params }], txConfig, ran }, with rolledBack: true when it
 * failed; ran is how many of its statements ran. Parameters are copied as given.
 *
 * Rules, the first that matches answering: { fn, match, rows } (each value through toJS) or { fn, match, fail }, fn optional and match a pattern
 * (a RegExp, or a string read as one) tested against the query text. rows is a list, or a function of the call's
 * parameters that returns one (story #23: reads that share a query text and differ only in their parameters). fail is a kind (below) or an Error to throw. No
 * match answers no rows, or, with an engine, runs on the engine. In writeStatements each statement is matched in turn;
 * a failing one rejects the call, and the statements after it are not run.
 *
 * A read (runCypher, streamCypher) refuses a statement that writes, in every form, with a Neo4jError whose code is
 * Neo.ClientError.Statement.AccessMode, as Neo4j does in a READ session. explainCypher only plans, so it takes one.
 *
 * With an engine, a read runs on the graph; writeCypher and writeStatements run on a copy and save it only when every
 * statement succeeds and no relationship is left without its node (cypherEngine.danglingRels), as Neo4j's commit does.
 *
 * streamCypher records the txConfig it is given, its fourth argument (story security-auth-exposure #25).
 *
 * As a preload, for a script run in a child process (story #25, ADR 0010's amendment for it):
 *   node -r test/helpers/neo4jDriverStandIn.js <script>, with SDRIVER_SCENARIO naming a JSON file
 *   { rules, record, marker }. The rules are those install takes, `match` a pattern's source and `fail` a kind's name; a
 *   value { "$int": "<digits>" } in a row is read as a Neo4j integer. The calls are written to `record` when the process
 *   exits, a Neo4j integer parameter written as { "$int": "<digits>" }. The first call opens a timer that holds the
 *   event loop until closeDriver, as the driver's open connections hold it, so a script that never closes the driver
 *   never ends here either. closeDriver's record holds `exitCode`, process.exitCode when it was called (null when
 *   unset), so a case can tell whether the script set its exit code before closing. With `closeFails: true` in the
 *   scenario, closeDriver lets the loop go and then rejects with an Error whose message holds the marker and the host,
 *   as a failed close of the real driver could (the review of story #25, should-fix 3).
 *   With a `graph` in the scenario (story #26), a statement no rule answers runs on the Cypher engine over it, as with
 *   install's engine, and the graph the run leaves is written to `graphRecord` when the process exits.
 */

const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const HELPER = require.resolve(path.join(ROOT, 'src/lib/neo4j-driver.js'));
const neo4j = require(path.join(ROOT, 'node_modules/neo4j-driver'));
const E = require('./cypherEngine');

/** The failure kinds: each a driver error code, and the reason src/lib/answer-failure.js's reasonOf gives it. */
const KINDS = Object.freeze({
  'sign-in refused': { code: 'Neo.ClientError.Security.Unauthorized', reason: 'sign-in refused' },
  unreachable: { code: neo4j.error.SERVICE_UNAVAILABLE, reason: 'Neo4j unreachable' },
  'database error': { code: 'Neo.ClientError.Statement.SyntaxError', reason: 'database error' },
  'timed out': { code: 'Neo.ClientError.Transaction.TransactionTimedOutClientConfiguration', reason: 'timed out' },
});

const HOST = 'sdriver-host.invalid:7687';

/** A Neo4jError of a kind, whose message holds the marker, a host and port and the query text, as the driver's do. */
function failure(kind, { marker = 'no-marker', cypher = '' } = {}) {
  const k = KINDS[kind];
  if (!k) throw new Error(`neo4jDriverStandIn: no failure kind ${JSON.stringify(kind)}`);
  const err = new neo4j.Neo4jError(`${kind} at bolt://${HOST} (${marker}) running: ${cypher}`, k.code);
  err.gqlStatusDescription = `${marker} ${HOST}`;
  err.stack = `${err.stack}\n    at Connection.receive (/tmp/${marker}/node_modules/neo4j-driver-bolt-connection/lib/x.js:1:1)`;
  return err;
}

/** The real helper's toJS and wholeNumber, from a copy of the module loaded apart, so the require.cache entry is left as it was. */
function realHelper() {
  const saved = require.cache[HELPER];
  delete require.cache[HELPER];
  try {
    const { toJS, wholeNumber } = require(HELPER);
    return { toJS, wholeNumber };
  } finally {
    if (saved) require.cache[HELPER] = saved;
    else delete require.cache[HELPER];
  }
}

// The code Neo4j gives a write sent in a READ session; reasonOf reads it as a database error.
const ACCESS_MODE = 'Neo.ClientError.Statement.AccessMode';
const WRITE_WORD = /\b(CREATE|MERGE|SET|DELETE|REMOVE|DROP|FOREACH|LOAD\s+CSV)\b/i;

/** Whether a statement writes: the engine's parse, or for one it can't parse, a write keyword outside its strings. */
function writesIn(cypher) {
  const q = String(cypher);
  try {
    return E.parse(q).writes;
  } catch {
    return WRITE_WORD.test(q.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`]*`/g, "''"));
  }
}

const copyParams = (p) => (p && typeof p === 'object' && !Array.isArray(p) ? { ...p } : p);
const copyState = (s) => JSON.parse(JSON.stringify({ nodes: s.nodes || [], rels: s.rels || [], nextEid: s.nextEid }));

function install({ rules = [], engine = null, marker = `sd${crypto.randomBytes(6).toString('hex')}` } = {}) {
  const st = { rules, engine, calls: [] };
  const { toJS, wholeNumber } = realHelper();

  const ruleFor = (fn, cypher) => (st.rules || []).find((r) => (!r.fn || r.fn === fn) && new RegExp(r.match === undefined ? '' : r.match).test(String(cypher)));
  const thrown = (rule, cypher) => (rule.fail instanceof Error ? rule.fail : failure(rule.fail, { marker, cypher }));

  /** One statement: a rule's answer, the engine's, or no rows. `graph` is the state to run it on. */
  function answer(fn, cypher, params, graph, write) {
    const rule = ruleFor(fn, cypher);
    if (rule) {
      if (rule.fail !== undefined) throw thrown(rule, cypher);
      // As the real helper gives them: each value through toJS.
      const rows = typeof rule.rows === 'function' ? rule.rows(params || {}) : rule.rows;
      return (rows || []).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, toJS(v)])));
    }
    if (graph) return E.run(graph, cypher, params || {}, { write, atomic: !write }).rows;
    return [];
  }

  async function read(fn, cypher, params, txConfig) {
    st.calls.push({ fn, access: 'read', cypher, params: copyParams(params), txConfig });
    if (fn !== 'explainCypher' && writesIn(cypher)) {
      throw new neo4j.Neo4jError(`Writing in read access mode not allowed (the stand-in's read session): ${String(cypher).slice(0, 200)}`, ACCESS_MODE);
    }
    return answer(fn, cypher, params, st.engine && st.engine.state, false);
  }

  /** Statements in one transaction: on a copy of the engine's graph, saved only when all succeed. */
  async function transaction(fn, list, txConfig, record) {
    const graph = st.engine && st.engine.state ? copyState(st.engine.state) : null;
    const out = [];
    try {
      for (const { cypher, params } of list) {
        record.ran = (record.ran || 0) + 1;
        out.push(answer(fn, cypher, params, graph, true));
      }
      if (graph && E.danglingRels(graph).length) {
        throw new neo4j.Neo4jError('Cannot delete node, because it still has relationships (the stand-in\'s commit)', 'Neo.ClientError.Schema.ConstraintValidationFailed');
      }
    } catch (err) {
      record.rolledBack = true;
      throw err;
    }
    if (graph) Object.assign(st.engine.state, graph);
    return out;
  }

  const mod = {
    runCypher: (cypher, params = {}, txConfig) => read('runCypher', cypher, params, txConfig),
    async streamCypher(cypher, params = {}, onRecord, txConfig) {
      const rows = await read('streamCypher', cypher, params, txConfig);
      for (const r of rows) onRecord(r);
    },
    async explainCypher(cypher, params = {}) {
      await read('explainCypher', cypher, params, undefined);
      return { operatorType: 'ProduceResults', arguments: {}, children: [] };
    },
    async writeCypher(cypher, params = {}, txConfig) {
      const record = { fn: 'writeCypher', access: 'write', cypher, params: copyParams(params), txConfig };
      st.calls.push(record);
      const [rows] = await transaction('writeCypher', [{ cypher, params }], txConfig, record);
      delete record.ran;
      return rows;
    },
    async writeStatements(statements, txConfig) {
      const list = (statements || []).map((s) => ({ cypher: s.cypher, params: copyParams(s.params) }));
      const record = { fn: 'writeStatements', access: 'write', statements: list, txConfig, ran: 0 };
      st.calls.push(record);
      if (!list.length) return [];
      return transaction('writeStatements', list, txConfig, record);
    },
    async closeDriver() { st.calls.push({ fn: 'closeDriver' }); },
    getDriver() { throw new Error('the Neo4j driver stand-in has no driver: a call site reached for getDriver (ADR security-auth-exposure/0010 Decision 10)'); },
    toJS,
    wholeNumber,
  };

  const saved = require.cache[HELPER];
  require.cache[HELPER] = { id: HELPER, filename: HELPER, loaded: true, children: [], paths: [], exports: mod };

  return {
    module: mod,
    marker,
    setRules(r) { st.rules = r || []; },
    setEngine(e) { st.engine = e || null; },
    takeCalls() { const c = st.calls; st.calls = []; return c; },
    uninstall() {
      if (require.cache[HELPER] && require.cache[HELPER].exports === mod) {
        if (saved) require.cache[HELPER] = saved;
        else delete require.cache[HELPER];
      }
    },
  };
}

/** A JSON value with each { $int: '<digits>' } read as a Neo4j integer. */
function reviveInts(v) {
  if (Array.isArray(v)) return v.map(reviveInts);
  if (v && typeof v === 'object') {
    const keys = Object.keys(v);
    if (keys.length === 1 && keys[0] === '$int' && typeof v.$int === 'string') return neo4j.int(v.$int);
    return Object.fromEntries(keys.map((k) => [k, reviveInts(v[k])]));
  }
  return v;
}

/** A value as JSON can hold it, with a Neo4j integer as { $int: '<digits>' }. */
function writableInts(v) {
  if (neo4j.isInt(v)) return { $int: v.toString() };
  if (Array.isArray(v)) return v.map(writableInts);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).map((k) => [k, writableInts(v[k])]));
  return v;
}

module.exports = { install, failure, KINDS, HELPER, HOST, reviveInts, writableInts };

// As a preload: install from the scenario file the parent names, and hold the event loop while the driver is open.
if (process.env.SDRIVER_SCENARIO && require.main !== module) {
  const fs = require('fs');
  const scenario = JSON.parse(fs.readFileSync(process.env.SDRIVER_SCENARIO, 'utf8'));
  const rules = (scenario.rules || []).map((r) => ({ ...r, rows: r.rows === undefined ? undefined : reviveInts(r.rows) }));
  const api = install({ rules, marker: scenario.marker || undefined });
  const all = [];
  let held = null;
  for (const fn of ['runCypher', 'streamCypher', 'explainCypher', 'writeCypher', 'writeStatements']) {
    const real = api.module[fn];
    api.module[fn] = (...args) => {
      if (!held) held = setInterval(() => {}, 1 << 30);
      return real(...args);
    };
  }
  const realClose = api.module.closeDriver;
  const marker = scenario.marker || 'no-marker';
  api.module.closeDriver = async () => {
    await realClose();
    all.push(...api.takeCalls());
    all[all.length - 1].exitCode = process.exitCode === undefined ? null : process.exitCode;
    if (held) { clearInterval(held); held = null; }
    if (scenario.closeFails) throw new Error(`close failed at bolt://${HOST} (${marker})`);
  };
  process.on('exit', () => {
    all.push(...api.takeCalls());
    if (scenario.record) fs.writeFileSync(scenario.record, JSON.stringify(writableInts(all)));
  });
  if (scenario.graph) api.setEngine({ state: scenario.graph });
  if (scenario.graph && scenario.graphRecord) process.on('exit', () => fs.writeFileSync(scenario.graphRecord, JSON.stringify(scenario.graph)));
}
