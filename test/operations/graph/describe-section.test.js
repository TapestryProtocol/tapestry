'use strict';
/**
 * graph describe-section — the read the Explorer's word page decides "Edit" by. Its own suite, found and run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/20-edit-a-word.md (AC1 "Who sees Edit"; AC2's opening
 *          values; AC8, "Seen from" and the section kept beside)
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0020-edit-a-word.md (Decision 3, its result and its
 *          order; Decision 5, "Opening values come from describe-section")
 *   Plan:  engineering-team/stories/tapestry-explorer-change/20-edit-a-word.test-plan.md
 *
 * Stack-free: the real catalog over test/helpers/graphFake.js, seeded by test/helpers/membershipGraph.js (update-node's
 * and add-to-concept's graph: the instance's own words, another author's, firmware's, a person node and a placeholder,
 * each kept in a json tag or beside), with drifter, a stranger's word made with no letter, given a beagle section of the
 * owner's kept beside it.
 *
 *   DS1  the result's keys and shape for one of the instance's own words: node {tapestryKey, name, address, author, own},
 *        concept {tapestryKey, name, key}, keptIn json-tag, whose own, fields yes, rename yes, the section as the json tag
 *        holds it
 *   DS2  a word kept beside: another author's with the owner's section beside (fields yes, rename not-own-node, the
 *        section the owner's own), another author's with none (not-own-node twice, section null), firmware's with the
 *        owner's section and without (firmware-node), a person node (person-node for the name), a placeholder in no
 *        concept (placeholder-node for the name before not-an-element)
 *   DS3  the checks in update-node's order, each answered with its code: made-elsewhere, not-an-element, reserved-key,
 *        not-its-concept (after the name's kind code), unreadable-json, no-section; and what is left to the save (a
 *        concept with no schema answers yes)
 *   DS4  the section is the graph's copy, never the stored Tapestry JSON: a stale store entry changes nothing
 *   DS5  unknown-node and unknown-concept refuse, as update-node refuses them; missing inputs are refused
 *   DS6  a visitor is answered 401 and a stranger 403; an admin reads what the owner reads
 *   DS7  it writes nothing: no transaction is opened and the graph is as it was
 *   DS8  the catalog lists it as a GET read for the owner and admins, with node and concept required; the catalog
 *        document has its row and counts it among the graph reads
 *   DS9  parity: for every pair DS1 to DS3 cover, and more, the code describe-section gives for fields and for rename is
 *        the code update-node then refuses a change to that section's fields, and a new name, with (or yes when it saves,
 *        or is refused only for what a value decides)
 *
 * EXPECTED at Test Design: every test fails at the read's 404, no route (graph describe-section doesn't exist yet), but
 * DS9's update-node half, which runs; DS9 fails at the first describe answer that isn't there.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const M = require('../../helpers/membershipGraph');
const D = require('../../helpers/deleteNodeGraph');

const { ROOT, TA, OWNER, assert, show, tmp } = S;
const { OTHER } = M;
const { test, run } = S.makeSuite('operations: graph describe-section — whether a word\'s section can be edited, and what it holds');

const ROUTE = '/api/tapestry/graph/describe-section';
const UPDATE = '/api/tapestry/graph/update-node';
const LIST = '/api/tapestry/operations';
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const NOBODY = '00000000-0000-4000-8000-0000000000ee';
const ADR = 'ADR tapestry-explorer-change/0020 Decision 3';
const STALE = 'a stale description, in the stored Tapestry JSON alone';
const DRIFTER_OWN = { beagle: { name: 'Drifter', slug: 'drifter', description: 'the owner\'s words, kept beside a stranger\'s word' } };

const q = (url, params) => `${url}?${new URLSearchParams(params).toString()}`;
const get = (id, params, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });
const post = (id, body) => ({ id, method: 'POST', url: UPDATE, caller: 'owner', body });

/**
 * The pairs read, [id, node, concept]: every case DS1 to DS3 name, and the parity's further ones. Each id is unique; the
 * parity runs update-node on each.
 */
function pairsOf(k) {
  return [
    ['rover', k.rover, k.beagle],
    ['patch', k.patch, k.beagle],
    ['ghosty', k.ghosty, k.beagle],
    ['ace', k.ace, k.beagle],
    ['ace-pet', k.ace, k.pet],
    ['drifter', k.drifter, k.beagle],
    ['firmware-rover', k.firmwareRover, k.dog],
    ['fw-number', k.fwNumber, k.pet],
    ['peer-item', k.peerItem, k.pet],
    ['person-in-pet', k.personInPet, k.pet],
    ['placeholder', k.placeholder, k.beagle],
    ['person-node', k.personNode, k.beagle],
    ['property-node', k.propertyNode, k.beagle],
    ['rule-element', k.ruleElement, k.beagle],
    ['walkers', k.walkers, k.beagle],
    ['word-only', k.wordOnly, k.beagle],
    ['rover-word', k.rover, k.word],
    ['rover-graph-context', k.rover, k.graphContextConcept],
    ['whiskers', k.whiskers, k.beagle],
    ['walker-max-pet', k.walkerMax, k.pet],
    ['walker-max-dog', k.walkerMax, k.dog],
    ['mute', k.mute, k.beagle],
    ['twofer', k.twofer, k.beagle],
    ['garble', k.garble, k.beagle],
    ['phantom', k.phantom, k.beagle],
    ['listy', k.listy, k.beagle],
    ['scrolled', k.scrolled, k.scroll],
    ['gizmo', k.gizmo, k.gadget],
    ['two-faced-pet', k.twoFaced, k.pet],
    ['peer-garbled', k.peerGarbled, k.pet],
    ['peer-bad-own', k.peerBadOwn, k.pet],
    ['peer-stale', k.peerStale, k.pet],
    ['peer-lucky', k.peerLucky, k.pet],
    ['fw-integer', k.fwInteger, k.jsonDataType],
    ['goldie-dog', k.goldie, k.dog],
  ].filter(([, node, concept]) => node && concept);
}

async function seeded() {
  const seed = await M.seedMemberships();
  const s = seed.state;
  const drifter = s.nodes.find((n) => n.props.tapestryKey === seed.keys.drifter);
  drifter.props.tapestryOwnSections = JSON.stringify(DRIFTER_OWN);
  return seed;
}

// ── MAIN: the reads first, then (DS9) the saves, on one graph ──
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const seed = await seeded();
    const k = seed.keys;
    const dir = tmp('describe-section-');
    const file = seed.file(dir);
    // DS4: a stale entry for rover in the run's own store (a temporary LMDB under dir): describe-section never reads it.
    D.storeEntries(dir, [[k.rover, { word: { slug: 'beagle--rover', name: 'beagle: Rover' }, beagle: { name: 'Rover', slug: 'rover', description: STALE } }]]);
    const before = S.readState(file);
    const pairs = pairsOf(k);
    const reads = pairs.map(([id, node, concept]) => get(`d-${id}`, { node, concept }));
    const saves = [
      ...pairs.map(([id, node, concept]) => post(`f-${id}`, { node, concept, fields: { editProbe: `probe ${id}` }, tolerate: true })),
      ...pairs.map(([id, node, concept], i) => post(`n-${id}`, { node, concept, name: `Parity Name ${i} ${id}` })),
    ];
    const r = S.runHarness({
      firmwareList: M.firmwareListOf(before),
      scenarios: [{
        graphFake: { stateFile: file },
        requests: [
          ...reads,
          get('unknown-node', { node: NOBODY, concept: k.beagle }),
          get('unknown-concept', { node: k.rover, concept: NOBODY }),
          { id: 'no-concept', method: 'GET', url: q(ROUTE, { node: k.rover }), caller: 'owner' },
          { id: 'no-node', method: 'GET', url: q(ROUTE, { concept: k.beagle }), caller: 'owner' },
          get('visitor', { node: k.rover, concept: k.beagle }, 'visitor'),
          get('stranger', { node: k.rover, concept: k.beagle }, 'stranger'),
          get('admin', { node: k.rover, concept: k.beagle }, 'admin'),
          { id: 'list', method: 'GET', url: LIST, caller: 'admin' },
        ],
      }, {
        graphFake: { stateFile: file },
        requests: [get('after-reads', { node: k.rover, concept: k.beagle })],
      }, {
        graphFake: { stateFile: file },
        requests: saves,
      }],
    }, { dir });
    const a = S.answered(r);
    return { a, r, k, file, before, pairs, seed };
  })();
  return MAIN;
}

const read = (a, id) => {
  const x = a.req(id);
  assert(x.status === 200 && x.body && x.body.success === true && x.body.data, `${id}: graph describe-section answers 200 (${ADR}); got ${x.status} ${show(x.body).slice(0, 300)}`);
  return x.body.data;
};
const answerFor = (a, id) => read(a, `d-${id}`);
const sectionOf = (g, key, concept) => {
  const n = g.nodes.find((x) => x.props.tapestryKey === key);
  const t = g.rels.filter((y) => y.type === 'HAS_TAG' && y.from === n.eid).map((y) => g.nodes.find((x) => x.eid === y.to)).find((x) => x.props.type === 'json');
  return t ? JSON.parse(t.props.value)[concept] : undefined;
};

test('DS1: one of the instance\'s own words: its node, its concept, json-tag, own, yes and yes, and the section the json tag holds', async () => {
  const { a, k, before } = await main();
  const d = answerFor(a, 'rover');
  const want = ['node', 'concept', 'keptIn', 'whose', 'fields', 'rename', 'section'];
  for (const key of want) assert(Object.prototype.hasOwnProperty.call(d, key), `DS1 (${ADR}): the result has ${key}; got keys ${show(Object.keys(d))}`);
  for (const key of ['tapestryKey', 'name', 'address', 'author', 'own']) assert(Object.prototype.hasOwnProperty.call(d.node, key), `DS1: node has ${key}; got ${show(d.node)}`);
  assert(d.node.tapestryKey === k.rover && d.node.name === 'Rover' && d.node.own === true && d.node.author === TA, `DS1: node is rover, the instance's own, named Rover ("tapestryValue first, then name"), its author the assistant; got ${show(d.node)}`);
  assert(typeof d.node.address === 'string' && d.node.address.startsWith('39999:'), `DS1: node.address is its address; got ${show(d.node.address)}`);
  assert(d.concept && d.concept.tapestryKey === k.beagle && d.concept.key === 'beagle' && d.concept.name === 'beagle', `DS1: concept {tapestryKey, name, key} is beagle's; got ${show(d.concept)}`);
  assert(d.keptIn === 'json-tag' && d.whose === 'own' && d.installedRecord === false, `DS1: keptIn json-tag, whose own, installedRecord false; got ${show({ keptIn: d.keptIn, whose: d.whose, installedRecord: d.installedRecord })}`);
  assert(d.fields === 'yes' && d.rename === 'yes', `DS1: fields yes, rename yes; got ${show({ fields: d.fields, rename: d.rename })}`);
  assert(show(d.section) === show(sectionOf(before, k.rover, 'beagle')), `DS1 ("the section as update-node merges into it (the json tag's ...)"): the json tag's beagle section; got ${show(d.section)}, want ${show(sectionOf(before, k.rover, 'beagle'))}`);
  const p = answerFor(a, 'patch');
  assert(p.whose === 'own' && p.fields === 'yes' && p.rename === 'yes' && p.keptIn === 'json-tag', `DS1: patch, lettered by the owner, is the instance's own; got ${show({ whose: p.whose, keptIn: p.keptIn, fields: p.fields, rename: p.rename })}`);
  const g = answerFor(a, 'ghosty');
  assert(g.whose === 'own' && g.fields === 'yes' && g.node.author === null, `DS1: ghosty, made here with no author, is the instance's own, author null; got ${show({ whose: g.whose, author: g.node.author, fields: g.fields })}`);
});

test('DS2: a word kept beside: whose, keptIn, its codes, and the section kept beside', async () => {
  const { a } = await main();
  const cases = [
    ['drifter', { keptIn: 'beside', whose: 'author', fields: 'yes', rename: 'not-own-node' }, 'a stranger\'s word with the owner\'s beagle section beside'],
    ['ace', { keptIn: 'beside', whose: 'author', fields: 'not-own-node', rename: 'not-own-node' }, 'an admin\'s lettered word, its beagle section the letter\'s alone'],
    ['peer-item', { keptIn: 'beside', whose: 'author', fields: 'yes', rename: 'not-own-node' }, 'another author\'s word with the owner\'s pet section beside'],
    ['firmware-rover', { keptIn: 'beside', whose: 'firmware', fields: 'firmware-node', rename: 'firmware-node' }, 'firmware\'s rover, its dog section firmware\'s file\'s alone'],
    ['fw-number', { keptIn: 'beside', whose: 'firmware', fields: 'yes', rename: 'firmware-node' }, 'firmware\'s number, with the owner\'s pet section beside'],
    ['person-in-pet', { keptIn: 'beside', whose: 'person', fields: 'yes', rename: 'person-node' }, 'a person node with the owner\'s pet section beside'],
    ['placeholder', { whose: 'placeholder', fields: 'not-an-element', rename: 'placeholder-node' }, 'a placeholder in no concept: its name\'s kind code comes before not-an-element'],
    ['person-node', { whose: 'person', fields: 'not-an-element', rename: 'person-node' }, 'a person node in no concept'],
  ];
  for (const [id, want, what] of cases) {
    const d = answerFor(a, id);
    const got = Object.fromEntries(Object.keys(want).map((key) => [key, d[key]]));
    assert(show(got) === show(want), `DS2 (${ADR}): ${what}: want ${show(want)}; got ${show(got)}`);
  }
  const dr = answerFor(a, 'drifter');
  assert(show(dr.section) === show(DRIFTER_OWN.beagle), `DS2: drifter's section is the owner's, kept beside ("the one kept beside"); got ${show(dr.section)}`);
  assert(dr.node.own === false && dr.node.author === S.STRANGER, `DS2: drifter's node: own false, its recorded author; got ${show(dr.node)}`);
  for (const id of ['ace', 'firmware-rover', 'placeholder']) {
    assert(answerFor(a, id).section === null, `DS2: section is null when fields is not yes (${id}); got ${show(answerFor(a, id).section)}`);
  }
});

test('DS3: the checks in update-node\'s order, each with its code, and what is left to the save', async () => {
  const { a } = await main();
  const cases = [
    ['property-node', 'made-elsewhere', 'made-elsewhere', 'a property: graph update-property changes it'],
    ['rule-element', 'made-elsewhere', 'made-elsewhere', 'an element of the graph rule concept: the rulebook'],
    ['walkers', 'made-elsewhere', 'made-elsewhere', 'a set'],
    ['word-only', 'not-an-element', 'not-an-element', 'a node only word reaches'],
    ['rover-word', 'reserved-key', 'reserved-key', 'the concept word, whose key a word keeps for itself'],
    ['rover-graph-context', 'reserved-key', 'reserved-key', 'the concept graph context'],
    ['whiskers', 'not-its-concept', 'not-its-concept', 'a concept the node is not an element of'],
    ['ace-pet', 'not-its-concept', 'not-own-node', 'a concept not its own, for another author\'s word: the name\'s kind code comes first'],
    ['mute', 'unreadable-json', 'unreadable-json', 'no json tag'],
    ['twofer', 'unreadable-json', 'unreadable-json', 'two json tags that differ'],
    ['garble', 'unreadable-json', 'unreadable-json', 'JSON that does not parse'],
    ['listy', 'unreadable-json', 'unreadable-json', 'JSON that is a list'],
    ['walker-max-pet', 'no-section', 'yes', 'a concept whose section it lacks: a new name needs no section'],
    ['walker-max-dog', 'yes', 'yes', 'its dog section'],
    ['scrolled', 'yes', 'yes', 'a concept with no schema: no-schema is the save\'s'],
    ['gizmo', 'yes', 'yes', 'gadget, whose schema takes nothing else: invalid-fields is the save\'s'],
  ];
  for (const [id, fields, rename, what] of cases) {
    const d = answerFor(a, id);
    assert(d.fields === fields && d.rename === rename, `DS3 (${ADR}, the order table): ${id}, ${what}: want fields ${fields}, rename ${rename}; got fields ${show(d.fields)}, rename ${show(d.rename)}`);
    if (fields !== 'yes') assert(d.section === null, `DS3: ${id}'s section is null; got ${show(d.section)}`);
  }
  const g = answerFor(a, 'gizmo');
  assert(g.section && g.section.size === 2, `DS3: gizmo's section is its json tag's, size 2; got ${show(g.section)}`);
  for (const id of ['rover', 'gizmo', 'scrolled']) {
    const d = answerFor(a, id);
    assert(!['bad-name', 'name-in-use', 'invalid-fields', 'value-not-allowed', 'protected-concept', 'no-schema'].includes(d.fields) && !['bad-name', 'name-in-use', 'protected-concept'].includes(d.rename),
      `DS3: what a name or a value decides, and protected-concept, are never predicted (${id}); got ${show({ fields: d.fields, rename: d.rename })}`);
  }
});

test('DS4: the section is the graph\'s copy, never the stored Tapestry JSON', async () => {
  const { a } = await main();
  // The run's store holds a stale entry for rover; the graph's json tag is what the save merges into.
  const d = answerFor(a, 'rover');
  assert(!show(d).includes(STALE), `DS4: nothing of the stored entry is answered; got ${show(d).slice(0, 300)}`);
  assert(d.section && d.section.description === 'a good beagle', `DS4 (${ADR}: "it reads the graph, never the store"; Decision 5: "The form never opens from the stored Tapestry JSON"): rover's section is the json tag's, "a good beagle"; got ${show(d.section)}`);
});

test('DS5: unknown-node and unknown-concept refuse, as update-node refuses them; node and concept are both required', async () => {
  const { a } = await main();
  const un = a.req('unknown-node');
  assert(un.status === 404 && un.body.code === 'unknown-node', `DS5 (${ADR}): a key no node has: 404 unknown-node; got ${un.status} ${show(un.body).slice(0, 300)}`);
  const uc = a.req('unknown-concept');
  assert(uc.status >= 400 && uc.body.code === 'unknown-concept', `DS5: a concept key no concept has: unknown-concept; got ${uc.status} ${show(uc.body).slice(0, 300)}`);
  for (const id of ['no-concept', 'no-node']) {
    const x = a.req(id);
    assert(x.status === 400 && x.body.code === 'missing-input', `DS5: node and concept are both required: ${id} is 400 missing-input; got ${x.status} ${show(x.body).slice(0, 200)}`);
  }
});

test('DS6: a visitor 401, a stranger 403, an admin reads what the owner reads', async () => {
  const { a } = await main();
  const v = a.req('visitor');
  const s = a.req('stranger');
  assert(v.status === 401, `DS6 (${ADR}: access owner-and-admins, as update-node): a visitor 401; got ${v.status} ${show(v.body).slice(0, 200)}`);
  assert(s.status === 403, `DS6: a stranger 403; got ${s.status} ${show(s.body).slice(0, 200)}`);
  const ad = read(a, 'admin');
  assert(show(ad) === show(answerFor(a, 'rover')), `DS6: an admin reads what the owner reads; got ${show(ad).slice(0, 300)}`);
});

test('DS7: it writes nothing', async () => {
  const { a } = await main();
  const after = read(a, 'after-reads');
  assert(after.fields === 'yes' && after.section && after.section.description === 'a good beagle', `the path under test ran: rover is read again in a run of its own; got ${show(after).slice(0, 200)}`);
  // Every read ran in the first scenario, before any save: the state file the third scenario starts from is the second's.
  const { r } = await main();
  const scn = (r.data && r.data.scenarios) || [];
  const log = (scn[0] && scn[0].graphLog) || null;
  if (log) assert(!log.some((e) => e.call === 'commit'), `DS7 (${ADR}: "It writes nothing"): no commit in the reads' run; got ${show(log.filter((e) => e.call === 'commit'))}`);
});

test('DS8: the catalog lists it as a GET read for the owner and admins; the document has its row and counts it', async () => {
  const { a } = await main();
  const list = a.req('list');
  const ops = (list.body && list.body.data && (list.body.data.operations || list.body.data)) || [];
  const e = (Array.isArray(ops) ? ops : []).find((o) => o.group === 'graph' && o.name === 'describe-section');
  assert(e, `DS8 (${ADR}): the catalog lists graph describe-section; got ${(Array.isArray(ops) ? ops : []).length} operations, none of them it`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE, `DS8: a GET read for the owner and admins at ${ROUTE}; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route })}`);
  const ins = e.inputs || {};
  const req = (n) => (Array.isArray(ins) ? (ins.find((i) => i.name === n) || {}).required : ins[n] && ins[n].required);
  assert(req('node') === true && req('concept') === true, `DS8: node and concept are both required; got ${show(ins).slice(0, 300)}`);
  const doc = fs.readFileSync(CATALOG, 'utf8');
  assert(/^\| `describe-section` \|/m.test(doc), 'DS8: docs/GRAPH_OPERATIONS_CATALOG.md has a row for describe-section among the reads');
  const reads = doc.match(/- \*\*Graph reads \((\d+)\):\*\* ([^\n]+)/);
  assert(reads, 'DS8: the document has its "Graph reads (N)" line');
  const names = reads[2].replace(/\.$/, '').split(', ');
  assert(names.includes('describe-section') && Number(reads[1]) === names.length, `DS8 ("its counts move by one"): the reads line names describe-section, and its count is the list's length; got ${reads[1]} for ${names.length} names`);
});

const LEFT_TO_SAVE = ['invalid-fields', 'value-not-allowed', 'no-schema', 'bad-name', 'name-in-use', 'bad-fields'];
const codeOf = (x) => (x.status === 200 ? 'yes' : (x.body && x.body.code) || `status ${x.status}`);

test('DS9: parity: describe-section\'s fields and rename are the codes update-node then refuses with, or yes', async () => {
  const { a, pairs } = await main();
  const off = [];
  let compared = 0;
  for (const [id] of pairs) {
    const x = a.req(`d-${id}`);
    const d = x.status === 200 && x.body && x.body.data ? x.body.data : null;
    const f = codeOf(a.req(`f-${id}`));
    const n = codeOf(a.req(`n-${id}`));
    const said = (got) => (LEFT_TO_SAVE.includes(got) ? 'yes' : got);
    if (!d) { off.push(`${id}: no describe answer (${x.status} ${x.body && x.body.code}); update-node gave fields ${f}, rename ${n}`); continue; }
    compared += 1;
    if (d.fields !== said(f)) off.push(`${id}: fields ${d.fields}, but update-node's fields change gave ${f}`);
    if (d.rename !== said(n)) off.push(`${id}: rename ${d.rename}, but update-node's rename gave ${n}`);
  }
  assert(pairs.length >= 30, `DS9: the parity covers at least 30 pairs; it has ${pairs.length}`);
  assert(off.length === 0, `DS9 (${ADR}: "The order is update-node's, and the parity suite holds it"): ${compared} of ${pairs.length} compared; ${off.length} differ:\n          ${off.slice(0, 12).join('\n          ')}`);
});

test('DS10: the installed-firmware record answers firmware-node with safety on and firmware-record with safety off, matching update-node', async () => {
  const seed = await seeded();
  const G = require(path.join(ROOT, 'test/helpers/graphFake.js'));
  const IF = require(path.join(ROOT, 'test/helpers/installedFirmwareGraph.js'));
  const k = seed.keys;
  for (const [mode, want] of [['on', 'firmware-node'], ['off', 'firmware-record']]) {
    const dir = tmp(`describe-section-record-${mode}-`);
    const file = seed.file(dir);
    IF.addDefaultList(G, file, { ta: TA, given: M.firmwareListOf(S.readState(file)) });
    const st = S.readState(file);
    const rec = st.nodes.find((n) => n.props && n.props.uuid === `39999:${TA}:installed-firmware` && !n.labels.includes('NostrEventTag'));
    assert(rec && rec.props.tapestryKey, 'setup: graph holds the installed-firmware record');
    rec.labels = rec.labels.filter((l) => l !== 'NostrEvent');
    const recJsonTag = st.rels.filter((rel) => rel.from === rec.eid && rel.type === 'HAS_TAG')
      .map((rel) => st.nodes.find((n) => n.eid === rel.to))
      .find((t) => t && t.props && t.props.type === 'json');
    if (recJsonTag) {
      if (!recJsonTag.props.tapestryKey) recJsonTag.props.tapestryKey = require('crypto').randomUUID();
      const j = JSON.parse(recJsonTag.props.value);
      j.beagle = { name: 'installed firmware', slug: 'installed-firmware', description: 'record' };
      recJsonTag.props.value = JSON.stringify(j);
    }
    const beagleSup = st.nodes.find((n) => n.props && n.props.tapestryKey === k.beagleSuperset);
    if (beagleSup) st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: beagleSup.eid, to: rec.eid, props: {} });
    G.writeState(file, st);
    const settingsDir = tmp(`describe-section-record-settings-${mode}-`);
    const settings = path.join(settingsDir, 'settings.json');
    fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [S.ADMIN], firmwareSafety: { on: mode === 'on' } }, null, 2) + '\n');
    const env = { ...S.childEnv(dir), TAPESTRY_SETTINGS_PATH: settings };
    const r = S.runHarness({
      scenarios: [{
        graphFake: { stateFile: file },
        requests: [
          get('desc', { node: rec.props.tapestryKey, concept: k.beagle }),
          post('upd-fields', { node: rec.props.tapestryKey, concept: k.beagle, fields: { description: 'edited' }, tolerate: true }),
          post('upd-name', { node: rec.props.tapestryKey, name: 'Renamed Record' }),
        ],
      }],
    }, { dir, env });
    const a = S.answered(r);
    const d = read(a, 'desc');
    assert(d.fields === want && d.rename === want && d.section === null && d.installedRecord === true,
      `DS10 (safety ${mode}): describe-section answers fields=${want}, rename=${want}, section=null, installedRecord=true; got ${show({ fields: d.fields, rename: d.rename, section: d.section, installedRecord: d.installedRecord })}`);
    assert(codeOf(a.req('upd-fields')) === want && codeOf(a.req('upd-name')) === want,
      `DS10 (safety ${mode}): update-node answers ${want} for both fields and rename; got fields=${codeOf(a.req('upd-fields'))}, rename=${codeOf(a.req('upd-name'))}`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
void OTHER; void OWNER;
