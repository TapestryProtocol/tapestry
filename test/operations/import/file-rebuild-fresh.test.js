'use strict';
/**
 * import file — a newer import shows the file's values, end to end: the real derive step rebuilds each touched node's
 * stored Tapestry JSON, and the read the Explorer's element page uses shows the file's values. Run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.md (AC1, AC2, AC3, AC5's
 *          answer; the 2026-12-15 round trip in its Background)
 *   ADR:   engineering-team/decisions/firmware-from-file/0003-newer-import-refreshes-stored-json.md (Decisions 1–4)
 *   Plan:  engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.test-plan.md
 *
 * Stack-free, and no live Neo4j: the real catalog over the Cypher engine's graph, as instance B, with the REAL
 * refreshFromGraph and derivers (spec.refreshStub 'real'), their Neo4j reads and writes run by the same engine over the
 * same graph (test/helpers/neo4jDriverOverGraphFake.js), and the run's own LMDB store. B imports v1 of world A's
 * "Widgets and Gadgets" dummy, then a version of it (test/helpers/fileRebuildFixtures.js; generic made-up data). Each case
 * starts from a copy of that B (its graph and its store).
 *
 *   RF1  [AC1; the 2026-12-15 round trip] Sprocket's fields edited on A by update-node (size "large", a new description),
 *        exported, imported into B over v1: the preview says 1 to change (Sprocket: tags), as on 2026-12-15; before, B's
 *        field read (graph list-node-fields, which the Explorer's element page reads) shows v1's description and no size;
 *        after, it shows the file's description and size, with no edit or save; its stored entry is stamped by the
 *        derive step and holds the json tag's section as the graph now holds it
 *   RF2  [AC1; Decision 3] Blue Widgets' description changed on A: B's stored entry for the set holds it, is stamped by
 *        the set's deriver, and still lists Sprocket among its elements
 *   RF3  [AC2] in RF1's import, every other node's stored entry is exactly as it was (content, updated time, stamp), and
 *        the store was written for Sprocket's key alone
 *   RF4  [AC3] the same file twice: nothing written to the store, every entry as it was; the answer lists nothing
 *        rebuilt and cacheOutOfDate 0
 *   RF5  [Decision 1] a relationship whose properties alone change (Cog CITES Sprocket's weight): neither end's entry is
 *        written; the answer lists nothing rebuilt
 *   RF6  [regression: a first import] v1 into a fresh B: every node made has an entry the derive step stamped, for its
 *        key; the answer lists each made node in cacheRebuilt and nothing in cacheNotRebuilt
 *   RF7  [ADR Consequences: a first import] each of B's own nodes at the far end of a link the import restored has an
 *        entry the derive step stamped, which names the imported node
 *
 * EXPECTED at Test Design: RF1 fails at the field read after the import (v1's description, no size: the bug); RF2 at the
 * set's stored description (absent: the set's deriver builds on its stored entry); RF4, RF5 and RF6 at the answer's
 * missing cacheRebuilt; RF7 at the restored links' far ends, which today's import never derives. RF3 passes today, as a
 * guard: today's import also writes Sprocket's key alone (it also checks that write happened, so it isn't vacuous).
 */

const S = require('../../helpers/graphOpsSuite');
const I = require('../../helpers/fileImportFixtures');
const R = require('../../helpers/fileRebuildFixtures');
const CG = require('../../helpers/cypherGraphFake');

const { assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — a newer import shows the file\'s values (the real derive step)');
const { post } = I;

function answered(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} answers 200 with success; got ${x.status} ${show(x.body).slice(0, 900)}`);
  return x.body.data;
}
const isDerive = (e) => !!e && typeof e.rebuiltFrom === 'string' && e.rebuiltFrom.startsWith('derive:');
const sameEntry = (a, b) => show(I.sortKeys(a)) === show(I.sortKeys(b));
function cacheFields(d) {
  assert(Array.isArray(d.cacheRebuilt), `the answer carries cacheRebuilt, a list (ADR 0003 Decision 4); got ${show(d.cacheRebuilt)}`);
  assert(Array.isArray(d.cacheNotRebuilt), `the answer carries cacheNotRebuilt, a list (ADR 0003 Decision 4); got ${show(d.cacheNotRebuilt)}`);
  assert(d.cacheOutOfDate === d.cacheNotRebuilt.length, `cacheOutOfDate is cacheNotRebuilt's length; got ${show(d.cacheOutOfDate)}`);
  return { rebuilt: d.cacheRebuilt, notRebuilt: d.cacheNotRebuilt };
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const v = await R.versions();
    const base = await R.baseB({ real: true, label: 'rebuild-fresh-b1' });
    const k = base.key;
    const keys = { sprocket: k(R.named(v.v1.doc, /:sprocket-/)), blue: k(R.named(v.v1.doc, /:blue-widgets-/)), cog: k(R.named(v.v1.doc, /:cog-/)) };
    for (const [n, key] of Object.entries(keys)) if (!key) throw R.setupFail(`B holds no ${n} after v1`);
    const baseStore = R.dumpStore(base.dir);
    if (!baseStore[keys.sprocket]) throw R.setupFail(`B's first import stored no entry for Sprocket (${show(Object.keys(baseStore).length)} entries)`);

    // RF1 and RF3: the round trip.
    const edit = R.fork(base, 'rebuild-fresh-edit');
    const editRun = R.runOn(edit, [R.fields('before', keys.sprocket), post('dry', 'owner', v.edit.bytes, { dryRun: true }), post('v2', 'owner', v.edit.bytes), R.fields('after', keys.sprocket)], { label: 'rebuild-fresh-edit' });
    const editStore = R.dumpStore(edit.dir);
    return { v, base, keys, baseStore, edit, editRun, editStore };
  })();
  return MAIN;
}

test('RF1 [AC1; the 2026-12-15 round trip]: after a newer import, the field read shows the file\'s values, with no edit or save', async () => {
  const { keys, editRun, editStore, edit } = await main();
  const before = answered(editRun, 'before');
  const dry = answered(editRun, 'dry');
  const d = answered(editRun, 'v2');
  const after = answered(editRun, 'after');
  const was = (before.sections || {}).widget || {};
  assert(was.description === R.SPROCKET_OLD && was.size === undefined, `setup: before the newer import, the field read shows v1's Sprocket ("${R.SPROCKET_OLD}", no size); got ${show(before.sections)}`);
  assert(dry.counts.changed === 1 && dry.changed.length === 1 && dry.changed[0].key === keys.sprocket && show(dry.changed[0].what) === show(['tags']), `setup: the preview says 1 to change, Sprocket: tags, as on 2026-12-15; got ${show(dry.changed)}`);
  const json = R.jsonTagsOf(CG.readState(edit.file), keys.sprocket);
  assert(json.length === 1 && json[0].includes(R.SPROCKET_NEW), `setup: B's graph holds the file's Sprocket; got ${show(json).slice(0, 300)}`);
  const now = (after.sections || {}).widget || {};
  assert(after.json === 'held', `the field read finds Sprocket's stored JSON; got ${show(after.json)}`);
  assert(now.description === R.SPROCKET_NEW, `the field read shows the file's description, "${R.SPROCKET_NEW}"; got ${show(now.description)} (the stored copy kept v1's values: the bug of 2026-12-15)`);
  assert(now.size === R.SPROCKET_SIZE, `the field read shows the file's size, "${R.SPROCKET_SIZE}"; got ${show(now.size)}`);
  const entry = editStore[keys.sprocket];
  assert(isDerive(entry), `Sprocket's stored entry is stamped by the derive step; got ${show(entry && entry.rebuiltFrom)}`);
  assert(show(I.sortKeys(entry.data.widget)) === show(I.sortKeys(JSON.parse(json[0]).widget)), `its widget section is the graph's; stored ${show(entry.data.widget)}, graph ${show(JSON.parse(json[0]).widget)}`);
  const { rebuilt, notRebuilt } = cacheFields(d);
  assert(rebuilt.some((x) => x.key === keys.sprocket && x.name === 'Sprocket') && notRebuilt.length === 0, `the answer lists Sprocket as rebuilt, and nothing as not; got ${show([rebuilt, notRebuilt])}`);
});

test('RF2 [AC1; Decision 3]: a changed set\'s stored JSON holds the file\'s description, built by the set\'s deriver from the graph', async () => {
  const { v, base, keys, baseStore } = await main();
  const was = baseStore[keys.blue];
  assert(was && !show(was.data).includes(R.BLUE_DESCRIPTION), `setup: B's entry for Blue Widgets holds no description before; got ${show(was).slice(0, 300)}`);
  const w = R.fork(base, 'rebuild-fresh-setdesc');
  const r = R.runOn(w, [post('imp', 'owner', v.setDesc.bytes)], { label: 'rebuild-fresh-setdesc' });
  const d = answered(r, 'imp');
  assert(d.counts.changed === 1 && d.changed[0].key === keys.blue, `setup: the import changed Blue Widgets; got ${show(d.changed)}`);
  const entry = R.dumpStore(w.dir)[keys.blue];
  assert(entry && entry.data && entry.data.set && entry.data.set.description === R.BLUE_DESCRIPTION, `Blue Widgets' stored set section holds the file's description, "${R.BLUE_DESCRIPTION}"; got ${show(entry && entry.data && entry.data.set)}`);
  assert(entry.rebuiltFrom === 'derive:Set', `stamped by the set's deriver; got ${show(entry.rebuiltFrom)}`);
  assert(R.directOf(entry, 'elements').includes(keys.sprocket), `it still lists Sprocket among its elements; got ${show(R.directOf(entry, 'elements'))}`);
});

test('RF3 [AC2]: a newer import leaves every unchanged node\'s stored entry exactly as it was, and writes the store for the changed node alone', async () => {
  const { keys, baseStore, editRun, editStore } = await main();
  answered(editRun, 'v2');
  const puts = R.storePuts(editRun).map((p) => p.key);
  assert(puts.includes(keys.sprocket), `setup: the import wrote Sprocket's entry; got ${show(puts)}`);
  assert(puts.every((key) => key === keys.sprocket), `no store write for any key but Sprocket's; got ${show(puts)}`);
  const moved = Object.keys(baseStore).filter((key) => key !== keys.sprocket && !sameEntry(baseStore[key], editStore[key]));
  assert(!moved.length, `every other entry is as it was, content, updated time and stamp; these differ: ${show(moved)}`);
  assert(Object.keys(editStore).length === Object.keys(baseStore).length, `no entry added or removed; ${Object.keys(baseStore).length} before, ${Object.keys(editStore).length} after`);
});

test('RF4 [AC3]: the same file twice writes nothing to the store, and the answer lists nothing rebuilt', async () => {
  const { v, base, baseStore } = await main();
  const w = R.fork(base, 'rebuild-fresh-twice');
  const r = R.runOn(w, [post('again', 'owner', v.v1.bytes)], { label: 'rebuild-fresh-twice' });
  const d = answered(r, 'again');
  assert(d.change && d.change.id && d.counts.changed === 0 && d.counts.nodes === 0, `setup: the second import ran, all unchanged; got ${show(d.counts)}`);
  assert(R.storePuts(r).length === 0, `nothing written to the store; got ${show(R.storePuts(r))}`);
  const after = R.dumpStore(w.dir);
  const moved = Object.keys({ ...baseStore, ...after }).filter((key) => !sameEntry(baseStore[key], after[key]));
  assert(!moved.length, `every entry is as it was; these differ: ${show(moved)}`);
  const { rebuilt, notRebuilt } = cacheFields(d);
  assert(rebuilt.length === 0 && notRebuilt.length === 0 && d.cacheOutOfDate === 0, `the answer lists nothing rebuilt and cacheOutOfDate 0; got ${show([rebuilt, notRebuilt, d.cacheOutOfDate])}`);
});

test('RF5 [Decision 1]: a relationship whose properties alone change writes neither end\'s stored entry', async () => {
  const { v, base, keys, baseStore } = await main();
  const w = R.fork(base, 'rebuild-fresh-weight');
  const r = R.runOn(w, [post('imp', 'owner', v.weight.bytes)], { label: 'rebuild-fresh-weight' });
  const d = answered(r, 'imp');
  assert(d.counts.relationshipsChanged === 1 && d.change && d.change.id, `setup: the import gave Cog CITES Sprocket the file's weight; got ${show(d.counts)}`);
  const puts = R.storePuts(r).map((p) => p.key);
  assert(!puts.includes(keys.cog) && !puts.includes(keys.sprocket), `no store write for Cog or Sprocket; got ${show(puts)}`);
  const after = R.dumpStore(w.dir);
  for (const n of ['cog', 'sprocket']) assert(sameEntry(baseStore[keys[n]], after[keys[n]]), `${n}'s entry is as it was`);
  const { rebuilt } = cacheFields(d);
  assert(rebuilt.length === 0, `the answer lists nothing rebuilt; got ${show(rebuilt)}`);
});

test('RF6 [regression: a first import]: every node made gets an entry the derive step stamped, and the answer lists each', async () => {
  const { base, baseStore } = await main();
  const d = base.answer;
  const entry = I.importEntries(base.state).find((e) => e.tapestryKey === (d.change && d.change.id));
  const added = entry && entry.changes.find((c) => c.change === 'nodes-added');
  assert(added && Array.isArray(added.nodes) && added.nodes.length === 32, `setup: the first import made the file's 32 nodes; got ${show(added)}`);
  const missing = added.nodes.filter((key) => !isDerive(baseStore[key]));
  assert(!missing.length, `every node made has an entry stamped by the derive step; these haven't: ${show(missing.map((key) => [key, baseStore[key] && baseStore[key].rebuiltFrom]))}`);
  const wrong = added.nodes.filter((key) => (((baseStore[key].data || {}).graphContext || {}).identifiers || {}).tapestryKey !== key);
  assert(!wrong.length, `each entry is its own node's; these name another: ${show(wrong)}`);
  const { rebuilt, notRebuilt } = cacheFields(d);
  for (const key of added.nodes) assert(rebuilt.some((x) => x.key === key), `cacheRebuilt lists the made node ${key}; got ${show(rebuilt.map((x) => x.key))}`);
  assert(notRebuilt.length === 0, `nothing in cacheNotRebuilt; got ${show(notRebuilt)}`);
});

test('RF7 [ADR Consequences: a first import]: each of B\'s nodes at the far end of a restored link gets an entry that names the imported node', async () => {
  const { base, baseStore } = await main();
  const restored = I.reportsOf(base.answer, 'link-restored');
  assert(restored.length > 0, `setup: the first import restored links to B's own nodes; got ${show(I.reportsOf(base.answer))}`);
  let checked = 0;
  for (const x of restored) {
    const far = I.keyAt(base.state, x.other);
    const near = I.keyAt(base.state, x.node);
    if (!far || !near) continue;
    const e = baseStore[far];
    assert(isDerive(e), `the far end ${x.otherName || x.other} has an entry stamped by the derive step; got ${show(e && e.rebuiltFrom)}`);
    assert(show(e.data.graphContext || {}).includes(near), `its stored graphContext names ${x.name || x.node} (${near}), the node the restored ${x.type} reaches; got ${show(e.data.graphContext).slice(0, 400)}`);
    checked += 1;
  }
  assert(checked > 0, 'setup: at least one restored link has both ends keyed on B');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
