'use strict';
/**
 * graph create-concept — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/16-create-concept-and-update-concept.md (AC1–AC5, AC7,
 *          AC8 over the fake; the live check covers the rest)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0016-create-concept-and-update-concept.md
 *          (Decisions 1–8, 10–14)
 *
 * Stack-free: the real catalog, over a graph test/helpers/conceptGraph.js seeds for test/helpers/graphFake.js (it says
 * what the graph holds), with the harness's spy on everything that signs or reads a key. What today's create-concept
 * makes comes from the route itself, run in a sandbox (test/helpers/todaysCreateConcept.js).
 *
 *   CC1  the owner creates coffee house: eight nodes, no NostrEvent, each keyed and its name its tapestryValue, no id,
 *        the answer giving each node's key by role, its entry concept-created naming all eight, and a note on backups
 *   CC2  it is what today's route signs, recorded without signing: each node's address, labels, name, tags (the core
 *        nodes adding the spec's o tag after their z tags), the import's tag uuids and JSON, the route's eight wiring
 *        edges, and exactly the memberships a firmware reinstall leaves (ADR 0016 Amendment 2)
 *   CC3  _fields.js reads it as it reads a lettered concept: its key, its fields, and no elements yet
 *   CC4  graph history finds its entry by the header and by a core node
 *   CC5  the same name again, or in other case and spacing, answers already-exists, changes nothing,
 *        records nothing, and names the plural and description it was given that differ from what the concept holds
 *   CC6  a concept today's route made, and a firmware concept, are returned the same way, each with its keys by role
 *   CC7  near matches and shared concepts are reported, never refused: another author's same slug, this instance's
 *        own same name, a plural swap, and more than ten capped at ten with moreSimilar
 *   CC8  the name a concept was made with, after its slug changed (cat, whose slug is feline), answers
 *        already-exists with it: the repeat is by the address the name gives and the slug the concept was made with
 *        (story graph-operations-first-slice #103, ADR 0103 Decision 3); a name whose key another of this instance's
 *        concepts holds (web 3 after web3) is refused key-in-use, the operation's own check, naming it, with no rule
 *        and no citation; nothing changes
 *   CC9  an address that is held makes the concept take the next nonce, the concept-graph tag following it
 *   CC10 with every nonce to ~99 held it is refused no-free-address and nothing changes
 *   CC11 names are trimmed and their white space collapsed; each name problem is refused bad-name, and a description's
 *        bad-description, naming the input; nothing changes
 *   CC12 without a firmware concept its nodes join, or without the concept-header concept, it is refused not-installed;
 *        with no assistant key, its sentence says the concept-header concept has no address here and what makes the
 *        key, and names no install (story 97)
 *   CC13 the transaction takes the lock before it writes anything
 *   CC14 a write whose entry can't be recorded keeps none of the eight nodes
 *   CC15 nothing is signed; a visitor gets 401, a stranger 403, a text/plain body 415, and none changes anything; an
 *        admin's create is recorded as the admin's
 *   CC16 the command creates one too, recorded as the command's, and its refusal matches the route's
 *   CC17 it is listed with no guard, its repeatKey and refusals, and has its /docs entry; inputs are checked
 *   (review round 2) CC21 a superset the write can't find fails the create, which keeps nothing; CC22 an invisible
 *        character after cat is refused, not made beside cat, and bad-name's published reason names it
 *   (review round 1) CC11b an invisible formatting character, and a name with no letter a–z or digit, are refused
 *        saying why; CC18 differs names the name; CC19 a plural swap the other way; CC20 a bad plural or description is
 *        refused before anything is read
 *
 * Story graph-operations-first-slice #75 (ADR graph-operations-first-slice/0075): the firmware flag, the note, and the
 * shares-word match, over conceptGraph's seed with `words` (its test plan's run, WORDS). Firmware's graph, set, property
 * and word stand in for firmware's dog, which a later firmware may not keep (ADR 0072 Decision 1).
 *   CC23 concept.firmware          CC24 each entry's firmware     CC25 the note on firmware's concept
 *   CC26 no note on another        CC27 a word of the asked name  CC28 the asked name a word of the concept's
 *   CC29 the instance's own        CC30 plurals                   CC31 another author's
 *   CC32 a run of words, any case  CC33 a hyphen ends a word      CC34 whole words only
 *   CC35 stop words                CC36 the two statements        CC37 the word read's limit
 *   CC38 one match each            CC39 the order and the cap     CC40 the declaration, and nothing else changes
 *   (review 75) CC41 a whole-name match kept when the word read leaves it out; CC42 the asked plural's words; CC43 the
 *        shorter name read first among the instance's own; CC44 two names tags, a read that fills its limit exactly, an
 *        equal plural, the order of whole-name matches, a plural of stop words; CC45 the names tag's singular alone. The
 *        run also asks word, of and vendre
 *        thing, and CC37 holds the limit's upper bound, 1000.
 *
 * Story graph-operations-first-slice #127 (ADR graph-operations-first-slice/0127 Decision 2; its test plan): the new
 * concept's Properties Set is a real set. CC2 above takes its Set label and its link to the primary property.
 *   CC46 coffee house's Properties Set is in line (Decision 1, read by test/helpers/propertiesSetGraph.js): labelled Set,
 *        one IS_A_SUPERSET_OF from property's superset, one HAS_ELEMENT to the primary property and to each of the three
 *        property nodes made with it (story graph-operations-first-slice #132) and none else; still an
 *        element of properties-set's superset alone; the answer and the entry's eight nodes unchanged; the repeat wrote
 *        no second link
 *   CC47 the description says the Properties Set is a set under property's superset holding the concept's properties,
 *        the three property nodes made with it among them (story graph-operations-first-slice #132)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');
const G = require('../../helpers/graphFake');
const { todaysConcept } = require('../../helpers/todaysCreateConcept');
const PSG = require('../../helpers/propertiesSetGraph');

const { ROOT, TA, OWNER, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph create-concept');

const ROUTE = '/api/tapestry/graph/create-concept';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/create-concept.js');
const ADVICE = 'Install it first with lifecycle seed-firmware, then try again.'; // story 94 AC1
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ROLE_OF_SUFFIX = { superset: 'superset', schema: 'json-schema', 'primary-property': 'primary-property', properties: 'properties-set', 'property-tree-graph': 'property-tree-graph', 'concept-graph': 'concept-graph', 'core-nodes-graph': 'core-nodes-graph' };
const KEY_OF_SUFFIX = { superset: 'superset', schema: 'jsonSchema', 'primary-property': 'primaryProperty', properties: 'properties', 'property-tree-graph': 'propertyTreeGraph', 'concept-graph': 'conceptGraph', 'core-nodes-graph': 'coreNodesGraph' };
/** Each node's memberships, as a firmware reinstall leaves them (ADR 0016 Amendment 2, the owner's ruling). */
const MEMBERS = Object.freeze({
  conceptHeader: ['concept-header'], superset: ['superset', 'set'], jsonSchema: ['json-schema'], primaryProperty: ['primary-property', 'property'],
  properties: ['properties-set'], propertyTreeGraph: ['property-tree-graph'], conceptGraph: ['concept-graph'], coreNodesGraph: ['core-nodes-graph'],
});
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/graph/create-concept.js does not exist yet (ADR graph-operations-first-slice/0016 Decision 7)');
}
const post = (id, caller, body, extra = {}) => ({ id, method: 'POST', url: ROUTE, caller, body, ...extra });

/** One harness run over a state file; { r, a }. */
function runOn(file, requests, { cli = [], spy = false } = {}) {
  const dir = path.dirname(file);
  const r = S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir });
  return { r, a: S.answered(r) };
}
/** A fresh seed in a directory of its own; { file, k, seed }. */
async function fresh(opts = {}, mutate = null) {
  const seed = await C.seedConcepts(opts);
  if (mutate) mutate(seed.state);
  return { file: seed.file(tmp('create-concept-')), k: seed.keys, seed };
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const { file, k } = await fresh();
    const before = S.readState(file).nodes.length;
    const { a } = runOn(file, [
      // Callers and bodies that must change nothing, first.
      post('visitor', 'visitor', { name: 'visitor thing' }),
      post('stranger', 'stranger', { name: 'stranger thing' }),
      post('text', 'owner', null, { contentType: 'text/plain', rawBody: JSON.stringify({ name: 'text thing' }) }),
      post('cc1', 'owner', { name: 'coffee house' }),
      post('again', 'owner', { name: 'coffee house' }),
      post('variant', 'owner', { name: 'Coffee  House ', plural: 'coffee housen', description: 'Somewhere to sit.' }),
      post('beagle', 'owner', { name: 'beagle' }),
      post('set', 'owner', { name: 'set' }),
      post('relay', 'owner', { name: 'nostr relay' }),
      post('bird', 'owner', { name: 'bird' }),
      post('mice', 'owner', { name: 'mice' }),
      post('widget', 'owner', { name: 'widget' }),
      post('cat', 'owner', { name: 'cat' }),
      post('held', 'owner', { name: 'held' }),
      post('crowded', 'owner', { name: 'crowded' }),
      post('trim', 'owner', { name: '  Tea   Room  ' }),
      post('trim-dash', 'owner', { name: 'tea-room' }),
      post('swap-other', 'owner', { name: 'meece', plural: 'mouse' }),
      post('order-plural', 'owner', { name: 'cat', plural: 'ca\u0007ts' }),
      post('order-desc', 'owner', { name: 'cat', description: 'x\u0000y' }),
      post('n-zero-width', 'owner', { name: 'bea\u200Bgle' }),
      post('n-cyrillic', 'owner', { name: 'собака' }),
      post('cat-selector', 'owner', { name: 'cat\uFE0F' }),
      post('n-blank', 'owner', { name: '   ' }),
      post('n-noslug', 'owner', { name: '!!!' }),
      post('n-control', 'owner', { name: 'bad\u0007name' }),
      post('n-bidi', 'owner', { name: 'bi\u202Edi' }),
      post('n-long', 'owner', { name: 'x'.repeat(201) }),
      post('n-200', 'owner', { name: 'y'.repeat(200) }),
      post('p-control', 'owner', { name: 'kettle', plural: 'kett\u0000les' }),
      post('d-control', 'owner', { name: 'kettle', description: 'hot\u0000water' }),
      post('i-missing', 'owner', {}),
      post('i-type', 'owner', { name: 5 }),
      post('i-unknown', 'owner', { name: 'kettle', color: 'red' }),
      post('web3', 'owner', { name: 'web3' }),
      post('web-3', 'owner', { name: 'web 3' }),
      post('admin', 'admin', { name: 'admin lamp' }),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], {
      spy: true,
      cli: [
        { id: 'cli', argv: ['graph', 'create-concept', '--name', 'lamp post'] },
        { id: 'cli-refused', argv: ['graph', 'create-concept', '--name', 'web 3'] },
      ],
    });
    return { a, k, file, before };
  })();
  return MAIN;
}
const graph = async () => S.readState((await main()).file);
async function ok(id) {
  needDecl();
  const x = (await main()).a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body)}`);
  return x.body.data;
}
async function refused(id, status, code) {
  needDecl();
  const x = (await main()).a.req(id);
  assert(x.status === status && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body)}`);
  return x.body;
}
const changeOf = (d, name) => ((d && d.change && d.change.changes) || []).filter((c) => c.change === name);
const header = (state, uuid) => C.byUuid(state, uuid);

test('CC1: the owner creates coffee house: eight nodes, no NostrEvent, keyed, named, the answer giving each by role, and its entry', async () => {
  const d = await ok('cc1');
  assert(d.outcome === 'created', `outcome created; got ${show(d)}`);
  const c = d.concept;
  assert(c && c.address === `39998:${TA}:coffee-house` && UUID.test(String(c.conceptHeader)), `it answers the header's address and key; got ${show(c)}`);
  assert(show(Object.keys(c.nodes || {}).sort()) === show([...C.ROLES].sort()) && Object.values(c.nodes).every((x) => UUID.test(String(x))), `it gives each of the eight nodes' keys by role; got ${show(c.nodes)}`);
  assert(c.nodes.conceptHeader === c.conceptHeader, 'the header is the conceptHeader role');
  assert(show(c.names) === show({ singular: 'coffee house', plural: 'coffee houses' }) && c.slug === 'coffee-house' && c.key === 'coffeeHouse' && c.hasLetter === false,
    `it answers the names (the plural left out is the name with an s), slug, key, and no letter; got ${show(c)}`);
  const g = await graph();
  for (const [role, key] of Object.entries(c.nodes)) {
    const n = C.node(g, key);
    assert(n, `the ${role} is in the graph`);
    assert(!n.labels.includes('NostrEvent') && n.labels.includes('TapestryNode'), `the ${role} has the shared label and no NostrEvent (D7); got ${show(n.labels)}`);
    assert(typeof n.props.name === 'string' && n.props.name && n.props.tapestryValue === n.props.name, `the ${role}'s name is its tapestryValue (D11); got ${show(n.props)}`);
    assert(!('id' in n.props) && n.props.pubkey === TA && Number.isInteger(n.props.created_at), `the ${role} has no id, the assistant as its would-be author, and when it was made; got ${show(n.props)}`);
  }
  const made = changeOf(d, 'concept-created');
  assert(made.length === 1 && made[0].concept === c.conceptHeader && show([...made[0].nodes].sort()) === show(Object.values(c.nodes).sort()) && made[0].count === 8,
    `its entry records concept-created, naming the header and all eight nodes; got ${show(d.change)}`);
  assert(made[0].slug === 'coffee-house' && made[0].name === 'coffee house', `the entry names the slug and the name; got ${show(made[0])}`);
  assert(show(d.change.by) === show({ role: 'owner', pubkey: OWNER }) && d.change.operation === 'graph create-concept', `the entry is the owner's, through graph create-concept; got ${show(d.change)}`);
  assert(/backup/i.test(String(d.note)), `the answer notes that only a backup keeps it; got ${show(d.note)}`);
  assert(show(d.similar) === show([]) && d.moreSimilar === false && show(d.differs) === show([]), `nothing near it, and nothing differs; got ${show({ similar: d.similar, moreSimilar: d.moreSimilar, differs: d.differs })}`);
});

/**
 * The one way graph create-concept's nodes differ from what today's route makes: since ADR
 * tapestry-explorer-change/0003 a new concept's section, and its primary property, require name and slug alone, and
 * the older route still requires a description too (that story leaves the route as it is). The route's JSON text with
 * that one change, so CC2 holds everything else to the route, the text exactly.
 */
function asOf0003(role, text) {
  const j = JSON.parse(text);
  const drop = (o) => { if (o && Array.isArray(o.required)) o.required = o.required.filter((f) => f !== 'description'); };
  if (role === 'jsonSchema') for (const sec of Object.values(j.jsonSchema.properties)) drop(sec);
  else if (role === 'primaryProperty') drop(j.property);
  else return text;
  return JSON.stringify(j);
}

/**
 * The second way, since story graph-operations-first-slice #132 (ADR graph-operations-first-slice/0132 Decision 2): the
 * concept's three fields have property nodes from the start, so its primary property and its property tree graph hold
 * what a property write leaves in them. The route's JSON with what that adds, as an object: the primary property its
 * title, its description and its section of the JSON schema without the fields (they are the property nodes'); the
 * property tree graph the three nodes, each one's IS_A_PROPERTY_OF the primary property.
 */
const NEW_FIELDS = ['name', 'slug', 'description'];
function asOf0132(role, text, g, d) {
  const j = JSON.parse(text);
  const section = JSON.parse(C.tags(g, d.concept.nodes.jsonSchema).find((t) => t.type === 'json').value).jsonSchema.properties[d.concept.key];
  if (role === 'primaryProperty') {
    j.property = { ...j.property, title: section.title, description: section.description, properties: section.properties, schema: { ...section, properties: {} } };
  } else {
    const pp = JSON.parse(C.tags(g, d.concept.nodes.primaryProperty).find((t) => t.type === 'json').value).word.slug;
    for (const f of NEW_FIELDS) {
      const uuid = C.node(g, d.properties.find((p) => p.field === f).property).props.uuid;
      const slug = uuid.split(':')[2];
      j.graph.nodes.push({ slug, uuid });
      j.graph.relationships.push({ nodeFrom: { slug }, relationshipType: { slug: 'IS_A_PROPERTY_OF' }, nodeTo: { slug: pp } });
    }
  }
  return j;
}

test('CC2: it is what today\'s route signs, recorded without signing: addresses, labels, names, tags, tag uuids, JSON, wiring and memberships', async () => {
  const d = await ok('cc1');
  const { k } = await main();
  const g = await graph();
  const today = await todaysConcept({ name: 'coffee house', ta: TA });
  const headerUuid = today.events[0].uuid;
  assert(headerUuid === d.concept.address, `the header's address is the route's; route ${headerUuid}, answer ${d.concept.address}`);
  for (const e of today.events) {
    const n = C.byUuid(g, e.uuid);
    assert(n, `a node at ${e.uuid}, the address today's route gives it`);
    const suffix = e.kind === 39998 ? null : e.uuid.split(':')[2].slice('coffee-house-'.length);
    const role = suffix ? KEY_OF_SUFFIX[suffix] : 'conceptHeader';
    assert(d.concept.nodes[role] === n.props.tapestryKey, `the answer's ${role} is the node at ${e.uuid}`);
    const want = e.tags.map((t) => [...t]);
    if (suffix) {
      let last = -1;
      want.forEach((t, i) => { if (t[0] === 'z') last = i; });
      want.splice(last + 1, 0, ['o', headerUuid, ROLE_OF_SUFFIX[suffix]]);
    }
    const got = C.tagArrays(g, n.props.tapestryKey);
    for (let i = 0; i < Math.max(got.length, want.length); i++) {
      const [gt, wt] = [got[i], want[i]];
      if (wt && wt[0] === 'json' && gt && gt[0] === 'json') {
        wt[1] = asOf0003(role, wt[1]);
        if (role === 'primaryProperty' || role === 'propertyTreeGraph') {
          const as = asOf0132(role, wt[1], g, d);
          assert(canon(JSON.parse(gt[1])) === canon(as), `${role}'s JSON is the route's and what the three property nodes add (ADR 0132 Decision 2); got ${gt[1]}, want ${show(as)}`);
          wt[1] = gt[1]; // the import's tag uuid below is the text's, whatever its keys' order
          continue;
        }
        assert(canon(JSON.parse(gt[1])) === canon(JSON.parse(wt[1])), `${role}'s JSON is the route's; got ${gt[1]}, want ${wt[1]}`);
        assert(gt[1] === wt[1], `${role}'s json tag is the route's text exactly, as the letter would carry it`);
      } else {
        assert(show(gt) === show(wt), `${role}'s tag ${i} is ${show(wt)}${suffix && wt && wt[0] === 'o' ? ' (the spec\'s o tag, after the z tags)' : ''}; got ${show(gt)}`);
      }
    }
    const uuids = C.tags(g, n.props.tapestryKey).map((t) => t.uuid);
    assert(show(uuids) === show(want.map((t, i) => C.tagUuid(e.uuid, t, i))), `${role}'s tag nodes have the uuids the import gives them`);
    const nameTag = (want.find((t) => t[0] === 'name') || want.find((t) => t[0] === 'names'))[1];
    assert(n.props.name === nameTag && n.props.kind === e.kind, `${role}'s name and kind are the route's (${nameTag}, ${e.kind}); got ${show(n.props)}`);
    // Story graph-operations-first-slice #127 (ADR 0127 Decision 2): the Properties Set is a set, labelled Set, which
    // today's route doesn't label it.
    const labels = [e.kind === 39998 ? 'ListHeader' : 'ListItem', ...(today.labels[e.uuid] || []), ...(role === 'properties' ? ['Set'] : []), 'TapestryNode'];
    assert(show([...n.labels].sort()) === show([...new Set(labels)].sort()), `${role}'s labels are the route's, without NostrEvent; got ${show(n.labels)}, want ${show(labels)}`);
    // D9, as a firmware reinstall leaves it (ADR 0016 Amendment 2): exactly these memberships, and no other. The z tags
    // still name word and graph, which the class threads give.
    const from = C.into(g, n.props.tapestryKey, 'HAS_ELEMENT').sort();
    // ADR 0127 Decision 2 (open question 2, option 2a): the primary property is an element of its concept's Properties
    // Set too.
    const wantFrom = [...MEMBERS[role].map((s) => k.supersets[s]), ...(role === 'primaryProperty' ? [d.concept.nodes.properties] : [])].sort();
    const slugOf = (key) => Object.keys(k.supersets).find((s) => k.supersets[s] === key) || key;
    assert(show(from) === show(wantFrom), `${role} is an element of exactly ${MEMBERS[role].join(' and ')}, what a reinstall leaves (Amendment 2)${role === 'primaryProperty' ? ', and of its concept\'s Properties Set (ADR 0127 Decision 2)' : ''}; got HAS_ELEMENT from ${show(from.map(slugOf))}`);
  }
  for (const w of today.wiring) {
    const [from, to] = [C.byUuid(g, w.from), C.byUuid(g, w.to)];
    assert(from && to && C.out(g, from.props.tapestryKey, w.type).includes(to.props.tapestryKey), `the route's wiring: ${w.type} from ${w.from} to ${w.to}`);
  }
  const cg = C.tags(g, d.concept.nodes.conceptHeader).find((t) => t.type === 'concept-graph');
  assert(cg && cg.value === C.node(g, d.concept.nodes.conceptGraph).props.uuid, `the header's concept-graph tag names its concept graph's address; got ${show(cg)}`);
});

test('CC3: _fields.js reads it as it reads a lettered concept: its key, its fields, and no elements yet', async () => {
  const d = await ok('cc1');
  const g = await graph();
  // The test TA goes in TA_PUBKEY for _fields.js, and back out as this test found it: operations.test.js runs this
  // suite in the gate's own process, and the gate fails a suite that leaves process.env changed
  // (test-suite-hermeticity #4, ADR test-suite-hermeticity/0002, Amendment 2).
  const hadTa = Object.prototype.hasOwnProperty.call(process.env, 'TA_PUBKEY');
  const savedTa = process.env.TA_PUBKEY;
  process.env.TA_PUBKEY = TA;
  try {
    const F = require(path.join(ROOT, 'src/operations/catalog/graph/_fields.js'));
    const read = G.readerOver(g);
    const concept = await F.conceptOf(read, d.concept.conceptHeader);
    // Today's route makes a schema whose only top-level key is the concept's key, so conceptOf reads it as wrapped, as it
    // reads beagle, which the seed made with today's route.
    const beagle = await F.conceptOf(read, (await main()).k.beagle);
    assert(concept && concept.oKey === 'coffeeHouse' && concept.wrapped === beagle.wrapped && concept.wrapped === true, `conceptOf finds the key coffeeHouse in its header's json, wrapped as today's route's beagle is; got ${show(concept)}`);
    assert(show(Object.keys(concept.fields).sort()) === show(['description', 'name', 'slug']), `and its schema node's fields; got ${show(concept.fields)}`);
    assert(show(await F.elementsOf(read, concept, 10)) === show([]), 'and walks its class thread to no elements');
  } finally {
    if (hadTa) process.env.TA_PUBKEY = savedTa;
    else delete process.env.TA_PUBKEY;
  }
});

test('CC4: graph history finds its entry by the header and by a core node', async () => {
  const d = await ok('cc1');
  const { file } = await main();
  const { a } = runOn(file, [
    { id: 'h-header', method: 'GET', url: `/api/tapestry/graph/history?node=${d.concept.conceptHeader}&limit=5`, caller: 'owner' },
    { id: 'h-core', method: 'GET', url: `/api/tapestry/graph/history?node=${d.concept.nodes.propertyTreeGraph}&limit=5`, caller: 'owner' },
  ]);
  for (const id of ['h-header', 'h-core']) {
    const x = a.req(id);
    const ids = x.status === 200 ? x.body.data.entries.map((e) => e.id) : null;
    assert(ids && ids.includes(d.change.id), `${id}: history finds the create's entry; got ${x.status} ${show(x.body)}`);
  }
});

test('CC5: the same name in other case and spacing answers already-exists, changes nothing, and names what differs', async () => {
  const first = await ok('cc1');
  const { before } = await main();
  for (const id of ['again', 'variant']) {
    const d = await ok(id);
    assert(d.outcome === 'already-exists' && d.change === null, `${id}: already-exists, change null; got ${show(d)}`);
    assert(d.concept.conceptHeader === first.concept.conceptHeader && show(d.concept.nodes) === show(first.concept.nodes), `${id}: it answers the concept the first call made, with its keys by role`);
  }
  assert(show((await ok('again')).differs) === show([]), 'the same inputs again: nothing differs');
  const v = await ok('variant');
  const by = Object.fromEntries((v.differs || []).map((x) => [x.input, x]));
  assert(!by.name, `the name differs only in case and spacing, so it isn't named; got ${show(v.differs)}`);
  assert(by.plural && by.plural.given === 'coffee housen' && by.plural.holds === 'coffee houses', `the plural given and the plural held; got ${show(by.plural)}`);
  assert(by.description && by.description.given === 'Somewhere to sit.' && typeof by.description.holds === 'string' && by.description.holds !== 'Somewhere to sit.',
    `the description given and the one held, so an agent doesn't assume it was saved (memo #79); got ${show(by.description)}`);
  const g = await graph();
  assert(C.nodesAt(g, `39998:${TA}:coffee-house`).length === 1, 'one header at the address, not two');
  assert(!C.tags(g, first.concept.conceptHeader).some((t) => t.type === 'description'), 'the description given to the repeat wasn\'t saved');
  void before;
});

test('CC6: a concept today\'s route made, and a firmware concept, are returned the same way, with their keys by role', async () => {
  const { k } = await main();
  const beagle = await ok('beagle');
  assert(beagle.outcome === 'already-exists' && beagle.change === null && beagle.concept.conceptHeader === k.beagle && beagle.concept.hasLetter === true, `beagle: already-exists, the lettered concept, hasLetter; got ${show(beagle.concept)}`);
  assert(show(beagle.concept.nodes) === show(k.beagleNodes), `beagle: its eight nodes by role; got ${show(beagle.concept.nodes)}`);
  const set = await ok('set');
  assert(set.outcome === 'already-exists' && set.concept.address === `39998:${TA}:set`, `set: the firmware concept; got ${show(set.concept)}`);
});

test('CC7: near matches and shared concepts are reported, never refused, and more than ten are capped at ten', async () => {
  const { k } = await main();
  const relay = await ok('relay');
  assert(relay.outcome === 'created' && relay.concept.address === `39998:${TA}:nostr-relay`, `nostr relay is made as this instance's own; got ${show(relay.concept)}`);
  const r = (relay.similar || []).find((x) => x.concept === k.relay);
  assert(r && r.match === 'same-slug' && r.own === false && r.author === C.OTHER && r.address === `39998:${C.OTHER}:nostr-relay` && show(r.names) === show({ singular: 'nostr relay', plural: 'nostr relays' }) && r.slug === 'nostr-relay',
    `another author's concept with the slug is reported as a shared concept (Avi's ask); got ${show(relay.similar)}`);
  const bird = await ok('bird');
  const b = (bird.similar || []).find((x) => x.concept === k.bird);
  assert(bird.outcome === 'created' && b && b.match === 'same-name' && b.own === true && b.slug === 'avian', `this instance's own concept with the name and another slug is reported; got ${show(bird.similar)}`);
  const mice = await ok('mice');
  const m = (mice.similar || []).find((x) => x.concept === k.mouse);
  assert(mice.outcome === 'created' && m && m.match === 'plural-swap', `a concept whose plural is the singular asked for is reported; got ${show(mice.similar)}`);
  const widget = await ok('widget');
  assert(widget.outcome === 'created' && widget.similar.length === 10 && widget.moreSimilar === true, `twelve widgets by others are capped at ten, with moreSimilar; got ${widget.similar.length} ${show(widget.moreSimilar)}`);
  assert(widget.similar.every((x) => x.match === 'same-slug' && x.own === false && k.widgets.includes(x.concept)), 'each is another author\'s widget');
});

test('CC8: cat, whose slug became feline, is still found by the name it was made with; web 3 after web3 is refused key-in-use, naming it; nothing changes', async () => {
  const { k } = await main();
  const d = await ok('cat');
  assert(d.outcome === 'already-exists' && d.concept.conceptHeader === k.cat && d.change === null, `cat answers the seeded cat (ADR 0103 Decision 3); got ${show(d)}`);
  const g = await graph();
  assert(C.nodesAt(g, `39998:${TA}:cat~`).length === 0 && C.nodesAt(g, `39999:${TA}:cat-`).length === 7, 'no second cat was made: the seeded cat\'s seven core nodes, and no more');
  const web3 = await ok('web3');
  const body = await refused('web-3', 409, 'key-in-use');
  assert(!('rule' in body) && !/BIBLE|rule 10/.test(String(body.error)), `the refusal is the operation's own, with no rule and no citation (ADR 0103 Decision 2); got ${show(body)}`);
  assert(String(body.error).includes(web3.concept.address), `it names the concept that has the key; got ${show(body.error)}`);
  assert(C.nodesAt(g, `39998:${TA}:web-3`).length === 0, 'nothing was made for web 3');
});

test('CC9: an address that is held makes the concept take the next nonce, the concept-graph tag following it', async () => {
  const d = await ok('held');
  assert(d.outcome === 'created' && d.concept.address === `39998:${TA}:held~1`, `the header is at held~1; got ${show(d.concept && d.concept.address)}`);
  const g = await graph();
  const cgNode = C.node(g, d.concept.nodes.conceptGraph);
  assert(cgNode.props.uuid === `39999:${TA}:held~1-concept-graph` && C.node(g, d.concept.nodes.superset).props.uuid === `39999:${TA}:held~1-superset`, `each core node takes the header's d-tag; got ${cgNode.props.uuid}`);
  const cg = C.tags(g, d.concept.nodes.conceptHeader).find((t) => t.type === 'concept-graph');
  const dTag = C.tags(g, d.concept.nodes.conceptHeader).find((t) => t.type === 'd');
  assert(cg.value === cgNode.props.uuid && dTag.value === 'held~1', `the d tag and the concept-graph tag follow the nonce; got ${show({ d: dTag, cg })}`);
  assert(d.concept.slug === 'held', `the slug stays held; got ${d.concept.slug}`);
});

test('CC10: with every nonce to ~99 held it is refused no-free-address, and nothing changes', async () => {
  await refused('crowded', 409, 'no-free-address');
  const g = await graph();
  assert(C.nodesAt(g, `39999:${TA}:crowded`).length === 0, 'no core node was made');
});

test('CC11: names are trimmed and their white space collapsed; name and description problems are refused, naming the input', async () => {
  const d = await ok('trim');
  assert(d.outcome === 'created' && d.concept.names.singular === 'tea room' && d.concept.slug === 'tea-room' && d.concept.address === `39998:${TA}:tea-room`, `"  Tea   Room  " is tea room; got ${show(d.concept)}`);
  for (const id of ['n-blank', 'n-noslug', 'n-control', 'n-bidi', 'n-long']) {
    const body = await refused(id, 400, 'bad-name');
    assert(body.input === 'name' && String(body.error).length > 10, `${id}: bad-name, naming the input, in words; got ${show(body)}`);
  }
  assert((await ok('n-200')).outcome === 'created', 'a name of 200 characters is made');
  const p = await refused('p-control', 400, 'bad-name');
  assert(p.input === 'plural', `a plural's problem names the plural; got ${show(p)}`);
  const dsc = await refused('d-control', 400, 'bad-description');
  assert(dsc.input === 'description', `bad-description names the description; got ${show(dsc)}`);
  const g = await graph();
  assert(C.nodesAt(g, `39998:${TA}:kettle`).length === 0 && C.nodesAt(g, `39998:${TA}:x`).length === 0, 'none of the refused names made a node');
});

test('CC11b: an invisible formatting character is refused, and a name with no letter a–z or digit is refused saying so', async () => {
  const zw = await refused('n-zero-width', 400, 'bad-name');
  assert(zw.input === 'name' && /invisible|zero-width|format/i.test(String(zw.error)), `a zero-width space is refused as invisible formatting; got ${show(zw)}`);
  const cy = await refused('n-cyrillic', 400, 'bad-name');
  assert(/a–z|a-z/.test(String(cy.error)) && !/no letter or digit/.test(String(cy.error)), `a Cyrillic name is refused for having no letter a–z or digit, not for having no letter at all; got ${show(cy.error)}`);
  // The zero-width space is not a-z or 0-9, so the name's slug, and its address, would be bea-gle.
  assert(C.nodesAt(await graph(), `39998:${TA}:bea-gle`).length === 0, 'the zero-width name made nothing');
});

test('CC18: a repeat by the address the name gives under another name names the name in differs: tea-room against tea room', async () => {
  const first = await ok('trim');
  const d = await ok('trim-dash');
  assert(d.outcome === 'already-exists' && d.concept.conceptHeader === first.concept.conceptHeader, `tea-room gives tea room's address and the slug it was made with, so it is the repeat; got ${show(d)}`);
  const by = Object.fromEntries((d.differs || []).map((x) => [x.input, x]));
  assert(by.name && by.name.given === 'tea-room' && by.name.holds === 'tea room', `differs names the name given and the name held; got ${show(d.differs)}`);
});

test('CC19: a plural swap the other way: a concept whose singular is the plural asked for', async () => {
  const { k } = await main();
  const d = await ok('swap-other');
  const m = (d.similar || []).find((x) => x.concept === k.mouse);
  assert(d.outcome === 'created' && m && m.match === 'plural-swap', `mouse is reported, its singular the plural asked for; got ${show(d.similar)}`);
});

test('CC20: a bad plural or description is refused before anything is read', async () => {
  const p = await refused('order-plural', 400, 'bad-name');
  assert(p.input === 'plural', `the plural's problem, before the graph is read; got ${show(p)}`);
  const dsc = await refused('order-desc', 400, 'bad-description');
  assert(dsc.input === 'description', `the description's problem, before the graph is read; got ${show(dsc)}`);
});

test('CC21: a superset the write can\'t find when it joins a node to it fails the create, which keeps none of its nodes', async () => {
  needDecl();
  // The fake runs one transaction at a time, so it can't delete the superset while the create runs. A superset that
  // keeps its key but not the TapestryNode label stands in: C3 still reads it, and the membership's MERGE finds nothing.
  const sup = `39999:${TA}:json-schema-superset`;
  const { file } = await fresh({}, (s) => {
    const n = s.nodes.find((x) => x.props.uuid === sup);
    if (!n) throw new Error(`the seed has no ${sup}`);
    n.labels = n.labels.filter((l) => l !== 'TapestryNode');
  });
  const { a } = runOn(file, [post('lost', 'owner', { name: 'teakettle' })]);
  const x = a.req('lost');
  assert(x.status === 500, `the create fails rather than make a concept missing a membership; got ${x.status} ${show(x.body)}`);
  const g = S.readState(file);
  assert(C.nodesAt(g, `39998:${TA}:teakettle`).length === 0 && C.nodesAt(g, `39999:${TA}:teakettle`).length === 0, 'and keeps none of its nodes');
});

test('CC22: cat with a variation selector after it is refused bad-name, not made beside cat with a key that reads as cat\'s; bad-name\'s published reason names invisible characters', async () => {
  const x = await refused('cat-selector', 400, 'bad-name');
  assert(x.input === 'name' && /invisible/.test(String(x.error)) && String(x.error).includes('U+FE0F'), `the selector is named; got ${show(x)}`);
  const g = await graph();
  // cat's header holds 39998:<TA>:cat (its slug tag says feline), so a concept made with this name would take a nonce.
  assert(C.nodesAt(g, `39998:${TA}:cat~`).length === 0 && C.nodesAt(g, `39999:${TA}:cat~`).length === 0, 'no concept was made beside cat, at the next nonce');
  const { a } = await main();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'create-concept');
  const when = String(((e && e.refusals) || []).find((r) => r.code === 'bad-name')?.when || '');
  assert(/text-direction/.test(when) && /invisible/.test(when), `the list publishes every problem a name can have; bad-name's reason is ${show(when)}`);
});

test('CC12: without a firmware concept its nodes join, or without the concept-header concept, it is refused not-installed', async () => {
  needDecl();
  for (const without of [['word'], ['concept-header']]) {
    const { file } = await fresh({ without });
    const { a } = runOn(file, [post('ni', 'owner', { name: 'moth' })]);
    const x = a.req('ni');
    assert(x.status === 409 && x.body.code === 'not-installed', `without ${without}: 409 not-installed; got ${x.status} ${show(x.body)}`);
    assert(String(x.body.error).includes(without[0].replace('-', ' ')) || String(x.body.error).includes(without[0]), `it names what is missing (${without}); got ${show(x.body.error)}`);
    const which = without[0] === 'word' ? "which a new concept's nodes join" : 'whose header every concept write locks first';
    assert(String(x.body.error).includes(which), `without ${without}: the refusal is the one for it (story 94, ${without[0] === 'word' ? 'S4' : 'S5'}); got ${show(x.body.error)}`);
    assert(String(x.body.error).includes(ADVICE) && !String(x.body.error).includes('/api/firmware/install'), `without ${without}: the advice names lifecycle seed-firmware, not the route (story 94 AC1); got ${show(x.body.error)}`);
    assert(String(x.body.error) === (without[0] === 'word'
      ? `This graph has no word concept with a superset (39998:${TA}:word), which a new concept's nodes join: the firmware isn't installed. ${ADVICE}`
      : `This graph has no concept-header concept (39998:${TA}:concept-header), whose header every concept write locks first: the firmware isn't installed. ${ADVICE}`), `without ${without}: the whole sentence, character for character (story 94 AC1); got ${show(x.body.error)}`);
    assert(C.nodesAt(S.readState(file), `39998:${TA}:moth`).length === 0, 'and makes nothing');
  }
  // With no assistant key, the concept-header concept has no address here: the sentence says so and what makes the key,
  // and names no install (story 97, K11).
  const { file } = await fresh({ without: ['concept-header'] });
  const dir = path.dirname(file);
  const env = S.childEnv(dir);
  delete env.TA_PUBKEY;
  const x = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [post('ni-keyless', 'owner', { name: 'moth' })], cli: [] }] }, { dir, env })).req('ni-keyless');
  assert(x.status === 409 && x.body.code === 'not-installed', `without concept-header and with no assistant key: 409 not-installed; got ${x.status} ${show(x.body)}`);
  assert(S.installAdviceIn(x.body.error).length === 0, `keyless: it sends the caller to no install (story 97 AC4); got ${show(x.body.error)}`);
  assert(String(x.body.error) === `This instance has no assistant key, so the concept-header concept (39998:<assistant>:concept-header), whose header every concept write locks first, has no address here. ${S.MAKES_KEY}`, `keyless: the whole sentence, character for character (story 97 AC2); got ${show(x.body.error)}`);
  assert(C.nodesAt(S.readState(file), `39998:${TA}:moth`).length === 0, 'and makes nothing');
});

test('CC13: each transaction that makes a concept takes the lock before it writes anything', async () => {
  assert((await ok('cc1')).outcome === 'created', 'the path under test ran (CC1 created a concept)');
  const log = (await graph()).log;
  // Every write in this run is a create-concept, so each committed transaction that creates a node is one.
  const txns = [];
  let cur = null;
  for (const l of log) {
    if (l.call === 'begin') cur = [];
    else if (l.call === 'commit') { if (cur && cur.some((x) => x.call === 'tx.run' && x.kind === 'tags')) txns.push(cur); cur = null; }
    else if (l.call === 'rollback') cur = null;
    else if (cur) cur.push(l);
  }
  assert(txns.length >= 8, `the fake logged each create's transaction; got ${txns.length}`);
  for (const t of txns) {
    const runs = t.filter((x) => x.call === 'tx.run');
    assert(runs[0] && runs[0].kind === 'lock', `its first write is the lock (Decision 6); got ${show(runs.slice(0, 3))}`);
  }
});

test('CC14: a write whose entry can\'t be recorded keeps none of the eight nodes', async () => {
  needDecl();
  const { file } = await fresh({}, (s) => { s.failures = { entry: true }; });
  const { a } = runOn(file, [post('fail', 'owner', { name: 'teapot' })]);
  const x = a.req('fail');
  assert(x.status === 500, `the write fails; got ${x.status} ${show(x.body)}`);
  const g = S.readState(file);
  assert(C.nodesAt(g, `39998:${TA}:teapot`).length === 0 && C.nodesAt(g, `39999:${TA}:teapot`).length === 0, 'and keeps none of its nodes (ADR 0004 Decision 3)');
});

test('CC15: nothing is signed; a visitor gets 401, a stranger 403, a text/plain body 415, and none changes anything; an admin\'s is the admin\'s', async () => {
  assert((await ok('cc1')).outcome === 'created', 'the path under test ran (CC1 created a concept)');
  const { a } = await main();
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key (ADR 0004 Decision 10); the spy saw ${show(a.spy)}`);
  const v = a.req('visitor');
  const s = a.req('stranger');
  const t = a.req('text');
  assert(v.status === 401 && s.status === 403 && t.status === 415, `401, 403 and 415; got ${v.status} ${s.status} ${t.status}`);
  const g = await graph();
  for (const slug of ['visitor-thing', 'stranger-thing', 'text-thing']) assert(C.nodesAt(g, `39998:${TA}:${slug}`).length === 0, `${slug} was not made`);
  const ad = await ok('admin');
  assert(ad.outcome === 'created' && show(ad.change.by) === show({ role: 'admin', pubkey: ADMIN }), `the admin's create is recorded as the admin's; got ${show(ad.change && ad.change.by)}`);
});

test('CC16: the command creates one too, recorded as the command\'s, and its refusal matches the route\'s', async () => {
  needDecl();
  const { a } = await main();
  const c = a.cmd('cli');
  assert(c.code === 0, `the command exits 0; got ${c.code} ${c.stdout} ${c.stderr}`);
  const body = JSON.parse(c.stdout);
  assert(body.success === true && body.data.outcome === 'created' && body.data.concept.address === `39998:${TA}:lamp-post`, `the command answers as the route does; got ${show(body)}`);
  assert(show(body.data.change.by) === show({ role: 'local', pubkey: null }), `its entry names the command; got ${show(body.data.change.by)}`);
  const refusedCmd = a.cmd('cli-refused');
  assert(refusedCmd.code === 1, `a refused command exits 1; got ${refusedCmd.code}`);
  const rb = JSON.parse(refusedCmd.stdout);
  const route = a.req('web-3').body;
  assert(rb.code === route.code && rb.error === route.error, `the command's refusal is the route's; command ${show(rb)}, route ${show(route)}`);
});

test('CC17: it is listed with no guard, its repeatKey and refusals, has its /docs entry, and checks its inputs', async () => {
  needDecl();
  const { a } = await main();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'create-concept');
  assert(e, `graph create-concept is listed; problems: ${show((a.req('list').body.data || {}).problems)}`);
  assert(e.kind === 'write' && e.access === 'owner-and-admins' && show(e.guards) === show([]) && show(e.repeatKey) === show(['name']), `a write for the owner and admins, no guard, repeatKey [name]; got ${show({ kind: e.kind, access: e.access, guards: e.guards, repeatKey: e.repeatKey })}`);
  const codes = e.refusals.map((x) => x.code);
  for (const code of ['bad-name', 'bad-description', 'not-installed', 'no-free-address', 'key-in-use', 'missing-input', 'invalid-input', 'unknown-input', 'wrong-content-type', 'sign-in-required', 'not-allowed']) {
    assert(codes.includes(code), `its refusals include ${code}; got ${show(codes)}`);
  }
  for (const [id, code] of [['i-missing', 'missing-input'], ['i-type', 'invalid-input'], ['i-unknown', 'unknown-input']]) {
    const x = a.req(id);
    assert(x.status === 400 && x.body.code === code, `${id}: 400 ${code}; got ${x.status} ${show(x.body)}`);
  }
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify(p ? Object.keys(p) : null));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('create-concept-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && show(JSON.parse(line)) === show(['post']), `/docs has POST ${ROUTE}; got ${line} ${(child.stderr || '').slice(-300)}`);
});

// ── story graph-operations-first-slice #75: the firmware flag and the shares-word match (ADR 0075) ──
const FIRMWARE_NOTE = 'This concept is firmware\'s own. Writes to its properties or its schema are refused (firmware-concept). The CLI skill\'s section "Before you make a concept" says what to do.';
const MATCHES = Object.freeze(['same-slug', 'same-name', 'plural-swap', 'shares-word']);
/** C8 as it is at the commit before story 75: the whole-name statement, which the story leaves word for word (AC6). */
const C8_TEXT = [
  'MATCH (h)',
  '     WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL',
  '     OPTIONAL MATCH (h)-[:HAS_TAG]->(t:NostrEventTag)',
  "     WHERE t.type IN ['names', 'slug']",
  '     WITH h, t',
  '     WHERE toLower(h.name) IN $names',
  "        OR (t.type = 'slug' AND t.value IN $slugs)",
  "        OR (t.type = 'names' AND (toLower(t.value) IN $names OR toLower(t.value1) IN $names))",
  '     RETURN DISTINCT h.tapestryKey AS key',
  '     ORDER BY key',
  '     LIMIT 500',
].join('\n');
/** The run's requests, in order: a later answer lists what an earlier call made. */
const WORD_ASKS = Object.freeze([
  ['pg', 'property graph'], ['graph', 'graph'], ['set', 'set'], ['sets', 'sets'], ['show', 'show beagle'], ['beagle', 'beagle'],
  ['club', 'beagles club'], ['trap', 'mouse trap'], ['trap2', 'mice catcher'], ['relay', 'relay'], ['fast', 'Fast Nostr-Relay'],
  ['old', 'Old  COFFEE house'], ['catalog', 'catalog'], ['bea', 'bea'], ['will', 'will'], ['last', 'last will'], ['bill', 'bill of sale'],
  ['mice', 'mice'], ['bird', 'bird'],
  // Review fixes: firmware's word, which nothing near; of, a stop word another author's header is named; and a plural given
  // that shares no word with its singular.
  ['word', 'word'], ['of', 'of'], ['vendre', 'vendre thing', 'sale things'],
]);
const fw = (slug) => `39998:${TA}:${slug}`;

let WORDS = null;
function words() {
  if (WORDS) return WORDS;
  WORDS = (async () => {
    const { file, k } = await fresh({ words: true });
    const { a } = runOn(file, [
      ...WORD_ASKS.map(([id, name, plural]) => post(id, 'owner', plural ? { name, plural } : { name })),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], { spy: true });
    return { a, k, file };
  })();
  return WORDS;
}
async function said(id) {
  needDecl();
  const x = (await words()).a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 400)}`);
  return x.body.data;
}
/** The entry for a header in an answer's similar, by its tapestryKey or its address; undefined when it isn't listed. */
const listed = (d, key) => (d.similar || []).find((x) => x.concept === key || x.address === key);
const summary = (d) => show((d.similar || []).map((x) => [x.names && x.names.singular, x.match, x.firmware, x.own]));
async function shares(id, key, what) {
  const d = await said(id);
  const e = listed(d, key);
  assert(e && e.match === 'shares-word', `${id}: ${what} is listed as shares-word; got ${summary(d)}`);
  return e;
}

test('CC23 [AC1]: concept.firmware is the address test: false on a concept made, true on firmware\'s graph and set, false on the instance\'s own beagle', async () => {
  const pg = await said('pg');
  assert(pg.outcome === 'created' && pg.concept.firmware === false, `property graph is made, and isn't firmware's; got ${show({ outcome: pg.outcome, firmware: pg.concept.firmware })}`);
  for (const id of ['graph', 'set', 'word']) {
    const d = await said(id);
    assert(d.outcome === 'already-exists' && d.concept.address === fw(id) && d.concept.firmware === true, `${id}: already-exists, firmware's own concept, firmware: true; got ${show({ outcome: d.outcome, address: d.concept.address, firmware: d.concept.firmware })}`);
  }
  // The flag is the address test alone: firmware's word has nothing near it, and is firmware's all the same.
  const word = await said('word');
  assert(word.similar.length === 0 && word.moreSimilar === false, `word: nothing near it; got ${summary(word)}`);
  const { k } = await words();
  const beagle = await said('beagle');
  assert(beagle.outcome === 'already-exists' && beagle.concept.conceptHeader === k.beagle && beagle.concept.firmware === false, `beagle: already-exists, the instance's own and not firmware's; got ${show({ outcome: beagle.outcome, firmware: beagle.concept.firmware })}`);
  for (const [id] of WORD_ASKS) {
    const d = await said(id);
    assert(typeof d.concept.firmware === 'boolean', `${id}: concept.firmware is a boolean; got ${show(d.concept.firmware)}`);
  }
});

test('CC24 [AC1]: every entry says whether it is firmware\'s, a whole-name match\'s too', async () => {
  for (const [id] of WORD_ASKS) {
    const d = await said(id);
    for (const e of d.similar || []) assert(typeof e.firmware === 'boolean', `${id}: every entry has a boolean firmware; got ${show(e)}`);
  }
  const pg = await said('pg');
  for (const slug of ['property', 'graph']) {
    const e = listed(pg, fw(slug));
    assert(e && e.firmware === true && e.own === true, `property graph: firmware's ${slug} is listed, firmware: true and own: true; got ${summary(pg)}`);
  }
  const { k } = await words();
  const b = listed(await said('show'), k.beagle);
  assert(b && b.firmware === false && b.own === true, `show beagle: the instance's beagle is listed, firmware: false and own: true; got ${show(b)}`);
  const r = listed(await said('relay'), k.relay);
  assert(r && r.firmware === false && r.own === false, `relay: the other author's nostr relay is listed, firmware: false and own: false; got ${show(r)}`);
  const sets = await said('sets');
  const s = listed(sets, fw('set'));
  assert(sets.outcome === 'created' && s && s.match === 'plural-swap' && s.firmware === true, `sets: firmware's set is a plural-swap, firmware: true; got ${summary(sets)}`);
});

test('CC25 [AC2]: already-exists for a firmware concept has the note, word for word', async () => {
  for (const id of ['graph', 'set', 'word']) {
    const d = await said(id);
    assert(d.outcome === 'already-exists' && d.change === null, `${id}: already-exists, change null; got ${show({ outcome: d.outcome, change: d.change })}`);
    assert(d.note === FIRMWARE_NOTE, `${id}: the note is the ADR's sentence, character for character; got ${show(d.note)}`);
    assert(String(d.note).includes('firmware-concept') && String(d.note).includes('"Before you make a concept"'), `${id}: the note names the refusal and the skill's section`);
  }
});

test('CC26 [AC2]: already-exists for another concept has no note; created keeps today\'s', async () => {
  const beagle = await said('beagle');
  assert(beagle.outcome === 'already-exists' && !Object.prototype.hasOwnProperty.call(beagle, 'note'), `beagle: no note key; got ${show(beagle.note)}`);
  const pg = await said('pg');
  const cc1 = await ok('cc1');
  assert(/backup/i.test(String(pg.note)) && pg.note === cc1.note, `property graph: the note CC1 reads, on where the concept is kept; got ${show(pg.note)}`);
});

test('CC27 [AC3]: a concept that is a word of the asked name: property graph lists firmware\'s property and graph, and not property tree graph', async () => {
  await shares('pg', fw('property'), 'firmware\'s property');
  await shares('pg', fw('graph'), 'firmware\'s graph');
  const pg = await said('pg');
  assert(!listed(pg, fw('property-tree-graph')), `property tree graph isn't listed: property graph is no run of its words; got ${summary(pg)}`);
});

test('CC28 [AC3]: the asked name a word of the concept\'s: graph lists concept graph, core nodes graph, property tree graph and property graph', async () => {
  for (const slug of ['concept-graph', 'core-nodes-graph', 'property-tree-graph']) {
    const e = await shares('graph', fw(slug), `firmware's ${slug}`);
    assert(e.firmware === true, `${slug} is firmware's; got ${show(e)}`);
  }
  const pg = await said('pg');
  const e = await shares('graph', pg.concept.conceptHeader, 'the property graph just made');
  assert(e.firmware === false && e.own === true, `property graph is the instance's own and not firmware's; got ${show(e)}`);
});

test('CC29 [AC3]: the instance\'s own: show beagle lists beagle, and beagle then lists show beagle', async () => {
  const { k } = await words();
  await shares('show', k.beagle, 'beagle');
  await shares('beagle', (await said('show')).concept.conceptHeader, 'show beagle');
});

test('CC30 [AC3]: plurals: beagles club lists beagle, mouse trap lists mouse, and mice catcher lists mouse through mice', async () => {
  const { k } = await words();
  await shares('club', k.beagle, 'beagle, through its plural');
  await shares('trap', k.mouse, 'mouse, through its singular');
  await shares('trap2', k.mouse, 'mouse, through its plural mice');
});

test('CC31 [AC3]: another author\'s: relay lists the other author\'s nostr relay', async () => {
  const { k } = await words();
  const e = await shares('relay', k.relay, 'the other author\'s nostr relay');
  assert(e.own === false && e.author === C.OTHER, `it is the other author's; got ${show(e)}`);
});

test('CC32 [AC3, AC4]: a run of words, asked with capitals and two spaces: Old  COFFEE house lists coffee house', async () => {
  const { k } = await words();
  const d = await said('old');
  assert(d.outcome === 'created' && d.concept.names.singular === 'old coffee house', `old coffee house is made; got ${show(d.concept.names)}`);
  await shares('old', k.coffeeHouse, 'coffee house');
});

test('CC33 [AC4]: a hyphen ends a word and case doesn\'t count: Fast Nostr-Relay lists nostr relay and relay', async () => {
  const { k } = await words();
  await shares('fast', k.relay, 'the other author\'s nostr relay');
  await shares('fast', (await said('relay')).concept.conceptHeader, 'the relay made before it');
});

test('CC34 [AC4]: whole words only: catalog doesn\'t list cat, and bea lists no beagle', async () => {
  const { k } = await words();
  const catalog = await said('catalog');
  assert(!listed(catalog, k.cat), `catalog doesn't list cat; got ${summary(catalog)}`);
  const bea = await said('bea');
  for (const key of [k.beagle, (await said('club')).concept.conceptHeader, (await said('show')).concept.conceptHeader]) {
    assert(!listed(bea, key), `bea lists none of beagle, beagles club and show beagle; got ${summary(bea)}`);
  }
});

test('CC35 [AC4]: stop words: will gets no word matches, last will doesn\'t list will, and bill of sale lists sale and not of', async () => {
  const { k } = await words();
  const will = await said('will');
  assert(will.outcome === 'created' && !(will.similar || []).some((x) => x.match === 'shares-word'), `will: no shares-word entry, though living will is there; got ${summary(will)}`);
  const last = await said('last');
  assert(!listed(last, will.concept.conceptHeader), `last will doesn't list will, by its singular or its plural wills; got ${summary(last)}`);
  await shares('bill', k.sale, 'sale');
  const bill = await said('bill');
  assert(!listed(bill, k.of), `bill of sale doesn't list the header named of; got ${summary(bill)}`);
});

let NEAR = null;
/** A child calls nearMatches over the words seed with a read that records each statement (CC36, CC37). */
function nearChild() {
  if (NEAR) return NEAR;
  NEAR = (async () => {
    const { file, k } = await fresh({ words: true });
    const dir = tmp('create-concept-near-');
    const script = path.join(dir, 'child.js');
    fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
(async () => {
  const G = require(ROOT + '/test/helpers/graphFake.js');
  const state = G.readState(${JSON.stringify(file)});
  // A header with no name: the word read must not throw on it.
  state.nodes.push({ eid: state.nextEid++, labels: ['ListHeader', 'TapestryNode'], props: { uuid: '39998:${C.OTHER}:nameless', kind: 39998, pubkey: '${C.OTHER}', tapestryKey: require('crypto').randomUUID() } });
  // A second graph, the review's: the seed and the headers below, each made by hand, so a name, a tag or a key is just so.
  const more = JSON.parse(JSON.stringify(state));
  const TA = ${JSON.stringify(TA)};
  const keys = {};
  const header = (id, { uuid, name, labels = ['ListHeader', 'ConceptHeader', 'TapestryNode'], author = TA, key = require('crypto').randomUUID(), tags = [] }) => {
    const n = { eid: more.nextEid++, labels, props: { uuid, kind: 39998, pubkey: author, tapestryKey: key } };
    if (name !== undefined) n.props.name = name;
    more.nodes.push(n);
    tags.forEach((t, i) => {
      const tag = { eid: more.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: uuid + ':tag:' + i, type: t[0], value: t[1], tapestryKey: require('crypto').randomUUID() } };
      if (t[2] !== undefined) tag.props.value1 = t[2];
      more.nodes.push(tag);
      more.rels.push({ eid: more.nextEid++, type: 'HAS_TAG', from: n.eid, to: tag.eid, props: {} });
    });
    keys[id] = key;
  };
  const at = (d, who = TA) => '39998:' + who + ':' + d;
  // Finding 1: an own header with no name, its names in its tag alone, whose key sorts first and whose name is shortest.
  header('birdBox', { uuid: at('bird-box'), key: '00000000-0000-4000-8000-000000000000', tags: [['names', 'bird box', 'bird boxes']] });
  // Finding 3: five of the instance's own that hold pet's letters and come first by key, and its own Pet, last by key,
  // labelled ListHeader alone, with a capital, a name and no tag.
  for (let i = 0; i < 5; i++) header('carpet' + i, { uuid: at('carpet-' + i), name: 'carpet ' + i, key: '00000000-0000-4000-8000-00000000001' + i });
  header('pet', { uuid: at('pet'), name: 'Pet', labels: ['ListHeader', 'TapestryNode'], key: 'ffffffff-ffff-4fff-bfff-ffffffffffff' });
  // Finding 5: a header with two names tags, both holding kettle, beside one more; a plural equal to an asked plural;
  // two whole-name matches by two authors; a plural made only of stop words; and an empty names value.
  header('copperKettle', { uuid: at('copper-kettle'), name: 'copper kettle', tags: [['names', 'copper kettle', 'copper kettles'], ['names', 'kettle pot', 'kettle pots']] });
  header('kettleDrum', { uuid: at('kettle-drum'), name: 'kettle drum' });
  header('human', { uuid: at('human', ${JSON.stringify(C.OTHER)}), author: ${JSON.stringify(C.OTHER)}, name: 'human', tags: [['names', 'human', 'people']] });
  header('lampOther', { uuid: at('lamp-a', '00'.repeat(32)), author: '00'.repeat(32), name: 'lamp', tags: [['names', 'lamp', 'lamps'], ['slug', 'lamp-a']] });
  header('lampOwn', { uuid: at('lamp-b'), name: 'lamp', tags: [['names', 'lamp', 'lamps'], ['slug', 'lamp-b']] });
  header('thingamajig', { uuid: at('thingamajig'), name: 'thingamajig', tags: [['names', 'thingamajig', 'this']] });
  header('emptyNames', { uuid: at('empty-names'), tags: [['names', '', '']] });
  // A header with no name whose names tag holds the asked word in its singular alone: goose, plural geese.
  header('goose', { uuid: at('goose'), tags: [['names', 'goose', 'geese']] });
  const base = G.readerOver(state);
  const over = G.readerOver(more);
  const K = require(ROOT + '/src/operations/catalog/graph/_concepts.js');
  const callOn = async (reader, asked, extra) => {
    const seen = [];
    const read = async (cypher, params) => { seen.push({ cypher, params }); return reader(cypher, params); };
    try { return { seen, r: await K.nearMatches(read, { ...asked, ...(extra || {}) }) }; } catch (e) { return { seen, threw: String(e && e.message) }; }
  };
  const call = (asked, extra) => callOn(base, asked, extra);
  const callMore = (asked, extra) => callOn(over, asked, extra);
  const bird = { singular: 'bird', plural: 'birds', slug: 'bird' };
  const out = {
    bird: await call(bird),
    will: await call({ singular: 'will', plural: 'wills', slug: 'will' }),
    bill: await call({ singular: 'bill of sale', plural: 'bill of sales', slug: 'bill-of-sale' }),
    two: await call(bird, { wordCandidates: 2 }),
    zero: await call(bird, { wordCandidates: 0 }),
    half: await call(bird, { wordCandidates: 1.5 }),
    most: await call(bird, { wordCandidates: 1000 }),
    over: await call(bird, { wordCandidates: 1001 }),
    huge: await call(bird, { wordCandidates: 1e21 }),
    one: await callMore(bird, { wordCandidates: 1 }),
    petDog: await callMore({ singular: 'pet dog', plural: 'pet dogs', slug: 'pet-dog' }, { wordCandidates: 3 }),
    kettle: await callMore({ singular: 'kettle', plural: 'kettles', slug: 'kettle' }, { wordCandidates: 2 }),
    person: await callMore({ singular: 'person', plural: 'people', slug: 'person' }),
    lamp: await callMore({ singular: 'lamp', plural: 'lamps', slug: 'lamp' }),
    thisThing: await callMore({ singular: 'this thing', plural: 'this things', slug: 'this-thing' }),
    gooseDown: await callMore({ singular: 'goose down', plural: 'goose downs', slug: 'goose-down' }),
    keys,
  };
  process.stdout.write('RESULT:' + JSON.stringify(out));
})().catch((e) => { process.stdout.write('RESULT:' + JSON.stringify({ crashed: String(e && e.stack) })); });
`);
    const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir) });
    const line = (child.stdout || '').split('RESULT:')[1];
    assert(line, `the child answered; stderr ${(child.stderr || '').slice(-600)}`);
    const out = JSON.parse(line);
    assert(!out.crashed, `the child ran; got ${out.crashed}`);
    return { out, k };
  })();
  return NEAR;
}
const isWordRead = (s) => /\$words/.test(s.cypher);
const isHeaderRead = (s) => /h\.tapestryKey IN \$keys/.test(s.cypher);

test('CC36 [AC6]: two statements, then one header read: C8 as it was, and a word read of at most 201 keys, the instance\'s own first', async () => {
  needDecl();
  const { out, k } = await nearChild();
  const b = out.bird;
  assert(!b.threw, `nearMatches for bird answers; got ${b.threw}`);
  assert(b.seen.length === 3, `bird: three statements, C8, the word read and one header read; got ${show(b.seen.map((s) => s.cypher.slice(0, 60)))}`);
  assert(b.seen[0].cypher === C8_TEXT, `the first is C8, word for word, LIMIT 500 included; got ${show(b.seen[0].cypher)}`);
  const w = b.seen[1];
  assert(isWordRead(w) && /LIMIT 201\b/.test(w.cypher) && /ORDER BY own DESC, length, key/.test(w.cypher), `the second is the word read, LIMIT 201, the instance's own first, then the shorter name; got ${show(w.cypher)}`);
  assert(show(w.params.words) === show(['bird', 'birds']), `$words is bird and birds; got ${show(w.params.words)}`);
  assert(w.params.ta === TA, `$ta is the assistant's key; got ${show(w.params.ta)}`);
  const h = b.seen[2];
  assert(isHeaderRead(h), `the third reads the headers; got ${show(h.cypher)}`);
  for (const key of [k.bird, k.birdBath, ...k.birdFeeders]) assert(h.params.keys.includes(key), `the one header read holds C8's keys and the word read's: ${key} is in it`);
  assert(b.r.similar.length === 10 && b.r.moreSimilar === true && b.r.similar[0].concept === k.bird && b.r.similar[1].concept === k.birdBath, `bird: the same-name bird, then bird bath, then feeders, ten, moreSimilar; got ${show(b.r.similar.map((x) => x.names.singular))}`);
  const will = out.will;
  assert(!will.threw && will.seen.length >= 1 && will.seen[0].cypher === C8_TEXT && !will.seen.some(isWordRead), `will: C8 and no word read; got ${show(will.seen.map((s) => s.cypher.slice(0, 60)))}`);
  const bill = out.bill;
  const bw = (bill.seen || []).find(isWordRead);
  assert(!bill.threw && bw && show(bw.params.words) === show(['bill', 'sale', 'sales']), `bill of sale: $words is bill, sale and sales, and no of; got ${show(bw && bw.params.words)}`);
});

test('CC37 [AC5, AC6]: the word read\'s limit: two candidates keep the instance\'s own, moreSimilar says some were never read, and a bad limit throws before any read', async () => {
  needDecl();
  const { out, k } = await nearChild();
  const t = out.two;
  assert(!t.threw, `wordCandidates 2 answers; got ${t.threw}`);
  const w = t.seen.find(isWordRead);
  assert(w && /LIMIT 3\b/.test(w.cypher) && !/LIMIT 201/.test(w.cypher), `the word read holds LIMIT 3; got ${show(w && w.cypher)}`);
  assert(show(t.r.similar.map((x) => x.concept)) === show([k.bird, k.birdBath]), `the same-name bird, then bird bath, and no bird feeder; got ${show(t.r.similar.map((x) => [x.names.singular, x.match]))}`);
  assert(t.r.moreSimilar === true, `moreSimilar is true, though two are listed: candidates were left unread; got ${show(t.r.moreSimilar)}`);
  const BAD = { zero: 0, half: 1.5, over: 1001, huge: 1e21 };
  for (const id of Object.keys(BAD)) {
    assert(out[id].threw && out[id].seen.length === 0, `wordCandidates ${BAD[id]} throws before it reads; got ${show({ threw: out[id].threw, reads: out[id].seen.length })}`);
  }
  const most = out.most;
  const mw = !most.threw && most.seen.find(isWordRead);
  assert(mw && /LIMIT 1001\b/.test(mw.cypher), `wordCandidates 1000, the most, is read with LIMIT 1001; got ${show(most.threw || (mw && mw.cypher))}`);
});

// ── the review's findings (review 75): tests for what the first suite left unheld ──
const entries = (r) => show(((r && r.similar) || []).map((x) => [x.names && x.names.singular, x.match, x.own]));

test('CC41 [AC5, AC6]: a whole-name match is kept when the word read leaves it out: bird with one word candidate, and of with no word read', async () => {
  needDecl();
  const { out, k } = await nearChild();
  const one = out.one;
  assert(!one.threw, `wordCandidates 1 answers; got ${one.threw}`);
  const w = one.seen.find(isWordRead);
  assert(w && /LIMIT 2\b/.test(w.cypher), `the word read holds LIMIT 2; got ${show(w && w.cypher)}`);
  // The one candidate read is the own bird box: no name, so the shortest, and its key sorts first. The bird is C8's.
  const got = one.r.similar.map((x) => [x.concept, x.match]);
  assert(show(got) === show([[k.bird, 'same-name'], [out.keys.birdBox, 'shares-word']]), `the same-name bird, from C8, then the one word candidate, bird box, whose names are in its tag alone; got ${entries(one.r)}`);
  assert(one.r.moreSimilar === true, `moreSimilar: candidates were left unread; got ${show(one.r.moreSimilar)}`);
  // A stop word sends no word read: what is listed comes from C8 alone.
  const of = await said('of');
  const e = listed(of, (await words()).k.of);
  assert(of.outcome === 'created' && e && e.match === 'same-slug' && e.own === false, `of lists the other author's header named of as same-slug; got ${summary(of)}`);
});

test('CC42 [AC3]: the asked plural\'s words count: vendre thing, with the plural sale things, lists sale', async () => {
  const { k } = await words();
  const d = await said('vendre');
  assert(d.outcome === 'created' && d.concept.names.plural === 'sale things', `vendre thing is made with its plural; got ${show(d.concept.names)}`);
  await shares('vendre', k.sale, 'sale, a word of the asked plural alone');
});

test('CC43 [AC5, AC6]: among the instance\'s own, the shorter name is read first: Pet is listed for pet dog though five own carpets come first by key', async () => {
  needDecl();
  const { out } = await nearChild();
  const p = out.petDog;
  assert(!p.threw, `pet dog answers; got ${p.threw}`);
  const w = p.seen.find(isWordRead);
  assert(w && /LIMIT 4\b/.test(w.cypher), `the word read holds LIMIT 4; got ${show(w && w.cypher)}`);
  // Pet holds pet in its node's name alone, with a capital, and is labelled ListHeader alone.
  const e = p.r.similar.find((x) => x.concept === out.keys.pet);
  assert(e && e.match === 'shares-word' && e.own === true, `the instance's own Pet is listed as shares-word; got ${entries(p.r)}`);
  assert(p.r.similar.length === 1 && p.r.moreSimilar === true, `Pet alone, the carpets confirmed by no word, and moreSimilar, since the read met its limit; got ${entries(p.r)} ${show(p.r.moreSimilar)}`);
});

test('CC44 [AC3, AC5, AC6]: a header with two names tags is one candidate; a read that fills its limit exactly leaves moreSimilar false; an equal plural is held; whole-name matches keep their address order; a plural of stop words matches nothing', async () => {
  needDecl();
  const { out } = await nearChild();
  for (const id of ['kettle', 'person', 'lamp', 'thisThing']) assert(!out[id].threw, `${id} answers; got ${out[id].threw}`);
  const kt = out.kettle.r;
  const kk = kt.similar.map((x) => x.concept).sort();
  assert(show(kk) === show([out.keys.copperKettle, out.keys.kettleDrum].sort()) && kt.moreSimilar === false, `kettle, two candidates for two: both listed, and moreSimilar false; got ${entries(kt)} ${show(kt.moreSimilar)}`);
  const h = out.person.r.similar.find((x) => x.concept === out.keys.human);
  assert(h && h.match === 'shares-word', `person, plural people, lists human, whose plural is people, as shares-word; got ${entries(out.person.r)}`);
  const lamp = out.lamp.r.similar.map((x) => [x.concept, x.match]);
  assert(show(lamp) === show([[out.keys.lampOther, 'same-name'], [out.keys.lampOwn, 'same-name']]), `lamp: two same-name lamps by address, the other author's first, as before the word match; got ${entries(out.lamp.r)}`);
  assert(!out.thisThing.r.similar.some((x) => x.concept === out.keys.thingamajig), `this thing doesn't list thingamajig through its plural, this, a stop word; got ${entries(out.thisThing.r)}`);
  for (const id of ['kettle', 'person', 'lamp', 'thisThing', 'petDog', 'one']) {
    assert(!out[id].r.similar.some((x) => x.concept === out.keys.emptyNames), `${id}: the header with an empty names value is never listed`);
  }
});

test('CC38 [AC5]: each concept once, under the first match: mice lists mouse once, as plural-swap', async () => {
  const { k } = await words();
  const mice = await said('mice');
  const m = (mice.similar || []).filter((x) => x.concept === k.mouse);
  assert(m.length === 1 && m[0].match === 'plural-swap', `mouse is listed once, as plural-swap; got ${summary(mice)}`);
  await shares('mice', (await said('trap2')).concept.conceptHeader, 'mice catcher');
  for (const [id] of WORD_ASKS) {
    const d = await said(id);
    const keys = (d.similar || []).map((x) => x.concept);
    assert(new Set(keys).size === keys.length, `${id}: no concept is listed twice; got ${summary(d)}`);
    assert((d.similar || []).every((x) => MATCHES.includes(x.match)), `${id}: every match is one of the four; got ${summary(d)}`);
    assert(!keys.includes(d.concept.conceptHeader), `${id}: the concept answered isn't in its own similar`);
  }
});

test('CC39 [AC5]: the order and the cap: bird lists the same-name bird, then its own bird bath, then eight other authors\' bird feeders by address', async () => {
  const { k } = await words();
  const bird = await said('bird');
  assert(bird.outcome === 'created' && bird.similar.length === 10 && bird.moreSimilar === true, `bird: ten entries, moreSimilar; got ${bird.similar.length} ${show(bird.moreSimilar)}`);
  const [first, second, ...rest] = bird.similar;
  assert(first.concept === k.bird && first.match === 'same-name' && first.slug === 'avian', `first, the instance's bird with the slug avian, same-name; got ${show(first)}`);
  assert(second.concept === k.birdBath && second.match === 'shares-word' && second.own === true, `second, bird bath, shares-word and own; got ${show(second)}`);
  const g = S.readState((await words()).file);
  const feeders = k.birdFeeders.map((key) => C.node(g, key).props.uuid).sort();
  assert(rest.every((x) => x.match === 'shares-word' && x.own === false) && show(rest.map((x) => x.address)) === show(feeders.slice(0, 8)), `then eight bird feeders, shares-word and others', in address order; got ${show(rest.map((x) => [x.address, x.match, x.own]))}`);
  for (const [id] of WORD_ASKS) {
    const d = await said(id);
    const at = (d.similar || []).map((x) => x.match === 'shares-word');
    assert(at.indexOf(true) < 0 || at.lastIndexOf(false) < at.indexOf(true), `${id}: every whole-name match comes before every shares-word entry; got ${summary(d)}`);
  }
  const widget = await ok('widget');
  assert(widget.similar.length === 10 && widget.similar.every((x) => x.match === 'same-slug'), `CC7's widget case still answers ten same-slug entries; got ${show(widget.similar.map((x) => x.match))}`);
});

test('CC40 [AC7, AC8]: the declaration says it, /docs and the list carry it, every answer fits it, and nothing else changes', async () => {
  needDecl();
  const { a } = await words();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'create-concept');
  assert(e, 'graph create-concept is listed');
  const schema = e.result.schema;
  const sim = schema.properties.similar;
  assert(show(sim.items.properties.match.enum) === show(MATCHES), `similar's match enum is the four, in the order they sort; got ${show(sim.items.properties.match.enum)}`);
  assert(sim.items.required.includes('firmware') && sim.items.properties.firmware && sim.items.properties.firmware.type === 'boolean', `similar's items require firmware, a boolean; got ${show(sim.items.required)}`);
  assert(schema.properties.concept.required.includes('firmware') && schema.properties.concept.properties.firmware.type === 'boolean', `concept requires firmware, a boolean; got ${show(schema.properties.concept.required)}`);
  for (const word of ['shares-word', 'pet dog', 'firmware']) assert(e.description.includes(word), `the description names ${word}`);
  assert(e.description.includes('Each entry, and `concept`, has `firmware`: whether it is firmware\'s own.'), 'the description says each entry, and concept, has firmware');
  const note = String(schema.properties.note.description);
  assert(note.includes('created') && note.includes('already-exists') && /firmware/.test(note), `note's description names both outcomes; got ${show(note)}`);
  assert(String(schema.properties.moreSimilar.description).includes('graph search'), `moreSimilar's description names graph search; got ${show(schema.properties.moreSimilar.description)}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    const d = p.post.responses['200'].content['application/json'].schema.properties.data;
    process.stdout.write('RESULT:' + JSON.stringify({ match: d.properties.similar.items.properties.match.enum, item: d.properties.similar.items.properties.firmware || null, concept: d.properties.concept.properties.firmware || null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('create-concept-docs75-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const docs = line ? JSON.parse(line) : null;
  assert(docs && show(docs.match) === show(MATCHES) && docs.item && docs.concept, `/docs carries the enum and both firmware properties; got ${line} ${(child.stderr || '').slice(-300)}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const [id] of WORD_ASKS) assert(valid(await said(id)), `${id}'s answer validates against the declared result; got ${show(valid.errors)}`);
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `create-concept` |'));
  assert(row && row.includes('shares a word') && row.includes('firmware\'s'), `the catalog's create-concept row says near matches include a concept that shares a word, and when a concept is firmware's; got ${show(row)}`);
  // AC8: the shared concept schema and the cap don't change; the create makes and records what it did; nothing is signed.
  const K = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  assert(!Object.prototype.hasOwnProperty.call(K.CONCEPT.properties, 'firmware') && !K.CONCEPT.required.includes('firmware') && K.MAX_SIMILAR === 10, 'K.CONCEPT has no firmware, and MAX_SIMILAR is 10');
  const pg = await said('pg');
  const made = changeOf(pg, 'concept-created');
  assert(made.length === 1 && made[0].nodes.length === 8 && made[0].count === 8, `property graph's entry is one concept-created naming eight nodes; got ${show(pg.change)}`);
  assert((await said('graph')).change === null, 'graph\'s change is null');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

test('CC45 [AC6]: each of the word read\'s three name terms finds what the others miss: goose by its names tag\'s singular alone, Pet by its node\'s name alone (CC43), mouse by its plural alone (CC30)', async () => {
  needDecl();
  const { out } = await nearChild();
  const g = out.gooseDown;
  assert(!g.threw, `goose down answers; got ${g.threw}`);
  const e = g.r.similar.find((x) => x.concept === out.keys.goose);
  assert(e && e.match === 'shares-word', `goose down lists goose, which has no name and whose plural is geese, as shares-word; got ${entries(g.r)}`);
});

// ── Story graph-operations-first-slice #127 (ADR 0127 Decision 2) ──
test('CC46 [127 AC1; ADR 0127 Decisions 1, 2]: coffee house\'s Properties Set is a set: labelled Set, one link from property\'s superset, holding its primary property and its three property nodes and nothing else (ADR 0132 Decision 3); its memberships, the answer\'s core nodes and the entry\'s as before; the repeat added nothing', async () => {
  const d = await ok('cc1');
  const { k } = await main();
  const g = await graph();
  const ps = d.concept.nodes.properties;
  const pp = d.concept.nodes.primaryProperty;
  const n = C.node(g, ps);
  assert(n && n.labels.includes('Set'), `the Properties Set carries the label Set; got ${show(n && n.labels)}`);
  const st = PSG.stateOf(g, d.concept.conceptHeader, k.supersets.property);
  assert(st.length === 1 && st[0].ps === ps, `one Properties Set, the answer's; got ${show(st)}`);
  assert(st[0].parentLinks === 1, `one IS_A_SUPERSET_OF from property's superset to it (Decision 1b); got ${st[0].parentLinks}`);
  assert(show(C.into(g, ps, 'IS_A_SUPERSET_OF')) === show([k.supersets.property]), `property's superset is its one parent set; got ${show(C.into(g, ps, 'IS_A_SUPERSET_OF'))}`);
  const held = [pp, ...d.properties.map((p) => p.property)].sort();
  assert(held.length === 4 && show([...C.out(g, ps, 'HAS_ELEMENT')].sort()) === show(held), `it holds the primary property and the three property nodes, and nothing else (Decision 1c, open question 2; ADR 0132 Decision 3); got ${show(C.out(g, ps, 'HAS_ELEMENT'))}`);
  assert(PSG.inLine(g, d.concept.conceptHeader, k.supersets.property), 'it is in line, as propertiesSetGraph.js reads Decision 1');
  assert(show(C.into(g, ps, 'HAS_ELEMENT')) === show([k.supersets['properties-set']]), `it is still an element of properties-set's superset alone; got ${show(C.into(g, ps, 'HAS_ELEMENT'))}`);
  assert(show(C.out(g, ps, 'IS_A_SUPERSET_OF')) === show([]), 'it has no child set');
  assert(Object.keys(d.concept.nodes).length === 8 && changeOf(d, 'concept-created')[0].count === 8, `the answer's nodes and the entry's stay the eight; got ${show(d.concept.nodes)}`);
  // The repeats of coffee house (again, variant) wrote nothing: still one link of each.
  assert(C.into(g, ps, 'IS_A_SUPERSET_OF').length === 1 && C.out(g, ps, 'HAS_ELEMENT').length === 4, 'the repeats added no second link');
});

test('CC47 [127; ADR 0127 Decision 2, 9]: create-concept\'s description says the Properties Set is a set under property\'s superset holding the concept\'s properties, the three it makes among them', () => {
  needDecl();
  delete require.cache[require.resolve(DECL)];
  const text = [].concat(require(DECL).description || []).join(' ');
  assert(/Properties Set/.test(text) && /property's superset/.test(text), `the description names the Properties Set and property's superset; got ${show(text).slice(0, 300)}`);
  const at = text.indexOf('Properties Set');
  assert(/holds|holding/.test(text.slice(at, at + 400)) && /set/.test(text.slice(at, at + 400)), `and says it is a set holding the concept's properties; got ${show(text.slice(at, at + 400))}`);
  assert(/three property nodes/.test(text.slice(at, at + 400)), `the three property nodes made with it among them (ADR 0132 Decision 3); got ${show(text.slice(at, at + 400))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
