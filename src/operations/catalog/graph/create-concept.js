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
 *
 * With `light`, it makes three of the eight, and the first property or schema write makes the rest (_light.js, _fillOut.js;
 * story graph-operations-first-slice #141, ADR graph-operations-first-slice/0141).
 */

const { CHANGE_ENTRY } = require('../../changes');
const { REFUSALS: FORMATS } = require('../../formats');
const K = require('./_concepts');
const P = require('./_properties');
const { CONCEPT, makeConcept, refreshMade } = require('./_makeConcept');
const { refreshedList } = require('./_refresh');
const { lightOf } = require('./_light');

const NOTE = "This concept is in this instance's graph only: no event backs it, so only a backup (lifecycle backup) keeps it (BIBLE §30). export nostr is how it is published.";
/** The note on already-exists for a firmware concept (ADR 0075 Decision 2). It names no operation, so a new write doesn't date it. */
const FIRMWARE_NOTE = 'This concept is firmware\'s own. Writes to its properties or its schema are refused (firmware-concept). The CLI skill\'s section "Before you make a concept" says what to do.';
/** The nodes still behind, in the property writes' shape, with what a repeat of this call does and doesn't do. */
const CACHE_NOT_REBUILT = Object.freeze({
  ...P.CACHE_NOT_REBUILT,
  description: "Each node made, and the property concept's superset, whose JSON in the Tapestry LMDB could not be brought in line with the graph after the commit; empty when all were, and on already-exists, which refreshes nothing. graph set-schema, given the concept's JSON schema again, tries its primary property, property nodes, JSON schema node, property tree graph and Properties Set again, and the property concept's superset; not the header, superset, concept graph or core nodes graph",
});

/** The refusal a caller asks for with ifExists (story graph-operations-first-slice #140; ADR graph-operations-first-slice/0140 Amendment 1). */
const CONCEPT_EXISTS = Object.freeze({ code: 'concept-exists', status: 409, when: 'ifExists is refuse, and one of this instance\'s concepts was made with the name, at an address it gives; `holder` names it' });

module.exports = {
  group: 'graph',
  name: 'create-concept',
  kind: 'write',
  access: 'owner-and-admins',
  summary: 'A concept, with its eight core nodes and their wiring, and no event',
  description: [
    "Makes a concept named `name`: its header and its seven other core nodes (superset, JSON schema, primary property, properties set, property tree graph, concept graph and core nodes graph), wired as today's create-concept wires them, each an element of the concepts it belongs to, and none signed or sent anywhere. Its superset goes under word's superset, so each element of the concept is an instance of word, as the firmware's rule R10 asks; graph delete-concept takes that link with the concept. Its Properties Set is a set under property's superset, holding the concept's properties: the primary property, the three property nodes made with it, and each property graph add-property adds. Each node is what the nostr import would make of the letter today's route signs, at the address that letter would carry, with no event: a later letter lands on the same node. The names are trimmed, and each run of white space inside them becomes one space. Left out, `plural` is the name with an s.",
    "The JSON schema it makes asks each element for one section, under the concept's key (`coffeeHouse` for a concept named coffee house), in which `name` and `slug` are required, each text, and `description` may be given, as text. `name` and `slug` are marked unique (`x-tapestry.unique`); no write checks the mark, though graph create-element answers `already-exists` for this instance's own element of the concept with the same name, or at the address the name gives. graph create-element fills `name` and `slug` from the name it is given, so an element can be made from its name alone. Each of the three fields has its property node from the start, under the primary property, as graph add-property would make it, so the property tree is in line with the schema; `properties` lists them. After the commit, each node made has its JSON stored in the Tapestry LMDB; `cacheNotRebuilt` names any whose JSON could not be. graph add-property adds a field to the schema, and graph set-schema replaces the schema whole. With `light` true, it makes the header, the superset and the JSON schema node alone, wired the same, and answers null for the other five in `nodes`, no `properties`, and `concept.light` true. That is enough to place the concept, to rename it and to make elements of it, and its schema is the one any new concept has. The first graph add-property, set-schema or align-properties on it makes the other five and the property nodes in the same write (`filledOut`), and it is an ordinary concept from then on. It suits a concept that may never have elements with fields of their own. A repeat changes neither kind into the other: `concept.light` says which the concept is.",
    "Safe to repeat: when one of this instance's own concepts has its header at an address the name gives (39998:<assistant>:<d>, with d the name's d-tag, plain or with a nonce from ~1 to ~99) and was made with the slug the name gives, it changes nothing, records nothing and answers `already-exists` with that concept, naming in `differs` each input given that differs from what the concept holds, so the plural or description given isn't assumed saved. The slug the concept holds now doesn't count: one whose slug graph update-concept changed is still found by the name it was made with. A name that gives the same address and another slug, such as `c++` beside `c`, is another concept, made at the next nonce. The concept answered may be firmware's own, such as `graph` or `set`: `concept.firmware` says so, and the answer's `note` says that writes to its properties or its schema are refused (`firmware-concept`) and where to read what to do. A name whose key another of this instance's concepts holds is refused (`key-in-use`), since a concept's key, what its elements' JSON is filed under, never changes, though two concepts may hold one slug. That refusal carries `holder`: the tapestryKey of the concept that holds the key, its singular name and its key. With `ifExists` at `refuse`, a name that would be answered `already-exists` is refused instead (`concept-exists`), with the concept that is there as `holder`: for a caller that must stop and read it before going on, such as a step of graph batch.",
    "Every answer lists, in `similar`, the concepts close to the one asked for, up to ten: any other concept with the same slug, the instance's own or another author's (`same-slug`, such as a shared concept), any concept with the same name and another slug (`same-name`), any whose singular is the plural asked for, or whose plural is the singular (`plural-swap`), and any that shares a word with the name asked for (`shares-word`): `pet dog` lists `dog`, and `dog` lists `pet dog`. A concept shares a word when its singular or plural is a run of the asked name's words, side by side, or the asked name is a run of its words; case doesn't count. A space, a hyphen, a slash or a comma ends a word, as most punctuation does; an apostrophe, a full stop or a colon between two letters doesn't, nor a full stop or a comma between two digits, nor an underscore: `dog's bed` is the words `dog's` and `bed`, and `pet_dog` is one word. A name made only of stop words, such as `will`, matches nothing by word. Each concept is listed once, under the first match that applies, sorted in that order and then by address, the instance's own first among the slug matches; the word matches come last, the instance's own first among them. Each entry, and `concept`, has `firmware`: whether it is firmware's own. When one is firmware's, the CLI skill's section \"Before you make a concept\" says what to do. None of them stops the create. The concept is in this instance's graph only: only a backup keeps it.",
  ].join('\n\n'),
  inputs: {
    name: { schema: { type: 'string', maxLength: 1000 }, required: true, description: 'Its singular name, such as coffee house (trimmed; up to 200 characters)' },
    plural: { schema: { type: 'string', maxLength: 1000 }, description: 'Its plural name, such as coffee houses; left out, the name with an s' },
    description: { schema: { type: 'string', maxLength: 10000 }, description: 'What it is, in a sentence or two' },
    light: { schema: { type: 'boolean' }, description: 'True to make its header, superset and JSON schema node alone, as --light true on a command line; the rest are made by the first write to its properties or its schema. Left out, all eight core nodes' },
    ifExists: { schema: { type: 'string', enum: ['answer', 'refuse'], default: 'answer' }, description: 'When the concept is already there: answer (the default), already-exists with it, so the call is safe to repeat; or refuse, concept-exists' },
  },
  result: {
    description: 'The concept made, or the one this call repeats, which was made with the name; what differs from it; the concepts close to it; and the change entry this call recorded (null when it changed nothing)',
    schema: {
      type: 'object',
      required: ['outcome', 'concept', 'properties', 'differs', 'similar', 'moreSimilar', 'cacheOutOfDate', 'cacheNotRebuilt', 'change'],
      properties: {
        outcome: { type: 'string', enum: ['created', 'already-exists'], description: 'created, or already-exists when one of this instance\'s concepts was made with the name, at an address it gives' },
        concept: CONCEPT,
        properties: P.PROPERTIES("The property nodes made with the concept, one for each field of its JSON schema, in the schema's order; empty for a light concept, and on already-exists (graph describe-concept lists the ones it has)"),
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
  refusals: [K.BAD_NAME, K.BAD_DESCRIPTION, K.NOT_INSTALLED, K.NO_FREE_ADDRESS, K.KEY_IN_USE, CONCEPT_EXISTS, ...FORMATS],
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
    if (existing && inputs.ifExists === 'refuse') {
      const { refusal } = require('../../refusal');
      const label = existing.names.singular || existing.name || 'A concept';
      throw refusal(CONCEPT_EXISTS.code, `${label} (${existing.uuid}) is already a concept of this instance, made with the name ${given.name}, and ifExists is refuse. Nothing changed. Read it with graph describe-concept, then use it or choose another name.`, { input: 'name', holder: K.holderOf({ concept: existing }) });
    }
    if (existing) {
      const concept = await K.describeConcept(read, existing.key);
      if (!concept) throw new Error(`the concept at ${existing.uuid} went missing while it was read`);
      const differs = [];
      if (names.oNames.singular !== String(concept.names.singular || '').toLowerCase()) differs.push({ input: 'name', given: given.name, holds: concept.names.singular });
      if (typeof inputs.plural === 'string' && names.oNames.plural !== String(concept.names.plural || '').toLowerCase()) differs.push({ input: 'plural', given: given.plural, holds: concept.names.plural || null });
      if (given.description && given.description !== concept.description) differs.push({ input: 'description', given: given.description, holds: concept.description });
      const near = await K.nearMatches(read, { ...asked, exclude: existing.key });
      const firmware = K.isFirmware(concept.address);
      const data = { outcome: 'already-exists', concept: { ...concept, firmware, light: await lightOf(read, concept.nodes, existing.key) }, properties: [], differs, similar: near.similar, moreSimilar: near.moreSimilar, cacheOutOfDate: false, cacheNotRebuilt: [] };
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
    // Each node written and joined (_makeConcept.js, which graph promote-to-concept shares; ADR 0135 Decision 2).
    const made = await makeConcept(tx, read, { built, tree, supersets, inst, createdAt: Math.floor(Date.now() / 1000), names, description: given.description || null, light: inputs.light === true });
    const near = await K.nearMatches(read, { ...asked, exclude: made.concept.conceptHeader });
    return {
      data: {
        outcome: 'created', concept: made.concept, properties: made.properties, differs: [], similar: near.similar, moreSimilar: near.moreSimilar, note: NOTE,
        cacheOutOfDate: true, cacheNotRebuilt: P.notYetRebuilt(made.toRefresh),
      },
      changes: made.changes,
    };
  },

  /** The Tapestry LMDB brought in line once the concept is committed (ADR graph-operations-first-slice/0132 Decision 7). */
  async afterCommit(data) {
    if (!data || data.outcome !== 'created') return data;
    return data.concept.light ? refreshedList(data) : refreshMade(data);
  },
};
