'use strict';
/**
 * graph delete-set — delete one of this instance's own sets, once nothing is in it and nothing depends on it (catalog §2,
 * Sets; story graph-operations-first-slice #17, AC9 to AC11; ADR graph-operations-first-slice/0017 Decision 12).
 *
 * A write through the write path (src/operations/write.js), with no guard, by delete-concept's steps (_removal.js) for a
 * set alone. It locks the header of each concept whose class thread reaches the set, which is what create-element into
 * it locks, then the set. A set's last parent goes with it, which unlink-set refuses to take out while the set holds
 * anything. It signs nothing.
 */

const { refusal } = require('../../refusal');
const K = require('./_concepts');
const S = require('./_sets');
const X = require('./_elements');
const N = require('./_nodes');
const D = require('./_removal');

const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'A set that names no node of the graph (a change entry is not one), and whose deletion no change entry records' });
const NOT_A_SET = Object.freeze({ code: 'not-a-set', status: 409, when: "A set that isn't one: an element, a concept header, a concept's superset or properties set (graph delete-concept), a node with no address, such as one of the trust pipeline's card sets, or any other node" });
const FIRMWARE_NODE = Object.freeze({ code: 'firmware-node', status: 409, when: "One of firmware's own sets, which the installed-firmware list names and a firmware reinstall would make again, the set of marked fields among them; the refusal names the list" });

const SET = Object.freeze({
  type: 'object',
  required: ['tapestryKey', 'name', 'address', 'parents'],
  properties: {
    tapestryKey: { type: 'string', description: "The set's tapestryKey" },
    name: { type: 'string', nullable: true, description: 'Its name' },
    address: { type: 'string', nullable: true, description: 'Its nostr address' },
    parents: { type: 'array', items: { type: 'string' }, description: 'The tapestryKey of each superset or set it was directly under; empty for already-gone' },
  },
});

const labelOf = (name, at) => (name ? `The set "${name}" (${at})` : `The set ${at}`);

/** No node has the key: already-gone, from the entry that records the deletion of a set, or unknown-node (Decision 8). */
async function repeatOf(read, key) {
  const found = await N.removalOf(read, key, 'node-deleted');
  const was = found && found.change.was && typeof found.change.was === 'object' ? found.change.was : {};
  const labels = Array.isArray(was.labels) ? was.labels : [];
  if (!found || !labels.includes('Set') || labels.includes('Superset')) {
    throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${key}, which set names, and no change entry records a set's deletion by it. Nothing changed.`, { input: 'set' });
  }
  const props = was.properties && typeof was.properties === 'object' ? was.properties : {};
  const name = typeof props.tapestryValue === 'string' && props.tapestryValue ? props.tapestryValue : typeof props.name === 'string' && props.name ? props.name : null;
  const address = typeof props.uuid === 'string' ? props.uuid : null;
  return { data: { set: { tapestryKey: key, name, address, parents: [] }, ...D.goneAnswer(found, labelOf(name, address || key)) }, changes: [] };
}

/** Refuse not-a-set, saying what the node is and which operation deletes it. */
function notASet(facts, hit) {
  const label = N.labelOf(facts);
  let why = `${label} is neither a set nor a part of a concept: it is an element, or a node of another kind. graph delete-node deletes an element`;
  if (hit && hit.slug === 'concept-header') why = `${label} is a concept header. graph delete-concept deletes its concept, with its core nodes`;
  else if (hit && hit.slug === 'property') why = `${label} is ${hit.what}. graph remove-property takes it out of its concept`;
  else if (hit && hit.slug === 'graph-rule') why = `${label} is ${hit.what}, which firmware installs from the rulebook`;
  else if (hit && hit.slug !== 'set') why = `${label} is ${hit.what}, which goes with its concept: graph delete-concept deletes it with the rest`;
  else if (hit || !facts.uuid) why = `${label} has no address, so it isn't a set of the concept graph, as the trust pipeline's card sets aren't`;
  return refusal(NOT_A_SET.code, `${why}. Nothing changed.`, { input: 'set' });
}

module.exports = {
  group: 'graph',
  name: 'delete-set',
  kind: 'write',
  access: 'owner-and-admins',
  summary: "Delete one of this instance's own sets, once nothing is in it and nothing depends on it; a dry run lists everything in its way",
  description: [
    "Deletes the set whose tapestryKey is `set`, one of this instance's own, with its tags, its links to its parents, its last one included, and its memberships. No other node is deleted. Nothing is signed or sent anywhere.",
    "Call it with `dryRun: true` first. It changes nothing, and answers `would-delete` with what would go, or `blocked` with `reasons`, everything in its way, each with how many, the first nodes and the way on. Without `dryRun`, the first of them is the refusal: elements, sets or concepts in it (`not-empty`); a field whose allowed values are its elements, a field elsewhere that names it, or a graph element that lists it (`in-use`); another author's letter that points at it (`claimed`); and a plain link, one of any other type, between it and another node (`still-linked`). `withLinks: true` takes plain links with it, and clears nothing else.",
    "It refuses a node that isn't a set (`not-a-set`: a concept's superset and properties set among them, which `graph delete-concept` deletes), one that isn't this instance's own (`not-own-node`, `person-node`, `placeholder-node`), one of firmware's sets (`firmware-node`), and one whose delete would remove more than 10,000 relationships (`too-many-relationships`). A dry run is refused these too.",
    "Its change entry keeps the set whole, so `graph history` shows what went. No operation puts it back yet. The same call again changes nothing and records nothing (`already-gone`). Its letter, if it has one, stays wherever it was sent, and importing it makes the set again, as a new node: `letters` names it. The derive step's cached copy stays until `cache rebuild` (to come): `caches` names it.",
  ].join('\n\n'),
  inputs: {
    set: N.keyInput("The tapestryKey of the set to delete: one of this instance's own"),
    ...D.INPUTS,
  },
  result: {
    description: 'What happened, or would; the set, and each node that went or would go (`nodes`); the relationships that ended at nodes that stay (`relationships`); how many of each went; everything in its way, for a blocked dry run; the letters and cached copies that stay; for a repeat, the entry that records its deletion; and the change entry this call recorded (null when it changed nothing)',
    schema: {
      type: 'object',
      required: ['outcome', 'set', 'nodes', 'relationships', 'counts', 'reasons', 'letters', 'caches', 'deletion', 'change'],
      properties: { ...D.RESULT, set: SET },
    },
  },
  refusals: [D.NOT_INSTALLED, UNKNOWN_NODE, NOT_A_SET, N.PERSON_NODE, N.PLACEHOLDER_NODE, N.NOT_OWN_NODE, FIRMWARE_NODE, D.TOO_MANY, D.NOT_EMPTY, D.IN_USE, D.CLAIMED, D.STILL_LINKED],
  guards: [],
  repeatKey: ['set'],

  async apply(inputs, ctx) {
    const { tx } = ctx;
    const read = (cypher, params) => tx.read(cypher, params);
    const key = inputs.set;

    // 1. Installed. 2. The locks (Decision 12): the headers whose class threads reach the set, then the set.
    await D.requireInstalled(read);
    if (inputs.dryRun !== true) {
      const reaching = (await X.conceptsReaching(read, key)).map((c) => c.concept);
      const reserved = new Set((await K.headersByKey(read, reaching)).filter((h) => X.RESERVED_KEYS.includes(h.oKey)).map((h) => h.key));
      await D.lockNodes(tx, [...reaching.filter((k) => !reserved.has(k)).sort(), key]);
    }

    // 3 and 4. The set, and whether it is the instance's to delete.
    const whole = await D.nodesWhole(read, [key]);
    if (!whole.size) return repeatOf(read, key);
    const parts = [{ key, role: 'set' }];
    const facts = D.factsFor(parts, whole);
    const f = facts.get(key);
    const concepts = await D.conceptsFor(read, [key]);
    const hit = X.changedElsewhere({ conceptUuids: concepts.addresses.get(key) || [], labels: f.labels, uuid: f.uuid });
    const isSet = !!hit && hit.slug === 'set' && S.kindOf({ uuid: f.uuid, labels: f.labels }) === 'set';
    const wired = isSet ? await wiredAsCore(read, key) : null;
    if (!isSet || wired) throw notASet(f, wired ? { slug: 'core', what: wired === K.rel().INIT ? "wired as a concept's superset" : `wired to a concept header by ${wired}, as a core node is` } : hit);
    N.refuseUnlessOwn(f, { input: 'set' });
    const file = S.firmwareSetOf(f.uuid);
    const label = labelOf(f.name, f.uuid || key);
    if (file) throw refusal(FIRMWARE_NODE.code, `${label} is one of firmware's own sets, which the installed-firmware list (${file}) names: a firmware reinstall would make it again, so it changes in firmware's definition, through lifecycle seed-firmware, never here. Nothing changed.`, { input: 'set' });

    // 5 to 8.
    const parents = [...new Set((await S.parentsOf(read, [key])).map((p) => p.parent))].sort();
    const done = await D.carryOut(ctx, inputs, { parts, facts, whole, conceptsOf: concepts.of, label, input: 'set' });
    return { data: { ...done.data, set: { tapestryKey: key, name: f.name, address: f.uuid, parents } }, changes: done.changes };
  },
};

/** The type by which a node is wired to a concept header as one of its core nodes, as an imported properties set or superset labelled Set is; or null. */
async function wiredAsCore(read, key) {
  const T = K.rel();
  const rows = await read(
    `MATCH (n:TapestryNode {tapestryKey: $key})-[r:${[T.INIT, T.SCHEMA, T.PRIMARY, T.PROPERTIES, T.TREE, T.CORE, T.GRAPH].join('|')}]-(h) RETURN type(r) AS type LIMIT 1`,
    { key },
  );
  return rows.length ? rows[0].type : null;
}
