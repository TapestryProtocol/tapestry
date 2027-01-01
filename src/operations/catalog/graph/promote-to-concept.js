'use strict';
/**
 * graph promote-to-concept: one of the instance's own elements made a concept, in place (story
 * graph-operations-first-slice #135, ADR graph-operations-first-slice/0135). The node becomes its concept's header, and
 * the seven other core nodes and the property tree are made beside it by the builder graph create-concept uses
 * (_makeConcept.js). Nothing is signed, published or sent, and no key is read.
 */

const { refusal } = require('../../refusal');
const { CHANGE_ENTRY } = require('../../changes');
const { REFUSALS: FORMATS } = require('../../formats');
const N = require('./_nodes');
const F = require('./_fields');
const S = require('./_sets');
const K = require('./_concepts');
const X = require('./_elements');
const M = require('./_memberships');
const A = require('./_atoms');
const P = require('./_properties');
const E = require('./_eventless');
const W = require('./_readdress');
const { CONCEPT, makeConcept, refreshMade } = require('./_makeConcept');

const labelOf = N.labelOf;
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const NOTE = "This concept is in this instance's graph only: no event backs it, so only a backup (lifecycle backup) keeps it (BIBLE §30). Its header is the element it was, with the same tapestryKey, still an element of each concept it was in.";
/** The tags an element has and a header doesn't, or has with another value: all are made anew. */
const HEADER_TAGS = Object.freeze(['d', 'name', 'names', 'slug', 'concept-graph', 'json']);

// ── the refusals (Decision 6) ──
const R = (code, status, when) => Object.freeze({ code, status, when });
const NOT_INSTALLED = K.NOT_INSTALLED;
const UNKNOWN_NODE = R('unknown-node', 404, 'A node that names no node of the graph (a change entry is not one)');
const FIRMWARE_NODE = R('firmware-node', 409, "One of firmware's own nodes, whether firmware safety is on or off: a firmware reinstall would write it again as it was");
const MADE_ELSEWHERE = R('made-elsewhere', 409, "A node that is already a part of the graph's structure: a set, a superset, a property, a JSON schema, another of a concept's core nodes, a graph rule, an Atom, or a node that has a concept's own wiring");
const NOT_AN_ELEMENT = R('not-an-element', 409, "A tag, or a node no concept's class thread reaches: there is no element to promote. graph create-concept makes a new concept");
const HAS_LETTER = R('has-letter', 409, 'A node with a letter: its letter says it is an element, and an import of it would write that again');
const HAS_ATOMS = R('has-atoms', 409, 'A node reduced to Atoms, which hold its fields as an element');
const KEY_IN_USE = R('key-in-use', 409, "A name whose key another of this instance's own concepts holds, or that a concept already stands at the address of; the refusal names that concept in its message and in `holder`: its tapestryKey, name and key");
const UNREADABLE_JSON = R('unreadable-json', 409, "A node whose JSON can't be read: json tags that differ, JSON that doesn't parse or isn't an object, a word block that isn't one, or a conceptHeader section on a node that is no concept header");
const INVALID_FIELDS = R('invalid-fields', 409, "A node whose JSON fits one of its concepts now and wouldn't as a concept header; the refusal lists every problem. A node that already didn't fit is promoted, and `concepts` says so");
const NAMED_BY_ADDRESS = R('named-by-address', 409, "A node whose address stands in text that can't safely take the new one: on another author's node or firmware's, in JSON kept in the Tapestry LMDB, in JSON that doesn't parse, or inside a longer text; the refusal names each such node in `nodes`");

const say = {
  elsewhere(label, { what }) {
    return `${label} is ${what}, a part of the graph's structure rather than a plain element, so it can't be made a concept. Nothing changed.`;
  },
  namedBy(label, address, stuck) {
    const first = stuck.slice(0, 5).map(({ facts, why }) => `${labelOf(facts)}: ${why}`);
    const more = stuck.length - first.length;
    return `Promoting ${label} gives it a new address, and its address now, ${address}, is named by ${stuck.length === 1 ? 'a node' : `${stuck.length} nodes`} this call can't safely change. ${first.join('; ')}${more ? `; and ${more} more` : ''}. Nothing changed.`;
  },
};

// ── the answer ──
const LIST = (description, items) => ({ type: 'array', description, items });
const READDRESSED = LIST('Each other node of this instance whose JSON, tags or own sections named the old address, and now name the new one', {
  type: 'object',
  required: ['tapestryKey', 'name', 'letterOutOfDate'],
  properties: {
    tapestryKey: { type: 'string', description: "The node's tapestryKey" },
    name: { type: 'string', nullable: true, description: 'Its name' },
    letterOutOfDate: { type: 'boolean', description: 'Whether it has a letter, which still says what it said before' },
  },
});
const DIFFERS = LIST('On already-concept, each input given that differs from what the concept holds; empty otherwise', {
  type: 'object',
  required: ['input', 'given', 'holds'],
  properties: {
    input: { type: 'string', enum: ['plural', 'description'] },
    given: { type: 'string', description: 'The input, as cleaned' },
    holds: { type: 'string', nullable: true, description: 'What the concept holds' },
  },
});

/** The relationships that wire a concept's own nodes, or put others in a class thread: whether the node has one. */
async function isWired(read, key) {
  const { TERM, ...wiring } = K.rel();
  const rows = await read(
    `MATCH (n:TapestryNode {tapestryKey: $key})-[r]-()
     WHERE type(r) IN $types OR (type(r) = $term AND startNode(r) = n)
     RETURN count(r) AS n`,
    { key, types: Object.values(wiring).filter((t) => typeof t === 'string'), term: TERM },
  );
  return rows.length > 0 && Number(rows[0].n) > 0;
}

/**
 * What names the old address (Decision 5), read under a lock on each node to be changed (Decision 7), so an edit another
 * call saves meanwhile is kept. The nodes are locked in tapestryKey order, and read again until none is new.
 */
async function planUnderLocks(tx, read, at) {
  const locked = new Set();
  for (;;) {
    const plan = await W.planOf(read, at);
    const more = plan.changed.map((c) => c.facts.key).filter((k) => !locked.has(k)).sort();
    // A call that will be refused writes nothing, so it needs no lock.
    if (plan.stuck.length || !more.length) return plan;
    for (const k of more) { await S.lockNode(tx, k); locked.add(k); }
  }
}

/** The node whole, for the change entry: its labels, its properties, and its tags with every value each has. */
async function wholeOf(read, key) {
  const [row] = await read('MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange RETURN n, labels(n) AS labels', { key });
  const { _labels, _id, ...properties } = row.n; // eslint-disable-line no-unused-vars
  const { tags } = await M.readNode(read, key, { values: true });
  return { labels: [...row.labels].sort(), properties, tags: tags.map(({ values, ...t }) => ({ ...t, ...Object.fromEntries(values.slice(1).map((v, i) => [`value${i + 1}`, v])) })) };
}

/** The element's JSON as a header's (Decision 3): its sections stay, and its word block keeps what a header's doesn't say. */
function headerJson(json, made) {
  const { word = {}, ...sections } = json;
  const types = Array.isArray(word.wordTypes) ? word.wordTypes : [];
  const { slug, name, title } = made.word;
  return {
    word: { ...word, slug, name, title, wordTypes: ['word', 'conceptHeader', ...types.filter((t) => t !== 'word' && t !== 'conceptHeader')] },
    conceptHeader: made.conceptHeader,
    ...sections,
  };
}

/** A node that already is one of the instance's own concept headers (Decision 6). */
async function already(read, key, inputs) {
  const given = K.cleanInputs({ plural: inputs.plural, description: inputs.description });
  const concept = await K.describeConcept(read, key);
  if (!concept) return null;
  const { deriveAllNames } = require('../../../lib/conceptNames');
  const differs = [];
  if (given.plural && deriveAllNames(given.plural, given.plural).oNames.plural !== String(concept.names.plural || '').toLowerCase()) differs.push({ input: 'plural', given: given.plural, holds: concept.names.plural || null });
  if (given.description && given.description !== concept.description) differs.push({ input: 'description', given: given.description, holds: concept.description });
  return {
    data: {
      outcome: 'already-concept', concept: { ...concept, firmware: K.isFirmware(concept.address), light: await require('./_light').lightOf(read, concept.nodes, concept.conceptHeader) }, properties: [], concepts: [],
      addressWas: null, readdressed: [], differs, cacheOutOfDate: false, cacheNotRebuilt: [],
    },
    changes: [],
  };
}

module.exports = {
  group: 'graph',
  name: 'promote-to-concept',
  kind: 'write',
  access: 'owner-and-admins',
  summary: "Make one of this instance's own elements a concept, in place, keeping its tapestryKey",
  description: [
    "Makes the element whose tapestryKey is `node` a concept, so that it can have elements of its own: golden retriever, a dog breed, becomes the concept golden retriever and is still a dog breed. The node itself becomes the concept's header. The seven other core nodes and the property nodes are made beside it, just as graph create-concept makes them. The answer gives the concept, its `properties`, and in `concepts` each concept the node is still an element of, with whether its JSON fits.",
    "The node keeps its tapestryKey, its name, its author, its fields and every relationship it had, so a `tapestry:<tapestryKey>` that names it still does. Its kind becomes 39998, and its address the one graph create-concept would give the name. Where this instance's own nodes named the old address, in their JSON or a tag, they take the new one, and `readdressed` lists them. Where the address stands in text this can't safely change, the call is refused (`named-by-address`).",
    "It happens in this instance's graph only: nothing is signed or sent. So a node with a letter is refused (`has-letter`), and so is one of firmware's or another author's. The concept's names come from the node's own name, in lowercase as every concept's are; `plural` and `description` are what graph create-concept would take.",
    "Call it with `dryRun: true` first: it makes the whole change, checks it and takes it back, so it answers what the real call would, or its refusal. Safe to repeat: a node that is already one of this instance's concepts answers `already-concept` and changes nothing, naming in `differs` each input that isn't what the concept holds. No operation turns a concept back into an element. The change entry keeps the node as it was. After the commit the JSON kept in the Tapestry LMDB is brought in line, and `cacheNotRebuilt` lists each node it couldn't be for.",
  ].join('\n\n'),
  inputs: {
    node: N.keyInput("The tapestryKey of the element to make a concept: one of this instance's own, with no letter"),
    plural: { schema: { type: 'string', maxLength: 1000 }, description: "The concept's plural name, such as golden retrievers; left out, the node's name with an s" },
    description: { schema: { type: 'string', maxLength: 10000 }, description: 'What the concept is, in a sentence or two' },
    dryRun: { schema: { type: 'boolean' }, description: 'true: change and record nothing, and answer what the same call would do (would-promote), or its refusal' },
  },
  result: {
    description: 'The concept the node now is, with what the call made and changed; and the change entry it recorded (null when it changed nothing)',
    schema: {
      type: 'object',
      required: ['outcome', 'concept', 'properties', 'concepts', 'addressWas', 'readdressed', 'differs', 'cacheOutOfDate', 'cacheNotRebuilt', 'change'],
      properties: {
        outcome: { type: 'string', enum: ['promoted', 'already-concept', 'would-promote'], description: "promoted; already-concept when the node is one of this instance's concepts already; would-promote for a dry run" },
        concept: CONCEPT,
        properties: P.PROPERTIES("The property nodes made with the concept, one for each field of its JSON schema, in the schema's order; for a dry run, each with a null tapestryKey; empty on already-concept"),
        concepts: { ...X.CONCEPTS, description: "Each concept the node was an element of, and still is, and whether its JSON now fits that concept's schema; empty on already-concept" },
        addressWas: { type: 'string', nullable: true, description: "The node's address before; null when it had none, and on already-concept" },
        readdressed: READDRESSED,
        differs: DIFFERS,
        note: { type: 'string', description: 'On promoted: where the concept is kept' },
        cacheOutOfDate: P.CACHE,
        cacheNotRebuilt: {
          ...P.CACHE_NOT_REBUILT,
          description: 'Each node this call made, changed or left in a set, that set included, whose JSON in the Tapestry LMDB could not be brought in line with the graph after the commit; empty when all were, for a dry run and on already-concept',
        },
        change: CHANGE_ENTRY,
      },
    },
  },
  refusals: [
    NOT_INSTALLED, UNKNOWN_NODE, N.PERSON_NODE, N.PLACEHOLDER_NODE, N.NOT_OWN_NODE, FIRMWARE_NODE, MADE_ELSEWHERE, NOT_AN_ELEMENT, HAS_LETTER, HAS_ATOMS,
    K.BAD_NAME, K.BAD_DESCRIPTION, KEY_IN_USE, K.NO_FREE_ADDRESS, UNREADABLE_JSON, INVALID_FIELDS, NAMED_BY_ADDRESS,
    ...FORMATS,
  ],
  guards: [],
  repeatKey: ['node'],

  async apply(inputs, ctx) {
    const { tx } = ctx;
    const read = (cypher, params) => tx.read(cypher, params);
    const key = inputs.node;
    const about = { input: 'node' };

    // 1. The concept lock, then the node's (Decision 7). Every read that decides the call comes after them.
    await K.lock(tx);
    const ta = K.assistant();
    await S.lockNode(tx, key);

    // 2. Whose node it is, and what kind (Decision 6).
    const facts = await N.whoseNode(read, key);
    if (!facts) throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${key}, which node names. Nothing changed.`, about);
    const label = labelOf(facts);
    N.refuseUnlessOwn(facts, about);
    if (facts.labels.includes('ConceptHeader') || facts.labels.includes('ListHeader')) {
      const is = await already(read, key, inputs);
      if (is) return is;
    }
    if (K.isFirmwareOwn({ address: facts.uuid })) throw refusal(FIRMWARE_NODE.code, `${label} is firmware's own: a firmware reinstall would write it again as it was, so it can't be made a concept here. Nothing changed.`, about);
    const conceptKeys = [...new Set((await F.conceptsOfNodes(read, [key])).map((r) => r.concept))].sort();
    const headers = conceptKeys.length ? await K.headersByKey(read, conceptKeys) : [];
    const elsewhere = X.changedElsewhere({ conceptUuids: headers.map((h) => h.uuid), labels: facts.labels, uuid: facts.uuid });
    if (elsewhere) throw refusal(MADE_ELSEWHERE.code, say.elsewhere(label, elsewhere), about);
    const isTag = facts.labels.includes('NostrEventTag');
    if (!isTag && await isWired(read, key)) throw refusal(MADE_ELSEWHERE.code, say.elsewhere(label, { what: "a node with a concept's own wiring" }), about);
    if (isTag || !conceptKeys.length) throw refusal(NOT_AN_ELEMENT.code, `${label} is ${isTag ? 'a tag' : 'an element of no concept'}, so there is no element to promote. Nothing changed. graph create-concept makes a new concept.`, about);
    if (facts.hasLetter) throw refusal(HAS_LETTER.code, `${label} has a letter, which says it is an element: an import of that letter would write that again. Nothing changed.`, about);
    if ((await A.atomized(read, [key])).length) throw refusal(HAS_ATOMS.code, `${label} has been reduced to Atoms, which hold its fields as an element, so it can't be made a concept. Nothing changed.`, about);

    // 3. Its concepts' headers, locked in tapestryKey order, word's and graphContext's aside, as delete-node locks them.
    const byKey = new Map(headers.map((h) => [h.key, h]));
    for (const c of conceptKeys) if (!X.RESERVED_KEYS.includes((byKey.get(c) || {}).oKey)) await S.lockNode(tx, c);

    // 4. The concept's names, its key and its address, as create-concept works them out.
    let given;
    try {
      given = K.cleanInputs({ name: facts.name || '', plural: inputs.plural, description: inputs.description }, { create: true });
    } catch (e) {
      // The name is the node's, not an input, so its refusal is about node.
      if (e && e.isRefusal && e.extra.input === 'name') throw refusal(e.code, `${e.message} It is the name of ${label}. Nothing changed.`, about);
      throw e;
    }
    const { deriveAllNames } = require('../../../lib/conceptNames');
    const names = deriveAllNames(given.name, given.plural);
    const own = await K.ownConcepts(read);
    const ending = "and a concept's key never changes. Nothing changed. Give the element another name first (graph update-node).";
    const held = K.keyHolder(own, names.oKeys.singular, { ending });
    if (held) throw refusal(KEY_IN_USE.code, held.message, { ...about, holder: K.holderOf(held) });
    const standing = K.repeatOf(own, given.name, ta);
    if (standing) throw refusal(KEY_IN_USE.code, `${standing.names.singular || standing.name} (${standing.uuid}), one of this instance's concepts, already stands where the name ${given.name} would put this one. Nothing changed. Give the element another name first (graph update-node).`, { ...about, holder: K.holderOf({ concept: standing }) });
    const supersets = await K.supersetsOf(read, K.firmwareSlugs());
    const d = await K.freeD(read, given.name, ta);
    if (!d) throw refusal(K.NO_FREE_ADDRESS.code, `Every address the name ${given.name} gives is held, with each versioning nonce to ~${K.MAX_NONCE}. Nothing changed. Give the element another name first (graph update-node).`, about);

    // 5. Its JSON as a header's (Decision 3).
    const unreadable = (why) => refusal(UNREADABLE_JSON.code, `${label}'s JSON can't be made a concept header's: ${why}. Nothing changed.`, about);
    const { base, tags } = await M.jsonOf(read, facts, 'json-tag');
    if (Object.prototype.hasOwnProperty.call(base, 'conceptHeader')) throw unreadable('it already has a conceptHeader section, though the node is no concept header');
    if (base.word !== undefined && !isObject(base.word)) throw unreadable("its word block isn't an object");
    // A description tag it already has is its concept's description when none is given.
    const described = tags.find((t) => t.type === 'description');
    const description = given.description || (described && described.value) || null;
    const built = K.conceptNodes({ names, d, ta, description, requires: K.NEW_CONCEPT_REQUIRES });
    const address = built.nodes.conceptHeader.uuid;
    const was = facts.uuid;
    const moves = typeof was === 'string' && was !== address;
    const mine = JSON.stringify(headerJson(base, built.nodes.conceptHeader.json));
    const followed = moves ? W.follow(mine, was, address) : { text: mine, stuck: false };

    // 6. Whether it still fits each concept it is in (Decision 6).
    const Sch = require('./_schemas');
    const json = JSON.parse(followed.text);
    const concepts = [];
    for (const c of conceptKeys) {
      const before = await Sch.fits(read, c, base, { record: facts.record });
      const now = await Sch.fits(read, c, json, { record: facts.record });
      // Judged against word, an element with no event waits for graphContext (null): all the rest of it fits.
      const fitted = before.fits === true || (before.fits === null && before.waiting);
      if (now.fits === false && fitted) {
        throw refusal(INVALID_FIELDS.code, `As a concept header, ${label} would no longer fit the JSON schema of ${X.conceptLabel(byKey.get(c) || { key: c })}: ${Sch.listProblems(now.problems)}. Nothing changed.`, { ...about, problems: now.problems });
      }
      concepts.push({ concept: c, key: (byKey.get(c) || {}).oKey || null, fits: now.fits, problems: now.problems, problem: now.problem, waiting: now.waiting });
    }

    // 7. What names its old address (Decision 5): every other node's text, and its own.
    const others = moves ? await planUnderLocks(tx, read, { key, was, now: address }) : { rows: [], changed: [], stuck: [] };
    const kept = tags.filter((t) => !HEADER_TAGS.includes(t.type) && !(t.type === 'description' && given.description));
    const { tags: whole } = await M.readNode(read, key, { values: true });
    const keptRows = [];
    let stuck = followed.stuck;
    for (const t of whole.filter((x) => moves && kept.some((q) => q.key === x.key))) {
      const props = {};
      t.values.forEach((v, i) => {
        if (v === was) props[i ? `value${i}` : 'value'] = address;
        else if (W.names(v, was)) stuck = true;
      });
      if (Object.keys(props).length) keptRows.push({ key: t.key, props });
    }
    const wasWhole = await wholeOf(read, key);
    const beside = moves ? W.change(wasWhole.properties.tapestryOwnSections, { was, now: address, json: true }) : null;
    if (beside && beside.now) keptRows.push({ key, props: { tapestryOwnSections: beside.now } });
    const inTheWay = [...(stuck ? [{ facts, why: 'its own text names the address inside a longer text' }] : beside && beside.why ? [{ facts, why: beside.why }] : []), ...others.stuck];
    if (inTheWay.length) {
      throw refusal(NAMED_BY_ADDRESS.code, say.namedBy(label, was, inTheWay), { ...about, nodes: inTheWay.map((x) => ({ tapestryKey: x.facts.key, name: x.facts.name, author: x.facts.author })) });
    }
    const inst = { ta, superset: supersets.property, propertyUuid: K.firmwareUuid('property') };
    const tree = await P.planNewTree(read, { nodes: built.nodes, oKey: names.oKeys.singular, inst });

    // 8. The node made the header, then the rest of its concept (Decisions 2 and 3).
    const drop = tags.filter((t) => !kept.includes(t));
    if (drop.some((t) => typeof t.key !== 'string')) throw new Error(`a tag of ${label} has no tapestryKey, so it can't be changed; run lifecycle migrate first`);
    const headerTags = built.nodes.conceptHeader.tags
      .filter(([type]) => type !== 'description' || given.description)
      .map((t) => (t[0] === 'json' ? ['json', followed.text] : t));
    await E.becomeHeader(tx, key, { uuid: address, drop: drop.map((t) => t.key), tags: headerTags });
    const made = await makeConcept(tx, read, { built, tree, supersets, inst, createdAt: Math.floor(Date.now() / 1000), names, description, header: { key } });

    // 9. The text that named its old address, and the marked fields whose value that was.
    const rows = [...keptRows, ...others.rows];
    if (await F.writeCopies(tx, rows) !== rows.length) throw new Error(`a node or tag that named ${was} changed while it was being written; nothing was changed, try again`);
    const mapped = await F.mapNodes(tx, [key, ...others.changed.map((c) => c.facts.key)]);

    // 10. The answer, the entry (Decision 9) and what the stored JSON owes (Decision 10): each set that holds the node
    // goes last, since a set's entry names its members from their own entries.
    const { TERM } = S.aliases();
    const sets = await read(
      `MATCH (s:TapestryNode)-[:\`${TERM}\`]->(:TapestryNode {tapestryKey: $key}) WHERE NOT s:GraphChange
       RETURN DISTINCT s.tapestryKey AS key, s.name AS name ORDER BY key`,
      { key },
    );
    const last = new Set(sets.map((s) => s.key));
    const refresh = [...made.toRefresh, ...others.changed.map((c) => ({ key: c.facts.key, name: c.facts.name }))].filter((n) => !last.has(n.key));
    const dryRun = inputs.dryRun === true;
    const noKeys = Object.fromEntries(K.ROLES.map((r) => [r, r === 'conceptHeader' ? key : null]));
    return {
      dryRun,
      data: {
        outcome: dryRun ? 'would-promote' : 'promoted',
        concept: dryRun ? { ...made.concept, nodes: noKeys } : made.concept,
        properties: dryRun ? made.properties.map((p) => ({ ...p, property: null })) : made.properties,
        concepts,
        addressWas: was,
        readdressed: others.changed.map((c) => ({ tapestryKey: c.facts.key, name: c.facts.name, letterOutOfDate: c.letterOutOfDate })),
        differs: [],
        ...(dryRun ? {} : { note: NOTE }),
        cacheOutOfDate: !dryRun,
        cacheNotRebuilt: dryRun ? [] : P.notYetRebuilt([...refresh, ...sets]),
      },
      changes: [
        { change: 'element-promoted', node: key, was: wasWhole, now: await wholeOf(read, key) },
        ...made.changes,
        ...others.changed.map((c) => ({ change: 'address-followed', node: c.facts.key, was: c.was, now: c.now })),
        ...F.copyChanges(mapped),
      ],
    };
  },

  /** The Tapestry LMDB brought in line once the promotion is committed (Decision 10), in create-concept's order. */
  async afterCommit(data) {
    if (!data || data.outcome !== 'promoted') return data;
    return refreshMade(data);
  },
};
