'use strict';
/**
 * The write path: every graph write's guards, its change and its change entry, in one transaction (story
 * graph-operations-foundation #4, ADR graph-operations-foundation/0004 Decision 3).
 *
 * For a declaration that applies (Decision 1), once its inputs are checked:
 *   1. it opens one write transaction through the graph seam (graph.js);
 *   2. it runs each guard: rule.violations(guard.items(inputs), tx.read). The first violation is thrown as the rule's
 *      refusal, with `rule`, so the transaction rolls back before anything is written;
 *   3. it calls apply(inputs, ctx), with ctx.tx the transaction. A refusal or failure there rolls back the same way;
 *   4. when apply's changes aren't empty, it writes their change entry (changes.js) in the same transaction;
 *   5. it commits, and answers apply's data with `change`: the entry, or null.
 *   6. when the declaration has afterCommit, it awaits afterCommit(data, inputs, context) once the commit succeeded, and
 *      answers what that returns. It runs once, outside the retry for a vanished node, and never on a refusal. A throw
 *      from it is logged and apply's data is answered as it was: a saved change is never answered as a failure (story
 *      tapestry-explorer-change #20, ADR tapestry-explorer-change/0020 Decision 1).
 *   7. when apply answers `dryRun: true`, it records no entry and throws RolledBack, so the transaction rolls back, and
 *      applyWrite answers its data, with `change` null and no afterCommit: nothing was committed. Its changes are
 *      checked and judged as any write's first, so a dry run is refused as its write is. Inside a batch, which can't
 *      roll back one step alone, it throws an Error instead (story concept-sets-workspace #1, ADR
 *      concept-sets-workspace/0001 Decision 3).
 * Steps 2 to 4 are writeStep, exported: graph batch runs each of its steps through it, all in the batch's one
 * transaction (story graph-operations-first-slice #79, ADR graph-operations-first-slice/0079 Decision 2). writeStep never
 * runs afterCommit: a batch that takes a write with one must run its steps' hooks after its own commit.
 * The change and its entry are kept together or not at all. The context carries nothing that signs or publishes
 * (Decision 10): graph writes never sign (design D1).
 *
 * The check wire (ADR check-wire/0001, src/operations/checkwire/) judges the whole transaction, a batch's steps together.
 * In enforce, the default on firmware v2, attempt snapshots the graph before the write's first statement and after its
 * last, and a broken end the graph didn't have is refused broken-end, which rolls the write back. In report, both
 * snapshots are read outside the transaction, before it opens and once it has committed, and a new broken end is logged:
 * nothing the check does can fail the write. off, the default on v1, checks nothing.
 *
 * The format check (story graph-operations-first-slice #136, ADR graph-operations-first-slice/0136 Decision 6; formats.js)
 * judges a graph write's changes, a batch's steps' together, before the check wire's last look and before a dry run rolls
 * back: a write may not break a field that properties take their values from. attempt hands writeStep a list, `made`, new
 * on each attempt, to which each step adds its changes.
 *
 * The owner's protected concepts (story graph-operations-first-slice #100, ADR graph-operations-first-slice/0100
 * Decision 4) hold every write here by a caller other than the owner and a local one: writeStep reads the protected
 * state through the transaction before the guards, takes the write's `ruling` off its inputs (a batch's step that cites
 * none takes the batch's, from the context), and after apply reads the state again and judges the keys its changes
 * name (protected.js). A refusal there rolls the write back like any other. An entry of a write that passed by its
 * ruling names the ruling.
 *
 * When the first attempt fails with Neo4j's Neo.ClientError.Statement.EntityNotFound, the error a statement gets when a
 * node it needs was deleted by another write meanwhile, the write runs once more, from the start, in a new transaction.
 * A second failure is thrown, and no other error is tried again here (story graph-operations-first-slice #26, AC2; ADR
 * graph-operations-first-slice/0026 Decision 6 and Amendment 2). It is a safety net: Neo4j 5.26 gives a lock statement
 * that waited for a deleted node no error, and the read after the lock sees the node gone, so two deletes of one node,
 * and a write of a node a delete removed, already answer already-gone and unknown-node without it. Running a write again
 * is safe: its work does nothing outside its transaction, and `at` is taken again.
 *
 * In graph.js, writeTransaction retries retriable failures before COMMIT is entered. Once COMMIT is entered, only an
 * error whose code is in COMMIT_ROLLED_BACK_CODES counts as not saved (retried when retriable, rethrown otherwise);
 * every other error at COMMIT, and any unconfirmed commit, throws `outcome-unknown` without retrying automatically, and
 * afterCommit never runs.
 */

const graph = require('./graph');
const { findRule } = require('./rules');
const { recordChange } = require('./changes');
const { refusal } = require('./refusal');
const PC = require('./protected');
const CW = require('./checkwire');
const FMT = require('./formats');
const T = require('./timing');

const CHANGE_NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
// What Neo4j gives a statement when a node it needs was deleted by another transaction meanwhile (ADR 0026 Decision 6;
// a lock statement that waited for the node gets no error, Amendment 2).
const VANISHED = 'Neo.ClientError.Statement.EntityNotFound';

/** Step 7: a dry run's answer, thrown so the transaction rolls back; applyWrite answers its data (ADR concept-sets-workspace/0001 Decision 3). */
class RolledBack {
  constructor(data) { this.data = data; }
}

/** Run a write through the path; resolves the answer's data. Once more when its first attempt met a vanished node. */
async function applyWrite(op, inputs, context) {
  const mode = CW.mode();
  const outside = (cypher, params) => graph.read(cypher, params);
  const watch = mode === 'report' ? await T.span('check-before', () => CW.quietly(() => CW.begin(outside, { as: mode }))) : null;
  let data;
  try {
    try {
      data = await attempt(op, inputs, context, mode);
    } catch (e) {
      if (!(e && e.code === VANISHED)) throw e;
      data = await attempt(op, inputs, context, mode);
    }
  } catch (e) {
    // A dry run rolled back: nothing was committed, so there is no work after the commit to do (step 7).
    if (e instanceof RolledBack) return e.data;
    throw e;
  }
  if (watch) await T.span('check-after', () => CW.quietly(() => CW.finish(watch, outside, `${op.group} ${op.name}`)));
  return T.span('after-commit', () => afterCommit(op, data, inputs, context));
}

/** Step 6: the declaration's work after the commit, if any (ADR tapestry-explorer-change/0020 Decision 1). */
async function afterCommit(op, data, inputs, context) {
  const hook = op.declaration && op.declaration.afterCommit;
  if (typeof hook !== 'function') return data;
  try {
    return await hook(data, inputs, context);
  } catch (e) {
    console.error(`[operations] ${op.group} ${op.name}: work after the commit failed: ${(e && e.message) || e}`);
    return data;
  }
}

/** One attempt at a write: its own transaction, from the start. */
async function attempt(op, inputs, context, mode) {
  return graph.writeTransaction(async (tx) => {
    // Taken once per attempt: writeTransaction runs this function again after a transient error.
    const at = new Date().toISOString();
    const read = (cypher, params) => tx.read(cypher, params);
    const watch = mode === 'enforce' ? await T.span('check-before', () => CW.begin(read, { as: mode })) : null;
    // Every change made in this attempt, a batch's steps' included (ADR graph-operations-first-slice/0136 Decision 6).
    const made = [];
    const data = await T.span('work', () => writeStep(tx, op, inputs, { ...context, made }, at));
    await T.span('formats', () => keepFormats(tx, op, made));
    await T.span('check-after', () => CW.finish(watch, read, `${op.group} ${op.name}`));
    return data;
  });
}

/** The check that keeps the formats of properties' values dependable, over the changes a graph write made (formats.js). */
async function keepFormats(tx, op, changes) {
  if (op.group !== 'graph' || !changes.length) return;
  await FMT.check({
    read: (cypher, params) => tx.read(cypher, params),
    lock: (key) => require('./catalog/graph/_sets').lockNode(tx, key),
    outside: (cypher, params) => graph.read(cypher, params),
    changes,
  });
}

/**
 * One write inside a transaction it is given: steps 2 to 4 above, and the answer's data with `change`. A single write
 * runs it through attempt; graph batch runs each of its steps through it, in the batch's one transaction (story
 * graph-operations-first-slice #79, ADR graph-operations-first-slice/0079 Decision 2, option C), so a step has no other
 * way to run than its own call's. `at` is the time its change entry records. `batch`, { id, index }, is given only by
 * graph batch: its change entry then says which batch and which step recorded it (ADR 0079 Decision 8, the owner's
 * ruling 1). A single write gives none, and its entry is as it was.
 */
async function writeStep(tx, op, inputs, context, at, batch = null) {
  const decl = op.declaration;
  const operation = `${op.group} ${op.name}`;
  const read = (cypher, params) => tx.read(cypher, params);
  // The ruling a write cites is no input of its apply: a step that cites none takes its batch's (ADR 0100 Decision 2).
  const { ruling: own, ...given } = inputs || {};
  const cited = own !== undefined ? own : context && context.ruling;
  const guarded = PC.isGuarded(context && context.caller);
  const before = guarded ? await PC.stateOf(read) : null;
  const ruling = guarded && cited !== undefined && cited !== null ? await PC.rulingOf(read, cited, before) : null;
  for (const g of decl.guards || []) {
    const rule = findRule(g.rule);
    if (!rule) throw new Error(`its guard names the rule ${g.rule}, which isn't loaded`);
    const found = await rule.violations(g.items(given), read);
    if (found && found.length) throw refusal(found[0].code, found[0].message, { rule: rule.name });
  }
  const out = await decl.apply(given, { ...context, tx, ruling: cited });
  const changes = out && Array.isArray(out.changes) ? out.changes : [];
  for (const c of changes) {
    if (!c || !CHANGE_NAME.test(String(c.change))) throw new Error(`it answered a change with no kebab-case \`change\`: ${JSON.stringify(c)}`);
  }
  if (context && Array.isArray(context.made)) context.made.push(...changes);
  let passedBy = null;
  if (guarded && changes.length) {
    const changed = PC.changedKeys(changes);
    const after = await PC.stateOf(read);
    if (await PC.judge({ read, operation, changed, before, after, cited, ruling })) passedBy = ruling.key;
  }
  const data = out && out.data && typeof out.data === 'object' ? { ...out.data } : {};
  if (out && out.dryRun === true) {
    if (batch) throw new Error(`${operation} answered a dry run inside a batch, which can't roll back one step alone`);
    // A batch answers no changes of its own: `made` holds its steps' (ADR graph-operations-first-slice/0140 Amendment 1).
    await keepFormats(tx, op, context && Array.isArray(context.made) ? context.made : changes);
    throw new RolledBack({ ...data, change: null });
  }
  data.change = changes.length ? await recordChange(tx, { at, caller: context.caller, operation, changes, batch, ruling: passedBy }) : null;
  return data;
}

module.exports = { applyWrite, writeStep, RolledBack };
