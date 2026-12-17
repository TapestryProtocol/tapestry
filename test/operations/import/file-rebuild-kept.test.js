'use strict';
/**
 * import file — content the store alone holds is never lost silently, and a rebuild that breaks never breaks the import,
 * end to end. Run by test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.md (AC4, AC5)
 *   ADR:   engineering-team/decisions/firmware-from-file/0003-newer-import-refreshes-stored-json.md (Decisions 2, 4 and
 *          5; answers 1 and 3; the owner's decision 2: an lmdb: entry meeting inline JSON is kept and reported)
 *   Plan:  engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.test-plan.md
 *
 * Stack-free, and no live Neo4j: as file-rebuild-fresh.test.js, the REAL refreshFromGraph and derivers over the Cypher
 * engine's graph (test/helpers/neo4jDriverOverGraphFake.js) and the run's own LMDB store. B holds v1 of world A's "Widgets
 * and Gadgets" dummy (test/helpers/fileRebuildFixtures.js; generic made-up data) and imports version edit, which changes
 * Sprocket. No instance read holds a cache-only entry today, so each case builds one on purpose (story AC4), as the only
 * writers of one wrote it: the owner-only store write (POST /api/tapestry-key/:key, the store's put with or without a
 * rebuiltFrom) and the old offload (the json tag set to lmdb:<key>, the entry stamped "offload").
 *
 *   KP1  [AC4] Sprocket's entry written by hand with no stamp, holding a section the graph doesn't: after the import, the
 *        entry is exactly as it was (content, section, updated time, no stamp), not written; the graph holds the file's
 *        Sprocket; the answer names Sprocket in cacheNotRebuilt as kept, with why, and cacheOutOfDate counts it
 *   KP2  [AC4; Decision 5] the same, stamped by a writer that isn't the derive step: the stamp stays (the import never
 *        re-stamps an entry it didn't write)
 *   KP3  [AC4; answer 3] an lmdb: pointer meets the file's inline JSON: afterwards B's json tag for Sprocket is the
 *        file's, inline; the offloaded entry, the only copy of the JSON from before, is kept as it was; the answer names
 *        Sprocket as kept
 *   KP4  [AC5] the store write for Sprocket fails: the import answers success, the graph holds the file's Sprocket and the
 *        change entry is written; the old entry is still there, as it was (nothing removed first); the answer names
 *        Sprocket in cacheNotRebuilt as failed, with why; cacheOutOfDate 1
 *   KP5  [AC5] a read of the derive step fails for Sprocket: the same
 *
 * EXPECTED at Test Design: KP1–KP3 fail at Sprocket's entry (today's import builds on it and stamps it derive:ListItem,
 * the launder of ledger 2026-12-15-derive-restamp-launders-cache-only-content); KP4 and KP5 at the answer's missing
 * cacheNotRebuilt (today the failure is counted in cacheOutOfDate alone, with no node named).
 */

const S = require('../../helpers/graphOpsSuite');
const I = require('../../helpers/fileImportFixtures');
const R = require('../../helpers/fileRebuildFixtures');
const E = require('../../helpers/cypherEngine');
const CG = require('../../helpers/cypherGraphFake');

const { assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — what the store alone holds is kept and reported; a failed rebuild is reported (the real derive step)');
const { post } = I;
const ONLY_HERE = { text: 'a note kept in the store alone, which no graph node holds' };

function answered(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} answers 200 with success; got ${x.status} ${show(x.body).slice(0, 900)}`);
  return x.body.data;
}
const sameEntry = (a, b) => show(I.sortKeys(a)) === show(I.sortKeys(b));
function cacheFields(d) {
  assert(Array.isArray(d.cacheRebuilt), `the answer carries cacheRebuilt, a list (ADR 0003 Decision 4); got ${show(d.cacheRebuilt)}`);
  assert(Array.isArray(d.cacheNotRebuilt), `the answer carries cacheNotRebuilt, a list (ADR 0003 Decision 4); got ${show(d.cacheNotRebuilt)}`);
  assert(d.cacheOutOfDate === d.cacheNotRebuilt.length, `cacheOutOfDate is cacheNotRebuilt's length; got ${show(d.cacheOutOfDate)}`);
  return { rebuilt: d.cacheRebuilt, notRebuilt: d.cacheNotRebuilt };
}
/** The answer names Sprocket, alone, in cacheNotRebuilt with this outcome, and not in cacheRebuilt. */
function namedNotRebuilt(d, key, outcome) {
  const { rebuilt, notRebuilt } = cacheFields(d);
  assert(notRebuilt.length === 1, `one node in cacheNotRebuilt; got ${show(notRebuilt)}`);
  const x = notRebuilt[0];
  assert(x.key === key && x.name === 'Sprocket' && x.outcome === outcome && typeof x.why === 'string' && x.why.length > 0,
    `cacheNotRebuilt names Sprocket by key and name, outcome ${outcome}, with why; got ${show(x)}`);
  assert(!rebuilt.some((y) => y.key === key), `Sprocket is not in cacheRebuilt; got ${show(rebuilt)}`);
  assert(d.cacheOutOfDate === 1, `cacheOutOfDate counts it: 1; got ${show(d.cacheOutOfDate)}`);
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const v = await R.versions();
    const base = await R.baseB({ real: true, label: 'rebuild-kept-b1' });
    const sprocket = base.key(R.named(v.v1.doc, /:sprocket-/));
    if (!sprocket) throw R.setupFail('B holds no Sprocket after v1');
    const baseStore = R.dumpStore(base.dir);
    if (!baseStore[sprocket] || !baseStore[sprocket].data || !baseStore[sprocket].data.word) throw R.setupFail(`B's first import stored no entry with a word block for Sprocket; got ${show(baseStore[sprocket]).slice(0, 300)}`);
    const v1Json = R.jsonTagsOf(base.state, sprocket);
    if (v1Json.length !== 1 || !v1Json[0].includes(R.SPROCKET_OLD)) throw R.setupFail(`B's Sprocket holds v1's json tag; got ${show(v1Json)}`);
    return { v, base, sprocket, baseStore, v1Json: v1Json[0] };
  })();
  return MAIN;
}

/** A copy of B whose Sprocket entry is written by hand, then the newer import: { r, d, before, after, state }. */
async function handWritten(label, meta) {
  const { v, base, sprocket, baseStore } = await main();
  const w = R.fork(base, label);
  R.seedStore(w.dir, [[sprocket, { ...baseStore[sprocket].data, notes: ONLY_HERE }, meta]]);
  const before = R.dumpStore(w.dir)[sprocket];
  assert(before && before.data && before.data.notes && (meta.rebuiltFrom ? before.rebuiltFrom === meta.rebuiltFrom : !('rebuiltFrom' in before)), `setup: Sprocket's hand-written entry is in the store; got ${show(before).slice(0, 300)}`);
  const r = R.runOn(w, [post('imp', 'owner', v.edit.bytes)], { label });
  const d = answered(r, 'imp');
  return { r, d, before, after: R.dumpStore(w.dir)[sprocket], state: CG.readState(w.file) };
}

test('KP1 [AC4]: an entry written by hand, unstamped, is kept exactly as it was, and the answer names it as kept', async () => {
  const { sprocket } = await main();
  const { r, d, before, after, state } = await handWritten('rebuild-kept-unstamped', {});
  assert(d.counts.changed === 1 && d.changed[0].key === sprocket, `setup: the import changed Sprocket; got ${show(d.changed)}`);
  assert(R.jsonTagsOf(state, sprocket).some((j) => j.includes(R.SPROCKET_NEW)), 'the graph holds the file\'s Sprocket');
  assert(!R.storePuts(r).some((p) => p.key === sprocket), `no store write for Sprocket; got ${show(R.storePuts(r))}`);
  assert(sameEntry(before, after), `Sprocket's entry is exactly as it was, its section held nowhere else included; before ${show(before).slice(0, 300)}, after ${show(after).slice(0, 300)}`);
  namedNotRebuilt(d, sprocket, 'kept');
});

test('KP2 [AC4; Decision 5]: an entry stamped by another writer keeps its stamp and content; the import never re-stamps it', async () => {
  const { sprocket } = await main();
  const { r, d, before, after } = await handWritten('rebuild-kept-stamped', { rebuiltFrom: 'hand-written' });
  assert(!R.storePuts(r).some((p) => p.key === sprocket), `no store write for Sprocket; got ${show(R.storePuts(r))}`);
  assert(after && after.rebuiltFrom === 'hand-written', `the stamp stays "hand-written", never derive:; got ${show(after && after.rebuiltFrom)}`);
  assert(sameEntry(before, after), `Sprocket's entry is exactly as it was; before ${show(before).slice(0, 300)}, after ${show(after).slice(0, 300)}`);
  namedNotRebuilt(d, sprocket, 'kept');
});

test('KP3 [AC4; answer 3]: an lmdb: pointer meets the file\'s inline JSON: the graph takes the file\'s, and the offloaded entry is kept and reported', async () => {
  const { v, base, sprocket, v1Json } = await main();
  const w = R.fork(base, 'rebuild-kept-offload');
  // As the old offload left a node: the json tag an lmdb: pointer to its own key, the entry stamped "offload".
  const s = CG.readState(w.file);
  const rows = E.run(s, "MATCH (n:TapestryNode {tapestryKey: $k})-[:HAS_TAG]->(t) WHERE t.type = 'json' SET t.value = $v RETURN t.uuid AS u", { k: sprocket, v: `lmdb:${sprocket}` }).rows;
  if (rows.length !== 1) throw R.setupFail(`Sprocket's json tag on B wasn't set to its lmdb: pointer; got ${show(rows)}`);
  CG.writeState(w.file, s);
  R.seedStore(w.dir, [[sprocket, JSON.parse(v1Json), { rebuiltFrom: 'offload' }]]);
  const before = R.dumpStore(w.dir)[sprocket];
  const r = R.runOn(w, [post('dry', 'owner', v.edit.bytes, { dryRun: true }), post('imp', 'owner', v.edit.bytes)], { label: 'rebuild-kept-offload' });
  const dry = answered(r, 'dry');
  const d = answered(r, 'imp');
  assert(dry.changed.some((x) => x.key === sprocket), `setup: the preview lists Sprocket as changed; got ${show(dry.changed)}`);
  const json = R.jsonTagsOf(CG.readState(w.file), sprocket);
  assert(json.length === 1 && !json[0].startsWith('lmdb:') && json[0].includes(R.SPROCKET_NEW), `B's json tag for Sprocket is the file's, inline; got ${show(json).slice(0, 300)}`);
  assert(!R.storePuts(r).some((p) => p.key === sprocket), `no store write for Sprocket; got ${show(R.storePuts(r))}`);
  const after = R.dumpStore(w.dir)[sprocket];
  assert(after && after.rebuiltFrom === 'offload' && sameEntry(before, after), `the offloaded entry, the only copy of the JSON from before, is kept as it was; before ${show(before).slice(0, 300)}, after ${show(after).slice(0, 300)}`);
  namedNotRebuilt(d, sprocket, 'kept');
});

/** A copy of B where the rebuild of Sprocket breaks, then the newer import: { r, d, before, after, state }. */
async function broken(label, driverOverGraph) {
  const { v, base, sprocket } = await main();
  const w = R.fork(base, label);
  const before = R.dumpStore(w.dir)[sprocket];
  const r = R.runOn(w, [post('imp', 'owner', v.edit.bytes)], { label, driverOverGraph });
  return { r, before, after: R.dumpStore(w.dir)[sprocket], state: CG.readState(w.file) };
}
async function failedButCommitted({ r, before, after, state }) {
  const { base, sprocket } = await main();
  const d = answered(r, 'imp');
  assert(R.jsonTagsOf(state, sprocket).some((j) => j.includes(R.SPROCKET_NEW)), `the graph holds the file's Sprocket: the import committed; got ${show(R.jsonTagsOf(state, sprocket)).slice(0, 300)}`);
  assert(I.importEntries(state).length === I.importEntries(base.state).length + 1, 'the import\'s change entry is written');
  assert(sameEntry(before, after), `Sprocket's old entry is still there, as it was: nothing was removed first; before ${show(before).slice(0, 200)}, after ${show(after).slice(0, 200)}`);
  namedNotRebuilt(d, sprocket, 'failed');
}

test('KP4 [AC5]: a store write that fails: the import succeeds and is committed, the old entry stays, and the answer names the node as failed', async () => {
  const { sprocket } = await main();
  const x = await broken('rebuild-kept-putfails', { failPutFor: [sprocket] });
  assert(R.storePuts(x.r).some((p) => p.key === sprocket && p.failed), `setup: a store write for Sprocket was tried and failed; got ${show(R.storePuts(x.r))}`);
  await failedButCommitted(x);
});

test('KP5 [AC5]: a read of the derive step that fails: the import succeeds and is committed, the old entry stays, and the answer names the node as failed', async () => {
  const { sprocket } = await main();
  const x = await broken('rebuild-kept-readfails', { failReadsHolding: [sprocket] });
  const calls = ((x.r.raw.data.runs || {}).driverCalls || []);
  assert(calls.some((c) => c.failed), `setup: a read of the derive step for Sprocket was tried and failed; got ${calls.length} calls, none failed`);
  await failedButCommitted(x);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
