'use strict';
/**
 * The graph story graph-operations-first-slice #17's suites share (graph delete-concept and delete-set; ADR
 * graph-operations-first-slice/0017). Its test plan,
 * engineering-team/stories/graph-operations-first-slice/17-delete-concept-and-delete-set.test-plan.md, says what each
 * test holds. Every statement runs on the Cypher engine (test/helpers/cypherEngine.js, through cypherGraphFake.js).
 *
 * prepared() → Promise<{ state, k, made, set, el, prop, node, addr, lmdb }>, built once a process and kept in memory.
 * It starts from test/helpers/propertyGraph.js's seedProperties (its header says what that holds) and adds, by hand, what
 * firmware would: set's JSON schema; the relationship type concept, which declares CITES and DEPENDS_ON; the relationship
 * concept; the tapestry concept; and firmware's links between its own supersets (graph's over concept-graph's,
 * core-nodes-graph's, property-tree-graph's and tapestry's; set's over superset's and properties-set's; property's over
 * primary-property's). Then the REAL operations make, in four runs of the harness:
 *   create-concept     every concept in NAMES below
 *   add-property, mark-field, enumerate, create-element, create-set, link-set, add-relationship, add-to-concept,
 *   declare-shared, wire-to-shared
 * and by hand it adds only what no operation makes. `made` is each concept as create-concept answered it, by id.
 *
 * Concepts that go (id: what is special about it)
 *   lamp     plain: two properties, shade and, inside it, colour
 *   kite     its superset is under toy's and oak's, its header is an element of interest, its field size is marked; an
 *            element of place names it in a field no concept limits
 *   drum     plain links: oak CITES it, it DEPENDS_ON oak, its property skin CITES oak's superset, and an own element's
 *            a tag REFERENCES it
 *   hoop     its own pointers: wired to another author's nostr relay, INHERITS_FROM widget 0, and its a tag REFERENCES a
 *            placeholder (keys node.hoopPlaceholder)
 *   yoyo     declared shared: a b tag and a REFERENCES to itself
 *   quilt    a field limited to its own elements (match), and one limited to toy's (fabric)
 *   gong     has no property tree graph
 *   flute    has two JSON schemas; its property keys hangs under its primary property and its JSON schema, and pads (by
 *            hand) under its JSON schema alone
 *   harp     has two supersets
 *   chest    its property tree graph's JSON is in the store; its header is stamped by the derive step
 *   clock    two relationship elements name it: the assistant's (node.clockRelation) and another author's
 *            (node.clockPeerRelation)
 *   tray     its header and its superset share a tag (node.trayTwoTag); its header and toy's share another
 *            (node.trayOutTag)
 *   mouse    lettered, the assistant's, as today's create-concept signs one; a person node AUTHORS its header
 *   recipe   lettered, the owner's own key's, its core nodes elements of firmware's concepts (by hand)
 *   coin     a tapestry lists coin purse, whose address starts with coin's
 * Concepts that something stops
 *   fish     22 elements (el.fish)                boat    two sets (set.sloops, set.ferries)
 *   tree     oak's superset is under its own       fruit   juice's base and flavour take its elements as their values
 *   chair    stool is wired to it, and bench INHERITS_FROM it
 *   purse    'coin purse': the tapestry node.mapTapestry lists its superset, deep in its JSON
 *   stamp    the tapestry node.storedTapestry, whose JSON is in the store, lists its header
 *   wheel    an element of interest; place's Corner names it in kind, and Plaza in its list kinds (node.corner, plaza)
 *   bell     another author's element's a tag REFERENCES it (node.bellLetter)
 *   rope     another author's header points at it with a b, and another's INHERITS_FROM it (node.ropePointer, ropeHeir)
 *   cup      seven plain links (node.cupLinked), and nothing else
 *   attic    an element, a set, a concept under it, a field limited to it, a tapestry that lists it, another author's
 *            letter and a plain link, all at once
 * Concepts refused for a part (AC3)
 *   shed     another author's property            barn    a person node wired as a concept graph
 *   silo     a placeholder wired as a JSON schema  node.hollowHeader  a header that is a placeholder
 *   hut      its concept graph is igloo's too      tent    a tapestry wired as a second concept graph
 *   villa    its property roof is manor's too      lodge   a node that isn't a property hangs under its primary property
 *   cave     has no superset
 * Helpers: toy, interest, juice, stool, bench, oak, igloo, manor, statue, place, garden (its superset under toy's and
 * word's, which graph create-concept puts every new concept's superset under: story graph-operations-first-slice #104)
 * with its element Rosemary (el.rosemary) and Weed, which delete-node then deletes (el.weed).
 *
 * Sets, all under garden's superset unless said (set.<id>)
 *   go: flower (described), herb (in kitchen), long (under garden's superset and kitchen), rose (also an element of
 *       interest), old (lettered, the assistant's, stamped), owners (the owner's own key's)
 *   go with withLinks: moss (oak CITES it)
 *   stopped: apple (6 elements, el.apple), kitchen (two sets), stone (statue's superset is under it), pea (a field's
 *       allowed values run from it), map (node.mapTapestry lists it), dream (an element of interest; place's Nook names
 *       it), king (another author's letter points at it)
 *   refused: peers (OTHER's), hollow (a placeholder), person (a person node), card (no address), first (firmware's set of
 *       marked fields); garden's superset and properties set are also labelled Set, as an import can leave them
 *
 * prop: property nodes by name. node: other nodes, by the names above. addr: an address by key. lmdb: [key, data] the
 * store must hold for stamp's tapestry and chest's JSON; storeEntries(dir, p.lmdb) puts them there.
 *
 * Readers over a state: node, keysOfParts (a concept's parts, worked out here and never by the code under test),
 * ownTagsOf, without, canon, diff, rebuilt, transactions, entriesSince, storedData.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const S = require('./graphOpsSuite');
const C = require('./conceptGraph');
const P = require('./propertyGraph');
const CG = require('./cypherGraphFake');
const D = require('./deleteNodeGraph');

const { ROOT, TA, OWNER, ADMIN, assert, show } = S;
const OTHER = C.OTHER;
const NOBODY = '00000000-0000-4000-8000-000000000017';
const SET1 = P.SET1;
const ROLES = C.ROLES;
const copy = (x) => JSON.parse(JSON.stringify(x));
const ref = (key) => `tapestry:${key}`;

const NAMES = Object.freeze({
  lamp: 'lamp', kite: 'kite', drum: 'drum', hoop: 'hoop', yoyo: 'yoyo', quilt: 'quilt', gong: 'gong', flute: 'flute', harp: 'harp',
  chest: 'chest', clock: 'clock', tray: 'tray', coin: 'coin',
  fish: 'fish', boat: 'boat', tree: 'tree', fruit: 'fruit', chair: 'chair', purse: 'coin purse', stamp: 'stamp', wheel: 'wheel',
  bell: 'bell', rope: 'rope', cup: 'cup', attic: 'attic',
  shed: 'shed', barn: 'barn', silo: 'silo', hut: 'hut', tent: 'tent', villa: 'villa', lodge: 'lodge', cave: 'cave',
  toy: 'toy', interest: 'interest', juice: 'juice', stool: 'stool', bench: 'bench', oak: 'oak', igloo: 'igloo', manor: 'manor',
  statue: 'statue', place: 'place', garden: 'garden',
});
/** Nouns whose plural isn't the singular and an s, so no two concepts take one name. */
const PLURALS = Object.freeze({ fish: 'fishes', bench: 'benches' });
const OP = (name) => `/api/tapestry/graph/${name}`;
const post = (id, op, body, caller = 'owner', extra = {}) => ({ id, method: 'POST', url: OP(op), caller, body, ...extra });

// ── what firmware would have made ──
function firmwareBits(s, k) {
  const b = P.over(s);
  const concept = (slug, singular, plural) => {
    const oKey = slug.replace(/-(.)/g, (_, x) => x.toUpperCase());
    const json = { word: { slug: `concept-header-for-the-concept-of-${plural.replace(/ /g, '-')}`, name: `concept header for the concept of ${plural}`, wordTypes: ['word', 'conceptHeader'] }, conceptHeader: { oNames: { singular, plural }, oSlugs: { singular: slug, plural: `${slug}s` }, oKeys: { singular: oKey, plural: `${oKey}s` } } };
    const header = b.lettered({ uuid: `39998:${TA}:${slug}`, kind: 39998, labels: ['ListHeader', 'ConceptHeader'], name: singular, tags: [['d', slug], ['names', singular, plural], ['slug', slug], ['json', JSON.stringify(json)]] });
    const superset = b.lettered({ uuid: `39999:${TA}:${slug}-superset`, labels: ['ListItem', 'Superset'], name: `superset for the concept of ${plural}`, tags: [['d', `${slug}-superset`], ['name', `superset for the concept of ${plural}`]] });
    b.link(header, 'IS_THE_CONCEPT_FOR', superset);
    b.link(b.byKey(k.supersets['concept-header']), 'HAS_ELEMENT', header);
    k.supersets[slug] = superset.props.tapestryKey;
    return { header, superset };
  };
  const rt = concept('relationship-type', 'relationship type', 'relationship types');
  concept('relationship', 'relationship', 'relationships');
  const tapestry = concept('tapestry', 'tapestry', 'tapestries');
  k.tapestryHeader = tapestry.header.props.tapestryKey;
  for (const [alias, name] of [['CITES', 'cites'], ['DEPENDS_ON', 'depends on']]) {
    const e = b.lettered({ uuid: `39999:${TA}:${alias.toLowerCase()}`, labels: ['ListItem'], name, tags: [['d', alias.toLowerCase()], ['name', name], ['json', JSON.stringify({ word: { slug: alias, name, wordTypes: ['word', 'relationshipType'] }, relationshipType: { slug: alias, alias, name, category: 'custom', nodeFromType: 'node', nodeToType: 'node' } })]] });
    b.link(rt.superset, 'HAS_ELEMENT', e);
  }
  // Firmware's links between its own supersets (manifest.json's existing-sets).
  for (const [over, unders] of [['graph', ['concept-graph', 'core-nodes-graph', 'property-tree-graph', 'tapestry']], ['set', ['superset', 'properties-set']], ['property', ['primary-property']]]) {
    for (const u of unders) b.link(b.byKey(k.supersets[over]), 'IS_A_SUPERSET_OF', b.byKey(k.supersets[u]));
  }
  // set's own JSON schema, which create-set holds a set's JSON to.
  const setHeader = b.byUuid(`39998:${TA}:set`);
  const raw = fs.readFileSync(path.join(ROOT, 'firmware/versions/v1.0.0/concepts/set/json-schema.json'), 'utf8').split('<uuid>').join(setHeader.props.uuid);
  const js = b.lettered({ uuid: `39999:${TA}:set-schema`, labels: ['ListItem', 'JSONSchema'], name: 'json schema for the concept of sets', tags: [['d', 'set-schema'], ['name', 'json schema for the concept of sets'], ['json', JSON.stringify(JSON.parse(raw))]] });
  b.link(js, 'IS_THE_JSON_SCHEMA_FOR', setHeader);
}

/** The answer's data, or this helper's failure: the setup failed, not the feature. */
function okOf(a, id) {
  const r = a.req(id);
  if (!(r.status === 200 && r.body && r.body.success === true)) throw new Error(`deleteConceptGraph's setup failed at ${id}, which is this helper's failure, not the feature's: ${r.status} ${show(r.body).slice(0, 600)}`);
  return r.body.data;
}

let PREPARED = null;
function prepared() {
  if (!PREPARED) PREPARED = build().catch((e) => { PREPARED = null; throw e; });
  return PREPARED;
}

async function build() {
  const seed = await P.seedProperties();
  const k = { ...seed.keys, supersets: { ...seed.keys.supersets } };
  firmwareBits(seed.state, k);
  const dir = S.tmp('delete-concept-graph-');
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, seed.state);
  const runAll = (requests) => runOn(file, requests);
  const made = {};
  const set = {};
  const el = {};
  const prop = {};
  const node = {};
  const addr = {};

  // ── 1: the concepts ──
  const first = runAll(Object.entries(NAMES).map(([id, name]) => post(id, 'create-concept', { name, ...(PLURALS[name] ? { plural: PLURALS[name] } : {}) })));
  for (const id of Object.keys(NAMES)) {
    const d = okOf(first, id);
    assert(d.outcome === 'created', `deleteConceptGraph's setup: ${id} must be created; got ${show(d).slice(0, 300)}`);
    made[id] = d.concept;
    addr[id] = d.concept.address;
  }
  const h = (id) => made[id].conceptHeader;
  const sup = (id) => made[id].nodes.superset;

  // ── 2: properties, elements, sets and links ──
  const elements = [];
  for (let i = 0; i < 22; i += 1) elements.push(post(`fish-${i}`, 'create-element', { concept: h('fish'), name: `Trout ${String.fromCharCode(65 + Math.floor(i / 5))}${String.fromCharCode(65 + (i % 5))}x`, fields: { description: 'a fish' } }));
  const props = [
    ['shade', 'lamp', 'object'], ['size', 'kite', 'string'], ['skin', 'drum', 'string'], ['match', 'quilt', 'string'], ['fabric', 'quilt', 'string'],
    ['keys', 'flute', 'string'], ['base', 'juice', 'string'], ['flavour', 'juice', 'string'], ['maker', 'juice', 'string'], ['source', 'juice', 'string'],
    ['kind', 'place', 'string'], ['floor', 'attic', 'string'], ['roof', 'villa', 'string'], ['wall', 'shed', 'string'],
  ];
  const second = runAll([
    ...props.map(([name, id, type]) => post(`prop-${name}`, 'add-property', { concept: h(id), name, type })),
    post('prop-kinds', 'add-property', { concept: h('place'), name: 'kinds', type: 'array', schema: { items: { type: 'string' } } }),
    ...elements,
    post('rosemary', 'create-element', { concept: h('garden'), name: 'Rosemary', fields: { description: 'a shrub' } }),
    post('weed', 'create-element', { concept: h('garden'), name: 'Weed', fields: { description: 'a weed' } }),
    post('letterHolder', 'create-element', { concept: h('toy'), name: 'Letter Holder', fields: { description: 'its letter names drum' } }),
    post('rug', 'create-element', { concept: h('attic'), name: 'Rug', fields: { description: 'in the attic' } }),
    ...[['sloops', 'boat', 'sloops'], ['ferries', 'boat', 'ferries'], ['trunks', 'attic', 'trunks'], ['flower', 'garden', 'flower bed'], ['kitchen', 'garden', 'kitchen bed'],
      ['long', 'garden', 'long bed'], ['rose', 'garden', 'rose bed'], ['moss', 'garden', 'moss bed'], ['apple', 'garden', 'apple bed'], ['stone', 'garden', 'stone bed'],
      ['pea', 'garden', 'pea bed'], ['map', 'garden', 'map bed'], ['dream', 'garden', 'dream bed'], ['king', 'garden', 'king bed']]
      .map(([id, c, name]) => post(`set-${id}`, 'create-set', { parent: sup(c), name, ...(id === 'flower' ? { description: 'for the flowers' } : {}) })),
    post('kite-under-toy', 'link-set', { set: sup('kite'), parent: sup('toy') }),
    post('kite-under-oak', 'link-set', { set: sup('kite'), parent: sup('oak') }),
    post('oak-under-tree', 'link-set', { set: sup('oak'), parent: sup('tree') }),
    post('manor-under-attic', 'link-set', { set: sup('manor'), parent: sup('attic') }),
    post('garden-under-toy', 'link-set', { set: sup('garden'), parent: sup('toy') }),
    post('kite-interest', 'add-to-concept', { node: h('kite'), concept: h('interest'), fields: { description: 'an interest' } }),
    post('wheel-interest', 'add-to-concept', { node: h('wheel'), concept: h('interest'), fields: { description: 'an interest' } }),
    post('oak-cites-drum', 'add-relationship', { from: h('oak'), to: h('drum'), type: 'CITES' }),
    post('drum-needs-oak', 'add-relationship', { from: h('drum'), to: h('oak'), type: 'DEPENDS_ON' }),
    post('attic-cites-toy', 'add-relationship', { from: h('attic'), to: h('toy'), type: 'CITES' }),
    post('clock-cites-toy', 'add-relationship', { from: h('clock'), to: h('toy'), type: 'CITES' }),
    post('yoyo-shared', 'declare-shared', { concept: h('yoyo') }),
    post('chair-shared', 'declare-shared', { concept: h('chair') }),
  ]);
  for (const [name] of props) prop[name] = okOf(second, `prop-${name}`).property.property;
  prop.kinds = okOf(second, 'prop-kinds').property.property;
  el.fish = elements.map((r) => okOf(second, r.id).element.tapestryKey);
  for (const id of ['rosemary', 'weed', 'letterHolder', 'rug']) el[id] = okOf(second, id).element.tapestryKey;
  for (const id of ['sloops', 'ferries', 'trunks', 'flower', 'kitchen', 'long', 'rose', 'moss', 'apple', 'stone', 'pea', 'map', 'dream', 'king']) set[id] = okOf(second, `set-${id}`).set.tapestryKey;
  for (const id of ['kite-under-toy', 'kite-under-oak', 'oak-under-tree', 'manor-under-attic', 'garden-under-toy', 'kite-interest', 'wheel-interest', 'oak-cites-drum', 'drum-needs-oak', 'attic-cites-toy', 'clock-cites-toy', 'yoyo-shared', 'chair-shared']) okOf(second, id);

  // ── 3: what needs the second run's nodes ──
  const apples = ['Bramley', 'Codlin', 'Dabinett', 'Egremont', 'Foxwhelp', 'Gala'];
  const third = runAll([
    post('prop-colour', 'add-property', { concept: h('lamp'), name: 'colour', type: 'string', parent: prop.shade }),
    post('mark-size', 'mark-field', { concept: h('kite'), field: 'size' }),
    ...[['match', 'quilt'], ['fabric', 'toy'], ['base', 'fruit'], ['flavour', 'fruit'], ['source', 'attic'], ['kind', 'interest'], ['kinds', 'interest']].map(([p, src]) => post(`enum-${p}`, 'enumerate', { property: prop[p], source: h(src) })),
    post('set-herb', 'create-set', { parent: set.kitchen, name: 'herb bed' }),
    post('long-under-kitchen', 'link-set', { set: set.long, parent: set.kitchen }),
    post('statue-under-stone', 'link-set', { set: sup('statue'), parent: set.stone }),
    ...apples.map((name) => post(`apple-${name}`, 'create-element', { concept: h('garden'), name, set: set.apple, fields: { description: 'an apple' } })),
    ...el.fish.slice(0, 7).map((key, i) => post(`cup-${i}`, 'add-relationship', i % 2 ? { from: h('cup'), to: key, type: 'CITES' } : { from: key, to: h('cup'), type: 'CITES' })),
    post('skin-cites', 'add-relationship', { from: prop.skin, to: sup('oak'), type: 'CITES' }),
    post('moss-cited', 'add-relationship', { from: h('oak'), to: set.moss, type: 'CITES' }),
    post('weed-gone', 'delete-node', { node: el.weed }),
    post('hoop-wired', 'wire-to-shared', { concept: h('hoop'), target: C.node(seed.state, k.relay).props.uuid }),
    post('stool-wired', 'wire-to-shared', { concept: h('stool'), target: addr.chair }),
    post('corner', 'create-element', { concept: h('place'), name: 'Corner', fields: { description: 'a corner', kind: ref(h('wheel')), note: ref(h('kite')) } }),
    post('plaza', 'create-element', { concept: h('place'), name: 'Plaza', fields: { description: 'a plaza', kinds: [ref(h('wheel'))] } }),
    post('nook', 'create-element', { concept: h('place'), name: 'Nook', fields: { description: 'a nook' } }),
  ]);
  prop.colour = okOf(third, 'prop-colour').property.property;
  set.herb = okOf(third, 'set-herb').set.tapestryKey;
  el.apple = apples.map((name) => okOf(third, `apple-${name}`).element.tapestryKey);
  for (const id of ['corner', 'plaza', 'nook']) node[id] = okOf(third, id).element.tapestryKey;
  for (const id of ['mark-size', 'enum-match', 'enum-fabric', 'enum-base', 'enum-flavour', 'enum-source', 'enum-kind', 'enum-kinds', 'long-under-kitchen', 'statue-under-stone', ...[0, 1, 2, 3, 4, 5, 6].map((i) => `cup-${i}`), 'skin-cites', 'moss-cited', 'weed-gone', 'hoop-wired', 'stool-wired']) okOf(third, id);
  node.cupLinked = el.fish.slice(0, 7);
  set.first = CG.readState(file).nodes.find((n) => n.props.uuid === SET1).props.tapestryKey;

  // ── by hand: what no operation makes ──
  const s = CG.readState(file);
  const b = P.over(s);
  const n = (key) => { const x = b.byKey(key); if (!x) throw new Error(`deleteConceptGraph's setup found no node ${key}`); return x; };
  const keyed = (name, x) => { node[name] = x.props.tapestryKey; return x; };
  const jsonTagOf = (x) => b.tagsOf(x).find((t) => t.props.type === 'json');
  const lmdb = [];
  const person = keyed('taUser', b.add(['NostrUser', 'TapestryNode'], { pubkey: TA, tapestryKey: b.key() }));
  const placeholder = (uuid, labels = ['NostrEvent']) => b.add([...labels, 'TapestryNode'], { uuid, pubkey: uuid.split(':')[1], tapestryKey: b.key() });
  const element = ({ holder, d, name, author = TA, tags = [], json = null }) => {
    const x = b.lettered({ uuid: `39999:${author}:${d}`, labels: ['ListItem'], name, author, tags: [['d', d], ['name', name], ...tags, ...(json ? [['json', JSON.stringify(json)]] : [])] });
    if (holder) b.link(holder, 'HAS_ELEMENT', x);
    return x;
  };
  const graphSup = n(k.supersets.graph);
  const tapestrySup = n(k.supersets.tapestry);

  // concepts that go
  b.link(person, 'AUTHORS', n(k.mouse));
  keyed('hoopPlaceholder', placeholder(`39999:${OTHER}:far-away`));
  b.tag(n(h('hoop')), ['a', `39999:${OTHER}:far-away`], 90);
  b.link(b.tagsOf(n(h('hoop'))).find((t) => t.props.type === 'a'), 'REFERENCES', n(node.hoopPlaceholder));
  b.link(n(h('hoop')), 'INHERITS_FROM', n(k.widgets[0]));
  b.tag(n(el.letterHolder), ['a', addr.drum], 91);
  keyed('drumTag', b.tagsOf(n(el.letterHolder)).find((t) => t.props.type === 'a'));
  b.link(n(node.drumTag), 'REFERENCES', n(h('drum')));
  b.removeNode(n(made.gong.nodes.propertyTreeGraph));
  const schema2 = keyed('fluteSchema', b.eventless({ uuid: `39999:${TA}:flute-schema-again`, labels: ['ListItem', 'JSONSchema'], name: 'a second json schema for flutes', tags: [['d', 'flute-schema-again'], ['name', 'a second json schema for flutes'], ['json', jsonTagOf(n(made.flute.nodes.jsonSchema)).props.value]] }));
  b.link(schema2, 'IS_THE_JSON_SCHEMA_FOR', n(h('flute')));
  b.link(n(prop.keys), 'IS_A_PROPERTY_OF', n(made.flute.nodes.jsonSchema));
  const pads = b.eventless({ uuid: `39999:${TA}:flute-pads`, labels: ['ListItem', 'Property'], name: 'pads', tags: [['d', 'flute-pads'], ['name', 'pads'], ['json', JSON.stringify({ property: { key: 'pads', type: 'string', schema: { type: 'string' } } })]] });
  prop.pads = pads.props.tapestryKey;
  b.link(pads, 'IS_A_PROPERTY_OF', n(made.flute.nodes.jsonSchema));
  b.link(n(k.supersets.property), 'HAS_ELEMENT', pads);
  const sup2 = keyed('harpSuperset', b.eventless({ uuid: `39999:${TA}:harp-superset-again`, labels: ['ListItem', 'Superset'], name: 'a second superset for harps', tags: [['d', 'harp-superset-again'], ['name', 'a second superset for harps']] }));
  b.link(n(h('harp')), 'IS_THE_CONCEPT_FOR', sup2);
  b.link(n(k.supersets.superset), 'HAS_ELEMENT', sup2);
  const chestTree = n(made.chest.nodes.propertyTreeGraph);
  const treeTag = jsonTagOf(chestTree);
  lmdb.push([chestTree.props.tapestryKey, JSON.parse(treeTag.props.value)]);
  treeTag.props.value = `lmdb:${chestTree.props.tapestryKey}`;
  n(h('chest')).props.tapestryJsonUpdatedAt = 1763000002;
  const relSup = n(k.supersets.relationship);
  for (const [name, author] of [['clockRelation', TA], ['clockPeerRelation', OTHER]]) {
    keyed(name, element({ holder: relSup, d: `clock-cites-toy-${name.toLowerCase()}`, name: 'clock CITES toy', author, tags: [['z', `39998:${TA}:relationship`], ['nodeFrom', addr.clock], ['nodeTo', addr.toy], ['relationshipType', 'CITES']] }));
  }
  const two = keyed('trayTwoTag', b.add(['NostrEventTag', 'TapestryNode'], { uuid: 'tray two', type: 'note', value: 'shared by two parts', tapestryKey: b.key() }));
  b.link(n(h('tray')), 'HAS_TAG', two);
  b.link(n(sup('tray')), 'HAS_TAG', two);
  const outTag = keyed('trayOutTag', b.add(['NostrEventTag', 'TapestryNode'], { uuid: 'tray out', type: 'note', value: 'shared with toy', tapestryKey: b.key() }));
  b.link(n(h('tray')), 'HAS_TAG', outTag);
  b.link(n(h('toy')), 'HAS_TAG', outTag);
  // recipe's core nodes, as the import wires an owner's letters whose z tags name the assistant's firmware concepts
  const recipeParts = partsOf(s, k.recipe);
  const member = { superset: ['superset', 'set'], jsonSchema: ['json-schema'], primaryProperty: ['primary-property', 'property'], properties: ['properties-set'], propertyTreeGraph: ['property-tree-graph'], conceptGraph: ['concept-graph'], coreNodesGraph: ['core-nodes-graph'], conceptHeader: ['concept-header'] };
  for (const { key, role } of recipeParts) for (const slug of member[role] || []) if (!s.rels.some((r) => r.type === 'HAS_ELEMENT' && r.from === n(k.supersets[slug]).eid && r.to === n(key).eid)) b.link(n(k.supersets[slug]), 'HAS_ELEMENT', n(key));

  // concepts that something stops
  b.link(n(h('bench')), 'INHERITS_FROM', n(h('chair')));
  const listing = (name, uuids) => ({ word: { slug: name, name, wordTypes: ['word', 'graph', 'tapestry'] }, graph: { nodes: uuids.map((uuid, i) => ({ slug: `node-${i}`, uuid })), relationships: [] }, tapestry: { slug: name, name } });
  const map = listing('map', [n(sup('purse')).props.uuid]);
  map.tapestry.places = { deep: [{ at: [addr.attic] }, { also: n(set.map).props.uuid }, { and: 'nothing' }] };
  keyed('mapTapestry', element({ holder: tapestrySup, d: 'map-tapestry', name: 'Map', json: map }));
  const stored = keyed('storedTapestry', element({ holder: graphSup, d: 'stored-tapestry', name: 'Stored', json: { placeholder: true } }));
  jsonTagOf(stored).props.value = `lmdb:${stored.props.tapestryKey}`;
  lmdb.push([stored.props.tapestryKey, listing('stored', [addr.stamp])]);
  const bellLetter = keyed('bellLetter', element({ holder: n(sup('toy')), d: 'bell-letter', name: 'Bell Letter', author: OTHER, tags: [['a', addr.bell]] }));
  b.link(b.tagsOf(bellLetter).find((t) => t.props.type === 'a'), 'REFERENCES', n(h('bell')));
  node.ropePointer = k.widgets[1];
  s.rels.push({ eid: s.nextEid++, type: 'REFERENCES', from: n(k.widgets[1]).eid, to: n(h('rope')).eid, props: { source: 'b-tag' } });
  node.ropeHeir = k.widgets[2];
  b.link(n(k.widgets[2]), 'INHERITS_FROM', n(h('rope')));
  const atticLetter = keyed('atticLetter', element({ holder: n(sup('toy')), d: 'attic-letter', name: 'Attic Letter', author: OTHER, tags: [['a', addr.attic]] }));
  b.link(b.tagsOf(atticLetter).find((t) => t.props.type === 'a'), 'REFERENCES', n(h('attic')));

  // concepts refused for a part
  const theirs = b.lettered({ uuid: `39999:${OTHER}:shed-door`, labels: ['ListItem', 'Property'], name: 'door', author: OTHER, tags: [['d', 'shed-door'], ['name', 'door']] });
  keyed('shedDoor', theirs);
  b.link(theirs, 'IS_A_PROPERTY_OF', n(made.shed.nodes.primaryProperty));
  const barnPerson = keyed('barnPerson', b.add(['NostrUser', 'TapestryNode'], { pubkey: '9b'.repeat(32), tapestryKey: b.key() }));
  b.link(barnPerson, 'IS_THE_CONCEPT_GRAPH_FOR', n(h('barn')));
  keyed('siloPlaceholder', placeholder(`39999:${TA}:silo-schema-not-here`, ['NostrEvent', 'JSONSchema']));
  b.link(n(node.siloPlaceholder), 'IS_THE_JSON_SCHEMA_FOR', n(h('silo')));
  keyed('hollowHeader', placeholder(`39998:${TA}:hollow`, ['NostrEvent', 'ListHeader']));
  b.link(n(made.hut.nodes.conceptGraph), 'IS_THE_CONCEPT_GRAPH_FOR', n(h('igloo')));
  keyed('tentTapestry', element({ holder: tapestrySup, d: 'tent-tapestry', name: 'Tent Tapestry', json: listing('tent', []) }));
  b.link(n(node.tentTapestry), 'IS_THE_CONCEPT_GRAPH_FOR', n(h('tent')));
  b.link(n(prop.roof), 'IS_A_PROPERTY_OF', n(made.manor.nodes.primaryProperty));
  const stray = keyed('lodgeStray', b.eventless({ uuid: `39999:${TA}:lodge-stray`, labels: ['ListItem'], name: 'stray', tags: [['d', 'lodge-stray'], ['name', 'stray']] }));
  b.link(stray, 'IS_A_PROPERTY_OF', n(made.lodge.nodes.primaryProperty));
  b.link(n(sup('toy')), 'HAS_ELEMENT', stray);
  b.removeNode(n(sup('cave')));

  // garden: its superset under word's, which create-concept made (story graph-operations-first-slice #104), where this
  // seed linked it by hand before; its superset and properties set also labelled Set
  for (const key of [sup('garden'), made.garden.nodes.properties]) { const x = n(key); if (!x.labels.includes('Set')) x.labels.push('Set'); }
  const gardenSup = n(sup('garden'));
  const aSet = (id, { uuid, name = null, author = TA, labels = ['NostrEvent', 'ListItem', 'Set'], lettered = true, hollow = false, tagged = true }) => {
    const x = b.add([...labels, 'TapestryNode'], { uuid, kind: 39999, pubkey: author, ...(name !== null ? { name } : {}), ...(hollow ? {} : { created_at: 1763000000 }), ...(lettered ? { id: crypto.createHash('sha256').update(uuid || name || id).digest('hex') } : {}), tapestryKey: b.key() });
    if (!uuid) delete x.props.uuid;
    else if (tagged) [['d', uuid.split(':').slice(2).join(':')], ...(name !== null ? [['name', name]] : []), ['z', `39998:${TA}:set`], ['s', gardenSup.props.uuid]].forEach((t, i) => b.tag(x, t, i));
    set[id] = x.props.tapestryKey;
    b.link(gardenSup, 'IS_A_SUPERSET_OF', x);
    b.link(n(k.supersets.set), 'HAS_ELEMENT', x);
    return x;
  };
  aSet('old', { uuid: `39999:${TA}:old-bed`, name: 'old bed' }).props.tapestryJsonUpdatedAt = 1763000003;
  aSet('owners', { uuid: `39999:${OWNER}:owners-bed`, name: 'owners bed', author: OWNER });
  aSet('peers', { uuid: `39999:${OTHER}:peers-bed`, name: 'peers bed', author: OTHER });
  aSet('hollow', { uuid: `39999:${TA}:hollow-bed`, name: null, hollow: true, tagged: false });
  aSet('person', { uuid: `39999:${TA}:person-bed`, name: 'person bed', author: '9c'.repeat(32), labels: ['NostrUser', 'Set'], lettered: false });
  aSet('card', { uuid: null, name: 'card set', labels: ['Set'], lettered: false });
  b.link(n(sup('interest')), 'HAS_ELEMENT', n(set.rose));
  b.link(n(sup('interest')), 'HAS_ELEMENT', n(set.dream));
  b.link(n(set.pea), 'ENUMERATES', n(prop.maker));
  b.editJson(n(node.nook), (j) => { j.place.kind = ref(set.dream); });
  const kingLetter = keyed('kingLetter', element({ holder: n(sup('toy')), d: 'king-letter', name: 'King Letter', author: OTHER, tags: [['a', n(set.king).props.uuid]] }));
  b.link(b.tagsOf(kingLetter).find((t) => t.props.type === 'a'), 'REFERENCES', n(set.king));

  s.log = [];
  return { state: s, k, made, set, el, prop, node, addr, lmdb };
}

/** A copy of the prepared state in a folder of the calling suite: { file, dir, p }. `mutate(state, p, builder)` changes it first. */
async function fresh(label, { mutate = null, store = false, failures = null } = {}) {
  const p = await prepared();
  const s = copy(p.state);
  if (failures) s.failures = failures;
  if (mutate) mutate(s, p, P.over(s));
  s.log = [];
  const dir = S.tmp(`${label}-`);
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, s);
  if (store) D.storeEntries(dir, p.lmdb);
  return { file, dir, p, before: CG.readState(file) };
}

/** One harness run over `file` on the Cypher engine: graphOpsSuite's answered. */
function runOn(file, requests, { cli = [], spy = false, env = null } = {}) {
  const dir = path.dirname(file);
  return S.answered(S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, cli }] }, { dir, env }));
}

// ── reading a state ──
const nodeOf = (s, key) => s.nodes.find((x) => x.props.tapestryKey === key) || null;
const keyOfEid = (s, eid) => { const x = s.nodes.find((y) => y.eid === eid); return x ? x.props.tapestryKey : null; };
const isEntry = (x) => x.labels.includes('GraphChange');
const WIRING = Object.freeze({
  IS_THE_JSON_SCHEMA_FOR: 'jsonSchema', IS_THE_PRIMARY_PROPERTY_FOR: 'primaryProperty', IS_THE_PROPERTIES_SET_FOR: 'properties',
  IS_THE_PROPERTY_TREE_GRAPH_FOR: 'propertyTreeGraph', IS_THE_CORE_GRAPH_FOR: 'coreNodesGraph', IS_THE_CONCEPT_GRAPH_FOR: 'conceptGraph',
});

/**
 * A concept's parts as the story's AC1 counts them, read from a state: [{ key, role }]: its header, every node wired to it
 * by one of the seven types, and every Property node with a chain of IS_A_PROPERTY_OF, through Property nodes, to one of
 * its primary properties or JSON schemas (role 'property').
 */
function partsOf(s, headerKey) {
  const h = nodeOf(s, headerKey);
  if (!h) return [];
  const out = [{ key: headerKey, role: 'conceptHeader', eid: h.eid }];
  for (const r of s.rels) {
    if (r.type === 'IS_THE_CONCEPT_FOR' && r.from === h.eid) out.push({ key: keyOfEid(s, r.to), role: 'superset', eid: r.to });
    else if (WIRING[r.type] && r.to === h.eid) out.push({ key: keyOfEid(s, r.from), role: WIRING[r.type], eid: r.from });
  }
  const have = new Set(out.map((x) => x.eid));
  let frontier = out.filter((x) => x.role === 'primaryProperty' || x.role === 'jsonSchema').map((x) => x.eid);
  while (frontier.length) {
    const next = [];
    for (const r of s.rels) {
      if (r.type !== 'IS_A_PROPERTY_OF' || !frontier.includes(r.to) || have.has(r.from)) continue;
      const c = s.nodes.find((x) => x.eid === r.from);
      if (!c || !c.labels.includes('Property')) continue;
      have.add(c.eid);
      out.push({ key: c.props.tapestryKey, role: 'property', eid: c.eid });
      next.push(c.eid);
    }
    frontier = next;
  }
  return out;
}

/** The tags only the nodes keyed `keys` have, as nodes. */
function ownTagsOf(s, keys) {
  const eids = new Set(keys.map((x) => nodeOf(s, x)).filter(Boolean).map((x) => x.eid));
  const tags = new Set(s.rels.filter((r) => r.type === 'HAS_TAG' && eids.has(r.from)).map((r) => r.to));
  const shared = new Set(s.rels.filter((r) => r.type === 'HAS_TAG' && !eids.has(r.from)).map((r) => r.to));
  return s.nodes.filter((x) => tags.has(x.eid) && !shared.has(x.eid) && x.labels.includes('NostrEventTag'));
}

/** What a delete of the nodes keyed `keys` must leave, and take: { nodes, rels, tags, goneRels }. */
function without(s, keys) {
  const tags = ownTagsOf(s, keys);
  const gone = new Set([...keys.map((x) => nodeOf(s, x).eid), ...tags.map((x) => x.eid)]);
  return {
    nodes: s.nodes.filter((x) => !gone.has(x.eid)),
    rels: s.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to)),
    tags,
    goneRels: s.rels.filter((r) => gone.has(r.from) || gone.has(r.to)),
    gone,
  };
}

const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) && typeof v.$int === 'string' ? Number(v.$int) : Array.isArray(v) ? v.map(plain) : v);
const sortKeys = (o) => Object.fromEntries(Object.keys(o || {}).sort().map((x) => [x, plain(o[x])]));
/** A graph as sets of lines, by tapestryKey and without its change entries, so two graphs compare without internal ids. */
function canon(s) {
  const keys = new Map(s.nodes.map((x) => [x.eid, x.props.tapestryKey]));
  return {
    nodes: s.nodes.filter((x) => !isEntry(x)).map((x) => show([[...x.labels].sort(), sortKeys(x.props)])).sort(),
    rels: s.rels.map((r) => show([r.type, keys.get(r.from), keys.get(r.to), sortKeys(r.props)])).sort(),
  };
}
/** The first difference between two graphs (canon), in words, or null when they are the same. */
function diff(a, b) {
  const x = canon(a), y = canon(b);
  for (const what of ['nodes', 'rels']) {
    const extra = minus(x[what], y[what]);
    const missing = minus(y[what], x[what]);
    if (extra.length || missing.length) return `${what}: ${extra.length} only in the first (${extra.slice(0, 2).join(' ; ').slice(0, 400)}), ${missing.length} only in the second (${missing.slice(0, 2).join(' ; ').slice(0, 400)})`;
  }
  return null;
}
/** The items of list `a` left once each item of `b` takes one out. */
function minus(a, b) {
  const n = new Map();
  for (const x of b) n.set(x, (n.get(x) || 0) + 1);
  return a.filter((x) => { const c = n.get(x) || 0; if (c) { n.set(x, c - 1); return false; } return true; });
}

/**
 * The graph an entry's node-deleted changes put back on `after`: each node with its labels and properties, its tags with
 * theirs and a HAS_TAG to each, and every relationship recorded under a node or a tag, by the tapestryKey of its other
 * end. A relationship the entry holds twice comes back twice, and one it lacks stays gone, so a graph that compares equal
 * to the one before holds each once.
 */
function rebuilt(after, changes) {
  const g = { nodes: after.nodes.map((x) => copy(x)), rels: after.rels.map((x) => copy(x)), nextEid: 1e9 };
  const byKey = new Map(g.nodes.map((x) => [x.props.tapestryKey, x]));
  const put = (labels, properties) => {
    const x = { eid: g.nextEid++, labels: [...labels], props: copy(properties) };
    assert(typeof x.props.tapestryKey === 'string' && !byKey.has(x.props.tapestryKey), `the entry records each node and tag once, with its tapestryKey; got ${show(x.props).slice(0, 200)}`);
    g.nodes.push(x);
    byKey.set(x.props.tapestryKey, x);
    return x;
  };
  const deleted = changes.filter((c) => c.change === 'node-deleted');
  const pending = [];
  const join = (from, type, to, props) => g.rels.push({ eid: g.nextEid++, type, from: from.eid, to: to.eid, props: { ...props } });
  for (const c of deleted) {
    const x = put(c.was.labels, c.was.properties);
    for (const r of c.was.relationships) pending.push([x, r]);
    for (const t of c.was.tags) {
      const tag = put(t.labels, t.properties);
      join(x, 'HAS_TAG', tag, {});
      for (const r of t.relationships) pending.push([tag, r]);
    }
  }
  for (const [x, r] of pending) {
    const other = byKey.get(r.other);
    assert(other, `the entry's ${r.type} names ${r.other} at its other end, which neither the graph nor the entry holds`);
    if (r.direction === 'out') join(x, r.type, other, r.properties); else join(other, r.type, x, r.properties);
  }
  return g;
}

/** The change entries of a state that another doesn't hold, changes parsed. */
function entriesSince(before, after) {
  const had = new Set(S.entriesOf(before).map((e) => e.tapestryKey));
  return S.entriesOf(after).filter((e) => !had.has(e.tapestryKey));
}

module.exports = {
  ROOT, TA, OWNER, ADMIN, OTHER, NOBODY, SET1, ROLES, NAMES, OP, WIRING,
  post, prepared, fresh, runOn, ref, copy, storeEntries: D.storeEntries, storedData: D.storedData,
  nodeOf, keyOfEid, partsOf, ownTagsOf, without, canon, diff, minus, rebuilt, entriesSince, sortKeys,
  transactions: CG.transactions, writeState: CG.writeState, readState: CG.readState, over: P.over, seedConcepts: C.seedConcepts,
};
