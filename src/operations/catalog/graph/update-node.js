'use strict';
/**
 * graph update-node — change one of this instance's own elements' name, description or fields (catalog §2, Nodes;
 * story graph-operations-first-slice #21, AC1–AC8; ADR graph-operations-first-slice/0021 Decisions 1–20 and
 * Amendment 1).
 *
 * A write through the write path (src/operations/write.js). It edits the node's stored JSON, its json tag, in place:
 * the fields merged into one concept's section, and a rename's values where they held what the old name gave. Its
 * guard is the rule element-fits-schema, BIBLE §10's rule 4, which apply runs on the JSON it built, for each concept
 * whose section the call changes, once the write holds its locks (as create-element runs it; Option A), and right after
 * it the rule enumerated-value-allowed, rule 10, over the same JSON (story graph-operations-first-slice #19, ADR
 * graph-operations-first-slice/0019 Decision 8). It is safe to repeat: a call that gives only what the node holds
 * changes nothing and records nothing. It signs nothing. After the write the derive step builds the node's stored Tapestry
 * JSON again from the graph (afterCommit, _refresh.js; story tapestry-explorer-change #20, ADR
 * tapestry-explorer-change/0020 Decision 1, which amends ADR graph-operations-first-slice/0021 Decision 16), unless its
 * guard keeps an entry that may hold what the graph does not; cacheOutOfDate says when the stored copy may still differ.
 *
 * Where it writes is where the node's sections are kept (story dlist-watchlist #2; ADR dlist-watchlist/0002 Decisions
 * 1–3; _memberships.js's keptIn). One of the instance's own nodes is changed in its json tag, as it always was. Any
 * other node, another author's, a person node, a placeholder or one of firmware's own elements, is changed only in the
 * owner's own section kept beside it, its tapestryOwnSections, which graph add-to-concept writes: its author's letter,
 * or firmware's file, is never written (design D4). What stays theirs, its name and a section its letter or file
 * holds, is refused by its kind. The node firmware installed for one of its set links, which the installed-firmware
 * list names as an element of firmware's relationship concept, is firmware's whole: every call on it is refused
 * firmware-node (story graph-operations-first-slice #119, ADR 0119 Decision 3). With tolerate, a change that still
 * leaves the JSON not fitting is saved anyway, its misfits answered in tolerated and recorded as misfit-tolerated
 * changes, with _schemas.js's pieces, which graph add-to-concept shares (Decisions 4–9).
 *
 * A load-bearing change to one of the relationship types firmware's code names, with firmware safety off, is refused
 * naming its case, `loadBearing: 'relationship-type'`, and every one of slug, alias and category the save would change,
 * `fields`, in that order (story firmware-safety-switch #4, ADR firmware-safety-switch/0004 § 2a).
 */

const dtag = require('../../../lib/dtag');
const { refusal } = require('../../refusal');
const { CHANGE_ENTRY } = require('../../changes');
const R = require('../../reads');
const { REFUSALS: FORMATS } = require('../../formats');
const K = require('./_concepts');
const F = require('./_fields');
const S = require('./_sets');
const X = require('./_elements');
const E = require('./_eventless');
const N = require('./_nodes');
const M = require('./_memberships');
const Sch = require('./_schemas');
const RF = require('./_refresh');
const FS = require('./_firmwareSafety');

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const own = (o, k) => isObject(o) && Object.prototype.hasOwnProperty.call(o, k);
/** JSON with every object's keys sorted, so two values compare as JSON, not by their keys' order (as _elements.js's canon). */
const canon = (x) => JSON.stringify(x === undefined ? null : x, (k, v) => (isObject(v) ? Object.fromEntries(Object.keys(v).sort().map((key) => [key, v[key]])) : v));
const kindOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'a list' : typeof v === 'string' ? 'text' : `a ${typeof v}`);
const shorten = (s) => (String(s).length > 60 ? `${String(s).slice(0, 57)}…` : String(s));
/** The node property a section kept beside a node is written in (ADR dlist-watchlist/0002 Decision 3). */
const PROPERTY = 'tapestryOwnSections';
/** The sentence that ends a refusal tolerate would save (ADR dlist-watchlist/0002 Decision 6). */
const WAY_ON = 'The same call with tolerate: true saves the change anyway and records every problem in its change entry.';

// ── the refusals (Decision 20; Amendment 1) ──
const NOTHING_TO_CHANGE = Object.freeze({ code: 'nothing-to-change', status: 400, when: 'A call that gives none of name, description and fields' });
const BAD_FIELDS = Object.freeze({ code: 'bad-fields', status: 400, when: `Fields that aren't a JSON object or its text; a name or slug in fields that is neither the node's name (or the slug it gives) nor what its section holds, or that takes either out; a description given both on its own and in fields, the two different even once trimmed; or JSON that would be longer than ${X.MAX_JSON.toLocaleString('en-US')} characters` });
const NOT_INSTALLED = Object.freeze({ code: 'not-installed', status: 409, when: "The instance has no assistant key, so it can't tell its own nodes from another author's (design D4), or firmware's own" });
const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'A node that names no node of the graph (a change entry is not one)' });
const MADE_ELSEWHERE = Object.freeze({ code: 'made-elsewhere', status: 409, when: 'A node another operation changes, by its concepts or its role labels: a concept header or a core node (graph update-concept), a JSON schema (graph set-schema), a property (graph update-property), a set (no operation changes one yet) or a graph rule (the rulebook); the refusal names the operation to use' });
// The four kinds of node whose sections are kept beside them: what stays theirs is refused by its kind, the codes and
// statuses _nodes.js declares, in update-node's own words (ADR dlist-watchlist/0002 Decisions 2 and 10).
const NOT_OWN_NODE = Object.freeze({ code: N.NOT_OWN_NODE.code, status: N.NOT_OWN_NODE.status, when: "A node that came from an event another author signed, or that records another author, an admin's included, when the call renames it or changes a section its letter holds: its name, and the sections its letter holds for the memberships it claims, are that author's claim, which stays theirs (design D4). update-node changes only this instance's own section kept beside it; graph copy-node (to come) makes a copy of one's own" });
const PERSON_NODE = Object.freeze({ code: N.PERSON_NODE.code, status: N.PERSON_NODE.status, when: "A person node (NostrUser), when the call renames it or changes a section its JSON holds: it stands for the person whose key it carries, so its name and its JSON stay as the import made them. update-node changes only this instance's own section kept beside it" });
const PLACEHOLDER_NODE = Object.freeze({ code: N.PLACEHOLDER_NODE.code, status: N.PLACEHOLDER_NODE.status, when: "A placeholder the import made for an event the graph doesn't hold (a bare NostrEvent with no created_at, name, text or tags), when the call renames it or changes a section its JSON holds: it stands for that event, so its name and its JSON stay as the import made them, and importing the event fills them in. update-node changes only this instance's own section kept beside it" });
const FIRMWARE_NODE = Object.freeze({ code: 'firmware-node', status: 409, when: `One of firmware's own elements, which the installed-firmware list names, when the call renames it or changes a section firmware holds: a firmware reinstall can make it again, so its name and those sections change through lifecycle seed-firmware. update-node changes only this instance's own section kept beside it; the refusal names the list. A node firmware installed for one of its sets' links, which the list makes an element of firmware's relationship concept, is refused whatever the call changes. Each ${FS.LOCK_WHEN}; with it off, firmware's element changes as one of the instance's own does, in its name and json tag, while a section kept beside it stays beside` });
const NOT_AN_ELEMENT = Object.freeze({ code: 'not-an-element', status: 409, when: "A node no concept's class thread reaches but word's, so it has no section to change and no schema to check against (design D9); graph add-to-concept makes a node an element" });
const NOT_ITS_CONCEPT = Object.freeze({ code: 'not-its-concept', status: 409, when: "A concept the node isn't an element of; the refusal lists the concepts it is an element of" });
const CONCEPT_NEEDED = Object.freeze({ code: 'concept-needed', status: 409, when: 'fields or description with no concept, for a node of more than one concept: which section they go in is never guessed; the refusal lists each concept and its key' });
const UNREADABLE_JSON = Object.freeze({ code: 'unreadable-json', status: 409, when: "A node whose JSON can't be read: for one of this instance's own, no json tag; json tags that differ, JSON that doesn't parse, an LMDB entry that is missing, or JSON that isn't an object; for a node kept beside, sections kept beside it (tapestryOwnSections) that aren't JSON of an object; nothing could be checked" });
const NO_SECTION = Object.freeze({ code: 'no-section', status: 409, when: "A concept whose section the node doesn't have, in its JSON or, for a node kept beside, among the sections this instance keeps beside it: update-node changes a section the node has, and graph add-to-concept gives a node a section it lacks, for a concept it is already in as well as one it joins" });
const NAME_IN_USE = Object.freeze({ code: 'name-in-use', status: 409, when: "A new name that another of the instance's own elements, its assistant's or its owner's, has in one of the node's concepts, without regard to case, or whose address that element sits at: the element create-element would answer for the name; the refusal names it" });

/** U1: the node and every tag it has, each with its tapestryKey (Decision 7). */
const U1 = `MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange
  OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag)
  RETURN n.uuid AS uuid, n.name AS name, n.tapestryValue AS value, n.tapestryJsonUpdatedAt AS cached, t.tapestryKey AS tag, t.type AS type, t.value AS tagValue`;
/** The node read whole after the write, for the copies it carries (as _sets.js's R1 reads a node). */
const R1 = 'MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange RETURN n';

/** The node as the answer gives it: the read conventions' five facts, its slug and whether it has a letter (Decision 17). */
const NODE = Object.freeze({
  type: 'object',
  required: [...R.NODE.required, 'slug', 'hasLetter'],
  properties: {
    ...R.NODE.properties,
    slug: { type: 'string', nullable: true, description: "Its slug: its section's for the concept the call names, else the one its name gives" },
    hasLetter: { type: 'boolean', description: 'Whether it came from a nostr event, its letter' },
  },
});

/** "<name>" (<address>), or the key alone, for messages. */
const labelOf = (facts) => (facts.name ? `"${facts.name}" (${facts.uuid || facts.key})` : (facts.uuid || facts.key));
/** A concept, for messages: its name and address, and its tapestryKey, the key to pass. */
const conceptOf = (h) => `${X.conceptLabel(h)}, whose tapestryKey is ${h.key}`;

/** The fields input, read: an object, or JSON text that parses to one (Decision 1). → [[field, value]], in the order given. */
function fieldsOf(value) {
  let fields = value;
  if (typeof value === 'string') {
    try {
      fields = JSON.parse(value);
    } catch {
      throw refusal(BAD_FIELDS.code, `fields isn't JSON that parses: give the fields to change as a JSON object, such as '{"description": "a dog"}'. Nothing changed.`, { input: 'fields' });
    }
  }
  if (!isObject(fields)) throw refusal(BAD_FIELDS.code, `fields must be a JSON object of the fields to change, such as {"description": "a dog"}; it is ${kindOf(fields)}. Nothing changed.`, { input: 'fields' });
  return Object.entries(fields);
}

/**
 * The refusal of what stays the author's, for a node kept beside (ADR dlist-watchlist/0002 Decision 2): its name, or,
 * with `section` ({ key, concept }), a section its letter or firmware's file holds. Its code is its kind's, checked in
 * requireOwn's order: person-node, placeholder-node, firmware-node, not-own-node; input node. With `whole`, for the
 * node firmware installed for one of its set links and any call but a rename, the words say the whole node is
 * firmware's and offer no section kept beside (story graph-operations-first-slice #119, ADR 0119 Decision 3).
 */
function theirs(facts, section = null, { whole = false } = {}) {
  const keeps = "update-node changes only this instance's own section kept beside a node, in its tapestryOwnSections property";
  // `holder` is where the section is held, `whose` whose the name is.
  const what = (holder, whose) => {
    if (section) return `its \`${section.key}\` section, the section of ${conceptOf(section.concept)}, is the one ${holder} holds, and this instance keeps none beside it for that concept. ${keeps}.`;
    if (whole) return "the whole node is firmware's: its name, its tags and any JSON on it.";
    return `its name is ${whose}. ${keeps}, never its name.`;
  };
  const label = labelOf(facts);
  if (facts.person) {
    return refusal(PERSON_NODE.code, `${label} is a person node: it stands for the person whose key it carries, ${facts.author}, and the import made it, so ${what('its JSON', "that person's")} Nothing changed.`, { input: 'node' });
  }
  if (facts.placeholder) {
    return refusal(PLACEHOLDER_NODE.code, `${label} is a placeholder: the import made it for an event the graph doesn't hold, ${facts.uuid || facts.key}, so ${what('its JSON', "that event's")} Nothing changed. Importing the event fills it in.`, { input: 'node' });
  }
  const file = X.firmwareElementOf(facts.uuid);
  if (file || facts.own) {
    // A node kept beside that is the instance's own is firmware's (_memberships.js's keptIn): one the installed-firmware
    // list names, or a part of firmware's definition the list doesn't name.
    const made = file ? `which the installed-firmware list (${file}) names: a firmware reinstall can make it again` : "which firmware's definition makes: a firmware reinstall can make it again";
    // Thrown only while firmware safety is on (ADR firmware-safety-switch/0002 § 2).
    return FS.lockRefusal(FIRMWARE_NODE.code, `${label} is one of firmware's own elements, ${made}, so ${what(file ? 'firmware' : "firmware's definition", "firmware's")} Nothing changed. It changes in firmware's definition, through lifecycle seed-firmware.`, { input: 'node' });
  }
  return refusal(NOT_OWN_NODE.code, `${N.whoseOf(facts)}, and that recorded author isn't one of this instance's own keys, its assistant's or its owner's. So ${what(facts.hasLetter ? 'its letter' : 'its JSON', "that author's")} What the author wrote is their claim, which an operation never changes: each point of view weighs it when it reads the graph (design D4). Nothing changed. graph copy-node (to come) makes a copy of your own, linked to theirs (D8).`, { input: 'node' });
}

/** The refusal for JSON that can't be read (Decision 7). */
const unreadable = (facts, why) => refusal(UNREADABLE_JSON.code, `${labelOf(facts)}'s JSON can't be read: ${why}. Nothing could be checked against its concepts' schemas, so nothing changed.`, { input: 'node' });

module.exports = {
  group: 'graph',
  name: 'update-node',
  kind: 'write',
  access: 'owner-and-admins',
  summary: "Change an element's name, description or fields: one of this instance's own, or the owner's own section kept beside any other node, each section it changes checked against its concept's schema",
  description: [
    "Changes the element whose tapestryKey is `node`. One of this instance's own, whose author is the instance's assistant or its owner, with a letter or without, or that records none, is changed in its JSON, its json tag: its name and any of its sections. Any other node is changed only in this instance's own section kept beside it, in the node property `tapestryOwnSections`, which `graph add-to-concept` writes and the field mapping and the derive step read with its JSON: a node that came from another author's event, an admin's included, a person node, a placeholder the import made, or one of firmware's own elements. What is theirs stays theirs, refused by its kind (`not-own-node`, `person-node`, `placeholder-node`, `firmware-node`): its name, and a section its letter, or firmware's file, holds, for a membership the letter claims; `graph copy-node` (to come) makes a copy of one's own. A node firmware installed for one of its sets' links, which the installed-firmware list makes an element of firmware's relationship concept, is firmware's whole and refused `firmware-node` whatever the call changes. The author's letter and firmware's file are never written, and nothing is signed or sent anywhere.",
    "`fields` are merged into the node's section for one concept: each field given takes the value given, in its place or at the end, a field given as null is taken out, and an object or a list is replaced whole. `fields` is an object, or its JSON text, as a command line gives it. `description` is the section's description field, trimmed. `concept` names the concept whose section changes; it may be left out when the node is an element of one concept only, word aside. A section the node lacks, in its JSON and beside it, is `graph add-to-concept`'s.",
    "`name` renames one of this instance's own nodes: its name and tapestryValue, its name tag, each section's name and slug, and its word block's name, title and slug, wherever they held what the old name gave. Its address and tapestryKey never change, so create-element with the old name still answers it. A name another of the instance's own elements of one of its concepts has, or whose address it sits at, is refused (`name-in-use`).",
    "Before anything is written, the JSON as the call would leave it, for a node kept beside its letter's with this instance's sections laid over it, is checked against the JSON Schema of each concept whose section it changes (BIBLE §10, rule 4: the rule `element-fits-schema`), and its enumerated fields against the values their links allow (the rule `enumerated-value-allowed`): a misfit is refused (`invalid-fields`, `value-not-allowed`), naming every problem. `concepts` says how every concept the node belongs to judges it. The concepts' marked fields follow onto the node. The same call again changes nothing and records nothing (`unchanged`). The node's letter, if it has one, is left as it is: `letterOutOfDate` says when it now differs. After the write the derive step builds the node's stored Tapestry JSON again from the graph, on `updated` and `unchanged` alike, unless the stored entry may hold what the graph does not (an `lmdb:` json tag, or an entry the derive step did not write), which it leaves as it is: `cacheOutOfDate` says when the stored copy may still differ from the node.",
    "With `tolerate: true` (`--tolerate true` on a command line), a change that still leaves the JSON not fitting is saved anyway, so a node added with tolerate is fixed a step at a time: the owner's principle `tolerance`. Both rules still judge it, `enumerated-value-allowed` even when `element-fits-schema` finds a misfit. Each misfit, the schema's (`invalid-fields`, by `element-fits-schema`) or a value an enumerated field doesn't allow (`value-not-allowed`, by `enumerated-value-allowed`), is listed in `tolerated`, with its rule, its code, its concept, the refusal's words and every problem, and recorded in the change entry as a `misfit-tolerated` change, so `graph history` with `node` the concept's tapestryKey finds it. A concept with no schema to check against is still refused (`no-schema`), and so is everything refused before the check. Without it, the two misfits are refused, and a refusal whose every problem `tolerate` would save names it. `graph list-misfits` with a concept's tapestryKey as `concept` lists, judged at the call, its elements that still don't fit: what is left to fix.",
  ].join('\n\n'),
  inputs: {
    node: N.keyInput("The tapestryKey of the element to change: one of this instance's own, or any node whose section for one of the owner's concepts this instance keeps beside it"),
    name: { schema: { type: 'string', maxLength: 1000 }, description: "Its new name, such as Rover (trimmed; up to 200 characters): its tapestryValue, and its sections' and word block's name and slug where they held the old one's" },
    description: { schema: { type: 'string', maxLength: 10000 }, description: 'Its section\'s new description field, trimmed: "" is a value, and fields {"description": null} takes the field out' },
    fields: { schema: X.FIELDS_INPUT.schema, description: "The fields to merge into its section: an object, or its JSON text, as a command line gives it, such as '{\"breed\": \"irishSetter\"}'. Each takes the value given; null takes one out. A name or slug given must be the node's name and the slug it gives, or what the section holds" },
    concept: { schema: { type: 'string', pattern: N.KEY_PATTERN }, description: "The tapestryKey of the concept whose section fields and description change; left out, the node's one concept (word aside)" },
    tolerate: { schema: { type: 'boolean', default: false }, description: "true: save the change even when the JSON it leaves doesn't fit a concept's schema (invalid-fields) or holds a value an enumerated field doesn't allow (value-not-allowed), and list every problem in tolerated and in the change entry (--tolerate true on a command line); false by default. A concept with no schema to check against is still refused (no-schema), and so is every other refusal" },
    acceptBreaking: FS.ACCEPT_BREAKING,
  },
  result: {
    description: 'The node as it now is; what this call changed (`changed`); each concept the node belongs to (`concepts`), and whether its JSON fits that concept\'s schema; each misfit tolerate let through; the node properties its concepts\' marks carry (`copies`), and what couldn\'t be carried, and why (`skipped`); whether its letter and its cached copy now differ from it; and the change entry this call recorded (null when it changed nothing)',
    schema: {
      type: 'object',
      required: ['outcome', 'node', 'changed', 'concepts', 'tolerated', 'copies', 'skipped', 'letterOutOfDate', 'cacheOutOfDate', 'change'],
      properties: {
        outcome: { type: 'string', enum: ['updated', 'unchanged'], description: 'updated, or unchanged when the node already held everything given' },
        node: NODE,
        changed: { type: 'array', items: { type: 'string' }, description: 'name when it was renamed, then fields.<field> for each field whose value changed, sorted; empty when nothing changed' },
        concepts: X.CONCEPTS,
        tolerated: {
          type: 'array',
          description: "Each misfit this call let through with tolerate, element-fits-schema's first: empty when nothing was tolerated (no tolerate, a node that fits, or unchanged)",
          items: Sch.TOLERATED_ITEM,
        },
        copies: { type: 'array', items: { type: 'string' }, description: "The node properties it now carries for its concepts' marked fields, such as dog_breed; empty when nothing changed" },
        skipped: F.SKIPPED,
        letterOutOfDate: { type: 'boolean', description: "Whether this call changed one of this instance's own nodes that has a letter, which now differs from it: export nostr sends one that matches when the assistant signed it, and answers owner-signed and leaves it as it is when the owner did; false for a node kept beside, whose letter it never changes" },
        cacheOutOfDate: { type: 'boolean', description: "Whether the node's stored copy (its Tapestry JSON in the store) may still differ from it after this call: true when the derive step could not build it again from the graph, or kept an entry that may hold what the graph does not" },
        note: { type: 'string', description: 'When it changed: where the change is kept, and what its letter and cached copy now say' },
        change: CHANGE_ENTRY,
      },
    },
  },
  refusals: [NOTHING_TO_CHANGE, X.BAD_NAME, BAD_FIELDS, NOT_INSTALLED, UNKNOWN_NODE, NOT_OWN_NODE, PERSON_NODE, PLACEHOLDER_NODE, MADE_ELSEWHERE, FIRMWARE_NODE, FS.FIRMWARE_RECORD, FS.LOAD_BEARING, NOT_AN_ELEMENT, F.UNKNOWN_CONCEPT, X.RESERVED_KEY, NOT_ITS_CONCEPT, CONCEPT_NEEDED, UNREADABLE_JSON, NO_SECTION, NAME_IN_USE, ...FORMATS],
  // The rules' refusals are listed through the guards, but their items are empty: the JSON they judge is built from the
  // graph, inside the write, so apply runs each on it after the locks (ADR 0021 Decision 11, as ADR 0020 Option A; ADR
  // 0019 Decision 8 for enumerated-value-allowed).
  guards: [{ rule: 'element-fits-schema', items: () => [] }, { rule: 'enumerated-value-allowed', items: () => [] }],
  repeatKey: ['node', 'concept', 'name', 'description', 'fields'],

  // After the commit, on updated and unchanged: the node's stored Tapestry JSON built again from the graph (ADR
  // tapestry-explorer-change/0020 Decision 1). A batch that takes update-node one day must run this after its own commit.
  async afterCommit(data, inputs) {
    return RF.refreshed(data, inputs.node);
  },
  async apply(inputs, ctx) {
    const { tx } = ctx;
    const read = (cypher, params) => tx.read(cypher, params);
    const key = inputs.node;

    // 1. What needs no graph (Decision 2).
    if (inputs.name === undefined && inputs.description === undefined && inputs.fields === undefined) {
      throw refusal(NOTHING_TO_CHANGE.code, 'Give name, description or fields to change. Nothing changed.');
    }
    const newName = typeof inputs.name === 'string' ? X.cleanName(inputs.name) : null;
    const fields = inputs.fields === undefined ? [] : fieldsOf(inputs.fields);
    const description = typeof inputs.description === 'string' ? inputs.description.trim() : undefined;
    if (description !== undefined) {
      // Compared as description is read, trimmed, so the same text given both ways is one value (review round 1,
      // finding 2); the field then takes the trimmed text.
      const inFields = fields.find(([f]) => f === 'description');
      const given = inFields && typeof inFields[1] === 'string' ? inFields[1].trim() : inFields && inFields[1];
      if (inFields && canon(given) !== canon(description)) {
        throw refusal(BAD_FIELDS.code, `description is ${JSON.stringify(shorten(description))}, but fields gives the description ${JSON.stringify(shorten(JSON.stringify(inFields[1])))}, and the two differ even once trimmed: give it one way, or the same both ways. Nothing changed.`, { input: 'description' });
      }
      if (inFields) inFields[1] = description;
    }
    const ta = K.assistant();
    if (!ta) throw refusal(NOT_INSTALLED.code, `This instance has no assistant key, so it can't tell its own nodes from another author's, or firmware's own. ${K.NO_ASSISTANT_KEY} Nothing changed.`);

    // 2. The lock on the node (Decision 5): two updates of one node go one at a time, and the second reads what the
    // first wrote. A key that names no node locks nothing, and unknown-node follows.
    await S.lockNode(tx, key);

    // 3. Whose node it is, and where its sections are kept (ADR dlist-watchlist/0002 Decision 1): unknown-node, as
    // requireOwn refuses it. One of the instance's own nodes is kept in its json tag and takes every later step as it
    // always has; any other node is kept beside, and changes only in the owner's own section.
    const facts = await N.whoseNode(read, key);
    if (!facts) throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${key}, which node names. Nothing changed.`, { input: 'node' });
    FS.refuseInstalledRecord(facts.uuid, { onCode: FIRMWARE_NODE.code, input: 'node' });
    const beside = M.keptIn(facts) === 'beside';
    // Firmware's own element, as theirs() sorts it, opened by firmware safety off (ADR firmware-safety-switch/0002 § 2):
    // what theirs() would refuse takes the instance's own path, in the node and its json tag, while a section this
    // instance keeps beside it still changes beside it. Where its sections are kept (keptIn) doesn't change.
    const opened = beside && !facts.person && !facts.placeholder && !!(X.firmwareElementOf(facts.uuid) || facts.own) && !FS.firmwareLocked();

    // 4. Its concepts, and what kind of node it is (Decision 4; Amendment 1).
    const conceptKeys = [...new Set((await F.conceptsOfNodes(read, [key])).map((r) => r.concept))].sort();
    const headers = conceptKeys.length ? await K.headersByKey(read, conceptKeys) : [];
    const byKey = new Map(headers.map((h) => [h.key, h]));
    const elsewhere = X.changedElsewhere({ conceptUuids: headers.map((h) => h.uuid), labels: facts.labels, uuid: facts.uuid });
    if (elsewhere) throw refusal(MADE_ELSEWHERE.code, X.say.changedElsewhere(labelOf(facts), elsewhere), { input: 'node' });
    // A node kept beside keeps its author's name, or firmware's: a new name is refused by its kind (ADR
    // dlist-watchlist/0002 Decision 2, item 1). The same name given again is no rename.
    if (beside && !opened && newName !== null && newName !== (facts.name || '')) throw theirs(facts);
    // The node firmware installed for one of its set links is firmware's whole, its name, its tags and any JSON on it:
    // any other call is refused firmware-node too, before its concept or its JSON is read, by what the installed-firmware
    // list records (ADR 0119 Decision 3, as amended after story 110).
    if (!opened && K.firmwareSetLinkOf(facts.uuid)) throw theirs(facts, null, { whole: true });
    const judged = conceptKeys.filter((c) => byKey.has(c) && !X.uncounted(byKey.get(c)));
    if (!judged.length) {
      throw refusal(NOT_AN_ELEMENT.code, `${labelOf(facts)} is an element of no concept${conceptKeys.length ? ' but word' : ''}: no other concept's class thread reaches it, so it has no section to change and no schema to check one against (design D9). graph add-to-concept makes a node an element of a concept. Nothing changed.`, { input: 'node' });
    }

    // 5. The locks on the headers of the concepts it judges, in tapestryKey order (Decision 5): a rename's name check,
    // and a create-element of the name in any of them, then go one at a time.
    for (const c of judged) await S.lockNode(tx, c);

    // 6. The concept whose section changes (Decision 6).
    const sectionChange = fields.length > 0 || description !== undefined;
    let target = null;
    if (typeof inputs.concept === 'string') {
      const c = await F.conceptOf(read, inputs.concept);
      if (!c) throw refusal(F.UNKNOWN_CONCEPT.code, F.say.unknownConcept(inputs.concept), { input: 'concept' });
      const h = byKey.get(inputs.concept) || (await K.headersByKey(read, [inputs.concept]))[0] || null;
      const oKey = h && h.oKey ? h.oKey : c.oKey;
      if (X.RESERVED_KEYS.includes(oKey)) throw refusal(X.RESERVED_KEY.code, X.say.reservedKey(c, oKey), { input: 'concept' });
      if (K.holdsNoWords(c.uuid)) throw refusal(MADE_ELSEWHERE.code, X.say.madeElsewhere(c, X.madeElsewhere(c.uuid)), { input: 'concept' });
      if (!judged.includes(inputs.concept)) {
        throw refusal(NOT_ITS_CONCEPT.code, `${labelOf(facts)} isn't an element of ${X.conceptLabel(c)}, so it has no section of that concept's to change. It is an element of ${judged.map((j) => conceptOf(byKey.get(j))).join('; ')}. graph add-to-concept makes a node an element of another concept. Nothing changed.`, { input: 'concept' });
      }
      target = inputs.concept;
    } else if (sectionChange) {
      if (judged.length > 1) {
        throw refusal(CONCEPT_NEEDED.code, `${labelOf(facts)} is an element of ${judged.length} concepts, ${judged.map((j) => `${conceptOf(byKey.get(j))}, its section ${byKey.get(j).oKey}`).join('; ')}: name the one whose section changes with concept. Which section fields go in is never guessed. Nothing changed.`, { input: 'concept' });
      }
      target = judged[0];
    }

    // 7. The node and its tags; its JSON (Decision 7). The section is the JSON's own key, never an inherited one, such as
    // a concept keyed __proto__ (review round 1, finding 1). The refusal names the input the call gave (finding 3).
    const targetKey = target ? byKey.get(target).oKey : null;
    const sectionInput = typeof inputs.concept === 'string' ? 'concept' : inputs.fields !== undefined ? 'fields' : 'description';
    const holds = (j) => own(j, targetKey) && isObject(j[targetKey]);
    let node;
    let tags;
    let jsonTags;
    let oldJson;
    let oldName;
    let kept = null;
    // For firmware's element, opened: the section only its json tag holds changes there (ADR firmware-safety-switch/0002
    // § 2). A node with no json tag reads as {}, so it is renamed, and a section change on it is no-section (Amendment 1).
    let inTag = false;
    if (beside) {
      // A node kept beside (ADR dlist-watchlist/0002 Decisions 2 and 3): its letter's JSON, or firmware's file's, and the
      // owner's sections kept beside it, read as add-to-concept reads them; no json tag reads as {}. The section changes
      // where the owner keeps one; one only the letter or the file holds stays theirs; with neither, no-section.
      kept = await M.jsonOf(read, facts, 'beside');
      ({ tags, jsonTags } = kept);
      node = { cached: kept.cached ? true : null };
      oldJson = kept.view;
      oldName = facts.name || '';
      if (sectionChange && !holds(kept.own)) {
        if (holds(kept.base) && !opened) throw theirs(facts, { key: targetKey, concept: byKey.get(target) });
        if (holds(kept.base)) inTag = true;
        else throw refusal(NO_SECTION.code, `Neither ${labelOf(facts)}'s JSON nor this instance's sections kept beside it hold a ${targetKey} section, the section of ${conceptOf(byKey.get(target))}. update-node changes a section the node already has; graph add-to-concept gives a node a section it lacks, for a concept it is already in as well as one it joins. Nothing changed.`, { input: sectionInput });
      }
      // The relationship types firmware's code names read their slug, alias and category from this section of their
      // json tag: a change to one is load-bearing (ADR firmware-safety-switch/0002 § 3).
      if (inTag && inputs.acceptBreaking !== true && targetKey === 'relationshipType' && byKey.get(target).uuid === K.firmwareUuid('relationship-type')) {
        const type = FS.kernelSection(kept.base[targetKey]);
        const breaks = type && FS.typeBreaks(type, fields);
        if (breaks) {
          const named = breaks.map((b) => b.field);
          const list = named.length === 1 ? named[0] : `${named.slice(0, -1).join(', ')} and ${named[named.length - 1]}`;
          throw FS.loadBearing(`${labelOf(facts)} is one of the relationship types firmware's code names, ${type.slug}, and the save changes its ${list}: ${breaks.map((b) => b.words).join('; and ')}.`, { loadBearing: FS.CASES.relationshipType, fields: named });
        }
      }
    } else {
      const rows = await read(U1, { key });
      node = rows[0] || {};
      tags = rows.filter((r) => r.type !== null && r.type !== undefined).map((r) => ({ key: r.tag, type: r.type, value: r.tagValue }));
      jsonTags = tags.filter((t) => t.type === 'json');
      if (!jsonTags.length) throw unreadable(facts, 'it has no json tag');
      const values = [...new Set(jsonTags.map((t) => t.value))];
      if (values.length > 1) throw unreadable(facts, `it has ${jsonTags.length} json tags that differ, and which one counts isn't guessed`);
      const got = F.readJson(values[0]);
      if (got.problem) throw unreadable(facts, got.problem);
      if (!isObject(got.json)) throw unreadable(facts, "its JSON isn't an object, so it has no sections");
      oldJson = got.json;
      oldName = (typeof node.value === 'string' && node.value) || (typeof node.name === 'string' && node.name) || facts.name || '';
      if (sectionChange && !holds(oldJson)) {
        throw refusal(NO_SECTION.code, `${labelOf(facts)}'s JSON has no ${targetKey} section, the section of ${conceptOf(byKey.get(target))}. update-node changes a section the node already has; graph add-to-concept gives a node a section it lacks, for a concept it is already in as well as one it joins. Nothing changed.`, { input: sectionInput });
      }
    }

    // 8. The new JSON (Decisions 8 and 9): the rename first, then the fields merged into the target section. For a node
    // kept beside, never renamed, the fields are merged into the owner's own section, and the JSON judged is the letter's
    // with the owner's sections laid over it (ADR dlist-watchlist/0002 Decision 3).
    const renaming = newName !== null && newName !== oldName;
    const name = renaming ? newName : oldName;
    let json = oldJson;
    let newOwn = beside ? kept.own : null;
    // Firmware's element, opened: its json tag's JSON, which a rename and a section only it holds change.
    let newBase = beside ? kept.base : null;
    let renamedSections = [];
    if (renaming && beside) {
      // Only firmware's element, opened, is renamed here: its json tag's JSON and the sections kept beside it, each
      // where it is (ADR firmware-safety-switch/0002 § 2).
      const b = X.renamedJson(kept.base, { was: oldName, now: newName });
      const o = X.renamedJson(kept.own, { was: oldName, now: newName });
      newBase = b.json;
      newOwn = o.json;
      renamedSections = [...new Set([...b.sections, ...o.sections])];
      json = F.overlaySections(newBase, newOwn);
    } else if (renaming) ({ json, sections: renamedSections } = X.renamedJson(oldJson, { was: oldName, now: newName }));
    const fieldChanges = [];
    if (sectionChange) {
      const from = beside ? (inTag ? newBase : newOwn) : json;
      const before = own(from, targetKey) && isObject(from[targetKey]) ? from[targetKey] : {};
      const entries = [...fields];
      if (description !== undefined && !entries.some(([f]) => f === 'description')) entries.push(['description', description]);
      for (const [f, v] of entries) {
        if (f !== 'name' && f !== 'slug') continue;
        const want = f === 'name' ? name : dtag.slug(name);
        if (v === null) throw refusal(BAD_FIELDS.code, `fields takes out the section's ${f}, which the section always keeps: give its ${f}, or leave ${f} out of fields. Nothing changed.`, { input: 'fields' });
        if (v !== want && !(own(before, f) && v === before[f])) {
          throw refusal(BAD_FIELDS.code, `fields gives the ${f} ${JSON.stringify(shorten(JSON.stringify(v)))}, but the node's ${f} is ${JSON.stringify(want)}${own(before, f) ? `, and its section holds ${JSON.stringify(before[f])}` : ''}: a section's ${f} is the node's own${f === 'slug' ? ' slug, the one its name gives,' : ' name'} or what it already holds. Rename the node with name, or leave ${f} out of fields. Nothing changed.`, { input: 'fields' });
        }
      }
      const after = X.mergeSection(before, entries);
      for (const field of [...new Set([...Object.keys(before), ...Object.keys(after)])].sort()) {
        const was = own(before, field) ? before[field] : null;
        const now = own(after, field) ? after[field] : null;
        if (canon(was) !== canon(now) || own(before, field) !== own(after, field)) fieldChanges.push({ field, was, now });
      }
      if (beside && inTag) {
        newBase = Object.fromEntries(Object.entries(newBase).map(([k, v]) => (k === targetKey ? [k, after] : [k, v])));
        json = F.overlaySections(newBase, newOwn);
      } else if (beside) {
        newOwn = Object.fromEntries(Object.entries(newOwn).map(([k, v]) => (k === targetKey ? [k, after] : [k, v])));
        json = F.overlaySections(newBase, newOwn);
      } else {
        json = Object.fromEntries(Object.entries(json).map(([k, v]) => (k === targetKey ? [k, after] : [k, v])));
      }
    }
    const text = JSON.stringify(beside ? newOwn : json);
    if (text.length > X.MAX_JSON) throw refusal(BAD_FIELDS.code, X.say.tooLong(text.length), { input: 'fields' });
    // Firmware's element, opened: whether its json tag's JSON changes, and so the node itself, not only beside it.
    const baseText = beside ? JSON.stringify(newBase) : null;
    const baseChanged = beside && baseText !== JSON.stringify(kept.base);
    if (baseChanged && baseText.length > X.MAX_JSON) throw refusal(BAD_FIELDS.code, X.say.tooLong(baseText.length), { input: 'fields' });
    const besideChanged = beside && text !== JSON.stringify(kept.own);

    const report = async (j) => {
      const order = [...(target ? [target] : []), ...conceptKeys.filter((c) => c !== target)];
      const out = [];
      for (const c of order) {
        const r = await Sch.fits(read, c, j, { record: facts.record });
        out.push({ concept: c, key: (byKey.get(c) && byKey.get(c).oKey) || null, fits: r.fits, problems: r.problems, problem: r.problem, waiting: r.waiting });
      }
      return out;
    };
    const slugOf = (j) => (targetKey && own(j, targetKey) && isObject(j[targetKey]) && typeof j[targetKey].slug === 'string' && j[targetKey].slug ? j[targetKey].slug : dtag.slug(name));
    // own is the node's: false for another author's, a person node and a placeholder (ADR dlist-watchlist/0002 Decision 7).
    const answerNode = (j) => ({ tapestryKey: key, name, address: facts.uuid, author: facts.author, own: facts.own, slug: slugOf(j), hasLetter: facts.hasLetter });

    // 9. Unchanged (Decision 12): nothing to write, so nothing is checked, as create-element's repeat checks nothing.
    if (!renaming && !fieldChanges.length) {
      return {
        data: { outcome: 'unchanged', node: answerNode(oldJson), changed: [], concepts: await report(oldJson), tolerated: [], copies: [], skipped: [], letterOutOfDate: false, cacheOutOfDate: false },
        changes: [],
      };
    }

    // 10. The name check (Decision 10): the element create-element would answer for the new name, in each judged concept.
    if (renaming) {
      const authors = R.ownKeys();
      for (const c of judged) {
        const h = byKey.get(c);
        const address = typeof h.uuid === 'string' && h.uuid ? `39999:${ta}:${dtag.childDTag(newName, h.uuid)}` : null;
        const other = (await X.repeatsOf(read, { concept: c, name: newName, authors, address })).find((r) => r.key !== key);
        if (other) {
          const how = typeof other.name === 'string' && other.name.toLowerCase() === newName.toLowerCase() ? `has the name ${JSON.stringify(other.name)}` : `sits at the address the name ${newName} gives, ${other.uuid}`;
          throw refusal(NAME_IN_USE.code, `In ${conceptOf(h)}, another of this instance's own elements, ${other.name ? `"${other.name}"` : 'one'} (${other.key}), ${how}: renaming ${labelOf(facts)} to ${newName} would leave two of the instance's own elements of one name in one concept, and graph create-element would find that one for the name. Nothing changed. Choose another name, or merge the two (graph merge-nodes, to come).`, { input: 'name', concepts: [c] });
        }
      }
    }

    // 11. Rule 4 (Decision 11): each judged concept whose section changed, every finding named. Then rule 10 over the
    // same items, every finding named too (ADR 0019 Decision 8). With tolerate, both rules' findings are collected
    // instead, and any finding tolerate never lets through (no-schema) is thrown; without it, a refusal whose every
    // finding tolerate would save ends with the way on to it (ADR dlist-watchlist/0002 Decisions 5 and 6).
    const changedKeys = new Set([...renamedSections, ...(fieldChanges.length ? [targetKey] : [])]);
    // A section that holds a name and a slug alone, of a concept no z tag names, is one create-element filled in. When
    // it lacked something before a rename, the rename isn't what is wrong with it (ADR fibercode-v2/0012 Decision 3).
    const bare = async (c) => {
      const { oKey: k, uuid } = byKey.get(c);
      if (tags.some((t) => t.type === 'z' && t.value === uuid)) return false;
      if ((k === targetKey && fieldChanges.length) || !isObject(oldJson[k]) || Object.keys(oldJson[k]).some((f) => f !== 'name' && f !== 'slug')) return false;
      return (await Sch.fits(read, c, oldJson, { record: facts.record })).fits === false;
    };
    const toJudge = [];
    for (const c of judged) if (changedKeys.has(byKey.get(c).oKey) && !(await bare(c))) toJudge.push(c);
    const items = toJudge.map((c) => ({ concept: c, json, record: facts.record }));
    let tolerated = [];
    if (items.length) {
      // The sources whose readable values it holds, locked first (ADR graph-operations-first-slice/0136 Decision 5).
      await require('./_enumerations').lockSources(tx, read, items);
      if (inputs.tolerate === true) {
        tolerated = await Sch.tolerateFindings(read, [['element-fits-schema', items], ['enumerated-value-allowed', items]]);
      } else {
        await Sch.checkElements(read, items, { every: true, wayOn: WAY_ON });
        await Sch.checkRule(read, 'enumerated-value-allowed', items, { every: true, wayOn: WAY_ON });
      }
    }

    // 12. The write (Decision 13): the node's name, its name tags, and its json tags, inline. For a node kept beside,
    // the owner's sections alone, in one property: no tag and no letter is written (ADR dlist-watchlist/0002 Decision 3).
    if (besideChanged) {
      const written = await F.writeCopies(tx, [{ key, props: { [PROPERTY]: text } }]);
      if (written !== 1) throw new Error('the node went missing while its sections were written');
    }
    const writes = [];
    const nameTags = tags.filter((t) => t.type === 'name');
    if (renaming) {
      writes.push({ key, props: { name: newName, tapestryValue: newName } });
      for (const t of nameTags) writes.push({ key: t.key, props: { value: newName } });
    }
    // The JSON goes inline, even over an LMDB reference, so the graph holds the change (BIBLE §30); only when it changed.
    if (!beside && text !== JSON.stringify(oldJson)) for (const t of jsonTags) writes.push({ key: t.key, props: { value: text } });
    if (baseChanged) for (const t of jsonTags) writes.push({ key: t.key, props: { value: baseText } });
    if (writes.some((w) => typeof w.key !== 'string')) throw new Error("a tag this update writes has no tapestryKey, so it can't be changed; run lifecycle migrate first");
    const written = await F.writeCopies(tx, writes);
    if (written !== writes.length) throw new Error(`the update wrote ${written} of its ${writes.length} nodes and tags: one went missing while it was written`);
    if (renaming && !nameTags.length) await E.addTags(tx, key, E.tagRows(facts.uuid || node.uuid, [['name', newName]], tags.length));

    // 13. Marked fields (Decision 14), and the copies the node now carries for its concepts' marks.
    const mapped = await F.mapNodes(tx, [key]);
    const marked = new Set();
    for (const c of judged) for (const m of await F.marksOf(read, { concept: c })) if (typeof m.property === 'string') marked.add(m.property);
    const [after] = await read(R1, { key });
    const props = after && isObject(after.n) ? after.n : {};
    const copies = Object.keys(props).filter((p) => marked.has(p)).sort();

    // 14. The answer and the entry (Decisions 15–18). A node kept beside never changes its letter (ADR
    // dlist-watchlist/0002 Decision 7).
    // Firmware's element, opened, renamed or changed in its json tag, is itself changed, as one of the instance's own is.
    const nodeChanged = !beside || renaming || baseChanged;
    const letterOutOfDate = nodeChanged && facts.hasLetter === true;
    const cacheOutOfDate = node.cached !== null && node.cached !== undefined;
    const notes = ["Changed in this instance's graph only: nothing was signed or sent anywhere."];
    if (!nodeChanged) notes.push(M.say.keptBeside(facts));
    if (letterOutOfDate) notes.push(`Its letter, ${facts.uuid}, now differs from it: export nostr sends one that matches when the assistant signed it, and answers owner-signed and leaves it as it is when the owner did.`);
    if (tolerated.length) {
      const about = [...new Set(tolerated.map((t) => t.concept))].map((c) => byKey.get(c) || { key: c });
      notes.push(M.say.toleratedNote(about, 'saved'));
    }
    const changed = [...(renaming ? ['name'] : []), ...fieldChanges.map((c) => `fields.${c.field}`)];
    const changes = [
      ...(renaming ? [{ change: 'node-renamed', node: key, was: oldName, now: newName }] : []),
      ...fieldChanges.map((c) => ({ change: 'field-changed', node: key, concept: target, field: c.field, was: c.was, now: c.now, ...(beside && !inTag ? { property: PROPERTY } : {}) })),
      ...F.copyChanges(mapped),
      // Each misfit tolerate let through, after the others, naming the concept it is about (ADR dlist-watchlist/0002
      // Decision 9).
      ...tolerated.map((t) => ({ change: 'misfit-tolerated', node: key, concept: t.concept, rule: t.rule, problems: t.problems })),
    ];
    return {
      data: { outcome: 'updated', node: answerNode(json), changed, concepts: await report(json), tolerated, copies, skipped: mapped.skipped, letterOutOfDate, cacheOutOfDate, note: notes.join(' ') },
      changes,
    };
  },
};
