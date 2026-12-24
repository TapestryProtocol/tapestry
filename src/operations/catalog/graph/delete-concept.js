'use strict';
/**
 * graph delete-concept — delete one of this instance's own concepts whole, once nothing depends on it (catalog §2,
 * Concepts; story graph-operations-first-slice #17, AC1–AC8, AC10 and AC11; ADR graph-operations-first-slice/0017).
 *
 * A write through the write path (src/operations/write.js), with no guard. In one transaction it locks the header and
 * its supersets, finds the concept's parts and locks the rest of them, refuses what isn't the instance's own to delete, reads the parts whole, works
 * out everything in the way, and deletes them when nothing is. Its entry names the concept and holds each node as it
 * was. A dry run answers what the call would do, and locks nothing. It signs nothing.
 *
 * A load-bearing delete (story firmware-safety-switch #4, ADR firmware-safety-switch/0004 § 1a): its refusal names its
 * case, `loadBearing: 'concept'`, and accepted with acceptBreaking, its would-delete and deleted answers say so.
 */

const { refusal } = require('../../refusal');
const K = require('./_concepts');
const N = require('./_nodes');
const D = require('./_removal');
const { HAS_ATOMS } = require('./_atoms');
const FS = require('./_firmwareSafety');

const UNKNOWN_CONCEPT = Object.freeze({ code: 'unknown-concept', status: 404, when: 'A concept that names no concept header (a node labelled ConceptHeader, or ListHeader), and whose deletion no change entry records' });
const FIRMWARE_CONCEPT = Object.freeze({ code: 'firmware-concept', status: 409, when: `A firmware concept, which a firmware reinstall would make again from its definition: lifecycle seed-firmware is how those change; ${FS.LOCK_WHEN}` });
const NAME_KEYED = Object.freeze({ code: 'name-keyed', status: 409, when: "A concept the server finds by its name (the Dictionary's NAME_KEYED_CONCEPTS)" });

const CONCEPT = Object.freeze({
  type: 'object',
  required: ['conceptHeader', 'name', 'slug', 'key', 'address'],
  properties: {
    conceptHeader: { type: 'string', description: "The tapestryKey of the concept's header" },
    name: { type: 'string', nullable: true, description: 'Its singular name' },
    slug: { type: 'string', nullable: true, description: 'Its slug' },
    key: { type: 'string', nullable: true, description: "Its key, what its elements' JSON was filed under; null for already-gone" },
    address: { type: 'string', nullable: true, description: "The header's nostr address" },
  },
});
const ROLES = (description) => ({ type: 'array', items: { type: 'string', enum: K.ROLES.filter((r) => r !== 'conceptHeader') }, description });

const labelOf = (name, at) => (name ? `The concept "${name}" (${at})` : `The concept ${at}`);

/** No header has the key: already-gone, from the entry that records its deletion, or unknown-concept (Decision 8). */
async function repeatOf(read, key) {
  const found = await N.removalOf(read, key, 'concept-deleted');
  if (!found) {
    throw refusal(UNKNOWN_CONCEPT.code, `No concept header has the tapestryKey ${key}, which concept names, and no change entry records a concept's deletion by it. Name a concept by its header's tapestryKey; graph resolve turns a name into one. Nothing changed.`, { input: 'concept' });
  }
  const { change, entry } = found;
  const was = entry.changes.find((c) => c && c.change === 'node-deleted' && c.node === key);
  const props = was && was.was && was.was.properties ? was.was.properties : {};
  const address = typeof props.uuid === 'string' ? props.uuid : null;
  const name = typeof change.name === 'string' ? change.name : null;
  return {
    data: {
      concept: { conceptHeader: key, name, slug: typeof change.slug === 'string' ? change.slug : null, key: null, address },
      missing: [],
      doubled: [],
      ...D.goneAnswer(found, labelOf(name, address || key), K.isFirmware(address)),
    },
    changes: [],
  };
}

module.exports = {
  group: 'graph',
  name: 'delete-concept',
  kind: 'write',
  access: 'owner-and-admins',
  summary: "Delete one of this instance's own concepts, with its core nodes and properties, once nothing depends on it; a dry run lists everything in its way",
  description: [
    "Deletes the concept whose header's tapestryKey is `concept`, one of this instance's own: its header, its core nodes and its property nodes, each with its tags and its relationships. Its place under other concepts, its memberships and its field marks go with it, the link from word's superset to its superset among them. No other node is deleted. A core node it lacks, other than its superset, or has two of, doesn't stop it (`missing`, `doubled`). Nothing is signed or sent anywhere.",
    "Call it with `dryRun: true` first. It changes nothing, and answers `would-delete` with what would go, or `blocked` with `reasons`, everything in its way, each with how many, the first nodes and the way on. Without `dryRun`, the first of them is the refusal: elements, sets or other concepts under it (`not-empty`); a field whose allowed values are its elements, a field elsewhere that names one of its nodes, a graph element such as a tapestry that lists one, or another concept wired to it as its shared definition (`in-use`); another author's letter that points at it (`claimed`); and a plain link, one of any other type, between one of its nodes and another node (`still-linked`). `withLinks: true` takes plain links with it, and clears nothing else.",
    "It refuses a concept with a node that isn't this instance's own (`not-own-node`, `person-node`, `placeholder-node`), a firmware concept (`firmware-concept`), one the server finds by its name (`name-keyed`), one with a part that is another concept's too (`shared-part`), one with no superset (`no-superset`), and one whose delete would remove more than 10,000 relationships (`too-many-relationships`). A dry run is refused these too.",
    "Its change entry records the concept and keeps each node whole, so `graph history` shows what went. No operation puts them back yet. The same call again changes nothing and records nothing (`already-gone`). Its letters, if it has any, stay wherever they were sent, and importing one makes its node again, as a new node: `letters` names them. The derive step's cached copies stay until `cache rebuild` (to come): `caches` names them.",
  ].join('\n\n'),
  inputs: {
    concept: N.keyInput("The tapestryKey of the concept's header: one of this instance's own concepts"),
    ...D.INPUTS,
    acceptBreaking: FS.ACCEPT_BREAKING,
  },
  result: {
    description: 'What happened, or would; the concept, its nodes (`nodes`), and the core nodes it lacked or had two of; the relationships that ended at nodes that stay (`relationships`); how many of each went; everything in its way, for a blocked dry run; the letters and cached copies that stay; for a repeat, the entry that records its deletion; and the change entry this call recorded (null when it changed nothing)',
    schema: {
      type: 'object',
      required: ['outcome', 'concept', 'nodes', 'missing', 'doubled', 'relationships', 'counts', 'reasons', 'letters', 'caches', 'deletion', 'firmware', 'change'],
      properties: {
        ...D.RESULT,
        loadBearing: FS.LOAD_BEARING_ANSWER,
        concept: CONCEPT,
        missing: ROLES('The core nodes it lacked'),
        doubled: ROLES('The core nodes it had more than one of, all of which go'),
      },
    },
  },
  refusals: [D.NOT_INSTALLED, UNKNOWN_CONCEPT, N.PERSON_NODE, N.PLACEHOLDER_NODE, N.NOT_OWN_NODE, FIRMWARE_CONCEPT, FS.LOAD_BEARING, NAME_KEYED, D.SHARED_PART, D.NO_SUPERSET, D.TOO_MANY, HAS_ATOMS, D.NOT_EMPTY, D.IN_USE, D.CLAIMED, D.STILL_LINKED],
  guards: [],
  repeatKey: ['concept'],

  async apply(inputs, ctx) {
    const { tx } = ctx;
    const read = (cypher, params) => tx.read(cypher, params);
    const key = inputs.concept;
    const dryRun = inputs.dryRun === true;

    // 1. Installed. 2. The locks (Decision 9): the header, then its supersets, then the rest of its parts once they are known.
    await D.requireInstalled(read);
    if (!dryRun) {
      await D.lockNodes(tx, [key]);
      const { INIT } = K.rel();
      const supersets = (await read(`MATCH (h:TapestryNode {tapestryKey: $key})-[:${INIT}]->(s:TapestryNode) RETURN DISTINCT s.tapestryKey AS key`, { key })).map((r) => r.key).filter((k) => typeof k === 'string').sort();
      await D.lockNodes(tx, supersets);
    }

    // 3. The parts (Decision 3). No header is a repeat, or unknown-concept (Decision 8).
    const concept = await D.conceptParts(read, key);
    if (!concept) return repeatOf(read, key);
    const keys = concept.parts.map((p) => p.key);
    // The other parts' locks: a link made to one now waits for this delete, so nothing unjudged can join it (Amendment 2).
    if (!dryRun) await D.lockNodes(tx, keys.filter((k) => k !== key && !concept.roles.superset.includes(k)).sort());
    const whole = await D.nodesWhole(read, keys);
    const facts = D.factsFor(concept.parts, whole);

    // 4. What it isn't the instance's to delete (AC3). The header's own answer comes first.
    for (const { key: k } of [...concept.parts].reverse()) N.refuseUnlessOwn(facts.get(k), { input: 'concept' });
    const [h] = await K.headersByKey(read, [key]);
    const name = (h && h.names.singular) || facts.get(key).name;
    const address = facts.get(key).uuid;
    const label = labelOf(name, address || key);
    // Firmware's lock follows the owner's firmware safety switch; with it off, a concept firmware's code looks up by
    // name is load-bearing (ADR firmware-safety-switch/0002 §§ 2 and 3).
    const firmware = K.isFirmware(address);
    if (firmware && FS.firmwareLocked()) throw FS.lockRefusal(FIRMWARE_CONCEPT.code, `${label} is a firmware concept, which a firmware reinstall would make again from its definition: lifecycle seed-firmware is how those change. Nothing changed.`, { input: 'concept' });
    const loadBearing = firmware && FS.kernelConcept(address) ? FS.CASES.kernelConcept : null;
    if (loadBearing && inputs.acceptBreaking !== true) {
      throw FS.loadBearing(`${label} is one of the concepts firmware's code looks up by name: without it, every write that needs it refuses not-installed until the next firmware install puts it back.`, { loadBearing });
    }
    const { nameKeyed } = require('../../../lib/conceptHeaderEdit');
    if (nameKeyed(String(name || ''))) throw refusal(NAME_KEYED.code, `${label} is one the server finds by its name for its own features, so deleting it would break what looks it up. Nothing changed.`, { input: 'concept' });
    const concepts = await D.conceptsFor(read, keys);
    const shared = await D.sharedPart(read, concept, { nodes: facts, conceptsOf: concepts.addresses });
    if (shared) throw refusal(D.SHARED_PART.code, `${label} has a part that isn't only its own: ${shared.why}. Deleting the concept would take that too, or leave it half wired. Nothing changed.${shared.property ? ' graph describe-concept names a property under two parents.' : ''}`, { input: 'concept' });
    if (!concept.roles.superset.length) throw refusal(D.NO_SUPERSET.code, `${label} has no superset, through which its elements are found, so whether it has any can't be told (BIBLE §10, rule 1). Nothing changed. POST /api/normalize/skeleton makes it one, and only the owner can call it.`, { input: 'concept' });

    // 5 to 8.
    const done = await D.carryOut(ctx, inputs, { parts: concept.parts, facts, whole, conceptsOf: concepts.of, label, input: 'concept', firmware, loadBearing });
    const slug = (h && h.slug) || null;
    return {
      data: { ...done.data, concept: { conceptHeader: key, name: name || null, slug, key: (h && h.oKey) || null, address: address || null }, missing: concept.missing, doubled: concept.doubled },
      changes: done.changes.length
        ? [{ change: 'concept-deleted', node: key, nodes: keys, count: keys.length, ...(name ? { name } : {}), ...(slug ? { slug } : {}), ...(done.tookLinks ? { withLinks: true } : {}) }, ...done.changes]
        : [],
    };
  },
};
