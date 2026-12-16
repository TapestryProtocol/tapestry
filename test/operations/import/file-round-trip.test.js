'use strict';
/**
 * import file — the round trip: world A's file imported into instance B, whose assistant key differs. Run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.md (AC1, AC3, AC4, AC7–AC10)
 *   ADR:   engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md (Decisions 2, 4–9)
 *   Plan:  engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.test-plan.md
 *
 * Stack-free. World A exports the extended "Widgets and Gadgets" dummy (test/helpers/fileImportFixtures.js; generic
 * made-up data, never the real firmware: 32 nodes, among them Sprocket, Cog, Blue Widgets, the property trees, depth
 * under dimensions, Shelf made under firmware's tapestry superset, and alice's cat header). Instance B holds firmware
 * under its own key. The owner dry-runs the file into one copy of B, imports it into another, and B's owner exports the
 * imported tapestry again; a last import runs with rows shaped as the real driver's (cypherGraphFake.js's
 * driver.integers). What B should compute is worked out in the fixtures from A's real addresses, never from the file's
 * dParent.
 *
 *   FR1  [AC3] every node of the file is in B once, at its address here, with the file's labels and TapestryNode (no
 *        NostrEvent, no id: no letter), its kind, its kept properties with B's key and B's addresses, a tapestryKey of
 *        its own and created_at, the time of the import in seconds
 *   FR2  [AC3, Decision 6] each node's tags are the file's, but the d tag, with B's key, B's addresses and B's keys in
 *        them; each tag node is a NostrEventTag with a tapestryKey, its uuid as _eventless.tagRows computes it from the
 *        node's address here
 *   FR3  [AC3] every relationship of the file is in B once, between the two nodes here, with its properties; among the
 *        imported nodes there are no others but HAS_TAG
 *   FR4  [AC3] A's key appears nowhere in B's graph; B's stands wherever it stood: addresses, pubkeys, aTag, z tags
 *   FR5  [AC3, Decision 4] each node whose d-tag ends in a hash is at <prefix>-hash8(<its parent's address here>): an
 *        element at childDTag(name, 39998:<B>:<concept>), as firmwareElements computes it; depth over dimensions'
 *        recomputed address; Shelf over firmware's tapestry superset, only substituted; no node at A's hash
 *   FR6  [AC3; for the Architect] each imported node's d tag is the d of its address here
 *   FR7  [AC3, Decision 6] integers are whole: Cog CITES Sprocket's weight is written as an integer; with the real
 *        driver's rows, the import answers, no {high, low} reaches the answer, and weight is still an integer
 *   FR8  [AC4] each in-file link names B's copy by its new key: Cog's description and partner, the tapestry's
 *        description; no {{ placeholder is left anywhere; the links to Rex and to the ghost key stay as they were and are
 *        reported unresolved-key-link again
 *   FR9  [AC7] alice's cat header comes along with her key and labels, and is reported other-author
 *   FR10 [AC9, Decision 7] each left-out link whose other end B holds is restored once, in its direction, and reported
 *        link-restored; the rest (Cog CITES Rex, A's bird's REFERENCES, cat's own core links) are reported
 *        link-not-restored; counts.linksRestored counts the restored
 *   FR11 [AC10] no node B held before changed: the same labels and properties, every relationship still there; the
 *        only new relationships at an old node are the restored links
 *   FR12 [AC10, Decision 9] nothing signed or sent; exactly one change entry, import file's: nodes-added naming the 32
 *        new nodes, relationships-added, links-restored, no nodes-reused; the answer's change is that entry
 *   FR13 [AC8, Decision 8] the answer: root (B's address, the key it got, its name), counts as the file's with reused
 *        0, landed read back from the graph, cacheOutOfDate a count: the nodes whose stored JSON wasn't rebuilt (story
 *        firmware-from-file #4, ADR firmware-from-file/0003 Decision 4)
 *   FR14 [AC8] B's export of the imported tapestry is A's file apart from exportedAt and the recomputed addresses: the
 *        same root, counts, nodes and relationships; its left-out links are A's but those not restored; the same
 *        unresolved links and other authors
 *   FR15 [AC8] the imported concepts are among those the Concepts page lists: widget's and gadget's headers are
 *        ConceptHeader nodes of kind 39998
 *   FR16 [AC1, Decision 8] a dry run answers the plan the import then carries out (its counts, reports and root
 *        address), with no change, landed, cacheOutOfDate, cacheRebuilt or cacheNotRebuilt (ADR firmware-from-file/0003
 *        Decision 4), and changes nothing
 */

const crypto = require('crypto');
const S = require('../../helpers/graphOpsSuite');
const X = require('../../helpers/exportFixtures');
const F = require('../../helpers/importFixtures');
const D = require('../../helpers/fileExportFixtures');
const I = require('../../helpers/fileImportFixtures');
const E = require('../../helpers/cypherEngine');

const { assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — the round trip into another instance');
const { post, P, B } = I;
const TAPESTRY_D = 'tapestry-widgets-and-gadgets-1';

function answered(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} answers 200 with success; got ${x.status} ${show(x.body).slice(0, 900)}`);
  return x.body.data;
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    I.needDecl();
    const ex = await I.exported();
    const doc = ex.doc;
    const bytes = Buffer.from(ex.text, 'utf8');
    const b = I.worldB();
    const before = I.copy(b.state);
    const t0 = Math.floor(Date.now() / 1000);
    const dry = I.runB({ state: I.copy(before), ownEvents: b.ownEvents, label: 'import-file-dry', requests: [post('dry', 'owner', bytes, { dryRun: true })] });
    const imp = I.runB({ state: I.copy(before), ownEvents: b.ownEvents, label: 'import-file-imp', requests: [post('imp', 'owner', bytes)] });
    const t1 = Math.ceil(Date.now() / 1000);
    const after = imp.state();
    const re = I.runB({ file: imp.file, ownEvents: b.ownEvents, label: 'import-file-re', requests: [D.get('re', 'owner', `39999:${B}:${TAPESTRY_D}`)] });
    const drv = I.runB({ state: { ...I.copy(before), driver: { integers: true } }, ownEvents: b.ownEvents, label: 'import-file-drv', requests: [post('drv', 'owner', bytes)] });
    const here = I.hereOf(doc, B);
    const hereN = I.hereOf(doc, P);
    const map = I.addressMap(doc, B);
    const keyOf = (address) => I.keyAt(after, address);
    /** A string of the file as B must hold it: B's key, B's addresses, then B's keys for {{KEY:…}}. */
    const expect = (s) => I.rewrite(String(s).split(P).join(B), map).replace(/\{\{KEY:([^{}]+)\}\}/g, (m, a) => keyOf(a) || m);
    return { ex, doc, bytes, b, before, t0, t1, dry, afterDry: dry.state(), imp, after, impLog: imp.log(), re, drv, afterDrv: drv.state(), here, hereN, map, keyOf, expect };
  })();
  return MAIN;
}

const oldNodes = (s, before) => { const had = new Set(before.nodes.map((n) => n.props.tapestryKey)); return s.nodes.filter((n) => had.has(n.props.tapestryKey)); };
const newNodes = (s, before) => { const had = new Set(before.nodes.map((n) => n.props.tapestryKey)); return F.live(s).filter((n) => !had.has(n.props.tapestryKey) && !n.labels.includes('NostrEventTag')); };

test('FR1 [AC3, Decision 6]: every node of the file is in B once, at its address here, with its labels, kind and properties under B\'s key, no letter, a key of its own and the time it was made', async () => {
  const { imp, doc, after, before, here, expect, t0, t1 } = await main();
  answered(imp, 'imp');
  const made = newNodes(after, before);
  assert(made.length === doc.nodes.length, `the import made ${doc.nodes.length} nodes, one for each of the file's; got ${made.length}`);
  const keys = new Set();
  for (const rec of doc.nodes) {
    const at = F.nodesAt(after, here(rec.address)).filter((n) => !n.labels.includes('NostrEventTag'));
    assert(at.length === 1, `${rec.address} is in B once, at ${here(rec.address)}; got ${at.length}`);
    const n = at[0];
    const want = [...rec.labels, 'TapestryNode'].sort();
    assert(show([...n.labels].sort()) === show(want), `${here(rec.address)}: the labels ${show(want)}, no NostrEvent; got ${show(n.labels)}`);
    assert(E.plainValue(n.props.kind) === rec.kind, `${here(rec.address)}: kind ${rec.kind}; got ${show(n.props.kind)}`);
    assert(!('id' in n.props), `${here(rec.address)}: no id, for it has no letter (BIBLE §30)`);
    for (const [p, v] of Object.entries(rec.properties)) {
      const got = E.plainValue(n.props[p]);
      const wantV = typeof v === 'string' ? expect(v) : v;
      assert(show(got) === show(wantV), `${here(rec.address)}: ${p} is ${show(wantV)}; got ${show(got)}`);
    }
    assert(typeof n.props.tapestryKey === 'string' && !keys.has(n.props.tapestryKey), `${here(rec.address)}: a tapestryKey of its own`);
    keys.add(n.props.tapestryKey);
    const at2 = E.plainValue(n.props.created_at);
    assert(Number.isInteger(at2) && at2 >= t0 - 5 && at2 <= t1 + 5, `${here(rec.address)}: created_at is the time of the import, in seconds; got ${show(n.props.created_at)} (the import ran between ${t0} and ${t1})`);
  }
});

test('FR2 [AC3, Decision 6]: each node\'s tags are the file\'s under B\'s key, addresses and keys, the d tag aside; each tag node keyed, with the uuid the import gives a tag', async () => {
  const { imp, doc, after, here, expect } = await main();
  answered(imp, 'imp');
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  for (const rec of doc.nodes) {
    const addr = here(rec.address);
    const got = I.tagsAt(after, addr).filter((t) => t[0] !== 'd');
    const want = rec.tags.filter((t) => t[0] !== 'd').map((t) => t.map(expect));
    assert(X.sameTags(got, want), `${addr}: its tags are the file's, with B's key, addresses and keys (the d tag aside: FR6); missing ${show(X.sortedTags(want).filter((x) => !X.sortedTags(got).includes(x))).slice(0, 600)}; not expected ${show(X.sortedTags(got).filter((x) => !X.sortedTags(want).includes(x))).slice(0, 600)}`);
    const node = I.nodeAt(after, addr);
    const tagNodes = F.tagsOf(after, node);
    assert(tagNodes.length === rec.tags.length, `${addr}: one tag node for each of its ${rec.tags.length} tags; got ${tagNodes.length}`);
    for (const t of tagNodes) {
      assert(t.labels.includes('NostrEventTag') && t.labels.includes('TapestryNode') && typeof t.props.tapestryKey === 'string', `${addr}: each tag node is a NostrEventTag with a tapestryKey; got ${show(t.labels)}`);
      const arr = [t.props.type, t.props.value, t.props.value1, t.props.value2, t.props.value3, t.props.value4];
      while (arr.length && (arr[arr.length - 1] === null || arr[arr.length - 1] === undefined)) arr.pop();
      const joined = arr.map((x) => (x === null || x === undefined ? '' : String(x))).join(',');
      const ok = rec.tags.some((_, i) => sha(`${addr}:${joined}:${i}`) === t.props.uuid);
      assert(ok, `${addr}: the tag ${show(arr).slice(0, 120)} has the uuid _eventless.tagRows gives it, sha256("<address here>:<tag>:<index>"); got ${t.props.uuid}`);
    }
  }
});

test('FR3 [AC3, Decision 6]: every relationship of the file is in B once, between the two nodes here, with its properties; no other among the imported nodes', async () => {
  const { imp, doc, after, before, here } = await main();
  answered(imp, 'imp');
  for (const x of doc.relationships) {
    const rs = I.relsBetween(after, here(x.from), x.type, here(x.to));
    assert(rs.length === 1, `${here(x.from)} -${x.type}-> ${here(x.to)} is in B once; got ${rs.length}`);
    const props = Object.fromEntries(Object.entries(rs[0].props || {}).map(([k, v]) => [k, E.plainValue(v)]));
    assert(I.canon(props) === I.canon(x.properties), `its properties are the file's ${show(x.properties)}; got ${show(props)}`);
  }
  const made = new Set(newNodes(after, before).map((n) => n.eid));
  const among = after.rels.filter((r) => r.type !== 'HAS_TAG' && made.has(r.from) && made.has(r.to));
  assert(among.length === doc.relationships.length, `among the imported nodes, only the file's ${doc.relationships.length} relationships (HAS_TAG aside); got ${among.length}`);
});

test('FR4 [AC3]: A\'s key appears nowhere in B\'s graph, and B\'s stands where it stood', async () => {
  const { imp, after, ex } = await main();
  answered(imp, 'imp');
  const hits = I.graphStrings(after).filter((s) => s.toLowerCase().includes(I.TA_A.toLowerCase()));
  assert(!hits.length, `world A's assistant key appears nowhere in B's graph; found in ${show(hits.slice(0, 3)).slice(0, 600)}`);
  const widget = I.nodeAt(after, `39998:${B}:widget`);
  assert(widget && widget.props.pubkey === B, `widget's header is at 39998:<B>:widget with B's key as its pubkey; got ${show(widget && widget.props.pubkey)}`);
  const tap = I.nodeAt(after, `39999:${B}:${TAPESTRY_D}`);
  assert(tap && tap.props.aTag === `39999:${B}:${TAPESTRY_D}`, `the tapestry's aTag names B; got ${show(tap && tap.props.aTag)}`);
  const cogZ = I.tagsAt(after, I.hereOf(ex.doc, B)(D.neutral(ex.ext.addr.cog))).find((t) => t[0] === 'z');
  assert(cogZ && cogZ[1] === `39998:${B}:gadget`, `Cog's z tag names gadget's header on B; got ${show(cogZ)}`);
  const blueZ = I.tagsAt(after, I.hereOf(ex.doc, B)(D.neutral(ex.ext.addr.blueWidgets))).find((t) => t[0] === 'z');
  assert(blueZ && blueZ[1] === `39998:${B}:set`, `Blue Widgets' z tag names B's firmware set concept; got ${show(blueZ)}`);
});

test('FR5 [AC3, Decision 4]: each node whose d-tag ends in a hash is at the address B computes: elements as firmwareElements does, depth over dimensions\' new address, Shelf over a parent outside the file', async () => {
  const { imp, after, ex, doc } = await main();
  answered(imp, 'imp');
  const N = (name) => D.neutral(ex.ext.addr[name]);
  const at = (address) => I.nodeAt(after, address);
  const sprocket = `39999:${B}:${I.childDTag('Sprocket', `39998:${B}:widget`)}`;
  const cog = `39999:${B}:${I.childDTag('Cog', `39998:${B}:gadget`)}`;
  assert(at(sprocket) && at(sprocket).props.name === 'Sprocket', `Sprocket is at ${sprocket}, childDTag(name, 39998:<B>:widget), where firmwareElements looks; got none there`);
  assert(at(cog) && at(cog).props.name === 'Cog', `Cog is at ${cog}; got none there`);
  const blue = `39999:${B}:${I.childDTag('Blue Widgets', `39999:${B}:widget-superset`)}`;
  assert(at(blue), `Blue Widgets is at ${blue}, hashed over widget's superset on B`);
  const dims = `39999:${B}:dimensions-${I.hash8(`39999:${B}:widget-primary-property`)}`;
  const depth = `39999:${B}:depth-${I.hash8(dims)}`;
  assert(at(dims) && at(depth), `dimensions at ${dims}, and depth at ${depth}, hashed over dimensions' recomputed address (its parent's, recomputed first); got ${show([!!at(dims), !!at(depth)])}`);
  const shelf = `39999:${B}:shelf-${I.hash8(`39999:${B}:tapestry-superset`)}`;
  assert(at(shelf), `Shelf is at ${shelf}, hashed over firmware's tapestry superset on B, a parent outside the file, only substituted`);
  const derived = doc.nodes.filter((n) => I.DERIVED.test(I.parts(n.address).d));
  for (const rec of derived) {
    const stale = I.real(rec.address, B);
    assert(!F.nodesAt(after, stale).length, `no node is at ${stale}, the address with A's hash`);
  }
  assert(derived.length === 14, `setup: the file holds 14 nodes whose d-tag ends in a hash; got ${derived.length}`);
});

test('FR6 [AC3; ADR Decision 5 is silent, see the test plan]: each imported node\'s d tag is the d of its address here', async () => {
  const { imp, doc, after, here } = await main();
  answered(imp, 'imp');
  const wrong = [];
  for (const rec of doc.nodes) {
    if (!rec.tags.some((t) => t[0] === 'd')) continue;
    const addr = here(rec.address);
    const dTag = (I.tagsAt(after, addr).find((t) => t[0] === 'd') || [])[1];
    if (dTag !== I.parts(addr).d) wrong.push(`${addr}: d ${show(dTag)}`);
  }
  assert(!wrong.length, `each node's d tag is the d of its address here, so a letter later built from its tags lands on it; wrong at ${wrong.slice(0, 6).join('; ')}`);
});

test('FR7 [AC3, Decision 6]: the file\'s integers are whole: Cog CITES Sprocket\'s weight is written as an integer, also with the real driver\'s rows', async () => {
  const { imp, after, here, ex, drv, afterDrv } = await main();
  answered(imp, 'imp');
  const cog = here(D.neutral(ex.ext.addr.cog)), sprocket = here(D.neutral(ex.ext.addr.sprocket));
  for (const [what, s] of [['plain', after], ['driver', afterDrv]]) {
    const r = I.relsBetween(s, cog, 'CITES', sprocket)[0];
    const w = r && r.props.weight;
    assert(E.isStoredInt(w) && w.$int === '3', `${what}: Cog CITES Sprocket's weight is written as an integer, 3 (neo4j.int, as Neo4j stores an integer); got ${show(w)}`);
  }
  const x = drv.req('drv');
  const text = Buffer.from(x.bodyBase64 || '', 'base64').toString('utf8');
  assert(x.status === 200, `with the real driver's rows the import answers 200; got ${x.status} ${text.slice(0, 500)}`);
  assert(!/"(high|low)"\s*:/.test(text), `no driver Integer ({high, low}) reaches the answer; found ${show((text.match(/.{0,80}"(high|low)"\s*:.{0,40}/) || [])[0])}`);
});

test('FR8 [AC4, Decision 2 steps 5–6]: each in-file link names B\'s copy by its new key; no placeholder is left; the links to nodes outside the file stay and are reported again', async () => {
  const { imp, after, ex, here, keyOf } = await main();
  const data = answered(imp, 'imp');
  const sprocketKey = keyOf(here(D.neutral(ex.ext.addr.sprocket)));
  assert(sprocketKey, 'setup: B holds Sprocket');
  const cogStrings = X.strings(I.tagsAt(after, here(D.neutral(ex.ext.addr.cog))));
  const deep = cogStrings.flatMap((s) => D.deepStrings(s));
  assert(deep.some((s) => s.includes(`[the sprocket](tapestry:${sprocketKey})`)), `Cog's description links [the sprocket](tapestry:<B's Sprocket key>); got ${show(deep.filter((s) => /sprocket/.test(s))).slice(0, 500)}`);
  assert(deep.includes(`tapestry:${sprocketKey}`), `Cog's partner is tapestry:<B's Sprocket key> as its whole value; got ${show(deep.filter((s) => s.startsWith('tapestry:')))}`);
  const tapDeep = X.strings(I.tagsAt(after, `39999:${B}:${TAPESTRY_D}`)).flatMap((s) => D.deepStrings(s));
  assert(tapDeep.some((s) => s.includes(`[the sprocket](tapestry:${sprocketKey})`)), 'the tapestry\'s own description links Sprocket by its key on B');
  const left = I.graphStrings(after).filter((s) => s.includes('{{'));
  assert(!left.length, `no {{ placeholder is left in B's graph; found ${show(left.slice(0, 3)).slice(0, 400)}`);
  const k = ex.ext.d.keys, wk = ex.ext.d.w.keys;
  assert(deep.some((s) => s.includes(`[Rex](tapestry:${wk.rex})`) && s.includes(`[a ghost](tapestry:${k.ghost})`)), 'the links to Rex (outside the file) and to the ghost key stay as they were');
  const reps = I.reportsOf(data, 'unresolved-key-link');
  for (const key of [wk.rex, k.ghost]) assert(reps.some((r) => show(r).includes(key) && show(r).includes('cog-')), `an unresolved-key-link names Cog and ${key}; got ${show(reps).slice(0, 600)}`);
});

test('FR9 [AC7]: another author\'s node comes along as it is in the file, and the import names it', async () => {
  const { imp, after, ex } = await main();
  const data = answered(imp, 'imp');
  const cat = I.nodeAt(after, ex.ext.addr.catHeader);
  assert(cat && cat.props.pubkey === I.ALICE.pubkey && cat.labels.includes('ConceptHeader'), `alice's cat header is at her address with her key and its labels; got ${show(cat && { props: cat.props, labels: cat.labels }).slice(0, 300)}`);
  const rep = I.reportsOf(data, 'other-author').filter((r) => show(r).includes(ex.ext.addr.catHeader));
  assert(rep.length === 1, `the answer reports it other-author; got ${show(I.reportsOf(data, 'other-author'))}`);
});

test('FR10 [AC9, Decision 7]: each left-out link whose other end B holds is restored once, in its direction, and reported; the rest are reported link-not-restored', async () => {
  const { imp, doc, after, before, here } = await main();
  const data = answered(imp, 'imp');
  const left = I.reportsOf(doc, 'left-out-link');
  const holds = (address) => !!I.nodeAt(before, address);
  const restorable = left.filter((x) => typeof x.other === 'string' && holds(I.real(x.other, B)));
  const not = left.filter((x) => !restorable.includes(x));
  assert(restorable.length >= 25 && not.length >= 9, `setup: B holds the far end of most left-out links (firmware's supersets) and not of the rest; got ${restorable.length} and ${not.length}`);
  for (const x of restorable) {
    const node = here(x.node), other = I.real(x.other, B);
    const [from, to] = x.direction === 'out' ? [node, other] : [other, node];
    const rs = I.relsBetween(after, from, x.type, to);
    assert(rs.length === 1, `${from} -${x.type}-> ${to} is restored, once; got ${rs.length}`);
  }
  const restored = I.reportsOf(data, 'link-restored');
  assert(restored.length === restorable.length, `each restored link is reported link-restored: ${restorable.length}; got ${restored.length}`);
  assert(data.counts && data.counts.linksRestored === restorable.length, `counts.linksRestored is ${restorable.length}; got ${show(data.counts)}`);
  const notRep = I.reportsOf(data, 'link-not-restored');
  assert(notRep.length === not.length, `each link B can't restore is reported link-not-restored: ${not.length}; got ${notRep.length}`);
  for (const word of ['rex-', 'CITES', 'REFERENCES', 'cat-superset']) assert(notRep.some((r) => show(r).includes(word)), `a link-not-restored report names ${word}; got ${show(notRep).slice(0, 700)}`);
});

test('FR11 [AC10]: no node B held before changed; the only new relationships at an old node are the restored links', async () => {
  const { imp, after, before } = await main();
  const data = answered(imp, 'imp');
  assert(data.counts && Number.isInteger(data.counts.linksRestored), `the answer counts the links it restored; got ${show(data.counts)}`);
  const now = new Map(after.nodes.map((n) => [n.props.tapestryKey, n]));
  const changed = [];
  for (const n of before.nodes) {
    const m = now.get(n.props.tapestryKey);
    if (!m || show([...m.labels].sort()) !== show([...n.labels].sort()) || I.canon(m.props) !== I.canon(n.props)) changed.push(n.props.uuid || n.props.tapestryKey);
  }
  assert(!changed.length, `every node B held keeps its labels and properties; changed ${show(changed.slice(0, 5))}`);
  const relKey = (r) => `${r.from} ${r.type} ${r.to} ${I.canon(r.props)}`;
  const had = new Set(after.rels.map(relKey));
  const lost = before.rels.filter((r) => !had.has(relKey(r)));
  assert(!lost.length, `every relationship B held is still there; lost ${lost.length}`);
  const oldEids = new Set(oldNodes(after, before).map((n) => n.eid));
  const beforeRels = new Set(before.rels.map(relKey));
  const touching = after.rels.filter((r) => !beforeRels.has(relKey(r)) && (oldEids.has(r.from) || oldEids.has(r.to)));
  assert(touching.length === data.counts.linksRestored, `the only new relationships at a node B held are the ${data.counts.linksRestored} restored links; got ${touching.length}: ${show(touching.map((r) => r.type)).slice(0, 300)}`);
});

test('FR12 [AC10, Decision 9]: nothing signed or sent; one change entry, import file\'s, naming what it added', async () => {
  const { imp, after, before, impLog, doc } = await main();
  const data = answered(imp, 'imp');
  assert(X.signings(imp.spy) === 0, `nothing was signed; the spy saw ${show(imp.spy)}`);
  assert(!impLog.some((x) => ['strfry-import', 'publish', 'connect'].includes(x.at)), 'nothing was sent to a relay or connected to');
  const entries = I.entriesOf(after).filter((e) => !I.entriesOf(before).some((o) => o.tapestryKey === e.tapestryKey));
  assert(entries.length === 1 && entries[0].operation === 'import file' && entries[0].byRole === 'owner', `exactly one new change entry, operation import file, by the owner; got ${show(entries.map((e) => [e.operation, e.byRole]))}`);
  const ch = (name) => entries[0].changes.filter((c) => c.change === name);
  const added = ch('nodes-added');
  const made = newNodes(after, before).map((n) => n.props.tapestryKey).sort();
  assert(added.length === 1 && added[0].count === doc.nodes.length && show([...(added[0].nodes || [])].sort()) === show(made), `nodes-added: count ${doc.nodes.length}, naming each new node's key; got ${show(added).slice(0, 400)}`);
  const rels = ch('relationships-added');
  assert(rels.length === 1 && rels[0].count === doc.relationships.length, `relationships-added: count ${doc.relationships.length}; got ${show(rels)}`);
  const restored = ch('links-restored');
  assert(restored.length === 1 && restored[0].count === data.counts.linksRestored, `links-restored: count ${data.counts.linksRestored}; got ${show(restored)}`);
  assert(!ch('nodes-reused').length, 'no nodes-reused: nothing was already here');
  assert(data.change && data.change.id === entries[0].tapestryKey && data.change.operation === 'import file', `the answer's change is that entry; got ${show(data.change).slice(0, 300)}`);
});

test('FR13 [AC8, Decision 8]: the answer names the root here, counts what the file held, and reads back what landed', async () => {
  const { imp, doc, after } = await main();
  const data = answered(imp, 'imp');
  assert(data.dryRun === false, `dryRun false; got ${show(data.dryRun)}`);
  const rootHere = `39999:${B}:${TAPESTRY_D}`;
  assert(data.root && data.root.address === rootHere && data.root.key === I.keyAt(after, rootHere) && data.root.name === 'Widgets and Gadgets', `root: the tapestry's address here, the key it got and its name; got ${show(data.root)}`);
  const c = data.counts || {};
  assert(c.nodes === doc.nodes.length && c.relationships === doc.relationships.length && c.reused === 0, `counts: the file's ${doc.nodes.length} nodes and ${doc.relationships.length} relationships, none reused; got ${show(c)}`);
  assert(I.canon(c.nodesByLabel) === I.canon(doc.counts.nodesByLabel) && I.canon(c.relationshipsByType) === I.canon(doc.counts.relationshipsByType), `counts by label and type are the file's; got ${show(c).slice(0, 400)}`);
  const l = data.landed || {};
  assert(l.nodes === doc.nodes.length, `landed: the ${doc.nodes.length} new nodes, read back from the graph; got ${show(l).slice(0, 400)}`);
  for (const [label, n] of Object.entries(doc.counts.nodesByLabel)) assert((l.nodesByLabel || {})[label] === n, `landed.nodesByLabel.${label} is ${n}; got ${show(l.nodesByLabel)}`);
  for (const [type, n] of Object.entries(doc.counts.relationshipsByType)) assert(((l.relationshipsByType || {})[type] || 0) >= n, `landed.relationshipsByType.${type} is at least the file's ${n}; got ${show(l.relationshipsByType)}`);
  assert(Number.isInteger(data.cacheOutOfDate) && data.cacheOutOfDate >= 0, `cacheOutOfDate counts the nodes whose stored JSON wasn't rebuilt, kept or failed (ADR firmware-from-file/0003 Decision 4); got ${show(data.cacheOutOfDate)}`);
});

test('FR14 [AC8]: B\'s export of the imported tapestry is A\'s file apart from exportedAt and the recomputed addresses', async () => {
  const { re, doc, hereN, imp } = await main();
  const data = answered(imp, 'imp');
  const fb = D.fileOf(re, 're').doc;
  const mapN = I.addressMap(doc, P);
  // The d-tags change with their addresses (FR6): an A file's d tag, as B would hold it.
  const dOf = new Map(doc.nodes.map((n) => [I.parts(n.address).d, I.parts(hereN(n.address)).d]));
  const mapRec = (rec) => {
    const r = I.mapStrings(rec, (s) => I.rewrite(s, mapN));
    r.tags = r.tags.map((t) => (t[0] === 'd' && dOf.has(t[1]) ? ['d', dOf.get(t[1])] : t));
    return r;
  };
  const sortRec = (rec) => I.sortKeys({ ...rec, tags: [...(rec.tags || [])].map((t) => JSON.stringify(t)).sort() });
  assert(fb.format === doc.format && fb.formatVersion === doc.formatVersion && I.canon(fb.placeholders) === I.canon(doc.placeholders), 'the same format, version and placeholders');
  assert(fb.root === hereN(doc.root), `the root is A's, here; got ${show(fb.root)}`);
  assert(show(I.sortKeys(fb.counts)) === show(I.sortKeys(doc.counts)), `the same counts; got ${show(fb.counts)} for ${show(doc.counts)}`);
  const want = new Map(doc.nodes.map((n) => [hereN(n.address), JSON.stringify(sortRec(mapRec(n)))]));
  const got = new Map(fb.nodes.map((n) => [n.address, JSON.stringify(sortRec(n))]));
  const missing = [...want.keys()].filter((a) => !got.has(a)), extra = [...got.keys()].filter((a) => !want.has(a));
  assert(!missing.length && !extra.length, `the same nodes, at the recomputed addresses; missing ${show(missing)}; not expected ${show(extra)}`);
  const differ = [...want.keys()].filter((a) => want.get(a) !== got.get(a));
  assert(!differ.length, `each node's record is A's, with B's addresses; differs at ${show(differ.slice(0, 3))}: want ${(want.get(differ[0]) || '').slice(0, 500)} got ${(got.get(differ[0]) || '').slice(0, 500)}`);
  const relKey = (x) => JSON.stringify(I.sortKeys(x));
  const wantRels = doc.relationships.map((x) => relKey(I.mapStrings(x, (s) => I.rewrite(s, mapN)))).sort();
  assert(show(fb.relationships.map(relKey).sort()) === show(wantRels), 'the same relationships, between the recomputed addresses');
  // Reports: what B's export leaves out is what A's did, but the links the import couldn't restore.
  const notRestored = I.reportsOf(data, 'link-not-restored');
  const linkKey = (x) => `${x.node} ${x.direction} ${x.type} ${x.other}`;
  const notKeys = new Set(I.reportsOf(doc, 'left-out-link').filter((x) => notRestored.some((r) => show(r).includes(x.type) && show(r).includes(I.parts(x.other).d) && show(r).includes(I.parts(x.node).d))).map(linkKey));
  const wantLeft = I.reportsOf(doc, 'left-out-link').filter((x) => !notKeys.has(linkKey(x))).map((x) => linkKey({ ...x, node: hereN(x.node), other: I.rewrite(x.other, mapN) })).sort();
  const gotLeft = I.reportsOf(fb, 'left-out-link').map(linkKey).sort();
  assert(show(gotLeft) === show(wantLeft), `its left-out links are A's but those the import couldn't restore; missing ${show(wantLeft.filter((x) => !gotLeft.includes(x))).slice(0, 400)}; not expected ${show(gotLeft.filter((x) => !wantLeft.includes(x))).slice(0, 400)}`);
  const unresolved = (f) => I.reportsOf(f, 'unresolved-key-link').map((x) => `${I.rewrite(x.node, mapN)} ${x.key}`).sort();
  assert(show(unresolved(fb)) === show(unresolved(doc)), `the same unresolved links, by node and key; got ${show(unresolved(fb))}`);
  assert(show(I.reportsOf(fb, 'other-author').map((x) => x.node)) === show(I.reportsOf(doc, 'other-author').map((x) => x.node)), 'the same other authors');
});

test('FR15 [AC8]: the imported concepts are among the headers the Concepts page lists', async () => {
  const { imp, after } = await main();
  answered(imp, 'imp');
  // The page's header match (ui/src/pages/concepts/ConceptList.jsx's QUERY, its first two lines).
  const rows = E.run(I.copy(after), 'MATCH (h:NostrEvent|TapestryNode) WHERE (h:ListHeader OR h:ConceptHeader) AND h.kind IN [9998, 39998] RETURN h.uuid AS uuid', {}).rows.map((r) => r.uuid);
  for (const a of [`39998:${B}:widget`, `39998:${B}:gadget`]) assert(rows.includes(a), `the Concepts page's header match finds ${a}; got ${show(rows.filter((x) => !x.includes(':concept-') && !x.endsWith('-schema'))).slice(0, 300)}`);
});

test('FR16 [AC1, Decision 8]: a dry run answers the plan the import carries out, and changes nothing', async () => {
  const { dry, afterDry, before, imp } = await main();
  const p = answered(dry, 'dry');
  const d = answered(imp, 'imp');
  assert(p.dryRun === true, `dryRun true; got ${show(p.dryRun)}`);
  for (const k of ['change', 'landed', 'cacheOutOfDate', 'cacheRebuilt', 'cacheNotRebuilt']) assert(p[k] === undefined || p[k] === null, `a dry run answers no ${k}; got ${show(p[k]).slice(0, 200)}`);
  assert(show(I.sortKeys(p.counts)) === show(I.sortKeys(d.counts)), `its counts are the import's; got ${show(p.counts)} for ${show(d.counts)}`);
  const codes = (x) => I.canon(I.tally(I.reportsOf(x).map(I.codeOf)));
  assert(codes(p) === codes(d), `its reports are the import's, kind by kind; got ${codes(p)} for ${codes(d)}`);
  assert(p.root && p.root.address === d.root.address && p.root.name === d.root.name, `its root is the import's; got ${show(p.root)}`);
  assert(F.sameGraph(before, afterDry), `the graph after a dry run is the graph before; differs: ${show(F.graphDiff(before, afterDry))}`);
  assert(I.importEntries(afterDry).length === 0, 'a dry run records no change entry');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
