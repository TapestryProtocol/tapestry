'use strict';
/**
 * graph delete-node — delete one of this instance's own elements, with its relationships and its tags, the whole node
 * kept in its change entry (catalog §2, Nodes; story graph-operations-first-slice #26, AC1–AC7; ADR
 * graph-operations-first-slice/0026 Decisions 1–15 and Amendment 1).
 *
 * A write through the write path (src/operations/write.js), with no guard. In one transaction it locks the node, finds
 * out whose it is (_nodes.js, which knows person nodes and placeholders) and what kind it is, locks its concepts'
 * headers, counts and reads it whole, and deletes its tags and then it. Its entry's one change, node-deleted, holds the
 * node as it was, so a mistaken delete can be undone from the entry alone. A key whose deletion an entry records
 * answers already-gone. It signs nothing, and leaves the letter and the cached copy where they are, saying so.
 *
 * Its statements are the test plan's (26-delete-node.test-plan.md, "Statements"): U0, D1–D4 and D6 below.
 *
 * dryRun (story tapestry-explorer-change #1, ADR tapestry-explorer-change/0001): the same steps with no lock and no
 * delete, answering would-delete with what the delete would take, or blocked, with the reason, where it would refuse
 * holds-elements. Every other refusal is the same with it as without.
 *
 * A load-bearing delete (story firmware-safety-switch #4, ADR firmware-safety-switch/0004 § 1a): its refusal names its
 * case, `loadBearing: 'relationship-type'`, and accepted with acceptBreaking, its would-delete and deleted answers say
 * so.
 */

const { refusal } = require('../../refusal');
const { CHANGE_ENTRY, ENTRY } = require('../../changes');
const R = require('../../reads');
const K = require('./_concepts');
const F = require('./_fields');
const S = require('./_sets');
const X = require('./_elements');
const N = require('./_nodes');
const Removal = require('./_removal');
const FS = require('./_firmwareSafety');
const A = require('./_atoms');

/** The most relationships one call removes, its tags' counted (Decision 8): the field mapping's cap. */
const CAP = 10000;
const count = (n) => Number(n).toLocaleString('en-US');
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const asCount = (x) => (typeof x === 'number' ? x : x && typeof x.toNumber === 'function' ? x.toNumber() : Number(x) || 0);

// ── the statements ──
// U0, D1 (the entries that may record the node's deletion) and D4 (its relationships one way) are _nodes.js's, shared
// with the property operations (ADR graph-operations-first-slice/0018 Implementation notes): N.U0, N.removalOf and
// N.relationshipsOf, and N.wholeNodeOf for step 7's reads.
const U0 = N.U0;
/** D2, the nodes a class-thread link runs to from the node, itself aside (Decision 5). */
const D2 = `MATCH (x:TapestryNode {tapestryKey: $key})-[r]->(m)
  WHERE NOT x:GraphChange AND type(r) IN $types AND elementId(m) <> elementId(x)
  RETURN DISTINCT ${R.nodeColumns('m')}
  ORDER BY tapestryKey LIMIT ${CAP + 1}`;
/** D3, the count of a node's relationships one way (Decision 8). */
const D3 = (out) => `MATCH (x:TapestryNode {tapestryKey: $key})${out ? '-[r]->' : '<-[r]-'}(m) WHERE NOT x:GraphChange RETURN count(r) AS n`;
/** D6, the delete (Decision 10; Amendment 1, item 2): each of its own tags, then the node. */
const D6_TAG = 'MATCH (t:NostrEventTag:TapestryNode {tapestryKey: $key}) DETACH DELETE t';
const D6_NODE = 'MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange DETACH DELETE n';

// ── the refusals (Decision 15) ──
const NOT_INSTALLED = Object.freeze({ code: 'not-installed', status: 409, when: "The instance has no assistant key, so it can't tell its own nodes from another author's (design D4), or firmware's own" });
const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'A node that names no node of the graph, and whose deletion no change entry records (a change entry is not a node)' });
const MADE_ELSEWHERE = Object.freeze({ code: 'made-elsewhere', status: 409, when: 'A node another operation deletes, by its concepts or its role labels: a concept header or one of its core nodes, its JSON schema among them (graph delete-concept), a set (graph delete-set), a property (graph remove-property) or a graph rule (the rulebook); the refusal names the operation to use' });
const FIRMWARE_NODE = Object.freeze({ code: 'firmware-node', status: 409, when: `One of firmware's own elements, which the installed-firmware list names and a firmware reinstall would make again: it changes through lifecycle seed-firmware; the refusal names the list. So is a node firmware installed for one of its sets' links, which the list names too. Each ${FS.LOCK_WHEN}` });
const NOT_AN_ELEMENT = Object.freeze({ code: 'not-an-element', status: 409, when: "A node no concept's class thread reaches, such as a tag: it is no element of any concept (design D9); raw delete-node (the owner's, to come) removes any node" });
const HOLDS_ELEMENTS = Object.freeze({ code: 'holds-elements', status: 409, when: 'A node other nodes are elements through: a class-thread link runs from it to another node, which deleting it would take out of the concepts whose class thread runs through it (design D9); the refusal names how many, and the first five' });
const TOO_MANY = Object.freeze({ code: 'too-many-relationships', status: 409, when: `A node whose delete would remove more than ${count(CAP)} relationships, its tags' counted: one call removes at most ${count(CAP)}, each recorded in its change entry; raw delete-node (the owner's, to come) removes any node` });

// ── the answer's shapes (Decision 11) ──
const NODE = Object.freeze({
  type: 'object',
  required: [...R.NODE.required, 'hasLetter'],
  properties: { ...R.NODE.properties, hasLetter: { type: 'boolean', description: 'Whether it came from a nostr event, its letter' } },
});
const CONCEPT = Object.freeze({
  type: 'object',
  required: ['concept', 'name', 'address'],
  properties: {
    concept: { type: 'string', description: "The concept header's tapestryKey" },
    name: { type: 'string', nullable: true, description: "The concept header's name" },
    address: { type: 'string', nullable: true, description: "The concept header's address" },
  },
});
const REMOVED = Object.freeze({
  type: 'object',
  required: [...R.RELATIONSHIP.required, 'tag'],
  properties: {
    ...R.RELATIONSHIP.properties,
    tag: {
      type: 'object',
      nullable: true,
      required: ['key', 'type'],
      properties: { key: { type: 'string', description: "The tag's tapestryKey" }, type: { type: 'string', description: "The tag's type, such as a or e" } },
      description: "For a relationship one of its tags had, that tag: direction, from and to are then the tag's; null for one of the node's own",
    },
  },
});
const DELETION = Object.freeze({
  type: 'object',
  nullable: true,
  required: ['id', 'at', 'by', 'operation'],
  description: 'For already-gone, the change entry that records the deletion; null for deleted, whose entry is change',
  properties: { id: ENTRY.properties.id, at: ENTRY.properties.at, by: ENTRY.properties.by, operation: ENTRY.properties.operation },
});

/** What a dry run finds in the way (ADR tapestry-explorer-change/0001 Decision 3): _removal.js's REASON fields. */
const MAX_NAMED = 20;
const REASON = Object.freeze({
  type: 'object',
  required: ['code', 'kind', 'count', 'nodes', 'message', 'clearedByWithLinks'],
  properties: {
    code: { type: 'string', enum: ['holds-elements', 'has-atoms'], description: 'The refusal the same call without dryRun gives' },
    kind: { type: 'string', enum: ['elements-through', 'atoms'], description: 'What is in the way: nodes that are elements through this one, or its own Atoms' },
    count: { type: 'integer', minimum: 1, description: `How many; ${count(CAP + 1)} stands for more than ${count(CAP)}` },
    nodes: { type: 'array', items: R.NODE, description: `The first ${MAX_NAMED} nodes it is about, by tapestryKey` },
    message: { type: 'string', description: 'In words, with the way on' },
    clearedByWithLinks: { type: 'boolean', description: 'Always false: delete-node takes no withLinks' },
  },
});

/** "<name>" (<address>), or the key alone, for messages. */
const labelOf = N.labelOf;
/** The answer's node: the read conventions' five facts and hasLetter, from whoseNode's facts. */
const answerNode = (f) => ({ tapestryKey: f.key, name: f.name, address: f.uuid, author: f.author, own: f.own, hasLetter: f.hasLetter });

/** What made-elsewhere says, for the slug X.changedElsewhere found (Decision 5's table). */
function sayElsewhere(label, { slug, what }) {
  if (slug === 'atom') return `${label} is ${what}, made by ${X.CREATE_ATOMS}. Nothing takes the Atoms of a word out again yet. Nothing changed.`;
  if (slug === 'concept-header') return `${label} is a concept header. A concept goes whole, with its core nodes, through graph delete-concept, once it has no elements or sets. Nothing changed.`;
  if (slug === 'json-schema') return `${label} is ${what}, one of its concept's core nodes, which goes with its concept: graph delete-concept deletes a concept with its core nodes, and graph set-schema replaces a schema. Nothing changed.`;
  if (slug === 'property') return `${label} is ${what}, which graph remove-property takes out of its property tree and its concept's schema. Nothing changed.`;
  if (slug === 'set') return `${label} is ${what}. Sets are graph delete-set's, which deletes an empty set with the checks a set needs: the sets below it, its links to its parents, and the letters that still name it. Nothing changed.`;
  if (slug === 'graph-rule') return `${label} is ${what}, made from the rulebook, docs/GRAPH_RULES.md, and installed by firmware: a rule is changed or taken out in the rulebook, never in the graph. Nothing changed.`;
  return `${label} is ${what}, one of its concept's core nodes, which goes with its concept: graph delete-concept deletes a concept with all of them. Nothing changed.`;
}

/** The newest entry that records the deletion of the node keyed `key`, with its node-deleted change; or null (Decision 3). */
const deletionOf = (read, key) => N.removalOf(read, key, 'node-deleted');

/** Who made an entry, in words. */
const whoOf = (by) => (by && by.role === 'local' ? 'the command inside the instance' : `${by && by.role} ${by && by.pubkey}`);

module.exports = {
  group: 'graph',
  name: 'delete-node',
  kind: 'write',
  access: 'owner-and-admins',
  summary: "Delete one of this instance's own elements, with its relationships and its tags, the whole node kept in its change entry",
  description: [
    "Deletes the element whose tapestryKey is `node`, one of this instance's own: its author is the instance's assistant or its owner, with a letter or without, or it records none. It goes with every relationship it had, in and out, and its tags with theirs. Nothing else is deleted: each node at the other end stays. Nothing is signed or sent anywhere.",
    "Call it with `dryRun: true` first. It changes, locks and records nothing, and answers `would-delete` with the node, its concepts, each relationship the delete would take, its tags' included, and how many tags, or `blocked` with `reasons` where other nodes are elements through it (`holds-elements`), each reason with how many, the first nodes and the way on. Every other refusal is the same with `dryRun` as without.",
    "It refuses a node that came from another author's event, an admin's included (`not-own-node`), a person node (`person-node`) and a placeholder the import made (`placeholder-node`). It also refuses what another operation deletes (`made-elsewhere`: a concept header or core node and a JSON schema, `graph delete-concept`; a set, `graph delete-set`; a property, `graph remove-property`; a graph rule, the rulebook), firmware's own elements and the nodes firmware installed for its sets' links, each of which the installed-firmware list names (`firmware-node`), a node no concept reaches (`not-an-element`), a node other nodes are elements through (`holds-elements`) and one whose delete would remove more than 10,000 relationships (`too-many-relationships`).",
    "Its change entry keeps the whole node, its properties, labels, tags and relationships, and JSON held only in the store, so `graph history` shows what went and a mistaken delete can be undone from the entry alone. The same call again changes nothing and records nothing (`already-gone`), saying when, by whom and through which operation it went.",
    "The node's letter, if it has one, stays wherever it was sent, and importing it again makes the node again, as a new node: `export retract` (to come) takes a letter back. The derive step's cached copy of its JSON stays in the store until `cache rebuild` (to come). `letterRemains` and `cacheRemains` say when either is so.",
  ].join('\n\n'),
  inputs: {
    node: N.keyInput("The tapestryKey of the element to delete: one of this instance's own"),
    dryRun: { schema: { type: 'boolean' }, description: 'true: change, lock and record nothing, and answer what the same call would take (would-delete), or what is in its way (blocked)' },
    acceptBreaking: FS.ACCEPT_BREAKING,
  },
  result: {
    description: "The node as it was; outcome deleted or already-gone, or for a dry run would-delete or blocked; the concepts it was an element of (`concepts`); each relationship removed (`relationships`) and how many tags went with it; whether its letter and its cached copy remain; for a repeat, the entry that records its deletion; and the change entry this call recorded (null when it changed nothing)",
    schema: {
      type: 'object',
      required: ['outcome', 'node', 'concepts', 'relationships', 'tags', 'letterRemains', 'cacheRemains', 'deletion', 'reasons', 'firmware', 'change'],
      properties: {
        outcome: { type: 'string', enum: ['deleted', 'already-gone', 'would-delete', 'blocked'], description: 'deleted, or already-gone when an entry records that it was deleted before; for a dry run, would-delete, or blocked when something is in its way' },
        node: NODE,
        concepts: { type: 'array', items: CONCEPT, description: 'Each concept it was an element of, by tapestryKey' },
        relationships: { type: 'array', items: REMOVED, description: 'Each relationship removed, or that would be, once: its own and its tags\', its HAS_TAGs to the tags deleted with it aside; empty for already-gone and blocked' },
        tags: { type: 'integer', minimum: 0, description: 'How many tags were deleted with it, or would be; 0 for already-gone and blocked' },
        letterRemains: { type: 'boolean', description: 'Whether it had a letter, which stays wherever it was sent until export retract (to come) takes it back' },
        cacheRemains: { type: 'boolean', description: "Whether the store held a copy of its JSON (tapestryJsonUpdatedAt), which stays there until cache rebuild (to come); readers of the cache may still show it" },
        deletion: DELETION,
        reasons: { type: 'array', items: REASON, description: 'What is in its way, for a dry run that answers blocked; else empty' },
        firmware: Removal.FIRMWARE,
        loadBearing: FS.LOAD_BEARING_ANSWER,
        note: { type: 'string', description: 'In words: what went, and what stays' },
        change: CHANGE_ENTRY,
      },
    },
  },
  refusals: [NOT_INSTALLED, UNKNOWN_NODE, N.PERSON_NODE, N.PLACEHOLDER_NODE, N.NOT_OWN_NODE, MADE_ELSEWHERE, FIRMWARE_NODE, FS.FIRMWARE_RECORD, FS.LOAD_BEARING, NOT_AN_ELEMENT, HOLDS_ELEMENTS, A.HAS_ATOMS, TOO_MANY],
  guards: [],
  repeatKey: ['node'],

  async apply(inputs, ctx) {
    const { tx } = ctx;
    const read = (cypher, params) => tx.read(cypher, params);
    const key = inputs.node;
    // A dry run takes no lock and deletes nothing (ADR tapestry-explorer-change/0001 Decision 2).
    const dryRun = inputs.dryRun === true;

    // 1. What needs no graph (Decision 2).
    if (!K.assistant()) throw refusal(NOT_INSTALLED.code, `This instance has no assistant key, so it can't tell its own nodes from another author's, or firmware's own. ${K.NO_ASSISTANT_KEY} Nothing changed.`);

    // 2. The lock on the node (Decision 7): two deletes of one node, and a delete beside an update of it, go one at a
    // time. Neo4j 5.26 lets a lock statement that waited for a node another transaction deleted go on with no error, and
    // the read after it sees the node gone, so the second answers already-gone (ADR Amendment 2).
    if (!dryRun) await S.lockNode(tx, key);

    // 3. Whose node it is (Decision 4); no node is a repeat, or unknown-node (Decision 3).
    const [found] = await read(U0, { key });
    if (!found || !isObject(found.n)) return repeatOf(read, key);
    const n = found.n;
    const tagCount = require('../export/_scope').isBarePlaceholder(n) ? await N.tagCountOf(read, key) : undefined;
    const facts = N.factsOf(key, n, tagCount);
    FS.refuseInstalledRecord(facts.uuid, { onCode: FIRMWARE_NODE.code, input: 'node' });
    N.refuseUnlessOwn(facts, { input: 'node' });

    // 4. Its concepts, and what kind of node it is (Decision 5).
    const conceptKeys = [...new Set((await F.conceptsOfNodes(read, [key])).map((r) => r.concept))].sort();
    const headers = conceptKeys.length ? await K.headersByKey(read, conceptKeys) : [];
    const byKey = new Map(headers.map((h) => [h.key, h]));
    const elsewhere = X.changedElsewhere({ conceptUuids: headers.map((h) => h.uuid), labels: facts.labels, uuid: facts.uuid });
    if (elsewhere) throw refusal(MADE_ELSEWHERE.code, sayElsewhere(labelOf(facts), elsewhere), { input: 'node' });
    // Firmware's lock follows the owner's firmware safety switch; with it off, one of the relationship types firmware's
    // code names is load-bearing (ADR firmware-safety-switch/0002 §§ 2 and 3).
    const file = X.firmwareElementOf(facts.uuid);
    if (file && FS.firmwareLocked()) {
      throw FS.lockRefusal(FIRMWARE_NODE.code, `${labelOf(facts)} is one of firmware's own elements, which the installed-firmware list (${file}) names: a firmware reinstall would make it again, so it changes in firmware's definition, through lifecycle seed-firmware, never here. Nothing changed.`, { input: 'node' });
    }
    const type = file ? await FS.kernelType(read, key, headers.map((h) => h.uuid)) : null;
    const loadBearing = type ? FS.CASES.relationshipType : null;
    if (type && inputs.acceptBreaking !== true) {
      throw FS.loadBearing(`${labelOf(facts)} is one of the relationship types firmware's code names, ${type.slug}: without it, the graph no longer declares that type until the next firmware install puts it back.`, { loadBearing });
    }
    if (!conceptKeys.length) {
      throw refusal(NOT_AN_ELEMENT.code, `${labelOf(facts)} is an element of no concept: no concept's class thread reaches it, as for a tag, so it is no element to delete here (design D9). Nothing changed. raw delete-node (to come) is the owner's way to remove any node.`, { input: 'node' });
    }
    const { INIT, PROP, TERM } = S.aliases();
    const below = await read(D2, { key, types: [INIT, PROP, TERM] });
    // A word with Atoms stays: nothing takes them out again yet (ADR node-reduction-verdict/0002 Decision 5).
    const [atomized] = await A.atomized(read, [key]);
    if (dryRun && (atomized || below.length)) {
      const reasons = [...(atomized ? [atomsReason(facts, atomized)] : []), ...(below.length ? [belowReason(below)] : [])];
      return blockedOf(facts, n, conceptKeys, byKey, reasons, !!file);
    }
    if (atomized) throw refusal(A.HAS_ATOMS.code, `${A.sayAtoms(labelOf(facts))}. Nothing changed.`, { input: 'node' });
    if (below.length) {
      const many = below.length > CAP ? `more than ${count(CAP)} other nodes` : `${count(below.length)} other node${below.length === 1 ? '' : 's'}`;
      const first = firstFive(below);
      throw refusal(HOLDS_ELEMENTS.code, `${labelOf(facts)} is a node other nodes are elements through: class-thread links run from it to ${many}${below.length > 5 ? `, the first five by tapestryKey ${first.join(', ')}` : `: ${first.join(', ')}`}. Deleting it would take them, and any below them, out of the concepts whose class thread runs through it, and leave any with no other way in of no concept (design D9). Nothing changed.`, { input: 'node' });
    }

    // 5. The locks on its concepts' headers, in tapestryKey order, word's and graphContext's aside (Decision 7).
    for (const c of conceptKeys) {
      const h = byKey.get(c);
      if (!dryRun && (!h || !X.RESERVED_KEYS.includes(h.oKey))) await S.lockNode(tx, c);
    }

    // 6. The count, before anything is read whole (Decision 8; Amendment 1, item 3).
    const counted = asCount(((await read(D3(true), { key }))[0] || {}).n) + asCount(((await read(D3(false), { key }))[0] || {}).n);
    const tooMany = (total) => refusal(TOO_MANY.code, `${labelOf(facts)} has ${count(total)} relationships to remove, its tags' among them, more than the ${count(CAP)} one call removes: each goes into its change entry. Nothing changed. raw delete-node (to come) is the owner's way to remove any node.`, { input: 'node' });
    if (counted > CAP) throw tooMany(counted);

    // 7. It, read whole (Decision 9): its tags first, so a relationship between it and its tag is read under the tag.
    const { relationships: mine, tags } = await N.wholeNodeOf(read, key, { node: n, label: labelOf(facts) });
    // The record, as every write that removes nodes makes it (_removal.js; ADR graph-operations-first-slice/0017 Decision 4).
    const conceptsWere = conceptsOf(conceptKeys, byKey);
    const { changes, removed, seen } = Removal.recordsOf(
      { keys: [key], nodes: new Map([[key, n]]), rels: new Map([[key, mine]]), tags: tags.map((t) => ({ ...t, of: key })) },
      { conceptsOf: () => conceptsWere, labelOf: () => labelOf(facts) },
    );
    if (seen.size > CAP) throw tooMany(seen.size);
    const answered = removed.map(({ inside, ...r }) => r);
    if (dryRun) return wouldDelete(facts, n, conceptsWere, answered, tags.length, !!file, loadBearing);

    // 8. The delete (Decision 10): each of its own tags, then it. The counts must be what was read.
    let nodesDeleted = 0;
    let relationshipsDeleted = 0;
    for (const t of tags) {
      const { counters } = await tx.run(D6_TAG, { key: t.key });
      nodesDeleted += counters.nodesDeleted;
      relationshipsDeleted += counters.relationshipsDeleted;
    }
    const { counters } = await tx.run(D6_NODE, { key });
    nodesDeleted += counters.nodesDeleted;
    relationshipsDeleted += counters.relationshipsDeleted;
    if (nodesDeleted !== 1 + tags.length || relationshipsDeleted !== seen.size) {
      throw new Error(`${labelOf(facts)} changed while it was being deleted: ${nodesDeleted} nodes and ${relationshipsDeleted} relationships went, where ${1 + tags.length} and ${seen.size} were read. Nothing was deleted; try again`);
    }

    // 9. The answer and the entry (Decisions 11 and 12).
    const { letterRemains, cacheRemains } = remainsOf(facts, n);
    const notes = ["Deleted from this instance's graph only: nothing was signed or sent anywhere."];
    if (letterRemains) notes.push(`Its letter, ${facts.uuid}, stays wherever it was sent, this instance's relay among them: export retract (to come) is what takes a letter back, and importing that letter again makes the node again, as a new node with a new tapestryKey.`);
    else notes.push('It had no letter, so nothing of it was sent anywhere.');
    if (cacheRemains) notes.push(`The store keeps the cached copy of its JSON under its tapestryKey, which its JSON page and GET /api/tapestry-key/${key} may still show until cache rebuild (to come) drops it.`);
    notes.push(`Its change entry keeps the whole node, which graph history finds by ${key}.`);
    // Firmware's own, let through by firmware safety off (ADR firmware-safety-switch/0002 § 5).
    if (file) notes.push(FS.FIRMWARE_NOTE);
    return {
      data: { outcome: 'deleted', node: answerNode(facts), concepts: conceptsWere, relationships: answered, tags: tags.length, letterRemains, cacheRemains, deletion: null, reasons: [], firmware: !!file, ...(loadBearing ? { loadBearing } : {}), note: notes.join(' ') },
      changes,
    };
  },
};

/** No node has the key: already-gone, from the entry that records its deletion, or unknown-node (Decision 3). */
async function repeatOf(read, key) {
  const found = await deletionOf(read, key);
  if (!found) {
    throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${key}, which node names, and no change entry records its deletion: it never named a node here, or something other than a graph write removed it. Nothing changed.`, { input: 'node' });
  }
  const { entry, change } = found;
  const was = isObject(change.was) ? change.was : {};
  const props = isObject(was.properties) ? was.properties : {};
  const facts = N.factsOf(key, { ...props, _labels: Array.isArray(was.labels) ? was.labels : [] }, Array.isArray(was.tags) ? was.tags.length : 0);
  const deletion = { id: entry.id, at: entry.at, by: entry.by, operation: entry.operation };
  return {
    data: {
      outcome: 'already-gone',
      node: answerNode(facts),
      concepts: Array.isArray(was.concepts) ? was.concepts : [],
      relationships: [],
      tags: 0,
      letterRemains: facts.hasLetter === true,
      cacheRemains: props.tapestryJsonUpdatedAt !== undefined && props.tapestryJsonUpdatedAt !== null,
      deletion,
      reasons: [],
      // Whether the node was one of firmware's own, by its address (ADR firmware-safety-switch/0003 Amendment 1, item 3).
      firmware: !!X.firmwareElementOf(facts.uuid),
      note: `${labelOf(facts)} was deleted at ${entry.at}, by ${whoOf(entry.by)}, through ${entry.operation}: its entry is ${entry.id}. Nothing changed.`,
    },
    changes: [],
  };
}

/** Whether its letter and its cached copy remain, from its facts and the node read whole (Decision 11). */
const remainsOf = (facts, n) => ({ letterRemains: facts.hasLetter === true, cacheRemains: n.tapestryJsonUpdatedAt !== undefined && n.tapestryJsonUpdatedAt !== null });
const conceptsOf = (conceptKeys, byKey) => conceptKeys.map((c) => { const h = byKey.get(c); return { concept: c, name: (h && h.name) || null, address: (h && h.uuid) || null }; });
/** The first five nodes below, as the holds-elements refusal and a blocked reason name them. */
const firstFive = (below) => below.slice(0, 5).map((b) => (b.name ? `"${b.name}" (${b.tapestryKey})` : b.tapestryKey));

/** Why it is blocked: nodes that are elements through it, or its Atoms. */
function belowReason(below) {
  const ownKeys = R.ownKeys();
  const total = below.length;
  const many = total > CAP ? `More than ${count(CAP)} nodes are` : `${count(total)} node${total === 1 ? ' is' : 's are'}`;
  const message = `${many} elements through it${total > 5 ? ', the first five by tapestryKey' : ''}: ${firstFive(below).join(', ')}. The way on: graph remove-from-concept takes a node out of a concept, and graph remove-relationship takes a class-thread link out`;
  return { code: HOLDS_ELEMENTS.code, kind: 'elements-through', count: total, nodes: below.slice(0, MAX_NAMED).map((b) => R.nodeOf(b, ownKeys)), message, clearedByWithLinks: false };
}
const atomsReason = (facts, row) => ({ code: A.HAS_ATOMS.code, kind: 'atoms', count: 1, nodes: [R.nodeOf(row, R.ownKeys())], message: A.sayAtoms(labelOf(facts)), clearedByWithLinks: false });

/**
 * A dry run's answer where other nodes are elements through the node (ADR tapestry-explorer-change/0001 Decision 3).
 * `firmware` says it is one of firmware's own (ADR firmware-safety-switch/0003 § 6).
 */
function blockedOf(facts, node, conceptKeys, byKey, reasons, firmware) {
  const { letterRemains, cacheRemains } = remainsOf(facts, node);
  return {
    data: {
      outcome: 'blocked',
      node: answerNode(facts),
      concepts: conceptsOf(conceptKeys, byKey),
      relationships: [],
      tags: 0,
      letterRemains,
      cacheRemains,
      deletion: null,
      reasons,
      firmware,
      note: `Nothing changed: a dry run. ${labelOf(facts)} can't be deleted until everything in reasons is out of the way.`,
    },
    changes: [],
  };
}

/**
 * A dry run's answer where the delete would go: step 9's sentences, in "would" form (ADR tapestry-explorer-change/0001
 * Decision 4), FIRMWARE_NOTE aside, which a real delete alone says. `firmware` says the node is one of firmware's own
 * (ADR firmware-safety-switch/0003 § 6); `loadBearing` is the case acceptBreaking accepted, or null (ADR
 * firmware-safety-switch/0004 § 1a).
 */
function wouldDelete(facts, node, concepts, relationships, tags, firmware, loadBearing) {
  const { letterRemains, cacheRemains } = remainsOf(facts, node);
  const key = facts.key;
  const notes = [`Nothing changed: a dry run. The same call without dryRun deletes ${labelOf(facts)}, with ${count(relationships.length)} relationship${relationships.length === 1 ? '' : 's'} and ${count(tags)} tag${tags === 1 ? '' : 's'}.`];
  if (letterRemains) notes.push(`Its letter, ${facts.uuid}, would stay wherever it was sent, this instance's relay among them: export retract (to come) is what takes a letter back, and importing that letter again would make the node again, as a new node with a new tapestryKey.`);
  else notes.push('It has no letter, so nothing of it was sent anywhere.');
  if (cacheRemains) notes.push(`The store would keep the cached copy of its JSON under its tapestryKey, which its JSON page and GET /api/tapestry-key/${key} may still show until cache rebuild (to come) drops it.`);
  notes.push(`Its change entry would keep the whole node, which graph history would find by ${key}.`);
  return {
    data: { outcome: 'would-delete', node: answerNode(facts), concepts, relationships, tags, letterRemains, cacheRemains, deletion: null, reasons: [], firmware, ...(loadBearing ? { loadBearing } : {}), note: notes.join(' ') },
    changes: [],
  };
}
