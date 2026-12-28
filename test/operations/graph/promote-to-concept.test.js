'use strict';
/**
 * graph promote-to-concept: one of the instance's own elements becomes a concept, in place, in Neo4j alone. Its own suite,
 * found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/135-promote-an-element-to-a-concept.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0135-promote-an-element-in-place.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/135-promote-an-element-to-a-concept.test-plan.md, which
 *          also sets the names the ADR leaves open (its "Names the tests set")
 *
 * Stack-free: every run starts from the graph a firmware install makes and a real Tapestry LMDB in a temporary folder,
 * with the real refresh (test/helpers/wordPropertyFixtures.js). No Neo4j, relay, network or instance. The real operations
 * make the scene (scene(), below): "Holland Lop", an element of rabbit breed, in its set lap breeds, and of pet.
 *
 *   PR0  the scene is what the tests take it for: needs nothing of this story
 *   PR1  [AC1] the seven other core nodes and the property nodes are, field for field, those create-concept makes
 *   PR2  [AC1, D3] the node is a concept header: labels, kind, address, tags, JSON and links as create-concept's header
 *   PR3  [AC1] check-concept passes, the overall Graphical View's read has the concept, create-element makes one of it
 *   PR4  [AC1] plural and description left out are what create-concept would use
 *   PR5  [AC1] nothing is signed, published or read from a key, and no node has a letter
 *   PR6  [AC2] the same tapestryKey, name, tapestryValue, author, created_at and marked copy
 *   PR7  [AC2] every relationship it had is still there, with its properties; it is an element of the same concepts and
 *        sets, with the same fields, and fits them
 *   PR8  [AC2] tapestry:<key> still names it and is still allowed, in what was written before and in a new write
 *   PR9  [AC2, D5] text that named the old address names the new one, in JSON, tags and tapestryOwnSections; a node with
 *        a letter is said to differ from it; nothing holds the old address
 *   PR10 [AC3, D8] a dry run changes, records and refreshes nothing, and answers what the real call does
 *   PR11 [AC3] a failure partway keeps nothing
 *   PR12 [AC3, D9] one change entry: the node as it was and became, each node made, each address followed; history has it
 *   PR13 [AC3, D6] again: already-concept, with what differs, and nothing changed, recorded or refreshed
 *   PR14 [AC4, D6] each refusal, its code, and that nothing changed; a dry run gives the same one
 *   PR15 [AC4] firmware's node is refused whatever the firmware safety switch says
 *   PR16 [AC4] a key already held names its holder
 *   PR17 [D6] a node that didn't fit one of its concepts before is promoted, and the answer says it doesn't fit
 *   PR18 [D5] each text that can't safely follow the address is refused named-by-address, naming its node
 *   PR19 [AC5, D10] the Tapestry LMDB holds what the graph has: the node, the nodes made, the nodes readdressed, its sets
 *   PR20 [AC5] a store write that fails leaves the promotion standing, and its node named once
 *   PR21 [AC1] owner and admins may; a stranger and a visitor may not; the owner's protected concepts hold
 *   PR22 [D7] the concept lock comes first, then the node, then its concepts' headers; what another call committed
 *        while this one waited is what it reads
 *   PR23 [D4] a later rename moves the node's name, whose case differs from its concept's
 *   PR24 [D2] what create-concept makes is unchanged, and it answers already-exists for a promoted concept
 *   PR25 [D1] the declaration: inputs, outcomes, refusals; each answer fits it; the command answers as the route does;
 *        the catalog and the CLI skill have it
 *   PR26 [D5] a longer address that only starts with the old one is left alone
 *   PR27 [AC2, D7] what another call saves to a node that names the address, while the promotion runs, is kept
 *   PR28 [AC2, D5] an address right after a line break, a tab or another escape is seen
 *   PR29 [AC2, D5] the node's own tapestryOwnSections follows its address, or is refused
 *   PR30 [AC2, D6] a node that fits word but for the graphContext it waits for, and would not after, is refused
 *
 * EXPECTED before the story is built: PR0 passes, and every other test fails saying the operation doesn't exist.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const W = require('../../helpers/wordPropertyFixtures');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, assert, show } = S;
const { TA, post, get } = W;
const { test, run } = S.makeSuite('operations: graph promote-to-concept (story graph-operations-first-slice #135)');
const ADR = 'ADR graph-operations-first-slice/0135';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/promote-to-concept.js');
const OP = 'promote-to-concept';
const FIELDS = ['name', 'slug', 'description'];
const ROLES = ['conceptHeader', 'superset', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph'];
const OTHER = 'e'.repeat(64);
const NOBODY = '00000000-0000-4000-8000-000000000000';
const DESCRIPTION = 'A small rabbit with lop ears.';
const GIVEN = { plural: 'Holland Lops', description: DESCRIPTION };
const NEW_ADDRESS = `39998:${TA}:holland-lop`;

const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn)); };
const sorted = (xs) => [...xs].sort();
const need = () => assert(fs.existsSync(DECL), `graph ${OP} doesn't exist yet: ${path.relative(ROOT, DECL)} is not there (${ADR} Decision 1)`);
/** A test of the operation: it says first, in plain words, when the operation isn't there. */
const op = (name, fn) => test(name, async () => { need(); return fn(); });
const promote = (id, node, extra = {}, caller = 'owner') => post(id, OP, { node, ...extra }, caller);

// ── reading a graph ──
const byKey = W.nodeByKey;
const isTag = (n) => n.labels.includes('NostrEventTag');
const tagNodes = (state, key) => W.relsOf(state, { type: 'HAS_TAG', from: key }).map((r) => r.toNode);
const tagsOf = (state, key) => tagNodes(state, key).map((n) => n.props);
const tagOf = (state, key, type) => tagsOf(state, key).filter((t) => t.type === type).map((t) => t.value);
const into = (state, key, type) => sorted(W.relsOf(state, { type, to: key }).map((r) => r.fromNode.props.tapestryKey));
const outOf = (state, key, type) => sorted(W.relsOf(state, { type, from: key }).map((r) => r.toNode.props.tapestryKey));
const text = (state) => W.graphOf(state, { stamps: false });
const uuidOf = (state, key) => byKey(state, key).props.uuid;
const keyAt = (state, uuid) => { const n = state.nodes.find((x) => x.props.uuid === uuid && !isTag(x)); assert(n, `the scene has a node at ${uuid}`); return n.props.tapestryKey; };
/** Every relationship of a node but its tags', as text: type, way, the other node's key, and the relationship's properties. */
function linksOf(state, key) {
  const me = byKey(state, key).eid;
  const keyOf = new Map(state.nodes.map((n) => [n.eid, n.props.tapestryKey]));
  return sorted(state.rels.filter((r) => r.type !== 'HAS_TAG' && (r.from === me || r.to === me))
    .map((r) => `${r.type} ${r.from === me ? 'to' : 'from'} ${keyOf.get(r.from === me ? r.to : r.from)} ${show(r.props || {})}`));
}
/** The places that hold `value` whole or inside a longer text: any property of any node but the change entries'. */
function holding(state, value) {
  const out = [];
  for (const n of state.nodes) {
    if (n.labels.includes('GraphChange')) continue;
    for (const [p, v] of Object.entries(n.props)) if (typeof v === 'string' && v.includes(value)) out.push(`${n.labels.join(':')} ${p}`);
  }
  return out;
}

// ── changing a graph by hand, for what no operation makes ──
const setJson = (state, key, value) => { const t = tagNodes(state, key).find((n) => n.props.type === 'json'); t.props.value = typeof value === 'string' ? value : JSON.stringify(value); };
const editJson = (state, key, fn) => { const j = W.jsonOf(state, key); setJson(state, key, fn(j) || j); };
const addNode = (state, labels, props) => { const n = { eid: state.nextEid++, labels: [...labels, 'TapestryNode'], props: { tapestryKey: crypto.randomUUID(), ...props } }; state.nodes.push(n); return n; };
/** A relationship by hand, in the shape the graph holds the others. */
const addRel = (state, from, type, to, props = {}) => {
  const like = state.rels[0];
  const r = { ...W.copy(like), type, from: byKey(state, from).eid, to: byKey(state, to).eid, props };
  if ('eid' in like) r.eid = state.nextEid++;
  if ('id' in like) r.id = state.nextEid++;
  state.rels.push(r);
};
const addTag = (state, key, type, value) => {
  const t = addNode(state, ['NostrEventTag'], { type, value });
  addRel(state, key, 'HAS_TAG', t.props.tapestryKey);
};
const giveLetter = (state, key) => { const n = byKey(state, key); n.props.id = crypto.createHash('sha256').update(key).digest('hex'); n.labels = [...new Set([...n.labels, 'NostrEvent'])]; };
const giveAuthor = (state, key, author) => { const n = byKey(state, key); n.props.uuid = n.props.uuid.replace(TA, author); n.props.pubkey = author; };

// ── the scene ──
/** Elements of rabbit breed the refusals use, one each, so one graph holds every case. */
const REFUSED = ['Not Ours', 'Published', 'Reduced', 'In No Concept', 'Bad Name', 'Angora Wool', 'Broken Json', 'Headed Already', 'Is A Person', 'Named By Another', 'Named In Prose', 'Named In Store', 'Named In Broken'];
const HOLDERS = ['Holder Other', 'Holder Prose', 'Holder Store', 'Holder Broken'];
/** What the scene's operations make: { where, k, state }; k, a tapestryKey by name, and k.of, each concept's own nodes. */
const scene = once(async () => {
  const where = W.start({ label: 'promote-scene-' });
  const k = { of: {} };
  const a = W.run(where, [
    ...['rabbit breed', 'rabbit', 'pet', 'strict', 'angora wool'].map((name) => post(name, 'create-concept', { name })),
  ]);
  for (const name of ['rabbit breed', 'rabbit', 'pet', 'strict', 'angora wool']) k.of[name] = a.data(name).concept.nodes;
  const breed = k.of['rabbit breed'];
  const b = W.run(where, [
    post('set', 'create-set', { name: 'lap breeds', parent: breed.superset }),
    post('field', 'add-property', { concept: k.of.rabbit.conceptHeader, name: 'breed', type: 'string' }),
    post('mark', 'mark-field', { concept: breed.conceptHeader, field: 'description' }),
  ]);
  k.set = b.data('set').set.tapestryKey;
  k.breedField = b.data('field').property.property;
  b.data('mark');
  const el = (concept, name, extra = {}) => post(name, 'create-element', { concept: k.of[concept].conceptHeader, name, ...extra });
  const c = W.run(where, [
    post('link', 'enumerate', { property: k.breedField, source: breed.conceptHeader }),
    el('rabbit breed', 'Holland Lop', { set: k.set, fields: { description: 'small, with lop ears' } }),
    el('rabbit breed', 'Dutch'), el('rabbit breed', 'Lettered'), el('pet', 'Mopsy'), el('rabbit breed', 'Tan'), el('strict', 'Slim'), el('strict', 'Loose'),
    ...[...REFUSED, ...HOLDERS].map((name) => el('rabbit breed', name)),
  ]);
  c.data('link');
  for (const name of ['Holland Lop', 'Dutch', 'Lettered', 'Mopsy', 'Tan', 'Slim', 'Loose', ...REFUSED, ...HOLDERS]) k[name] = c.data(name).element.tapestryKey;
  const d = W.run(where, [
    post('pet', 'add-to-concept', { node: k['Holland Lop'], concept: k.of.pet.conceptHeader, fields: { name: 'Holland Lop', slug: 'holland-lop', description: 'kept indoors' } }),
    post('Clover', 'create-element', { concept: k.of.rabbit.conceptHeader, name: 'Clover', fields: { breed: `tapestry:${k['Holland Lop']}` } }),
  ]);
  d.data('pet');
  k.Clover = d.data('Clover').element.tapestryKey;

  // What no operation makes: text that holds the address, a letter, a plain relationship, and a schema that counts wordTypes.
  const state = W.stateOf(where);
  const lop = k['Holland Lop'];
  k.lopAddress = uuidOf(state, lop);
  editJson(state, k.Dutch, (j) => { j.rabbitBreed.kin = [{ slug: 'holland-lop', uuid: k.lopAddress }]; });
  addTag(state, k.Dutch, 'kin', k.lopAddress);
  editJson(state, k.Lettered, (j) => { j.rabbitBreed.kin = k.lopAddress; });
  byKey(state, k.Lettered).props.tapestryOwnSections = JSON.stringify({ rabbitBreed: { kin: k.lopAddress } });
  giveLetter(state, k.Lettered);
  addRel(state, lop, 'IS_KIN_TO', k.Dutch, { since: 1965 });
  addRel(state, k.Dutch, 'IS_KIN_TO', lop, { since: 1964 });
  editJson(state, k.of.strict.jsonSchema, (j) => { j.jsonSchema.properties.word = { type: 'object', properties: { wordTypes: { type: 'array', maxItems: 2 } } }; });
  editJson(state, k.Loose, (j) => { j.word.wordTypes = [...j.word.wordTypes, 'loose', 'looser']; });
  const CG = require('../../helpers/cypherGraphFake');
  CG.writeState(where.file, { ...state, log: [], failures: {} });
  return { where, k, state: W.stateOf(where), breed, lop };
});
const from = async (label, more = {}) => W.start({ from: (await scene()).where, label: `promote-${label}-`, ...more });

/** Holland Lop promoted with a plural and a description: the run most tests read. */
const main = once(async () => {
  const s = await scene();
  const where = await from('main');
  const r = W.run(where, [promote('go', s.lop, GIVEN)], { spy: true });
  const d = r.data('go');
  return { ...s, where, r, d, before: s.state, after: r.state(), store: r.store() };
});
/** The same concept made by create-concept in the same scene, to compare with. */
const twin = once(async () => {
  const where = await from('twin');
  const r = W.run(where, [post('made', 'create-concept', { name: 'Holland Lop', ...GIVEN })]);
  return { d: r.data('made'), state: r.state() };
});

/** A node whole, with nothing of its own identity: labels, properties, tags and links, each other node by its address. */
function whole(state, key) {
  const n = byKey(state, key);
  const { tapestryKey, created_at, tapestryJsonUpdatedAt, ...props } = n.props;
  const at = new Map(state.nodes.map((m) => [m.eid, m.props.uuid]));
  return {
    labels: sorted(n.labels),
    props: Object.fromEntries(Object.entries(props).sort()),
    tags: sorted(tagsOf(state, key).map((t) => show([t.type, t.value]))),
    links: sorted(state.rels.filter((q) => q.type !== 'HAS_TAG' && (q.from === n.eid || q.to === n.eid)).map((q) => `${q.type} ${q.from === n.eid ? 'to' : 'from'} ${at.get(q.from === n.eid ? q.to : q.from)}`)),
  };
}
const propertyNodes = (id, state, d) => {
  const got = W.childrenOf(state, d.concept.nodes.primaryProperty);
  assert(show(sorted(Object.keys(got))) === show(sorted(FIELDS)), `${id}: a property node each for name, slug and description; got ${show(Object.keys(got))}`);
  return got;
};

test("PR0: the scene holds an element in a set and two concepts, a field that names it, text that holds its address, and a node each refusal needs", async () => {
  const { state, k, lop, breed } = await scene();
  assert(show(sorted(byKey(state, lop).labels)) === show(['ListItem', 'TapestryNode']) && byKey(state, lop).props.name === 'Holland Lop', `Holland Lop is a plain element that keeps its case; got ${show(byKey(state, lop))}`);
  assert(/^39999:/.test(k.lopAddress) && byKey(state, lop).props.rabbitBreed_description === 'small, with lop ears', 'at a 39999 address, with its marked field copied onto it');
  assert(show(into(state, lop, 'HAS_ELEMENT')) === show(sorted([k.set, k.of.pet.superset])), `directly in lap breeds and pet's superset; got ${show(into(state, lop, 'HAS_ELEMENT'))}`);
  const holders = state.nodes.filter((n) => n.eid !== byKey(state, lop).eid && Object.values(n.props).some((v) => typeof v === 'string' && v.includes(k.lopAddress)));
  assert(holders.length >= 4, `Dutch's JSON and tag, Lettered's JSON and tapestryOwnSections hold its address; got ${holders.length}`);
  const r = W.run(await from('zero'), [
    get('strict', 'list-misfits', { concept: k.of.strict.conceptHeader, pov: 'everyone' }),
    get('rabbit', 'list-misfits', { concept: k.of.rabbit.conceptHeader, pov: 'everyone' }),
    get('breed', 'list-elements', { concept: breed.conceptHeader, pov: 'everyone', limit: 200 }),
  ]);
  assert(show(r.data('strict').elements.map((e) => e.tapestryKey)) === show([k.Loose]), `Loose doesn't fit strict, and Slim does; got ${show(r.data('strict')).slice(0, 500)}`);
  assert(r.data('rabbit').judged === 1 && r.data('rabbit').misfits === 0, 'Clover, whose breed names Holland Lop, fits rabbit');
  assert(r.data('breed').elements.some((e) => e.tapestryKey === lop), 'Holland Lop is listed as a rabbit breed');
  const { cases, state: refusing } = await refusals();
  for (const [name, node] of cases) assert((node === NOBODY) === !byKey(refusing, node), `the graph the refusals run on has ${name}`);
  const t = await twin();
  assert(t.d.outcome === 'created' && whole(t.state, t.d.concept.conceptHeader).props.uuid === NEW_ADDRESS && show(sorted(Object.keys(propertyNodes('PR0', t.state, t.d)))) === show(sorted(FIELDS)), 'create-concept makes the same concept beside the element, to compare with');
});

op('PR1 [AC1]: its other core nodes and property nodes are, field for field, the ones create-concept makes', async () => {
  const { d, after, lop } = await main();
  const t = await twin();
  assert(d.outcome === 'promoted' && show(Object.keys(d.concept.nodes)) === show(ROLES) && d.concept.nodes.conceptHeader === lop, `PR1: promoted, with the eight nodes, the header the element's own; got ${show(d).slice(0, 500)}`);
  const mine = propertyNodes('PR1', after, d);
  const theirs = propertyNodes('PR1 (create-concept)', t.state, t.d);
  const pairs = [...ROLES.slice(1).map((r) => [r, d.concept.nodes[r], t.d.concept.nodes[r]]), ...FIELDS.map((f) => [f, mine[f], theirs[f]])];
  for (const [name, a, b] of pairs) {
    const [x, y] = [whole(after, a), whole(t.state, b)];
    for (const part of Object.keys(y)) assert(show(x[part]) === show(y[part]), `PR1 ${name}, its ${part} (${ADR} Decision 2): got ${show(x[part]).slice(0, 700)}, where create-concept makes ${show(y[part]).slice(0, 700)}`);
  }
  const made = after.nodes.filter((n) => !isTag(n) && !n.labels.includes('GraphChange')).length - (await scene()).state.nodes.filter((n) => !isTag(n) && !n.labels.includes('GraphChange')).length;
  assert(made === 10, `PR1: ten nodes are made, seven core and three property nodes, and no second header; got ${made}`);
});

op("PR2 [AC1, Decision 3]: the node's labels, kind, address, tags, JSON and links are a concept header's, beside what it had", async () => {
  const { d, before, after, lop, k } = await main();
  const t = await twin();
  const n = byKey(after, lop);
  const theirs = t.d.concept.conceptHeader;
  assert(show(sorted(n.labels)) === show(sorted(byKey(t.state, theirs).labels)), `PR2: labelled as create-concept labels a header, and ListItem no more; got ${show(n.labels)}`);
  assert(n.props.kind === 39998 && n.props.uuid === NEW_ADDRESS && uuidOf(t.state, theirs) === NEW_ADDRESS, `PR2: kind 39998, at create-concept's address; got ${n.props.kind} ${n.props.uuid}`);
  assert(d.concept.address === NEW_ADDRESS && d.addressWas === k.lopAddress, `PR2: the answer gives the address now and before; got ${show([d.concept.address, d.addressWas])}`);
  for (const type of ['d', 'names', 'slug', 'concept-graph', 'description', 'name']) {
    const tuples = (s, key) => show(tagsOf(s, key).filter((x) => x.type === type).map(({ tapestryKey, uuid, ...x }) => Object.fromEntries(Object.entries(x).sort())));
    assert(tuples(after, lop) === tuples(t.state, theirs), `PR2: its ${type} tag is what create-concept's header has; got ${tuples(after, lop)}, not ${tuples(t.state, theirs)}`);
  }
  for (const type of ['z', 'n']) assert(show(sorted(tagOf(before, lop, type))) === show(sorted(tagOf(after, lop, type).filter((v) => tagOf(before, lop, type).includes(v)))), `PR2: its ${type} tags, which say its memberships, stay; got ${show(tagOf(after, lop, type))}`);
  assert(tagOf(after, lop, 'json').length === 1, 'PR2: one json tag');
  const [was, now, header] = [W.jsonOf(before, lop), W.jsonOf(after, lop), W.jsonOf(t.state, theirs)];
  assert(W.same(now.conceptHeader, header.conceptHeader), `PR2: its conceptHeader section is what create-concept writes; got ${show(now.conceptHeader)}`);
  for (const f of ['slug', 'name', 'title']) assert(now.word[f] === header.word[f], `PR2: word.${f} is a header's; got ${show(now.word[f])}`);
  assert(show(now.word.wordTypes) === show(['word', 'conceptHeader', ...was.word.wordTypes.filter((x) => x !== 'word')]), `PR2: wordTypes keeps each and gains conceptHeader after word; got ${show(now.word.wordTypes)}`);
  for (const f of Object.keys(was.word).filter((x) => !['slug', 'name', 'title', 'wordTypes'].includes(x))) assert(W.same(now.word[f], was.word[f]), `PR2: word.${f} stays`);
  const links = linksOf(after, lop).map((l) => l.split(' ').slice(0, 2).join(' '));
  for (const l of whole(t.state, theirs).links) assert(whole(after, lop).links.includes(l), `PR2: it has the header's link "${l}"; got ${show(links)}`);
});

op('PR3 [AC1]: check-concept passes, the overall Graphical View has it, and create-element makes an element of it', async () => {
  const { where, lop, d } = await main();
  const w = W.start({ from: where, label: 'promote-use-' });
  const r = W.run(w, [
    get('check', 'check-concept', { concept: lop }), get('describe', 'describe-concept', { concept: lop }), get('view', 'concept-integration', { pov: 'everyone' }),
    post('made', 'create-element', { concept: lop, name: 'Thumper' }), get('list', 'list-elements', { concept: lop, pov: 'everyone' }),
    get('again', 'check-concept', { concept: lop }),
  ]);
  for (const id of ['check', 'again']) assert(r.data(id).answer.outcome === 'passes', `PR3: check-concept passes; got ${show(r.data(id)).slice(0, 1200)}`);
  assert(r.data('describe').treeInLine === true && show(r.data('describe').problems) === '[]', `PR3: describe-concept finds nothing wrong; got ${show(r.data('describe').problems)}`);
  assert(r.data('view').concepts.some((c) => c.tapestryKey === lop), 'PR3: the read the overall Graphical View draws from has it');
  assert(r.data('made').outcome === 'created' && r.data('made').element.concept === lop, `PR3: Thumper is a Holland Lop; got ${show(r.data('made')).slice(0, 400)}`);
  assert(show(r.data('list').elements.map((e) => e.name)) === show(['Thumper']), `PR3: its one element; got ${show(r.data('list').elements.map((e) => e.name))}`);
  assert(show(d.concept.names) === show({ singular: 'holland lop', plural: 'holland lops' }) && d.concept.key === 'hollandLop' && d.concept.slug === 'holland-lop' && d.concept.description === DESCRIPTION && d.concept.hasLetter === false, `PR3: the answer's concept, as create-concept answers it; got ${show(d.concept)}`);
});

op('PR4 [AC1]: left out, the plural and the description are the ones create-concept would use', async () => {
  const { k, state } = await scene();
  const r = W.run(await from('defaults'), [promote('go', k.Tan)]);
  const t = W.run(await from('defaults-twin'), [post('made', 'create-concept', { name: 'Tan' })]);
  const pick = (d) => show([d.concept.names, d.concept.slug, d.concept.key, d.concept.description, d.concept.address]);
  assert(pick(r.data('go')) === pick(t.data('made')), `PR4: got ${pick(r.data('go'))}, where create-concept answers ${pick(t.data('made'))}`);
  assert(show(tagOf(r.state(), k.Tan, 'description')) === show(tagOf(t.state(), t.data('made').concept.conceptHeader, 'description')), `PR4: and the same description tag, or none; got ${show(tagOf(r.state(), k.Tan, 'description'))}`);
  assert(byKey(state, k.Tan).props.name === byKey(r.state(), k.Tan).props.name, 'PR4: its name stays');
});

op('PR5 [AC1]: nothing is signed or sent, and no node made has a letter', async () => {
  const { r, d, before, after, lop } = await main();
  assert(d.outcome === 'promoted', 'PR5: the path under test ran');
  assert(Array.isArray(r.spy) && r.spy.length === 0, `PR5: nothing signs, publishes or reads a key; the spy saw ${show(r.spy)}`);
  const letters = (s) => s.nodes.filter((n) => n.labels.includes('NostrEvent') || (n.props.id !== undefined && !isTag(n) && !n.labels.includes('GraphChange'))).length;
  assert(letters(after) === letters(before) && byKey(after, lop).props.id === undefined, `PR5: no letter more than before; got ${letters(after)}, not ${letters(before)}`);
  assert(d.concept.hasLetter === false, 'PR5: and the answer says so');
});

op('PR6 [AC2, Decision 4]: it has the same tapestryKey, name in its own case, author, created_at and marked field', async () => {
  const { before, after, lop } = await main();
  const [was, now] = [byKey(before, lop), byKey(after, lop)];
  assert(now && now.eid === was.eid, 'PR6: the very node, not a copy of it');
  for (const p of ['tapestryKey', 'name', 'tapestryValue', 'pubkey', 'created_at', 'rabbitBreed_description']) assert(now.props[p] === was.props[p], `PR6: ${p} stays ${show(was.props[p])}; got ${show(now.props[p])}`);
  assert(after.nodes.filter((n) => n.props.tapestryKey === lop).length === 1, 'PR6: one node has the key');
});

op('PR7 [AC2]: every relationship it had is still there, and it is an element as before, with the same fields', async () => {
  const { d, before, after, lop, k, breed, where } = await main();
  const lost = linksOf(before, lop).filter((l) => !linksOf(after, lop).includes(l));
  assert(lost.length === 0, `PR7: none is lost or changed; lost ${show(lost)}`);
  assert(linksOf(before, lop).some((l) => l.includes('1965')) && linksOf(before, lop).some((l) => l.includes('1964')), 'PR7: the path under test ran: a plain relationship went each way');
  const [was, now] = [W.jsonOf(before, lop), W.jsonOf(after, lop)];
  for (const section of ['rabbitBreed', 'pet']) assert(was[section] && W.same(now[section], was[section]), `PR7: its ${section} fields stay; got ${show(now[section])}`);
  const r = W.run(where, [
    get('breed', 'list-elements', { concept: breed.conceptHeader, pov: 'everyone', limit: 200 }), get('set', 'list-elements', { set: k.set, pov: 'everyone' }), get('pet', 'list-elements', { concept: k.of.pet.conceptHeader, pov: 'everyone' }),
    get('m-breed', 'list-misfits', { concept: breed.conceptHeader, pov: 'everyone' }), get('m-pet', 'list-misfits', { concept: k.of.pet.conceptHeader, pov: 'everyone' }),
  ]);
  for (const id of ['breed', 'set', 'pet']) assert(r.data(id).elements.some((e) => e.tapestryKey === lop && e.name === 'Holland Lop'), `PR7: list-elements still lists it (${id}); got ${show(r.data(id).elements.map((e) => e.name))}`);
  for (const id of ['m-breed', 'm-pet']) assert(!r.data(id).elements.some((e) => e.tapestryKey === lop), `PR7: and it fits (${id})`);
  const mine = Object.fromEntries((d.concepts || []).map((c) => [c.concept, c.fits]));
  for (const c of [breed.conceptHeader, k.of.pet.conceptHeader]) assert(mine[c] === true, `PR7: the answer lists the concept and that it fits; got ${show(d.concepts)}`);
});

op('PR8 [AC2]: tapestry:<its key> still names it and is still allowed, in an old value and in a new one', async () => {
  const { before, after, lop, k, where } = await main();
  assert(W.same(W.jsonOf(after, k.Clover), W.jsonOf(before, k.Clover)) && W.jsonOf(after, k.Clover).rabbit.breed === `tapestry:${lop}`, "PR8: Clover's breed is as it was");
  const w = W.start({ from: where, label: 'promote-value-' });
  const r = W.run(w, [
    get('fits', 'list-misfits', { concept: k.of.rabbit.conceptHeader, pov: 'everyone' }),
    post('same', 'update-node', { node: k.Clover, description: 'sleeps a lot' }),
    post('new', 'create-element', { concept: k.of.rabbit.conceptHeader, name: 'Bramble', fields: { breed: `tapestry:${lop}` } }),
    post('bad', 'create-element', { concept: k.of.rabbit.conceptHeader, name: 'Nettle', fields: { breed: `tapestry:${k.Clover}` } }),
  ]);
  assert(r.data('fits').judged === 1 && r.data('fits').misfits === 0, `PR8: Clover fits rabbit; got ${show(r.data('fits'))}`);
  assert(r.data('new').outcome === 'created', 'PR8: and a new rabbit may name it');
  assert(r.req('bad').status >= 400, `PR8: the check still runs: a value that names no breed is refused; got ${r.req('bad').status}`);
  assert(r.data('same').outcome === 'updated', `PR8: Clover can still be changed; got ${show(r.data('same')).slice(0, 300)}`);
});

op('PR9 [AC2, Decision 5]: what named its old address names the new one, and a node with a letter is said to differ from it', async () => {
  const { d, before, after, k } = await main();
  assert(W.same(W.jsonOf(after, k.Dutch).rabbitBreed.kin, [{ slug: 'holland-lop', uuid: NEW_ADDRESS }]), `PR9: Dutch's JSON follows; got ${show(W.jsonOf(after, k.Dutch).rabbitBreed)}`);
  assert(show(tagOf(after, k.Dutch, 'kin')) === show([NEW_ADDRESS]), `PR9: and its tag; got ${show(tagOf(after, k.Dutch, 'kin'))}`);
  assert(W.jsonOf(after, k.Lettered).rabbitBreed.kin === NEW_ADDRESS && JSON.parse(byKey(after, k.Lettered).props.tapestryOwnSections).rabbitBreed.kin === NEW_ADDRESS, `PR9: Lettered's JSON and the sections kept beside it follow; got ${show(byKey(after, k.Lettered).props.tapestryOwnSections)}`);
  assert(byKey(after, k.Lettered).props.id === byKey(before, k.Lettered).props.id, 'PR9: its letter is as it was');
  assert(show(holding(after, k.lopAddress)) === '[]', `PR9: nothing in the graph holds the old address but the change entry; got ${show(holding(after, k.lopAddress))}`);
  const listed = Object.fromEntries((d.readdressed || []).map((n) => [n.tapestryKey, n.letterOutOfDate]));
  assert(show(sorted(Object.keys(listed))) === show(sorted([k.Dutch, k.Lettered])), `PR9: readdressed names the two, and no other; got ${show(d.readdressed)}`);
  assert(listed[k.Dutch] === false && listed[k.Lettered] === true, `PR9: and which now differs from its letter; got ${show(d.readdressed)}`);
});

op('PR10 [AC3, Decision 8]: a dry run changes, records and refreshes nothing, and answers what the real call does', async () => {
  const { lop, state } = await scene();
  const { d } = await main();
  const w = await from('dry');
  const storeWas = show(W.dumpStore(w.dir));
  const r = W.run(w, [promote('dry', lop, { ...GIVEN, dryRun: true })]);
  const x = r.data('dry');
  assert(x.outcome === 'would-promote' && x.change === null, `PR10: would-promote, with no change entry; got ${show([x.outcome, x.change])}`);
  assert(text(r.state()) === text(state) && show(r.store()) === storeWas && r.puts.length === 0, 'PR10: the graph and the Tapestry LMDB are as they were');
  assert(ROLES.every((role) => x.concept.nodes[role] === (role === 'conceptHeader' ? lop : null)) && x.properties.every((p) => p.property === null), `PR10: it gives no key of a node that wasn't kept; got ${show([x.concept.nodes, x.properties])}`);
  const strip = (y) => show({ concept: { ...y.concept, nodes: null }, properties: y.properties.map(({ property, ...p }) => p), concepts: y.concepts, addressWas: y.addressWas, readdressed: y.readdressed });
  assert(strip(x) === strip(d), `PR10: all else is the real call's answer; got ${strip(x).slice(0, 900)}, not ${strip(d).slice(0, 900)}`);
  assert(x.cacheOutOfDate === false && show(x.cacheNotRebuilt) === '[]', 'PR10: and nothing is behind');
});

for (const what of ['a property node', 'the change entry']) {
  op(`PR11 [AC3]: a failure while it writes ${what} keeps nothing`, async () => {
    const { lop, state } = await scene();
    const { d, after } = await main();
    const at = what === 'the change entry' ? `graph ${OP}` : uuidOf(after, propertyNodes('PR11', after, d).slug);
    const w = await from('fails');
    fs.writeFileSync(w.file, JSON.stringify({ ...W.stateOf(w), failures: { failWrite: [{ match: at, code: 'Neo.TransientError.General.OutOfMemoryError', message: 'the test failed this write', times: 20 }] } }));
    const storeWas = show(W.dumpStore(w.dir));
    const r = W.run(w, [promote('go', lop, GIVEN)]);
    const x = r.req('go');
    assert(x.status === 500 && x.body.success === false, `PR11: the call fails; got ${x.status} ${show(x.body).slice(0, 300)}`);
    const calls = (r.state().log || []).map((e) => e.call);
    assert(calls.includes('rollback') && !calls.includes('commit'), 'PR11: the path under test ran: the transaction rolled back');
    assert(text(r.state()) === text(state), 'PR11: the graph is as it was: the node an element, no node made, no entry');
    assert(show(r.store()) === storeWas, 'PR11: and so is the Tapestry LMDB');
  });
}

op('PR12 [AC3, Decision 9]: one change entry holds the node as it was and became, each node made and each address followed', async () => {
  const { d, before, after, lop, k, where } = await main();
  assert(W.entries(after).length === W.entries(before).length + 1, 'PR12: one entry in all');
  const cs = d.change.changes;
  assert(show(cs.map((c) => c.change)) === show(['element-promoted', 'concept-created', 'property-added', 'property-added', 'property-added', 'address-followed', 'address-followed']), `PR12: in the ADR's order; got ${show(cs.map((c) => c.change))}`);
  const [p] = cs;
  assert(p.node === lop && show(sorted(p.was.labels)) === show(sorted(byKey(before, lop).labels)) && show(sorted(p.now.labels)) === show(sorted(byKey(after, lop).labels)), `PR12: element-promoted names the node, with its labels before and after; got ${show(p).slice(0, 700)}`);
  for (const [side, s] of [['was', before], ['now', after]]) {
    for (const q of ['uuid', 'kind', 'name', 'pubkey', 'created_at', 'rabbitBreed_description']) assert(p[side].properties[q] === byKey(s, lop).props[q], `PR12: ${side}.properties.${q}; got ${show(p[side].properties)}`);
    const tags = (xs) => show(sorted(xs.map((t) => show([t.type, t.value]))));
    assert(tags(p[side].tags) === tags(tagsOf(s, lop)), `PR12: ${side}.tags are its tags, whole; got ${show(p[side].tags).slice(0, 700)}`);
  }
  assert(show(cs[1].nodes) === show(ROLES.map((r) => d.concept.nodes[r])) && cs[1].concept === lop, `PR12: concept-created names the eight; got ${show(cs[1])}`);
  assert(show(sorted(cs.slice(2, 5).map((c) => c.node))) === show(sorted(Object.values(propertyNodes('PR12', after, d)))), 'PR12: and each property node');
  assert(show(sorted(cs.slice(5).map((c) => c.node))) === show(sorted([k.Dutch, k.Lettered])) && cs.slice(5).every((c) => show(c.was).includes(k.lopAddress) && show(c.now).includes(NEW_ADDRESS) && !show(c.now).includes(k.lopAddress)), `PR12: address-followed holds each node's text before and after; got ${show(cs.slice(5)).slice(0, 900)}`);
  const seek = [lop, d.concept.nodes.superset, d.properties[0].property, k.Dutch];
  const r = W.run(where, seek.map((node, i) => get(`h${i}`, 'history', { node })));
  seek.forEach((node, i) => assert(r.data(`h${i}`).entries.some((e) => e.key === d.change.key), `PR12: graph history finds it by ${W.nameOf(after, node)}`));
});

op('PR13 [AC3, Decision 6]: the same call again answers already-concept, and changes, records and refreshes nothing', async () => {
  const { where, lop, after, k } = await main();
  const w = W.start({ from: where, label: 'promote-again-' });
  const r = W.run(w, [
    promote('same', lop, GIVEN), promote('bare', lop), promote('dry', lop, { dryRun: true }), promote('differs', lop, { plural: 'lops of holland', description: 'another' }),
    promote('made', k.of.pet.conceptHeader),
  ], { real: false });
  for (const id of ['same', 'bare', 'dry', 'differs', 'made']) {
    const x = r.data(id);
    assert(x.outcome === 'already-concept' && x.change === null && x.concept.conceptHeader === (id === 'made' ? k.of.pet.conceptHeader : lop), `PR13 ${id}: already-concept, naming it; got ${show(x).slice(0, 400)}`);
    assert(show(x.differs.map((q) => q.input)) === show(id === 'differs' ? ['plural', 'description'] : []), `PR13 ${id}: differs; got ${show(x.differs)}`);
    assert(show(x.properties) === '[]' && show(x.readdressed) === '[]' && x.cacheOutOfDate === false && show(x.cacheNotRebuilt) === '[]', `PR13 ${id}: with empty lists; got ${show(x).slice(0, 600)}`);
  }
  assert(text(r.state()) === text(after) && r.calls.length === 0, `PR13: nothing changed or refreshed; got ${r.calls.length} refreshes`);
});

/** One graph with a node for each refusal; { where, state, cases: [[name, node, status or null, code, extra]] }. */
const refusals = once(async () => {
  const { k, breed } = await scene();
  const extra = {};
  const edit = (s) => {
    giveAuthor(s, k['Not Ours'], OTHER);
    giveLetter(s, k.Published);
    addRel(s, k.Published, 'IS_ATOMIZED_INTO', addNode(s, ['Atom'], {}).props.tapestryKey); // a letter and Atoms: the letter comes first
    extra.atom = addNode(s, ['Atom'], { pubkey: TA }).props.tapestryKey;
    addRel(s, k.Reduced, 'IS_ATOMIZED_INTO', extra.atom);
    const alone = byKey(s, k['In No Concept']).eid;
    s.rels = s.rels.filter((r) => !(r.type === 'HAS_ELEMENT' && r.to === alone));
    Object.assign(byKey(s, k['Bad Name']).props, { name: '!!!', tapestryValue: '!!!' });
    tagNodes(s, k['Bad Name']).find((t) => t.props.type === 'name').props.value = '!!!';
    editJson(s, k['Bad Name'], (j) => { j.rabbitBreed.name = '!!!'; });
    setJson(s, k['Broken Json'], '{"word": ');
    editJson(s, k['Headed Already'], (j) => { j.conceptHeader = { description: 'already here' }; });
    byKey(s, k['Is A Person']).labels.push('NostrUser');
    extra.placeholder = addNode(s, ['NostrEvent'], { id: 'f'.repeat(64), uuid: 'f'.repeat(64) }).props.tapestryKey;
    extra.tag = tagNodes(s, k.Dutch)[0].props.tapestryKey;
  };
  const where = await from('refusals', { edit });
  const state = W.stateOf(where);
  const firmware = outOf(state, keyAt(state, `39999:${TA}:dog-superset`), 'HAS_ELEMENT').find((x) => byKey(state, x).labels.includes('ListItem'));
  assert(firmware, "the scene has a plain element of firmware's, rover, a dog");
  const cases = [
    ['no node', NOBODY, 'unknown-node'],
    ['a person node', k['Is A Person'], 'person-node'],
    ['a placeholder', extra.placeholder, 'placeholder-node'],
    ["another author's node", k['Not Ours'], 'not-own-node'],
    ["firmware's element", firmware, 'firmware-node'],
    ['a set', k.set, 'made-elsewhere'],
    ['a superset', breed.superset, 'made-elsewhere'],
    ['a JSON Schema', breed.jsonSchema, 'made-elsewhere'],
    ['a property', k.breedField, 'made-elsewhere'],
    ['a primary property', breed.primaryProperty, 'made-elsewhere'],
    ['a graph', breed.coreNodesGraph, 'made-elsewhere'],
    ['an Atom', extra.atom, 'made-elsewhere'],
    ['a tag', extra.tag, 'not-an-element'],
    ['a node in no concept', k['In No Concept'], 'not-an-element'],
    ['a published node, before its Atoms', k.Published, 'has-letter'],
    ['a node with Atoms', k.Reduced, 'has-atoms'],
    ["a name a concept can't have", k['Bad Name'], 'bad-name'],
    ["a plural a concept can't have", k.Tan, 'bad-name', { plural: '!!!' }],
    ["a description a concept can't have", k.Tan, 'bad-description', { description: 'a\u0000b' }],
    ['a key already held', k['Angora Wool'], 'key-in-use'],
    ["JSON that can't be read", k['Broken Json'], 'unreadable-json'],
    ['JSON with a conceptHeader section', k['Headed Already'], 'unreadable-json'],
    ['a node its concept would no longer accept', k.Slim, 'invalid-fields'],
  ];
  const r = W.run(where, cases.flatMap(([, node, , more], i) => [promote(`r${i}`, node, more || {}), promote(`d${i}`, node, { ...(more || {}), dryRun: true })]), { real: false });
  return { r, cases, state, firmware, k };
});

op('PR14 [AC4, Decision 6]: each node it can\'t promote is refused with its reason, a dry run the same, and nothing changes', async () => {
  const { r, cases, state } = await refusals();
  const wrong = [];
  cases.forEach(([name, , code], i) => {
    const [x, y] = [r.req(`r${i}`), r.req(`d${i}`)];
    if (x.body.success !== false || x.body.code !== code || !String(x.body.error || '').trim()) wrong.push(`${name}: expected ${code}, got ${x.status} ${show(x.body).slice(0, 220)}`);
    else if (y.status !== x.status || y.body.code !== code || y.body.error !== x.body.error) wrong.push(`${name}: the dry run's refusal differs: ${y.status} ${show(y.body).slice(0, 220)}`);
  });
  assert(wrong.length === 0, `PR14: ${wrong.join('\n          ')}`);
  assert(text(r.state()) === text(state) && r.calls.length === 0, 'PR14: nothing changed, was recorded or refreshed');
});

op("PR15 [AC4]: firmware's element is refused firmware-node with the safety switch on too", async () => {
  const { firmware, state } = await refusals();
  const w = await from('safety');
  const r = W.run(w, [promote('on', firmware)], { safety: 'on', real: false });
  const x = r.req('on');
  assert(x.status === 409 && x.body.code === 'firmware-node', `PR15: got ${x.status} ${show(x.body).slice(0, 400)}`);
  assert(byKey(r.state(), firmware).labels.join() === byKey(state, firmware).labels.join(), 'PR15: and it is as it was');
});

op('PR16 [AC4]: a name whose key another concept holds is refused, naming that concept', async () => {
  const { r, cases, k } = await refusals();
  const i = cases.findIndex((c) => c[2] === 'key-in-use');
  const x = r.req(`r${i}`);
  assert(x.status === 409 && x.body.holder && x.body.holder.tapestryKey === k.of['angora wool'].conceptHeader && x.body.holder.name === 'angora wool' && x.body.holder.key === 'angoraWool', `PR16: holder names angora wool; got ${show(x.body).slice(0, 500)}`);
});

op("PR17 [Decision 6]: a node that didn't fit one of its concepts before is still promoted, and the answer says so", async () => {
  const { k } = await scene();
  const r = W.run(await from('loose'), [promote('go', k.Loose)]);
  const d = r.data('go');
  const c = (d.concepts || []).find((x) => x.concept === k.of.strict.conceptHeader);
  assert(d.outcome === 'promoted' && c && c.fits === false, `PR17: promoted, and strict's row says it doesn't fit; got ${show(d.concepts)}`);
});

op("PR18 [Decision 5]: text that can't safely follow the address is refused named-by-address, naming its node", async () => {
  const { k } = await scene();
  const pairs = [['Named By Another', 'Holder Other'], ['Named In Prose', 'Holder Prose'], ['Named In Store', 'Holder Store'], ['Named In Broken', 'Holder Broken']];
  const at = {};
  const s0 = (await scene()).state;
  for (const [target] of pairs) at[target] = uuidOf(s0, k[target]);
  const stored = W.jsonOf(s0, k['Holder Store']);
  stored.rabbitBreed.kin = at['Named In Store'];
  const w = await from('named', {
    entries: [[k['Holder Store'], stored, {}]],
    edit: (s) => {
      editJson(s, k['Holder Other'], (j) => { j.rabbitBreed.kin = at['Named By Another']; });
      giveAuthor(s, k['Holder Other'], OTHER);
      editJson(s, k['Holder Prose'], (j) => { j.rabbitBreed.description = `Its sister is ${at['Named In Prose']}, they say.`; });
      setJson(s, k['Holder Store'], `lmdb:${k['Holder Store']}`);
      setJson(s, k['Holder Broken'], `{"kin": "${at['Named In Broken']}"`);
    },
  });
  const before = W.stateOf(w);
  const r = W.run(w, [...pairs.map(([target]) => promote(target, k[target])), promote('free', k.Tan, { dryRun: true })], { real: false });
  for (const [target, holder] of pairs) {
    const x = r.req(target);
    assert(x.status === 409 && x.body.code === 'named-by-address', `PR18 ${target}: refused; got ${x.status} ${show(x.body).slice(0, 400)}`);
    assert(show((x.body.nodes || []).map((n) => n.tapestryKey)) === show([k[holder]]), `PR18 ${target}: nodes names ${holder} alone; got ${show(x.body.nodes)}`);
  }
  assert(r.data('free').outcome === 'would-promote', 'PR18: a node none of them names is not held up by them');
  assert(text(r.state()) === text(before), 'PR18: nothing changed');
});

/** The links an entry lists, and where the graph has them. */
const LINKS = [['elementOf', 'HAS_ELEMENT', 'to', 'fromNode'], ['elements', 'HAS_ELEMENT', 'from', 'toNode'], ['parentSets', 'IS_A_SUPERSET_OF', 'to', 'fromNode'], ['childSets', 'IS_A_SUPERSET_OF', 'from', 'toNode']];
/** Where a node's stored entry differs from the graph, in words, or null. */
function behindIn(state, store, key) {
  const name = W.nameOf(state, key);
  const entry = store[key];
  if (!entry || !entry.data) return `${name} has no entry`;
  const json = W.jsonOf(state, key);
  const plain = (section, x) => (section === 'word' && x && Array.isArray(x.wordTypes) ? { ...x, wordTypes: sorted(x.wordTypes) } : x);
  const differs = Object.keys(json).filter((q) => q !== 'graphContext' && !W.same(plain(q, entry.data[q]), plain(q, json[q])));
  if (differs.length) return `${name}'s entry differs from its json tag in ${differs.join(', ')}`;
  const isSet = byKey(state, key).labels.some((l) => l === 'Set' || l === 'Superset');
  for (const [list, type, end, other] of isSet ? LINKS : LINKS.slice(0, 1)) {
    const inGraph = sorted(W.relsOf(state, { type, [end]: key }).map((r) => r[other].props.tapestryKey));
    const listed = sorted((((entry.data.graphContext || {})[list] || {}).direct || []).map((x) => x.tapestryKey));
    if (show(inGraph) !== show(listed)) return `${name}'s entry lists ${listed.length} in ${list} where the graph has ${inGraph.length}`;
  }
  return null;
}
/** The nodes AC5 says are up to date after main()'s call. */
const upToDate = ({ d, k, after, lop }) => [...ROLES.map((r) => d.concept.nodes[r]), ...d.properties.map((p) => p.property), k.Dutch, k.set, k.of.pet.superset, ...into(after, lop, 'HAS_ELEMENT')];

op('PR19 [AC5, Decision 10]: the stored JSON of the node, each node made, each node readdressed and each set it is in matches the graph', async () => {
  const m = await main();
  assert(m.d.cacheOutOfDate === false && show(m.d.cacheNotRebuilt) === '[]', `PR19: the answer says nothing is behind; got ${show([m.d.cacheOutOfDate, m.d.cacheNotRebuilt])}`);
  assert(into(m.after, m.lop, 'HAS_ELEMENT').includes(keyAt(m.after, `39999:${TA}:concept-header-superset`)), "PR19: concept header's superset is one of its sets now");
  const problems = [...new Set(upToDate(m))].map((key) => behindIn(m.after, m.store, key)).filter(Boolean);
  assert(problems.length === 0, `PR19: ${problems.join('; ')}`);
  for (const key of [m.k.set, m.k.of.pet.superset]) assert(!JSON.stringify(m.store[key]).includes(m.k.lopAddress), `PR19: ${W.nameOf(m.after, key)}'s member list has its new address`);
});

op('PR20 [AC5]: one store write that fails leaves the promotion standing, and that node named once', async () => {
  const { lop, k } = await scene();
  const r = W.run(await from('put'), [promote('go', lop, GIVEN)], { driverOverGraph: { failPutFor: [k.set] } });
  const d = r.data('go');
  assert(d.outcome === 'promoted' && d.change && byKey(r.state(), lop).props.kind === 39998, 'PR20: the promotion stands, with its entry');
  assert(d.cacheOutOfDate === true && show(d.cacheNotRebuilt.map((n) => n.key)) === show([k.set]) && d.cacheNotRebuilt[0].name && d.cacheNotRebuilt[0].why, `PR20: lap breeds is named, once and alone, with its name and why; got ${show(d.cacheNotRebuilt).slice(0, 500)}`);
});

op('PR21 [AC1]: the owner and admins may, no one else may, and the owner\'s protected concepts hold it', async () => {
  const { lop, k, state } = await scene();
  const free = W.run(await from('callers'), [promote('visitor', lop, {}, 'visitor'), promote('stranger', lop, {}, 'stranger'), promote('admin', lop, GIVEN, 'admin')], { real: false });
  assert(free.req('visitor').status === 401 && free.req('stranger').status === 403, `PR21: a visitor gets 401 and a stranger 403; got ${free.req('visitor').status}, ${free.req('stranger').status}`);
  assert(free.data('admin').outcome === 'promoted' && free.data('admin').change.by.role === 'admin', `PR21: an admin may; got ${show(free.data('admin').change).slice(0, 300)}`);
  // pet is protected: Holland Lop is one of its elements, and Mopsy, another, holds Tan's address.
  const w = await from('protected', { edit: (s) => editJson(s, k.Mopsy, (j) => { j.pet.kin = uuidOf(state, k.Tan); }) });
  const made = W.run(w, [post('list', 'create-concept', { name: 'protected' })], { real: false }).data('list').concept.conceptHeader;
  W.run(w, [post('mark', 'add-to-concept', { node: k.of.pet.conceptHeader, concept: made, fields: { name: 'pet', slug: 'pet' } })], { real: false }).data('mark');
  const r = W.run(w, [promote('element', lop, GIVEN, 'admin'), promote('followed', k.Tan, {}, 'admin'), promote('other', k.Dutch, { dryRun: true }, 'admin'), promote('owner', k.Tan, { dryRun: true })], { real: false });
  for (const id of ['element', 'followed']) assert(r.req(id).status === 403 && r.req(id).body.code === 'protected-concept', `PR21 ${id} (${ADR} Decision 9): an admin is refused protected-concept; got ${r.req(id).status} ${show(r.req(id).body).slice(0, 300)}`);
  assert(r.data('other').outcome === 'would-promote' && r.data('owner').outcome === 'would-promote', 'PR21: one that touches no protected concept passes, and so does the owner');
  assert(byKey(r.state(), lop).props.kind === 39999, 'PR21: and nothing was promoted');
});

op("PR22 [Decision 7]: it locks the concept lock, the node and its concepts' headers in that order, and reads after them", async () => {
  const { lop, k, breed } = await scene();
  const { r, d } = await main();
  const log = r.state().log || [];
  const writes = log.filter((e) => e.call === 'tx.run' && e.kind === 'write');
  assert(writes.length && /tapestryLock/.test(writes[0].query), `PR22: the first write is the concept lock; got ${show(writes[0])}`);
  // Another call commits just before each lock is had: this one reads what that call left.
  const race = async (label, one) => {
    const w = await from(`race-${label}`);
    const s = W.stateOf(w);
    fs.writeFileSync(w.file, JSON.stringify({ ...s, failures: { meanwhile: [one(s)] } }));
    const out = W.run(w, [promote('go', lop, GIVEN)], { real: false });
    assert((out.state().log || []).some((e) => e.call === 'meanwhile'), `PR22 ${label}: the path under test ran: the other call committed first`);
    return out;
  };
  const atom = crypto.randomUUID();
  const first = (await race('concept-lock', () => ({ match: `39998:${TA}:concept-header`, add: [{ labels: ['Atom'], props: { tapestryKey: atom } }], rels: [{ from: lop, type: 'IS_ATOMIZED_INTO', to: atom }] }))).req('go');
  assert(first.status === 409 && first.body.code === 'has-atoms', `PR22: Atoms made while it waited for the concept lock are seen; got ${first.status} ${show(first.body).slice(0, 300)}`);
  const changed = await race('node-lock', (s) => {
    const t = tagNodes(s, lop).find((n) => n.props.type === 'json');
    const j = JSON.parse(t.props.value);
    j.rabbitBreed.description = 'edited meanwhile';
    return { match: lop, set: [{ key: t.props.tapestryKey, props: { value: JSON.stringify(j) } }] };
  });
  assert(changed.data('go').outcome === 'promoted' && W.jsonOf(changed.state(), lop).rabbitBreed.description === 'edited meanwhile', `PR22: an edit made while it waited for the node is kept; got ${show(W.jsonOf(changed.state(), lop).rabbitBreed)}`);
  const locked = writes.flatMap((e) => (e.lock === 'set' ? e.keys : []));
  // The last is create-concept's own, on the Properties Set the call has just made, which no other call can see.
  assert(show(locked) === show([lop, ...sorted([breed.conceptHeader, k.of.pet.conceptHeader]), ...sorted([k.Dutch, k.Lettered]), d.concept.nodes.properties]), `PR22: then the node, its two concepts' headers in key order, the nodes that name its address in key order, and the new Properties Set; got ${show(locked)}`);
});

op("PR23 [Decision 4]: a rename moves the node's name with its concept's, though their case differs", async () => {
  const { where, lop } = await main();
  const r = W.run(W.start({ from: where, label: 'promote-rename-' }), [post('go', 'update-concept', { concept: lop, name: 'dwarf lop', plural: 'dwarf lops' }), get('check', 'check-concept', { concept: lop })]);
  assert(r.data('go').outcome === 'updated', `PR23: renamed; got ${show(r.data('go')).slice(0, 300)}`);
  const s = r.state();
  assert(byKey(s, lop).props.name === 'dwarf lop' && W.jsonOf(s, lop).conceptHeader.oNames.singular === 'dwarf lop', `PR23: the node's name and its concept's are the new one; got ${show([byKey(s, lop).props.name, W.jsonOf(s, lop).conceptHeader.oNames])}`);
  assert(r.data('check').answer.outcome === 'passes', `PR23: and check-concept passes; got ${show(r.data('check').answer)}`);
});

op('PR24 [Decision 2]: create-concept knows a promoted concept as its own, and refuses nothing it took before', async () => {
  const { where, lop, after } = await main();
  const r = W.run(W.start({ from: where, label: 'promote-create-' }), [post('again', 'create-concept', { name: 'holland lop' }), get('look', 'lookup-name', { name: 'holland lop', of: 'concepts' })], { real: false });
  const x = r.data('again');
  assert(x.outcome === 'already-exists' && x.concept.conceptHeader === lop, `PR24: already-exists, naming the promoted node; got ${show(x).slice(0, 400)}`);
  assert(show(r.data('look').repeat).includes(lop), `PR24: and lookup-name says so before the call; got ${show(r.data('look').repeat)}`);
  assert(text(r.state()) === text(after), 'PR24: with no second concept made');
});

op('PR25 [Decision 1]: its declaration, its answers against it, its command, and its place in the docs', async () => {
  const decl = require(DECL);
  assert(decl.group === 'graph' && decl.kind === 'write' && decl.access === 'owner-and-admins', `PR25: a graph write for the owner and admins; got ${show([decl.group, decl.kind, decl.access])}`);
  assert(show(sorted(Object.keys(decl.inputs))) === show(['description', 'dryRun', 'node', 'plural']), `PR25: inputs; got ${show(Object.keys(decl.inputs))}`);
  const schema = decl.result.schema;
  assert(show(sorted(schema.properties.outcome.enum)) === show(['already-concept', 'promoted', 'would-promote']), `PR25: outcomes; got ${show(schema.properties.outcome.enum)}`);
  const codes = ['unknown-node', 'person-node', 'placeholder-node', 'not-own-node', 'firmware-node', 'made-elsewhere', 'not-an-element', 'has-letter', 'has-atoms', 'bad-name', 'bad-description', 'key-in-use', 'unreadable-json', 'invalid-fields', 'named-by-address', 'not-installed', 'no-free-address', 'format-in-use', 'value-missing', 'value-taken', 'value-in-use'];
  assert(show(sorted(decl.refusals.map((x) => x.code))) === show(sorted(codes)), `PR25: its refusals are the ADR's, and ADR 0136 Decision 6's four; got ${show(decl.refusals.map((x) => x.code))}`);

  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const { d, where, lop } = await main();
  const w = await from('command');
  const r = W.run(w, [promote('dry', lop, { ...GIVEN, dryRun: true })], { cli: [{ id: 'cli', argv: ['graph', OP, '--node', lop, '--plural', GIVEN.plural, '--description', GIVEN.description, '--dryRun', 'true'] }] });
  const again = W.run(W.start({ from: where }), [promote('again', lop)]).data('again');
  for (const x of [d, r.data('dry'), again]) assert(valid(x), `PR25: its ${x.outcome} answer fits; got ${show(valid.errors).slice(0, 500)}`);
  const cmd = r.cmd('cli');
  assert(cmd.code === 0, `PR25: the command exits 0; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
  const out = JSON.parse(cmd.stdout);
  assert(W.same(out.data || out, r.data('dry')), `PR25: and prints the route's answer; got ${show(out).slice(0, 400)}`);

  for (const f of ['promote-to-concept.js', '_makeConcept.js', '_readdress.js']) {
    const at = path.join(path.dirname(DECL), f);
    assert(fs.existsSync(at) && !/[0-9a-f]{64}/i.test(S.stripComments(fs.readFileSync(at, 'utf8'))), `PR25: ${f} is there and holds no 64-character hex (house rule)`);
  }
  const catalog = OC.readCatalog();
  const row = catalog.slice(catalog.indexOf('## 2.'), catalog.indexOf('## 3.')).split('\n').find((l) => l.startsWith(`| \`${OP}\` |`)) || '';
  for (const x of ['`node`', '`dryRun', 'graph-operations-first-slice/0135', `Built: \`POST /api/tapestry/graph/${OP}\``]) assert(row.includes(x), `PR25: the catalog's §2 row names ${x}; got ${show(row.slice(0, 300))}`);
  const counted = OC.countedProblems(catalog, 'Graph writes', [OP]);
  assert(counted.length === 0, `PR25: "At a glance" counts it; ${counted.join('; ')}`);
  assert(fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8').includes(`graph ${OP}`), 'PR25: the CLI skill names it');
});

op('PR26 [Decision 5]: a longer address that starts with the old one is another node\'s, and is left alone', async () => {
  const { follow, names } = require(path.join(path.dirname(DECL), '_readdress.js'));
  const [was, now] = [`39999:${TA}:lop`, `39998:${TA}:lop`];
  for (const other of [`${was}~1`, `${was}-superset`, `${was}s`, `${was}é`]) {
    const json = JSON.stringify({ a: other });
    assert(!names(other, was) && show(follow(json, was, now)) === show({ text: json, stuck: false }), `PR26: ${other} is left alone; got ${show(follow(json, was, now))}`);
  }
  for (const prose of [`see ${was}.`, `(${was})`, `${was} - a rabbit`]) assert(names(prose, was) && follow(JSON.stringify({ a: prose }), was, now).stuck, `PR26: "${prose}" names it`);
  assert(follow(`{ "a" : "${was}", "n": 1.0 }`, was, now).text === `{ "a" : "${now}", "n": 1.0 }`, 'PR26: only the address changes in the text');
});

op('PR27 [AC2, Decision 7]: an edit another call saves to a node that names the address, while the promotion runs, is kept', async () => {
  const { lop, k } = await scene();
  const { lopAddress } = k;
  const w = await from('race-holder');
  const s = W.stateOf(w);
  // Clover is of rabbit alone, so no header lock the promotion takes holds its editors back. Loose names the address only
  // from that same moment, so a scan made before the locks misses it.
  editJson(s, k.Clover, (j) => { j.rabbit.kin = lopAddress; });
  const edit = (key, fn) => {
    const t = tagNodes(s, key).find((n) => n.props.type === 'json');
    const j = JSON.parse(t.props.value);
    fn(j);
    return { key: t.props.tapestryKey, props: { value: JSON.stringify(j) } };
  };
  const one = { match: k.Clover, set: [edit(k.Clover, (j) => { j.rabbit.description = 'edited meanwhile'; }), edit(k.Loose, (j) => { j.strict.kin = lopAddress; })] };
  fs.writeFileSync(w.file, JSON.stringify({ ...s, failures: { meanwhile: [one] } }));
  const r = W.run(w, [promote('go', lop, GIVEN)], { real: false });
  const d = r.data('go');
  const after = r.state();
  assert((after.log || []).some((e) => e.call === 'meanwhile'), 'PR27: the path under test ran: the other call saved first');
  const clover = W.jsonOf(after, k.Clover).rabbit;
  assert(clover.description === 'edited meanwhile', `PR27: the edit is kept; got ${show(clover)}`);
  assert(clover.kin === NEW_ADDRESS && W.jsonOf(after, k.Loose).strict.kin === NEW_ADDRESS, `PR27: both name the new address; got ${show(clover)}, ${show(W.jsonOf(after, k.Loose).strict)}`);
  const said = d.readdressed.map((n) => n.tapestryKey);
  assert(said.includes(k.Clover) && said.includes(k.Loose), `PR27: the answer names both; got ${show(d.readdressed)}`);
  const entry = after.nodes.filter((n) => n.labels.includes('GraphChange')).flatMap((n) => JSON.parse(n.props.changes)).find((c) => c.change === 'address-followed' && c.node === k.Clover);
  assert(entry && show(entry.was).includes('edited meanwhile'), `PR27: the entry's was is the text that was replaced; got ${show(entry)}`);
});

op('PR28 [AC2, Decision 5]: an address right after a line break, a tab or another escape is seen, wherever it stands', async () => {
  const { follow, names } = require(path.join(path.dirname(DECL), '_readdress.js'));
  const was = `39999:${TA}:lop`;
  for (const before of ['\n', '\t', '\r', '\b', '\f', '\u000b', '\r\n\t']) {
    for (const json of [{ a: `Kin:${before}${was}` }, { [`Kin:${before}${was}`]: 1 }, { a: JSON.stringify({ b: `Kin:${before}${was}` }) }]) {
      const t = JSON.stringify(json);
      assert(names(t, was) && follow(t, was, 'x').stuck, `PR28: ${t} names it`);
    }
  }
  for (const t of [`参照${was}`, `_see ${was}`, `_${was}.`, `kin${was}`]) assert(names(t, was) && follow(JSON.stringify({ a: t }), was, 'x').stuck, `PR28: ${t} names it`);
  assert(!names(`1${was}`, was), 'PR28: a digit before it makes it another address');
  const { lop, k } = await scene();
  const old = k.lopAddress;
  const prose = `Its kin:\n${old}\nand others`;
  const refused = async (label, holder, opts) => {
    const w = await from(`break-${label}`, opts);
    const before = W.stateOf(w);
    const r = W.run(w, [promote('go', lop, GIVEN)], { real: false });
    const x = r.req('go');
    assert(x.status === 409 && x.body.code === 'named-by-address', `PR28 ${label}: refused; got ${x.status} ${show(x.body).slice(0, 300)}`);
    assert(show(x.body.nodes.map((n) => n.tapestryKey)) === show([holder]), `PR28 ${label}: names its node; got ${show(x.body.nodes)}`);
    assert(text(r.state()) === text(before), `PR28 ${label}: nothing changed`);
  };
  await refused('another', k.Clover, { edit: (s) => editJson(s, k.Clover, (j) => { j.rabbit.description = prose; }) });
  await refused('own', lop, { edit: (s) => editJson(s, lop, (j) => { j.rabbitBreed.description = prose; }) });
  const stored = W.jsonOf((await scene()).state, k.Clover);
  stored.rabbit.description = prose;
  await refused('store', k.Clover, { entries: [[k.Clover, stored, {}]], edit: (s) => setJson(s, k.Clover, `lmdb:${k.Clover}`) });
});

op("PR29 [AC2, Decision 5]: the node's own tapestryOwnSections follows its address too, or is refused", async () => {
  const { lop, k } = await scene();
  const put = (v) => ({ edit: (s) => { byKey(s, lop).props.tapestryOwnSections = JSON.stringify({ pet: { kin: v } }); } });
  const r = W.run(await from('own-sections', put(k.lopAddress)), [promote('go', lop, GIVEN)], { real: false });
  assert(r.data('go').outcome === 'promoted' && byKey(r.state(), lop).props.tapestryOwnSections === JSON.stringify({ pet: { kin: NEW_ADDRESS } }), `PR29: it names the new address; got ${byKey(r.state(), lop).props.tapestryOwnSections}`);
  const x = W.run(await from('own-prose', put(`see ${k.lopAddress}`)), [promote('go', lop, GIVEN)], { real: false }).req('go');
  assert(x.status === 409 && x.body.code === 'named-by-address', `PR29: inside a longer text it is refused; got ${x.status} ${show(x.body).slice(0, 300)}`);
  const broken = { edit: (s) => { byKey(s, lop).props.tapestryOwnSections = `{"kin": "${k.lopAddress}"`; } };
  const y = W.run(await from('own-broken', broken), [promote('go', lop, GIVEN)], { real: false }).req('go');
  assert(y.status === 409 && y.body.code === 'named-by-address' && /doesn't parse/.test(y.body.error), `PR29: sections that don't parse are refused with that reason; got ${y.status} ${show(y.body).slice(0, 300)}`);
});

op('PR30 [AC2, Decision 6]: a node that fits word before, but for the graphContext it waits for, and would not after is refused', async () => {
  const { lop } = await scene();
  const w = await from('word', { edit: (s, keys) => editJson(s, keys.wordSchema, (j) => { j.jsonSchema.properties.word.properties.wordTypes.maxItems = 3; }) });
  const before = W.stateOf(w);
  assert(W.jsonOf(before, lop).word.wordTypes.length === 3 && !('graphContext' in W.jsonOf(before, lop)), 'PR30: the path under test runs: it has three wordTypes, which fit, and no graphContext');
  const r = W.run(w, [promote('try', lop, { ...GIVEN, dryRun: true }), promote('go', lop, GIVEN)], { real: false });
  for (const id of ['try', 'go']) {
    const x = r.req(id);
    assert(x.status === 409 && x.body.code === 'invalid-fields' && /wordTypes/.test(x.body.error), `PR30 ${id}: refused, naming wordTypes; got ${x.status} ${show(x.body).slice(0, 300)}`);
  }
  assert(text(r.state()) === text(before), 'PR30: nothing changed');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
