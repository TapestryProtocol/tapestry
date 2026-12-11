'use strict';
/**
 * The migrations lifecycle migrate can run — ADR graph-operations-foundation/0003 Decisions 3, 4 and 5, with Decision
 * 4's check for shared keys as ADR graph-operations-foundation/0009 amends it. A helper of the lifecycle operations.
 *
 * Each entry is { name, summary, requires, plan(system), apply(plan, system, progress, run) }:
 *   plan     only reads; resolves { applied, changes, needsBackup, details }
 *   apply    makes the changes and resolves the migration's report; run is { runId, by, byRole }, the run that holds
 *            the lifecycle lock (story graph-operations-first-slice #110, ADR graph-operations-first-slice/0110
 *            Decision 8)
 *   progress(fields) writes { stage, … } into the run's file, so status can show a running migration
 *
 * Whether a migration is applied is read from the graph each time, never recorded (Sub-decision 2), so a restore of a
 * graph from before a migration reads as not migrated. A later migration is a new entry here, with no change to the
 * operation. Nothing is required at load.
 */

const { LABEL, KEY_RULE, UUID_INDEX } = require('../../../lib/tapestry-key-cypher');

const MAX_PASSES = 3;
const KEYS_BATCH = 10000;
const RELABEL_BATCH = 1000;
const INDEX_POLL_MS = 2000;
const INDEX_WAIT_MS = 30 * 60 * 1000;
const SHARED_LIMIT = 100;
const SHARED_NODES = 10;
const HASHES_MIN = 1024;      // the smallest the check's array of key hashes starts at (ADR 0009 Decision 1)
const HASHES_SLACK = 1.01;    // room in it for keys made while the check reads, before it has to grow
const ADDRESSES_SHOWN = 20;

const num = (rows, key) => {
  const row = (rows && rows[0]) || {};
  const v = key in row ? row[key] : Object.values(row)[0];
  return Number(v) || 0;
};
const read = (system, q, params) => system.cypher(q, params || {});
const write = (system, q, params) => system.cypher(q, params || {}, { write: true });

// ── The schema (Decision 1) ──────────────────────────────────────────────────────────────────────────────────────

/** Whether the rule and the index are in place, by their definitions, and whether each is online. */
async function readSchema(system) {
  const constraints = await read(system, `SHOW CONSTRAINTS WHERE name = '${KEY_RULE}'`);
  const indexes = await read(system, `SHOW INDEXES WHERE name IN ['${KEY_RULE}', '${UUID_INDEX}']`);
  const on = (row, label, prop) => row && [].concat(row.labelsOrTypes || []).join() === label && [].concat(row.properties || []).join() === prop;
  const rule = constraints.find((c) => c.name === KEY_RULE);
  const ruleIndex = indexes.find((i) => i.name === KEY_RULE);
  const uuidIndex = indexes.find((i) => i.name === UUID_INDEX);
  const rulePresent = !!rule && /UNIQUENESS/i.test(String(rule.type)) && on(rule, LABEL, 'tapestryKey');
  const indexPresent = !!uuidIndex && on(uuidIndex, LABEL, 'uuid');
  return {
    rulePresent,
    indexPresent,
    // A rule or index of the same name with another definition: CREATE … IF NOT EXISTS would change nothing.
    taken: { rule: (!!rule && !rulePresent) || (!rule && !!ruleIndex), index: !!uuidIndex && !indexPresent },
    rule: rulePresent && !!ruleIndex && ruleIndex.state === 'ONLINE',
    index: indexPresent && uuidIndex.state === 'ONLINE',
    states: { rule: ruleIndex ? ruleIndex.state : null, index: uuidIndex ? uuidIndex.state : null },
  };
}

// ── Counting keys (Decisions 4 and 7) ────────────────────────────────────────────────────────────────────────────

/** The whole graph's counts: nodes, nodes with the label, nodes with no key ('{}' is none), and nulls alone. */
async function countKeys(system) {
  const nodes = num(await read(system, 'MATCH (n) RETURN count(n) AS nodes'), 'nodes');
  const withLabel = num(await read(system, `MATCH (n:${LABEL}) RETURN count(n) AS withLabel`), 'withLabel');
  const withoutKey = num(await read(system, "MATCH (n) WHERE n.tapestryKey IS NULL OR n.tapestryKey = '{}' RETURN count(n) AS withoutKey"), 'withoutKey');
  return { nodes, withLabel, withoutKey };
}

/** What a pass leaves: nodes with no key, and nodes with no label other than those whose key is skipped. */
async function leftToDo(system, skip) {
  const withoutKey = num(await read(system, "MATCH (n) WHERE n.tapestryKey IS NULL OR n.tapestryKey = '{}' RETURN count(n) AS withoutKey"), 'withoutKey');
  const withoutLabel = num(await read(system, `MATCH (n) WHERE NOT n:${LABEL} AND NOT coalesce(n.tapestryKey, '') IN $skip RETURN count(n) AS withoutLabel`, { skip }), 'withoutLabel');
  return { withoutKey, withoutLabel };
}

/** A key as Neo4j compares it: a string is its text, any other value carries its type, so 1 and '1' are two keys. */
const keyText = (value) => (typeof value === 'string' ? value : `\u0000${typeof value}:${JSON.stringify(value)}`);

/**
 * A 53-bit hash of a key, exact in a JavaScript number (ADR 0009 Decision 5): cyrb53 (public domain, bryc), two 32-bit
 * lanes multiplied in per character and mixed at the end, over the key's keyText.
 */
function keyHash(value) {
  const s = keyText(value);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/**
 * Keys held by more than one node, at most 100 of them in key order, each with how many nodes hold it and up to ten of
 * their element ids (ADR 0009, amending ADR 0003 Decision 4). Nothing is grouped in Cypher, so neither Neo4j nor the
 * driver ever holds the keys at once: the first read streams the keys in scope through cypherEach, and this process
 * keeps a 53-bit hash of each, 8 bytes a key, in an array sized from `expected`. Hashes equal to a neighbour once
 * sorted are candidates. Only when there is a candidate, or a held key, does a second streamed read, of every key
 * with its node, confirm them by the key itself, dropping two keys that merely hash alike. With the rule in place, the
 * labelled keys are unique already, so the first read covers only unlabelled nodes, each checked against the rule's
 * index (`held`). Then status pays for the second read on every call while a key stays shared: a read of every key,
 * about 5 s at four million (ADR 0009, corrected at Review round 1).
 */
async function sharedKeys(system, ruleInPlace, expected = 0) {
  let hashes = new Float64Array(Math.max(HASHES_MIN, Math.ceil(expected * HASHES_SLACK)));
  let n = 0;
  const held = new Set();
  const first = ruleInPlace
    ? `MATCH (n) WHERE NOT n:${LABEL} AND n.tapestryKey IS NOT NULL AND n.tapestryKey <> '{}'
       RETURN n.tapestryKey AS k, EXISTS { MATCH (m:${LABEL} {tapestryKey: n.tapestryKey}) } AS held`
    : "MATCH (n) WHERE n.tapestryKey IS NOT NULL AND n.tapestryKey <> '{}' RETURN n.tapestryKey AS k";
  await system.cypherEach(first, {}, (row) => {
    if (n === hashes.length) {
      const grown = new Float64Array(hashes.length * 2);
      grown.set(hashes);
      hashes = grown;
    }
    hashes[n++] = keyHash(row.k);
    if (row.held === true) held.add(keyText(row.k));
  });
  const candidates = new Set();
  {
    const sorted = hashes.subarray(0, n).sort();
    for (let i = 1; i < n; i++) if (sorted[i] === sorted[i - 1]) candidates.add(sorted[i]);
  }
  hashes = null; // the array can go before the second read
  if (!candidates.size && !held.size) return [];

  const found = new Map();
  await system.cypherEach("MATCH (n) WHERE n.tapestryKey IS NOT NULL AND n.tapestryKey <> '{}' RETURN n.tapestryKey AS k, elementId(n) AS id", {}, (row) => {
    const text = keyText(row.k);
    if (!held.has(text) && !(candidates.size && candidates.has(keyHash(row.k)))) return;
    let entry = found.get(text);
    if (!entry) {
      entry = { key: String(row.k), count: 0, nodes: [] };
      found.set(text, entry);
    }
    entry.count++;
    if (entry.nodes.length < SHARED_NODES) entry.nodes.push(String(row.id));
  });
  return [...found.entries()]
    .filter(([, entry]) => entry.count > 1)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .slice(0, SHARED_LIMIT)
    .map(([, entry]) => entry);
}

/** The counts status shows (Decision 7), from a tapestry-keys plan: the whole graph's keys, and the rule and index. */
function keyCountsOf(plan) {
  const { before, schema } = plan.details;
  return { nodes: before.nodes, withLabel: before.withLabel, withoutKey: before.withoutKey, rule: schema.rule, index: schema.index };
}

// ── tapestry-keys (Decision 4) ───────────────────────────────────────────────────────────────────────────────────

/**
 * Reads the counts and the schema. Applied needs the rule, so with no rule the whole-graph search for shared keys
 * can't change the answer: it runs only for `apply` ({ full: true }), once, or when the rule is in place, when it
 * reads only the unlabelled nodes, and every key once more while one is shared (sharedKeys). The '{}' count is
 * apply's too.
 */
async function planKeys(system, { full = false } = {}) {
  const counts = await countKeys(system);
  const schema = await readSchema(system);
  // How many keys the check's first read will see, to size its array: the unlabelled nodes with the rule, else every key.
  const expected = schema.rule ? counts.nodes - counts.withLabel : counts.nodes - counts.withoutKey;
  const shared = full || schema.rule ? await sharedKeys(system, schema.rule, expected) : null;
  // The '{}' keys, counted by themselves: a difference of two counts taken moments apart counts the keys the
  // pipeline gives in between (live check, finding 5).
  const placeholders = full ? num(await read(system, "MATCH (n) WHERE n.tapestryKey = '{}' RETURN count(n) AS placeholders"), 'placeholders') : null;
  const withoutLabel = counts.nodes - counts.withLabel;
  const applied = counts.withoutKey === 0 && withoutLabel === 0 && schema.rule && schema.index && !!shared && shared.length === 0;
  return {
    applied,
    needsBackup: counts.withoutKey > 0 || withoutLabel > 0,
    changes: {
      keys: counts.withoutKey,
      labels: withoutLabel,
      placeholders,
      rule: !schema.rule,
      index: !schema.index,
    },
    details: { before: counts, schema, sharedKeys: shared },
  };
}

/**
 * One pass: the label and a key where either is missing, never replacing a real key; '{}' gives way to a key, and its
 * cache stamp goes with it. A key in `skip` (shared, with the rule in place) is left alone, so no batch fails on it.
 * The two FOREACHes set the key in a clause of its own, after the stamp is read against the old key.
 */
async function runKeysPass(system, skip) {
  const rows = await write(system, `CALL apoc.periodic.iterate(
    "MATCH (n) WHERE (NOT n:${LABEL} OR n.tapestryKey IS NULL OR n.tapestryKey = '{}') AND NOT coalesce(n.tapestryKey, '') IN $skip RETURN n",
    "SET n:${LABEL}
     FOREACH (_ IN CASE WHEN n.tapestryKey = '{}' THEN [1] ELSE [] END | REMOVE n.tapestryJsonUpdatedAt)
     FOREACH (_ IN CASE WHEN n.tapestryKey IS NULL OR n.tapestryKey = '{}' THEN [1] ELSE [] END | SET n.tapestryKey = randomUUID())",
    {batchSize: ${KEYS_BATCH}, parallel: false, retries: 3, params: {skip: $skip}})
    YIELD batches, total, committedOperations, failedOperations, failedBatches, retries, errorMessages
    RETURN batches, total, committedOperations, failedOperations, failedBatches, retries, errorMessages`, { skip });
  const r = (rows && rows[0]) || {};
  return {
    failedBatches: Number(r.failedBatches) || 0,
    retries: Number(r.retries) || 0,
    failedOperations: Number(r.failedOperations) || 0,
    errors: Object.keys(r.errorMessages || {}).slice(0, 3),
  };
}

/** Make the rule and the index, then wait until both are online (Decision 4 step 2). */
async function addSchema(system, schema, progress) {
  const taken = [schema.taken.rule && KEY_RULE, schema.taken.index && UUID_INDEX].filter(Boolean);
  if (taken.length) {
    throw new Error(`${taken.join(' and ')} already name${taken.length === 1 ? 's' : ''} a rule or index with another definition, so it can't be added; every key was given. Drop it (DROP CONSTRAINT or DROP INDEX) and run tapestry-keys again`);
  }
  if (!schema.rulePresent) await write(system, `CREATE CONSTRAINT ${KEY_RULE} IF NOT EXISTS FOR (n:${LABEL}) REQUIRE n.tapestryKey IS UNIQUE`);
  if (!schema.indexPresent) await write(system, `CREATE INDEX ${UUID_INDEX} IF NOT EXISTS FOR (n:${LABEL}) ON (n.uuid)`);
  const start = Date.now();
  for (;;) {
    const now = await readSchema(system);
    if (now.rule && now.index) return now;
    if (Date.now() - start > INDEX_WAIT_MS) {
      throw new Error(`the rule ${KEY_RULE} and the index ${UUID_INDEX} weren't online within ${INDEX_WAIT_MS / 60000} minutes (now ${now.states.rule || 'missing'} and ${now.states.index || 'missing'}); every key was given, and running tapestry-keys again waits for them`);
    }
    progress({ stage: 'indexing', rule: now.states.rule, index: now.states.index });
    await system.sleep(INDEX_POLL_MS);
  }
}

async function applyKeys(plan, system, progress) {
  const { before, schema, sharedKeys: shared } = plan.details;
  const skip = schema.rule ? shared.map((s) => s.key) : [];
  let left = await leftToDo(system, skip);
  const start = left;
  let passes = 0;
  let failedBatches = 0;
  let retries = 0;
  const errors = [];
  while ((left.withoutKey > 0 || left.withoutLabel > 0) && passes < MAX_PASSES) {
    passes++;
    progress({ stage: 'keys', pass: passes, withoutKey: left.withoutKey, withoutLabel: left.withoutLabel });
    const r = await runKeysPass(system, skip);
    failedBatches += r.failedBatches;
    retries += r.retries;
    for (const e of r.errors) if (errors.length < 3 && !errors.includes(e)) errors.push(e);
    left = await leftToDo(system, skip);
  }

  let rule = schema.rule ? 'already-there' : 'left-out';
  let index = schema.index ? 'already-there' : 'left-out';
  if (!shared.length && !(schema.rule && schema.index)) {
    progress({ stage: 'indexing' });
    await addSchema(system, schema, progress);
    if (!schema.rule) rule = 'added';
    if (!schema.index) index = 'added';
  }
  const after = await countKeys(system);
  // keysGiven and labelsGiven: what was left when the passes began, less what is left at the end. A node made without
  // a key while it ran (a writer still on the old code) and keyed by a later pass doesn't add to them.
  const report = {
    before,
    after,
    keysGiven: Math.max(0, start.withoutKey - left.withoutKey),
    labelsGiven: Math.max(0, start.withoutLabel - left.withoutLabel),
    placeholdersReplaced: plan.changes.placeholders,
    passes,
    failedBatches,
    retries,
    rule,
    index,
    sharedKeys: shared,
  };
  if (errors.length) report.errors = errors;
  return report;
}

/** The answer's words for a tapestry-keys report. */
function describeKeys(report) {
  const words = [`Gave ${report.keysGiven} node${report.keysGiven === 1 ? '' : 's'} a tapestryKey and ${report.labelsGiven} the label ${LABEL}, in ${report.passes} pass${report.passes === 1 ? '' : 'es'}.`];
  if (report.placeholdersReplaced) words.push(`${report.placeholdersReplaced} of those keys replaced the '{}' placeholder.`);
  if (report.after.withoutKey) words.push(`${report.after.withoutKey} node${report.after.withoutKey === 1 ? ' still has' : 's still have'} no key (made while it ran); running it again keys them.`);
  if (report.failedBatches) {
    const n = report.failedBatches;
    words.push(`${n} batch${n === 1 ? '' : 'es'} failed${report.after.withoutKey ? '' : ` and ${n === 1 ? 'was' : 'were'} picked up by a later pass`}.`);
  }
  if (report.retries) words.push(`APOC retried ${report.retries} batch${report.retries === 1 ? '' : 'es'} (a lock held by a writer, most often).`);
  if (report.sharedKeys.length) {
    const list = report.sharedKeys.slice(0, 5).map((s) => `${s.key} (${s.count} nodes: ${s.nodes.join(', ')})`).join('; ');
    const more = report.sharedKeys.length > 5 ? `; and ${report.sharedKeys.length - 5} more` : '';
    const rule = report.rule === 'already-there'
      ? `the uniqueness rule ${KEY_RULE} was already in place, so those nodes were left without the label ${LABEL}`
      : report.index === 'already-there'
        ? `the uniqueness rule ${KEY_RULE} was left out (the index ${UUID_INDEX} is already there)`
        : `the uniqueness rule ${KEY_RULE} and the index ${UUID_INDEX} were left out`;
    words.push(`Some keys are held by more than one node, so none of them was changed and ${rule}, for the owner to decide: ${list}${more}.`);
  } else {
    const said = { added: 'added', 'already-there': 'already there' };
    words.push(`The uniqueness rule ${KEY_RULE} is ${said[report.rule] || report.rule} and the index ${UUID_INDEX} ${said[report.index] || report.index}, both online.`);
  }
  return words.join(' ');
}

// ── event-less-nodes (Decision 5) ────────────────────────────────────────────────────────────────────────────────

// Decision 5's nodes. Applied is read over all of them; the pass takes only those that also carry TapestryNode, so no
// node is left with neither label (round 1, deviation 1). Before tapestry-keys, then, some remain and it isn't applied.
const EVENT_LESS_ALL = 'MATCH (n:NostrEvent) WHERE n.id IS NULL AND (n)-[:HAS_TAG]->()';
const EVENT_LESS = `MATCH (n:NostrEvent) WHERE n.id IS NULL AND n:${LABEL} AND (n)-[:HAS_TAG]->()`;

async function planEventLess(system) {
  const all = num(await read(system, `${EVENT_LESS_ALL} RETURN count(n) AS eventLess`), 'eventLess');
  const count = all ? num(await read(system, `${EVENT_LESS} RETURN count(n) AS eventLess`), 'eventLess') : 0;
  return { applied: all === 0, needsBackup: count > 0, changes: { relabel: count, withoutLabel: all - count }, details: { count } };
}

async function applyEventLess(plan, system, progress) {
  const addresses = (await read(system, `${EVENT_LESS} RETURN n.uuid AS uuid ORDER BY uuid LIMIT ${ADDRESSES_SHOWN}`)).map((r) => r.uuid);
  progress({ stage: 'relabel', nodes: plan.details.count });
  const rows = await write(system, `CALL apoc.periodic.iterate(
    "${EVENT_LESS} RETURN n",
    "REMOVE n:NostrEvent",
    {batchSize: ${RELABEL_BATCH}, parallel: false, retries: 3})
    YIELD batches, total, committedOperations, failedOperations, failedBatches, errorMessages
    RETURN batches, total, committedOperations, failedOperations, failedBatches, errorMessages`);
  const r = (rows && rows[0]) || {};
  const report = { relabelled: Number(r.committedOperations) || 0, addresses };
  if (Number(r.failedOperations)) report.failed = Number(r.failedOperations);
  return report;
}

function describeEventLess(report) {
  const n = report.relabelled;
  const words = [`Took the label NostrEvent off ${n} event-less node${n === 1 ? '' : 's'} (sets made with no event); each keeps its key, its other labels and its fields, and an event published for it later gives the label back.`];
  if (report.failed) words.push(`${report.failed} could not be changed; running it again picks them up.`);
  return words.join(' ');
}

// ── installed-firmware-list (ADR graph-operations-first-slice/0110 Decision 8) ─────────────────────────────────────

/**
 * The version of the firmware the instance carries, or null when it carries none: read through src/api/firmware/carried.js,
 * the one file that reads the carried folder outside the install (story graph-operations-first-slice #96).
 */
function carriedVersion() {
  try {
    return require('../../../api/firmware/carried').carried({ versionsDir: null }).version;
  } catch {
    return null;
  }
}

/**
 * The backups the failed attempts of migration `name` kept, as the next attempt treats them before it takes its own
 * (ADR graph-operations-first-slice/0110 Decision 8): { keep, remove }. The attempts looked at are those finished
 * since the last one that was done. An attempt whose record says `wroteNothing` changed nothing, so its backup can go.
 * Any other may have written (it failed after seed-firmware's transaction committed, or was interrupted), so the
 * first of those whose backup is still there is kept: the copy of the graph from before any write. Every other backup
 * of these attempts goes, so with the attempt's own there are at most two. Only backups still in the store, with this
 * migration's note and not deleted already, count. A run still going, which has no outcome yet, isn't looked at.
 */
function failedAttemptBackups(name) {
  const store = require('./_store');
  const finished = store.runs()
    .filter((r) => r.op === 'migrate' && r.migration === name && r.outcome && r.finishedAt)
    .sort((x, y) => String(x.finishedAt).localeCompare(String(y.finishedAt)));
  let since = 0;
  finished.forEach((r, i) => { if (r.outcome === 'done') since = i + 1; });
  const held = finished.slice(since).filter((r) => {
    if (r.backupDeleted || !store.isId(r.backup)) return false;
    const manifest = store.readManifest(r.backup);
    return !!manifest && manifest.note === `Before lifecycle migrate ${name}`;
  });
  const kept = held.find((r) => r.wroteNothing !== true) || null;
  return { keep: kept ? kept.backup : null, remove: held.filter((r) => r !== kept).map((r) => ({ runId: r.runId, backup: r.backup })) };
}

/**
 * seed-firmware's refusals that come before its transaction commits, or roll it back: an attempt that ends in one
 * wrote nothing. Any other answer, `graph-unavailable` among them, may come after the commit.
 */
const SEED_REFUSALS_BEFORE_WRITE = new Set(['unknown-version', 'firmware-unreadable', 'no-assistant', 'not-firmware', 'address-held', 'busy']);
/** An error that says the attempt wrote nothing (Decision 8). */
function wroteNothing(message) {
  const err = new Error(message);
  err.wroteNothing = true;
  return err;
}


/**
 * Applied when firmware has an installed-firmware list, or there is no firmware: the reader, loaded through the plan's
 * own read, says which. A backup is needed only when the list would be written, from the firmware the instance carries.
 */
async function planList(system) {
  const R = require('../../../lib/installedFirmware');
  R.invalidate();
  await R.ensure((q, params) => read(system, q, params));
  const state = R.firmwareState();
  if (state === 'listed') return { applied: true, needsBackup: false, changes: { list: false }, details: { state, version: R.installed().version } };
  if (state !== 'unlisted') return { applied: true, needsBackup: false, changes: { list: false }, details: { state } };
  const carried = carriedVersion();
  return { applied: false, needsBackup: carried !== null, changes: { list: true }, details: { state, carried } };
}

/**
 * lifecycle seed-firmware, inside this run: it takes no lock of its own (heldLock), and its change entry carries the
 * run's caller. A refusal or failure fails the run with seed-firmware's words.
 */
async function applyList(plan, system, progress, run = {}) {
  // The list may be there by now: something else wrote it while the backup was taken (review round 1, finding 12).
  if (plan.applied) {
    const R = require('../../../lib/installedFirmware');
    const d = plan.details || {};
    return { already: true, state: d.state || null, version: d.version || null, list: R.listAddress(), counts: null, relationships: null, change: null, note: null };
  }
  if (!plan.details || !plan.details.carried) {
    throw wroteNothing("this instance carries no firmware files (its firmware folder has no manifest.json), so the installed-firmware list can't be written from them; nothing was changed. Put the firmware back in its folder and run installed-firmware-list again");
  }
  progress({ stage: 'seed-firmware', version: plan.details.carried });
  const { findOperation, callOperation, runAfterAnswer } = require('../../index');
  const op = findOperation('lifecycle', 'seed-firmware');
  if (!op) throw wroteNothing("lifecycle seed-firmware isn't among the operations; nothing was changed");
  const R = require('../../../lib/installedFirmware');
  const caller = { role: run.byRole || 'local', pubkey: run.by && run.by !== 'local' ? run.by : null };
  const a = await callOperation(op, {}, { via: 'job', caller, heldLock: run.runId }, { source: 'body' });
  await runAfterAnswer(a.after, op);
  if (a.status !== 200 || !a.body || a.body.success !== true) {
    const b = a.body || {};
    const words = `seed-firmware answered ${a.status}${b.code ? ` ${b.code}` : ''}: ${b.error || 'no words'}`;
    throw SEED_REFUSALS_BEFORE_WRITE.has(b.code) ? wroteNothing(words) : new Error(words);
  }
  const d = a.body.data || {};
  return { version: d.version, list: R.listAddress(), counts: d.counts, relationships: countsOf(d.relationships), change: d.change, note: d.note };
}

/** seed-firmware's relationships answer, as counts. */
function countsOf(rels) {
  const r = rels || {};
  return Object.fromEntries(['added', 'removed', 'changed', 'kept'].map((k) => [k, Array.isArray(r[k]) ? r[k].length : Number(r[k]) || 0]));
}

function describeList(report) {
  if (report.already) {
    return report.state === 'listed'
      ? `The installed-firmware list (${report.list}) for firmware ${report.version} was already there; nothing was changed.`
      : 'There is no firmware to write an installed-firmware list for; nothing was changed.';
  }
  return `Wrote the installed-firmware list (${report.list}) for firmware ${report.version}, through seed-firmware: ${report.note || ''}`.trim();
}

// ── word-over-concepts (story graph-operations-first-slice #104, ADR graph-operations-first-slice/0104 Decisions 12
//  and 13) ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The firmware's R10 asks that each element of a concept whose intension is a JSON schema be an instance of word, which
// the link from word's superset to the concept's superset makes it. create-concept writes that link; this mends the
// concepts made before it, and those the old routes left outside word's superset. Every statement names a class-thread
// relationship type, read from the installed firmware.
const WORD_BATCH = 500;
const WORD_SHOWN = 20;
const WORD_KINDS = ['firmware', 'no-json-schema', 'no-superset', 'would-loop'];
const concepts = () => require('../graph/_concepts');

// Each walk takes each node once (RETURN DISTINCT, WITH DISTINCT) before anything is tested against it, the shape ADR
// graph-operations-first-slice/0102 Decision 14 measured as pruned: a loop in a class thread costs what a chain does.
// A node found by its key or its address is matched on TapestryNode, where the key's rule and the address index are.
/** Every superset word's superset reaches, itself among them, each once. */
const WORD_REACH = (R) => `MATCH (w:TapestryNode {tapestryKey: $word})-[:${R.PROP}*0..]->(n:Superset) RETURN DISTINCT n.tapestryKey AS key`;
/** Every node above word's superset, each once: a link from word's superset to one of them would close a loop. */
const WORD_ABOVE = (R) => `MATCH (a:TapestryNode)-[:${R.PROP}*1..]->(w:TapestryNode {tapestryKey: $word}) RETURN DISTINCT a.tapestryKey AS key`;

/**
 * What the graph holds: word's superset, and each own concept's supersets, judged. → { word, unreached: [{ superset,
 * name }] by tapestryKey, leftOut: { firmware, no-json-schema, no-superset, would-loop } }, or { word: null, why } when
 * the graph has no word concept, or it has no superset, or the instance has no assistant key. A concept is left out
 * only when word's superset doesn't reach it; one it reaches needs nothing, whatever it is. An owed superset above
 * word's superset is left out as would-loop: the link would close a loop through word's superset, which graph link-set
 * refuses (ADR graph-operations-first-slice/0104 Decision 8).
 */
async function surveyWord(system) {
  const K = concepts();
  const q = (cypher, params) => read(system, cypher, params);
  // Which concepts are firmware's is the installed-firmware reader's answer (story graph-operations-first-slice #110, ADR
  // graph-operations-first-slice/0110 Decisions 1 and 2), which callOperation loads for the graph, rules, import and
  // export groups only. The survey loads it through its own read, as installed-firmware-list's plan does, so a process
  // that has read nothing doesn't take every concept under the assistant for firmware's. With firmware and no list (the
  // state unlisted) the reader takes them all for firmware's (ADR 0110 Decision 5), so none would be owed: the
  // migration requires installed-firmware-list, and lifecycle migrate refuses it until the list is written.
  await require('../../../lib/installedFirmware').ensure(q);
  const R = K.rel();
  const ta = K.assistant();
  if (!ta) return { word: null, why: 'the instance has no assistant key' };
  const word = await K.wordSuperset(q);
  if (!word) return { word: null, why: `the graph has no word concept with a superset at ${K.firmwareUuid('word')}` };
  const reached = new Set((await q(WORD_REACH(R), { word })).map((r) => r.key));
  const above = new Set((await q(WORD_ABOVE(R), { word })).map((r) => r.key));
  const schemas = new Set((await q(
    `MATCH (jh:TapestryNode {uuid: $js})-[:${R.INIT}]->(:Superset)-[:${R.PROP}*0..]->(x)
     WITH DISTINCT x
     MATCH (x)-[:${R.TERM}]->(j)-[:${R.SCHEMA}]->(h)
     WHERE h.pubkey = $ta
     RETURN DISTINCT h.uuid AS uuid`,
    { js: K.firmwareUuid('json-schema'), ta },
  )).map((r) => r.uuid));
  const rows = await q(
    `MATCH (h) WHERE (h:ConceptHeader OR h:ListHeader) AND h.pubkey = $ta
     OPTIONAL MATCH (h)-[:${R.INIT}]->(s:Superset)
     RETURN h.uuid AS uuid, h.name AS name, s.tapestryKey AS superset`,
    { ta },
  );
  const leftOut = Object.fromEntries(WORD_KINDS.map((k) => [k, 0]));
  const unreached = new Map();
  for (const r of rows) {
    if (typeof r.superset === 'string' && reached.has(r.superset)) continue;
    if (K.isFirmware(r.uuid)) leftOut.firmware++;
    else if (typeof r.superset !== 'string') leftOut['no-superset']++;
    else if (!schemas.has(r.uuid)) leftOut['no-json-schema']++;
    else if (above.has(r.superset)) leftOut['would-loop']++;
    else if (!unreached.has(r.superset)) unreached.set(r.superset, { superset: r.superset, name: typeof r.name === 'string' ? r.name : null });
  }
  return { word, unreached: [...unreached.values()].sort((a, b) => (a.superset < b.superset ? -1 : a.superset > b.superset ? 1 : 0)), leftOut };
}
const namesSorted = (list) => list.map((x) => x.name || x.superset).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const WORD_NOTE = (why) => `The graph has no word concept to put concepts under (${why}), so R10 asks nothing of it. Install the firmware with lifecycle seed-firmware; this migration can run after that.`;

/**
 * Word's allowed list and what the run would do with it (ADR graph-operations-first-slice/0104, open question 1). An
 * install by the old route writes into word's schema a list of the concept keys a word's `word.wordTypes` may hold
 * (`items.enum`); an element brought under word whose wordTypes hold a value off that list reads as a misfit of word.
 * → { allowed: the list's length, or null with no list, misfits: how many elements of the supersets the run would link
 * hold such a value, each counted once, or null with no list }. One read of word's JSON schema node, and with a list
 * and supersets to link, one read of their elements' json tags.
 */
async function wordTypesList(system, word, supersets) {
  const K = concepts();
  const R = K.rel();
  const q = (cypher, params) => read(system, cypher, params);
  const { readJson } = require('../graph/_fields');
  const rows = await q(
    `MATCH (h:TapestryNode)-[:${R.INIT}]->(w:TapestryNode {tapestryKey: $word})
     WHERE h.uuid = $uuid
     MATCH (h)<-[:${R.SCHEMA}]-(js:JSONSchema)
     OPTIONAL MATCH (js)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN js.tapestryKey AS schema, t.value AS json`,
    { word, uuid: K.firmwareUuid('word') },
  );
  const at = (o, path) => path.reduce((x, p) => (x && typeof x === 'object' ? x[p] : undefined), o);
  let allowed = null;
  for (const r of rows) {
    const { json } = readJson(r.json);
    const list = at(json, ['jsonSchema', 'properties', 'word', 'properties', 'wordTypes', 'items', 'enum']);
    if (Array.isArray(list)) { allowed = list; break; }
  }
  if (!allowed) return { allowed: null, misfits: null };
  if (!supersets.length) return { allowed: allowed.length, misfits: 0 };
  const ok = new Set(allowed);
  const elements = await q(
    `UNWIND $keys AS k
     MATCH (s:TapestryNode {tapestryKey: k})-[:${R.PROP}*0..]->(x:TapestryNode)
     WITH DISTINCT x
     MATCH (x)-[:${R.TERM}]->(e:TapestryNode)
     WITH DISTINCT e
     OPTIONAL MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN e.tapestryKey AS key, t.value AS json`,
    { keys: supersets },
  );
  const off = new Set();
  for (const r of elements) {
    const types = at(readJson(r.json).json, ['word', 'wordTypes']);
    if (Array.isArray(types) && types.some((t) => !ok.has(t))) off.add(r.key);
  }
  return { allowed: allowed.length, misfits: off.size };
}
const MISFIT_NOTE = (w) => `Word's schema here holds an allowed list of ${w.allowed} wordTypes, which an install by the old route writes. The run would bring ${w.misfits} element${w.misfits === 1 ? '' : 's'} under word whose wordTypes hold a value off that list, and each would then read as a misfit of word in graph describe-node, graph list-misfits and a write's concepts; no write is refused for it.`;

async function planWord(system) {
  const sv = await surveyWord(system);
  if (!sv.word) return { applied: true, needsBackup: false, changes: { links: 0 }, details: { word: null, leftOut: null, unreached: [], allowedWordTypes: null, misfitsOfWord: null }, note: WORD_NOTE(sv.why) };
  const n = sv.unreached.length;
  const w = await wordTypesList(system, sv.word, sv.unreached.map((x) => x.superset));
  const plan = { applied: n === 0, needsBackup: n > 0, changes: { links: n }, details: { word: sv.word, leftOut: sv.leftOut, unreached: namesSorted(sv.unreached).slice(0, WORD_SHOWN), allowedWordTypes: w.allowed, misfitsOfWord: w.misfits } };
  if (w.misfits) plan.note = MISFIT_NOTE(w);
  return plan;
}

/**
 * The unreached supersets in tapestryKey order, WORD_BATCH to a statement. Each statement locks its supersets as
 * _sets.js's lockNodes does, all of them before it reads: the collect is an aggregation, so every row's lock is taken
 * before the first row goes on. It then reads word's reach once, each superset once (WORD_REACH's walk), and the nodes
 * above word's superset once (WORD_ABOVE's), and merges the link for each superset in neither. A superset deleted
 * since the survey matches nothing. All the reads come before any merge, so a superset under another of the same batch
 * gets its own link: neither was reached when the batch read.
 */
async function applyWord(plan, system, progress) {
  const sv = await surveyWord(system);
  const report = { linked: 0, alreadyReached: 0, leftOut: sv.leftOut || null, first: [] };
  if (!sv.word) return report;
  const { PROP } = concepts().rel();
  const names = new Map(sv.unreached.map((x) => [x.superset, x.name]));
  const keys = sv.unreached.map((x) => x.superset);
  const linked = [];
  for (let i = 0; i < keys.length; i += WORD_BATCH) {
    const batch = keys.slice(i, i + WORD_BATCH);
    progress({ stage: 'link', done: i, of: keys.length });
    const rows = await write(system, `UNWIND $keys AS k
      MATCH (s:TapestryNode {tapestryKey: k}) WHERE s:Superset AND NOT s:GraphChange
      SET s.tapestryLock = true
      REMOVE s.tapestryLock
      WITH collect(s) AS locked
      MATCH (w:TapestryNode {tapestryKey: $word})
      OPTIONAL MATCH (w)-[:${PROP}*0..]->(r:Superset)
      WITH DISTINCT locked, w, r
      WITH locked, w, collect(r) AS reached
      OPTIONAL MATCH (a:TapestryNode)-[:${PROP}*1..]->(w)
      WITH DISTINCT locked, w, reached, a
      WITH locked, w, reached, collect(a) AS above
      UNWIND locked AS s
      WITH w, s, s IN reached AS reached, s IN above AS loops
      FOREACH (x IN CASE WHEN reached OR loops THEN [] ELSE [1] END | MERGE (w)-[:${PROP}]->(s))
      RETURN s.tapestryKey AS key, reached, loops`, { keys: batch, word: sv.word });
    for (const r of rows || []) {
      if (r.reached) report.alreadyReached++;
      else if (r.loops) report.leftOut['would-loop']++;
      else linked.push(r.key);
    }
  }
  progress({ stage: 'link', done: keys.length, of: keys.length });
  report.linked = linked.length;
  report.first = namesSorted(linked.map((k) => ({ superset: k, name: names.get(k) }))).slice(0, WORD_SHOWN);
  return report;
}

function describeWord(report) {
  const n = report.linked;
  const words = [`Put ${n} concept${n === 1 ? "'s superset" : "s' supersets"} under word's superset, so the elements of each are instances of word, as the firmware's rule R10 asks${report.first.length ? `: ${report.first.join(', ')}${n > report.first.length ? ', and more' : ''}` : ''}.`];
  if (report.alreadyReached) words.push(`${report.alreadyReached} more ${report.alreadyReached === 1 ? 'was' : 'were'} under it already by the time the run reached ${report.alreadyReached === 1 ? 'it' : 'them'}.`);
  const left = report.leftOut ? WORD_KINDS.filter((k) => report.leftOut[k]) : [];
  if (left.length) {
    const said = { firmware: "firmware's own", 'no-json-schema': 'with no JSON schema for an intension', 'no-superset': 'with no superset', 'would-loop': "above word's superset, where the link would close a loop" };
    words.push(`Left out, outside word's superset: ${left.map((k) => `${report.leftOut[k]} ${said[k]}`).join('; ')}.`);
  }
  return words.join(' ');
}

// ── The list ─────────────────────────────────────────────────────────────────────────────────────────────────────

const MIGRATIONS = [
  {
    name: 'tapestry-keys',
    summary: `Give every node a tapestryKey and the label ${LABEL}, then add the uniqueness rule ${KEY_RULE} and the index ${UUID_INDEX}`,
    requires: [],
    plan: planKeys,
    apply: applyKeys,
    describe: describeKeys,
  },
  {
    name: 'event-less-nodes',
    summary: 'Take the label NostrEvent off nodes that came from no event (sets made by add-subset), keeping their key and their other labels',
    requires: ['tapestry-keys'],
    plan: planEventLess,
    apply: applyEventLess,
    describe: describeEventLess,
  },
  {
    name: 'installed-firmware-list',
    summary: "Write the installed-firmware list for firmware installed before there was one, through lifecycle seed-firmware from the firmware the instance carries, so firmware's own nodes can be told from the instance's",
    requires: ['tapestry-keys'],
    plan: planList,
    apply: applyList,
    // Before its backup, an attempt deletes the failed attempts' backups but the first from before a write (failedAttemptBackups).
    oneFailedBackup: true,
    describe: describeList,
  },
  {
    name: 'word-over-concepts',
    summary: "Put the superset of each of this instance's own concepts whose intension is a JSON schema under word's superset, where word's doesn't reach it already, as the firmware's rule R10 asks",
    // installed-firmware-list too: which concepts are firmware's is the installed-firmware list's answer, and on
    // firmware with no list the reader takes every concept for firmware's, so the survey would owe none and answer
    // applied (ADR graph-operations-first-slice/0104, implementation notes).
    requires: ['tapestry-keys', 'installed-firmware-list'],
    plan: planWord,
    apply: applyWord,
    describe: describeWord,
  },
];

const names = () => MIGRATIONS.map((m) => m.name);
const byName = (name) => MIGRATIONS.find((m) => m.name === name) || null;

module.exports = { MIGRATIONS, names, byName, keyCountsOf, readSchema, keyHash, failedAttemptBackups };
