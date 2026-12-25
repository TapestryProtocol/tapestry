'use strict';
/**
 * Shared bare-placeholder rule parity across every reader and between the JavaScript and Cypher forms
 * (export/_scope.js isBarePlaceholder & barePlaceholderCypher). Run by test/operations.test.js.
 *
 *   PP1  import file concept-key protection catches undated ConceptHeader with only a `names` tag (no name/tapestryValue)
 *        and undated ConceptHeader with only `content` text (dry run and real, nothing written)
 *   PP2  every reader of isBarePlaceholder / barePlaceholderCypher agrees on the same 8 near-placeholder nodes
 *   PP3  JavaScript isBarePlaceholder and Cypher barePlaceholderCypher return identical answers across 14 edge cases
 */

const crypto = require('crypto');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const X = require('../../helpers/exportFixtures');
const F = require('../../helpers/importFixtures');
const I = require('../../helpers/fileImportFixtures');
const CG = require('../../helpers/cypherGraphFake');
const E = require('../../helpers/cypherEngine');

const { ROOT, assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: bare-placeholder rule parity across readers and Cypher');
const { post, P, B } = I;

const Sc = () => require(path.join(ROOT, 'src/operations/catalog/export/_scope'));

/**
 * The 8 near-placeholders (all carrying NostrEvent:TapestryNode, and ConceptHeader where needed for header readers):
 *   1. bare                       no created_at, no name, no tapestryValue, no content, no tags -> placeholder (true)
 *   2. bare-with-content-label    ListItem + ConceptHeader, no created_at/name/tapestryValue/content/tags -> placeholder (true)
 *   3. undated-name               name: 'alpha' -> live (false)
 *   4. undated-tapestry-value     tapestryValue: 'beta' -> live (false)
 *   5. undated-content            content: 'some body text' -> live (false)
 *   6. undated-one-tag            1 HAS_TAG tag (type 'note', value 'hi') -> live (false)
 *   7. undated-empty-strings      name: '', tapestryValue: '', content: '', no tags -> placeholder (true)
 *   8. dated-zero                 created_at: 0, no name/tapestryValue/content/tags -> live (false)
 */
const EIGHT = Object.freeze([
  { id: 'bare', labels: ['NostrEvent', 'TapestryNode'], props: {}, tags: [], expect: true },
  { id: 'bare-with-content-label', labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'ListItem', 'TapestryNode'], props: {}, tags: [], expect: true },
  { id: 'undated-name', labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], props: { name: 'alpha' }, tags: [], expect: false },
  { id: 'undated-tapestry-value', labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], props: { tapestryValue: 'beta' }, tags: [], expect: false },
  { id: 'undated-content', labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], props: { content: 'some body text' }, tags: [], expect: false },
  { id: 'undated-one-tag', labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], props: {}, tags: [['note', 'hi']], expect: false },
  { id: 'undated-empty-strings', labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], props: { name: '', tapestryValue: '', content: '' }, tags: [], expect: true },
  { id: 'dated-zero', labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], props: { created_at: 0 }, tags: [], expect: false },
]);

function buildEightGraph(ta, { allHeaders = false } = {}) {
  const s = F.emptyGraph();
  const fw = X.firmware(s, { key: X.KEYS.ta });
  // Ensure we also work under arbitrary pubkey `ta`
  const items = [];
  for (let i = 0; i < EIGHT.length; i += 1) {
    const c = EIGHT[i];
    const key = crypto.randomUUID();
    const addr = `39998:${ta}:near-ph-${i}`;
    const labels = allHeaders && !c.labels.includes('ConceptHeader')
      ? [...c.labels, 'ConceptHeader']
      : [...c.labels];
    const eid = s.nextEid++;
    s.nodes.push({
      eid,
      labels,
      props: { uuid: addr, kind: 39998, pubkey: ta, tapestryKey: key, ...c.props },
    });
    for (let j = 0; j < c.tags.length; j += 1) {
      const [type, value] = c.tags[j];
      const teid = s.nextEid++;
      s.nodes.push({
        eid: teid,
        labels: ['NostrEventTag', 'TapestryNode'],
        props: { uuid: `${addr}:tag:${j}`, type, value, tapestryKey: crypto.randomUUID() },
      });
      s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: eid, to: teid, props: {} });
    }
    items.push({ ...c, key, addr, eid });
  }
  return { state: s, fw, items };
}

test('PP1: import file protects undated ConceptHeader holding only a names tag or only content text against concept-key clashes (dry & real)', async () => {
  const b = I.worldB();
  const common = { ownEvents: b.ownEvents };
  // Build a simple arriving tapestry carrying concept 'quartz' at nonce address quartz~1
  const ex = await I.exported();
  const baseDoc = I.copy(ex.doc);
  // Keep only the tapestry root + widget header remapped to quartz~1 (concept key 'quartz')
  const stateA = F.emptyGraph();
  const fwA = X.firmware(stateA, { key: X.KEYS.ta });
  const dirA = S.tmp('pp1-build-');
  const fileA = path.join(dirA, 'graph.json');
  CG.writeState(fileA, stateA);
  const aRes = X.runOps(fileA, [X.op('c', 'create-concept', { name: 'quartz', plural: 'quartzes', description: 'Quartz.' })]);
  const qC = X.setupData(aRes, 'c', 'quartz').concept;
  const sA = CG.readState(fileA);
  const uuidOf = (k) => X.nodeByKey(sA, k).props.uuid;
  const tapJson = {
    word: { slug: 'tapestry-pp1', name: 'PP1 Pack', wordTypes: ['word'] },
    tapestry: { slug: 'tapestry-pp1', title: 'PP1 Pack', description: 'PP1.' },
    graph: {
      graphType: 'tapestry',
      nodes: [{ slug: 'quartz', uuid: uuidOf(qC.conceptHeader), name: 'quartz' }],
      relationshipTypes: [],
      relationships: [],
      imports: [{ slug: 'concept-graph-for-quartz', uuid: uuidOf(qC.nodes.conceptGraph) }],
    },
  };
  const letter = F.letter(X.KEYS.ta, {
    kind: 39999, at: 1690002100,
    tags: [['d', 'tapestry-pp1'], ['name', 'PP1 Pack'], ['z', fwA.header('tapestry')], ['json', JSON.stringify(tapJson)]],
  });
  F.today(sA, letter);
  F.wire(sA, fwA.superset('tapestry'), 'HAS_ELEMENT', X.addressOf(letter));
  const tapKey = F.nodesAt(sA, X.addressOf(letter))[0].props.tapestryKey;
  const D = require('../../helpers/fileExportFixtures');
  const expR = D.runFile({ state: sA, ownEvents: [...fwA.letters, letter], lmdb: null, label: 'pp1-exp', requests: [D.get('ex', 'owner', tapKey)] });
  const rawDoc = D.fileOf(expR, 'ex').doc;
  // Move quartz header to quartz~1 so it clashes by concept key against an undated header at 39998:B:quartz
  const remap = new Map([[`39998:${P}:quartz`, `39998:${P}:quartz~1`]]);
  const nonceDoc = I.mapStrings(rawDoc, (s) => I.rewrite(s, remap));
  for (const n of nonceDoc.nodes) {
    if (n.address === `39998:${P}:quartz~1`) n.tags = n.tags.map((t) => (t[0] === 'd' ? ['d', 'quartz~1'] : t));
  }
  const nonceBytes = I.bytesOf(nonceDoc);

  // Case A: undated ConceptHeader with ONLY a `names` tag (no name/tapestryValue/created_at) -> MUST refuse 409!
  const sTagOnly = I.copy(b.state);
  const k1 = E.run(sTagOnly, 'CREATE (n:NostrEvent:ConceptHeader:TapestryNode {uuid: $u, kind: 39998, pubkey: $pk}) SET n.tapestryKey = randomUUID() RETURN n.tapestryKey AS k', { u: `39998:${B}:quartz`, pk: B }).rows[0].k;
  E.run(sTagOnly, "MATCH (n:TapestryNode {tapestryKey: $k}) CREATE (n)-[:HAS_TAG]->(t:NostrEventTag {uuid: 'pp1-names', type: 'names', value: 'quartz', value1: 'quartzes'}) SET t.tapestryKey = randomUUID()", { k: k1 });
  const rTagOnly = I.runB({ ...common, state: I.copy(sTagOnly), label: 'pp1-tag-only', requests: [post('dry', 'owner', nonceBytes, { dryRun: true }), post('imp', 'owner', nonceBytes)] });
  for (const id of ['dry', 'imp']) {
    const x = rTagOnly.req(id);
    assert(x.status === 409 && x.body && x.body.code === 'held-by-another-tapestry', `tag-only undated header ${id}: expected 409 held-by-another-tapestry; got ${x.status} ${show(x.body).slice(0, 600)}`);
  }
  assert(F.sameGraph(sTagOnly, rTagOnly.state()), 'tag-only refusal wrote nothing');

  // Case B: undated ConceptHeader with ONLY `content` text + slug tag? No, ONLY `content` text and address 39998:B:quartz (address clash when file tries to change it!)
  const origBytes = I.bytesOf(rawDoc);
  const sContentOnly = I.copy(b.state);
  E.run(sContentOnly, "CREATE (n:NostrEvent:ConceptHeader:TapestryNode {uuid: $u, kind: 39998, pubkey: $pk, content: 'some prose'}) SET n.tapestryKey = randomUUID() RETURN n.tapestryKey AS k", { u: `39998:${B}:quartz`, pk: B });
  const rContentOnly = I.runB({ ...common, state: I.copy(sContentOnly), label: 'pp1-content-only', requests: [post('dry', 'owner', origBytes, { dryRun: true }), post('imp', 'owner', origBytes)] });
  for (const id of ['dry', 'imp']) {
    const x = rContentOnly.req(id);
    assert(x.status === 409 && x.body && x.body.code === 'held-by-another-tapestry', `content-only undated node ${id}: expected 409 held-by-another-tapestry; got ${x.status} ${show(x.body).slice(0, 600)}`);
  }
  assert(F.sameGraph(sContentOnly, rContentOnly.state()), 'content-only refusal wrote nothing');
  assert(baseDoc.nodes.length > 0, 'setup');
});

test('PP2: every reader of the shared bare-placeholder rule returns the exact same answer for all 8 near-placeholders', async () => {
  const ta = X.KEYS.ta.pubkey;
  const hadTa = Object.prototype.hasOwnProperty.call(process.env, 'TA_PUBKEY');
  const savedTa = process.env.TA_PUBKEY;
  process.env.TA_PUBKEY = ta;
  try {
    const { state, items } = buildEightGraph(ta, { allHeaders: true });
    const read = async (q, p) => E.run(state, q, p || {}, { write: false }).rows;
    const scope = Sc();
    const N = require(path.join(ROOT, 'src/operations/catalog/graph/_nodes'));
    const R = require(path.join(ROOT, 'src/operations/catalog/graph/_removal'));
    const R1 = require(path.join(ROOT, 'src/operations/brain-rules/r1'));
    const EV = require(path.join(ROOT, 'src/operations/brain-rules/enumerated-value-allowed'));
    const TL = require(path.join(ROOT, 'src/operations/brain-rules/tapestry-link-names-a-node'));
    const ImpFile = require(path.join(ROOT, 'src/operations/catalog/import/file'));
    const ImpLetters = require(path.join(ROOT, 'src/operations/catalog/import/_letters'));
    const ExpLetters = require(path.join(ROOT, 'src/operations/catalog/export/_letters'));
    const Tap = require(path.join(ROOT, 'src/operations/catalog/graph/_tapestry'));
    const Se = require(path.join(ROOT, 'src/operations/catalog/graph/search-explorer'));
    const K = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts'));

    const allKeys = items.map((x) => x.key);
    const allAddrs = items.map((x) => x.addr);

    // 1. export/_scope.js: factsOf
    const factsMap = await scope.factsOf(read, allKeys);
    // 2. export/_scope.js: nodesNamed
    const namedMap = await scope.nodesNamed(read, allAddrs);
    // 3. export/_letters.js: HEADER_POINTERS -> isBarePlaceholder
    const headerPtrRows = await read(ExpLetters.HEADER_POINTERS, { uuids: allAddrs });
    const headerPtrPh = new Map();
    for (const r of headerPtrRows) {
      headerPtrPh.set(r.header, scope.isBarePlaceholder({
        labels: Array.isArray(r.labels) ? r.labels : [],
        created_at: r.created_at === undefined ? null : r.created_at,
        name: r.name,
        tapestryValue: r.tapestryValue,
        content: r.content,
        tagCount: r.tagCount,
      }));
    }
    // 4. graph/_nodes.js: whoseNode (also backs update-node, move-element, etc.)
    const whoseMap = new Map();
    for (const x of items) whoseMap.set(x.key, await N.whoseNode(read, x.key));
    // 5. graph/_removal.js: nodesWhole + factsFor (backs delete-concept, delete-set, list-set-links)
    const whole = await R.nodesWhole(read, allKeys);
    // 6. import/file.js: heldAt & ownConceptHeaders
    assert(typeof ImpFile._readers === 'object', 'import/file.js exposes _readers { heldAt, ownConceptHeaders } for parity verification');
    const heldMap = await ImpFile._readers.heldAt(read, allAddrs);
    const hdrList = await ImpFile._readers.ownConceptHeaders(read, ta);
    const hdrLiveAddrs = new Set(hdrList.map((h) => h.uuid));
    // 7. graph/_tapestry.js: readTapestryMembers (RESOLVE_BY_UUID & tapRows) via a tapestry listing all 8
    const tapAddr = `39999:${ta}:pp2-tap`;
    const tapJson = {
      word: { slug: 'pp2-tap', name: 'PP2 Tap', wordTypes: ['word'] },
      tapestry: { slug: 'pp2-tap', title: 'PP2 Tap', description: 'PP2.' },
      graph: { graphType: 'tapestry', nodes: items.map((x) => ({ slug: x.id, uuid: x.addr, name: x.id })), imports: [] },
    };
    const tapKey = E.run(state, 'CREATE (n:ListItem:TapestryNode {uuid: $u, kind: 39999, pubkey: $ta, name: "PP2 Tap", created_at: 1700000100}) SET n.tapestryKey = randomUUID() RETURN n.tapestryKey AS k', { u: tapAddr, ta }).rows[0].k;
    E.run(state, "MATCH (n:TapestryNode {tapestryKey: $k}) CREATE (n)-[:HAS_TAG]->(t:NostrEventTag {uuid: 'pp2-tap-j', type: 'json', value: $v}) SET t.tapestryKey = randomUUID()", { k: tapKey, v: JSON.stringify(tapJson) });
    const tapMembers = await Tap.readTapestryMembers(read, tapKey, { name: 'everyone', observer: null, cutoff: null, scored: false, own: [ta] });
    const tapLiveKeys = new Set(tapMembers.inByMap.keys());
    const tapRootPh = new Map();
    for (const item of items) {
      let thrownUnknown = false;
      try {
        await Tap.readTapestryMembers(read, item.key, { name: 'everyone', observer: null, cutoff: null, scored: false, own: [ta] });
      } catch (e) {
        if (e && e.code === Tap.UNKNOWN_TAPESTRY.code) thrownUnknown = true;
        else throw e;
      }
      tapRootPh.set(item.key, thrownUnknown);
    }
    // 8. import/_letters.js: record() exercises isPlaceholder(x) when deciding whether to merge a second node at uuid=ev.id (placeholder-merged)
    const impLettersPh = new Map();
    const aliceKeys = I.ALICE;
    for (const item of items) {
      const sCopy = I.copy(state);
      const ev = F.letter(aliceKeys, { kind: 39998, at: 1700000500, tags: [['d', `pp2-merge-${item.id}`], ['name', `merge-${item.id}`]] });
      // Point the item node's uuid to ev.id (authored by alice, not own) and create a primary event node at ev's address so record() checks isPlaceholder(x) for merge
      const targetNode = sCopy.nodes.find((nd) => nd.props && nd.props.tapestryKey === item.key);
      targetNode.props.uuid = ev.id;
      targetNode.props.pubkey = aliceKeys.pubkey;
      const primEid = sCopy.nextEid++;
      sCopy.nodes.push({ eid: primEid, labels: ['NostrEvent', 'TapestryNode'], props: { uuid: `39998:${aliceKeys.pubkey}:pp2-merge-${item.id}`, kind: 39998, pubkey: aliceKeys.pubkey, id: 'aa'.repeat(32), created_at: 1699999999, name: 'old', tapestryKey: crypto.randomUUID() } });
      const txFake = {
        read: async (q, p) => E.run(sCopy, q, p || {}, { write: false }).rows,
        run: async (q, p) => E.run(sCopy, q, p || {}, { write: true }),
      };
      const res = await ImpLetters.record(txFake, ev, { own: [ta], caller: { role: 'owner', pubkey: ta } });
      const merged = !!(res.entry && Array.isArray(res.entry.changes) && res.entry.changes.some((ch) => ch.change === 'placeholder-merged'));
      impLettersPh.set(item.key, merged);
    }
    // 9. brain-rules/r1.js: Cypher scan + JS violations (direct)
    const r1Scanned = new Set((await R1.scan(read, { kind: 'graph' })).map((i) => i.node));
    const r1Violations = await R1.violations(allKeys.map((k) => ({ node: k })), read);
    const r1PlaceholderByJs = new Set(r1Violations.filter((v) => v.unjudged && v.code === 'placeholder').map((v) => v.item.node));
    // 10. graph/describe-node.js (lean + full) AND graph/delete-node.js (dryRun) via real operationsHarness on the 8 nodes
    const dirH = S.tmp('pp2-ops-');
    const fileH = path.join(dirH, 'graph.json');
    CG.writeState(fileH, I.copy(state));
    const reqs = [];
    for (const x of items) {
      reqs.push({ id: `desc-lean-${x.id}`, method: 'GET', url: `/api/tapestry/graph/describe-node?node=${x.key}&view=lean`, caller: 'owner' });
      reqs.push({ id: `desc-full-${x.id}`, method: 'GET', url: `/api/tapestry/graph/describe-node?node=${x.key}`, caller: 'owner' });
      reqs.push({ id: `del-${x.id}`, method: 'POST', url: '/api/tapestry/graph/delete-node', caller: 'owner', body: { node: x.key, dryRun: true } });
    }
    const rOps = S.answered(S.runHarness({ timeoutMs: 60000, scenarios: [{ graphFake: { stateFile: fileH, engine: 'cypher' }, requests: reqs }] }, { dir: dirH, env: { ...S.childEnv(dirH), TA_PUBKEY: ta }, timeout: 60000 }));
    // 11. graph/search-explorer.js: nodesStatement selects content & tagCount + isPlaceholderRow agrees on all 8
    const seQuery = Se._readers.nodesStatement();
    assert(/n\.content\s+AS\s+content/.test(seQuery) && /tagCount/.test(seQuery), 'search-explorer nodesStatement reads content and tagCount');
    const seRows = await read(
      `UNWIND $keys AS k MATCH (n:TapestryNode {tapestryKey: k})
       WITH n, COUNT { MATCH (n)-[:HAS_TAG]->(:NostrEventTag) } AS tagCount
       RETURN n.tapestryKey AS key, n.uuid AS address, n.name AS rawName, n.tapestryValue AS tapestryValue,
              n.content AS content, tagCount, n.created_at AS createdAt, labels(n) AS labels`,
      { keys: allKeys },
    );
    const sePh = new Map(seRows.map((r) => [r.key, Se._readers.isPlaceholderRow(r)]));
    // 12. brain-rules/enumerated-value-allowed.js: real violations() distinguishes placeholder (BY_NODE.imported) vs live own (BY_NODE.own) for all 8
    const IFW = require(path.join(ROOT, 'src/lib/installedFirmware'));
    const H = require('../../helpers/installedFirmwareGraph');
    const evState = I.copy(state);
    H.seedFirmware(evState, { ta, list: { version: '1.0.0', at: '2026-12-01T00:00:00Z' } });
    const evRead = async (q, p) => E.run(evState, q, p || {}, { write: false }).rows;
    IFW.invalidate();
    await IFW.ensure(evRead);
    const evSrcHdr = E.run(evState, 'CREATE (h:ListHeader:ConceptHeader:TapestryNode {uuid: $u, kind: 39998, pubkey: $ta, name: "mood", created_at: 1700000100}) SET h.tapestryKey = randomUUID() RETURN h.tapestryKey AS k', { u: `39998:${ta}:mood`, ta }).rows[0].k;
    const evSrcSup = E.run(evState, 'CREATE (s:ListItem:Superset:TapestryNode {uuid: $u, kind: 39999, pubkey: $ta, name: "moods", created_at: 1700000100}) SET s.tapestryKey = randomUUID() RETURN s.tapestryKey AS k', { u: `39999:${ta}:mood-superset`, ta }).rows[0].k;
    F.wire(evState, `39998:${ta}:mood`, 'IS_THE_CONCEPT_FOR', `39999:${ta}:mood-superset`);
    const evTgtHdr = E.run(evState, 'CREATE (h:ListHeader:ConceptHeader:TapestryNode {uuid: $u, kind: 39998, pubkey: $ta, name: "item", created_at: 1700000100}) SET h.tapestryKey = randomUUID() RETURN h.tapestryKey AS k', { u: `39998:${ta}:item`, ta }).rows[0].k;
    const evTgtSup = E.run(evState, 'CREATE (s:ListItem:Superset:TapestryNode {uuid: $u, kind: 39999, pubkey: $ta, name: "items", created_at: 1700000100}) SET s.tapestryKey = randomUUID() RETURN s.tapestryKey AS k', { u: `39999:${ta}:item-superset`, ta }).rows[0].k;
    const evTgtSch = E.run(evState, 'CREATE (s:ListItem:JSONSchema:TapestryNode {uuid: $u, kind: 39999, pubkey: $ta, name: "item schema", created_at: 1700000100}) SET s.tapestryKey = randomUUID() RETURN s.tapestryKey AS k', { u: `39999:${ta}:item-schema`, ta }).rows[0].k;
    F.wire(evState, `39998:${ta}:item`, 'IS_THE_CONCEPT_FOR', `39999:${ta}:item-superset`);
    F.wire(evState, `39999:${ta}:item-schema`, 'IS_THE_JSON_SCHEMA_FOR', `39998:${ta}:item`);
    E.run(evState, 'MATCH (s:TapestryNode {tapestryKey: $s}), (sc:TapestryNode {tapestryKey: $sc}) CREATE (s)-[:ENUMERATES {destinationPath: "word.mood", sourcePath: "word.slug"}]->(sc)', { s: evSrcSup, sc: evTgtSch });
    for (const x of items) {
      // Put a bad value in an own section under 'word' (not target concept's oKey 'item') so byNode reaches isBarePlaceholder
      const n = evState.nodes.find((nd) => nd.props && nd.props.tapestryKey === x.key);
      n.props.tapestryOwnSections = JSON.stringify({ word: { mood: 'not-a-mood' } });
      F.wire(evState, `39999:${ta}:item-superset`, 'HAS_ELEMENT', x.addr);
    }
    const evViol = await EV.violations(allKeys.map((k) => ({ node: k })), evRead);
    const evPh = new Map();
    for (const v of evViol) {
      if (v && v.item && v.choice && typeof v.choice.wayOn === 'string') {
        evPh.set(v.item.node, /placeholder the import made/.test(v.choice.wayOn));
      }
    }
    // 13. brain-rules/tapestry-link-names-a-node.js: real violations() reads json tag of undated tag-only node (and content-only own section)
    const tlState = I.copy(state);
    const tlRead = async (q, p) => E.run(tlState, q, p || {}, { write: false }).rows;
    const tlTagOnlyKey = crypto.randomUUID();
    const tlTagOnlyAddr = `39998:${ta}:pp2-tl-tagonly`;
    const tlEid = tlState.nextEid++;
    tlState.nodes.push({ eid: tlEid, labels: ['NostrEvent', 'TapestryNode'], props: { uuid: tlTagOnlyAddr, kind: 39998, pubkey: ta, tapestryKey: tlTagOnlyKey } });
    const tlTagEid = tlState.nextEid++;
    tlState.nodes.push({ eid: tlTagEid, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: `${tlTagOnlyAddr}:j`, type: 'json', value: JSON.stringify({ word: { note: '[broken](tapestry:00000000-0000-4000-8000-000000000000)' } }), tapestryKey: crypto.randomUUID() } });
    tlState.rels.push({ eid: tlState.nextEid++, type: 'HAS_TAG', from: tlEid, to: tlTagEid, props: {} });
    const tlViol = await TL.violations([{ node: tlTagOnlyKey }], tlRead);
    assert(tlViol.length === 1 && tlViol[0].code === 'dead-link', `tapestry-link-names-a-node treats undated json-tag-only node as live own; got ${show(tlViol)}`);
    // 14. Cypher barePlaceholderCypher directly on all 8
    const cypherPhRows = await read(`UNWIND $keys AS k MATCH (n:TapestryNode {tapestryKey: k}) RETURN k AS key, (${scope.barePlaceholderCypher('n')}) AS ph`, { keys: allKeys });
    const cypherPhMap = new Map(cypherPhRows.map((r) => [r.key, r.ph === true]));

    for (const item of items) {
      const wantPh = item.expect;
      const leanRes = rOps.req(`desc-lean-${item.id}`);
      const fullRes = rOps.req(`desc-full-${item.id}`);
      const delRes = rOps.req(`del-${item.id}`);
      assert(leanRes.status === 200 && fullRes.status === 200, `describe-node ${item.id}: expected 200; got lean=${leanRes.status} full=${fullRes.status}`);
      const got = {
        'export/_scope.factsOf': factsMap.get(item.key).placeholder,
        'export/_scope.nodesNamed': !namedMap.has(item.addr),
        'export/_letters.HEADER_POINTERS': headerPtrPh.get(item.addr),
        'graph/_nodes.whoseNode': whoseMap.get(item.key).placeholder,
        'graph/_removal.nodesWhole+factsOf': N.factsOf(item.key, whole.get(item.key), whole.tagCounts.get(item.key)).placeholder,
        'graph/describe-node(lean)': (leanRes.body.data.problemCodes || []).includes('placeholder-node'),
        'graph/describe-node(full)': (fullRes.body.data.problems || []).some((p) => p.code === 'placeholder-node'),
        'graph/delete-node': delRes.status === 409 && delRes.body && delRes.body.code === 'placeholder-node',
        'graph/search-explorer': sePh.get(item.key),
        'graph/_tapestry.RESOLVE_BY_UUID': !tapLiveKeys.has(item.key),
        'graph/_tapestry.tapRows': tapRootPh.get(item.key),
        'import/_letters.isPlaceholder(merge)': impLettersPh.get(item.key),
        'import/file.heldAt': heldMap.get(item.addr).placeholder,
        'import/file.ownConceptHeaders': !hdrLiveAddrs.has(item.addr),
        'brain-rules/r1.scan(Cypher)': !r1Scanned.has(item.key),
        'brain-rules/r1.violations(JS)': r1PlaceholderByJs.has(item.key),
        'brain-rules/enumerated-value-allowed': evPh.get(item.key),
        'barePlaceholderCypher': cypherPhMap.get(item.key),
      };
      for (const [readerName, actual] of Object.entries(got)) {
        assert(actual === wantPh, `node "${item.id}": ${readerName} answered placeholder=${actual}, expected ${wantPh}`);
      }
    }
    assert(evSrcHdr && evTgtHdr && K, 'setup');
  } finally {
    require(path.join(ROOT, 'src/lib/installedFirmware')).invalidate();
    if (hadTa) process.env.TA_PUBKEY = savedTa;
    else delete process.env.TA_PUBKEY;
  }
});

test('PP3: JavaScript isBarePlaceholder and Cypher barePlaceholderCypher agree on every edge case', async () => {
  const scope = Sc();
  const s = F.emptyGraph();
  const cases = [
    { id: 'bare', labels: ['NostrEvent', 'TapestryNode'], props: {}, tags: [], expect: true },
    { id: 'with-list-item', labels: ['NostrEvent', 'ListItem', 'TapestryNode'], props: {}, tags: [], expect: true },
    { id: 'with-concept-header', labels: ['NostrEvent', 'ConceptHeader', 'TapestryNode'], props: {}, tags: [], expect: true },
    { id: 'name-space', labels: ['NostrEvent', 'TapestryNode'], props: { name: ' ' }, tags: [], expect: false },
    { id: 'name-empty', labels: ['NostrEvent', 'TapestryNode'], props: { name: '' }, tags: [], expect: true },
    { id: 'name-number', labels: ['NostrEvent', 'TapestryNode'], props: { name: 42 }, tags: [], expect: true },
    { id: 'tapestry-value-only', labels: ['NostrEvent', 'TapestryNode'], props: { tapestryValue: 'val' }, tags: [], expect: false },
    { id: 'content-only', labels: ['NostrEvent', 'TapestryNode'], props: { content: 'text' }, tags: [], expect: false },
    { id: 'content-empty', labels: ['NostrEvent', 'TapestryNode'], props: { content: '' }, tags: [], expect: true },
    { id: 'one-tag', labels: ['NostrEvent', 'TapestryNode'], props: {}, tags: [['names', 'x']], expect: false },
    { id: 'created-at-zero', labels: ['NostrEvent', 'TapestryNode'], props: { created_at: 0 }, tags: [], expect: false },
    { id: 'created-at-empty', labels: ['NostrEvent', 'TapestryNode'], props: { created_at: '' }, tags: [], expect: false },
    { id: 'created-at-string', labels: ['NostrEvent', 'TapestryNode'], props: { created_at: 'not-a-number' }, tags: [], expect: false },
    { id: 'no-nostr-event-label', labels: ['TapestryNode'], props: {}, tags: [], expect: false },
  ];
  for (let i = 0; i < cases.length; i += 1) {
    const c = cases[i];
    const key = crypto.randomUUID();
    const eid = s.nextEid++;
    s.nodes.push({ eid, labels: c.labels, props: { tapestryKey: key, ...c.props } });
    for (let j = 0; j < c.tags.length; j += 1) {
      const teid = s.nextEid++;
      s.nodes.push({ eid: teid, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: `pp3-${i}-${j}`, type: c.tags[j][0], value: c.tags[j][1], tapestryKey: crypto.randomUUID() } });
      s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: eid, to: teid, props: {} });
    }
    const cypherRow = E.run(
      s,
      `MATCH (n:TapestryNode {tapestryKey: $k}) RETURN (${scope.barePlaceholderCypher('n')}) AS ph`,
      { k: key },
      { write: false },
    ).rows[0];
    const cypherAns = cypherRow.ph === true;
    const jsAns = scope.isBarePlaceholder({
      labels: c.labels,
      created_at: c.props.created_at,
      name: c.props.name,
      tapestryValue: c.props.tapestryValue,
      content: c.props.content,
      tagCount: c.tags.length,
    });
    assert(jsAns === cypherAns, `edge case "${c.id}": JS=${jsAns} !== Cypher=${cypherAns}`);
    assert(jsAns === c.expect, `edge case "${c.id}": got ${jsAns}, expected ${c.expect}`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
