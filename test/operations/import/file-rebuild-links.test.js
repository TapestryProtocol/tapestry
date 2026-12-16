'use strict';
/**
 * import file — a membership change counts as a change for the stored Tapestry JSON (owner decision 1, 2026-12-16): both
 * ends of a relationship the import adds or removes are rebuilt from the graph, end to end. Run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.md (owner decision 1; AC1,
 *          AC2)
 *   ADR:   engineering-team/decisions/firmware-from-file/0003-newer-import-refreshes-stored-json.md (Decision 1, step 3;
 *          answer 4; Consequences: "An existing set that gains a made element shows it in its stored elements")
 *   Plan:  engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.test-plan.md
 *
 * Stack-free, and no live Neo4j: as file-rebuild-fresh.test.js, the REAL refreshFromGraph and derivers over the Cypher
 * engine's graph (test/helpers/neo4jDriverOverGraphFake.js) and the run's own LMDB store, B starting from v1 of world A's
 * "Widgets and Gadgets" dummy (test/helpers/fileRebuildFixtures.js; generic made-up data). In versions in and v1, Sprocket
 * and Shelf's own labels, properties and tags are the same: only the link between them differs.
 *
 *   LK1  an unchanged element put into an existing set (version in): Sprocket's stored entry names Shelf among the sets
 *        it is an element of, and Shelf's names Sprocket among its elements, both stamped by the derive step
 *   LK2  in LK1's import, the store is written for Sprocket and Shelf alone, and every other entry is as it was
 *   LK3  taken out again (v1 after version in): both ends written again; Sprocket's entry no longer names Shelf (and
 *        still names Blue Widgets), and Shelf's no longer names Sprocket
 *   LK4  a new element made in an existing, unchanged set (version newInSet): Blue Widgets' entry names Gear among its
 *        elements, beside Sprocket; Gear's entry, stamped by the derive step, names Blue Widgets; Gear's field read
 *        shows its description
 *
 * EXPECTED at Test Design: LK1 and LK4 fail at the set's or the element's stored links (today's import rebuilds only
 * what it made or changed, so a node whose links alone changed keeps its old links); LK2 and LK3 at the store writes for
 * the two ends (today there are none; LK3 checks them first, since an entry never rebuilt with the link would also not
 * name it).
 */

const S = require('../../helpers/graphOpsSuite');
const I = require('../../helpers/fileImportFixtures');
const R = require('../../helpers/fileRebuildFixtures');
const CG = require('../../helpers/cypherGraphFake');

const { assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — a membership change rebuilds both ends\' stored JSON (the real derive step)');
const { post } = I;

function answered(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} answers 200 with success; got ${x.status} ${show(x.body).slice(0, 900)}`);
  return x.body.data;
}
const isDerive = (e) => !!e && typeof e.rebuiltFrom === 'string' && e.rebuiltFrom.startsWith('derive:');
const sameEntry = (a, b) => show(I.sortKeys(a)) === show(I.sortKeys(b));

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const v = await R.versions();
    const base = await R.baseB({ real: true, label: 'rebuild-links-b1' });
    const k = base.key;
    const keys = { sprocket: k(R.named(v.v1.doc, /:sprocket-/)), shelf: k(R.named(v.v1.doc, /:shelf-/)), blue: k(R.named(v.v1.doc, /:blue-widgets-/)) };
    for (const [n, key] of Object.entries(keys)) if (!key) throw R.setupFail(`B holds no ${n} after v1`);
    const baseStore = R.dumpStore(base.dir);
    if (R.directOf(baseStore[keys.sprocket], 'elementOf').includes(keys.shelf)) throw R.setupFail('Sprocket is already stored as an element of Shelf after v1');
    if (!R.directOf(baseStore[keys.sprocket], 'elementOf').includes(keys.blue)) throw R.setupFail(`Sprocket isn't stored as an element of Blue Widgets after v1; got ${show(baseStore[keys.sprocket]).slice(0, 300)}`);

    // In, then out again, on one copy of B.
    const w = R.fork(base, 'rebuild-links-inout');
    const inRun = R.runOn(w, [post('dry', 'owner', v.in.bytes, { dryRun: true }), post('in', 'owner', v.in.bytes)], { label: 'rebuild-links-in' });
    const inStore = R.dumpStore(w.dir);
    const outRun = R.runOn(w, [post('dry', 'owner', v.v1.bytes, { dryRun: true }), post('out', 'owner', v.v1.bytes)], { label: 'rebuild-links-out' });
    const outStore = R.dumpStore(w.dir);
    return { v, base, keys, baseStore, inRun, inStore, outRun, outStore };
  })();
  return MAIN;
}

test('LK1 [owner decision 1]: an unchanged element put into an existing set: both stored entries show the new link', async () => {
  const { keys, inRun, inStore } = await main();
  const dry = answered(inRun, 'dry');
  answered(inRun, 'in');
  assert(dry.counts.changed === 0 && dry.counts.relationships === 1, `setup: the file adds Shelf HAS_ELEMENT Sprocket and changes no node's own content; got ${show(dry.counts)}`);
  const sprocket = inStore[keys.sprocket];
  const shelf = inStore[keys.shelf];
  assert(R.directOf(sprocket, 'elementOf').includes(keys.shelf), `Sprocket's stored entry names Shelf among the sets it is an element of; got ${show(R.directOf(sprocket, 'elementOf'))}`);
  assert(R.directOf(sprocket, 'elementOf').includes(keys.blue), `and still Blue Widgets; got ${show(R.directOf(sprocket, 'elementOf'))}`);
  assert(R.directOf(shelf, 'elements').includes(keys.sprocket), `Shelf's stored entry names Sprocket among its elements; got ${show(R.directOf(shelf, 'elements'))}`);
  assert(isDerive(sprocket) && isDerive(shelf), `both stamped by the derive step; got ${show([sprocket && sprocket.rebuiltFrom, shelf && shelf.rebuiltFrom])}`);
});

test('LK2 [owner decision 1; AC2]: the store is written for the two ends alone; every other entry is as it was', async () => {
  const { keys, baseStore, inRun, inStore } = await main();
  answered(inRun, 'in');
  const puts = [...new Set(R.storePuts(inRun).map((p) => p.key))].sort();
  assert(show(puts) === show([keys.sprocket, keys.shelf].sort()), `store writes for Sprocket and Shelf, and no other key; got ${show(puts)}`);
  const moved = Object.keys(baseStore).filter((key) => key !== keys.sprocket && key !== keys.shelf && !sameEntry(baseStore[key], inStore[key]));
  assert(!moved.length, `every other entry is as it was; these differ: ${show(moved)}`);
});

test('LK3 [owner decision 1]: taken out of the set again: neither stored entry names the other', async () => {
  const { keys, outRun, outStore } = await main();
  const dry = answered(outRun, 'dry');
  answered(outRun, 'out');
  assert(dry.counts.changed === 0 && dry.counts.relationshipsRemoved === 1, `setup: the file removes Shelf HAS_ELEMENT Sprocket and changes no node's own content; got ${show(dry.counts)}`);
  // Rebuilt by this import, not merely never rebuilt with the link (which would also leave Shelf unnamed).
  const puts = [...new Set(R.storePuts(outRun).map((p) => p.key))].sort();
  assert(show(puts) === show([keys.sprocket, keys.shelf].sort()), `the import that takes Sprocket out writes the store for Sprocket and Shelf, and no other key; got ${show(puts)}`);
  const sprocket = outStore[keys.sprocket];
  const shelf = outStore[keys.shelf];
  assert(!R.directOf(sprocket, 'elementOf').includes(keys.shelf), `Sprocket's stored entry no longer names Shelf; got ${show(R.directOf(sprocket, 'elementOf'))}`);
  assert(R.directOf(sprocket, 'elementOf').includes(keys.blue), `it still names Blue Widgets; got ${show(R.directOf(sprocket, 'elementOf'))}`);
  assert(!R.directOf(shelf, 'elements').includes(keys.sprocket), `Shelf's stored entry no longer names Sprocket among its elements; got ${show(R.directOf(shelf, 'elements'))}`);
  assert(isDerive(sprocket) && isDerive(shelf), `both stamped by the derive step; got ${show([sprocket && sprocket.rebuiltFrom, shelf && shelf.rebuiltFrom])}`);
});

test('LK4 [owner decision 1; ADR Consequences]: a new element made in an existing, unchanged set: the set\'s stored entry lists it', async () => {
  const { v, base, keys } = await main();
  const w = R.fork(base, 'rebuild-links-gear');
  const r = R.runOn(w, [post('dry', 'owner', v.newInSet.bytes, { dryRun: true }), post('imp', 'owner', v.newInSet.bytes)], { label: 'rebuild-links-gear' });
  const dry = answered(r, 'dry');
  answered(r, 'imp');
  assert(dry.counts.nodes === 1 && dry.counts.changed === 0, `setup: Gear to make, no node to change; got ${show(dry.counts)}`);
  const gear = R.keysOnB(CG.readState(w.file), v.newInSet.doc)(R.named(v.newInSet.doc, /:gear-/));
  assert(gear, 'setup: Gear was made on B');
  const store = R.dumpStore(w.dir);
  const blue = store[keys.blue];
  assert(R.directOf(blue, 'elements').includes(gear), `Blue Widgets' stored entry names Gear among its elements; got ${show(R.directOf(blue, 'elements'))} (Gear ${gear})`);
  assert(R.directOf(blue, 'elements').includes(keys.sprocket), `beside Sprocket; got ${show(R.directOf(blue, 'elements'))}`);
  assert(isDerive(blue), `stamped by the derive step; got ${show(blue && blue.rebuiltFrom)}`);
  assert(isDerive(store[gear]) && R.directOf(store[gear], 'elementOf').includes(keys.blue), `Gear's entry, stamped by the derive step, names Blue Widgets; got ${show(store[gear]).slice(0, 300)}`);
  const f = answered(R.runOn(w, [R.fields('gear', gear)], { label: 'rebuild-links-gear-read' }), 'gear');
  assert(((f.sections || {}).widget || {}).description === R.GEAR_DESCRIPTION, `Gear's field read shows its description; got ${show(f.sections)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
