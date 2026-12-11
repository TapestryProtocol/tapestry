'use strict';
/**
 * import file — a newer version of a tapestry already imported. Run by test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/3-import-a-newer-version.md (AC1–AC7; lighter process, no
 *          separate ADR or test plan: the story's Approach is the design)
 *   Builds on ADR engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md (Decisions 2, 5–9)
 *
 * Stack-free, as file-round-trip.test.js. World A's file of the extended "Widgets and Gadgets" dummy
 * (test/helpers/fileImportFixtures.js; generic made-up data, never the real firmware) is imported into instance B
 * (version one). Then the tapestry changes on world A and A exports it again (version two):
 *   - Sprocket's name and tapestryValue change (a property edit);
 *   - gadget's header gains a tag (a tag change);
 *   - Blue Widgets gains or loses the ListItem label (a label change);
 *   - Cog CITES Sprocket is deleted (a relationship removed) and Sprocket CITES Cog, weight 7, made (one added);
 *   - Gear, a new element of widget in Blue Widgets, is made by graph create-element (a new node);
 *   - Shelf is deleted (a node dropped from the file);
 *   - alice's cat header, another author's, is given a new tapestryValue (the file's copy differs from B's).
 * On B, before version two arrives: Cog is edited here (its name, and a tag of its own), and Bench, a node of B's
 * outside the tapestry, CITES Sprocket and links tapestry:<Sprocket's key> in a tag.
 *
 *   FU1  [AC1] every own node of version two B held ends with exactly the file's portable labels, kept properties and
 *        tags, under B's key, addresses and keys
 *   FU2  [AC1] a node in the file but not here (Gear) is made at its address here, with a key of its own
 *   FU3  [AC1] a node edited here (Cog) is overwritten by the file's version: its name, and its tag of its own gone
 *   FU4  [AC2] every node already here keeps its tapestryKey; Bench's CITES to Sprocket and its tapestry: link still
 *        name Sprocket; the file's {{KEY:…}} links name the kept keys
 *   FU5  [AC3] between two nodes of the file the relationships are exactly the file's: Cog CITES Sprocket gone, Sprocket
 *        CITES Cog made with its integer weight; relationships to nodes outside the file are as they were
 *   FU6  [AC4] Shelf, which version two no longer holds, stays as it was and is reported no-longer-in-file, in the
 *        preview and the import; no node at all is deleted
 *   FU7  [AC5] the preview counts the nodes it would create, change and leave unchanged, and the relationships it
 *        would add and remove; it names each node it would change and no other; it changes nothing; the import's
 *        counts and changed list are the preview's
 *   FU8  [AC5] the same file twice: the second is all unchanged, writes nothing of the tapestry's, and its change
 *        entry says so (nodes-added, nodes-changed, relationships-added and relationships-removed all 0)
 *   FU9  [AC6] another author's node already here (alice's cat header) is untouched though the file's copy differs,
 *        and reported already-here-reused
 *   FU10 [AC7] a failure partway through the update (a changed node's tag write, after the relationships and nodes
 *        were changed in the transaction) leaves the graph as it was
 *   FU11 [Approach, Bookkeeping] the change entry: nodes-added names Gear, nodes-changed { count, nodes } names the
 *        changed nodes' keys, relationships-added and relationships-removed { count } count them
 */

const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const X = require('../../helpers/exportFixtures');
const F = require('../../helpers/importFixtures');
const D = require('../../helpers/fileExportFixtures');
const I = require('../../helpers/fileImportFixtures');
const E = require('../../helpers/cypherEngine');
const CG = require('../../helpers/cypherGraphFake');

const { assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — a newer version of a tapestry already here');
const { post, P, B } = I;
const KEPT_LABELS = D.KEPT_LABELS;
const KEPT_PROPERTIES = D.KEPT_PROPERTIES;
const NEW_TAG = 'revised in version two';

function answered(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} answers 200 with success; got ${x.status} ${show(x.body).slice(0, 900)}`);
  return x.body.data;
}
const setupFail = (what) => new Error(`import file's update suite: ${what} (its setup, not the feature's)`);
function setupOne(s, q, p, what) {
  const r = E.run(s, q, p);
  if (!r.rows.length) throw setupFail(`${what} matched nothing`);
  return r.rows;
}
const own = (address) => String(address).includes(P);
const relId = (r) => `${r.from} ${r.type} ${r.to}`;
const recordOf = (n) => JSON.stringify(I.sortKeys({ labels: [...n.labels].sort(), properties: n.properties, integers: [...(n.integers || [])].sort(), tags: X.sortedTags(n.tags) }));
/** The transactions in a state's log that committed: [{ statements }]. */
function committed(s) {
  const out = [];
  let cur = null;
  for (const x of s.log || []) {
    if (x.call === 'begin') cur = { statements: [] };
    else if (x.call === 'commit') { if (cur) out.push(cur); cur = null; } else if (x.call === 'rollback') cur = null;
    else if (cur) cur.statements.push(x);
  }
  return out;
}

/** Version two of the tapestry, made on a copy of world A, and its export. */
async function versionTwo(ex) {
  const ext = ex.ext;
  const k = ext.keys;
  const dir = S.tmp('import-file-update-a2-');
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, I.copy(ext.state));
  const a = X.runOps(file, [X.op('gear', 'create-element', { concept: k.widgetHeader, name: 'Gear', set: k.blueWidgets, fields: { description: 'a wheel with teeth' } })]);
  const gearKey = X.setupData(a, 'gear', 'graph create-element Gear (import file\'s update suite)').element.tapestryKey;
  const s = CG.readState(file);
  setupOne(s, 'MATCH (n:TapestryNode {tapestryKey: $k}) SET n.name = $v, n.tapestryValue = $v RETURN n.tapestryKey AS k', { k: k.sprocket, v: 'Sprocket Mark Two' }, "Sprocket's name");
  setupOne(s, "MATCH (n:TapestryNode {tapestryKey: $k}) CREATE (n)-[:HAS_TAG]->(t:NostrEventTag {uuid: $u, type: 'note', value: $v}) SET t.tapestryKey = randomUUID() RETURN t.uuid AS u", { k: k.gadgetHeader, u: 'update-suite-gadget-note', v: NEW_TAG }, "gadget's header's new tag");
  const blue = X.nodeByKey(s, k.blueWidgets);
  const blueHadListItem = blue.labels.includes('ListItem');
  setupOne(s, `MATCH (n:TapestryNode {tapestryKey: $k}) ${blueHadListItem ? 'REMOVE n:ListItem' : 'SET n:ListItem'} RETURN n.tapestryKey AS k`, { k: k.blueWidgets }, "Blue Widgets' label");
  setupOne(s, 'MATCH (a:TapestryNode {tapestryKey: $a})-[r:CITES]->(b:TapestryNode {tapestryKey: $b}) DELETE r RETURN a.tapestryKey AS k', { a: k.cog, b: k.sprocket }, 'Cog CITES Sprocket');
  setupOne(s, 'MATCH (a:TapestryNode {tapestryKey: $a}) MATCH (b:TapestryNode {tapestryKey: $b}) CREATE (a)-[r:CITES]->(b) SET r.weight = 7 RETURN a.tapestryKey AS k', { a: k.sprocket, b: k.cog }, 'Sprocket CITES Cog');
  setupOne(s, 'MATCH (n:TapestryNode {tapestryKey: $k}) OPTIONAL MATCH (n)-[:HAS_TAG]->(t) DETACH DELETE n, t RETURN 1 AS one', { k: k.shelf }, 'Shelf');
  setupOne(s, 'MATCH (n:TapestryNode {uuid: $u}) SET n.tapestryValue = $v RETURN n.uuid AS u', { u: ext.addr.catHeader, v: 'cat, as the file now has it' }, "alice's cat header");
  const r = D.runFile({ state: s, ownEvents: ext.d.ownEvents, lmdb: ext.d.lmdb, label: 'import-file-update-export-a2', requests: [D.get('a2', 'owner', k.tapestry)] });
  const f = D.fileOf(r, 'a2');
  const gear = f.doc.nodes.find((n) => /:gear-/.test(n.address));
  if (!gear) throw setupFail(`version two holds no Gear (create-element made ${gearKey})`);
  return { doc: f.doc, bytes: Buffer.from(f.text, 'utf8'), gearAddress: gear.address, blueHadListItem };
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    I.needDecl();
    const ex = await I.exported();
    const v1 = ex.doc;
    const bytes1 = Buffer.from(ex.text, 'utf8');
    const two = await versionTwo(ex);
    const v2 = two.doc;
    const b = I.worldB();
    const common = { ownEvents: b.ownEvents };

    // Version one, into B.
    const first = I.runB({ ...common, state: I.copy(b.state), label: 'import-file-u1', requests: [post('v1', 'owner', bytes1)] });
    const afterV1 = first.state();
    const here = I.hereOf(v2, B);
    const at = (fileAddress) => here(fileAddress);

    // B's own edits before version two: Cog edited here; Bench outside the tapestry, linking Sprocket.
    const edited = I.copy(afterV1);
    const cogFile = v2.nodes.find((n) => /:cog-/.test(n.address)).address;
    const sprocketFile = v2.nodes.find((n) => /:sprocket-/.test(n.address)).address;
    const cogHere = at(cogFile);
    const sprocketHere = at(sprocketFile);
    const sprocketKey = I.keyAt(afterV1, sprocketHere);
    setupOne(edited, 'MATCH (n:TapestryNode {uuid: $u}) SET n.name = $v, n.tapestryValue = $v RETURN n.uuid AS u', { u: cogHere, v: 'Cog edited here' }, "Cog's local edit");
    setupOne(edited, "MATCH (n:TapestryNode {uuid: $u}) CREATE (n)-[:HAS_TAG]->(t:NostrEventTag {uuid: 'update-suite-local-note', type: 'note', value: 'only here'}) SET t.tapestryKey = randomUUID() RETURN t.uuid AS u", { u: cogHere }, "Cog's local tag");
    const benchKey = await X.eventlessNode(edited, { uuid: `39999:${B}:bench`, kind: 39999, labels: ['ListItem'], name: 'Bench', tags: [['d', 'bench'], ['name', 'Bench'], ['note', `see [the sprocket](tapestry:${sprocketKey})`]], author: B });
    setupOne(edited, 'MATCH (a:TapestryNode {tapestryKey: $a}) MATCH (b:TapestryNode {tapestryKey: $b}) CREATE (a)-[r:CITES]->(b) RETURN a.tapestryKey AS k', { a: benchKey, b: sprocketKey }, 'Bench CITES Sprocket');

    // Version two, previewed and imported.
    const upd = I.runB({ ...common, state: I.copy(edited), label: 'import-file-u2', requests: [post('dry', 'owner', two.bytes, { dryRun: true }), post('v2', 'owner', two.bytes)] });
    const afterV2 = upd.state();

    // The same file twice.
    const twice = I.runB({ ...common, state: I.copy(afterV1), label: 'import-file-u3', requests: [post('dry1', 'owner', bytes1, { dryRun: true }), post('again', 'owner', bytes1)] });
    const afterTwice = twice.state();

    // A failure partway through the update: at gadget header's new tag, written after the relationships and nodes.
    const failState = I.copy(afterV1);
    failState.failures = { failWrite: [{ match: NEW_TAG }] };
    const fail = I.runB({ ...common, state: failState, label: 'import-file-u4', requests: [post('fail', 'owner', two.bytes)] });
    const afterFail = fail.state();

    const map = I.addressMap(v2, B);
    /** A string of version two as B must hold it after the import: B's key, B's addresses, then B's keys. */
    const expect = (s) => I.rewrite(String(s).split(P).join(B), map).replace(/\{\{KEY:([^{}]+)\}\}/g, (m, a) => I.keyAt(afterV2, a) || m);
    return {
      ex, v1, v2, two, b, first, afterV1, edited, upd, afterV2, twice, afterTwice, fail, afterFail, here: at, map, expect,
      cogFile, cogHere, sprocketFile, sprocketHere, sprocketKey, benchKey,
    };
  })();
  return MAIN;
}

/** What version two should change, worked out from the two files (and Cog, edited here). */
function expected(m) {
  const { v1, v2, cogFile } = m;
  const r1 = new Map(v1.nodes.map((n) => [n.address, n]));
  const inV2 = new Set(v2.nodes.map((n) => n.address));
  const held = v2.nodes.filter((n) => r1.has(n.address));
  const changed = held.filter((n) => own(n.address) && (recordOf(n) !== recordOf(r1.get(n.address)) || n.address === cogFile)).map((n) => n.address);
  const unchanged = held.filter((n) => own(n.address) && !changed.includes(n.address)).map((n) => n.address);
  const created = v2.nodes.filter((n) => !r1.has(n.address)).map((n) => n.address);
  const rels1 = new Set(v1.relationships.map(relId));
  const rels2 = new Set(v2.relationships.map(relId));
  const added = v2.relationships.filter((r) => !rels1.has(relId(r)));
  const removed = v1.relationships.filter((r) => !rels2.has(relId(r)) && inV2.has(r.from) && inV2.has(r.to) && (own(r.from) || own(r.to)));
  const dropped = v1.nodes.filter((n) => !inV2.has(n.address)).map((n) => n.address);
  return { changed, unchanged, created, added, removed, dropped };
}

test('FU1 [AC1]: every own node of the file already here ends with exactly the file\'s labels, kept properties and tags', async () => {
  const { upd, afterV2, v2, v1, here, expect } = await main();
  answered(upd, 'v2');
  const had = new Set(v1.nodes.map((n) => n.address));
  let checked = 0;
  for (const rec of v2.nodes.filter((n) => own(n.address) && had.has(n.address))) {
    const addr = here(rec.address);
    const n = I.nodeAt(afterV2, addr);
    assert(n, `${addr} is still here`);
    const labels = n.labels.filter((l) => KEPT_LABELS.includes(l)).sort();
    assert(show(labels) === show([...rec.labels].sort()), `${addr}: its portable labels are the file's ${show(rec.labels)}; got ${show(labels)}`);
    for (const p of KEPT_PROPERTIES) {
      const want = rec.properties[p] === undefined ? undefined : typeof rec.properties[p] === 'string' ? expect(rec.properties[p]) : rec.properties[p];
      const got = n.props[p] === undefined || n.props[p] === null ? undefined : E.plainValue(n.props[p]);
      assert(show(got) === show(want), `${addr}: ${p} is the file's ${show(want)}; got ${show(got)}`);
    }
    const got = I.tagsAt(afterV2, addr).filter((t) => t[0] !== 'd');
    const want = rec.tags.filter((t) => t[0] !== 'd').map((t) => t.map(expect));
    assert(X.sameTags(got, want), `${addr}: its tags are the file's; missing ${show(X.sortedTags(want).filter((x) => !X.sortedTags(got).includes(x))).slice(0, 400)}; not expected ${show(X.sortedTags(got).filter((x) => !X.sortedTags(want).includes(x))).slice(0, 400)}`);
    const d = I.tagsAt(afterV2, addr).filter((t) => t[0] === 'd');
    assert(d.length === 1 && d[0][1] === addr.split(':').slice(2).join(':'), `${addr}: one d tag, the d of its address here; got ${show(d)}`);
    checked += 1;
  }
  assert(checked >= 29, `setup: version two holds at least 29 own nodes B already had; checked ${checked}`);
  const gadget = I.tagsAt(afterV2, `39998:${B}:gadget`);
  assert(gadget.some((t) => t[0] === 'note' && t[1] === NEW_TAG), `gadget's header has the file's new tag; got ${show(gadget)}`);
});

test('FU2 [AC1]: a node in the file but not here is made at its address here, with a key of its own', async () => {
  const { upd, afterV2, afterV1, two, here } = await main();
  const data = answered(upd, 'v2');
  const addr = here(two.gearAddress);
  const at = F.nodesAt(afterV2, addr).filter((n) => !n.labels.includes('NostrEventTag'));
  assert(at.length === 1, `Gear is here once, at ${addr}; got ${at.length}`);
  const key = at[0].props.tapestryKey;
  assert(typeof key === 'string' && !afterV1.nodes.some((n) => n.props.tapestryKey === key), `Gear has a key of its own, new to B; got ${show(key)}`);
  assert(data.counts && data.counts.nodes >= 1, `counts.nodes counts what was made; got ${show(data.counts)}`);
});

test('FU3 [AC1]: a node edited here is overwritten by the file\'s version', async () => {
  const { upd, afterV2, edited, cogHere, cogFile, v2, expect } = await main();
  answered(upd, 'v2');
  const before = I.nodeAt(edited, cogHere);
  assert(before.props.name === 'Cog edited here', 'setup: Cog was edited here before version two came');
  const rec = v2.nodes.find((n) => n.address === cogFile);
  const n = I.nodeAt(afterV2, cogHere);
  assert(n.props.name === expect(rec.properties.name) && n.props.tapestryValue === expect(rec.properties.tapestryValue), `Cog's name and tapestryValue are the file's; got ${show([n.props.name, n.props.tapestryValue])}`);
  const tags = I.tagsAt(afterV2, cogHere);
  assert(!tags.some((t) => t[0] === 'note' && t[1] === 'only here'), `Cog's tag of its own, made here, is gone; got ${show(tags)}`);
  assert(n.props.tapestryKey === before.props.tapestryKey, 'Cog keeps its key');
  assert(E.plainValue(n.props.created_at) === E.plainValue(before.props.created_at), 'Cog keeps its created_at');
});

test('FU4 [AC2]: each node already here keeps its key; a link from elsewhere on B to an updated node still names it', async () => {
  const { upd, afterV2, edited, v2, here, sprocketHere, sprocketKey, benchKey, cogHere } = await main();
  answered(upd, 'v2');
  const moved = [];
  for (const rec of v2.nodes) {
    const addr = here(rec.address);
    const was = I.keyAt(edited, addr);
    if (was && I.keyAt(afterV2, addr) !== was) moved.push(addr);
  }
  assert(!moved.length, `every node already here keeps its tapestryKey; these changed: ${show(moved)}`);
  assert(I.keyAt(afterV2, sprocketHere) === sprocketKey, 'Sprocket keeps its key');
  const bench = X.nodeByKey(afterV2, benchKey);
  assert(bench, 'Bench, outside the tapestry, is still here');
  assert(I.relsBetween(afterV2, `39999:${B}:bench`, 'CITES', sprocketHere).length === 1, 'Bench CITES Sprocket, once, still');
  const note = I.tagsAt(afterV2, `39999:${B}:bench`).find((t) => t[0] === 'note');
  assert(note && note[1].includes(`tapestry:${sprocketKey}`), `Bench's link names Sprocket's key, still Sprocket's; got ${show(note)}`);
  const json = I.tagsAt(afterV2, cogHere).find((t) => t[0] === 'json');
  assert(json && json[1].includes(`tapestry:${sprocketKey}`) && !json[1].includes('{{KEY:'), `the file's {{KEY:…}} links name the kept key: Cog's partner is tapestry:${sprocketKey}; got ${show(json).slice(0, 300)}`);
});

test('FU5 [AC3]: between two nodes of the file the relationships are exactly the file\'s; relationships to nodes outside the file are left as they were', async () => {
  const { upd, afterV2, edited, v2, here, cogHere, sprocketHere } = await main();
  answered(upd, 'v2');
  assert(!I.relsBetween(afterV2, cogHere, 'CITES', sprocketHere).length, 'Cog CITES Sprocket, which version two no longer has, is gone');
  const back = I.relsBetween(afterV2, sprocketHere, 'CITES', cogHere);
  assert(back.length === 1 && E.plainValue(back[0].props.weight) === 7 && E.isStoredInt(back[0].props.weight), `Sprocket CITES Cog is made once, its weight 7 an integer; got ${show(back.map((r) => r.props))}`);
  // Exactly the file's, between every two nodes it holds (another author's two aside, which the file never removes).
  const inFile = new Map(v2.nodes.map((n) => [here(n.address), n.address]));
  const want = new Set(v2.relationships.map((r) => `${here(r.from)} ${r.type} ${here(r.to)}`));
  const got = F.relsOf(afterV2).filter((r) => r.type !== 'HAS_TAG' && r.fromNode && r.toNode && inFile.has(r.fromNode.props.uuid) && inFile.has(r.toNode.props.uuid))
    .map((r) => `${r.fromNode.props.uuid} ${r.type} ${r.toNode.props.uuid}`);
  const extra = got.filter((x) => !want.has(x));
  const missing = [...want].filter((x) => !got.includes(x));
  assert(!extra.length && !missing.length && got.length === want.size, `the relationships among the file's nodes are the file's, once each; not in the file ${show(extra).slice(0, 400)}; missing ${show(missing).slice(0, 400)}; ${got.length} for ${want.size}`);
  // Outside: every relationship before with an end outside the file is still there.
  const outside = (s) => F.relsOf(s).filter((r) => r.type !== 'HAS_TAG' && r.fromNode && r.toNode && (inFile.has(r.fromNode.props.uuid) !== inFile.has(r.toNode.props.uuid)))
    .map((r) => `${r.fromNode.props.uuid} ${r.type} ${r.toNode.props.uuid}`).sort();
  const lost = outside(edited).filter((x) => !outside(afterV2).includes(x));
  assert(!lost.length, `relationships to nodes outside the file are left alone; gone: ${show(lost).slice(0, 400)}`);
});

test('FU6 [AC4]: a node the file no longer holds stays as it was and is reported no longer in the file; nothing is deleted', async () => {
  const m = await main();
  const { upd, afterV2, edited, v1 } = m;
  const dry = answered(upd, 'dry');
  const data = answered(upd, 'v2');
  const shelfAddr = I.hereOf(v1, B)(v1.nodes.find((n) => /:shelf-/.test(n.address)).address);
  const before = I.nodeAt(edited, shelfAddr);
  const after = I.nodeAt(afterV2, shelfAddr);
  assert(before && after, `Shelf is still here, at ${shelfAddr}`);
  assert(I.canon(after.props) === I.canon(before.props) && show([...after.labels].sort()) === show([...before.labels].sort()), 'Shelf\'s labels and properties are as they were');
  assert(X.sameTags(I.tagsAt(afterV2, shelfAddr), I.tagsAt(edited, shelfAddr)), 'Shelf\'s tags are as they were');
  const rels = (s) => F.relsOf(s).filter((r) => r.fromNode && r.toNode && (r.fromNode.props.uuid === shelfAddr || r.toNode.props.uuid === shelfAddr)).map((r) => `${r.fromNode.props.uuid} ${r.type} ${r.toNode.props.uuid}`).sort();
  assert(show(rels(afterV2)) === show(rels(edited)), `Shelf's relationships are as they were; before ${show(rels(edited))}, after ${show(rels(afterV2))}`);
  for (const [name, d] of [['the preview', dry], ['the import', data]]) {
    const rep = I.reportsOf(d, 'no-longer-in-file');
    assert(rep.length === expected(m).dropped.length && rep.some((r) => r.node === shelfAddr && r.key === before.props.tapestryKey), `${name} reports Shelf no-longer-in-file, with its address and key, and only the nodes the file dropped; got ${show(rep).slice(0, 500)}`);
  }
  const keysBefore = F.live(edited).map((n) => n.props.tapestryKey);
  const keysAfter = new Set(F.live(afterV2).map((n) => n.props.tapestryKey));
  const tagNodesReplaced = new Set(F.live(edited).filter((n) => n.labels.includes('NostrEventTag')).map((n) => n.props.tapestryKey));
  const gone = keysBefore.filter((k) => !keysAfter.has(k) && !tagNodesReplaced.has(k));
  assert(!gone.length, `no node but replaced tag nodes is deleted; gone: ${show(gone)}`);
});

test('FU7 [AC5]: the preview counts what it would create, change and leave unchanged, and the relationships it would add and remove, and names each node it would change; the import does what it said', async () => {
  const m = await main();
  const { upd, edited, here } = m;
  const dry = answered(upd, 'dry');
  const data = answered(upd, 'v2');
  const want = expected(m);
  const c = dry.counts || {};
  assert(c.nodes === want.created.length, `counts.nodes is the ${want.created.length} to create; got ${show(c)}`);
  assert(c.changed === want.changed.length, `counts.changed is the ${want.changed.length} to change; got ${show(c)}`);
  assert(c.unchanged === want.unchanged.length, `counts.unchanged is the ${want.unchanged.length} left unchanged; got ${show(c)}`);
  assert(c.relationships === want.added.length, `counts.relationships is the ${want.added.length} to add; got ${show(c)}`);
  assert(c.relationshipsRemoved === want.removed.length && want.removed.length >= 1, `counts.relationshipsRemoved is the ${want.removed.length} to remove; got ${show(c)}`);
  assert(c.reused === 1, `counts.reused is 1, alice's cat header; got ${show(c)}`);
  assert(Array.isArray(dry.changed), `the preview lists the nodes it would change; got ${show(dry.changed)}`);
  const named = dry.changed.map((x) => x.address).sort();
  const wantNamed = want.changed.map(here).sort();
  assert(show(named) === show(wantNamed), `it names each node it would change, and no other; want ${show(wantNamed)}; got ${show(named)}`);
  for (const x of dry.changed) {
    assert(x.key === I.keyAt(edited, x.address) && typeof x.name === 'string' && x.name, `each is named with its key here and its name; got ${show(x)}`);
  }
  assert(dry.changed.some((x) => x.address === m.cogHere), 'Cog, edited here, is among them');
  assert(show(I.sortKeys(data.counts)) === show(I.sortKeys(dry.counts)), `the import's counts are the preview's; got ${show(data.counts)} for ${show(dry.counts)}`);
  assert(show(data.changed.map((x) => x.address).sort()) === show(named), 'the import changed the nodes the preview named');
});

test('FU7b [AC5]: the preview alone changes nothing', async () => {
  const { edited, two } = await main();
  const b = I.worldB();
  const r = I.runB({ ownEvents: b.ownEvents, state: I.copy(edited), label: 'import-file-u2-dry', requests: [post('dry', 'owner', two.bytes, { dryRun: true })] });
  answered(r, 'dry');
  const after = r.state();
  assert(F.sameGraph(edited, after), `the preview changes nothing; differs: ${show(F.graphDiff(edited, after))}`);
  assert(I.importEntries(after).length === I.importEntries(edited).length, 'no change entry');
});

test('FU8 [AC5]: the same file twice: the second import is all unchanged, writes nothing of the tapestry\'s, and its change entry says so', async () => {
  const { twice, afterV1, afterTwice, v1 } = await main();
  const dry = answered(twice, 'dry1');
  const data = answered(twice, 'again');
  const ownCount = v1.nodes.filter((n) => own(n.address)).length;
  for (const [name, d] of [['the preview', dry], ['the import', data]]) {
    const c = d.counts || {};
    assert(c.nodes === 0 && c.changed === 0 && c.unchanged === ownCount && c.relationships === 0 && c.relationshipsRemoved === 0 && !c.relationshipsChanged && !c.linksRestored,
      `${name}: nothing to create, change, add or remove, and ${ownCount} unchanged; got ${show(c)}`);
    assert(Array.isArray(d.changed) && d.changed.length === 0, `${name}: no node to change; got ${show(d.changed)}`);
    assert(!I.reportsOf(d, 'link-restored').length, `${name}: no link to restore, they are all here already; got ${show(I.reportsOf(d, 'link-restored')).slice(0, 300)}`);
  }
  assert(F.sameGraph(afterV1, afterTwice), `the graph is as the first import left it; differs: ${show(F.graphDiff(afterV1, afterTwice))}`);
  const keys = (s) => F.live(s).map((n) => n.props.tapestryKey).sort();
  assert(show(keys(afterV1)) === show(keys(afterTwice)), 'every node, tag nodes too, is the one that was there');
  const tx = committed(afterTwice).slice(-1)[0];
  const writes = tx.statements.filter((s) => s.kind === 'write' && !/tapestryLock/.test(s.query) && !/GraphChange/.test(s.query));
  assert(!writes.length, `the second import wrote nothing but its change entry; it wrote ${show(writes.map((s) => s.query.slice(0, 80)))}`);
  const entries = I.importEntries(afterTwice);
  assert(entries.length === 2, `two import file entries; got ${entries.length}`);
  const entry = entries.find((e) => e.tapestryKey === data.change.id) || entries[entries.length - 1];
  const count = (name) => { const x = entry.changes.find((c) => c.change === name); return x ? x.count : null; };
  for (const name of ['nodes-added', 'nodes-changed', 'relationships-added', 'relationships-removed']) assert(count(name) === 0, `the change entry's ${name} is 0; got ${show(entry.changes)}`);
});

test('FU9 [AC6]: another author\'s node already here is untouched, though the file\'s copy differs', async () => {
  const { upd, afterV2, edited, ex, v2 } = await main();
  const data = answered(upd, 'v2');
  const cat = ex.ext.addr.catHeader;
  const rec = v2.nodes.find((n) => n.address === cat);
  assert(rec && rec.properties.tapestryValue === 'cat, as the file now has it', 'setup: version two holds alice\'s cat header, changed');
  const before = I.nodeAt(edited, cat);
  const after = I.nodeAt(afterV2, cat);
  assert(I.canon(after.props) === I.canon(before.props) && show([...after.labels].sort()) === show([...before.labels].sort()), `its labels and properties are as they were; got ${show(after.props).slice(0, 300)}`);
  assert(X.sameTags(I.tagsAt(afterV2, cat), I.tagsAt(edited, cat)), 'its tags are as they were');
  const rep = I.reportsOf(data, 'already-here-reused');
  assert(rep.length === 1 && rep[0].node === cat, `reported already-here-reused; got ${show(rep)}`);
  assert(!(data.changed || []).some((x) => x.address === cat), 'not among the changed');
});

test('FU10 [AC7]: a failure partway through the update leaves the graph as it was', async () => {
  const { fail, afterV1, afterFail } = await main();
  const x = fail.req('fail');
  assert(x.status !== 200 && x.body && x.body.success === false, `the import fails, in words; got ${x.status} ${show(x.body).slice(0, 400)}`);
  const log = afterFail.log || [];
  const end = log.map((y) => y.call).lastIndexOf('rollback');
  assert(end >= 0, 'setup: a transaction began and was rolled back (the fake graph\'s failWrite fired)');
  const start = log.slice(0, end).map((y) => y.call).lastIndexOf('begin');
  const wrote = log.slice(start + 1, end).filter((s) => s.call === 'tx.run' && s.kind === 'write' && !/tapestryLock/.test(s.query) && !/GraphChange/.test(s.query));
  assert(wrote.length >= 2, `the failure came after the update had begun writing (relationships or nodes), so this isn't vacuous; its writes: ${show(wrote.map((s) => s.query.slice(0, 60)))}`);
  assert(F.sameGraph(afterV1, afterFail), `nothing the update began remains; differs: ${show(F.graphDiff(afterV1, afterFail))}`);
  const keys = (s) => F.live(s).map((n) => n.props.tapestryKey).sort();
  assert(show(keys(afterV1)) === show(keys(afterFail)), 'every node, tag nodes too, is the one that was there');
  assert(I.importEntries(afterFail).length === 1, 'one import file entry, the first\'s');
});

test('FU11 [Approach, Bookkeeping]: the change entry names what was added and changed, and counts the relationships added and removed', async () => {
  const m = await main();
  const { upd, afterV2, edited, two, here } = m;
  const data = answered(upd, 'v2');
  const want = expected(m);
  const entries = I.importEntries(afterV2).filter((e) => !I.importEntries(edited).some((o) => o.tapestryKey === e.tapestryKey));
  assert(entries.length === 1, `one new import file entry; got ${entries.length}`);
  const ch = (name) => entries[0].changes.filter((c) => c.change === name);
  const added = ch('nodes-added');
  assert(added.length === 1 && added[0].count === want.created.length && (added[0].nodes || []).includes(I.keyAt(afterV2, here(two.gearAddress))), `nodes-added counts the new and names Gear's key; got ${show(added)}`);
  const changed = ch('nodes-changed');
  const keys = want.changed.map((a) => I.keyAt(edited, here(a))).sort();
  assert(changed.length === 1 && changed[0].count === keys.length && show([...(changed[0].nodes || [])].sort()) === show(keys), `nodes-changed { count, nodes } names the changed nodes' keys ${show(keys)}; got ${show(changed)}`);
  const radd = ch('relationships-added');
  assert(radd.length === 1 && radd[0].count === want.added.length, `relationships-added counts ${want.added.length}; got ${show(radd)}`);
  const rrem = ch('relationships-removed');
  assert(rrem.length === 1 && rrem[0].count === want.removed.length, `relationships-removed counts ${want.removed.length}; got ${show(rrem)}`);
  assert(data.change && data.change.id === entries[0].tapestryKey, 'the answer\'s change is that entry');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
