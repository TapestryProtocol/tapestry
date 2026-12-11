'use strict';
/**
 * A firmware in a test graph, put there without the firmware's files (story graph-operations-first-slice #80, AC8; ADR
 * graph-operations-first-slice/0080 Decision 10). The state is in test/helpers/graphFake.js's shape, which
 * test/helpers/cypherEngine.js shares: { nodes: [{ eid, labels, props }], rels: [{ eid, type, from, to, props }], nextEid }.
 *
 *   TYPES    the fourteen relationship types of firmware 1.0.0, { slug, alias, category }, written out here a second time
 *            on purpose: they are what the suites check the reader's kernel table against
 *   SLUGS    the seventeen concept slugs code names, written out again for the same reason; tapestry joined them with
 *            ADR tapestry-explorer-read/0003's Amendment 3, since graph list-tapestries names it
 *   TA       graphOpsSuite.js's TA, the default assistant
 *   seedFirmware(state, opts) → { state, addresses, installedAddress, lmdbEntries? }, changing `state` in place:
 *     - each of the seventeen concepts: a header at 39998:<ta>:<slug> and a superset at 39999:<ta>:<slug>-superset, joined
 *       by IS_THE_CONCEPT_FOR; a node the state already holds at either address is reused, and the link made only when
 *       it is missing;
 *     - the relationship-type concept's elements, each at 39999:<ta>:<d> (d the slug in lower case unless given), with a
 *       json tag { word, relationshipType: { slug, alias, name, category } } and HAS_ELEMENT from the concept's superset;
 *     - with `list`, the installed-firmware graph at 39999:<ta>:installed-firmware with seed-firmware's mark: its
 *       `installed` property the text of a JSON object, and a json tag holding word, graph.nodes, graph.relationships and
 *       installedFirmware { version, at, references }.
 *   opts:
 *     ta         the assistant (default TA)
 *     types      'all' (default), or the slugs of TYPES to seed
 *     change     { <slug>: { alias?, category?, json? } }: that element with other values, or `json` as its raw json tag
 *     extra      more elements, each { slug, alias, category, firmware, d?, author? }: firmware true puts it in the list;
 *                category left out leaves it out of the JSON; author (default ta) signs it, its address then
 *                39999:<author>:<d>
 *     inSet      slugs whose element is put under a set below the superset rather than in the superset itself
 *     list       false (default), or { version, at, references?, relationships?, nodes? }: references are addresses
 *                added to graph.nodes and named in installedFirmware.references; relationships are raw entries added to
 *                graph.relationships; nodes are more addresses the list names, as firmware's own
 *     offload    with list, the json tag is lmdb:<key>, and the answer's lmdbEntries is [[key, json]] for the caller to
 *                store
 *   addresses is every node the firmware has (the seventeen headers and supersets, the firmware's elements), made or
 *   reused; the list names exactly these.
 *
 *   listAlone(opts) → a state holding only the installed-firmware graph, naming opts.nodes (default none)
 *
 * It requires nothing of the server's code and reads none of the firmware's files.
 */

const crypto = require('crypto');

const TA = 'dd'.repeat(32);

const TYPES = Object.freeze([
  ['CLASS_THREAD_INITIATION', 'IS_THE_CONCEPT_FOR', 'classThread'],
  ['CLASS_THREAD_PROPAGATION', 'IS_A_SUPERSET_OF', 'classThread'],
  ['CLASS_THREAD_TERMINATION', 'HAS_ELEMENT', 'classThread'],
  ['CORE_NODE_JSON_SCHEMA', 'IS_THE_JSON_SCHEMA_FOR', 'coreNodeWiring'],
  ['CORE_NODE_PRIMARY_PROPERTY', 'IS_THE_PRIMARY_PROPERTY_FOR', 'coreNodeWiring'],
  ['CORE_NODE_PROPERTIES', 'IS_THE_PROPERTIES_SET_FOR', 'coreNodeWiring'],
  ['CORE_NODE_PROPERTY_TREE_GRAPH', 'IS_THE_PROPERTY_TREE_GRAPH_FOR', 'coreNodeWiring'],
  ['CORE_NODE_CORE_GRAPH', 'IS_THE_CORE_GRAPH_FOR', 'coreNodeWiring'],
  ['CORE_NODE_CONCEPT_GRAPH', 'IS_THE_CONCEPT_GRAPH_FOR', 'coreNodeWiring'],
  ['PROPERTY_MEMBERSHIP', 'IS_A_PROPERTY_OF', 'propertyTree'],
  ['PROPERTY_ENUMERATION', 'ENUMERATES', 'propertyTree'],
  ['AUTHORS', 'AUTHORS', 'nostr'],
  ['HAS_TAG', 'HAS_TAG', 'nostr'],
  ['REFERENCES', 'REFERENCES', 'nostr'],
].map(([slug, alias, category]) => Object.freeze({ slug, alias, category })));

const SLUGS = Object.freeze([
  'word', 'relationship', 'graph', 'set', 'concept-header', 'property', 'superset', 'primary-property', 'core-nodes-graph',
  'concept-graph', 'validation-tool', 'relationship-type', 'property-tree-graph', 'json-schema', 'properties-set', 'graph-rule',
  'tapestry',
]);

const INSTALLED_D = 'installed-firmware';
const nameOf = (slug) => slug.toLowerCase().replace(/[_-]+/g, ' ');

function seedFirmware(state, {
  ta = TA, types = 'all', change = {}, extra = [], inSet = [], list = false, offload = false,
} = {}) {
  const s = state;
  if (!Number.isInteger(s.nextEid)) s.nextEid = 1 + Math.max(0, ...s.nodes.map((n) => n.eid), ...s.rels.map((r) => r.eid));
  const at = (uuid) => s.nodes.find((n) => n.props && n.props.uuid === uuid && !n.labels.includes('NostrEventTag')) || null;
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props }; s.nodes.push(n); return n; };
  const linked = (from, type, to) => s.rels.some((r) => r.from === from.eid && r.type === type && r.to === to.eid);
  const link = (from, type, to) => { if (!linked(from, type, to)) s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const node = (uuid, labels, kind, name) => at(uuid) || add(labels, { uuid, name, kind, pubkey: ta, tapestryKey: crypto.randomUUID() });
  const addresses = [];
  const relationships = [];

  // The seventeen concepts.
  const supersets = {};
  for (const slug of SLUGS) {
    const h = node(`39998:${ta}:${slug}`, ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], 39998, nameOf(slug));
    const sup = node(`39999:${ta}:${slug}-superset`, ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], 39999, `superset for the concept of ${nameOf(slug)}s`);
    link(h, 'IS_THE_CONCEPT_FOR', sup);
    addresses.push(h.props.uuid, sup.props.uuid);
    relationships.push({ nodeFrom: { slug: h.props.uuid }, relationshipType: { slug: 'IS_THE_CONCEPT_FOR' }, nodeTo: { slug: sup.props.uuid } });
    supersets[slug] = sup;
  }

  // The relationship-type concept's elements.
  const holder = supersets['relationship-type'];
  let set = null;
  const setFor = () => {
    if (set) return set;
    set = node(`39999:${ta}:firmware-relationship-types`, ['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], 39999, 'firmware relationship types');
    link(holder, 'IS_A_SUPERSET_OF', set);
    return set;
  };
  const element = ({ slug, alias, category, d = slug.toLowerCase(), json = undefined, firmware = true, author = ta }) => {
    const uuid = `39999:${author}:${d}`;
    const value = json !== undefined ? json : JSON.stringify({
      word: { slug, name: nameOf(slug), wordTypes: ['word', 'relationshipType'] },
      relationshipType: { slug, alias, name: nameOf(slug), ...(category === undefined ? {} : { category }) },
    });
    let e = at(uuid);
    if (!e) {
      e = add(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid, name: nameOf(slug), kind: 39999, pubkey: author, tapestryKey: crypto.randomUUID() });
      const tag = add(['NostrEventTag'], { type: 'json', value });
      link(e, 'HAS_TAG', tag);
    }
    link(inSet.includes(slug) ? setFor() : holder, 'HAS_ELEMENT', e);
    if (firmware) addresses.push(uuid);
    return e;
  };
  const chosen = types === 'all' ? TYPES : TYPES.filter((t) => types.includes(t.slug));
  for (const t of chosen) element({ ...t, ...(change[t.slug] || {}) });
  for (const x of extra) element({ slug: x.slug, alias: x.alias, category: x.category, d: x.d, author: x.author, firmware: x.firmware === true });

  // The installed-firmware graph.
  const installedAddress = `39999:${ta}:${INSTALLED_D}`;
  const out = { state: s, addresses: [...new Set(addresses)], installedAddress };
  if (list) {
    const references = Array.isArray(list.references) ? list.references : [];
    const json = {
      word: { slug: 'graph--installed-firmware', name: 'graph: installed firmware', wordTypes: ['word', 'graph'] },
      graph: {
        nodes: [...out.addresses, ...(Array.isArray(list.nodes) ? list.nodes : []), ...references].map((a) => ({ slug: a, uuid: a, name: a })),
        relationships: [...relationships, ...(Array.isArray(list.relationships) ? list.relationships : [])],
        imports: [],
      },
      installedFirmware: { version: list.version === undefined ? '1.0.0' : list.version, at: list.at === undefined ? null : list.at, references },
    };
    const ig = add(['NostrEvent', 'ListItem', 'TapestryNode'], {
      uuid: installedAddress, name: 'installed firmware', kind: 39999, pubkey: ta, tapestryKey: crypto.randomUUID(),
      installed: JSON.stringify({ version: json.installedFirmware.version, at: json.installedFirmware.at }),
    });
    let value = JSON.stringify(json);
    if (offload) {
      const key = crypto.randomUUID();
      value = `lmdb:${key}`;
      out.lmdbEntries = [[key, json]];
    }
    const tag = add(['NostrEventTag'], { type: 'json', value });
    link(ig, 'HAS_TAG', tag);
    link(supersets.graph, 'HAS_ELEMENT', ig);
  }
  return out;
}

/**
 * A graph that holds only seed-firmware's installed-firmware graph, with its mark, naming `nodes` (default none): what
 * a damaged or hand-made list looks like (story graph-operations-first-slice #96, review finding 2). Nothing else is in
 * the graph. → the state.
 */
function listAlone({ ta = TA, version = '1.0.0', at = '2026-12-10T00:00:00.000Z', nodes = [] } = {}) {
  const s = { nodes: [], rels: [], failures: {}, log: [], nextEid: 1 };
  const address = `39999:${ta}:${INSTALLED_D}`;
  const json = {
    word: { slug: 'graph--installed-firmware', name: 'graph: installed firmware', wordTypes: ['word', 'graph'] },
    graph: { nodes: nodes.map((a) => ({ slug: a, uuid: a, name: a })), relationships: [], imports: [] },
    installedFirmware: { version, at, references: [] },
  };
  const ig = { eid: s.nextEid++, labels: ['NostrEvent', 'ListItem', 'TapestryNode'], props: { uuid: address, name: 'installed firmware', kind: 39999, pubkey: ta, tapestryKey: crypto.randomUUID(), installed: JSON.stringify({ version, at }) } };
  const tag = { eid: s.nextEid++, labels: ['NostrEventTag'], props: { type: 'json', value: JSON.stringify(json) } };
  s.nodes.push(ig, tag);
  s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: ig.eid, to: tag.eid, props: {} });
  return s;
}

module.exports = { TA, TYPES, SLUGS, INSTALLED_D, seedFirmware, listAlone };
