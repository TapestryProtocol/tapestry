'use strict';
/**
 * import file — after the commit, which nodes it asks to rebuild their stored Tapestry JSON, and what its answer says
 * about them. Run by test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.md (AC1–AC5; owner
 *          decision 1)
 *   ADR:   engineering-team/decisions/firmware-from-file/0003-newer-import-refreshes-stored-json.md (Decisions 1, 2 and 4;
 *          the owner's decisions above its Consequences)
 *   Plan:  engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.test-plan.md
 *
 * Stack-free: the real catalog over the Cypher engine's graph, as instance B, importing versions of world A's
 * "Widgets and Gadgets" dummy (test/helpers/fileRebuildFixtures.js; generic made-up data). refreshFromGraph here is the
 * harness's stand-in (test/helpers/refreshFromGraphStub.js): it answers the outcome a case gives it and records each call
 * with the json tags the node held when it ran, so these cases pin the wiring: which keys, in what order, after the
 * commit, and how each outcome lands in the answer. What the real derive step then stores is
 * file-rebuild-fresh.test.js's, file-rebuild-links.test.js's and file-rebuild-kept.test.js's.
 *
 *   RA1  [AC1, AC2] a changed element (Sprocket, its fields edited): one call, for it, after the commit (the node held
 *        the file's json when it ran); no call for any node the file leaves as it is; the answer lists it in
 *        cacheRebuilt, by key and name, with cacheNotRebuilt empty and cacheOutOfDate 0
 *   RA2  [AC1] a changed set (Blue Widgets' description): one call, for it, after the commit; listed in cacheRebuilt
 *   RA3  [AC3] the same file twice: no call at all; cacheRebuilt and cacheNotRebuilt empty, cacheOutOfDate 0
 *   RA4  [owner decision 1] an unchanged element put into an existing set: calls for the element and the set, and no
 *        other; both in cacheRebuilt; neither counted or listed as "to change", in the preview or the import
 *   RA5  [owner decision 1] taken out of it again: calls for the element and the set, and no other
 *   RA6  [owner decision 1] a new element made in an existing, unchanged set: calls for the new element, then the set,
 *        and no other; the set is not "to change"
 *   RA7  [Decision 1] a relationship whose properties alone change: no call; cacheRebuilt empty
 *   RA8  [AC5] a refresh that fails: the import still answers success, the graph holds the file's version and the change
 *        entry is written; cacheNotRebuilt names the node, by key and name, with outcome failed and why; cacheOutOfDate 1
 *   RA9  [AC4, AC5] a refresh that keeps the stored entry: cacheNotRebuilt names it, with outcome kept and why;
 *        cacheOutOfDate 1
 *   RA10 [Decision 2] a node no deriver takes (outcome none): in neither list; cacheOutOfDate 0
 *   RA11 [Decision 4; the owner's decision 1 on the preview] a dry run asks for no rebuild and answers none of
 *        cacheRebuilt, cacheNotRebuilt and cacheOutOfDate
 *   RA12 [regression: a first import] every node made is rebuilt once, and so is the far end of each link restored; no
 *        node twice; the made come first; cacheRebuilt follows the calls' order
 *   RA13 [Decision 4] the declaration's result names cacheRebuilt and cacheNotRebuilt, in its schema and description;
 *        docs/TAPESTRY_GRAPH_FILE.md names both
 *   RA14 [Decision 2] the derive step cannot even be loaded: the import still answers success and is committed, and
 *        every node it would have rebuilt is in cacheNotRebuilt, failed, with the error as why
 *
 * EXPECTED at Test Design: every case fails. RA1, RA2, RA4–RA6, RA8, RA10 and RA12 at the refresh calls (today's
 * import never calls refreshFromGraph); RA3, RA7, RA9, RA11 and RA14 at the answer's missing cacheRebuilt (RA7 and RA11
 * also hold guards that pass today: no call for a relationship's properties alone, none in a dry run); RA13 at the
 * declaration's result schema.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const I = require('../../helpers/fileImportFixtures');
const R = require('../../helpers/fileRebuildFixtures');
const CG = require('../../helpers/cypherGraphFake');

const { ROOT, assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — what it asks to rebuild after the commit, and what its answer says');
const { post } = I;

function answered(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} answers 200 with success; got ${x.status} ${show(x.body).slice(0, 900)}`);
  return x.body.data;
}
const keysCalled = (r) => R.refreshCalls(r).map((c) => c.key);
const sameSet = (a, b) => show([...a].sort()) === show([...b].sort());
/** The answer's cache fields, as a real import must carry them (Decision 4). */
function cacheFields(d) {
  assert(Array.isArray(d.cacheRebuilt), `the answer carries cacheRebuilt, a list (ADR 0003 Decision 4); got ${show(d.cacheRebuilt)}`);
  assert(Array.isArray(d.cacheNotRebuilt), `the answer carries cacheNotRebuilt, a list (ADR 0003 Decision 4); got ${show(d.cacheNotRebuilt)}`);
  assert(d.cacheOutOfDate === d.cacheNotRebuilt.length, `cacheOutOfDate is cacheNotRebuilt's length, ${d.cacheNotRebuilt.length}; got ${show(d.cacheOutOfDate)}`);
  return { rebuilt: d.cacheRebuilt, notRebuilt: d.cacheNotRebuilt };
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const v = await R.versions();
    const base = await R.baseB({ real: false, label: 'rebuild-answer-b1' });
    const k = base.key;
    const keys = {
      sprocket: k(R.named(v.v1.doc, /:sprocket-/)),
      blue: k(R.named(v.v1.doc, /:blue-widgets-/)),
      shelf: k(R.named(v.v1.doc, /:shelf-/)),
      cog: k(R.named(v.v1.doc, /:cog-/)),
    };
    for (const [n, key] of Object.entries(keys)) if (!key) throw R.setupFail(`B holds no ${n} after v1`);
    const on = (label, requests, opts = {}) => { const w = R.fork(base, label); const r = R.runOn(w, requests, { real: false, label, ...opts }); return { ...r, where: w, after: () => CG.readState(w.file) }; };
    return { v, base, keys, on };
  })();
  return MAIN;
}

test('RA1 [AC1, AC2]: a changed element is rebuilt after the commit, alone, and listed in cacheRebuilt', async () => {
  const { v, keys, on } = await main();
  const r = on('rebuild-answer-edit', [post('imp', 'owner', v.edit.bytes)]);
  const d = answered(r, 'imp');
  assert(d.counts.changed === 1 && d.changed[0].key === keys.sprocket, `setup: the import changed Sprocket alone; got ${show(d.changed)}`);
  const calls = R.refreshCalls(r);
  assert(calls.length === 1 && calls[0].key === keys.sprocket, `one refresh, for Sprocket, and none for a node the file leaves as it is; got ${show(calls.map((c) => c.key))}`);
  assert((calls[0].json || []).some((j) => String(j).includes(R.SPROCKET_NEW)), `the refresh ran after the commit: Sprocket's json tag then held the file's description; got ${show(calls[0].json).slice(0, 300)}`);
  const { rebuilt, notRebuilt } = cacheFields(d);
  assert(show(rebuilt) === show([{ key: keys.sprocket, name: 'Sprocket' }]), `cacheRebuilt names Sprocket by key and name; got ${show(rebuilt)}`);
  assert(notRebuilt.length === 0, `nothing in cacheNotRebuilt; got ${show(notRebuilt)}`);
});

test('RA2 [AC1]: a changed set is rebuilt after the commit and listed in cacheRebuilt', async () => {
  const { v, keys, on } = await main();
  const r = on('rebuild-answer-setdesc', [post('imp', 'owner', v.setDesc.bytes)]);
  const d = answered(r, 'imp');
  assert(d.counts.changed === 1 && d.changed[0].key === keys.blue, `setup: the import changed Blue Widgets alone; got ${show(d.changed)}`);
  const calls = R.refreshCalls(r);
  assert(calls.length === 1 && calls[0].key === keys.blue, `one refresh, for Blue Widgets; got ${show(calls.map((c) => c.key))}`);
  assert((calls[0].json || []).some((j) => String(j).includes(R.BLUE_DESCRIPTION)), `the refresh ran after the commit; got ${show(calls[0].json).slice(0, 300)}`);
  const { rebuilt } = cacheFields(d);
  assert(show(rebuilt) === show([{ key: keys.blue, name: 'Blue Widgets' }]), `cacheRebuilt names Blue Widgets; got ${show(rebuilt)}`);
});

test('RA3 [AC3]: the same file twice asks for no rebuild, and the answer says none was', async () => {
  const { v, on } = await main();
  const r = on('rebuild-answer-twice', [post('again', 'owner', v.v1.bytes)]);
  const d = answered(r, 'again');
  assert(d.counts.unchanged > 0 && d.counts.changed === 0 && d.counts.nodes === 0 && d.change && d.change.id, `setup: the second import ran, all unchanged; got ${show(d.counts)}`);
  assert(keysCalled(r).length === 0, `no refresh at all; got ${show(keysCalled(r))}`);
  const { rebuilt, notRebuilt } = cacheFields(d);
  assert(rebuilt.length === 0 && notRebuilt.length === 0 && d.cacheOutOfDate === 0, `cacheRebuilt and cacheNotRebuilt empty, cacheOutOfDate 0; got ${show([rebuilt, notRebuilt, d.cacheOutOfDate])}`);
});

test('RA4 [owner decision 1]: an unchanged element put into an existing set: both rebuilt, neither "to change"', async () => {
  const { v, keys, on } = await main();
  const r = on('rebuild-answer-in', [post('dry', 'owner', v.in.bytes, { dryRun: true }), post('imp', 'owner', v.in.bytes)]);
  const dry = answered(r, 'dry');
  const d = answered(r, 'imp');
  for (const [name, x] of [['the preview', dry], ['the import', d]]) {
    assert(x.counts.changed === 0 && Array.isArray(x.changed) && x.changed.length === 0, `${name}: a node whose links alone change is not "to change" (owner, 2026-12-16); got ${show(x.counts)} ${show(x.changed)}`);
    assert(x.counts.relationships === 1, `${name}: one relationship to add, Shelf HAS_ELEMENT Sprocket; got ${show(x.counts)}`);
  }
  assert(sameSet(keysCalled(r), [keys.sprocket, keys.shelf]) && keysCalled(r).length === 2, `refreshes for Sprocket and Shelf, once each, and no other; got ${show(keysCalled(r))}`);
  const { rebuilt } = cacheFields(d);
  assert(sameSet(rebuilt.map((x) => `${x.key} ${x.name}`), [`${keys.sprocket} Sprocket`, `${keys.shelf} Shelf`]), `cacheRebuilt names Sprocket and Shelf; got ${show(rebuilt)}`);
});

test('RA5 [owner decision 1]: taken out of the set again: both rebuilt, no other', async () => {
  const { v, keys, base } = await main();
  const w = R.fork(base, 'rebuild-answer-out');
  answered(R.runOn(w, [post('in', 'owner', v.in.bytes)], { real: false, label: 'rebuild-answer-out-1' }), 'in');
  const r = R.runOn(w, [post('dry', 'owner', v.v1.bytes, { dryRun: true }), post('out', 'owner', v.v1.bytes)], { real: false, label: 'rebuild-answer-out-2' });
  const dry = answered(r, 'dry');
  const d = answered(r, 'out');
  assert(dry.counts.relationshipsRemoved === 1 && dry.counts.changed === 0, `setup: one relationship to remove, Shelf HAS_ELEMENT Sprocket, and nothing to change; got ${show(dry.counts)}`);
  assert(sameSet(keysCalled(r), [keys.sprocket, keys.shelf]) && keysCalled(r).length === 2, `refreshes for Sprocket and Shelf, once each, and no other; got ${show(keysCalled(r))}`);
  const { rebuilt } = cacheFields(d);
  assert(sameSet(rebuilt.map((x) => x.key), [keys.sprocket, keys.shelf]), `cacheRebuilt names both; got ${show(rebuilt)}`);
});

test('RA6 [owner decision 1]: a new element made in an existing, unchanged set: the new element, then the set, rebuilt', async () => {
  const { v, keys, on } = await main();
  const r = on('rebuild-answer-gear', [post('dry', 'owner', v.newInSet.bytes, { dryRun: true }), post('imp', 'owner', v.newInSet.bytes)]);
  const dry = answered(r, 'dry');
  const d = answered(r, 'imp');
  assert(dry.counts.nodes === 1 && dry.counts.changed === 0 && !dry.changed.some((x) => x.key === keys.blue), `setup: Gear to make, Blue Widgets not "to change"; got ${show(dry.counts)} ${show(dry.changed)}`);
  const gearKey = R.keysOnB(r.after(), v.newInSet.doc)(R.named(v.newInSet.doc, /:gear-/));
  assert(gearKey, 'setup: Gear was made on B');
  assert(show(keysCalled(r)) === show([gearKey, keys.blue]), `refreshes for Gear (made), then Blue Widgets (its new element), and no other; got ${show(keysCalled(r))} (Gear ${gearKey}, Blue Widgets ${keys.blue})`);
  const { rebuilt } = cacheFields(d);
  assert(show(rebuilt.map((x) => x.key)) === show([gearKey, keys.blue]) && rebuilt[0].name === 'Gear' && rebuilt[1].name === 'Blue Widgets', `cacheRebuilt names Gear, then Blue Widgets; got ${show(rebuilt)}`);
});

test('RA7 [Decision 1]: a relationship whose properties alone change asks for no rebuild', async () => {
  const { v, on } = await main();
  const r = on('rebuild-answer-weight', [post('imp', 'owner', v.weight.bytes)]);
  const d = answered(r, 'imp');
  assert(d.counts.relationshipsChanged === 1 && d.counts.changed === 0 && d.change && d.change.id, `setup: the import gave Cog CITES Sprocket its new weight, and nothing else; got ${show(d.counts)}`);
  assert(keysCalled(r).length === 0, `no refresh, for Cog, Sprocket or any node; got ${show(keysCalled(r))}`);
  const { rebuilt, notRebuilt } = cacheFields(d);
  assert(rebuilt.length === 0 && notRebuilt.length === 0, `nothing listed; got ${show([rebuilt, notRebuilt])}`);
});

test('RA8 [AC5]: a refresh that fails: the import still succeeds and is committed, and the answer names the node as failed', async () => {
  const { v, keys, on, base } = await main();
  const r = on('rebuild-answer-failed', [post('imp', 'owner', v.edit.bytes)], { refreshStub: { byKey: { [keys.sprocket]: 'failed' } } });
  const d = answered(r, 'imp');
  assert(keysCalled(r).includes(keys.sprocket), `the import asked refreshFromGraph to rebuild Sprocket, after the commit (ADR 0003 Decision 2); got ${show(keysCalled(r))}`);
  const { rebuilt, notRebuilt } = cacheFields(d);
  assert(notRebuilt.length === 1, `one node not rebuilt; got ${show(notRebuilt)}`);
  const x = notRebuilt[0];
  assert(x.key === keys.sprocket && x.name === 'Sprocket' && x.outcome === 'failed' && typeof x.why === 'string' && x.why.length > 0, `cacheNotRebuilt names Sprocket by key and name, outcome failed, with why; got ${show(x)}`);
  assert(!rebuilt.some((y) => y.key === keys.sprocket), `Sprocket is not in cacheRebuilt; got ${show(rebuilt)}`);
  assert(d.cacheOutOfDate === 1, `cacheOutOfDate is 1; got ${show(d.cacheOutOfDate)}`);
  const after = r.after();
  assert(R.jsonTagsOf(after, keys.sprocket).some((j) => j.includes(R.SPROCKET_NEW)), `the graph holds the file's Sprocket: the import committed; got ${show(R.jsonTagsOf(after, keys.sprocket)).slice(0, 300)}`);
  assert(I.importEntries(after).length === I.importEntries(base.state).length + 1, 'the import\'s change entry is written');
});

test('RA9 [AC4, AC5]: a refresh that keeps the stored entry: the answer names the node as kept', async () => {
  const { v, keys, on } = await main();
  const r = on('rebuild-answer-kept', [post('imp', 'owner', v.edit.bytes)], { refreshStub: { byKey: { [keys.sprocket]: 'kept' } } });
  const d = answered(r, 'imp');
  const { rebuilt, notRebuilt } = cacheFields(d);
  assert(notRebuilt.length === 1 && notRebuilt[0].key === keys.sprocket && notRebuilt[0].name === 'Sprocket' && notRebuilt[0].outcome === 'kept'
    && typeof notRebuilt[0].why === 'string' && notRebuilt[0].why.length > 0, `cacheNotRebuilt names Sprocket, outcome kept, with why; got ${show(notRebuilt)}`);
  assert(!rebuilt.some((y) => y.key === keys.sprocket), `Sprocket is not in cacheRebuilt; got ${show(rebuilt)}`);
  assert(d.cacheOutOfDate === 1, `cacheOutOfDate is 1; got ${show(d.cacheOutOfDate)}`);
});

test('RA10 [Decision 2]: a node no deriver takes (outcome none) is in neither list', async () => {
  const { v, keys, on } = await main();
  const r = on('rebuild-answer-none', [post('imp', 'owner', v.edit.bytes)], { refreshStub: { outcome: 'none' } });
  const d = answered(r, 'imp');
  assert(keysCalled(r).includes(keys.sprocket), `the import asked refreshFromGraph to rebuild Sprocket, after the commit (ADR 0003 Decision 2); got ${show(keysCalled(r))}`);
  const { rebuilt, notRebuilt } = cacheFields(d);
  assert(rebuilt.length === 0 && notRebuilt.length === 0 && d.cacheOutOfDate === 0, `neither list names it, and cacheOutOfDate is 0; got ${show([rebuilt, notRebuilt, d.cacheOutOfDate])}`);
});

test('RA11 [Decision 4]: a dry run asks for no rebuild and answers none of the cache fields', async () => {
  const { v, on } = await main();
  for (const [name, ver] of [['edit', v.edit], ['in', v.in]]) {
    const r = on(`rebuild-answer-dry-${name}`, [post('dry', 'owner', ver.bytes, { dryRun: true })]);
    const d = answered(r, 'dry');
    assert(d.dryRun === true && d.counts, `setup: the dry run of version ${name} answered its plan; got ${show(d).slice(0, 300)}`);
    assert(keysCalled(r).length === 0, `version ${name}: a dry run asks for no rebuild; got ${show(keysCalled(r))}`);
    for (const f of ['cacheRebuilt', 'cacheNotRebuilt', 'cacheOutOfDate']) assert(!(f in d), `version ${name}: a dry run answers no ${f}; got ${show(d[f])}`);
  }
  // And the real import does carry them, so the absence above is the dry run's.
  const r = on('rebuild-answer-dry-real', [post('imp', 'owner', v.edit.bytes)]);
  cacheFields(answered(r, 'imp'));
});

test('RA12 [regression: a first import]: every node made is rebuilt once, and so is each restored link\'s far end; the made first', async () => {
  const { base } = await main();
  const d = base.answer;
  const calls = keysCalled(base.run);
  const st = base.state;
  assert(d.change && d.change.id, `setup: the first import answered a change entry; got ${show(d).slice(0, 300)}`);
  const entry = I.importEntries(st).find((e) => e.tapestryKey === d.change.id);
  const added = entry && entry.changes.find((c) => c.change === 'nodes-added');
  assert(added && Array.isArray(added.nodes) && added.nodes.length === 32, `setup: the change entry names the 32 nodes made; got ${show(added)}`);
  const restored = I.reportsOf(d, 'link-restored');
  const farEnds = [...new Set(restored.map((x) => I.keyAt(st, x.other)).filter(Boolean))];
  assert(restored.length > 0 && farEnds.length > 0, `setup: the first import restored links to B's own nodes; got ${show(restored).slice(0, 300)}`);
  assert(new Set(calls).size === calls.length, `no node is refreshed twice; got ${show(calls)}`);
  for (const key of added.nodes) assert(calls.includes(key), `the made node ${key} is refreshed; got ${show(calls)}`);
  for (const key of farEnds) assert(calls.includes(key), `the restored link's far end ${key} is refreshed (ADR 0003 Consequences); got ${show(calls)}`);
  assert(sameSet(calls.slice(0, added.nodes.length), added.nodes), `the made nodes come first; got ${show(calls.slice(0, added.nodes.length))}`);
  const { rebuilt, notRebuilt } = cacheFields(d);
  assert(show(rebuilt.map((x) => x.key)) === show(calls), `cacheRebuilt lists each node refreshed, in the calls' order; got ${show(rebuilt.map((x) => x.key))} for ${show(calls)}`);
  assert(notRebuilt.length === 0, `nothing in cacheNotRebuilt; got ${show(notRebuilt)}`);
});

test('RA14 [Decision 2]: the derive step cannot be loaded: the import still succeeds, and every listed node is reported failed', async () => {
  const { v, keys, on, base } = await main();
  const r = on('rebuild-answer-noload', [post('imp', 'owner', v.newInSet.bytes)], { preload: [R.DERIVE_FAILS] });
  const d = answered(r, 'imp');
  const after = r.after();
  const gear = R.keysOnB(after, v.newInSet.doc)(R.named(v.newInSet.doc, /:gear-/));
  assert(gear, 'the import committed: Gear is on B');
  assert(I.importEntries(after).length === I.importEntries(base.state).length + 1, 'the import\'s change entry is written');
  const { rebuilt, notRebuilt } = cacheFields(d);
  assert(rebuilt.length === 0, `nothing rebuilt; got ${show(rebuilt)}`);
  assert(show(notRebuilt.map((x) => x.key)) === show([gear, keys.blue]), `Gear, then Blue Widgets, the nodes it would have rebuilt, are in cacheNotRebuilt; got ${show(notRebuilt)}`);
  for (const x of notRebuilt) assert(x.outcome === 'failed' && /fail to load|tapestry-derive/.test(String(x.why)), `each failed, the load\'s error as why; got ${show(x)}`);
  assert(notRebuilt[0].name === 'Gear' && notRebuilt[1].name === 'Blue Widgets', `each named; got ${show(notRebuilt)}`);
});

test('RA13 [Decision 4]: the declaration and the file format\'s doc name cacheRebuilt and cacheNotRebuilt', () => {
  const decl = require(path.join(ROOT, 'src/operations/catalog/import/file.js'));
  const props = (decl.result && decl.result.schema && decl.result.schema.properties) || {};
  for (const f of ['cacheRebuilt', 'cacheNotRebuilt']) {
    assert(props[f] && props[f].type === 'array', `the result schema has ${f}, a list; got ${show(props[f])}`);
    assert(String(decl.result.description).includes(f), `the result's description names ${f}`);
  }
  const doc = fs.readFileSync(path.join(ROOT, 'docs/TAPESTRY_GRAPH_FILE.md'), 'utf8');
  for (const f of ['cacheRebuilt', 'cacheNotRebuilt']) assert(doc.includes(f), `docs/TAPESTRY_GRAPH_FILE.md names ${f} (ADR 0003 Implementation notes, Docs)`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
