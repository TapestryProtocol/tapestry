'use strict';
/**
 * tapestry-explorer-change #19, "Place a word in a concept, and take it out": what the server adds so the Explorer knows,
 * before a press, whether the operations take the node and which concepts they take it into, and so a refusal's panel
 * names what it names from facts rather than from an operation's message. Its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/19-place-a-node.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0019-place-a-node.md (Decisions 2, 3 and 4)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/19-place-a-node.test-plan.md
 *
 * Stack-free: the real catalog, over test/helpers/membershipGraph.js's seed for test/helpers/graphFake.js (the seed the
 * add-to-concept and remove-from-concept suites use), with the installed-firmware list the harness adds. Each run has a
 * seed of its own. Pure functions are loaded in a child with the suite's environment, so the firmware addresses they
 * read are the seed's.
 *
 *   PN1  list-node-concepts answers takesMemberships: true for a word in two concepts, a word in one, and a concept
 *        header; false for a tag, a graph rule's element, a set, a superset, a JSON Schema node and a property node;
 *        always a boolean; and add-to-concept refuses the node as its node (tag-node, made-elsewhere naming node) exactly
 *        where it is false
 *   PN2  the declared result lists takesMemberships as a required boolean, every answer validates, and the description
 *        says it; _memberships.js exports memberRefusal(facts, hit), which gives tag-node, made-elsewhere or null, and
 *        theNode and list-node-concepts both choose by it (one definition)
 *   PN3  list-concepts takes `takes` (boolean, false by default; /docs lists it): with it, every row carries takes, a
 *        boolean, false for word, graph context, every concept with no superset and every concept whose elements
 *        another operation makes, true for pet, dog, cat and another author's concept keyed set; and over every row,
 *        takes is false exactly where add-to-concept refuses the concept (reserved-key, no-superset, made-elsewhere
 *        naming concept); without it, no row carries takes and the rows are as they were
 *   PN4  _elements.js exports addRefusalOf({ oKey, uuid, hasSuperset }): reserved-key, then no-superset, then
 *        made-elsewhere by firmware address, else null; another author's concept keyed set is null; theConcept and
 *        list-concepts both choose by it
 *   PN5  the refusals carry their names: add-to-concept's name-in-use carries holder { tapestryKey, name, key: null };
 *        remove-from-concept's author-claim carries author, the author's hex key; its other-concept carries other and
 *        via, each { tapestryKey, name }; statuses unchanged; no other refusal of the run carries them
 *   PN6  Refusal copies author when a string, other and via when each is a plain object with a string tapestryKey
 *        (keeping tapestryKey, and name when a string or null), holder as ADR 0015 has it; any other shape is left out;
 *        openapi's REFUSAL_SCHEMA documents the four; refusal.js's header names them
 *   PN7  the story's criterion 9 at the operation level: Whiskers, in pet alone, added to beagle and then taken out of
 *        pet, is in beagle alone, listed by beagle's elements and not pet's, and each step recorded a change entry of
 *        its own
 *
 * EXPECTED at Test Design: PN1 to PN6 fail at the first field or export the server lacks (takesMemberships,
 * memberRefusal, takes, addRefusalOf, holder, author, other and via). PN6's holder part waits on story 15 (ADR 0015
 * Decision 4), which merges to staging first; its other parts are this story's. PN7 passes: the two operations already
 * move a word in two steps; it stands as criterion 9's operation-level check.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const M = require('../../helpers/membershipGraph');

const { ROOT, assert, show, tmp } = S;
const { OTHER } = M;
const { test, run } = S.makeSuite('operations: tapestry-explorer-change #19, place a node');

const ADR = 'ADR tapestry-explorer-change/0019';
const ADR15 = 'ADR tapestry-explorer-change/0015';
const GRAPH = '/api/tapestry/graph';
const NODE_CONCEPTS = path.join(ROOT, 'src/operations/catalog/graph/list-node-concepts.js');
const LIST_CONCEPTS = path.join(ROOT, 'src/operations/catalog/graph/list-concepts.js');
const MEMBERSHIPS = path.join(ROOT, 'src/operations/catalog/graph/_memberships.js');
const ELEMENTS = path.join(ROOT, 'src/operations/catalog/graph/_elements.js');
const REFUSAL = path.join(ROOT, 'src/operations/refusal.js');
const OPENAPI = path.join(ROOT, 'src/operations/openapi.js');
const FIRMWARE = path.join(ROOT, 'src/lib/installedFirmware.js');
const TAKES_REFUSALS = ['reserved-key', 'no-superset', 'made-elsewhere'];
const MADE_ELSEWHERE = ['concept-header', 'superset', 'json-schema', 'primary-property', 'properties-set', 'property-tree-graph', 'concept-graph', 'core-nodes-graph', 'set', 'property', 'graph-rule'];

const get = (id, op, params) => ({ id, method: 'GET', url: `${GRAPH}/${op}?${new URLSearchParams(params)}`, caller: 'owner' });
const post = (id, op, body) => ({ id, method: 'POST', url: `${GRAPH}/${op}`, caller: 'owner', body });
const nodeConcepts = (id, node) => get(id, 'list-node-concepts', { node, pov: 'everyone' });
const add = (id, node, concept, extra = {}) => post(id, 'add-to-concept', { node, concept, ...extra });
const rm = (id, node, concept, extra = {}) => post(id, 'remove-from-concept', { node, concept, ...extra });
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const canon = (x) => JSON.stringify(x, (k, v) => (isObject(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);

/** A fresh seed in a directory of its own; { file, dir, k, seed }. seed.file(dir) writes the same graph again elsewhere. */
async function fresh(label) {
  const seed = await M.seedMemberships();
  const file = seed.file(tmp(`place-a-node-${label}-`));
  return { file, dir: path.dirname(file), k: seed.keys, seed };
}
/** One harness run over a state file; S.answered's reader. */
function runOn(file, requests) {
  const dir = path.dirname(file);
  return S.answered(S.runHarness({ firmwareList: M.firmwareListOf(S.readState(file)), scenarios: [{ graphFake: { stateFile: file }, requests }] }, { dir }));
}
/** Run `code` in a child with the suite's environment (its TA_PUBKEY, so firmware addresses are the seed's); its RESULT. */
function inChild(code, what) {
  const child = spawnSync(process.execPath, ['-e', code], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('place-a-node-child-')), timeout: 60000 });
  const out = (child.stdout || '').split('RESULT:')[1];
  assert(out, `${what}: the child printed no result; ${(child.stderr || '').slice(-800)}`);
  return JSON.parse(out);
}
const nodeName = (g, key) => { const n = g.nodes.find((x) => x.props.tapestryKey === key); return n ? (n.props.tapestryValue || n.props.name || null) : null; };

// ── the reads' run: list-node-concepts for each kind of node, then add-to-concept with each as the node ──

let READS = null;
function reads() {
  if (READS) return READS;
  READS = (async () => {
    const { file, k, seed } = await fresh('reads');
    const sweepFile = seed.file(tmp('place-a-node-sweep-'));
    const before = S.readState(file);
    const nodes = {
      'a word in two concepts (Two Home, beagle and pet)': { key: k.twoHome, takes: true },
      'a word in one concept (Whiskers, pet)': { key: k.whiskers, takes: true },
      'a concept header (beagle\'s)': { key: k.beagle, takes: true },
      'a tag (Lucky\'s json tag)': { key: k.luckyJsonTag, takes: false },
      'a graph rule\'s element': { key: k.ruleElement, takes: false },
      'a set (walkers)': { key: k.walkers, takes: false },
      'a superset (beagle\'s)': { key: k.beagleSuperset, takes: false },
      'a JSON Schema node (beagle\'s)': { key: k.beagleNodes.jsonSchema, takes: false },
      'a property node': { key: k.propertyNode, takes: false },
    };
    const names = Object.keys(nodes);
    // Every read first; then the adds, which may change the graph, into cat, a concept every one of them may join.
    const a = runOn(file, [
      ...names.map((n, i) => nodeConcepts(`r${i}`, nodes[n].key)),
      get('lc', 'list-concepts', { pov: 'everyone', limit: '200' }),
      get('lc-takes', 'list-concepts', { pov: 'everyone', limit: '200', takes: 'true' }),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
      ...names.map((n, i) => add(`a${i}`, nodes[n].key, k.cat)),
    ]);
    // The rows of list-concepts, then add-to-concept of commandBeagle into each, over the same graph written again.
    const lc = a.req('lc');
    assert(lc.status === 200 && Array.isArray(lc.body.data.concepts), `guard: list-concepts answers the seed's concepts; got ${lc.status} ${show(lc.body).slice(0, 400)}`);
    const rows = lc.body.data.concepts;
    const sweep = runOn(sweepFile, rows.map((r, i) => add(`s${i}`, k.commandBeagle, r.tapestryKey)));
    return { a, k, nodes, names, rows, sweep, before };
  })();
  return READS;
}

test('PN1 [AC1; Decision 2]: list-node-concepts answers takesMemberships, true for a word or a concept header, false for a tag, a graph rule\'s element, a set, a superset, a JSON Schema node and a property node, and false exactly where add-to-concept refuses the node as its node', async () => {
  const { a, nodes, names } = await reads();
  const wrong = [];
  names.forEach((n, i) => {
    const x = a.req(`r${i}`);
    if (x.status !== 200) { wrong.push(`${n}: list-node-concepts answers 200; got ${x.status} ${show(x.body).slice(0, 300)}`); return; }
    const d = x.body.data;
    if (!('takesMemberships' in d)) { wrong.push(`${n}: the answer carries takesMemberships, always (${ADR} Decision 2: "The field is always present, so the Explorer never treats a missing field as true"); got the keys ${show(Object.keys(d))}`); return; }
    if (typeof d.takesMemberships !== 'boolean') wrong.push(`${n}: takesMemberships is a boolean; got ${show(d.takesMemberships)}`);
    if (d.takesMemberships !== nodes[n].takes) wrong.push(`${n}: takesMemberships is ${nodes[n].takes}; got ${show(d.takesMemberships)}`);
    const y = a.req(`a${i}`);
    const asNode = y.status === 409 && ['tag-node', 'made-elsewhere'].includes(y.body.code) && y.body.input === 'node';
    if (asNode === d.takesMemberships) wrong.push(`${n}: takesMemberships ${d.takesMemberships} must agree with add-to-concept, which ${asNode ? 'refuses' : 'does not refuse'} the node as its node (${y.status} ${y.body.code || y.body.data && y.body.data.outcome} ${y.body.input || ''})`);
  });
  assert(wrong.length === 0, `PN1 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

test('PN2 [Decision 2]: the declared result lists takesMemberships as a required boolean and every answer validates; memberRefusal(facts, hit) is the one definition theNode and list-node-concepts both use', async () => {
  const { a, names } = await reads();
  const wrong = [];
  const x = inChild(`process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(NODE_CONCEPTS)}).result || null))`, 'PN2');
  const schema = x && x.schema;
  const field = schema && schema.properties && schema.properties.takesMemberships;
  if (!field || field.type !== 'boolean') wrong.push(`the declared result's properties hold takesMemberships, a boolean; got ${show(field)}`);
  if (!schema || !Array.isArray(schema.required) || !schema.required.includes('takesMemberships')) wrong.push(`the declared result requires takesMemberships; got ${show(schema && schema.required)}`);
  if (field && !(typeof field.description === 'string' && /add-to-concept/.test(field.description) && /remove-from-concept/.test(field.description))) wrong.push(`takesMemberships' description names the two operations whose verdict it gives; got ${show(field && field.description)}`);
  if (schema) {
    const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
    const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
    names.forEach((n, i) => { const d = a.req(`r${i}`).body.data; if (d && !valid(d)) wrong.push(`${n}: the answer validates against the declared result; ${show(valid.errors).slice(0, 300)}`); });
  }
  const desc = inChild(`const d = require(${JSON.stringify(NODE_CONCEPTS)}); process.stdout.write('RESULT:' + JSON.stringify(String(d.description || '')))`, 'PN2');
  if (!/takesMemberships/.test(desc)) wrong.push('the read\'s description says what takesMemberships is');
  const m = inChild(`
    const M = require(${JSON.stringify(MEMBERSHIPS)});
    const f = M.memberRefusal;
    const out = { type: typeof f };
    if (typeof f === 'function') {
      const word = { key: 'k', labels: ['ListItem', 'TapestryNode'], uuid: '39999:x:y' };
      const tag = { key: 't', labels: ['NostrEventTag', 'TapestryNode'], uuid: null };
      const set = { slug: 'set', operation: 'graph create-set', what: 'a set', by: 'label' };
      const header = { slug: 'concept-header', operation: 'graph create-concept', what: 'a concept header', by: 'concept' };
      out.cases = { word: f(word, null), tag: f(tag, null), tagAndHit: f(tag, set), set: f(word, set), header: f(word, header) };
    }
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `, 'PN2');
  if (m.type !== 'function') wrong.push(`_memberships.js exports memberRefusal(facts, hit) (${ADR} Decision 2); got ${m.type}`);
  else {
    const want = { word: null, tag: 'tag-node', tagAndHit: 'tag-node', set: 'made-elsewhere', header: null };
    if (!same(m.cases, want)) wrong.push(`memberRefusal: a word null, a tag tag-node (before any hit), a set's hit made-elsewhere, a concept header's hit null; want ${show(want)}, got ${show(m.cases)}`);
  }
  const strip = (f) => S.stripComments(fs.readFileSync(f, 'utf8'));
  const mem = strip(MEMBERSHIPS);
  const theNode = (mem.match(/async function theNode\([\s\S]*?\n\}/) || [''])[0];
  if (!/memberRefusal\(/.test(theNode)) wrong.push('theNode chooses its refusal by memberRefusal, so the page and the write share one definition');
  const nc = strip(NODE_CONCEPTS);
  if (!/memberRefusal/.test(nc) || !/lookedAfterElsewhere/.test(nc)) wrong.push('list-node-concepts reads lookedAfterElsewhere, then memberRefusal');
  assert(wrong.length === 0, `PN2 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

test('PN3 [AC2; Decision 3]: list-concepts takes `takes`: each row then says whether add-to-concept takes elements into it, in agreement with add-to-concept over every row; without it the rows are as they were', async () => {
  const { a, k, rows, sweep, before } = await reads();
  const wrong = [];
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'list-concepts');
  const takes = e && e.inputs && e.inputs.takes;
  if (!takes) wrong.push(`list-concepts lists an input takes; got ${show(e && Object.keys(e.inputs || {}))}`);
  const decl = inChild(`
    const d = require(${JSON.stringify(LIST_CONCEPTS)});
    const { withOperationDocs } = require(${JSON.stringify(OPENAPI)});
    const p = withOperationDocs({}).paths['/api/tapestry/graph/list-concepts'];
    process.stdout.write('RESULT:' + JSON.stringify({ takes: d.inputs.takes || null, docs: p && p.get ? (p.get.parameters || []).map((x) => x.name) : null, row: (((d.result || {}).schema || {}).properties || {}).concepts || null, description: String(d.description || '') }));
  `, 'PN3');
  const sch = decl.takes && decl.takes.schema;
  if (!sch || sch.type !== 'boolean' || sch.default !== false) wrong.push(`takes is a boolean, false by default, as counts and placement are (${ADR} Decision 3: "Opt-in"); got ${show(decl.takes)}`);
  if (!Array.isArray(decl.docs) || !decl.docs.includes('takes')) wrong.push(`/docs lists takes among list-concepts' query parameters; got ${show(decl.docs)}`);
  const rowProps = decl.row && decl.row.items && decl.row.items.properties;
  if (!rowProps || !rowProps.takes || rowProps.takes.type !== 'boolean') wrong.push(`the declared row describes takes, a boolean; got ${show(rowProps && rowProps.takes)}`);
  if (!/`takes`/.test(decl.description)) wrong.push('the read\'s description says what takes adds');
  const lt = a.req('lc-takes');
  if (lt.status !== 200) wrong.push(`list-concepts with takes=true answers 200; got ${lt.status} ${show(lt.body).slice(0, 300)}`);
  else {
    const withRows = lt.body.data.concepts;
    const plain = rows.map((r) => r.tapestryKey);
    if (!same(withRows.map((r) => r.tapestryKey), plain)) wrong.push('with takes, the same rows in the same order');
    if (rows.some((r) => 'takes' in r)) wrong.push('without takes, no row carries takes (no other caller\'s rows change)');
    const byKey = new Map(withRows.map((r) => [r.tapestryKey, r]));
    rows.forEach((r) => {
      const w = byKey.get(r.tapestryKey);
      if (!w) return;
      if (typeof w.takes !== 'boolean') { wrong.push(`${r.name} (${r.tapestryKey.slice(0, 8)}): takes is a boolean; got ${show(w.takes)}`); return; }
      const { takes: _t, ...rest } = w;
      if (!same(rest, r)) wrong.push(`${r.name}: with takes, the row is the row without it, plus takes`);
    });
    const named = {
      word: [k.word, false], 'another author\'s word (keyed word)': [k.otherWord, false], 'graph context': [k.graphContextConcept, false],
      'a widget, with no superset': [k.widgets[0], false], pet: [k.pet, true], dog: [k.dog, true], cat: [k.cat, true],
      'another author\'s concept keyed set (otherSet), not firmware\'s': [k.otherSet, true],
      ...Object.fromEntries(MADE_ELSEWHERE.map((slug) => [`firmware's ${slug} concept`, [k.fw[slug], false]])),
    };
    for (const [n, [key, want]] of Object.entries(named)) {
      const w = byKey.get(key);
      if (!w) wrong.push(`guard: ${n} is a row of list-concepts`);
      else if (w.takes !== want) wrong.push(`${n}: takes ${want}; got ${show(w.takes)}`);
    }
    // Agreement, over every row: takes is false exactly where add-to-concept refuses the concept for what it is.
    rows.forEach((r, i) => {
      const w = byKey.get(r.tapestryKey);
      const y = sweep.req(`s${i}`);
      const refusedConcept = y.status === 409 && TAKES_REFUSALS.includes(y.body.code) && y.body.input === 'concept';
      if (w && typeof w.takes === 'boolean' && w.takes === refusedConcept) wrong.push(`${r.name} (${r.tapestryKey.slice(0, 8)}): takes ${w.takes}, but add-to-concept ${refusedConcept ? 'refuses' : 'does not refuse'} the concept (${y.status} ${y.body.code || (y.body.data && y.body.data.outcome)})`);
    });
  }
  void before;
  assert(wrong.length === 0, `PN3 (${ADR} Decision 3): ${wrong.join('; ')}`);
});

test('PN4 [Decision 3]: _elements.js\'s addRefusalOf({ oKey, uuid, hasSuperset }) gives reserved-key, then no-superset, then made-elsewhere by firmware address, else null; theConcept and list-concepts both choose by it', () => {
  const x = inChild(`
    const X = require(${JSON.stringify(ELEMENTS)});
    const { conceptAddress } = require(${JSON.stringify(FIRMWARE)});
    const f = X.addRefusalOf;
    const out = { type: typeof f, setAt: conceptAddress('set') };
    if (typeof f === 'function') {
      const set = conceptAddress('set');
      const prop = conceptAddress('property');
      out.cases = {
        word: f({ oKey: 'word', uuid: set, hasSuperset: false }),
        graphContext: f({ oKey: 'graphContext', uuid: null, hasSuperset: true }),
        noSuperset: f({ oKey: 'dog', uuid: '39998:' + 'ab'.repeat(32) + ':dog', hasSuperset: false }),
        firmwareSetNoSuperset: f({ oKey: 'set', uuid: set, hasSuperset: false }),
        firmwareSet: f({ oKey: 'set', uuid: set, hasSuperset: true }),
        firmwareProperty: f({ oKey: 'property', uuid: prop, hasSuperset: true }),
        anotherAuthorsSet: f({ oKey: 'set', uuid: '39998:' + '9a'.repeat(32) + ':set', hasSuperset: true }),
        dog: f({ oKey: 'dog', uuid: '39998:' + 'ab'.repeat(32) + ':dog', hasSuperset: true }),
      };
    }
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `, 'PN4');
  const wrong = [];
  if (typeof x.setAt !== 'string' || !x.setAt) wrong.push(`guard: the child knows firmware's set concept's address; got ${show(x.setAt)}`);
  if (x.type !== 'function') wrong.push(`_elements.js exports addRefusalOf (${ADR} Decision 3); got ${x.type}`);
  else {
    const want = { word: 'reserved-key', graphContext: 'reserved-key', noSuperset: 'no-superset', firmwareSetNoSuperset: 'no-superset', firmwareSet: 'made-elsewhere', firmwareProperty: 'made-elsewhere', anotherAuthorsSet: null, dog: null };
    for (const [c, w] of Object.entries(want)) if (x.cases[c] !== w) wrong.push(`${c}: ${show(w)}; got ${show(x.cases[c])}`);
  }
  const strip = (f) => S.stripComments(fs.readFileSync(f, 'utf8'));
  const theConcept = (strip(MEMBERSHIPS).match(/async function theConcept\([\s\S]*?\n\}/) || [''])[0];
  if (!/addRefusalOf\(/.test(theConcept)) wrong.push('theConcept chooses its refusal through addRefusalOf (one definition serves the page and the write)');
  if (!/addRefusalOf/.test(strip(LIST_CONCEPTS))) wrong.push('list-concepts computes takes through addRefusalOf');
  assert(wrong.length === 0, `PN4 (${ADR} Decision 3): ${wrong.join('; ')}`);
});

// ── the refusals' run ──

let REF = null;
function ref() {
  if (REF) return REF;
  REF = (async () => {
    const { file, k } = await fresh('ref');
    const before = S.readState(file);
    const a = runOn(file, [
      add('niu-name', k.petLucky, k.beagle, { fields: { description: 'x' } }),
      add('niu-owner', k.petPatch, k.beagle, { fields: { description: 'x' } }),
      rm('claim-z', k.peerItem, k.beagle),
      rm('claim-n', k.peerInSet, k.beagle, { set: k.showBeagles }),
      rm('other-sub', k.goldie, k.dog),
      rm('other-shared', k.walkerBella, k.dog),
      rm('last', k.whiskers, k.pet),
      rm('fw-file', k.fwNumber, k.jsonDataType),
      add('no-superset', k.commandBeagle, k.widgets[0]),
    ]);
    return { a, k, before };
  })();
  return REF;
}

test('PN5 [AC5, AC8; Decision 4]: name-in-use carries holder; author-claim carries author; other-concept carries other and via; statuses unchanged; no other refusal carries them', async () => {
  const { a, k, before } = await ref();
  const wrong = [];
  const body = (id, status, code) => {
    const x = a.req(id);
    if (x.status !== status || x.body.code !== code) { wrong.push(`guard: ${id} is refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 300)}`); return null; }
    if (typeof x.body.error !== 'string' || x.body.error.length < 20) wrong.push(`${id}: the message stays, in words`);
    return x.body;
  };
  const ref2 = (key) => ({ tapestryKey: key, name: nodeName(before, key) });
  for (const [id, holderKey] of [['niu-name', k.lucky], ['niu-owner', k.patch]]) {
    const b = body(id, 409, 'name-in-use');
    if (!b) continue;
    const want = { tapestryKey: holderKey, name: nodeName(before, holderKey), key: null };
    if (!same(b.holder, want)) wrong.push(`${id}: holder is the other element, ${show(want)} (${ADR} Decision 4, reusing ${ADR15} Decision 4's holder); got ${show(b.holder)}`);
  }
  for (const id of ['claim-z', 'claim-n']) {
    const b = body(id, 409, 'author-claim');
    if (b && b.author !== OTHER) wrong.push(`${id}: author is the author's hex public key, ${OTHER.slice(0, 8)}…; got ${show(b.author)}`);
  }
  for (const [id, other, via] of [['other-sub', k.goldenRetriever, k.goldenRetrieverSuperset], ['other-shared', k.pet, k.walkers]]) {
    const b = body(id, 409, 'other-concept');
    if (!b) continue;
    if (!same(b.other, ref2(other))) wrong.push(`${id}: other is the concept the refusal names, ${show(ref2(other))}; got ${show(b.other)}`);
    if (!same(b.via, ref2(via))) wrong.push(`${id}: via is the set the link runs from, ${show(ref2(via))}; got ${show(b.via)}`);
  }
  for (const [id, status, code] of [['last', 409, 'last-concept'], ['fw-file', 409, 'firmware-membership'], ['no-superset', 409, 'no-superset']]) {
    const b = body(id, status, code);
    const extra = b ? ['holder', 'author', 'other', 'via'].filter((f) => f in b) : [];
    if (extra.length) wrong.push(`${id}: carries none of the four; got ${show(extra)}`);
  }
  assert(wrong.length === 0, `PN5 (${ADR} Decision 4): ${wrong.join('; ')}`);
});

test('PN6 [Decision 4]: Refusal copies author, other, via and holder by shape and drops any other shape; openapi\'s REFUSAL_SCHEMA and refusal.js\'s header name them', () => {
  const x = inChild(`
    const { refusal } = require(${JSON.stringify(REFUSAL)});
    const ex = (extra) => refusal('code', 'message', extra).extra;
    const out = {
      good: ex({ author: 'ab'.repeat(32), other: { tapestryKey: 'tk-o', name: 'golden retriever', uuid: 'x' }, via: { tapestryKey: 'tk-v', name: null }, holder: { tapestryKey: 'tk-h', name: 'Lucky', key: null, uuid: 'y' } }),
      bad: ex({ author: 5, other: 'tk-o', via: { name: 'walkers' }, holder: ['tk-h'] }),
      badKey: ex({ other: { tapestryKey: 5, name: 'x' }, via: [{ tapestryKey: 'tk-v' }] }),
      badName: ex({ other: { tapestryKey: 'tk-o', name: 5 } }),
    };
    // The refusal schema as /docs gives it: remove-from-concept's 409 answer.
    let schema = null;
    try {
      const p = require(${JSON.stringify(OPENAPI)}).withOperationDocs({}).paths['/api/tapestry/graph/remove-from-concept'];
      const r = p && p.post && p.post.responses && p.post.responses['409'];
      schema = r && r.content && r.content['application/json'] ? r.content['application/json'].schema : null;
    } catch (e) { schema = { threw: String(e.message) }; }
    out.schema = schema;
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `, 'PN6');
  const wrong = [];
  const want = { author: 'ab'.repeat(32), other: { tapestryKey: 'tk-o', name: 'golden retriever' }, via: { tapestryKey: 'tk-v', name: null } };
  for (const [f, w] of Object.entries(want)) if (!same(x.good[f], w)) wrong.push(`${f} is copied as ${show(w)}; got ${show(x.good[f])}`);
  if (!same(x.good.holder, { tapestryKey: 'tk-h', name: 'Lucky', key: null })) wrong.push(`holder is copied as ${ADR15} Decision 4 has it, { tapestryKey, name, key } [story 15]; got ${show(x.good.holder)}`);
  for (const f of ['author', 'other', 'via', 'holder']) if (f in x.bad) wrong.push(`${f} of another shape is left out; got ${show(x.bad[f])}`);
  for (const f of ['other', 'via']) if (f in x.badKey) wrong.push(`${f} without a string tapestryKey is left out; got ${show(x.badKey[f])}`);
  if (!same(x.badName.other, { tapestryKey: 'tk-o' })) wrong.push(`other keeps its tapestryKey, and its name only when a string or null; got ${show(x.badName.other)}`);
  const props = x.schema && x.schema.properties;
  assert(props && props.code && props.error, `PN6: guard: /docs gives remove-from-concept's 409 answer the refusal schema (success, error, code); got ${show(x.schema).slice(0, 300)}`);
  for (const f of ['author', 'other', 'via', 'holder']) if (!props || !props[f]) wrong.push(`openapi.js's REFUSAL_SCHEMA documents ${f}${f === 'holder' ? ' [story 15]' : ''}`);
  const header = (fs.readFileSync(REFUSAL, 'utf8').match(/\/\*\*[\s\S]*?\*\//) || [''])[0];
  for (const f of ['author', 'other', 'via']) if (!header.includes(`\`${f}\``)) wrong.push(`refusal.js's header names \`${f}\``);
  assert(wrong.length === 0, `PN6 (${ADR} Decision 4): ${wrong.join('; ')}`);
});

test('PN7 [AC9]: a move in two steps: Whiskers, in pet alone, added to beagle and then taken out of pet, is in beagle alone, in beagle\'s elements and not pet\'s, and each step recorded a change entry of its own', async () => {
  const { file, k } = await fresh('move');
  const before = S.readState(file);
  const a = runOn(file, [
    nodeConcepts('before', k.whiskers),
    add('add', k.whiskers, k.beagle, { fields: { description: 'a cat who keeps to the barn' } }),
    rm('remove', k.whiskers, k.pet),
    nodeConcepts('after', k.whiskers),
    get('beagle', 'list-elements', { concept: k.beagle, pov: 'everyone', limit: '200' }),
    get('pet', 'list-elements', { concept: k.pet, pov: 'everyone', limit: '200' }),
  ]);
  const after = S.readState(file);
  const keys = (id) => { const x = a.req(id); return x.status === 200 ? x.body.data.concepts.filter((c) => c.key !== 'word').map((c) => c.tapestryKey) : `${x.status} ${x.body.code}`; };
  const wrong = [];
  if (!same(keys('before'), [k.pet])) wrong.push(`guard: Whiskers is in pet alone first; got ${show(keys('before'))}`);
  const ad = a.req('add');
  const re = a.req('remove');
  if (ad.status !== 200 || ad.body.data.outcome !== 'added') wrong.push(`the add answers added; got ${ad.status} ${show(ad.body).slice(0, 300)}`);
  if (re.status !== 200 || re.body.data.outcome !== 'removed') wrong.push(`the take-out answers removed; got ${re.status} ${show(re.body).slice(0, 300)}`);
  if (!same(keys('after'), [k.beagle])) wrong.push(`Whiskers is in beagle alone after; got ${show(keys('after'))}`);
  const has = (id) => (a.req(id).body.data.elements || []).some((e) => e.tapestryKey === k.whiskers);
  if (!has('beagle')) wrong.push('beagle\'s elements list Whiskers');
  if (has('pet')) wrong.push('pet\'s elements no longer list Whiskers');
  const ids = [ad, re].map((x) => x.body && x.body.data && x.body.data.change && x.body.data.change.id);
  if (!ids.every((i) => typeof i === 'string' && i) || ids[0] === ids[1]) wrong.push(`each step recorded its own change entry; got ${show(ids)}`);
  const entries = (g) => g.nodes.filter((n) => n.labels.includes('GraphChange')).length;
  if (entries(after) !== entries(before) + 2) wrong.push(`two change entries more; ${entries(before)} before, ${entries(after)} after`);
  assert(wrong.length === 0, `PN7 (story 19 criterion 9): ${wrong.join('; ')}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
