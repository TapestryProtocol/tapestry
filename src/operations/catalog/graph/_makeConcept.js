'use strict';
/**
 * A concept written: its nodes, their wiring and its property tree, in the caller's transaction, from what
 * _concepts.js's conceptNodes and _properties.js's planNewTree planned. Moved out of graph create-concept (story
 * graph-operations-first-slice #135, ADR graph-operations-first-slice/0135 Decision 2), which calls it as before, so that
 * graph promote-to-concept, whose header is a node already there, can't make a different concept.
 *
 *   CONCEPT                       the answer's concept: K.CONCEPT with firmware and light
 *   makeConcept(tx, read, plan)   writes it → { concept, properties, changes, toRefresh }: the answer's concept and
 *                                 properties, the change entry's concept-created and property-added, and each node
 *                                 whose stored Tapestry JSON is owed, in the order refreshMade brings them in line.
 *                                 plan: { built, tree, supersets, inst, createdAt, names, description, header }; header,
 *                                 { key }, is a node the caller has already made the concept's header, or left out.
 *                                 With light, it makes the header, the superset and the JSON schema node alone; have, the
 *                                 keys of those three by role, makes the rest of a light concept (_light.js, _fillOut.js;
 *                                 ADR graph-operations-first-slice/0141)
 *   refreshMade(data, setKey)     a write's afterCommit over its cacheNotRebuilt, the Properties Set first: setKey, or left
 *                                 out, the concept's in the answer
 *
 * Every read that decides whether to call it is the caller's, after the concept lock. Its name starts with `_`, so the
 * loader skips it, and it opens nothing when it loads.
 */

const K = require('./_concepts');
const E = require('./_eventless');
const P = require('./_properties');
const { refreshCopies, refreshedList } = require('./_refresh');
const { LIGHT_ROLES, OTHER_ROLES } = require('./_light');

/** The concept answered: K.CONCEPT with firmware, on this answer alone (ADR 0075 Decision 1). */
const CONCEPT = Object.freeze({
  ...K.CONCEPT,
  required: [...K.CONCEPT.required, 'firmware', 'light'],
  properties: {
    ...K.CONCEPT.properties,
    firmware: { type: 'boolean', description: "Whether it is firmware's own: its address is the assistant's for a concept of the active firmware. Property and schema writes refuse such a concept" },
    light: { type: 'boolean', description: "Whether it is light: it has its header, its superset and its JSON schema node alone, and its other core nodes are null in `nodes`. Its first property or schema write makes them" },
  },
});

/** The concept written, as above. Everything has been planned and checked: nothing here refuses. */
async function makeConcept(tx, read, { built, tree, supersets, inst, createdAt, names, description = null, header = null, light = false, have = null }) {
  const keys = { ...have };
  const making = light ? LIGHT_ROLES : have ? OTHER_ROLES : K.ROLES;
  const whole = !light;
  for (const role of making) {
    const n = tree.nodes[role] || built.nodes[role];
    if (role === 'conceptHeader' && header) { keys[role] = header.key; continue; }
    // The Properties Set is made a set (ADR graph-operations-first-slice/0127 Decision 2): its label comes with it.
    const labels = role === 'properties' ? [...n.labels, built.propertiesSet.label] : n.labels;
    keys[role] = await E.makeNode(tx, { uuid: n.uuid, kind: n.kind, labels, name: n.name, tags: n.tags, pubkey: inst.ta, createdAt });
  }
  const edge = async (from, type, to) => {
    const { rows } = await tx.run(
      `MATCH (a:TapestryNode {tapestryKey: $from}) WHERE NOT a:GraphChange
       MATCH (b:TapestryNode {tapestryKey: $to}) WHERE NOT b:GraphChange
       MERGE (a)-[r:\`${type}\`]->(b)
       RETURN count(r) AS n`,
      { from, to },
    );
    if (!rows.length || rows[0].n !== 1) throw new Error(`a ${type} relationship of the new concept found ${rows.length ? rows[0].n : 0} pairs of nodes to join, not 1`);
  };
  // The types are firmware's, through relAlias: plain names, never input.
  for (const w of built.wiring) if (keys[w.from] && keys[w.to] && [w.from, w.to].some((r) => making.includes(r))) await edge(keys[w.from], w.type, keys[w.to]);
  for (const role of making) {
    for (const s of built.memberships[role]) await edge(supersets[s], built.membershipType, keys[role]);
  }
  // R10's link (ADR graph-operations-first-slice/0104 Decisions 1 to 3): word's superset over the new superset, in
  // this transaction, under the concept lock alone. It is wiring, so the change entry keeps its eight nodes.
  if (!have) for (const s of built.under) await edge(supersets[s], K.rel().PROP, keys.superset);
  // Each field's property node, under the primary property and property's superset, as graph add-property makes one.
  const made = [];
  if (whole) for (const f of tree.fields) made.push({ ...f, key: await P.makeProperty(tx, { ...f, parent: keys.primaryProperty, inst, createdAt }) });
  // The Properties Set is a real set (story graph-operations-first-slice #127, ADR graph-operations-first-slice/0127
  // Decision 2): labelled Set, under property's superset, holding the primary property and the property nodes. Wiring too, so
  // concept-created keeps its eight nodes.
  if (whole) await K.alignPropertiesSet(tx, read, { header: keys.conceptHeader, propertiesSet: keys.properties, propertySuperset: supersets[built.propertiesSet.under], tree: [keys.primaryProperty, ...made.map((m) => m.key)] });

  const concept = {
    conceptHeader: keys.conceptHeader,
    nodes: Object.fromEntries(K.ROLES.map((r) => [r, keys[r] || null])),
    address: built.nodes.conceptHeader.uuid,
    names: { singular: names.oNames.singular, plural: names.oNames.plural },
    slug: names.oSlugs.singular,
    key: names.oKeys.singular,
    description: description || built.nodes.conceptHeader.json.conceptHeader.description,
    hasLetter: false,
    firmware: K.isFirmware(built.nodes.conceptHeader.uuid),
    light,
  };
  const listed = made.map((m) => P.madeProperty(m, { key: m.key, concept: keys.conceptHeader }));
  // Each node made, and property's superset, for afterCommit, which takes out those it brings in line (Decision 7). The
  // two sets go last, since a set's entry names its elements from their own entries.
  const named = (role) => ({ key: keys[role], name: built.nodes[role].name });
  const [{ name: supersetName }] = await read('MATCH (n:TapestryNode {tapestryKey: $key}) RETURN n.name AS name', { key: inst.superset });
  const toRefresh = light ? making.map(named) : [
    named('primaryProperty'),
    ...made.map((m) => ({ key: m.key, name: m.rec.field })),
    ...making.filter((r) => r !== 'primaryProperty' && r !== 'properties').map(named),
    named('properties'),
    { key: inst.superset, name: supersetName },
  ];
  return {
    concept,
    properties: listed.map((x) => x.property),
    changes: [
      { ...(have ? { change: 'concept-filled-out' } : { change: 'concept-created' }), concept: keys.conceptHeader, nodes: making.map((r) => keys[r]), count: making.length, name: names.oNames.singular, slug: names.oSlugs.singular },
      ...listed.map((x) => x.change),
    ],
    toRefresh,
  };
}

/**
 * The Tapestry LMDB brought in line with a concept just committed (ADR graph-operations-first-slice/0132 Decision 7).
 * The Properties Set goes first too: its entry and its elements' name each other's slugs, so its elements' need it, and
 * it needs theirs. When that first refresh fails and the later one doesn't, its elements' entries were built without
 * its slug, so they are built again.
 */
async function refreshMade(data, setKey = data.concept.nodes.properties) {
  const all = data.cacheNotRebuilt;
  // A fill's answer doesn't say which of its nodes are the set's elements, so each but the set is built again.
  const elements = new Set(data.concept ? [data.concept.nodes.primaryProperty, ...data.properties.map((p) => p.property)] : all.map((n) => n.key).filter((k) => k !== setKey));
  const first = await refreshCopies(all.filter((n) => n.key === setKey));
  const out = await refreshedList(data);
  if (!first.notRebuilt.length || out.cacheNotRebuilt.some((n) => n.key === setKey)) return out;
  const again = await refreshCopies(all.filter((n) => elements.has(n.key)));
  const behind = [...out.cacheNotRebuilt.filter((n) => !elements.has(n.key)), ...again.notRebuilt];
  return { ...out, cacheOutOfDate: behind.length > 0, cacheNotRebuilt: behind };
}

module.exports = { CONCEPT, makeConcept, refreshMade };
