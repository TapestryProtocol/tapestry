'use strict';
/**
 * What graph create-concept and graph update-concept share (story graph-operations-first-slice #16, ADR
 * graph-operations-first-slice/0016 Decisions 3–6, 8, 9 and 11). The rule concept-slug-unique still reads ownConcepts,
 * though no operation runs it since story graph-operations-first-slice #103 (ADR graph-operations-first-slice/0103
 * Decision 1).
 *
 *   conceptNodes({ names, d, ta, description })   the eight nodes today's create-concept would sign for these names,
 *                                                 as { role → { uuid, kind, labels, name, tags } }, with their wiring
 *                                                 and memberships (Decision 3)
 *   ownConcepts(read)                             this instance's own concepts, each with its slug, the slug it was made
 *                                                 with (madeSlug) and key (Decision 4)
 *   standingAt(own, name, ta, slug)               the own concept a create of `name` repeats, or null (ADR 0103
 *                                                 Decision 3)
 *   repeatOf(own, name, ta)                       standingAt with the slug the name gives: the one repeat rule
 *                                                 create-concept and lookup-name's concept mode share (ADR
 *                                                 tapestry-explorer-change/0015 Decision 3)
 *   derivedOf(json, singular, slugTagValue)       a header's slug, made slug and key, from its JSON or its name
 *   keyHolder(own, key, { except, ending })       the own concept that holds a key, with key-in-use's message, or null
 *                                                 (ADR 0103 Decisions 2 and 6)
 *   holderOf(held)                                key-in-use's holder { tapestryKey, name, key } from keyHolder's answer,
 *                                                 one shape for create-concept and update-concept (ADR
 *                                                 tapestry-explorer-change/0011 Decision 7)
 *   describeConcept(read, headerKey)              a concept, as the operations answer it (Decision 11), or null
 *   conceptFacts(read, headerKey)                 a concept's nodes, with their properties and tags, for an update
 *   nearMatches(read, asked)                      the concepts close to one asked for, capped (Decision 8; by word,
 *                                                 ADR graph-operations-first-slice/0075)
 *   supersetsOf(read, slugs)                      each firmware concept's superset, or the refusal not-installed
 *   freeD(read, name, ta)                         the first free d-tag for a name, or null (Decision 3)
 *   lock(tx)                                      the lock every concept write takes first (Decision 6)
 *   propertySuperset(read)                        property's superset, or null (story graph-operations-first-slice #127,
 *                                                 ADR graph-operations-first-slice/0127)
 *   alignPropertiesSet(tx, read, { header, propertiesSet, propertySuperset, tree })
 *                                                 makes a concept's Properties Set a real set: labelled Set, under
 *                                                 property's superset, holding its property tree (ADR 0127 Decision 1)
 *   propertiesSetState(read, { sets, propertySuperset })  what each Properties Set lacks, writing nothing
 *   isPropertiesSet(read, key)                    whether a node is a concept's Properties Set (ADR 0127 Decision 4)
 *   renameRows(...)                               the rename rule: what a rename writes (Decision 9)
 *   the shared refusals, and the answer's schemas
 *
 * It opens nothing when it loads (ADR graph-operations-foundation/0001 Decision 10): the firmware, the assistant's key
 * and the LMDB store are required when first called. It never signs, publishes or reads a secret key.
 */

const dtag = require('../../../lib/dtag');
const L = require('../../../lib/primaryPropertyLink');
const CN = require('../../../lib/conceptNames');
const { refusal } = require('../../refusal');

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const copy = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The roles of a concept's eight nodes, as coreNodesGraph.constituents names them. */
const ROLES = Object.freeze(['conceptHeader', 'superset', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph']);
/** Each core node's d-tag suffix, its role in the spec's `o` tag, and the role label the import's route adds. */
const CORE = Object.freeze({
  superset: { suffix: 'superset', o: 'superset', label: 'Superset' },
  jsonSchema: { suffix: 'schema', o: 'json-schema', label: 'JSONSchema' },
  primaryProperty: { suffix: 'primary-property', o: 'primary-property', label: 'Property' },
  properties: { suffix: 'properties', o: 'properties-set', label: null },
  propertyTreeGraph: { suffix: 'property-tree-graph', o: 'property-tree-graph', label: null },
  conceptGraph: { suffix: 'concept-graph', o: 'concept-graph', label: null },
  coreNodesGraph: { suffix: 'core-nodes-graph', o: 'core-nodes-graph', label: null },
});
/**
 * The firmware concepts whose superset a new concept's superset goes under, by an IS_A_SUPERSET_OF link (story
 * graph-operations-first-slice #104, ADR graph-operations-first-slice/0104 Decision 1): word's, which the firmware's R10
 * asks of every concept whose intension is a JSON schema.
 */
const UNDER = Object.freeze(['word']);
/**
 * What makes a concept's Properties Set a real set (story graph-operations-first-slice #127, ADR
 * graph-operations-first-slice/0127 Decisions 1, 2 and 5): the label Set, and a link from the superset of the firmware
 * concept named by `under`, property's. CORE.properties.label stays null, so firmware's target is unchanged.
 */
const PROPERTIES_SET = Object.freeze({ label: 'Set', under: 'property' });
/** The firmware concepts a new concept's nodes name: each z tag's, and concept-header for the header. All must be installed. */
const FIRMWARE_SLUGS = Object.freeze(['concept-header', 'superset', 'set', 'word', 'json-schema', 'primary-property', 'property', 'properties-set', 'property-tree-graph', 'graph', 'concept-graph', 'core-nodes-graph']);
/** The same for the firmware installed: v2's rules put a JSON schema in validation-tool as well (ADR fibercode-v2/0001). */
const firmwareSlugs = () => (require('../../../lib/installedFirmware').isV2() ? [...FIRMWARE_SLUGS, 'validation-tool'] : FIRMWARE_SLUGS);
/**
 * Each node's memberships (D9), as a firmware reinstall leaves them (ADR graph-operations-first-slice/0016 Amendment 2,
 * the owner's ruling; measured on firmware 1.0.0): a reinstall prunes the rest of what the z tags name, which the class
 * threads give instead. So a reinstall leaves a new concept as it was.
 */
const MEMBERSHIPS = Object.freeze({
  conceptHeader: Object.freeze(['concept-header']),
  superset: Object.freeze(['superset', 'set']),
  jsonSchema: Object.freeze(['json-schema']),
  primaryProperty: Object.freeze(['primary-property', 'property']),
  properties: Object.freeze(['properties-set']),
  propertyTreeGraph: Object.freeze(['property-tree-graph']),
  conceptGraph: Object.freeze(['concept-graph']),
  coreNodesGraph: Object.freeze(['core-nodes-graph']),
});
/**
 * The same on firmware v2, whose rules sort them (ADR fibercode-v2/0001): a superset is in the superset of supersets
 * alone, which is under the superset of sets; an intension is in the superset of intensions as well as the json schemas'.
 */
const MEMBERSHIPS_V2 = Object.freeze({ ...MEMBERSHIPS, superset: Object.freeze(['superset']), jsonSchema: Object.freeze(['validation-tool', 'json-schema']) });
const MAX_NONCE = 99;
const MAX_SIMILAR = 10;
/** How many headers the word read offers at most, and the most a caller may ask for (ADR graph-operations-first-slice/0075 Decision 5). */
const WORD_CANDIDATES = 200;
const MAX_WORD_CANDIDATES = 1000;
const LMDB_PREFIX = 'lmdb:';

/**
 * The relationship types, as the installed firmware names them: src/lib/installedFirmware.js's rel(), from the graph
 * once callOperation has loaded it, from its kernel table before (story graph-operations-first-slice #93, ADR
 * graph-operations-first-slice/0093 Decision 2). ENUM is a source concept's superset to a property (story #19, ADR
 * graph-operations-first-slice/0019 Decision 1).
 */
function rel() {
  return require('../../../lib/installedFirmware').rel();
}
/** The assistant's pubkey, the would-be author of every node a concept write makes; null when there is none. */
function assistant() {
  const { getOwnerAssistantPubkey } = require('../../../utils/assistantKeys');
  return getOwnerAssistantPubkey() || null;
}

/**
 * The addresses of the concepts atom and tapestry value on this instance → { atom, value }, each null with no assistant
 * key (story node-reduction-verdict #2, ADR node-reduction-verdict/0002 Decision 1). No firmware holds them, so
 * firmwareUuid doesn't know them.
 */
function atomConcepts() {
  const ta = assistant();
  return { atom: ta ? `39998:${ta}:atom` : null, value: ta ? `39998:${ta}:tapestry-value` : null };
}
/**
 * Whether the concept at `uuid` is one of those two, which say nothing of what a node is: being an element of one makes
 * no node a word, and it is no concept of a word's own (ADR node-reduction-verdict/0002 Decision 6).
 */
function holdsNoWords(uuid) {
  if (typeof uuid !== 'string' || !uuid) return false;
  const { atom, value } = atomConcepts();
  return uuid === atom || uuid === value;
}
/**
 * A firmware concept's address on this instance, or null: the reader's conceptAddress, which answers every slug of its
 * kernel table with no read (ADR graph-operations-first-slice/0093 Decision 2). Code names only kernel slugs here.
 */
function firmwareUuid(slug) {
  return require('../../../lib/installedFirmware').conceptAddress(slug);
}
/**
 * Is this header a firmware concept? The installed-firmware reader says, from its list (story
 * graph-operations-first-slice #110, ADR graph-operations-first-slice/0110 Decision 2): a header the list names; with
 * firmware and no list, or before the first load, any header under the assistant; with no firmware, a kernel concept's.
 */
function isFirmware(uuid) {
  return require('../../../lib/installedFirmware').isFirmwareConcept(uuid);
}

// ── firmware's own nodes (story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 5;
//  #95, ADR graph-operations-first-slice/0095 Decisions 1 and 3; #110, ADR graph-operations-first-slice/0110 Decision 2) ──
//   firmwareNodeAddresses()                          the addresses of the nodes the installed-firmware list names
//   isFirmwareNode(address)                          a node firmware made, as the reader says
//   isFirmwareSetLink(node)                          false: the list names a set link's node, so its shape marks nothing
//   isFirmwareOwn({ address })                       firmware's own node: a firmware concept's header, or a node it made
//   firmwareSetLinkOf(address)                       the list's address when it names the node as one firmware installed
//                                                    for a set link, else null: graph update-node's test (story #119,
//                                                    ADR graph-operations-first-slice/0119 Decision 1, as amended)
//   LETTER_TAGS, MAX_RECORD                          the tags that make a relationship letter; the longest record taken
/** The tags the install target gives a set's relationship letter (src/firmware/target.js, 1c½), beside d, name and z. */
const LETTER_TAGS = Object.freeze(['nodeFrom', 'nodeTo', 'relationshipType']);
/**
 * The longest record property taken, in characters: graph describe-node answers none longer (its MAX_RECORD), so a
 * node isn't marked by a record its description can't show. seed-firmware's own records are a few hundred.
 */
const MAX_RECORD = 10000;
/**
 * The address of every node the installed-firmware list names → { addresses: Set, letterFiles: Set, problems: [string] }.
 * letterFiles is always empty now: a set link's node is named by its address like any other. With no assistant key, or
 * while firmware's own can't be told apart (no list, or nothing read yet), addresses is empty and problems says why, so
 * a caller that must not take firmware's for the instance's own stops there.
 */
function firmwareNodeAddresses() {
  const R = require('../../../lib/installedFirmware');
  if (!assistant()) return { addresses: new Set(), letterFiles: new Set(), problems: ['this instance has no assistant key'] };
  const u = R.unlisted();
  if (u) return { addresses: new Set(), letterFiles: new Set(), problems: [u.message] };
  return { addresses: R.firmwareState() === 'listed' ? R.installed().nodes : new Set(), letterFiles: new Set(), problems: [] };
}
/** Is this address a node firmware made? The reader's isFirmwareNode. */
function isFirmwareNode(address) {
  return require('../../../lib/installedFirmware').isFirmwareNode(address);
}
/** Is this address the installed-firmware record? The reader's isInstalledRecord. */
function isInstalledRecord(address) {
  return require('../../../lib/installedFirmware').isInstalledRecord(address);
}
/** Kept for its callers: the list names the node firmware installed for a set link, so isFirmwareNode marks it. */
function isFirmwareSetLink() {
  return false;
}
/** Is this node firmware's own: a firmware concept's header, a node the reader says firmware made, or the installed-firmware record? */
function isFirmwareOwn(node) {
  const { address } = isObject(node) ? node : {};
  return isFirmware(address) || isFirmwareNode(address) || isInstalledRecord(address);
}
/**
 * The node at `address`, when the installed-firmware list says firmware installed it for one of its set links → the
 * list's address; else null. The list names the node, and makes it an element of firmware's relationship concept: a
 * HAS_ELEMENT the list names runs into it from relationship's superset, or from a set the list's IS_A_SUPERSET_OF puts
 * below that superset. Firmware's relationship concept has no element files; its elements are the relationship letters
 * the install makes for its sets. Only the list is read, from the reader's snapshot, so it runs no statement and never
 * looks at the node's tags or record. In any state but listed (no list, nothing read, no assistant key) it answers
 * null: callOperation refuses a write with no list, and with nothing read every node of the assistant's is firmware's.
 */
function firmwareSetLinkOf(address) {
  const R = require('../../../lib/installedFirmware');
  if (typeof address !== 'string' || R.firmwareState() !== 'listed' || !R.isFirmwareNode(address)) return null;
  const header = R.conceptAddress('relationship');
  if (!header) return null;
  const { INIT, PROP, TERM } = R.rel();
  const seen = new Set();
  const queue = R.madeInto(TERM, address);
  while (queue.length) {
    const set = queue.shift();
    if (seen.has(set)) continue;
    seen.add(set);
    if (R.madeInto(INIT, set).includes(header)) return R.listAddress();
    queue.push(...R.madeInto(PROP, set));
  }
  return null;
}

// ── the refusals ──
const BAD_NAME = Object.freeze({ code: 'bad-name', status: 400, when: 'A name or a plural that is empty once trimmed, has no slug, has a control character, a text-direction control or an invisible character that draws nothing where it is, or is longer than 200 characters; the refusal names the input, and the character when one is the problem' });
const BAD_DESCRIPTION = Object.freeze({ code: 'bad-description', status: 400, when: 'A description with a control character other than a line break or a tab' });
const NOT_INSTALLED = Object.freeze({ code: 'not-installed', status: 409, when: "The firmware isn't installed: the graph lacks the concept-header concept, or a concept a new concept's nodes join, or the instance has no assistant key; the refusal names what is missing" });
/**
 * The sentence every refusal of the graph operations made for want of an assistant key ends with (story 97). No install
 * makes the key, so it names the two things that do when an instance is set up, and the command that says when an
 * instance has none. lifecycle restore isn't one of them: its safety backup reads the instance's key first, so it needs
 * one already.
 */
const NO_ASSISTANT_KEY = "The assistant key is made when an instance is set up: setup/create_nostr_identity.sh makes one when a container starts with none in secure storage, and node scripts/run-from-checkout.js up makes one for each run from a checkout. lifecycle status says when an instance has none.";
const NO_FREE_ADDRESS = Object.freeze({ code: 'no-free-address', status: 409, when: `Every address the name gives is held, its d-tag and each versioning nonce to ~${MAX_NONCE}` });
const UNKNOWN_CONCEPT = Object.freeze({ code: 'unknown-concept', status: 404, when: 'A concept that names no concept header: a node labelled ConceptHeader, or ListHeader' });
const NOT_OWN_CONCEPT = Object.freeze({ code: 'not-own-concept', status: 409, when: "A concept that isn't this instance's own: its header's author isn't the instance's assistant (another author's, or the owner's own key's); this write can't sign a new version of it" });
const FIRMWARE_CONCEPT = Object.freeze({ code: 'firmware-concept', status: 409, when: `A firmware concept, which a firmware reinstall rebuilds from its definition: lifecycle seed-firmware is how those change; ${require('./_firmwareSafety').LOCK_WHEN}` });
const NAME_KEYED = Object.freeze({ code: 'name-keyed', status: 409, when: "A new singular name for a concept the server finds by its name (the Dictionary's NAME_KEYED_CONCEPTS), or a new singular name that is one of those names; its plural may change" });
const NOTHING_TO_CHANGE = Object.freeze({ code: 'nothing-to-change', status: 400, when: 'A call that names no field to change: name, plural, slug or description' });
/** create-concept's own check (ADR graph-operations-first-slice/0103 Decision 2): a key stays with one own concept. */
const KEY_IN_USE = Object.freeze({ code: 'key-in-use', status: 409, when: "A name whose key another of this instance's own concepts holds, when the call repeats none: a concept's key, what its elements' JSON is filed under, never changes; the refusal names the concept that holds it" });
/**
 * update-concept's, the same code and status (ADR graph-operations-first-slice/0103 Decision 6): a rename that would move
 * a header's key onto one another own concept holds. Only a header whose JSON holds no oKeys has a key a rename moves.
 */
const RENAME_KEY_IN_USE = Object.freeze({ code: 'key-in-use', status: 409, when: "A new singular name for a concept whose JSON holds no key (oKeys), whose key is then its singular name's, when another of this instance's own concepts holds the key the new name gives; the refusal names the concept that holds it" });
/** update-concept's (ADR graph-operations-first-slice/0103 Decision 6): a firmware concept's slug stays firmware's. */
const FIRMWARE_SLUG = Object.freeze({ code: 'firmware-slug', status: 409, when: "A slug the active firmware names one of its concepts by, which a ref by that slug should name alone; the refusal names that concept's address. A concept that already holds such a slug keeps it" });

/** The cleaned names and description of a write's inputs, or the refusal for the first that has a problem. */
function cleanInputs(inputs, { create = false } = {}) {
  const out = {};
  for (const input of ['name', 'plural']) {
    if (typeof inputs[input] !== 'string') continue;
    const value = CN.cleanName(inputs[input]);
    const why = CN.nameProblem(value);
    if (why) throw refusal(BAD_NAME.code, `The ${input} ${JSON.stringify(inputs[input].length > 60 ? `${inputs[input].slice(0, 57)}…` : inputs[input])} can't be a concept's ${input}: ${why}.`, { input });
    out[input] = value;
  }
  if (typeof inputs.description === 'string') {
    const value = inputs.description.trim();
    const why = CN.descriptionProblem(value);
    if (why) throw refusal(BAD_DESCRIPTION.code, `That description can't be a concept's: ${why}.`, { input: 'description' });
    out.description = value;
  }
  if (create && !out.plural) out.plural = CN.defaultPlural(out.name);
  return out;
}

// ── the eight nodes (Decision 3) ──
/** The fields today's route has an element's section require; firmware's concepts keep them. */
const ROUTE_REQUIRES = Object.freeze(['name', 'slug', 'description']);
/**
 * The fields a concept graph create-concept makes has its elements' sections require: name and slug alone, since a
 * concept has its own description and each element need not (ADR tapestry-explorer-change/0003). description stays a
 * property of the section, so one given is still checked as text.
 */
const NEW_CONCEPT_REQUIRES = Object.freeze(['name', 'slug']);

/**
 * The eight nodes today's create-concept signs for `names` (src/api/normalize/index.js, handleCreateConcept), each with
 * its tags and word-wrapper JSON in the route's order, and the final versions of the core nodes graph and the concept
 * graph. The core nodes' d-tags are the header's `d` with their suffix, and each core node gets the spec's `o` tag after
 * its z tags (tapestry-concepts.md, "Core nodes of a concept"). `names` is deriveAllNames' shape; an update passes the
 * concept's own oSlugs, oKeys and oLabels with its names and titles, old or new (the rename rule). The core nodes graph's
 * coreNodesGraph section holds its own word.slug as `slug`, which firmware's core nodes graph schema requires (story
 * graph-operations-first-slice #89, ADR graph-operations-first-slice/0089 Decisions 1 and 2); a rename keeps it.
 * → { nodes: { role → { uuid, kind, labels, name, tags, json } }, wiring: [{ from, type, to }] (roles),
 *     memberships: { role → [firmware slug] } (Amendment 2), membershipType }
 *
 * lifecycle seed-firmware builds the firmware's concepts with it from a firmware folder (story
 * graph-operations-first-slice #37, ADR graph-operations-first-slice/0037 Decision 4 and Amendment 1, item 3). For that
 * it takes, each left out to keep today's: coreD, the core nodes' d-tag, apart from the header's (today's route puts the
 * core nodes at the name's slug); zOf(slug), the z address of a firmware concept; aliases, the relationship types as
 * rel() names them; and oTags: false, which leaves out the `o` tags today's route doesn't sign. The header's
 * concept-graph tag is the header's d with -concept-graph, as today's route writes it. requires, the fields an element's
 * section must hold: left out, today's route's (name, slug and description), which firmware's concepts keep; graph
 * create-concept passes NEW_CONCEPT_REQUIRES (ADR tapestry-explorer-change/0003).
 */
function conceptNodes({ names, d, ta, description = null, coreD = d, zOf = null, aliases = null, oTags = true, requires = ROUTE_REQUIRES }) {
  const R = aliases || rel();
  const z = typeof zOf === 'function' ? zOf : (slug) => firmwareUuid(slug);
  const slugPlural = names.oSlugs.plural;
  const uuid = { conceptHeader: `39998:${ta}:${d}` };
  for (const [role, c] of Object.entries(CORE)) uuid[role] = `39999:${ta}:${coreD}-${c.suffix}`;
  const headerSlug = `concept-header-for-the-concept-of-${slugPlural}`;
  const memberOf = [{ slug: headerSlug, uuid: uuid.conceptHeader }];
  const slugOf = {
    superset: `superset-for-the-concept-of-${slugPlural}`,
    jsonSchema: `json-schema-for-the-concept-of-${slugPlural}`,
    primaryProperty: `primary-property-for-the-concept-of-${slugPlural}`,
    properties: `the-set-of-properties-for-the-concept-of-${slugPlural}`,
    propertyTreeGraph: `property-tree-graph-for-the-concept-of-${slugPlural}`,
    conceptGraph: `concept-graph-for-the-concept-of-${slugPlural}`,
    coreNodesGraph: `core-nodes-graph-for-the-concept-of-${slugPlural}`,
  };

  const headerWord = {
    word: {
      slug: headerSlug,
      name: `concept header for the concept of ${names.oNames.plural}`,
      title: `Concept Header for the Concept of ${names.oTitles.plural}`,
      wordTypes: ['word', 'conceptHeader'],
    },
    conceptHeader: {
      description: description || CN.defaultDescription(names),
      oNames: names.oNames,
      oSlugs: names.oSlugs,
      oKeys: names.oKeys,
      oTitles: names.oTitles,
      oLabels: names.oLabels,
    },
  };
  const supersetWord = {
    word: {
      slug: slugOf.superset,
      name: `superset for the concept of ${names.oNames.plural}`,
      title: `Superset for the Concept of ${names.oTitles.plural}`,
      wordTypes: ['word', 'set', 'superset'],
      coreMemberOf: memberOf,
    },
    set: { slug: names.oSlugs.plural, name: names.oNames.plural, title: names.oTitles.plural, description: `This is a set of ${names.oNames.plural}.` },
    superset: { slug: names.oSlugs.plural, name: names.oNames.plural, title: names.oTitles.plural, description: `This is the superset of all known ${names.oNames.plural}.` },
  };
  const ppKey = names.oKeys.singular;
  const ppSlug = names.oSlugs.singular;
  const schemaWord = {
    word: {
      slug: slugOf.jsonSchema,
      name: `JSON schema for the concept of ${names.oNames.plural}`,
      title: `JSON Schema for the Concept of ${names.oTitles.plural}`,
      description: `the json schema for the concept of ${names.oNames.plural}`,
      // A JSON schema is a validation tool (ADR graph-operations-first-slice/0047 Decision 8).
      wordTypes: [...require('../../../lib/jsonSchemaWordTypes').JSON_SCHEMA_WORD_TYPES],
      coreMemberOf: memberOf,
    },
    jsonSchema: {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      type: 'object',
      name: names.oNames.singular,
      title: names.oTitles.singular,
      description: `JSON Schema for the concept of ${names.oNames.plural}`,
      required: [ppKey],
      definitions: {},
      properties: {
        [ppKey]: {
          type: 'object',
          name: names.oNames.singular,
          title: names.oTitles.singular,
          slug: ppSlug,
          description: `data about this ${names.oNames.singular}`,
          required: [...requires],
          'x-tapestry': { unique: ['name', 'slug'] },
          properties: {
            name: { type: 'string', name: 'name', slug: 'name', title: 'Name', description: `The name of the ${names.oNames.singular}` },
            slug: { type: 'string', name: 'slug', slug: 'slug', title: 'Slug', description: `A unique kebab-case identifier for this ${names.oNames.singular}` },
            description: { type: 'string', name: 'description', slug: 'description', title: 'Description', description: `A brief description of the ${names.oNames.singular}` },
          },
        },
      },
    },
  };
  const ppWord = {
    word: {
      slug: slugOf.primaryProperty,
      name: `primary property for the concept of ${names.oNames.plural}`,
      description: `the primary property for the concept of ${names.oNames.plural}`,
      wordTypes: ['word', 'property', 'primaryProperty'],
      coreMemberOf: memberOf,
    },
    property: {
      key: names.oKeys.singular,
      title: names.oTitles.singular,
      type: 'object',
      required: [...requires],
      properties: { name: { type: 'string' }, slug: { type: 'string' }, description: { type: 'string' } },
    },
    primaryProperty: { description: `the primary property for the concept of ${names.oNames.plural}` },
  };
  const propsWord = {
    word: {
      slug: slugOf.properties,
      name: `the set of properties for the concept of ${names.oNames.plural}`,
      title: `The Set of Properties for the Concept of ${names.oTitles.plural}`,
      wordTypes: ['word', 'set', 'propertiesSet'],
      coreMemberOf: memberOf,
    },
    set: { slug: `properties-for-the-concept-of-${slugPlural}`, name: `properties for the concept of ${names.oNames.plural}` },
    propertiesSet: { description: `the set of all properties for the concept of ${names.oNames.plural}` },
  };
  const ptWord = {
    word: {
      slug: slugOf.propertyTreeGraph,
      name: `property tree graph for the concept of ${names.oNames.plural}`,
      title: `Property Tree Graph for the Concept of ${names.oTitles.plural}`,
      wordTypes: ['word', 'graph', 'propertyTreeGraph'],
      coreMemberOf: memberOf,
    },
    graph: {
      nodes: [
        { slug: slugOf.jsonSchema, uuid: uuid.jsonSchema },
        { slug: slugOf.primaryProperty, uuid: uuid.primaryProperty },
        { slug: slugOf.properties, uuid: uuid.properties },
      ],
      relationshipTypes: [{ slug: R.MEMBER }],
      relationships: [{ nodeFrom: { slug: slugOf.primaryProperty }, relationshipType: { slug: R.MEMBER }, nodeTo: { slug: slugOf.jsonSchema } }],
      imports: [],
    },
    propertyTreeGraph: { description: `the collection of the JSON schema node, all property nodes and all of their connections for the concept of ${names.oNames.plural}` },
  };
  const cgWord = {
    word: {
      slug: slugOf.conceptGraph,
      name: `concept graph for the concept of ${names.oNames.plural}`,
      title: `Concept Graph for the Concept of ${names.oTitles.plural}`,
      wordTypes: ['word', 'graph', 'conceptGraph'],
      coreMemberOf: memberOf,
    },
    graph: {
      nodes: [{ slug: headerSlug, uuid: uuid.conceptHeader }, { slug: slugOf.superset, uuid: uuid.superset }],
      relationshipTypes: [{ slug: R.INIT, uuid: '' }, { slug: R.PROP, uuid: '' }, { slug: R.TERM, uuid: '' }],
      relationships: [{ nodeFrom: { slug: headerSlug }, relationshipType: { slug: R.INIT }, nodeTo: { slug: slugOf.superset } }],
      imports: [
        { slug: slugOf.propertyTreeGraph, uuid: uuid.propertyTreeGraph },
        { slug: slugOf.coreNodesGraph, uuid: uuid.coreNodesGraph },
      ],
    },
    conceptGraph: {
      description: `The concept graph for the concept of ${names.oNames.plural}`,
      cypher: `MATCH classPath = (conceptHeader)-[:${R.INIT}]->(superset:Superset)-[:${R.PROP} *0..5]->()-[:${R.TERM}]->() WHERE conceptHeader.uuid = '${uuid.conceptHeader}' RETURN classPath`,
    },
  };
  const coreWord = {
    word: {
      slug: slugOf.coreNodesGraph,
      name: `core nodes graph for the concept of ${names.oNames.plural}`,
      title: `Core Nodes Graph for the Concept of ${names.oTitles.plural}`,
      wordTypes: ['word', 'graph', 'coreNodesGraph'],
      coreMemberOf: memberOf,
    },
    graph: {
      nodes: [
        { slug: headerSlug, uuid: uuid.conceptHeader },
        { slug: slugOf.superset, uuid: uuid.superset },
        { slug: slugOf.jsonSchema, uuid: uuid.jsonSchema },
        { slug: slugOf.primaryProperty, uuid: uuid.primaryProperty },
        { slug: slugOf.properties, uuid: uuid.properties },
        { slug: slugOf.propertyTreeGraph, uuid: uuid.propertyTreeGraph },
        { slug: slugOf.conceptGraph, uuid: uuid.conceptGraph },
        { slug: slugOf.coreNodesGraph, uuid: uuid.coreNodesGraph },
      ],
      relationshipTypes: [
        { slug: R.INIT }, { slug: R.SCHEMA }, { slug: R.PRIMARY }, { slug: R.PROPERTIES }, { slug: R.TREE }, { slug: R.CORE }, { slug: R.GRAPH },
      ],
      relationships: [
        { nodeFrom: { slug: headerSlug }, relationshipType: { slug: R.INIT }, nodeTo: { slug: slugOf.superset } },
        { nodeFrom: { slug: slugOf.jsonSchema }, relationshipType: { slug: R.SCHEMA }, nodeTo: { slug: headerSlug } },
        { nodeFrom: { slug: slugOf.primaryProperty }, relationshipType: { slug: R.PRIMARY }, nodeTo: { slug: headerSlug } },
        { nodeFrom: { slug: slugOf.properties }, relationshipType: { slug: R.PROPERTIES }, nodeTo: { slug: headerSlug } },
        { nodeFrom: { slug: slugOf.propertyTreeGraph }, relationshipType: { slug: R.TREE }, nodeTo: { slug: headerSlug } },
        { nodeFrom: { slug: slugOf.coreNodesGraph }, relationshipType: { slug: R.CORE }, nodeTo: { slug: headerSlug } },
        { nodeFrom: { slug: slugOf.conceptGraph }, relationshipType: { slug: R.GRAPH }, nodeTo: { slug: headerSlug } },
      ],
      imports: [],
    },
    coreNodesGraph: {
      slug: slugOf.coreNodesGraph,
      description: `the set of core nodes for the concept of ${names.oNames.plural}`,
      constituents: {
        conceptHeader: uuid.conceptHeader,
        superset: uuid.superset,
        jsonSchema: uuid.jsonSchema,
        primaryProperty: uuid.primaryProperty,
        properties: uuid.properties,
        propertyTreeGraph: uuid.propertyTreeGraph,
        conceptGraph: uuid.conceptGraph,
        coreNodesGraph: uuid.coreNodesGraph,
      },
    },
  };

  // Firmware v2 puts every concept in list too, and an intension's own concept reaches a JSON schema directly: the JSON
  // holds a section and a word type for each (word-types-hold-concept-keys).
  if (require('../../../lib/installedFirmware').isV2()) {
    headerWord.word.wordTypes.push('list');
    headerWord.list = { slug: names.oSlugs.plural, name: names.oNames.plural };
    schemaWord.validationTool = { slug: slugOf.jsonSchema, name: schemaWord.word.name };
  }

  const core = (role, word, zs, describe) => {
    const tags = [['d', `${coreD}-${CORE[role].suffix}`], ['name', word.word.name], ...zs.map((s) => ['z', z(s)])];
    if (oTags) tags.push(['o', uuid.conceptHeader, CORE[role].o]);
    if (describe !== null) tags.push(['description', describe]);
    tags.push(['json', JSON.stringify(word)]);
    return { uuid: uuid[role], kind: 39999, labels: ['ListItem', ...(CORE[role].label ? [CORE[role].label] : [])], name: word.word.name, tags, json: word, z: zs };
  };
  const headerTags = [['d', d], ['names', names.oNames.singular, names.oNames.plural], ['slug', names.oSlugs.singular], ['concept-graph', `39999:${ta}:${d}-concept-graph`], ['json', JSON.stringify(headerWord)]];
  if (description) headerTags.push(['description', description]);
  const nodes = {
    conceptHeader: { uuid: uuid.conceptHeader, kind: 39998, labels: ['ListHeader', 'ConceptHeader'], name: names.oNames.singular, tags: headerTags, json: headerWord, z: [] },
    superset: core('superset', supersetWord, ['superset', 'set', 'word'], supersetWord.superset.description),
    jsonSchema: core('jsonSchema', schemaWord, ['json-schema', 'word'], schemaWord.word.description),
    primaryProperty: core('primaryProperty', ppWord, ['primary-property', 'property', 'word'], ppWord.word.description),
    properties: core('properties', propsWord, ['properties-set', 'set', 'word'], null),
    propertyTreeGraph: core('propertyTreeGraph', ptWord, ['property-tree-graph', 'graph', 'word'], ptWord.propertyTreeGraph.description),
    conceptGraph: core('conceptGraph', cgWord, ['concept-graph', 'graph', 'word'], cgWord.conceptGraph.description),
    coreNodesGraph: core('coreNodesGraph', coreWord, ['core-nodes-graph', 'graph', 'word'], coreWord.coreNodesGraph.description),
  };
  const wiring = [
    { from: 'conceptHeader', type: R.INIT, to: 'superset' },
    { from: 'jsonSchema', type: R.SCHEMA, to: 'conceptHeader' },
    { from: 'primaryProperty', type: R.PRIMARY, to: 'conceptHeader' },
    { from: 'primaryProperty', type: R.MEMBER, to: 'jsonSchema' },
    { from: 'properties', type: R.PROPERTIES, to: 'conceptHeader' },
    { from: 'coreNodesGraph', type: R.CORE, to: 'conceptHeader' },
    { from: 'conceptGraph', type: R.GRAPH, to: 'conceptHeader' },
    { from: 'propertyTreeGraph', type: R.TREE, to: 'conceptHeader' },
  ];
  // D9: each node an element of the concepts a reinstall leaves it in (Amendment 2). `under` names the firmware
  // concepts whose superset holds the new superset (story graph-operations-first-slice #104, ADR 0104 Decision 1):
  // word's, so the firmware's R10 holds for each element of the new concept. `propertiesSet` says what makes the
  // Properties Set a real set (story graph-operations-first-slice #127, ADR graph-operations-first-slice/0127 Decisions 2
  // and 5): its label, and the firmware concept whose superset it goes under. create-concept applies it with
  // alignPropertiesSet; firmware's target doesn't read it, so the target is as before.
  return { nodes, wiring, memberships: require('../../../lib/installedFirmware').isV2() ? MEMBERSHIPS_V2 : MEMBERSHIPS, membershipType: R.TERM, under: UNDER, propertiesSet: { ...PROPERTIES_SET } };
}

// ── reading concepts ──
/** A json tag's value, read: inline, or an LMDB reference resolved through the store; null when it can't be read. */
function readJson(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  let text = raw;
  if (raw.startsWith(LMDB_PREFIX)) {
    const { isLmdbRef, resolveValue } = require('../../../lib/tapestry-resolve');
    const value = isLmdbRef(raw) ? resolveValue(raw) : null;
    if (value === null || value === undefined) return null;
    if (typeof value !== 'string') return isObject(value) ? value : null;
    text = value;
  }
  try { const v = JSON.parse(text); return isObject(v) ? v : null; } catch { return null; }
}

/**
 * A header's slug, made slug and key from its JSON, its singular name and its slug tag's value: { slug, madeSlug, oKey }.
 * slug is the tag's value, else oSlugs.singular, else the slug of the singular name; madeSlug is oSlugs.singular, else
 * the slug of the singular name; oKey is oKeys.singular, else the key of the singular name. So for a header whose JSON
 * holds no oSlugs and no oKeys, its made slug and key follow its singular name, and a rename moves them (ADR
 * graph-operations-first-slice/0103 Decisions 3 and 6).
 */
function derivedOf(json, singular, slugTagValue) {
  const ch = json && isObject(json.conceptHeader) ? json.conceptHeader : {};
  const fromName = (f) => (singular ? f(singular) : null);
  const madeSlug = (isObject(ch.oSlugs) && typeof ch.oSlugs.singular === 'string' && ch.oSlugs.singular) || fromName(CN.toSlugName);
  return {
    slug: slugTagValue || (isObject(ch.oSlugs) && ch.oSlugs.singular) || fromName(CN.toSlugName),
    madeSlug,
    oKey: (isObject(ch.oKeys) && typeof ch.oKeys.singular === 'string' && ch.oKeys.singular) || fromName(CN.toKeyName),
  };
}

/**
 * Whether a header's key and slug follow its singular name, by derivedOf's branches (ADR tapestry-explorer-change/0011
 * Decision 1b): the key when its JSON holds no oKeys.singular; the slug when it has no slug tag and no oSlugs.singular.
 */
function followsOf(json, slugTagValue) {
  const ch = json && isObject(json.conceptHeader) ? json.conceptHeader : {};
  return {
    keyFollowsName: !(isObject(ch.oKeys) && typeof ch.oKeys.singular === 'string' && ch.oKeys.singular),
    slugFollowsName: !slugTagValue && !(isObject(ch.oSlugs) && ch.oSlugs.singular),
  };
}

/**
 * One concept header's facts, from its rows of C2 or C8b: { key, uuid, name, author, hasLetter, names, slug, madeSlug,
 * oKey, description, json, keyFollowsName, slugFollowsName }. madeSlug is the slug it was made with, oSlugs.singular, which no write changes; for a
 * header with no oSlugs, the slug of its singular name (ADR graph-operations-first-slice/0103 Decision 3; derivedOf).
 */
function headerOf(rows) {
  const r0 = rows[0];
  const tag = (type) => rows.find((r) => r.type === type) || null;
  const json = readJson(tag('json') && tag('json').value);
  const ch = json && isObject(json.conceptHeader) ? json.conceptHeader : {};
  const namesTag = tag('names');
  const singular = (namesTag && namesTag.value) || (isObject(ch.oNames) && ch.oNames.singular) || r0.name || '';
  const plural = (namesTag && namesTag.value1) || (isObject(ch.oNames) && ch.oNames.plural) || '';
  const slugTag = tag('slug');
  const { slug, madeSlug, oKey } = derivedOf(json, singular, slugTag && slugTag.value);
  const descTag = tag('description');
  const description = (descTag && descTag.value) || (typeof ch.description === 'string' ? ch.description : null);
  const { keyFollowsName, slugFollowsName } = followsOf(json, slugTag && slugTag.value);
  return { key: r0.key || null, uuid: r0.uuid || null, name: r0.name || null, author: r0.author || null, hasLetter: r0.hasLetter === true, names: { singular, plural }, slug, madeSlug, oKey, description, json, keyFollowsName, slugFollowsName };
}
const groupBy = (rows) => {
  const m = new Map();
  for (const r of rows) { const id = r.key || r.uuid; if (!m.has(id)) m.set(id, []); m.get(id).push(r); }
  return [...m.values()];
};
const HEADER_TAGS = "['slug', 'names', 'json', 'description']";

/** C2: this instance's own concepts — every header whose author is the assistant, lettered or not (Decision 4). */
async function ownConcepts(read) {
  const ta = assistant();
  if (!ta) return [];
  const rows = await read(
    `MATCH (h)
     WHERE (h:ConceptHeader OR h:ListHeader) AND h.pubkey = $ta
     OPTIONAL MATCH (h)-[:HAS_TAG]->(t:NostrEventTag)
     WHERE t.type IN ${HEADER_TAGS}
     RETURN h.tapestryKey AS key, h.uuid AS uuid, h.name AS name, h.pubkey AS author, h.id IS NOT NULL AS hasLetter, t.type AS type, t.value AS value, t.value1 AS value1`,
    { ta },
  );
  return groupBy(rows).map(headerOf);
}

/** C8b: the headers with these tapestryKeys, by any author. It names TapestryNode, whose rule tapestry_key indexes the keys (BIBLE §6). */
async function headersByKey(read, keys) {
  if (!keys.length) return [];
  const rows = await read(
    `MATCH (h:TapestryNode)
     WHERE h.tapestryKey IN $keys
     OPTIONAL MATCH (h)-[:HAS_TAG]->(t:NostrEventTag)
     WHERE t.type IN ${HEADER_TAGS}
     RETURN h.tapestryKey AS key, h.uuid AS uuid, h.name AS name, h.pubkey AS author, h.id IS NOT NULL AS hasLetter, t.type AS type, t.value AS value, t.value1 AS value1`,
    { keys },
  );
  return groupBy(rows).map(headerOf);
}

/** C9 (a): a concept's eight nodes by role, through the wiring types, and its supersets; null when the key names no concept header. */
async function rolesOf(read, headerKey) {
  const R = rel();
  const byType = { [R.SCHEMA]: 'jsonSchema', [R.PRIMARY]: 'primaryProperty', [R.PROPERTIES]: 'properties', [R.TREE]: 'propertyTreeGraph', [R.CORE]: 'coreNodesGraph', [R.GRAPH]: 'conceptGraph' };
  const rows = await read(
    `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     OPTIONAL MATCH (h)-[:${R.INIT}]->(sup:Superset)
     OPTIONAL MATCH ${L.coreDown(Object.keys(byType), {}, R)}
     WHERE ${L.isCore({}, R)}
     RETURN h.uuid AS uuid, sup.tapestryKey AS superset, type(r) AS role, c.tapestryKey AS node`,
    { key: headerKey },
  );
  if (!rows.length) return null;
  const nodes = Object.fromEntries(ROLES.map((r) => [r, null]));
  nodes.conceptHeader = headerKey;
  const supersets = [...new Set(rows.map((r) => r.superset).filter((x) => typeof x === 'string'))].sort();
  nodes.superset = supersets[0] || null;
  for (const r of rows) {
    const role = byType[r.role];
    if (role && typeof r.node === 'string' && (!nodes[role] || r.node < nodes[role])) nodes[role] = r.node;
  }
  // Every superset, for a reader that reports more than one (graph describe-concept, ADR 0065): nodes names the first.
  return { uuid: rows[0].uuid, nodes, supersets };
}

/**
 * The primary properties cut off from the header at the address `uuid`, which has lost its JSON Schema node: in the new
 * shape of the link nothing else leads to one (ADR graph-operations-first-slice/0139 Decision 5). Looked for among the
 * elements of the concept's Properties Set and of firmware's concept of primary properties: a property with no
 * IS_THE_PRIMARY_PROPERTY_FOR, and under nothing, by the header's own author, whose own JSON names this header in
 * word.coreMemberOf → [{ key, uuid, name }], by key. Another author's node is that author's claim, and never the concept's.
 */
async function cutOffPrimaries(read, uuid) {
  if (typeof uuid !== 'string' || !uuid) return [];
  const R = rel();
  const tail = `WHERE p.pubkey = $author AND NOT EXISTS { MATCH ${L.direct('p', '', R)} } AND NOT EXISTS { MATCH (p)-[:${R.MEMBER}]->() }
     OPTIONAL MATCH (p)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN DISTINCT p.tapestryKey AS key, p.uuid AS uuid, p.name AS name, t.value AS json`;
  const at = async (address) => (await read('MATCH (h:TapestryNode {uuid: $uuid}) RETURN h.tapestryKey AS key, h.pubkey AS author', { uuid: address }))[0];
  const header = await at(uuid);
  if (!header || typeof header.author !== 'string' || !header.author) return [];
  const { author } = header;
  const concept = await at(firmwareUuid('primary-property'));
  const rows = [
    ...await read(`MATCH (h:TapestryNode {uuid: $uuid})<-[:${R.PROPERTIES}]-(:TapestryNode)-[:${R.TERM}]->(p:Property) ${tail}`, { uuid, author }),
    ...(concept ? await read(`${require('./_conceptParts').setsWalk(R)} MATCH (s)-[:${R.TERM}]->(p:Property) ${tail}`, { key: concept.key, author }) : []),
  ];
  const found = new Map();
  for (const r of rows) {
    if (typeof r.key !== 'string' || found.has(r.key)) continue;
    const json = readJson(r.json);
    const of = json && json.word && Array.isArray(json.word.coreMemberOf) ? json.word.coreMemberOf : [];
    if (of.some((m) => m && m.uuid === uuid)) found.set(r.key, { key: r.key, uuid: r.uuid, name: r.name });
  }
  return [...found.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
}

/** A concept as the operations answer it (Decision 11, Amendment 1.3), from a header's facts and its nodes by role. */
function answerOf(h, nodes) {
  return {
    conceptHeader: h.key,
    nodes,
    address: h.uuid,
    names: { singular: h.names.singular, plural: h.names.plural },
    slug: h.slug,
    key: h.oKey,
    description: h.description,
    hasLetter: h.hasLetter,
  };
}

/** A concept, as answered, by its header's tapestryKey; null when the key names no concept header. */
async function describeConcept(read, headerKey) {
  const roles = await rolesOf(read, headerKey);
  if (!roles) return null;
  const [h] = await headersByKey(read, [headerKey]);
  return h ? answerOf(h, roles.nodes) : null;
}

/**
 * C9 (b): a concept's nodes, for an update: { roles, header, nodes: { role → { key, uuid, name, value, hasLetter, tags: [{ key, uuid, type, value, value1, value2 }], json } } },
 * or null when the key names no concept header.
 */
async function conceptFacts(read, headerKey) {
  const roles = await rolesOf(read, headerKey);
  if (!roles) return null;
  const keys = Object.values(roles.nodes).filter((k) => typeof k === 'string');
  const rows = await read(
    `MATCH (n:TapestryNode)
     WHERE n.tapestryKey IN $keys
     OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag)
     RETURN n.tapestryKey AS key, n.uuid AS uuid, n.name AS name, n.tapestryValue AS value, n.pubkey AS author, n.id IS NOT NULL AS hasLetter,
            t.tapestryKey AS tag, t.uuid AS tagUuid, t.type AS type, t.value AS tagValue, t.value1 AS value1, t.value2 AS value2`,
    { keys },
  );
  const byKey = new Map();
  for (const r of rows) {
    if (!byKey.has(r.key)) byKey.set(r.key, { key: r.key, uuid: r.uuid, name: r.name, value: r.value, author: r.author, hasLetter: r.hasLetter === true, tags: [] });
    if (r.type !== null && r.type !== undefined) byKey.get(r.key).tags.push({ key: r.tag, uuid: r.tagUuid, type: r.type, value: r.tagValue, value1: r.value1, value2: r.value2 });
  }
  const nodes = {};
  for (const role of ROLES) {
    const n = roles.nodes[role] ? byKey.get(roles.nodes[role]) : null;
    if (!n) continue;
    const jt = n.tags.find((t) => t.type === 'json');
    nodes[role] = { ...n, json: jt ? readJson(jt.value) : null };
  }
  const h = nodes.conceptHeader;
  if (!h) return null;
  const base = { key: headerKey, uuid: h.uuid, name: h.name, author: h.author, hasLetter: h.hasLetter };
  const header = headerOf([{ ...base, type: null }, ...h.tags.map((t) => ({ ...base, type: t.type, value: t.value, value1: t.value1 }))]);
  return { roles: roles.nodes, header, nodes };
}

/**
 * The own concept a create of `name` repeats (ADR graph-operations-first-slice/0103 Decision 3), from the list
 * ownConcepts read: one whose header is at an address the name gives, 39998:<ta>:<d> for the name's d-tag, plain or
 * with a nonce ~1 to ~MAX_NONCE, and whose madeSlug is `slug`, the slug the name gives. The plain address comes first,
 * then the nonces in order. Its slug tag plays no part. → the concept's facts, or null
 */
function standingAt(own, name, ta, slug) {
  if (!ta || typeof name !== 'string') return null;
  const byUuid = new Map();
  for (const c of own) if (typeof c.uuid === 'string' && c.madeSlug === slug && !byUuid.has(c.uuid)) byUuid.set(c.uuid, c);
  if (!byUuid.size) return null;
  for (let n = 0; n <= MAX_NONCE; n++) {
    const c = byUuid.get(`39998:${ta}:${n === 0 ? dtag.headerDTag(name) : dtag.headerDTag(name, n)}`);
    if (c) return c;
  }
  return null;
}

/** The own concept a create of `name` repeats: standingAt at the slug the name gives (ADR tapestry-explorer-change/0015 Decision 3). */
function repeatOf(own, name, ta) {
  if (typeof name !== 'string') return null;
  return standingAt(own, name, ta, CN.toSlugName(name));
}

/** How key-in-use's message ends for create-concept (ADR graph-operations-first-slice/0103 Decision 2). */
const NEW_CONCEPT_KEY = "and a concept's key never changes. Give the new concept another name.";
/**
 * The own concept that holds `key`, from the list ownConcepts read, the first by address when more than one does, with
 * key-in-use's message (ADR graph-operations-first-slice/0103 Decision 2). `except`, a header's tapestryKey, is left
 * out: update-concept's own concept. `ending` ends the message after "can't share a key, ": create-concept's by
 * default. → { concept, message }, or null
 */
function keyHolder(own, key, { except = null, ending = NEW_CONCEPT_KEY } = {}) {
  const holders = own.filter((c) => c.oKey === key && (except === null || c.key !== except)).sort((a, b) => String(a.uuid).localeCompare(String(b.uuid)));
  if (!holders.length) return null;
  const c = holders[0];
  return {
    concept: c,
    message: `The key ${key}, which elements' JSON is filed under, belongs to ${c.names.singular || c.name || 'a concept'} (${c.uuid}), whose slug is ${c.slug}: two of this instance's concepts can't share a key, ${ending}`,
  };
}

/** key-in-use's `holder` from keyHolder's answer: the concept's tapestryKey, singular name and key (ADR tapestry-explorer-change/0015 Decision 4; 0011 Decision 7). */
function holderOf(held) {
  const c = held.concept;
  return { tapestryKey: c.key, name: c.names.singular || c.name, key: c.oKey };
}

// ── near matches (Decision 8; the word match, ADR graph-operations-first-slice/0075) ──
/** A name's words: _search.js's segments, lowercased, as graph search reads them (ADR 0075 Decision 3). */
function wordsOf(text) {
  return require('./_search').segments(text).map((s) => s.w);
}
/** Is every word a stop word? A name with no word is too: it takes no part in the word match (ADR 0075 Decision 4). */
function onlyStopWords(words) {
  const { STOP_WORDS } = require('./_search');
  return words.every((w) => STOP_WORDS.has(w));
}
/** Is form a held in form b: a's words a run of b's, side by side and in order, one of them no stop word? */
function heldIn(a, b) {
  if (!a.length || a.length > b.length || onlyStopWords(a)) return false;
  for (let i = 0; i + a.length <= b.length; i++) {
    if (a.every((w, j) => b[i + j] === w)) return true;
  }
  return false;
}
/**
 * shares-word (ADR 0075 Decision 3): neither name is made only of stop words, by its singular, and one of the
 * concept's forms is held in one of the asked forms, or one of the asked forms in one of its. Each side is
 * { singular, plural }, each a list of words.
 */
function sharesWord(concept, asked) {
  if (onlyStopWords(concept.singular) || onlyStopWords(asked.singular)) return false;
  const mine = [concept.singular, concept.plural];
  const theirs = [asked.singular, asked.plural];
  return mine.some((c) => theirs.some((x) => heldIn(c, x) || heldIn(x, c)));
}

/**
 * C8: the concepts close to the one asked for, by any author, with the concept itself (`exclude`) left out: any other
 * with the asked slug, the instance's own or another author's (same-slug, ADR 0103 Decision 7), any with the asked
 * singular and another slug (same-name), any whose
 * singular is the asked plural, or whose plural is the asked singular (plural-swap), and any that shares a word with
 * the asked name (shares-word, ADR 0075). C8 reads the whole-name matches, as it always has; C8w offers the word
 * candidates, at most `wordCandidates` (1 to MAX_WORD_CANDIDATES), the instance's own first, then the shorter name, and
 * code confirms each by its words. Each entry says whether it is firmware's. → { similar, moreSimilar }
 */
async function nearMatches(read, { singular, plural, slug, exclude = null, wordCandidates = WORD_CANDIDATES }) {
  if (!Number.isInteger(wordCandidates) || wordCandidates < 1 || wordCandidates > MAX_WORD_CANDIDATES) throw new Error(`wordCandidates must be an integer from 1 to ${MAX_WORD_CANDIDATES}; got ${JSON.stringify(wordCandidates)}`);
  const ta = assistant();
  const names = [...new Set([singular, plural].map((x) => String(x).toLowerCase()))];
  const slugs = [...new Set([singular, plural].map((x) => CN.toSlugName(String(x))))];
  const rows = await read(
    `MATCH (h)
     WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL
     OPTIONAL MATCH (h)-[:HAS_TAG]->(t:NostrEventTag)
     WHERE t.type IN ['names', 'slug']
     WITH h, t
     WHERE toLower(h.name) IN $names
        OR (t.type = 'slug' AND t.value IN $slugs)
        OR (t.type = 'names' AND (toLower(t.value) IN $names OR toLower(t.value1) IN $names))
     RETURN DISTINCT h.tapestryKey AS key
     ORDER BY key
     LIMIT 500`,
    { names, slugs },
  );
  const asked = { singular: wordsOf(singular), plural: wordsOf(plural) };
  let wordRows = [];
  if (!onlyStopWords(asked.singular)) {
    const { STOP_WORDS } = require('./_search');
    const words = [...new Set([...asked.singular, ...asked.plural])].filter((w) => !STOP_WORDS.has(w));
    // C8w (ADR 0075 Decision 5): it narrows by letters, and code confirms by words. The limit is checked above. Among
    // the instance's own the shorter name comes first, so a name that is the word itself isn't cut for longer names
    // that only hold its letters.
    wordRows = await read(
      `MATCH (h)
     WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL
     OPTIONAL MATCH (h)-[:HAS_TAG]->(t:NostrEventTag)
     WHERE t.type = 'names'
     WITH h, t
     WHERE size([w IN $words WHERE toLower(h.name) CONTAINS w OR toLower(t.value) CONTAINS w OR toLower(t.value1) CONTAINS w]) > 0
     RETURN DISTINCT h.tapestryKey AS key, coalesce(h.pubkey = $ta, false) AS own, size(coalesce(h.name, '')) AS length
     ORDER BY own DESC, length, key
     LIMIT ${wordCandidates + 1}`,
      { words, ta },
    );
  }
  const keys = [...new Set([...rows, ...wordRows.slice(0, wordCandidates)].map((r) => r.key))].filter((k) => typeof k === 'string' && k !== exclude);
  const S = singular.toLowerCase();
  const P = plural.toLowerCase();
  const ORDER = { 'same-slug': 0, 'same-name': 1, 'plural-swap': 2, 'shares-word': 3 };
  const found = [];
  for (const h of await headersByKey(read, keys)) {
    const own = !!ta && h.author === ta;
    const cs = String(h.names.singular || '').toLowerCase();
    const cp = String(h.names.plural || '').toLowerCase();
    let match = null;
    if (h.slug === slug) match = 'same-slug';
    else if (cs === S && h.slug !== slug) match = 'same-name';
    else if (cs === P || cp === S) match = 'plural-swap';
    else if (sharesWord({ singular: wordsOf(cs), plural: wordsOf(cp) }, asked)) match = 'shares-word';
    if (!match) continue;
    found.push({ concept: h.key, address: h.uuid, names: { singular: h.names.singular, plural: h.names.plural }, slug: h.slug, author: h.author, own, firmware: isFirmware(h.uuid), match });
  }
  // Among slug matches and among word matches the instance's own come first, so the cap drops other authors' first
  // (ADR 0075 Decision 6; ADR 0103 Decision 7).
  const OWN_FIRST = new Set(['same-slug', 'shares-word']);
  const ownFirst = (a, b) => (a.match === b.match && OWN_FIRST.has(a.match) ? Number(b.own) - Number(a.own) : 0);
  found.sort((a, b) => ORDER[a.match] - ORDER[b.match] || ownFirst(a, b) || String(a.address).localeCompare(String(b.address)));
  return { similar: found.slice(0, MAX_SIMILAR), moreSimilar: found.length > MAX_SIMILAR || wordRows.length > wordCandidates };
}

// ── the firmware, addresses and the lock ──
/**
 * What a firmware concept's header is labelled: NostrEvent (today's install, which imports each header as a signed
 * event) or TapestryNode alone (seed-firmware; a letter export nostr signs later adds no label): the one label match of
 * the guards that ask whether the firmware is installed and of lifecycle status's count (story
 * graph-operations-first-slice #69, ADR graph-operations-first-slice/0069 Decision 1).
 */
const FIRMWARE_HEADER_LABELS = 'NostrEvent|TapestryNode';

/**
 * Which of these addresses have a firmware header's node (labelled NostrEvent or TapestryNode), and which of those are
 * labelled NostrEvent (what readInstallState counts; a letter export nostr signs doesn't add the label, so `withLetters`
 * counts the label, ADR 0069 Amendment 2), in one read: { present, withLetters }, addresses in the order given, each
 * once. lifecycle status asks it of the installed firmware's addresses (story graph-operations-first-slice #96, ADR
 * graph-operations-first-slice/0096 Decision 7).
 */
async function headersAt(read, addresses) {
  const want = [...new Set((addresses || []).filter((a) => typeof a === 'string' && a))];
  const rows = want.length ? await read(
    `MATCH (h:${FIRMWARE_HEADER_LABELS}) WHERE h.uuid IN $uuids RETURN h.uuid AS uuid, h:NostrEvent AS letter`,
    { uuids: want },
  ) : [];
  const found = new Map();
  for (const r of rows) if (r && typeof r.uuid === 'string') found.set(r.uuid, found.get(r.uuid) === true || r.letter === true);
  const present = want.filter((a) => found.has(a));
  return { present, withLetters: present.filter((a) => found.get(a)) };
}

// ── word's link (story graph-operations-first-slice #104, ADR graph-operations-first-slice/0104 Decision 2) ──
/**
 * The tapestryKey of word's superset, the superset of the concept at word's address; null with none, or no assistant.
 * Word has one superset; were there more, this takes the first by tapestryKey, the one create-concept's supersetsOf
 * takes and links under (ADR graph-operations-first-slice/0104 Decision 1). The header is matched by its address with
 * the labels supersetsOf uses, and the superset on TapestryNode.
 */
async function wordSuperset(read) {
  const uuid = firmwareUuid('word');
  if (!uuid) return null;
  const rows = await read(
    `MATCH (h:${FIRMWARE_HEADER_LABELS} {uuid: $uuid})-[:${rel().INIT}]->(s:TapestryNode) WHERE s:Superset RETURN s.tapestryKey AS superset ORDER BY superset LIMIT 1`,
    { uuid },
  );
  return rows.length && typeof rows[0].superset === 'string' ? rows[0].superset : null;
}
/**
 * Which of `supersets`, tapestryKeys, are the superset of a concept owed word's link: its header the instance's own
 * (by the assistant), its address not a firmware concept's, and its JSON schema node, the start of an
 * IS_THE_JSON_SCHEMA_FOR link to the header, an element of the JSON schema concept or of a set below its superset.
 * → Set of those keys; empty with no assistant or no JSON schema concept. With no JSON schema concept in the graph no
 * concept is owed one, where the firmware's engine reads every intension as a JSON schema until that concept is in;
 * create-concept refuses not-installed on such a graph, so only an old route can leave one.
 * The walk goes up from each JSON schema node and takes each superset above it once before it asks whether the JSON
 * schema concept's header points to it, the shape ADR graph-operations-first-slice/0102 Decision 14 measured as pruned:
 * a loop above the node costs what a chain does. Keys and addresses are matched on TapestryNode, where the key's rule
 * and the address index are, each key found by itself (UNWIND), which the planner seeks on the key's rule where an IN
 * list was planned once, on Neo4j 5.26, as a scan of that index.
 */
async function owedWordLink(read, supersets) {
  const ta = assistant();
  const js = firmwareUuid('json-schema');
  const keys = [...new Set((supersets || []).filter((k) => typeof k === 'string' && k))];
  if (!ta || !js || !keys.length) return new Set();
  const R = rel();
  const rows = await read(
    `UNWIND $keys AS key
     MATCH (s:TapestryNode {tapestryKey: key}) WHERE s:Superset
     MATCH (h:TapestryNode)-[:${R.INIT}]->(s) WHERE (h:ConceptHeader OR h:ListHeader) AND h.pubkey = $ta
     MATCH (j:TapestryNode)-[:${R.SCHEMA}]->(h)
     WHERE EXISTS { MATCH (j)<-[:${R.TERM}]-()<-[:${R.PROP}*0..]-(x:Superset) WITH DISTINCT x MATCH (:TapestryNode {uuid: $js})-[:${R.INIT}]->(x) }
     RETURN DISTINCT s.tapestryKey AS superset, h.uuid AS uuid`,
    { keys, ta, js },
  );
  return new Set(rows.filter((r) => typeof r.superset === 'string' && !isFirmware(r.uuid)).map((r) => r.superset));
}

// ── a concept's Properties Set (story graph-operations-first-slice #127, ADR graph-operations-first-slice/0127
//  Decisions 1, 4 and 6) ──
/**
 * The concept's property tree inside one statement, for the Properties Set `ps` of the header `h`: its primary property
 * (the start of an IS_THE_PRIMARY_PROPERTY_FOR link to h or to its JSON Schema node, labelled Property) and every Property that reaches it by
 * IS_A_PROPERTY_OF, to the depth _properties.js's TREE_KEYS reads, each once. It leaves `tree`, a list of nodes, with
 * the variables named in `keep`.
 */
const TREE_OF = (R, keep) => `OPTIONAL MATCH ${L.down('h', 'pp:Property', R)}
     OPTIONAL MATCH (p:Property)-[:${R.MEMBER}*1..${require('./_properties').MAX_DEPTH + 1}]->(pp)
     WITH DISTINCT ${keep}, pp, p
     WITH ${keep}, collect(DISTINCT pp) + collect(DISTINCT p) AS tree`;
/**
 * The one statement that makes Properties Sets in line (Decision 1): for each row { ps, header } of $rows, the
 * Properties Set keyed ps is locked, all of them before anything is read (the collect is an aggregation, as
 * word-over-concepts locks its supersets); then, unless it is a Superset or above property's superset ($superset), where
 * the link would close a loop ($above: the tapestryKeys above property's superset, which the caller reads), it is labelled Set, linked under property's superset by the class thread's propagation
 * type, and given an element link to each node of its concept's property tree it lacks. Nothing is deleted: an element
 * outside the tree is an extra, counted and kept (BIBLE §30): a node labelled TapestryNode, not a GraphChange, as
 * alignPropertiesSet counts one (Amendment 1 item 1). A set deleted since it was named matches nothing. Every
 * MERGE is idempotent, so a second run writes nothing. → a row for each set matched: { key, loops, labelled, linked,
 * elementsAdded, extras }, labelled and linked true when this statement added them.
 */
const ALIGN_PROPERTIES_SETS = (R) => `UNWIND $rows AS row
     MATCH (ps:TapestryNode {tapestryKey: row.ps}) WHERE NOT ps:GraphChange
     SET ps.tapestryLock = true
     REMOVE ps.tapestryLock
     WITH collect({ps: ps, header: row.header}) AS locked
     MATCH (sup:TapestryNode {tapestryKey: $superset}) WHERE NOT sup:GraphChange
     UNWIND locked AS x
     WITH sup, x.ps AS ps, x.header AS hk
     MATCH (h:TapestryNode {tapestryKey: hk})<-[:${R.PROPERTIES}]-(ps)
     ${TREE_OF(R, 'sup, ps')}
     WITH sup, ps, tree, (ps:Superset OR ps.tapestryKey IN $above) AS loops, ps:Set AS wasSet, EXISTS { MATCH (sup)-[:${R.PROP}]->(ps) } AS wasLinked,
       [n IN tree WHERE NOT (ps)-[:${R.TERM}]->(n)] AS missing
     FOREACH (_ IN CASE WHEN loops THEN [] ELSE [1] END | SET ps:Set MERGE (sup)-[:${R.PROP}]->(ps))
     FOREACH (n IN CASE WHEN loops THEN [] ELSE missing END | MERGE (ps)-[:${R.TERM}]->(n))
     RETURN ps.tapestryKey AS key, loops, (NOT loops AND NOT wasSet) AS labelled, (NOT loops AND NOT wasLinked) AS linked,
       CASE WHEN loops THEN 0 ELSE size(missing) END AS elementsAdded, size(reduce(seen = [], e IN [(ps)-[:${R.TERM}]->(e:TapestryNode) WHERE NOT e:GraphChange AND NOT e IN tree | e] | CASE WHEN e IN seen THEN seen ELSE seen + [e] END)) AS extras`;
/**
 * What each Properties Set lacks, read and written nothing: for each row { ps, header } of $rows, whether it is
 * labelled Set, whether property's superset ($superset) links to it, whether it is a Superset, how many nodes of its
 * concept's tree it doesn't hold, and how many elements outside the tree it holds (extras, counted as
 * ALIGN_PROPERTIES_SETS counts them).
 */
const PROPERTIES_SETS_STATE = (R) => `UNWIND $rows AS row
     MATCH (ps:TapestryNode {tapestryKey: row.ps})
     MATCH (h:TapestryNode {tapestryKey: row.header})<-[:${R.PROPERTIES}]-(ps)
     ${TREE_OF(R, 'ps')}
     OPTIONAL MATCH (sup:TapestryNode {tapestryKey: $superset})
     RETURN ps.tapestryKey AS key, ps:Set AS labelled, ps:Superset AS superset, EXISTS { MATCH (sup)-[:${R.PROP}]->(ps) } AS linked,
       size([n IN tree WHERE NOT (ps)-[:${R.TERM}]->(n)]) AS missing, size(reduce(seen = [], e IN [(ps)-[:${R.TERM}]->(e:TapestryNode) WHERE NOT e:GraphChange AND NOT e IN tree | e] | CASE WHEN e IN seen THEN seen ELSE seen + [e] END)) AS extras`;

/**
 * The tapestryKey of property's superset, the superset of the concept at property's address; null with none, or no
 * assistant. The first by tapestryKey, as supersetsOf takes it (wordSuperset's read, for property).
 */
async function propertySuperset(read) {
  if (!assistant()) return null;
  const uuid = firmwareUuid(PROPERTIES_SET.under);
  if (!uuid) return null;
  const rows = await read(
    `MATCH (h:${FIRMWARE_HEADER_LABELS} {uuid: $uuid})-[:${rel().INIT}]->(s:TapestryNode) WHERE s:Superset RETURN s.tapestryKey AS superset ORDER BY superset LIMIT 1`,
    { uuid },
  );
  return rows.length && typeof rows[0].superset === 'string' ? rows[0].superset : null;
}

/** The label a Properties Set is given, one statement for the node keyed $key. */
const LABEL_STATEMENT = `MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange SET n:${PROPERTIES_SET.label} RETURN count(n) AS n`;
/** The elements a node holds directly, by the class thread's termination type. */
const HELD_STATEMENT = (TERM) => `MATCH (ps:TapestryNode {tapestryKey: $key})-[:${TERM}]->(e:TapestryNode) WHERE NOT e:GraphChange RETURN e.tapestryKey AS key`;

/**
 * Make one concept's Properties Set in line (Decision 1), in the caller's transaction, under its own lock: labelled
 * Set, linked under property's superset, and given an element link to each node of `tree`, the tapestryKeys of the
 * concept's property tree as the caller wrote it (the primary property, and every property below it). Each write is
 * one of the statements the operations already send: _sets.js's lock, a MERGE between two keyed nodes, and the label.
 * Nothing is deleted: an element outside the tree is an extra, counted and kept (BIBLE §30). Called a second time it
 * writes nothing. A Properties Set that is a Superset, or above property's superset, would close a loop: it is left as
 * it is (`loops`). Callers may pass `header`, the concept's key; it isn't read. → { labelled, linked, elementsAdded, extras, loops },
 * what this call added and the extras it found; all false and 0 when the set is gone.
 */
async function alignPropertiesSet(tx, read, { propertiesSet, propertySuperset: superset, tree }) {
  const S = require('./_sets');
  const { TERM } = rel();
  const none = { labelled: false, linked: false, elementsAdded: 0, extras: 0, loops: false };
  if (typeof propertiesSet !== 'string' || typeof superset !== 'string') return none;
  await S.lockNode(tx, propertiesSet);
  const node = await S.nodeOf(read, propertiesSet);
  if (!node) return none;
  const want = [...new Set((tree || []).filter((k) => typeof k === 'string' && k))];
  const held = new Set((await read(HELD_STATEMENT(TERM), { key: propertiesSet })).map((r) => r.key).filter((k) => typeof k === 'string'));
  const extras = [...held].filter((k) => !want.includes(k)).length;
  if (node.labels.includes('Superset') || S.isAbove(await S.ancestors(read, superset), propertiesSet)) return { ...none, extras, loops: true };
  const out = { ...none, extras };
  if (!node.labels.includes(PROPERTIES_SET.label)) {
    const { rows } = await tx.run(LABEL_STATEMENT, { key: propertiesSet });
    if (!rows.length || Number(rows[0].n) !== 1) throw new Error(`the Properties Set ${propertiesSet} went missing while it was labelled`);
    out.labelled = true;
  }
  if (!(await S.isLinked(read, superset, propertiesSet))) {
    await S.linkUnder(tx, superset, propertiesSet);
    out.linked = true;
  }
  for (const k of want.filter((x) => !held.has(x))) {
    const { rows } = await tx.run(
      `MATCH (a:TapestryNode {tapestryKey: $from}) WHERE NOT a:GraphChange
       MATCH (b:TapestryNode {tapestryKey: $to}) WHERE NOT b:GraphChange
       MERGE (a)-[r:\`${TERM}\`]->(b)
       RETURN count(r) AS n`,
      { from: propertiesSet, to: k },
    );
    if (!rows.length || Number(rows[0].n) !== 1) throw new Error(`the Properties Set's ${TERM} to ${k} found ${rows.length ? rows[0].n : 0} pairs of nodes to join, not 1`);
    out.elementsAdded++;
  }
  return out;
}

/**
 * What each Properties Set lacks, as Decision 1 reads it, writing nothing: `sets` is [{ ps, header }] →
 * Map(ps → { labelled, linked, superset, missing, extras }), missing and extras counts. A set that isn't found, or isn't
 * the header's, has no entry.
 */
async function propertiesSetState(read, { sets, propertySuperset: superset }) {
  const out = new Map();
  const R = rel();
  for (let i = 0; i < sets.length; i += 1000) {
    const rows = await read(PROPERTIES_SETS_STATE(R), { rows: sets.slice(i, i + 1000), superset });
    for (const r of rows || []) {
      if (typeof r.key !== 'string') continue;
      out.set(r.key, { labelled: r.labelled === true, linked: r.linked === true, superset: r.superset === true, missing: Number(r.missing) || 0, extras: Number(r.extras) || 0 });
    }
  }
  return out;
}

/** Is the node keyed `key` a concept's Properties Set: the start of an IS_THE_PROPERTIES_SET_FOR link (Decision 4)? */
async function isPropertiesSet(read, key) {
  const rows = await read(`MATCH (h:TapestryNode)<-[:${rel().PROPERTIES}]-(ps:TapestryNode {tapestryKey: $key}) RETURN DISTINCT ps.tapestryKey AS key`, { key });
  return rows.length > 0;
}

/** C3: the superset of each firmware concept named, by slug; refuses not-installed, naming the first missing. */
async function supersetsOf(read, slugs) {
  const uuids = Object.fromEntries(slugs.map((s) => [s, firmwareUuid(s)]));
  const wanted = Object.values(uuids).filter(Boolean);
  const rows = wanted.length ? await read(
    `MATCH (h:${FIRMWARE_HEADER_LABELS})-[:${rel().INIT}]->(s:Superset)
     WHERE h.uuid IN $uuids
     RETURN h.uuid AS concept, s.tapestryKey AS superset`,
    { uuids: wanted },
  ) : [];
  const out = {};
  for (const s of slugs) {
    const row = uuids[s] ? rows.filter((r) => r.concept === uuids[s] && typeof r.superset === 'string').sort((a, b) => a.superset.localeCompare(b.superset))[0] : null;
    if (!row) throw refusal(NOT_INSTALLED.code, `This graph has no ${s.replace(/-/g, ' ')} concept with a superset (${uuids[s] || `39998:<assistant>:${s}`}), which a new concept's nodes join: the firmware isn't installed. Install it first with lifecycle seed-firmware, then try again.`);
    out[s] = row.superset;
  }
  return out;
}

/** The eight addresses a concept with d-tag `d` would have. */
function addressesOf(d, ta) {
  return [`39998:${ta}:${d}`, ...Object.values(CORE).map((c) => `39999:${ta}:${d}-${c.suffix}`)];
}

/** C4: the first d-tag for `name` whose eight addresses no node holds, trying ~1 to ~99 after the plain one; or null. */
async function freeD(read, name, ta) {
  const candidates = [];
  for (let n = 0; n <= MAX_NONCE; n++) candidates.push(n === 0 ? dtag.headerDTag(name) : dtag.headerDTag(name, n));
  const all = candidates.flatMap((d) => addressesOf(d, ta));
  const rows = await read('MATCH (n:NostrEvent|TapestryNode) WHERE n.uuid IN $uuids RETURN n.uuid AS uuid', { uuids: all });
  const held = new Set(rows.map((r) => r.uuid));
  return candidates.find((d) => addressesOf(d, ta).every((u) => !held.has(u))) || null;
}

/** C1: the lock on the concept-header concept's header, held until the transaction ends (Decision 6). */
async function lock(tx) {
  const uuid = firmwareUuid('concept-header');
  const { rows } = uuid ? await tx.run(
    `MATCH (n:${FIRMWARE_HEADER_LABELS} {uuid: $uuid}) SET n.tapestryLock = true REMOVE n.tapestryLock RETURN n.tapestryKey AS key`,
    { uuid },
  ) : { rows: [] };
  if (rows.length) return;
  // With no assistant key the concept-header concept's address can't be built, so it can't be found (story 97).
  if (!assistant()) throw refusal(NOT_INSTALLED.code, `This instance has no assistant key, so the concept-header concept (${uuid || '39998:<assistant>:concept-header'}), whose header every concept write locks first, has no address here. ${NO_ASSISTANT_KEY}`);
  throw refusal(NOT_INSTALLED.code, `This graph has no concept-header concept (${uuid || '39998:<assistant>:concept-header'}), whose header every concept write locks first: the firmware isn't installed. Install it first with lifecycle seed-firmware, then try again.`);
}

// ── the rename rule (Decision 9) ──
/** The leaf values that differ between two builds of a node's JSON: [{ path, was, now }]. */
function diffPaths(a, b, at = [], out = []) {
  if (isObject(a) && isObject(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diffPaths(a[k], b[k], [...at, k], out);
  } else if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
    a.forEach((x, i) => diffPaths(x, b[i], [...at, i], out));
  } else if (!same(a, b)) {
    out.push({ path: at, was: a, now: b });
  }
  return out;
}
const getAt = (o, p) => p.reduce((x, k) => (x !== null && x !== undefined ? x[k] : undefined), o);
function setAt(o, p, v) {
  let x = o;
  for (const k of p.slice(0, -1)) x = x[k];
  x[p[p.length - 1]] = v;
}

/** The concept's own identity — slugs, keys and labels — from its header's JSON, else from the names it was made with. */
function identityOf(header, names) {
  const ch = header.json && isObject(header.json.conceptHeader) ? header.json.conceptHeader : {};
  const made = CN.deriveAllNames(names.singular || header.names.singular, names.plural || header.names.plural || `${names.singular}s`);
  return {
    oSlugs: isObject(ch.oSlugs) ? ch.oSlugs : made.oSlugs,
    oKeys: isObject(ch.oKeys) ? ch.oKeys : made.oKeys,
    oLabels: isObject(ch.oLabels) ? ch.oLabels : made.oLabels,
  };
}

/** A header's JSON keys that are its own, never another concept's section (ADR 0049 Decision 6). */
const HEADER_OWN_SECTIONS = Object.freeze(['word', 'conceptHeader', 'graphContext']);

/**
 * What a rename writes (Decision 9): each value the old names made, in a node's name, tapestryValue, `name` and
 * `names` tags, `description` tags and JSON, where the node still holds it, becomes what the new names make. Both builds
 * keep the concept's slugs, keys, labels and addresses, so those never move. A JSON the node can't read is left as it is.
 * Another concept's section on the header follows too (ADR 0049 Decision 6).
 * → { props: [{ key, props }], tags: [{ key, props }], json: { role → json }, renamed: [roles] }
 */
function renameRows(facts, d, ta, oldNames, newNames) {
  const identity = identityOf(facts.header, oldNames);
  const titles = (n) => ({ singular: CN.toTitleName(n.singular), plural: CN.toTitleName(n.plural) });
  // Both builds take the default requires on purpose: the required list doesn't depend on the names, so it never
  // differs between them and a rename never writes it (ADR tapestry-explorer-change/0003).
  const build = (n) => conceptNodes({ names: { oNames: { singular: n.singular, plural: n.plural }, oTitles: titles(n), ...identity }, d, ta, description: null }).nodes;
  const was = build(oldNames);
  const now = build(newNames);
  const out = { props: [], tags: [], json: {}, renamed: [] };
  for (const role of ROLES) {
    const node = facts.nodes[role];
    if (!node) continue;
    let changed = false;
    // The name the node holds. A header graph promote-to-concept made keeps its element's own case, where its concept's
    // names are lowercase (ADR 0135 Decision 4), so case alone doesn't make it another name.
    const holds = role === 'conceptHeader' && typeof node.name === 'string' && node.name.toLowerCase() === was[role].name.toLowerCase() ? node.name : was[role].name;
    if (was[role].name !== now[role].name && node.name === holds) {
      out.props.push({ key: node.key, props: { name: now[role].name, tapestryValue: now[role].name } });
      changed = true;
    }
    for (const type of ['name', 'names', 'description']) {
      const w = was[role].tags.find((t) => t[0] === type);
      const n = now[role].tags.find((t) => t[0] === type);
      const cur = node.tags.find((t) => t.type === type);
      if (!w || !n || !cur || same(w, n)) continue;
      // A tag with no value1, such as a names tag with no plural (a header the dlist curation copies can have one),
      // holds the old value1 too: the concept reads the plural from elsewhere (Decision 4). It gains one only when the
      // plural changes, so that the concept then holds the new plural whatever its JSON holds (review round 1).
      const noValue1 = cur.value1 === undefined || cur.value1 === null;
      if (cur.value === w[1] && (w[2] === undefined || noValue1 || cur.value1 === w[2])) {
        if (typeof cur.key !== 'string') throw new Error(`the ${type} tag of ${node.uuid} has no tapestryKey, so it can't be changed; run lifecycle migrate first`);
        const props = { value: n[1] };
        if (n[2] !== undefined && (!noValue1 || n[2] !== w[2])) props.value1 = n[2];
        out.tags.push({ key: cur.key, props });
        changed = true;
      }
    }
    if (node.json) {
      const json = copy(node.json);
      let edited = false;
      for (const { path, was: w, now: n } of diffPaths(was[role].json, now[role].json)) {
        if (getAt(json, path.slice(0, -1)) === undefined) continue;
        if (same(getAt(json, path), w)) { setAt(json, path, copy(n)); edited = true; }
      }
      // A header made an element of another concept holds that concept's section, with the header's name and the slug
      // it gives: they follow the rename where they still hold the old ones, by the rule an element's sections follow
      // (X.renamedJson), and its fields stay. word and conceptHeader are diffPaths', above (ADR 0049 Decision 6).
      if (role === 'conceptHeader' && was[role].name !== now[role].name) {
        const others = Object.fromEntries(Object.entries(json).filter(([k]) => !HEADER_OWN_SECTIONS.includes(k)));
        const r = require('./_elements').renamedJson(others, { was: holds, now: now[role].name });
        for (const k of r.sections) { json[k] = r.json[k]; edited = true; }
      }
      if (edited) { out.json[role] = json; changed = true; }
    }
    if (changed) out.renamed.push(role);
  }
  return out;
}

// ── the answer's schemas ──
const NAMES = Object.freeze({ type: 'object', required: ['singular', 'plural'], properties: { singular: { type: 'string' }, plural: { type: 'string' } } });
const CONCEPT = Object.freeze({
  type: 'object',
  required: ['conceptHeader', 'nodes', 'address', 'names', 'slug', 'key', 'description', 'hasLetter'],
  properties: {
    conceptHeader: { type: 'string', description: "The tapestryKey of the concept's header" },
    nodes: {
      type: 'object',
      description: "The tapestryKey of each of the concept's eight nodes, by its role as coreNodesGraph.constituents names it, the header's included; null where the concept lacks that node",
      properties: Object.fromEntries(ROLES.map((r) => [r, { type: 'string', nullable: true }])),
    },
    address: { type: 'string', description: "The header's nostr address, 39998:<assistant>:<d>: the address a letter for it would carry" },
    names: { ...NAMES, description: 'Its singular and plural names' },
    slug: { type: 'string', nullable: true, description: 'Its slug: a kebab-case handle a ref can name it by. Two of this instance\'s concepts may hold one slug, and a ref by it then names both' },
    key: { type: 'string', nullable: true, description: "Its key, oKeys.singular: what its elements' JSON is filed under. It never changes, but for a header whose JSON holds no oKeys: its key is then its singular name's, and follows a rename" },
    description: { type: 'string', nullable: true, description: "Its description: the header's description tag, else its JSON's" },
    hasLetter: { type: 'boolean', description: 'Whether its header came from a nostr event' },
  },
});
const SIMILAR = Object.freeze({
  type: 'array',
  description: `The concepts close to the one asked for, by any author, up to ${MAX_SIMILAR}: any other with the slug, the instance's own or another author's (same-slug, such as a shared concept), any with the name and another slug (same-name), any whose singular is the plural asked for or whose plural is the singular (plural-swap), and any that shares a word with the name asked for (shares-word: its singular or plural is a run of the asked name's words, or the asked name is a run of its words, a name made only of stop words aside; words as graph search reads them, in any case, ended by a space, a hyphen, a slash or most other punctuation, though not by an apostrophe, a full stop or a colon between two letters, nor by an underscore). Each is listed once, under the first match that applies, sorted in that order and then by address, the instance's own first among the slug matches and among the word matches. None stops the create`,
  items: {
    type: 'object',
    required: ['concept', 'address', 'names', 'slug', 'author', 'own', 'firmware', 'match'],
    properties: {
      concept: { type: 'string', description: "Its header's tapestryKey" },
      address: { type: 'string', nullable: true },
      names: NAMES,
      slug: { type: 'string', nullable: true },
      author: { type: 'string', nullable: true, description: "Its header's author, a hex pubkey" },
      own: { type: 'boolean', description: "Whether it is this instance's own: its author is the instance's assistant" },
      firmware: { type: 'boolean', description: "Whether it is firmware's own: its address is the assistant's for a concept of the active firmware. Property and schema writes refuse such a concept" },
      match: { type: 'string', enum: ['same-slug', 'same-name', 'plural-swap', 'shares-word'] },
    },
  },
});

module.exports = {
  ROLES, CORE, FIRMWARE_SLUGS, firmwareSlugs, MEMBERSHIPS, MAX_NONCE, MAX_SIMILAR, WORD_CANDIDATES, MAX_WORD_CANDIDATES,
  BAD_NAME, BAD_DESCRIPTION, NOT_INSTALLED, NO_ASSISTANT_KEY, NO_FREE_ADDRESS, UNKNOWN_CONCEPT, NOT_OWN_CONCEPT, FIRMWARE_CONCEPT, NAME_KEYED, NOTHING_TO_CHANGE,
  KEY_IN_USE, RENAME_KEY_IN_USE, FIRMWARE_SLUG,
  CONCEPT, SIMILAR, NAMES,
  rel, assistant, atomConcepts, holdsNoWords, firmwareUuid, isFirmware, wordSuperset, owedWordLink, firmwareNodeAddresses, isFirmwareNode, isInstalledRecord, isFirmwareSetLink, isFirmwareOwn, firmwareSetLinkOf, LETTER_TAGS, MAX_RECORD, cleanInputs,
  ROUTE_REQUIRES, NEW_CONCEPT_REQUIRES, conceptNodes, readJson, derivedOf, followsOf, headerOf, ownConcepts, standingAt, repeatOf, keyHolder, holderOf, headersByKey, rolesOf, cutOffPrimaries, answerOf, describeConcept, conceptFacts, nearMatches,
  supersetsOf, addressesOf, freeD, lock, renameRows, diffPaths,
  FIRMWARE_HEADER_LABELS, headersAt,
  // A concept's Properties Set (story graph-operations-first-slice #127, ADR graph-operations-first-slice/0127).
  PROPERTIES_SET, ALIGN_PROPERTIES_SETS, propertySuperset, alignPropertiesSet, propertiesSetState, isPropertiesSet,
};
