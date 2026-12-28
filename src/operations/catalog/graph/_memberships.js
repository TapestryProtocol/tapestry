'use strict';
/**
 * What graph add-to-concept and graph remove-from-concept share, and what the rule node-has-a-concept reads with (story
 * graph-operations-first-slice #22; ADR graph-operations-first-slice/0022 Implementation notes and Amendment 1). A
 * membership is read through the class thread, from each concept's header down to the node, never
 * from the node's direct links alone.
 *
 *   keptIn(facts)                        where a node's sections are kept: 'json-tag' for one of the instance's own,
 *                                        firmware's own elements and firmware concepts' headers aside; 'beside', in
 *                                        tapestryOwnSections, for every other node (Decision 2; ADR 0049 Decision 3)
 *   theNode(read, key)                   the node and its concepts, and whether it is a concept header, which it takes;
 *                                        refuses unknown-node, tag-node, made-elsewhere (ADR 0049 Decision 1)
 *   lockOrder(read, key, concept)        the two locks' order: a concept header's in tapestryKey order, any other node's
 *                                        node first (ADR 0049 Decision 5)
 *   memberRefusal(facts, hit)            why the two operations refuse the node as their node: tag-node, made-elsewhere
 *                                        or null; theNode and list-node-concepts' takesMemberships both choose by it
 *                                        (ADR tapestry-explorer-change/0019 Decision 2)
 *   lookedAfterElsewhere(read, facts)    whether another operation looks after the node (X.changedElsewhere), which
 *                                        theNode refuses and the rule's guard leaves to it (Amendment 2, item 3)
 *   keyOf(header, concept)               the key a concept files its elements' section under: its header's, else its
 *                                        JSON's; _locks.js judges a concept by it as theConcept does (ADR
 *                                        concept-sets-workspace/0002 Decision 4)
 *   theConcept(read, key, { add, nodeIsHeader })  the concept, its header, key and superset; refuses unknown-concept,
 *                                        reserved-key, no-superset and, for an add or a header's removal, made-elsewhere
 *                                        (Decision 3; ADR 0049 Decision 2)
 *   anchorOf(read, { concept, set })     the same, refusing nothing: null where a check would refuse (the rule's guard)
 *   sectionFields(value, facts)          the section's name, slug and fields (Decision 7)
 *   readNode(read, key, { values })      a node's row ({ own, cached }) and its tags, each with its tapestryKey; with
 *                                        values, each tag's values too (graph describe-node; ADR
 *                                        graph-operations-first-slice/0066 Decision 2)
 *   tagsOf(read, key)                    a node's tags, each with its tapestryKey
 *   jsonOf(read, facts, kept)            the node's JSON as the operations read it: { view, base, own, tags, jsonTags,
 *                                        cached } (Decision 5); refuses unreadable-json
 *   jsonFrom(facts, row, tags, kept, { letter })  jsonOf's pure part, over a node's row ({ own, cached }) and tags
 *                                        already read: the same answer, or the same refusal (ADR dlist-watchlist/0003
 *                                        Decision 8)
 *   jsonRead(row, tags, kept, { letter })  jsonFrom refusing nothing: its answer, or { why } in words (graph
 *                                        describe-node, ADR graph-operations-first-slice/0066 Decision 2)
 *   nodesWithJson(read, keys)            many nodes at once, each read whole with its row and its tags, in one read →
 *                                        Map(key → { facts, row, tags }), for jsonFrom; a key that names no node is left
 *                                        out (graph list-misfits' chunks; ADR dlist-watchlist/0003 Decision 8)
 *   isElementLink(read, from, to)        whether a HAS_ELEMENT runs from one node to the other (Decision 7)
 *   waysIn(read, { anchor, node })       M1: every HAS_ELEMENT into the node from the anchor or below it (Decision 10)
 *   reaches(read, { concept, anchor })   M2: whether a concept's class thread reaches the anchor (Decision 10)
 *   firmwareMembership(read, …)          what says firmware made a link taken out or a concept left, or null: the
 *                                        installed-firmware list (story graph-operations-first-slice #110, ADR
 *                                        graph-operations-first-slice/0110 Decision 3)
 *   authorClaim({ facts, tags, … })      the tag of another author's letter that claims one, or null (Decision 10)
 *   relationshipEvents(read, …)          the instance's own relationship events naming a pair, of the class thread's
 *                                        termination type or another given (ADR graph-operations-first-slice/0019
 *                                        Decision 5: graph unenumerate's letters)
 *   ownLetters(read, …)                  the instance's own letters that still state a removed membership (Decision 13),
 *                                        the relationship events found through the relationship concept (Amendment 2,
 *                                        item 4)
 *   NODE, CONCEPT_KEYS, LETTERS          the answers' schemas
 *   MENDS                                what mends each kind of letter LETTERS names, for an answer's note
 *   the refusals the two operations declare, and their words (Decision 17), each operation's own not-installed and
 *   no-superset among them (Amendment 2, item 7); say.memberMisfit, what add-to-concept adds to a member's misfit
 *   (Amendment 4, item 1); say.tolerateWayOn and say.toleratedNote, its words for tolerate (ADR dlist-watchlist/0001
 *   Decisions 4 and 5); say.keptBeside, the note's sentence for a node kept beside, which graph update-node says too
 *   (ADR dlist-watchlist/0002 Decision 7)
 *
 * Like _nodes.js, it opens nothing when it loads: firmware, the assistant's key and the store are required when first
 * called. It never signs, publishes or reads a key.
 */

const dtag = require('../../../lib/dtag');
const { refusal } = require('../../refusal');
const K = require('./_concepts');
const F = require('./_fields');
const S = require('./_sets');
const X = require('./_elements');
const N = require('./_nodes');

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const own = (o, k) => isObject(o) && Object.prototype.hasOwnProperty.call(o, k);

// ── the refusals (Decision 17) ──
const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'A node, or a set, that names no node of the graph (a change entry is not one); the refusal names which input' });
const TAG_NODE = Object.freeze({ code: 'tag-node', status: 409, when: "A node that is a tag (NostrEventTag): part of a letter, which records no author and is no element of any concept" });
// move-element's published made-elsewhere, which still refuses a concept header (ADR 0049 Amendment 1, item 2).
const MADE_ELSEWHERE_NODE = "A node whose memberships another operation looks after, by its concepts or its role labels: a concept header or a core node (graph update-concept), a JSON schema (graph set-schema), a property (graph update-property), a set or a superset (graph link-set and unlink-set) or a graph rule (the rulebook); the refusal names the operation";
// add-to-concept's and remove-from-concept's: a concept header is taken, and a core node's memberships are create-concept's
// (ADR 0049 Decisions 1 and 7).
const MADE_ELSEWHERE_MEMBER = "A node whose memberships another operation looks after, by its concepts or its role labels: a core node (graph create-concept, which wires a concept's core nodes when it makes the concept), a JSON schema (graph set-schema), a property (graph update-property), a set or a superset (graph link-set and unlink-set) or a graph rule (the rulebook); the refusal names the operation. A concept header isn't one of them: it is taken as the node";
const MADE_ELSEWHERE_ADD = Object.freeze({ code: 'made-elsewhere', status: 409, when: `${MADE_ELSEWHERE_MEMBER}. Also a concept whose elements another operation makes, with wiring a node added here would lack: the concept-header concept and the seven core-node concepts (graph create-concept), set (graph create-set), property (graph add-property) and graph rule (the rulebook). Also a set, or a superset, in the class thread of the concept atom or tapestry value, whose elements graph create-atoms alone makes; graph unlink-set takes it out` });
const MADE_ELSEWHERE_REMOVE = Object.freeze({ code: 'made-elsewhere', status: 409, when: MADE_ELSEWHERE_NODE });
const MADE_ELSEWHERE_FROM_CONCEPT = Object.freeze({ code: 'made-elsewhere', status: 409, when: `${MADE_ELSEWHERE_MEMBER}. Also a concept header taken out of a concept whose elements another operation makes: the concept-header concept, which a header leaves only with its concept (graph delete-concept), and the core-node concepts (graph create-concept), set (graph create-set), property (graph add-property) and graph rule (the rulebook); the refusal names concept` });
const UNREADABLE_JSON = Object.freeze({ code: 'unreadable-json', status: 409, when: "A node whose JSON can't be read: json tags that differ, JSON that doesn't parse, an LMDB entry that is missing, JSON that isn't an object, or sections kept beside another author's letter (tapestryOwnSections) that aren't JSON of an object; nothing could be checked or changed" });
const NAME_IN_USE = Object.freeze({ code: 'name-in-use', status: 409, when: "A node whose author is one of the instance's own keys, added to a concept where another of the instance's own elements, its assistant's or its owner's, has the node's name, without regard to case, or sits at the address the name gives: the element create-element would answer for the name; the refusal names it" });
const FIRMWARE_MEMBERSHIP = Object.freeze({ code: 'firmware-membership', status: 409, when: `A membership firmware made, which the installed-firmware list names, or, while firmware has no list, one firmware may have made; a firmware reinstall would make it again, so it changes through lifecycle seed-firmware; the refusal names the list; ${require('./_firmwareSafety').LOCK_WHEN}` });
const AUTHOR_CLAIM = Object.freeze({ code: 'author-claim', status: 409, when: "A membership another author's letter claims: its z tag names the concept, or its n tag names the set, which the instance records as theirs and the next import would make again; whether it counts is decided per point of view; the refusal names the tag and its author" });
const OTHER_CONCEPT = Object.freeze({ code: 'other-concept', status: 409, when: "A call that would also take the node out of a concept it didn't name: one whose superset is under the named concept's class thread, or that shares a set with it; the refusal names that concept and the link's start, and says how to go on: take the node out of that concept instead, or unlink the two (graph unlink-set)" });
// Each operation's own not-installed and no-superset (ADR 0022 Amendment 2, item 7), with create-element's codes and statuses.
const NOT_INSTALLED_ADD = Object.freeze({ code: 'not-installed', status: 409, when: "The instance has no assistant key, so it can't tell its own nodes from another author's, or firmware's own, nor whether a node keeps the concept's section in its own JSON or beside its author's letter" });
const NOT_INSTALLED_REMOVE = Object.freeze({ code: 'not-installed', status: 409, when: "The instance has no assistant key, so it can't tell its own nodes from another author's, or firmware's own, nor whose claim a membership is: the owner's, an author's or firmware's" });
const NO_SUPERSET_ADD = Object.freeze({ code: 'no-superset', status: 409, when: 'A concept with no superset, so no class thread to put the node in (BIBLE §10, rule 1)' });
const NO_SUPERSET_REMOVE = Object.freeze({ code: 'no-superset', status: 409, when: 'A concept with no superset, so no class thread that could reach the node, and nothing to take it out of (BIBLE §10, rule 1)' });

/** The core nodes besides the header and the JSON schema, whose memberships graph create-concept wires (ADR 0049 Decision 7). */
const CORE_NODE_SLUGS = Object.freeze(['primary-property', 'properties-set', 'property-tree-graph', 'concept-graph', 'core-nodes-graph']);

/** "<name>" (<address>), or the key alone, for messages. */
const labelOf = N.labelOf;

/** What each refusal says, in words. */
const say = {
  notInstalled({ add = false } = {}) {
    const what = add ? "nor where a node's section for the concept is kept" : 'nor whose claim a membership is';
    return `This instance has no assistant key, so it can't tell its own nodes from another author's, or firmware's own, ${what}. ${K.NO_ASSISTANT_KEY} Nothing changed.`;
  },
  unknownNode(key) {
    return `No node of this graph has the tapestryKey ${key}, which node names (a change entry is not a node). Nothing changed.`;
  },
  tagNode(facts) {
    return `${labelOf(facts)} is a tag (NostrEventTag): part of a letter's event, which records no author and is no element of any concept, so no concept is given to it or taken from it. Nothing changed.`;
  },
  /**
   * made-elsewhere for the node (Amendment 1, item 6): what looks after that kind of node's memberships. A core node's
   * are graph create-concept's, which wires them when it makes the concept, not update-concept's, which changes names
   * (ADR 0049 Decision 7). A concept header never reaches here: theNode takes it (Decision 1).
   */
  madeElsewhere(label, { slug, operation, what }) {
    if (slug === 'atom') return `${label} is ${what}, made by ${operation}: it is an element of atom alone, and isn't put in another concept or taken out of that one. Nothing changed.`;
    if (slug === 'set') return `${label} is ${what}: where a set is in a class thread, the sets and supersets it is directly under, is graph link-set's and unlink-set's, so it isn't put in a concept or taken out of one here. Nothing changed.`;
    if (slug === 'superset') return `${label} is ${what}, which graph create-concept makes and wires with its concept; graph link-set and unlink-set put it under a parent or take it out from under one. It isn't put in a concept or taken out of one here. Nothing changed.`;
    if (slug === 'graph-rule') return `${label} is ${what}, made from the rulebook, docs/GRAPH_RULES.md, and each rule's code by node src/firmware/graph-rules.js, and installed by firmware: its memberships are firmware's, never changed in the graph. Nothing changed.`;
    const op = CORE_NODE_SLUGS.includes(slug) ? 'graph create-concept, which wires a concept\'s core nodes when it makes the concept' : operation;
    return `${label} is ${what}, which ${op} looks after, with the wiring such a node needs: it isn't put in a concept or taken out of one here. Nothing changed.`;
  },
  /**
   * made-elsewhere for the concept, on a removal whose node is a concept header (ADR 0049 Decision 2): a header leaves
   * the concept-header concept only with its concept, and a concept whose elements another operation makes is that
   * operation's.
   */
  madeElsewhereFromConcept(concept, { slug, operation }) {
    if (operation === X.CREATE_ATOMS) return `The elements of ${X.conceptLabel(concept)} are made by ${operation} alone: no node is put in it or taken out of it here. Nothing changed.`;
    if (slug === 'concept-header') return `A concept header is an element of ${X.conceptLabel(concept)} for as long as its concept exists: it leaves it only when its concept is deleted (graph delete-concept). Nothing changed.`;
    if (slug === 'graph-rule') return `The elements of ${X.conceptLabel(concept)} are the graph's rules, made from the rulebook and installed by firmware: no concept header is taken out of it here. Nothing changed.`;
    return `The elements of ${X.conceptLabel(concept)} are made by ${operation}, with the wiring each one needs: no concept header is taken out of it here. Nothing changed.`;
  },
  reservedKey(concept, key) {
    return `${X.conceptLabel(concept)}'s key is ${key}, a key an element's JSON keeps for itself: ${key === 'word' ? "every element is a word through its word block, which stays" : "the derive step writes the graphContext of each element's cached JSON"}. No node is taken out of it here (ADR graph-operations-first-slice/0020 Amendment 1). Nothing changed.`;
  },
  noSuperset(concept, { add = false } = {}) {
    return add
      ? `${X.conceptLabel(concept)} has no superset, so it has no class thread to put the node in (BIBLE §10, rule 1). Nothing changed.`
      : `${X.conceptLabel(concept)} has no superset, so no class thread of its reaches the node, and there is nothing to take it out of (BIBLE §10, rule 1). Nothing changed.`;
  },
  unreadable(facts, why) {
    return `${labelOf(facts)}'s JSON can't be read: ${why}. So its sections can't be checked against its concepts' schemas or changed. Nothing changed.`;
  },
  nameInUse(facts, concept, other, name) {
    const how = typeof other.name === 'string' && other.name.toLowerCase() === String(name).toLowerCase() ? `has the name ${JSON.stringify(other.name)}` : `sits at the address the name ${name} gives, ${other.uuid}`;
    return `In ${X.conceptLabel(concept)}, whose tapestryKey is ${concept.key}, another of this instance's own elements, ${other.name ? `"${other.name}"` : 'one'} (${other.key}), ${how}: adding ${labelOf(facts)} would leave two of the instance's own elements of one name in one concept, and graph create-element would find that one for the name. Nothing changed. Rename one of them first (graph update-node), or merge the two (graph merge-nodes, to come).`;
  },
  // Said only while firmware safety is on, so it ends with the line on how firmware opens (ADR
  // firmware-safety-switch/0002 § 2).
  firmwareMembership(facts, made) {
    const { SAFETY_LINE } = require('./_firmwareSafety');
    const u = require('../../../lib/installedFirmware').unlisted();
    if (u && made.what === u.message) return `${labelOf(facts)}'s membership may be firmware's own: ${made.what} So it isn't taken out. Nothing changed. ${SAFETY_LINE}`;
    return `${labelOf(facts)}'s membership is firmware's own: it comes from ${made.what}. Firmware's memberships stay as firmware made them, and a firmware reinstall would make this one again, so it isn't taken out. Nothing changed. Firmware changes through lifecycle seed-firmware. ${SAFETY_LINE}`;
  },
  authorClaim(facts, claim) {
    return `${labelOf(facts)}'s membership is its author's claim: their letter, ${claim.address}, signed by ${claim.author}, names ${claim.value} in its ${claim.tag} tag. The instance records an author's claims as theirs, and a firmware reinstall, or the next import of their letter, would make the membership again; whether it counts is each point of view's call, when the graph is read. Nothing changed.`;
  },
  otherConcept(facts, named, other, via) {
    return `Taking ${labelOf(facts)} out of ${X.conceptLabel(named)} would also take it out of ${X.conceptLabel(other)}, which the call didn't name: ${X.conceptLabel(named)} reaches it through ${S.describe(via)}, which is in the class thread of ${X.conceptLabel(other)} too. Nothing changed. Take it out of ${X.conceptLabel(other)} instead (graph remove-from-concept with concept ${other.key}), or unlink the two (graph unlink-set).`;
  },
  /**
   * What add-to-concept adds to rule 4's message for a member put in a set, a call that writes no section, only keys
   * added to wordTypes (ADR 0022 Amendment 4, item 1): its fields aren't written, and the way on, through each other
   * concept the set joins whose key wordTypes gains (`joining`, their headers), then graph update-node. Each concept
   * and set it names as an input is given by its tapestryKey, as the operations take them (Amendment 5, item 1).
   */
  memberMisfit(concept, oKey, joining, set) {
    const named = X.conceptLabel(concept);
    const unwritten = `Fields given in this call aren't written into the node's \`${oKey}\` section, which it already holds: this call writes no section, only the set's link, its tags and the keys it adds to \`wordTypes\`.`;
    const update = `the missing fields of ${named} with graph update-node, naming concept ${concept.key}`;
    if (!joining.length) return `${unwritten} To go on, give ${update}, then make this call again.`;
    const then = `reports the verdict of ${named} without refusing. Then give ${update}.`;
    if (joining.length < 2) return `${unwritten} To go on, add the node to ${X.conceptLabel(joining[0])}, which the set joins, with graph add-to-concept, concept ${joining[0].key} and set ${set}: that judges its own section, and ${then}`;
    const each = joining.map((h) => `${X.conceptLabel(h)} with concept ${h.key}`);
    return `${unwritten} To go on, add the node to each concept the set joins with graph add-to-concept and set ${set}: ${each.slice(0, -1).join(', ')} and ${each[each.length - 1]}. Each judges its own section, and ${then}`;
  },
  // ADR dlist-watchlist/0001 Decision 4: the way on that ends the two refusals tolerate would let through.
  tolerateWayOn() {
    return 'The same call with tolerate: true adds the node anyway and records every problem in its change entry.';
  },
  /**
   * ADR dlist-watchlist/0001 Decision 5: the note's sentence for a call that tolerated a misfit. `concepts` is one
   * concept's header, or several (graph update-node's rename can leave several sections not fitting; ADR
   * dlist-watchlist/0002 Decision 7); `verb` is what the call did, added or saved. Its last sentence names graph
   * list-misfits, which lists what is left to fix in each concept, judged now (ADR dlist-watchlist/0003 Decision 9).
   */
  toleratedNote(concepts, verb = 'added') {
    const list = [].concat(concepts);
    const names = list.map((c) => X.conceptLabel(c));
    const what = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} expect` : `${names[0]} expects`;
    const keys = list.map((c) => c.key);
    return `It was ${verb} with tolerate: its JSON doesn't fit what ${what}, as tolerated lists, and graph history with node ${keys.join(' or node ')} finds this change entry. graph list-misfits with concept ${keys.join(' or concept ')} lists what is left to fix.`;
  },
  /**
   * The note's sentence for a node kept beside (ADR 0022 Decision 13): its own JSON, its letter's or firmware's file's,
   * is left as it is. graph add-to-concept and graph update-node both say it (ADR dlist-watchlist/0002 Decision 7).
   */
  keptBeside(facts) {
    return `The node's own JSON${facts.hasLetter ? `, its letter ${facts.uuid},` : ''} is left as it is: this instance's section is kept beside it, in its tapestryOwnSections property.`;
  },
};

// ── the answers' schemas (Decision 13) ──
const NODE = Object.freeze({
  type: 'object',
  required: ['tapestryKey', 'address', 'name'],
  properties: {
    tapestryKey: { type: 'string', description: "The node's tapestryKey" },
    address: { type: 'string', nullable: true, description: 'Its nostr address, or null when it has none' },
    name: { type: 'string', nullable: true, description: 'Its name: its tapestryValue, else its name property; null when it has neither' },
  },
});
const CONCEPT_KEYS = Object.freeze({
  type: 'array',
  items: {
    type: 'object',
    required: ['concept', 'key'],
    properties: {
      concept: { type: 'string', description: "The tapestryKey of the concept's header" },
      key: { type: 'string', nullable: true, description: "The concept's key, the section its fields go in" },
    },
  },
});
/** What mends each kind of letter in LETTERS, for an answer's note: the node's own, and a relationship event. */
const MENDS = "For the node's own letter, export nostr sends one that matches when the assistant signed it, and answers owner-signed and leaves it as it is when the owner did; export retract (to come) is what takes a relationship event back.";
const LETTERS = Object.freeze({
  type: 'array',
  description: "The instance's own letters that still state a removed membership: the node's own letter, for one of the instance's own nodes that has one, and each relationship event of the instance's own that names a removed pair, found among the relationship concept's elements, through its class thread. One signed since the last firmware reinstall, as one today's add-to-set has just signed, can be missing until a reinstall wires it into that concept. For the node's own letter, export nostr sends one that matches when the assistant signed it, and answers owner-signed and leaves it as it is when the owner did; a relationship event stays until export retract (to come) takes it back",
  items: {
    type: 'object',
    required: ['address', 'says'],
    properties: {
      address: { type: 'string', description: "The letter's address" },
      says: { type: 'string', description: 'What it still says, in words' },
    },
  },
});

/** A node as the answers give it: its tapestryKey, address and name (Decision 13). */
const nodeOf = (facts) => ({ tapestryKey: facts.key, address: facts.uuid || null, name: facts.name || null });

// ── the node and its concept (Decisions 2 and 3) ──
/**
 * Where a node's sections are kept (Decision 2). Firmware's element files, and firmware concepts' headers, are beside:
 * a firmware reinstall rebuilds both from their definitions, which an add never writes (ADR 0049 Decision 3).
 */
function keptIn(facts) {
  if (!facts || facts.own !== true || X.firmwareElementOf(facts.uuid)) return 'beside';
  return K.isFirmware(facts.uuid) ? 'beside' : 'json-tag';
}

/** The concept keys of conceptsOfNodes' rows, each once, sorted. */
const keysOf = (rows) => [...new Set(rows.map((r) => r.concept).filter((c) => typeof c === 'string'))].sort();

/**
 * The node keyed `key` → { facts, conceptKeys, headers, isHeader }: whoseNode's facts, the concepts whose class thread
 * reaches it, their headers, and whether it is a concept header. Refuses unknown-node, tag-node and made-elsewhere,
 * naming node. A concept header is taken (ADR 0049 Decision 1): of the nodes another operation looks after, only it.
 */
async function theNode(read, key) {
  const facts = await N.whoseNode(read, key);
  if (!facts) throw refusal(UNKNOWN_NODE.code, say.unknownNode(key), { input: 'node' });
  if (memberRefusal(facts, null) === TAG_NODE.code) throw refusal(TAG_NODE.code, say.tagNode(facts), { input: 'node' });
  const { hit, conceptKeys, headers } = await lookedAfterElsewhere(read, facts);
  const isHeader = isHeaderHit(hit);
  if (memberRefusal(facts, hit) === MADE_ELSEWHERE_REMOVE.code) throw refusal(MADE_ELSEWHERE_REMOVE.code, say.madeElsewhere(labelOf(facts), hit), { input: 'node' });
  return { facts, conceptKeys, headers, isHeader };
}

/**
 * Why add-to-concept and remove-from-concept refuse the node as their node → 'tag-node', 'made-elsewhere' or null (ADR
 * tapestry-explorer-change/0019 Decision 2): whoseNode's facts, and lookedAfterElsewhere's hit, or null. A tag comes
 * first, before any hit; a concept header's hit is taken.
 */
function memberRefusal(facts, hit) {
  if (facts && Array.isArray(facts.labels) && facts.labels.includes('NostrEventTag')) return TAG_NODE.code;
  if (hit && !isHeaderHit(hit)) return MADE_ELSEWHERE_REMOVE.code;
  return null;
}

/** Whether changedElsewhere's hit says the node is a concept header, by its concepts or its labels (ADR 0049 Decision 1). */
const isHeaderHit = (hit) => !!hit && hit.slug === 'concept-header';

/**
 * The order an add or a removal takes its two locks in (ADR 0049 Decision 5) → [first, second]. A concept header as the
 * node takes the two headers' locks in tapestryKey order, so add A→B and add B→A can't each hold one and wait for the
 * other; any other node keeps the node's, then the concept's header's (ADR 0022 Decision 4). It reads only the node's
 * labels, and takes no lock. They can change before the locks are had, when graph promote-to-concept makes the node a
 * header (ADR 0135 Decision 7): its caller reads the node again after them, so its answer is right, and two calls that
 * then wait for each other are a deadlock Neo4j ends and the write path tries again.
 */
async function lockOrder(read, key, concept) {
  const [row] = await read('MATCH (n:TapestryNode {tapestryKey: $key}) RETURN labels(n) AS labels', { key });
  const labels = row && Array.isArray(row.labels) ? row.labels : [];
  const header = labels.includes('ConceptHeader') || labels.includes('ListHeader');
  return header ? [key, concept].sort() : [key, concept];
}

/**
 * Whether another operation looks after the node, by its concepts or its role labels (X.changedElsewhere) → { hit,
 * conceptKeys, headers }: the hit, or null, and the concepts whose class thread reaches the node, with their headers.
 * theNode refuses such a node made-elsewhere, and the rule node-has-a-concept's guard gives it no finding, so apply's
 * refusal answers (ADR 0022 Amendment 2, item 3).
 */
async function lookedAfterElsewhere(read, facts) {
  const conceptKeys = keysOf(await F.conceptsOfNodes(read, [facts.key]));
  const headers = conceptKeys.length ? await K.headersByKey(read, conceptKeys) : [];
  const hit = X.changedElsewhere({ conceptUuids: headers.map((h) => h.uuid), labels: facts.labels, uuid: facts.uuid });
  return { hit, conceptKeys, headers };
}

/** The key a concept's header files its elements' section under: its header's, else the one its JSON gives. */
const keyOf = (header, concept) => (header && typeof header.oKey === 'string' && header.oKey ? header.oKey : concept.oKey || null);

/**
 * The concept keyed `key` → { concept, header, oKey, superset }. Refuses unknown-concept, reserved-key, no-superset
 * and, with `add`, made-elsewhere, naming concept, in that order (Decision 3). A removal whose node is a concept header
 * (`nodeIsHeader`) is refused made-elsewhere too, for a concept whose elements another operation makes: the
 * concept-header concept above all, which a header leaves only with its concept (ADR 0049 Decision 2; Amendment 1,
 * item 3 for the option's name).
 */
async function theConcept(read, key, { add = false, nodeIsHeader = false } = {}) {
  const concept = await F.conceptOf(read, key);
  if (!concept) throw refusal(F.UNKNOWN_CONCEPT.code, F.say.unknownConcept(key), { input: 'concept' });
  const [header] = await K.headersByKey(read, [concept.key]);
  const oKey = keyOf(header, concept);
  // One definition serves the write and list-concepts' takes (ADR tapestry-explorer-change/0019 Decision 3).
  if (X.addRefusalOf({ oKey, uuid: concept.uuid, hasSuperset: true }) === X.RESERVED_KEY.code) throw refusal(X.RESERVED_KEY.code, add ? X.say.reservedKey(concept, oKey) : say.reservedKey(concept, oKey), { input: 'concept' });
  const superset = await S.supersetOf(read, concept.key);
  const why = X.addRefusalOf({ oKey, uuid: concept.uuid, hasSuperset: !!superset });
  if (why === NO_SUPERSET_ADD.code) throw refusal((add ? NO_SUPERSET_ADD : NO_SUPERSET_REMOVE).code, say.noSuperset(concept, { add }), { input: 'concept' });
  if (why === MADE_ELSEWHERE_ADD.code && add) throw refusal(MADE_ELSEWHERE_ADD.code, X.say.madeElsewhere(concept, X.madeElsewhere(concept.uuid)), { input: 'concept' });
  // Any node, from atom and tapestry value: a value node stays one while an Atom points to it (ADR node-reduction-verdict/0002 Decision 5).
  if ((nodeIsHeader || K.holdsNoWords(concept.uuid)) && !add) {
    const elsewhere = X.madeElsewhere(concept.uuid);
    if (elsewhere) throw refusal(MADE_ELSEWHERE_FROM_CONCEPT.code, say.madeElsewhereFromConcept(concept, elsewhere), { input: 'concept' });
  }
  if (!oKey) throw new Error(`the concept header ${concept.key} has no key, so a node's JSON has no section to file under it`);
  return { concept, header, oKey, superset };
}

/**
 * The rule's reading of { concept, set } (Decision 12; Amendment 1, item 10) → { concept, oKey, superset, anchor }, or
 * null where theConcept or whereTo would refuse: no concept header, a reserved key, no superset, or a set that names no
 * node, isn't a set or a superset, or is outside the concept's class thread. The anchor is the set, when one is given
 * and isn't the concept's superset, else the superset.
 */
async function anchorOf(read, { concept, set }) {
  const c = await F.conceptOf(read, concept);
  if (!c) return null;
  const [header] = await K.headersByKey(read, [c.key]);
  const oKey = keyOf(header, c);
  if (X.RESERVED_KEYS.includes(oKey)) return null;
  const superset = await S.supersetOf(read, c.key);
  if (!superset) return null;
  let anchor = superset;
  if (typeof set === 'string' && set && set !== superset) {
    const node = await S.nodeOf(read, set);
    if (!node || S.kindOf(node) === 'other') return null;
    if (!(await reaches(read, { concept: c.key, anchor: set }))) return null;
    anchor = set;
  }
  return { concept: c, oKey, superset, anchor };
}

/**
 * The section's name, its slug and the fields (Decision 7) → { name, slug, fields: [[field, value]] }. A node with a
 * name gives its own, and fields may give only that name and the slug it gives (bad-fields). A node with no name, such
 * as a person node or a placeholder, takes its section's name from fields, cleaned as create-element cleans a name
 * (bad-name, naming fields: Amendment 1, item 8), and the slug that name gives; with none, the section has no name or
 * slug, and the concept's schema decides.
 */
function sectionFields(value, facts) {
  if (facts.name) {
    const name = facts.name;
    const slug = dtag.slug(name);
    return { name, slug, fields: X.parseFields(value, { name, slug }) };
  }
  let given = value;
  if (typeof value === 'string') {
    try { given = JSON.parse(value); } catch { given = value; } // parseFields refuses it below
  }
  if (!own(given, 'name')) return { name: null, slug: null, fields: X.parseFields(value, { name: null, slug: null }) };
  let name;
  try {
    name = X.cleanName(given.name);
  } catch (e) {
    if (e && e.code === X.BAD_NAME.code) throw refusal(X.BAD_NAME.code, `${e.message} A node with no name takes its section's name from fields. Nothing changed.`, { input: 'fields' });
    throw e;
  }
  const slug = dtag.slug(name);
  return { name, slug, fields: X.parseFields({ ...given, name }, { name, slug }) };
}

// ── the node's JSON (Decision 5) ──
/**
 * U1: the node, its sections beside and its cache stamp, and every tag it has, each with its tapestryKey and its values
 * after the first (value1 to value4, as the import writes them; graph describe-node answers them, ADR
 * graph-operations-first-slice/0066 Decision 2).
 */
const U1 = `MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange
  OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag)
  RETURN n.tapestryOwnSections AS own, n.tapestryJsonUpdatedAt AS cached, t.tapestryKey AS tag, t.type AS type, t.value AS tagValue,
         t.value1 AS value1, t.value2 AS value2, t.value3 AS value3, t.value4 AS value4`;

/**
 * A node's tags, each { key, type, value }, read with U1; and the node's own row. With `values`, each tag also has
 * values: its value and value1 to value4, the trailing ones it lacks left off.
 */
async function readNode(read, key, { values = false } = {}) {
  const rows = await read(U1, { key });
  const tags = rows.filter((r) => r.type !== null && r.type !== undefined).map((r) => {
    const tag = { key: r.tag, type: r.type, value: r.tagValue };
    if (!values) return tag;
    const all = [r.tagValue, r.value1, r.value2, r.value3, r.value4].map((v) => (v === undefined ? null : v));
    while (all.length > 1 && all[all.length - 1] === null) all.pop();
    return { ...tag, values: all };
  });
  return { row: rows[0] || {}, tags };
}

/** A node's tags, each { key, type, value }. */
async function tagsOf(read, key) {
  return (await readNode(read, key)).tags;
}

/**
 * The node's JSON as the two operations read it → { view, base, own, tags, jsonTags, cached }. Its json tags are read as
 * update-node reads them: several that differ, one that can't be read, or JSON that isn't an object refuse
 * unreadable-json; none gives {}. For a node kept beside, `own` is its tapestryOwnSections, which must be JSON of an
 * object, and `view` is base with them laid over (F.overlaySections); for one kept in its json tag, `view` is base.
 * `cached` is whether the derive step has cached it (tapestryJsonUpdatedAt). With `letter: false`, a node kept beside
 * reads only its tapestryOwnSections, base {}: a removal writes only those, so the author's JSON, readable or not, is
 * no reason to refuse it (ADR 0022 Amendment 2, item 6).
 */
async function jsonOf(read, facts, kept, { letter = true } = {}) {
  const { row, tags } = await readNode(read, facts.key);
  return jsonFrom(facts, row, tags, kept, { letter });
}

/**
 * jsonOf's pure part (ADR dlist-watchlist/0003 Decision 8): the node's JSON from its row, { own, cached } as U1 reads it,
 * and its tags, each { key, type, value }, already read → the answer jsonOf gives, or the same unreadable-json refusal.
 * graph list-misfits reads a chunk of nodes at once (nodesWithJson) and reads each one's JSON with it.
 */
function jsonFrom(facts, row, tags, kept, { letter = true } = {}) {
  const got = jsonRead(row, tags, kept, { letter });
  if (got.why) throw refusal(UNREADABLE_JSON.code, say.unreadable(facts, got.why), { input: 'node' });
  return got;
}

/**
 * jsonFrom without the refusal (graph describe-node, which answers what is wrong instead of refusing it; ADR
 * graph-operations-first-slice/0066 Decision 2) → jsonFrom's answer, or { why, jsonTags, cached }: why in words, as
 * unreadable-json's refusal gives it after the node's label.
 */
function jsonRead(row, tags, kept, { letter = true } = {}) {
  const jsonTags = tags.filter((t) => t.type === 'json');
  const cached = row.cached !== null && row.cached !== undefined;
  const unreadable = (why) => ({ why, jsonTags, cached });
  let base = {};
  if (jsonTags.length && (kept !== 'beside' || letter)) {
    const values = [...new Set(jsonTags.map((t) => t.value))];
    if (values.length > 1) return unreadable(`it has ${jsonTags.length} json tags that differ, and which one counts isn't guessed`);
    const got = F.readJson(values[0]);
    if (got.problem) return unreadable(got.problem);
    if (!isObject(got.json)) return unreadable("its JSON isn't an object, so it has no sections");
    base = got.json;
  }
  let sections = {};
  if (kept === 'beside') {
    const o = F.ownSectionsOf(row.own);
    if (o.problem) return unreadable(o.problem);
    sections = o.sections || {};
  }
  return {
    view: kept === 'beside' ? F.overlaySections(base, sections) : base,
    base,
    own: sections,
    tags,
    jsonTags,
    cached,
  };
}

/** U2: U1 for many nodes at once: each node whole, its sections beside, its cache stamp, and every tag it has. */
const U2 = `UNWIND $keys AS key
  MATCH (n:TapestryNode {tapestryKey: key}) WHERE NOT n:GraphChange
  OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag)
  RETURN key, n, n.tapestryOwnSections AS own, n.tapestryJsonUpdatedAt AS cached, t.tapestryKey AS tag, t.type AS type, t.value AS tagValue`;

/**
 * Many nodes at once, in one read (ADR dlist-watchlist/0003 Decision 8) → Map(key → { facts, row, tags }): each node's
 * facts (N.factsOf, from the node read whole), its row ({ own, cached }) and its tags, each { key, type, value }, as
 * jsonFrom takes them. A key that names no node, or names a change entry, is left out.
 */
async function nodesWithJson(read, keys) {
  const wanted = [...new Set((Array.isArray(keys) ? keys : []).filter((k) => typeof k === 'string' && k))];
  const out = new Map();
  if (!wanted.length) return out;
  const rows = await read(U2, { keys: wanted });
  const raw = new Map();
  for (const r of rows) {
    if (typeof r.key !== 'string' || !r.n || typeof r.n !== 'object') continue;
    if (!raw.has(r.key)) raw.set(r.key, { n: r.n, row: { own: r.own, cached: r.cached }, tags: [] });
    if (r.type !== null && r.type !== undefined) raw.get(r.key).tags.push({ key: r.tag, type: r.type, value: r.tagValue });
  }
  for (const [key, item] of raw) {
    out.set(key, { facts: N.factsOf(key, item.n, item.tags.length), row: item.row, tags: item.tags });
  }
  return out;
}

// ── the class thread's reads (Decisions 7 and 10; Amendment 1) ──
/** Whether a HAS_ELEMENT runs from the node keyed `from` to the node keyed `to`. */
async function isElementLink(read, from, to) {
  const { TERM } = S.aliases();
  const rows = await read(
    `MATCH (a:TapestryNode {tapestryKey: $from})-[r:\`${TERM}\`]->(b:TapestryNode {tapestryKey: $to})
     WHERE NOT a:GraphChange AND NOT b:GraphChange
     RETURN count(r) AS n`,
    { from, to },
  );
  return rows.length > 0 && Number(rows[0].n) > 0;
}

/**
 * M1: every HAS_ELEMENT into the node from the anchor or from any node below it → [{ from, uuid, labels, rel }], `from`
 * the tapestryKey of the node it runs from and `rel` the relationship's elementId, each relationship once.
 */
async function waysIn(read, { anchor, node }) {
  const { PROP, TERM } = S.aliases();
  const rows = await read(
    `MATCH (a:TapestryNode {tapestryKey: $anchor})-[:\`${PROP}\`*0..]->(x:TapestryNode)-[r:\`${TERM}\`]->(n:TapestryNode {tapestryKey: $node})
     WHERE NOT x:GraphChange
     RETURN DISTINCT x.tapestryKey AS from, x.uuid AS uuid, labels(x) AS labels, elementId(r) AS rel`,
    { anchor, node },
  );
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    if (typeof r.from !== 'string' || typeof r.rel !== 'string' || seen.has(r.rel)) continue;
    seen.add(r.rel);
    out.push({ from: r.from, uuid: typeof r.uuid === 'string' && r.uuid ? r.uuid : null, labels: Array.isArray(r.labels) ? r.labels : [], rel: r.rel });
  }
  return out;
}

/**
 * M2: whether the class thread of the concept keyed `concept` reaches the node keyed `anchor`, its superset included.
 * The anchor is taken once before it is counted, so Neo4j walks each node once and a loop in the thread costs what a
 * chain does (story graph-operations-first-slice #102, ADR graph-operations-first-slice/0102 Decision 14).
 */
async function reaches(read, { concept, anchor }) {
  const { INIT, PROP } = S.aliases();
  const rows = await read(
    `MATCH (h:TapestryNode {tapestryKey: $concept})-[:\`${INIT}\`]->(:Superset)-[:\`${PROP}\`*0..]->(a:TapestryNode {tapestryKey: $anchor})
     WITH DISTINCT a
     RETURN count(*) AS n`,
    { concept, anchor },
  );
  return rows.length > 0 && Number(rows[0].n) > 0;
}

// ── firmware's memberships (Decision 11; ADR graph-operations-first-slice/0110 Decision 3) ──
/**
 * Check 1 of Decision 10: what says firmware made a link taken out, or made the node an element of a concept it would
 * leave → { what }, or null. `ways` are M1's links; `left`, [{ concept, uuid }], the concepts it would leave. With an
 * installed list, a HAS_ELEMENT the list names from a way's start to the node, then a concept whose superset the list
 * makes hold the node; while firmware's own can't be told apart (no list, or nothing read yet), any link firmware may
 * have made, the reader's words saying why. Reads nothing.
 */
async function firmwareMembership(read, { facts, ways, left }) { // eslint-disable-line no-unused-vars
  const R = require('../../../lib/installedFirmware');
  const node = facts && facts.uuid;
  if (!node) return null;
  const { INIT, TERM } = R.rel();
  const u = R.unlisted();
  if (u) {
    const made = ways.some((w) => R.madeRelationship(TERM, w.uuid, node)) || (left.length > 0 && R.isFirmwareNode(node));
    return made ? { what: u.message } : null;
  }
  if (R.firmwareState() !== 'listed') return null;
  const list = `the installed-firmware list (${R.listAddress()})`;
  for (const w of ways) {
    if (w.uuid && R.madeRelationship(TERM, w.uuid, node)) return { what: `${list}, which names the membership of ${node} in ${w.uuid}` };
  }
  // From each set the list makes the node an element of, up the list's IS_A_SUPERSET_OF to a superset whose concept
  // the node is leaving, as firmware's own guard has always read its memberships (review round 1, finding 1).
  const { PROP } = R.rel();
  const leaving = new Set(left.map((c) => c.uuid).filter(Boolean));
  const seen = new Set();
  const queue = [...R.madeInto(TERM, node)];
  while (queue.length) {
    const set = queue.shift();
    if (seen.has(set)) continue;
    seen.add(set);
    const header = R.madeInto(INIT, set).find((h) => leaving.has(h));
    if (header) return { what: `${list}, which makes ${node} an element of ${header}` };
    queue.push(...R.madeInto(PROP, set));
  }
  return null;
}

/**
 * Check 2 of Decision 10: on a node whose letter is another author's, the tag of that letter that claims a membership
 * the call would take out → { tag, value, author, address }, or null: an n tag naming a set a link in M1 runs from, then
 * a z tag naming the header of a concept it would leave. Pass 1d, wire-implicit-elements or the next import would make
 * either again.
 */
function authorClaim({ facts, tags, ways, left }) {
  if (!facts.hasLetter || facts.own) return null;
  const claim = (t) => ({ tag: t.type, value: t.value, author: facts.author, address: facts.uuid || facts.key });
  const from = new Set(ways.map((w) => w.uuid).filter(Boolean));
  const n = tags.find((t) => t.type === 'n' && from.has(t.value));
  if (n) return claim(n);
  const headers = new Set(left.map((c) => c.uuid).filter(Boolean));
  const z = tags.find((t) => t.type === 'z' && headers.has(t.value));
  return z ? claim(z) : null;
}

/**
 * R: the instance's own relationship events naming a pair from one of `from` to `to`, of the relationship type `type`,
 * the class thread's termination type when none is given → [{ address, from }]. They are found as elements of the
 * relationship concept (its header at the reader's conceptAddress('relationship')), through its class thread, by the
 * instance's own authors, and only then by their nodeFrom, nodeTo and relationshipType tags: no read scans tag nodes by
 * type and value, which no index covers (ADR 0022 Amendment 2, item 4). An event a firmware reinstall's pass 1d hasn't
 * wired into that concept yet is left out. An instance with no relationship concept has none. graph unenumerate looks
 * for the letters that claim an ENUMERATES with it (story graph-operations-first-slice #19, ADR
 * graph-operations-first-slice/0019 Decision 5).
 */
async function relationshipEvents(read, { from, to, authors, type }) {
  const uuid = require('../../../lib/installedFirmware').conceptAddress('relationship');
  if (!uuid || !to || !from.length || !authors.length) return [];
  const [header] = await read('MATCH (h:TapestryNode {uuid: $uuid}) WHERE h:ConceptHeader OR h:ListHeader RETURN h.tapestryKey AS key LIMIT 1', { uuid });
  if (!header || typeof header.key !== 'string') return [];
  const { INIT, PROP, TERM } = S.aliases();
  const rows = await read(
    `MATCH (h:TapestryNode {tapestryKey: $concept})-[:\`${INIT}\`]->(:Superset)-[:\`${PROP}\`*0..]->()-[:\`${TERM}\`]->(e:TapestryNode)
     WHERE e.pubkey IN $authors AND NOT e:GraphChange
     WITH DISTINCT e
     MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: 'nodeTo'})
     WHERE t.value = $to
     MATCH (e)-[:HAS_TAG]->(f:NostrEventTag {type: 'nodeFrom'})
     WHERE f.value IN $from
     MATCH (e)-[:HAS_TAG]->(y:NostrEventTag {type: 'relationshipType'})
     WHERE y.value = $type
     RETURN DISTINCT e.uuid AS address, f.value AS from`,
    { concept: header.key, authors, to, from, type: type === undefined ? TERM : type },
  );
  return rows.filter((r) => typeof r.address === 'string' && r.address);
}

/**
 * The instance's own letters that still state a removed membership (Decision 13) → [{ address, says }]: the node's own
 * letter, for a node kept in its json tag that has one, and each relationship event of the instance's own naming a
 * removed pair (follow-up 7). `removed` are the links taken out, { from, uuid }; `tags` the tags taken out; `sections`
 * the keys of the sections taken out.
 */
async function ownLetters(read, { facts, kept, removed, tags, sections, authors }) {
  const { TERM } = S.aliases();
  const out = [];
  if (kept === 'json-tag' && facts.hasLetter && facts.uuid) {
    const what = [...tags.map((t) => `its ${t.type} tag names ${t.value}`), ...sections.map((k) => `it has a ${k} section`)];
    out.push({ address: facts.uuid, says: `it still states a membership this call took out${what.length ? `: ${what.join('; ')}` : ''}. export nostr sends a letter that matches when the assistant signed this one, and answers owner-signed and leaves it as it is when the owner did` });
  }
  const from = [...new Set(removed.map((w) => w.uuid).filter((u) => typeof u === 'string' && u))];
  if (facts.uuid && from.length) {
    for (const r of await relationshipEvents(read, { from, to: facts.uuid, authors })) {
      if (out.some((l) => l.address === r.address)) continue;
      out.push({ address: r.address, says: `it names ${r.from} ${TERM} ${facts.uuid}, a membership the graph no longer has. Nothing makes an edge from it again; export retract (to come) is what takes a letter back` });
    }
  }
  return out;
}

module.exports = {
  UNKNOWN_NODE, TAG_NODE, MADE_ELSEWHERE_ADD, MADE_ELSEWHERE_REMOVE, MADE_ELSEWHERE_FROM_CONCEPT, UNREADABLE_JSON, NAME_IN_USE, FIRMWARE_MEMBERSHIP, AUTHOR_CLAIM, OTHER_CONCEPT,
  NOT_INSTALLED_ADD, NOT_INSTALLED_REMOVE, NO_SUPERSET_ADD, NO_SUPERSET_REMOVE,
  NODE, CONCEPT_KEYS, LETTERS, MENDS,
  say, nodeOf, keysOf, keptIn, theNode, memberRefusal, isHeaderHit, lockOrder, lookedAfterElsewhere, keyOf, theConcept, anchorOf, sectionFields, readNode, tagsOf, jsonOf, jsonFrom, jsonRead, nodesWithJson,
  isElementLink, waysIn, reaches, firmwareMembership, authorClaim, relationshipEvents, ownLetters,
};
