'use strict';
/**
 * export file — what the file holds, on the dummy tapestry. Run by test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/1-export-a-tapestry-to-a-file.md (AC1–AC7)
 *   ADR:   engineering-team/decisions/firmware-from-file/0001-export-a-tapestry-to-a-file.md (Decisions 2–7)
 *   Plan:  engineering-team/stories/firmware-from-file/1-export-a-tapestry-to-a-file.test-plan.md
 *
 * Stack-free, as file.test.js. The dummy tapestry, "Widgets and Gadgets" (test/helpers/fileExportFixtures.js says what
 * it holds; generic made-up data, never the real firmware), is exported twice by the owner in one run, then once more
 * in a second run over the graph the first left.
 *
 *   FC1  [AC1] the document: format tapestry-graph-file, formatVersion 1, exportedAt a time, both placeholders named,
 *        root the tapestry's address; the file's name is tapestry-widgets-and-gadgets-<the export's date>.json
 *   FC2  [AC2] exactly the expected nodes, each once: the tapestry, widget's and gadget's core nodes, Blue Widgets,
 *        Sprocket, Cog, both property trees, and alice's cat header, which the tapestry lists; not Rex, which Cog cites
 *   FC3  [AC2] exactly the relationships among them, HAS_TAG aside, each with both ends in the file
 *   FC4  [AC2] Cog CITES Rex is reported left-out-link, naming Cog, CITES and Rex; every left-out link's far end is
 *        outside the file
 *   FC5  [AC2] counts: nodes and relationships, by label and by type, are the file's own
 *   FC6  [AC3] the assistant's key appears nowhere in the file; {{ASSISTANT_PUBKEY}} stands in addresses, aTags, pubkeys,
 *        tag values and JSON content
 *   FC7  [AC4] each node record holds only address, kind, labels, properties, integers and tags; labels only the seven
 *        kept; properties only the six kept; no signed-event field, install record or key; the tapestry letter's id
 *        and signature appear nowhere; no person node
 *   FC8  [AC4] Sprocket's color is left out and reported left-out-property; its JSON content has no graphContext and
 *        keeps the rest
 *   FC9  [AC4] whole numbers: every kind is a number; Cog CITES Sprocket carries weight 3 and names it in integers
 *   FC10 [AC4] alice's cat header is kept with its author and reported other-author
 *   FC11 [AC5] the same export twice, and again in a second run, are identical apart from exportedAt; nodes are in
 *        address order and relationships in from, type, to order
 *   FC12 [AC6] the export read only: the graph is as it was, nothing was signed, nothing was sent to the relay
 *   FC13 [AC7] no in-file node's key appears in the file; Cog's link to Sprocket, its partner value and the tapestry's
 *        own link each name Sprocket by tapestry:{{KEY:<Sprocket's address>}}
 *   FC14 [AC7] Cog's links to Rex (outside the file) and to a ghost key (no node) are each reported unresolved-key-link,
 *        naming Cog, and left as they were
 *   FC15 [AC4, review round 1] with rows shaped as the real driver hands them over (a whole number inside a map is the
 *        driver's Integer: test/helpers/cypherGraphFake.js's driver.integers), weight is still 3, no {high, low} object
 *        reaches the file, and the file is the one the plain engine gives, apart from exportedAt
 *   FC16 [story firmware-from-file #2; ADR firmware-from-file/0001 Amendment 2, ADR 0002 Decision 4] each node whose
 *        d-tag ends in a hash records dParent, the neutral address its hash was taken over: Sprocket widget's header,
 *        Cog gadget's, Blue Widgets widget's superset, each property its concept's primary property; a node with no
 *        hashed d-tag (the headers, the core nodes, the tapestry, alice's cat) has none
 *   FC17 [same] on the extended dummy (test/helpers/fileImportFixtures.js): depth's dParent is dimensions', itself a
 *        derived node; Shelf's is firmware's tapestry superset, a neighbor outside the file
 */

const S = require('../../helpers/graphOpsSuite');
const X = require('../../helpers/exportFixtures');
const F = require('../../helpers/importFixtures');
const D = require('../../helpers/fileExportFixtures');

const { assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: export file — what the file holds, on the dummy tapestry');
const { get, neutral } = D;
const sorted = (xs) => [...xs].sort();
const tally = (xs) => xs.reduce((o, x) => { o[x] = (o[x] || 0) + 1; return o; }, {});
const canon = (o) => JSON.stringify(Object.keys(o || {}).sort().reduce((m, k) => { m[k] = o[k]; return m; }, {}));

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    D.needDecl();
    const d = await D.dummy();
    const k = d.keys;
    const before = X.copy(d.state);
    const r = D.runFile({ state: before, ownEvents: d.ownEvents, lmdb: d.lmdb, label: 'export-file-contents', requests: [get('one', 'owner', k.tapestry), get('two', 'owner', k.tapestry)] });
    const again = D.runFile({ file: r.file, ownEvents: d.ownEvents, lmdb: d.lmdb, label: 'export-file-again', requests: [get('three', 'admin', k.tapestry)] });
    const one = D.fileOf(r, 'one');
    const addressOfKey = (key) => { const n = X.nodeByKey(d.state, key); return n && n.props.uuid; };
    return { d, k, before, r, after: r.state(), rLog: r.log(), one, two: D.fileOf(r, 'two'), three: D.fileOf(again, 'three'), addressOfKey };
  })();
  return MAIN;
}

test('FC1 [AC1]: the document states its format and version, names both placeholders and its root, and its file name gives the tapestry and the date', async () => {
  const { r, one, d } = await main();
  const doc = one.doc;
  assert(doc.format === 'tapestry-graph-file' && doc.formatVersion === 1, `format tapestry-graph-file, formatVersion 1; got ${show({ format: doc.format, formatVersion: doc.formatVersion })}`);
  assert(typeof doc.exportedAt === 'string' && !Number.isNaN(Date.parse(doc.exportedAt)), `exportedAt is a time; got ${show(doc.exportedAt)}`);
  const ph = Object.keys(doc.placeholders || {});
  assert(ph.includes(D.PUBKEY_PLACEHOLDER) && ph.some((p) => p.startsWith('{{KEY:')), `placeholders names {{ASSISTANT_PUBKEY}} and {{KEY:<address>}}; got ${show(doc.placeholders)}`);
  assert(doc.root === neutral(d.addr.tapestry), `root is the tapestry's address, neutral; got ${show(doc.root)}`);
  const name = (String(r.req('one').headers['content-disposition']).match(/filename="([^"]+)"/) || [])[1];
  assert(name === `tapestry-widgets-and-gadgets-${doc.exportedAt.slice(0, 10)}.json`, `the file is named tapestry-widgets-and-gadgets-<YYYY-MM-DD>.json, the export's date; got ${show(name)}`);
});

test('FC2 [AC2, Decision 2]: exactly the tapestry, its two concepts\' core nodes, set, elements and property trees, and the other author\'s header it lists, each once; not Rex', async () => {
  const { one, d, addressOfKey } = await main();
  const got = one.doc.nodes.map((n) => n.address);
  const want = d.expected.nodes.map((key) => neutral(addressOfKey(key)));
  assert(got.length === new Set(got).size, `each node appears once; repeated: ${show(got.filter((a, i) => got.indexOf(a) !== i))}`);
  const missing = want.filter((a) => !got.includes(a)), extra = got.filter((a) => !want.includes(a));
  assert(!missing.length && !extra.length, `the file holds exactly the ${want.length} expected nodes; missing ${show(missing)}; not expected ${show(extra)}`);
  assert(!got.includes(neutral(d.addr.rex)), 'Rex, which Cog cites but the tapestry doesn\'t bring, is not in the file');
});

test('FC3 [AC2, Decision 3]: exactly the relationships among those nodes, HAS_TAG aside, with both ends in the file', async () => {
  const { one, d } = await main();
  const key = (from, type, to) => `${from} -${type}-> ${to}`;
  const got = one.doc.relationships.map((x) => key(x.from, x.type, x.to));
  const want = d.expected.relationships.map(([from, type, to]) => key(neutral(from), type, neutral(to)));
  const missing = want.filter((x) => !got.includes(x)), extra = got.filter((x) => !want.includes(x));
  assert(!missing.length && !extra.length, `the file holds exactly the ${want.length} expected relationships; missing ${show(missing)}; not expected ${show(extra)}`);
  const addresses = new Set(one.doc.nodes.map((n) => n.address));
  assert(one.doc.relationships.every((x) => addresses.has(x.from) && addresses.has(x.to)), 'each relationship\'s two ends are nodes of the file');
  assert(!one.doc.relationships.some((x) => x.type === 'HAS_TAG'), 'no HAS_TAG relationship: tags travel inside their node');
});

test('FC4 [AC2, Decision 3]: Cog CITES Rex is reported left-out-link and not followed; every left-out link reaches outside the file', async () => {
  const { one, d } = await main();
  const left = D.reportsOf(one.doc, 'left-out-link');
  const cites = left.filter((x) => show(x).includes(neutral(d.addr.cog)) && show(x).includes('CITES') && show(x).includes(neutral(d.addr.rex)));
  assert(cites.length === 1, `one left-out-link names Cog, CITES and Rex; got ${show(left).slice(0, 900)}`);
  const addresses = new Set(one.doc.nodes.map((n) => n.address));
  const mentioned = (x) => show(x).match(/3999[89]:[^"\s\\]+/g) || [];
  const inside = left.filter((x) => mentioned(x).length >= 2 && mentioned(x).every((a) => addresses.has(a)));
  assert(inside.length === 0, `no left-out link joins two nodes of the file; got ${show(inside)}`);
});

test('FC5 [AC2]: the counts by label and by type are the file\'s own, for the preview before saving', async () => {
  const { one } = await main();
  const c = one.doc.counts || {};
  assert(c.nodes === one.doc.nodes.length && c.relationships === one.doc.relationships.length, `counts.nodes and counts.relationships are the file's; got ${show(c)}`);
  assert(canon(c.nodesByLabel) === canon(tally(one.doc.nodes.flatMap((n) => n.labels))), `nodesByLabel tallies the nodes' labels; got ${show(c.nodesByLabel)}`);
  assert(canon(c.relationshipsByType) === canon(tally(one.doc.relationships.map((x) => x.type))), `relationshipsByType tallies the relationships; got ${show(c.relationshipsByType)}`);
});

test('FC6 [AC3, Decision 5]: the assistant\'s key appears nowhere in the file, and the placeholder stands wherever it was', async () => {
  const { one, d } = await main();
  assert(!one.text.toLowerCase().includes(D.TA.toLowerCase()), `the exporting instance's assistant key appears nowhere; found at ${one.text.toLowerCase().indexOf(D.TA.toLowerCase())}: …${one.text.slice(Math.max(0, one.text.toLowerCase().indexOf(D.TA.toLowerCase()) - 80), one.text.toLowerCase().indexOf(D.TA.toLowerCase()) + 80)}…`);
  const widget = D.recordAt(one.doc, d.addr.widgetHeader);
  assert(widget, `the widget header's record is at ${neutral(d.addr.widgetHeader)}`);
  assert(widget.properties.pubkey === D.PUBKEY_PLACEHOLDER, `its pubkey is the placeholder; got ${show(widget.properties.pubkey)}`);
  assert(String(widget.properties.aTag || '').includes(D.PUBKEY_PLACEHOLDER) || widget.properties.aTag === undefined, `its aTag, when it has one, carries the placeholder; got ${show(widget.properties.aTag)}`);
  const cog = D.recordAt(one.doc, d.addr.cog);
  const z = (cog.tags || []).find((t) => t[0] === 'z');
  assert(z && z[1] === neutral(d.addr.gadgetHeader), `Cog's z tag names gadget's header with the placeholder; got ${show(z)}`);
});

test('FC7 [AC4, Decision 4]: only portable content: the record\'s fields, the seven labels, the six properties; no event id, signature, install record, key or person', async () => {
  const { one, d, r } = await main();
  assert(one.doc.format === 'tapestry-graph-file' && one.doc.nodes.length > 0 && one.doc.relationships.length > 0, `the export produced a file with nodes and relationships to check, so this isn't vacuous; got ${one.doc.nodes && one.doc.nodes.length} nodes`);
  for (const n of one.doc.nodes) {
    const extra = Object.keys(n).filter((x) => !D.NODE_RECORD_KEYS.includes(x));
    assert(!extra.length, `${n.address}: a node record holds only ${D.NODE_RECORD_KEYS.join(', ')}; also ${show(extra)}`);
    assert(n.labels.every((l) => D.KEPT_LABELS.includes(l)), `${n.address}: labels only from ${D.KEPT_LABELS.join(', ')}; got ${show(n.labels)}`);
    const props = Object.keys(n.properties || {}).filter((p) => !D.KEPT_PROPERTIES.includes(p));
    assert(!props.length, `${n.address}: properties only from ${D.KEPT_PROPERTIES.join(', ')}; also ${show(props)}`);
  }
  for (const x of one.doc.relationships) {
    const extra = Object.keys(x).filter((y) => !D.REL_RECORD_KEYS.includes(y));
    assert(!extra.length, `a relationship record holds only ${D.REL_RECORD_KEYS.join(', ')}; also ${show(extra)}`);
  }
  for (const word of ['"tapestryKey"', '"created_at"', '"sentTo"', '"sentIds"', '"cameFrom"', '"installed"', '"tapestryJsonUpdatedAt"', '"NostrEvent"', '"TapestryNode"', '"NostrUser"', 'lmdb:']) {
    assert(!one.text.includes(word), `the file holds no ${word}`);
  }
  assert(!one.text.includes(d.keys.tapestryEventId) && !one.text.includes(d.keys.tapestrySig), 'the tapestry letter\'s event id and signature appear nowhere');
  assert(!one.text.includes(X.OWNER), 'the owner\'s key appears nowhere (no person node, no authorship)');
  assert(r.req('one').status === 200, 'the export answered');
});

test('FC8 [AC4, Decision 4]: Sprocket\'s color is left out and reported; its JSON content drops graphContext and keeps the rest', async () => {
  const { one, d } = await main();
  const sprocket = D.recordAt(one.doc, d.addr.sprocket);
  assert(sprocket && !('color' in (sprocket.properties || {})), `Sprocket's record has no color; got ${show(sprocket && sprocket.properties)}`);
  const left = D.reportsOf(one.doc, 'left-out-property').filter((x) => show(x).includes('color') && show(x).includes(neutral(d.addr.sprocket)));
  assert(left.length === 1, `left-out-property names color and Sprocket; got ${show(D.reportsOf(one.doc, 'left-out-property'))}`);
  const json = (sprocket.tags || []).find((t) => t[0] === 'json');
  assert(json, `Sprocket keeps its json tag; got ${show(sprocket.tags)}`);
  const content = JSON.parse(json[1]);
  assert(!('graphContext' in content), `its JSON content has no graphContext; got ${show(Object.keys(content))}`);
  assert(content.word && content.widget && content.widget.description === 'a toothed wheel', `and keeps the rest (its word block and its widget section); got ${show(content).slice(0, 400)}`);
});

test('FC9 [AC4, Decision 4]: whole numbers stay whole: every kind is a number, and Cog CITES Sprocket carries weight 3, named in integers', async () => {
  const { one, d } = await main();
  assert(one.doc.nodes.every((n) => Number.isInteger(n.kind)), `every node's kind is a whole number; got ${show(one.doc.nodes.map((n) => n.kind))}`);
  const cites = one.doc.relationships.find((x) => x.type === 'CITES' && x.from === neutral(d.addr.cog) && x.to === neutral(d.addr.sprocket));
  assert(cites, 'Cog CITES Sprocket is in the file');
  assert(cites.properties && cites.properties.weight === 3 && Array.isArray(cites.integers) && cites.integers.includes('weight'), `it carries weight 3 and names weight in integers; got ${show(cites)}`);
  assert(one.doc.nodes.every((n) => Array.isArray(n.integers)), 'every node record carries integers, a list');
});

test('FC10 [AC4, Decision 4]: another author\'s node the tapestry lists is kept with its author and reported other-author', async () => {
  const { one, d } = await main();
  const cat = D.recordAt(one.doc, d.addr.catHeader);
  assert(cat && cat.properties.pubkey === X.KEYS.alice.pubkey, `alice's cat header is in the file with her key; got ${show(cat && cat.properties)}`);
  const rep = D.reportsOf(one.doc, 'other-author').filter((x) => show(x).includes(d.addr.catHeader));
  assert(rep.length === 1, `other-author names it; got ${show(D.reportsOf(one.doc, 'other-author'))}`);
});

test('FC11 [AC5, Decision 6]: two exports, and a third in another run, are identical apart from the export time; nodes and relationships in their stated order', async () => {
  const { one, two, three } = await main();
  assert(one.doc.format === 'tapestry-graph-file' && one.doc.nodes.length > 1 && one.doc.relationships.length > 1, 'the export produced a file with nodes and relationships to order, so this isn\'t vacuous');
  assert(D.withoutTime(one.text) === D.withoutTime(two.text), 'the second export is the first, apart from exportedAt');
  assert(D.withoutTime(one.text) === D.withoutTime(three.text), 'an export in a later run (by an admin) is the same, apart from exportedAt');
  const addrs = one.doc.nodes.map((n) => n.address);
  assert(show(addrs) === show(sorted(addrs)), 'nodes are in address order');
  const rels = one.doc.relationships.map((x) => [x.from, x.type, x.to]);
  const ordered = [...rels].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0));
  assert(show(rels) === show(ordered), 'relationships are in from, type, to order');
});

test('FC12 [AC6, Decision 7]: the export read only: the graph is as it was, nothing was signed, nothing was sent', async () => {
  const { before, after, r, rLog, one } = await main();
  assert(one.doc.nodes.length > 0, 'the export produced a file, so the path under test ran');
  assert(F.sameGraph(before, after), `the graph after two exports is the graph before; differs: ${show(F.graphDiff(before, after))}`);
  assert(X.signings(r.spy) === 0, `nothing was signed; the spy saw ${show(r.spy)}`);
  assert(!rLog.some((x) => ['strfry-import', 'publish', 'connect'].includes(x.at)), `nothing was sent to the relay or anywhere; the log has ${show(rLog.filter((x) => ['strfry-import', 'publish', 'connect'].includes(x.at)))}`);
  assert(X.entriesOf(after).length === X.entriesOf(before).length, 'no change entry was recorded');
});

test('FC13 [AC7, Decision 5]: no in-file node\'s key appears; each link to Sprocket names it by tapestry:{{KEY:<its address>}}', async () => {
  const { one, d } = await main();
  const lower = one.text.toLowerCase();
  const leaked = [...d.expected.nodes, ...d.expected.tagKeys].filter((key) => lower.includes(String(key).toLowerCase()));
  assert(!leaked.length, `no key of a node in the file (or of its tags) appears in it; found ${show(leaked)}`);
  const link = D.keyLink(d.addr.sprocket);
  const cog = D.deepStrings(D.recordAt(one.doc, d.addr.cog));
  assert(cog.some((s) => s.includes(`[the sprocket](${link})`)), `Cog's description links [the sprocket](${link}); got ${show(cog.filter((s) => s.includes('sprocket'))).slice(0, 600)}`);
  assert(cog.includes(link), `Cog's partner is ${link} as its whole value; got ${show(cog.filter((s) => s.startsWith('tapestry:')))}`);
  const tap = D.deepStrings(D.recordAt(one.doc, d.addr.tapestry));
  assert(tap.some((s) => s.includes(`[the sprocket](${link})`)), `the tapestry's own description links [the sprocket](${link})`);
});

test('FC14 [AC7, Decision 5]: links to a node outside the file and to a key no node has are each reported unresolved-key-link, naming Cog, and left as they were', async () => {
  const { one, d, k } = await main();
  const reps = D.reportsOf(one.doc, 'unresolved-key-link');
  const toRex = reps.filter((x) => show(x).includes(neutral(d.addr.cog)) && show(x).includes(neutral(d.addr.rex)));
  const toGhost = reps.filter((x) => show(x).includes(neutral(d.addr.cog)) && show(x).includes(k.ghost));
  assert(toRex.length >= 1, `an unresolved-key-link names Cog and Rex's address; got ${show(reps).slice(0, 900)}`);
  assert(toGhost.length >= 1, `an unresolved-key-link names Cog and the ghost key; got ${show(reps).slice(0, 900)}`);
  const cog = D.deepStrings(D.recordAt(one.doc, d.addr.cog));
  assert(cog.some((s) => s.includes(`[Rex](tapestry:${d.w.keys.rex})`) && s.includes(`[a ghost](tapestry:${k.ghost})`)), 'both links are left as they were in Cog\'s description');
});

test('FC15 [AC4, Decision 4, review round 1]: with the real driver\'s integers, the file is the same: weight is 3, every kind a number, no {high, low} object', async () => {
  const { d, k, one } = await main();
  const state = { ...X.copy(d.state), driver: { integers: true } };
  const r = D.runFile({ state, ownEvents: d.ownEvents, lmdb: d.lmdb, label: 'export-file-driver-integers', requests: [get('drv', 'owner', k.tapestry)] });
  const x = r.req('drv');
  const text = Buffer.from(x.bodyBase64 || '', 'base64').toString('utf8');
  assert(x.status === 200, `with the driver's integers the export still answers 200 with the file; got ${x.status} ${text.slice(0, 500)}`);
  const doc = JSON.parse(text);
  assert(!/"(high|low)"\s*:/.test(text), `no driver Integer ({high, low}) reaches the file; found ${show((text.match(/.{0,80}"(high|low)"\s*:.{0,40}/) || [])[0])}`);
  const cites = doc.relationships.find((c) => c.type === 'CITES' && c.from === neutral(d.addr.cog) && c.to === neutral(d.addr.sprocket));
  assert(cites && cites.properties && cites.properties.weight === 3, `Cog CITES Sprocket carries weight 3, a number; got ${show(cites)}`);
  assert(doc.nodes.every((n) => Number.isInteger(n.kind)), `every kind is a whole number; got ${show(doc.nodes.map((n) => n.kind))}`);
  assert(D.withoutTime(text) === D.withoutTime(one.text), 'the file is the one the plain engine gives, apart from exportedAt');
});

test('FC16 [story firmware-from-file #2; ADR 0001 Amendment 2, ADR 0002 Decision 4]: each node whose d-tag ends in a hash names its parent in dParent, neutral; a node with no hashed d-tag has none', async () => {
  const { one, d } = await main();
  const { hash8 } = require(require('path').join(S.ROOT, 'src/lib/dtag.js'));
  const want = {
    sprocket: d.addr.widgetHeader, cog: d.addr.gadgetHeader, blueWidgets: X.nodeByKey(d.state, d.keys.widgetSuperset).props.uuid,
    size: X.nodeByKey(d.state, d.keys.widgetPrimaryProperty).props.uuid, partner: X.nodeByKey(d.state, d.keys.gadgetPrimaryProperty).props.uuid,
  };
  for (const [name, parent] of Object.entries(want)) {
    const rec = D.recordAt(one.doc, d.addr[name]);
    assert(rec, `${name}'s record is in the file at ${neutral(d.addr[name])}`);
    assert(rec.dParent === neutral(parent), `${name}'s record names its parent, ${neutral(parent)}, in dParent; got ${show(rec.dParent)}`);
    // The hash in the d-tag is the parent's: the field isn't a guess.
    assert(d.addr[name].endsWith(`-${hash8(parent)}`), `setup: ${name}'s address ends in the hash of ${parent}`);
  }
  // Every hashed node of the file has one, written neutral.
  const hashed = one.doc.nodes.filter((n) => /-[0-9a-f]{8}(~\d+)?$/.test(n.address.split(':').slice(2).join(':')));
  assert(hashed.length === 11, `the dummy's file holds 11 nodes whose d-tag ends in a hash; got ${hashed.length}`);
  const without = hashed.filter((n) => typeof n.dParent !== 'string' || !n.dParent);
  assert(!without.length, `every node whose d-tag ends in a hash has a dParent; none on ${show(without.map((n) => n.address))}`);
  assert(!hashed.some((n) => String(n.dParent).includes(D.TA)), 'each dParent is neutral: the assistant\'s key appears in none');
  for (const name of ['widgetHeader', 'gadgetHeader', 'widgetConceptGraph', 'tapestry', 'catHeader']) {
    const rec = D.recordAt(one.doc, d.addr[name]);
    assert(rec && !('dParent' in rec), `${name}, whose d-tag ends in no hash, has no dParent; got ${show(rec && rec.dParent)}`);
  }
});

test('FC17 [story firmware-from-file #2; ADR 0001 Amendment 2, ADR 0002 Decision 4]: a property under a derived property names it; a set made under a node outside the file names that node', async () => {
  const I = require('../../helpers/fileImportFixtures');
  const { doc, ext } = await I.exported();
  const rec = (name) => D.recordAt(doc, ext.addr[name]);
  assert(rec('depth') && rec('depth').dParent === neutral(ext.addr.dimensions), `depth names dimensions, itself derived, in dParent; got ${show(rec('depth') && rec('depth').dParent)}`);
  assert(rec('dimensions') && rec('dimensions').dParent === neutral(X.nodeByKey(ext.state, ext.keys.widgetPrimaryProperty).props.uuid), `dimensions names widget's primary property; got ${show(rec('dimensions') && rec('dimensions').dParent)}`);
  const shelf = rec('shelf');
  assert(shelf && shelf.dParent === neutral(ext.addr.tapestrySuperset), `Shelf names firmware's tapestry superset, its parent when made, in dParent; got ${show(shelf && shelf.dParent)}`);
  assert(!D.recordAt(doc, ext.addr.tapestrySuperset), 'and that superset is outside the file: the parent is found among the node\'s neighbors, not only the file');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
