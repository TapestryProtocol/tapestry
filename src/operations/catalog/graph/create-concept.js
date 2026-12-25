'use strict';
/**
 * graph create-concept — a concept, with its eight core nodes and their wiring, and no event (catalog §2; story
 * graph-operations-first-slice #16, AC1–AC5, AC7, AC8; ADR graph-operations-first-slice/0016 Decisions 1–8, 10, 11).
 *
 * A write through the write path (src/operations/write.js), with no guard: it is safe to repeat by name (an own concept
 * at an address the name gives, made with the slug the name gives, is returned untouched, A9's contract), it refuses a
 * name whose key another own concept holds by its own check, it records a change entry when it makes a concept, and it
 * signs nothing. Every read that decides the call comes after the concept lock (story graph-operations-first-slice
 * #103, ADR graph-operations-first-slice/0103 Decisions 2 to 5): a slug may repeat, a key may not. Each node is the one the nostr import would make of the letter today's
 * create-concept signs, recorded without signing (_eventless.js, _concepts.js).
 *
 * Its answer says whether the concept is firmware's, as does each near match, and the near matches include a concept
 * that shares a word with the name (story graph-operations-first-slice #75, ADR graph-operations-first-slice/0075).
 *
 * A concept it makes has its property tree from the start: a property node for each field of its JSON schema, made as a
 * property write makes one (_properties.js's planNewTree and makeProperty), and after the commit each node's JSON in the
 * Tapestry LMDB (story graph-operations-first-slice #132, ADR graph-operations-first-slice/0132).
 */

const { CHANGE_ENTRY } = require('../../changes');
const K = require('./_concepts');
const E = require('./_eventless');
const P = require('./_properties');
const { refreshCopies, refreshedList } = require('./_refresh');

const NOTE = "This concept is in this instance's graph only: no event backs it, so only a backup (lifecycle backup) keeps it (BIBLE §30). export nostr is how it is published.";
/** The note on already-exists for a firmware concept (ADR 0075 Decision 2). It names no operation, so a new write doesn't date it. */
const FIRMWARE_NOTE = 'This concept is firmware\'s own. Writes to its properties or its schema are refused (firmware-concept). The CLI skill\'s section "Before you make a concept" says what to do.';
/** The concept answered: K.CONCEPT with firmware, on this answer alone (ADR 0075 Decision 1). */
const CONCEPT = Object.freeze({
  ...K.CONCEPT,
  required: [...K.CONCEPT.required, 'firmware'],
  properties: {
    ...K.CONCEPT.properties,
    firmware: { type: 'boolean', description: "Whether it is firmware's own: its address is the assistant's for a concept of the active firmware. Property and schema writes refuse such a concept" },
  },
});

/** The nodes still behind, in the property writes' shape, with what a repeat of this call does and doesn't do. */
const CACHE_NOT_REBUILT = Object.freeze({
  ...P.CACHE_NOT_REBUILT,
  description: "Each node made, and the property concept's superset, whose JSON in the Tapestry LMDB could not be brought in line with the graph after the commit; empty when all were, and on already-exists, which refreshes nothing. graph set-schema, given the concept's JSON schema again, tries its primary property, property nodes, JSON schema node, property tree graph and Properties Set again, and the property concept's superset; not the header, superset, concept graph or core nodes graph",
});

module.exports = {
  group: 'graph',
  name: 'create-concept',
  kind: 'write',
  access: 'owner-and-admins',
  summary: 'A concept, with its eight core nodes and their wiring, and no event',
  description: [
    "Makes a concept named `name`: its header and its seven other core nodes (superset, JSON schema, primary property, properties set, property tree graph, concept graph and core nodes graph), wired as today's create-concept wires them, each an element of the concepts it belongs to, and none signed or sent anywhere. Its superset goes under word's superset, so each element of the concept is an instance of word, as the firmware's rule R10 asks; graph delete-concept takes that link with the concept. Its Properties Set is a set under property's superset, holding the concept's properties: the primary property, the three property nodes made with it, and each property graph add-property adds. Each node is what the nostr import would make of the letter today's route signs, at the address that letter would carry, with no event: a later letter lands on the same node. The names are trimmed, and each run of white space inside them becomes one space. Left out, `plural` is the name with an s.",
    "The JSON schema it makes asks each element for one section, under the concept's key (`coffeeHouse` for a concept named coffee house), in which `name` and `slug` are required, each text, and `description` may be given, as text. `name` and `slug` are marked unique (`x-tapestry.unique`); no write checks the mark, though graph create-element answers `already-exists` for this instance's own element of the concept with the same name, or at the address the name gives. graph create-element fills `name` and `slug` from the name it is given, so an element can be made from its name alone. Each of the three fields has its property node from the start, under the primary property, as graph add-property would make it, so the property tree is in line with the schema; `properties` lists them. After the commit, each node made has its JSON stored in the Tapestry LMDB; `cacheNotRebuilt` names any whose JSON could not be. graph add-property adds a field to the schema, and graph set-schema replaces the schema whole.",
    "Safe to repeat: when one of this instance's own concepts has its header at an address the name gives (39998:<assistant>:<d>, with d the name's d-tag, plain or with a nonce from ~1 to ~99) and was made with the slug the name gives, it changes nothing, records nothing and answers `already-exists` with that concept, naming in `differs` each input given that differs from what the concept holds, so the plural or description given isn't assumed saved. The slug the concept holds now doesn't count: one whose slug graph update-concept changed is still found by the name it was made with. A name that gives the same address and another slug, such as `c++` beside `c`, is another concept, made at the next nonce. The concept answered may be firmware's own, such as `graph` or `set`: `concept.firmware` says so, and the answer's `note` says that writes to its properties or its schema are refused (`firmware-concept`) and where to read what to do. A name whose key another of this instance's concepts holds is refused (`key-in-use`), since a concept's key, what its elements' JSON is filed under, never changes, though two concepts may hold one slug. That refusal carries `holder`: the tapestryKey of the concept that holds the key, its singular name and its key.",
    "Every answer lists, in `similar`, the concepts close to the one asked for, up to ten: any other concept with the same slug, the instance's own or another author's (`same-slug`, such as a shared concept), any concept with the same name and another slug (`same-name`), any whose singular is the plural asked for, or whose plural is the singular (`plural-swap`), and any that shares a word with the name asked for (`shares-word`): `pet dog` lists `dog`, and `dog` lists `pet dog`. A concept shares a word when its singular or plural is a run of the asked name's words, side by side, or the asked name is a run of its words; case doesn't count. A space, a hyphen, a slash or a comma ends a word, as most punctuation does; an apostrophe, a full stop or a colon between two letters doesn't, nor a full stop or a comma between two digits, nor an underscore: `dog's bed` is the words `dog's` and `bed`, and `pet_dog` is one word. A name made only of stop words, such as `will`, matches nothing by word. Each concept is listed once, under the first match that applies, sorted in that order and then by address, the instance's own first among the slug matches; the word matches come last, the instance's own first among them. Each entry, and `concept`, has `firmware`: whether it is firmware's own. When one is firmware's, the CLI skill's section \"Before you make a concept\" says what to do. None of them stops the create. The concept is in this instance's graph only: only a backup keeps it.",
  ].join('\n\n'),
  inputs: {
    name: { schema: { type: 'string', maxLength: 1000 }, required: true, description: 'Its singular name, such as coffee house (trimmed; up to 200 characters)' },
    plural: { schema: { type: 'string', maxLength: 1000 }, description: 'Its plural name, such as coffee houses; left out, the name with an s' },
    description: { schema: { type: 'string', maxLength: 10000 }, description: 'What it is, in a sentence or two' },
  },
  result: {
    description: 'The concept made, or the one this call repeats, which was made with the name; what differs from it; the concepts close to it; and the change entry this call recorded (null when it changed nothing)',
    schema: {
      type: 'object',
      required: ['outcome', 'concept', 'properties', 'differs', 'similar', 'moreSimilar', 'cacheOutOfDate', 'cacheNotRebuilt', 'change'],
      properties: {
        outcome: { type: 'string', enum: ['created', 'already-exists'], description: 'created, or already-exists when one of this instance\'s concepts was made with the name, at an address it gives' },
        concept: CONCEPT,
        properties: P.PROPERTIES("The property nodes made with the concept, one for each field of its JSON schema, in the schema's order; empty on already-exists (graph describe-concept lists the ones it has)"),
        differs: {
          type: 'array',
          description: 'On already-exists, each input given that differs from what the concept holds; empty otherwise',
          items: {
            type: 'object',
            required: ['input', 'given', 'holds'],
            properties: {
              input: { type: 'string', enum: ['name', 'plural', 'description'] },
              given: { type: 'string', description: 'The input, as cleaned' },
              holds: { type: 'string', nullable: true, description: 'What the concept holds' },
            },
          },
        },
        similar: K.SIMILAR,
        moreSimilar: { type: 'boolean', description: 'Whether there may be close concepts the list doesn\'t hold: true when more than ten matched, and true when the read for shared words met its limit, even with fewer than ten listed, since some headers that hold an asked word\'s letters were never checked. graph search with kind concept finds the rest' },
        note: { type: 'string', description: "On created: where the concept is kept. On already-exists for a firmware concept: that it is firmware's, and what refuses it" },
        cacheOutOfDate: P.CACHE,
        cacheNotRebuilt: CACHE_NOT_REBUILT,
        change: CHANGE_ENTRY,
      },
    },
  },
  refusals: [K.BAD_NAME, K.BAD_DESCRIPTION, K.NOT_INSTALLED, K.NO_FREE_ADDRESS, K.KEY_IN_USE],
  guards: [],
  repeatKey: ['name'],

  async apply(inputs, ctx) {
    const { tx } = ctx;
    const read = (cypher, params) => tx.read(cypher, params);
    const given = K.cleanInputs(inputs, { create: true });
    const ta = K.assistant();
    await K.lock(tx);
    if (!ta) throw new Error('the lock was taken, but the instance has no assistant key');
    const { deriveAllNames } = require('../../../lib/conceptNames');
    const names = deriveAllNames(given.name, given.plural);
    const slug = names.oSlugs.singular;
    const asked = { singular: names.oNames.singular, plural: names.oNames.plural, slug };
    // Every read that decides the call comes after the lock: two calls at once, the second waits on it, then reads what
    // the first committed (ADR 0103 Decision 5). The own concepts are read once.
    const own = await K.ownConcepts(read);
    // One repeat rule, shared with lookup-name's concept mode (ADR tapestry-explorer-change/0015 Decision 3).
    const existing = K.repeatOf(own, given.name, ta);
    if (existing) {
      const concept = await K.describeConcept(read, existing.key);
      if (!concept) throw new Error(`the concept at ${existing.uuid} went missing while it was read`);
      const differs = [];
      if (names.oNames.singular !== String(concept.names.singular || '').toLowerCase()) differs.push({ input: 'name', given: given.name, holds: concept.names.singular });
      if (typeof inputs.plural === 'string' && names.oNames.plural !== String(concept.names.plural || '').toLowerCase()) differs.push({ input: 'plural', given: given.plural, holds: concept.names.plural || null });
      if (given.description && given.description !== concept.description) differs.push({ input: 'description', given: given.description, holds: concept.description });
      const near = await K.nearMatches(read, { ...asked, exclude: existing.key });
      const firmware = K.isFirmware(concept.address);
      const data = { outcome: 'already-exists', concept: { ...concept, firmware }, properties: [], differs, similar: near.similar, moreSimilar: near.moreSimilar, cacheOutOfDate: false, cacheNotRebuilt: [] };
      if (firmware) data.note = FIRMWARE_NOTE;
      return { data, changes: [] };
    }
    const held = K.keyHolder(own, names.oKeys.singular);
    if (held) {
      const { refusal } = require('../../refusal');
      throw refusal(K.KEY_IN_USE.code, held.message, { holder: K.holderOf(held) });
    }

    const supersets = await K.supersetsOf(read, K.firmwareSlugs());
    const d = await K.freeD(read, given.name, ta);
    if (!d) {
      const { refusal } = require('../../refusal');
      throw refusal(K.NO_FREE_ADDRESS.code, `Every address the name ${given.name} gives is held: 39998:${ta}:${require('../../../lib/dtag').slug(given.name)}, and each versioning nonce to ~${K.MAX_NONCE}. Nothing changed. Choose another name.`);
    }
    const built = K.conceptNodes({ names, d, ta, description: given.description || null, requires: K.NEW_CONCEPT_REQUIRES });
    // The property tree, worked out before anything is written, so each node is written once, as a property write would
    // leave it (ADR graph-operations-first-slice/0132 Decisions 1 and 2). conceptNodes stays as the firmware install uses it.
    const inst = { ta, superset: supersets.property, propertyUuid: K.firmwareUuid('property') };
    const tree = await P.planNewTree(read, { nodes: built.nodes, oKey: names.oKeys.singular, inst });
    const createdAt = Math.floor(Date.now() / 1000);
    const keys = {};
    for (const role of K.ROLES) {
      const n = tree.nodes[role] || built.nodes[role];
      // The Properties Set is made a set (ADR graph-operations-first-slice/0127 Decision 2): its label comes with it.
      const labels = role === 'properties' ? [...n.labels, built.propertiesSet.label] : n.labels;
      keys[role] = await E.makeNode(tx, { uuid: n.uuid, kind: n.kind, labels, name: n.name, tags: n.tags, pubkey: ta, createdAt });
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
    for (const w of built.wiring) await edge(keys[w.from], w.type, keys[w.to]);
    for (const role of K.ROLES) {
      for (const s of built.memberships[role]) await edge(supersets[s], built.membershipType, keys[role]);
    }
    // R10's link (ADR graph-operations-first-slice/0104 Decisions 1 to 3): word's superset over the new superset, in
    // this transaction, under the concept lock alone. It is wiring, so the change entry keeps its eight nodes.
    for (const s of built.under) await edge(supersets[s], K.rel().PROP, keys.superset);
    // Each field's property node, under the primary property and property's superset, as graph add-property makes one.
    const made = [];
    for (const f of tree.fields) made.push({ ...f, key: await P.makeProperty(tx, { ...f, parent: keys.primaryProperty, inst, createdAt }) });
    // The Properties Set is a real set (story graph-operations-first-slice #127, ADR graph-operations-first-slice/0127
    // Decision 2): labelled Set, under property's superset, holding the primary property and the property nodes. Wiring too, so
    // concept-created keeps its eight nodes.
    await K.alignPropertiesSet(tx, read, { header: keys.conceptHeader, propertiesSet: keys.properties, propertySuperset: supersets[built.propertiesSet.under], tree: [keys.primaryProperty, ...made.map((m) => m.key)] });

    const concept = {
      conceptHeader: keys.conceptHeader,
      nodes: { ...keys },
      address: built.nodes.conceptHeader.uuid,
      names: { singular: names.oNames.singular, plural: names.oNames.plural },
      slug,
      key: names.oKeys.singular,
      description: given.description || built.nodes.conceptHeader.json.conceptHeader.description,
      hasLetter: false,
      firmware: K.isFirmware(built.nodes.conceptHeader.uuid),
    };
    const near = await K.nearMatches(read, { ...asked, exclude: keys.conceptHeader });
    const listed = made.map((m) => P.madeProperty(m, { key: m.key, concept: keys.conceptHeader }));
    // Each node made, and property's superset, for afterCommit, which takes out those it brings in line (Decision 7). The
    // two sets go last, since a set's entry names its elements from their own entries.
    const named = (role) => ({ key: keys[role], name: built.nodes[role].name });
    const [{ name: supersetName }] = await read('MATCH (n:TapestryNode {tapestryKey: $key}) RETURN n.name AS name', { key: inst.superset });
    const toRefresh = [
      named('primaryProperty'),
      ...made.map((m) => ({ key: m.key, name: m.rec.field })),
      ...K.ROLES.filter((r) => r !== 'primaryProperty' && r !== 'properties').map(named),
      named('properties'),
      { key: inst.superset, name: supersetName },
    ];
    return {
      data: {
        outcome: 'created', concept, properties: listed.map((x) => x.property), differs: [], similar: near.similar, moreSimilar: near.moreSimilar, note: NOTE,
        cacheOutOfDate: true, cacheNotRebuilt: P.notYetRebuilt(toRefresh),
      },
      changes: [
        { change: 'concept-created', concept: keys.conceptHeader, nodes: K.ROLES.map((r) => keys[r]), count: K.ROLES.length, name: names.oNames.singular, slug },
        ...listed.map((x) => x.change),
      ],
    };
  },

  /**
   * The Tapestry LMDB brought in line once the concept is committed (ADR graph-operations-first-slice/0132 Decision 7).
   * The Properties Set goes first too: its entry and its elements' name each other's slugs, so its elements' need it, and
   * it needs theirs. When that first refresh fails and the later one doesn't, its elements' entries were built without
   * its slug, so they are built again.
   */
  async afterCommit(data) {
    if (!data || data.outcome !== 'created') return data;
    const setKey = data.concept.nodes.properties;
    const elements = new Set([data.concept.nodes.primaryProperty, ...data.properties.map((p) => p.property)]);
    const all = data.cacheNotRebuilt;
    const first = await refreshCopies(all.filter((n) => n.key === setKey));
    const out = await refreshedList(data);
    if (!first.notRebuilt.length || out.cacheNotRebuilt.some((n) => n.key === setKey)) return out;
    const again = await refreshCopies(all.filter((n) => elements.has(n.key)));
    const behind = [...out.cacheNotRebuilt.filter((n) => !elements.has(n.key)), ...again.notRebuilt];
    return { ...out, cacheOutOfDate: behind.length > 0, cacheNotRebuilt: behind };
  },
};
