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
 *     list       false (default), or { version, at, references?, relationships?, nodes?, kept? }: references are
 *                addresses added to graph.nodes and named in installedFirmware.references; relationships are raw entries
 *                added to graph.relationships; nodes are more addresses the list names, as firmware's own; kept (story
 *                graph-operations-first-slice #110) are raw entries, in graph.relationships' form, written to
 *                installedFirmware.keptRelationships
 *     offload    with list, the json tag is lmdb:<key>, and the answer's lmdbEntries is [[key, json]] for the caller to
 *                store
 *   addresses is every node the firmware has (the seventeen headers and supersets, the firmware's elements), made or
 *   reused; the list names exactly these.
 *
 *   listAlone(opts) → a state holding only the installed-firmware graph, naming opts.nodes (default none)
 *   addList(state, opts) (story graph-operations-first-slice #110) adds the installed-firmware graph alone to a state, with
 *     seed-firmware's mark, changing it in place: opts { ta, version, at, nodes, relationships, kept }, nodes as
 *     addresses, relationships and kept as raw entries; HAS_ELEMENT from the graph concept's superset when the state
 *     holds one. A state that already holds a node at the address is left as it is. → the list's address
 *
 * The rulebook in the graph (story graph-operations-first-slice #111, ADR graph-operations-first-slice/0111 Decision 9):
 *   RULES    the twelve rules of firmware 1.0.0, { number, name, status }, written out here; a test holds them to
 *            docs/GRAPH_RULES.md
 *   ruleJson(rule, over) → the JSON of a rule's element: { word, graphRule }, graphRule's words made from its name, with
 *            the fields of `over` laid over graphRule
 *   seedRulebook(state, opts) → { state, addresses }, changing `state` in place: the graph-rule concept's header at
 *     39998:<ta>:graph-rule and its superset at 39999:<ta>:graph-rule-superset, joined by IS_THE_CONCEPT_FOR (a node the
 *     state already holds at either address is reused); for each rule, an element at 39999:<author>:rule-<name>, named
 *     with the rule's name, signed by the author, with a json tag, under the superset by HAS_ELEMENT. opts:
 *       ta       the assistant (default TA)
 *       rules    'all' (default), or the names of RULES to seed
 *       change   { <name>: { graphRule?, json? } }: fields laid over that rule's graphRule, or `json` as its raw json tag
 *       extra    more elements, each { name, number, status, author?, d?, nodeName?, json? }: author defaults to ta, d to
 *                rule-<name>, nodeName to name; json, the raw json tag, to the text of ruleJson
 *       inSet    names whose element is put under a set below the superset, joined by IS_A_SUPERSET_OF
 *     addresses is every element it made, for seedFirmware's list.nodes
 *   rulebookRows(ta) → the twelve rows the reader's read of the rulebook answers over seedRulebook(emptyState, { ta }):
 *            { address, author, name, json }, json the text of ruleJson(rule)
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
      installedFirmware: {
        version: list.version === undefined ? '1.0.0' : list.version, at: list.at === undefined ? null : list.at, references,
        ...(Array.isArray(list.kept) ? { keptRelationships: list.kept } : {}),
      },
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

function addList(state, { ta = TA, version = '1.0.0', at = null, nodes = [], relationships = [], kept = [], references = [] } = {}) {
  const s = state;
  if (!Number.isInteger(s.nextEid)) s.nextEid = 1 + Math.max(0, ...s.nodes.map((n) => n.eid), ...s.rels.map((r) => r.eid));
  const address = `39999:${ta}:${INSTALLED_D}`;
  const find = (uuid) => s.nodes.find((n) => n.props && n.props.uuid === uuid && !n.labels.includes('NostrEventTag')) || null;
  if (find(address)) return address;
  const json = {
    word: { slug: 'graph--installed-firmware', name: 'graph: installed firmware', wordTypes: ['word', 'graph'] },
    graph: { nodes: [...new Set(nodes)].map((a) => ({ slug: a, uuid: a, name: a })), relationships: [...relationships], imports: [] },
    installedFirmware: { version, at, references: [...references], keptRelationships: [...kept] },
  };
  const ig = { eid: s.nextEid++, labels: ['NostrEvent', 'ListItem', 'TapestryNode'], props: { uuid: address, name: 'installed firmware', kind: 39999, pubkey: ta, tapestryKey: crypto.randomUUID(), installed: JSON.stringify({ version, at }) } };
  const tag = { eid: s.nextEid++, labels: ['NostrEventTag'], props: { type: 'json', value: JSON.stringify(json) } };
  s.nodes.push(ig, tag);
  s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: ig.eid, to: tag.eid, props: {} });
  const graphSuperset = find(`39999:${ta}:graph-superset`);
  if (graphSuperset) s.rels.push({ eid: s.nextEid++, type: 'HAS_ELEMENT', from: graphSuperset.eid, to: ig.eid, props: {} });
  return address;
}

/**
 * The list a harness adds to a graph kept in a file, when the spec leaves the list out (story
 * graph-operations-first-slice #110, ADR 0110 Decision 11): with no list in the graph and the kernel's headers there,
 * a list naming those headers, their supersets, the kernel's relationship-type elements and the rulebook's elements
 * (the graph's, or with none the twelve the harness answers in its place), with `given`'s nodes,
 * relationships and kept relationships added (given.version and given.at, when set, are the list's). `fake` is
 * graphFake.js or cypherGraphFake.js. Nothing is added when the graph has a list, or has neither headers nor `given`.
 * → null when nothing was added, or a token for takeBackDefaultList.
 */
function addDefaultList(fake, stateFile, { ta = TA, given = null } = {}) {
  if (given === false) return null;
  given = given && typeof given === 'object' ? given : null;
  const st = fake.readState(stateFile);
  const nextEidBefore = Object.prototype.hasOwnProperty.call(st, 'nextEid') ? st.nextEid : undefined;
  const at = (uuid) => st.nodes.find((n) => n.props && n.props.uuid === uuid && !n.labels.includes('NostrEventTag')) || null;
  if (at(`39999:${ta}:${INSTALLED_D}`)) return null;
  const byEid = new Map(st.nodes.map((n) => [n.eid, n]));
  const out = (n, type) => st.rels.filter((r) => r.from === n.eid && r.type === type).map((r) => byEid.get(r.to)).filter(Boolean);
  const nodes = [];
  const relationships = [];
  for (const slug of SLUGS) {
    const h = at(`39998:${ta}:${slug}`);
    if (!h) continue;
    nodes.push(h.props.uuid);
    for (const sup of out(h, 'IS_THE_CONCEPT_FOR')) {
      if (typeof sup.props.uuid !== 'string') continue;
      nodes.push(sup.props.uuid);
      relationships.push({ nodeFrom: { slug: h.props.uuid }, relationshipType: { slug: 'IS_THE_CONCEPT_FOR' }, nodeTo: { slug: sup.props.uuid } });
    }
  }
  if (!nodes.length && !given) return null;
  // The relationship-type elements the reader takes for firmware's with no list.
  const kernelSlugs = new Set(TYPES.map((t) => t.slug));
  const rt = at(`39998:${ta}:relationship-type`);
  const seen = new Set();
  const walk = (n) => {
    if (seen.has(n.eid)) return;
    seen.add(n.eid);
    for (const e of out(n, 'HAS_ELEMENT')) {
      if (e.props.pubkey !== ta || typeof e.props.uuid !== 'string') continue;
      const tag = out(e, 'HAS_TAG').find((t) => t.props.type === 'json');
      let slug = null;
      try { slug = JSON.parse(tag.props.value).relationshipType.slug; } catch { /* not a type */ }
      if (kernelSlugs.has(slug)) nodes.push(e.props.uuid);
    }
    for (const x of out(n, 'IS_A_SUPERSET_OF')) walk(x);
  };
  if (rt) for (const sup of out(rt, 'IS_THE_CONCEPT_FOR')) walk(sup);
  // The rulebook's elements the reader takes for firmware's with no list (story graph-operations-first-slice #111): the
  // assistant's, on the graph-rule concept's class thread; with none there, those of the rulebook the harness answers in
  // the graph's place (rulebookRows), which seed-firmware's list of firmware 1.0.0 names.
  const rules = [];
  const ruleSeen = new Set();
  const ruleWalk = (n) => {
    if (ruleSeen.has(n.eid)) return;
    ruleSeen.add(n.eid);
    for (const e of out(n, 'HAS_ELEMENT')) if (e.props.pubkey === ta && typeof e.props.uuid === 'string') rules.push(e.props.uuid);
    for (const x of out(n, 'IS_A_SUPERSET_OF')) ruleWalk(x);
  };
  const gr = at(`39998:${ta}:${RULE_SLUG}`);
  if (gr) for (const sup of out(gr, 'IS_THE_CONCEPT_FOR')) ruleWalk(sup);
  nodes.push(...(rules.length ? rules : rulebookRows(ta).map((r) => r.address)));
  addList(st, {
    ta,
    version: given && given.version !== undefined ? given.version : '1.0.0',
    at: given && given.at !== undefined ? given.at : null,
    nodes: [...nodes, ...((given && given.nodes) || [])],
    relationships: [...relationships, ...((given && given.relationships) || [])],
    kept: (given && given.kept) || [],
  });
  fake.writeState(stateFile, st);
  const list = st.nodes.find((n) => n.props && n.props.uuid === `39999:${ta}:${INSTALLED_D}` && !n.labels.includes('NostrEventTag'));
  const rels = st.rels.filter((r) => r.from === list.eid || r.to === list.eid);
  const nodes2 = [list, ...rels.filter((r) => r.type === 'HAS_TAG' && r.from === list.eid).map((r) => st.nodes.find((n) => n.eid === r.to))];
  return { nodes: JSON.stringify(nodes2), rels: JSON.stringify(rels), nextEidBefore, nextEidAfter: st.nextEid };
}

/**
 * Takes out the list addDefaultList added, when the run left it as it was added: its node, its json tag and their
 * relationships, and the state's nextEid when nothing since took an eid. So a suite that compares the graph before a
 * run with the graph after it sees no list it didn't put there. A list the run changed (seed-firmware writes its own)
 * stays. `token` is addDefaultList's answer. → true when it was taken out.
 */
function takeBackDefaultList(fake, stateFile, token) {
  if (!token) return false;
  const st = fake.readState(stateFile);
  const nodes = JSON.parse(token.nodes);
  const rels = JSON.parse(token.rels);
  const ids = new Set(nodes.map((n) => n.eid));
  const now = st.nodes.filter((n) => ids.has(n.eid));
  const nowRels = st.rels.filter((r) => ids.has(r.from) || ids.has(r.to));
  const byEid = (a, b) => a.eid - b.eid;
  if (JSON.stringify([...now].sort(byEid)) !== JSON.stringify([...nodes].sort(byEid))) return false;
  if (JSON.stringify([...nowRels].sort(byEid)) !== JSON.stringify([...rels].sort(byEid))) return false;
  st.nodes = st.nodes.filter((n) => !ids.has(n.eid));
  st.rels = st.rels.filter((r) => !(ids.has(r.from) || ids.has(r.to)));
  if (st.nextEid === token.nextEidAfter) {
    if (token.nextEidBefore === undefined) delete st.nextEid;
    else st.nextEid = token.nextEidBefore;
  }
  fake.writeState(stateFile, st);
  return true;
}

// ── the rulebook (story graph-operations-first-slice #111) ──

const RULES = Object.freeze([
  [1, 'tapestry-key-unique', 'enforced'],
  [2, 'relationship-type-allowed', 'enforced'],
  [3, 'field-mark-allowed', 'enforced'],
  [4, 'concept-slug-unique', 'enforced'],
  [5, 'class-thread-acyclic', 'enforced'],
  [6, 'set-has-a-parent', 'enforced'],
  [7, 'element-fits-schema', 'enforced'],
  [8, 'node-has-a-concept', 'enforced'],
  [9, 'tapestry-link-names-a-node', 'proposed'],
  [10, 'enumerated-value-allowed', 'enforced'],
  [11, 'property-has-one-parent', 'enforced'],
  [12, 'word-types-hold-concept-keys', 'enforced'],
].map(([number, name, status]) => Object.freeze({ number, name, status })));

const RULE_SLUG = 'graph-rule';

function ruleJson({ number, name, status }, over = {}) {
  return {
    word: { slug: name, name, wordTypes: ['word', 'graphRule'] },
    graphRule: {
      name, number, status,
      says: `${name} says`,
      kind: `${name} kind`,
      refusesOrReports: `${name} refuses or reports`,
      enforcedBy: `${name} enforced by`,
      source: `${name} source`,
      ...over,
    },
  };
}

function seedRulebook(state, { ta = TA, rules = 'all', change = {}, extra = [], inSet = [] } = {}) {
  const s = state;
  if (!Number.isInteger(s.nextEid)) s.nextEid = 1 + Math.max(0, ...s.nodes.map((n) => n.eid), ...s.rels.map((r) => r.eid));
  const at = (uuid) => s.nodes.find((n) => n.props && n.props.uuid === uuid && !n.labels.includes('NostrEventTag')) || null;
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props }; s.nodes.push(n); return n; };
  const linked = (from, type, to) => s.rels.some((r) => r.from === from.eid && r.type === type && r.to === to.eid);
  const link = (from, type, to) => { if (!linked(from, type, to)) s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const node = (uuid, labels, kind, name, author = ta) => at(uuid) || add(labels, { uuid, name, kind, pubkey: author, tapestryKey: crypto.randomUUID() });

  const header = node(`39998:${ta}:${RULE_SLUG}`, ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], 39998, 'graph rule');
  const superset = node(`39999:${ta}:${RULE_SLUG}-superset`, ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], 39999, 'superset for the concept of graph rules');
  link(header, 'IS_THE_CONCEPT_FOR', superset);
  let set = null;
  const setFor = () => {
    if (set) return set;
    set = node(`39999:${ta}:graph-rules-kept-apart`, ['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], 39999, 'graph rules kept apart');
    link(superset, 'IS_A_SUPERSET_OF', set);
    return set;
  };
  const addresses = [];
  const element = ({ name, number, status, author = ta, d = `rule-${name}`, nodeName = name, json, graphRule = {} }) => {
    const uuid = `39999:${author}:${d}`;
    const value = json !== undefined ? json : JSON.stringify(ruleJson({ number, name, status }, graphRule));
    let e = at(uuid);
    if (!e) {
      e = add(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid, name: nodeName, kind: 39999, pubkey: author, tapestryKey: crypto.randomUUID() });
      link(e, 'HAS_TAG', add(['NostrEventTag'], { type: 'json', value }));
    }
    link(inSet.includes(name) ? setFor() : superset, 'HAS_ELEMENT', e);
    addresses.push(uuid);
    return e;
  };
  const chosen = rules === 'all' ? RULES : RULES.filter((r) => rules.includes(r.name));
  for (const r of chosen) element({ ...r, ...(change[r.name] || {}) });
  for (const x of extra) element(x);
  return { state: s, addresses: [...new Set(addresses)] };
}

function rulebookRows(ta = TA) {
  return RULES.map((r) => ({ address: `39999:${ta}:rule-${r.name}`, author: ta, name: r.name, json: JSON.stringify(ruleJson(r)) }));
}

module.exports = { TA, TYPES, SLUGS, INSTALLED_D, RULES, seedFirmware, listAlone, addList, addDefaultList, takeBackDefaultList, ruleJson, seedRulebook, rulebookRows };
