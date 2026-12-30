'use strict';
/**
 * graph describe-node — one node in one answer: its facts, its JSON, its tags, its concepts, what it is part of, its
 * relationships, where it came from and where it was sent (catalog §1; story graph-operations-first-slice #66; ADR
 * graph-operations-first-slice/0066). A read: it opens no write transaction and writes nothing.
 *
 * It takes a ref (resolve.js's refOf, with a tag's key naming its tag node; Decision 3) and answers one object, every
 * list in it capped and each capped list saying when it is cut, naming the read that pages it where there is one
 * (Decision 8). What is wrong with the node, or worth knowing before a write, comes back in `problems`; only a ref that
 * names nothing, more than one node, or a change entry is refused. Each part is read by the module that already reads
 * it (Decision 1):
 *
 *   the node                DN0 below, the node read whole, with _nodes.js's factsOf and resolve.js's kindOf; whether
 *                           the point of view counts it, reads.js's trust
 *   its fields and tags     _memberships.js's readNode, keptIn and jsonRead: the JSON the writes read (Decision 2)
 *   its concepts            _walk.js's conceptsOf, graph search's S2 (Decision 4); whether it fits each, _misfits.js's
 *                           judgePairs, graph list-misfits' judge (ADR graph-operations-first-slice/0077)
 *   what it is part of      _elements.js's conceptsReaching, _properties.js's conceptsOfProperty and DN2 (Decision 6)
 *   its relationships       DN1, by type each way, and _relationships.js's page statement, graph list-relationships'
 *                           first page each way (Decision 5)
 *   where it came from      DN0's columns, and changes.js's readHistory, unchanged (Decision 7)
 */

const graph = require('../../graph');
const L = require('../../../lib/primaryPropertyLink');
const R = require('../../reads');
const RS = require('../../resolve');
const { refusal } = require('../../refusal');
const { ENTRY } = require('../../changes');

// The caps (Decision 8). The JSON's is the bound the element writes put on a node's JSON.
const MAX_JSON = require('./_elements').MAX_JSON;
const MAX_LABELS = 20;
const MAX_SECTIONS = 100;
const MAX_TAGS = 100;
const MAX_CONCEPTS = 50;
// The problems named for a concept the node doesn't fit (ADR graph-operations-first-slice/0077 Decision 2).
const MAX_PROBLEMS = 5;
const MAX_PART_OF = 50;
const MAX_TYPES = 50;
const MAX_RELATIONSHIPS = 25;
const MAX_CHANGES = 5;
const MAX_DID = 20;
const MAX_SENT_TO = 50;
const MAX_SENT_IDS = 20;
const MAX_TAG_OF = 10;
// What one item holds (review finding 2): a tag value or a section's name past MAX_VALUE characters is cut, saying so;
// a firmware record past MAX_RECORD characters isn't answered, and is reported.
const MAX_VALUE = 2000;
const MAX_RECORD = 10000; // _concepts.js's MAX_RECORD: no node is marked firmware's by a record not answered here

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const count = (n) => Number(n).toLocaleString('en-US');
const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const text = (x) => (typeof x === 'string' && x ? x : null);
const num = (x) => (x === null || x === undefined || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
const { asCount } = require('./_walk');
const sizeOf = (x) => JSON.stringify(x === undefined ? null : x).length;

const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'A node given as a tapestryKey that names no node of this graph, or names a change entry, which graph history reads; the refusal names node' });

/** The roles a node has in a concept's structure, by the wiring type that runs from it to the concept's header (DN2). */
function roles() {
  const K = require('./_concepts');
  const { SCHEMA, PRIMARY, PROPERTIES, TREE, CORE, GRAPH } = K.rel();
  // The names of _concepts.js's ROLES, which graph describe-concept answers the same nodes under (review finding 7).
  return { [SCHEMA]: 'jsonSchema', [PRIMARY]: 'primaryProperty', [PROPERTIES]: 'properties', [TREE]: 'propertyTreeGraph', [CORE]: 'coreNodesGraph', [GRAPH]: 'conceptGraph' };
}
const PART_AS = ['conceptHeader', 'superset', 'set', 'property', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph'];
const ORIGINS = ['person', 'placeholder', 'firmware', 'imported', 'tag', 'made-here'];

/** The reports, each { code, message } in the answer's problems: what is wrong with the node, or worth knowing before a write. */
const PROBLEMS = Object.freeze({
  'unreadable-json': "its JSON can't be read: json tags that differ, one that doesn't parse, an LMDB entry that is missing, JSON that isn't an object, or sections kept beside it (tapestryOwnSections) that aren't JSON of an object; fields.json is null and fields.problem says which",
  'json-too-large': `its JSON is over ${count(MAX_JSON)} characters: fields.json is null, and fields.sections gives each top-level section with its size`,
  'no-concept': "no concept but word (or graphContext) reaches it: the rule node-has-a-concept names it; a node in a concept's structure is judged the same way",
  'not-counted': "the point of view doesn't count its author; it is described all the same",
  'person-node': "a NostrUser: it stands for a person; its name and its own JSON stay as the import made them, and this instance's sections can be kept beside it",
  'placeholder-node': "a bare NostrEvent with no created_at, name, text or tags: the import made it for an event this graph doesn't hold; its name and its own JSON stay as the import made them until that event is imported, and this instance's sections can be kept beside it",
  'tag-node': 'a tag (NostrEventTag), part of a letter: the report names the node it is a tag of',
  'tangled-tree': "a property node in more than one concept's property tree, where a property node is one concept's",
  'no-letter': "the instance's own node with no event yet: provenance.letter is null, and export nostr signs its first",
  'record-too-large': `the firmware record it carries (cameFrom or installed) is over ${count(MAX_RECORD)} characters, or isn't JSON of an object: that part of provenance is null`,
});

const FACTS = R.NODE;
const CONCEPT_ENTRY = {
  type: 'object',
  required: ['tapestryKey', 'name', 'fits', 'problems', 'problemsMore', 'problem'],
  properties: {
    tapestryKey: { type: 'string', description: "The concept header's tapestryKey" },
    name: { type: 'string', nullable: true, description: "The concept's name" },
    fits: { type: 'boolean', nullable: true, description: "Whether the node's JSON fits the concept now, as graph list-misfits judges it: true, false, or null when it can't be judged (problem says why)" },
    problems: { type: 'array', maxItems: MAX_PROBLEMS, items: require('./_elements').PROBLEM, description: `When it doesn't fit, the first ${MAX_PROBLEMS} problems, each the field and what is wrong, element-fits-schema's first, then enumerated-value-allowed's; each path and message cut at ${count(MAX_VALUE)} characters, which graph list-misfits gives whole; empty otherwise` },
    problemsMore: { type: 'integer', minimum: 0, description: `How many problems there are past the first ${MAX_PROBLEMS}: graph list-misfits on the concept gives every one` },
    problem: { type: 'string', nullable: true, description: "Why fits is null: the concept has no JSON schema to judge by, the node's JSON isn't there or can't be read, or the node went while it was read; null otherwise" },
  },
};

const FULL_ANSWER_KEYS = ['node', 'pov', 'fields', 'tags', 'tagsMore', 'concepts', 'conceptsMore', 'partOf', 'partOfMore', 'relationships', 'provenance', 'problems'];
const LEAN_ANSWER_KEYS = ['tapestryKey', 'name', 'kind', 'own', 'counts', 'memberOf', 'json', 'relationshipCounts', 'problemCodes'];

const SECTIONS_ARRAY_SCHEMA = {
  type: 'array',
  nullable: true,
  description: `For JSON too large to answer, each top-level section with its size in characters, by name, up to ${MAX_SECTIONS}; null otherwise`,
  items: { type: 'object', required: ['section', 'size', 'cut'], properties: { section: { type: 'string', description: `Its key, up to ${count(MAX_VALUE)} characters` }, size: { type: 'integer', minimum: 0 }, cut: { type: 'boolean', description: 'Whether its key was cut' } } },
};

const BY_TYPE_SCHEMA = {
  type: 'array',
  description: `Every relationship of the node counted by type and direction, tags and other authors' included, whatever the point of view, and those to or from a change entry or a node with no tapestryKey, which graph list-relationships never lists: the outgoing types first, then the incoming, each by type, up to ${MAX_TYPES} each way`,
  items: { type: 'object', required: ['type', 'direction', 'count'], properties: { type: { type: 'string' }, direction: { type: 'string', enum: ['out', 'in'] }, count: { type: 'integer', minimum: 1 } } },
};

const FULL_FIELDS_SCHEMA = {
  type: 'object',
  required: ['keptIn', 'json', 'letter', 'ownSections', 'cached', 'offloaded', 'problem', 'sections', 'sectionsMore'],
  description: 'Its JSON, as the writes read it',
  properties: {
    keptIn: { type: 'string', enum: ['json-tag', 'beside'], description: "json-tag: the instance's own node, whose sections are in its json tag; beside: another author's letter, or firmware's, whose sections this instance keeps beside it (tapestryOwnSections)" },
    json: { type: 'object', nullable: true, description: "The JSON the writes read: the letter's, with this instance's sections laid over for a node kept beside; {} for a node with no json tag; null when it can't be read or is too large" },
    letter: { type: 'object', nullable: true, description: "For a node kept beside, its author's JSON alone; null for a node kept in its json tag, or when it can't be read or is too large" },
    ownSections: { type: 'object', nullable: true, description: 'The sections this instance keeps beside the node, by key; {} for a node kept in its json tag; null when they can\'t be read or are too large' },
    cached: { type: 'boolean', description: 'Whether the derive step has cached its JSON (tapestryJsonUpdatedAt)' },
    offloaded: { type: 'boolean', description: 'Whether its json tag is an LMDB reference (lmdb:…), read through the store' },
    problem: { type: 'string', nullable: true, description: "Why json is null, in words; null when it isn't" },
    sections: SECTIONS_ARRAY_SCHEMA,
    sectionsMore: { type: 'boolean', description: 'Whether there are more sections than are listed' },
  },
};

const FULL_RELATIONSHIPS_SCHEMA = {
  type: 'object',
  required: ['byType', 'byTypeMore', 'out', 'in', 'more'],
  properties: {
    byType: BY_TYPE_SCHEMA,
    byTypeMore: { type: 'boolean', description: 'Whether it has more types, either way, than are listed: graph list-relationships with a type lists that type' },
    out: { type: 'array', items: R.RELATIONSHIP, description: `The first ${MAX_RELATIONSHIPS} relationships from it that the point of view keeps, tags left out: graph list-relationships --direction out's first page` },
    in: { type: 'array', items: R.RELATIONSHIP, description: `The first ${MAX_RELATIONSHIPS} to it, as graph list-relationships --direction in lists them` },
    more: {
      type: 'object',
      required: ['out', 'in'],
      description: 'Whether there are more each way than are listed: graph list-relationships pages them all',
      properties: { out: { type: 'boolean' }, in: { type: 'boolean' } },
    },
  },
};

module.exports = {
  group: 'graph',
  name: 'describe-node',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'One node in one answer: its fields, tags, concepts, relationships, where it came from and where it was sent',
  description: [
    "Describes one node (`node`): its tapestryKey, or a ref graph resolve reads (a name, a slug, an address or an event id). A name two nodes share is refused ambiguous-ref with the candidates; pass the tapestryKey of the one meant. Nothing guesses. A tag's key describes its tag node; a change entry's key is refused, and graph history reads change entries.",
    `The answer holds: the node's facts, its kind, its labels and whether the point of view counts it; its JSON as the writes read it, with the letter's JSON and this instance's sections apart for a node whose sections are kept beside its author's letter; its tags other than json (${MAX_TAGS} listed); the concepts whose class thread reaches it (${MAX_CONCEPTS} listed); the concepts it is part of the structure of, as their header, superset, set, property or core node (${MAX_PART_OF} listed); its relationships counted by type each way, whatever the point of view (${MAX_TYPES} types each way), and the first ${MAX_RELATIONSHIPS} each way that the point of view keeps, tags left out, as graph list-relationships lists them; and where it came from and where it was sent: its author, its letter, the firmware record it carries, the relays export nostr sent its letter to, and the newest ${MAX_CHANGES} change entries that name it.`,
    `Each concept listed says whether the node fits it now (\`fits\`), judged as graph list-misfits judges the concept's elements, so the two agree: the node's JSON as the writes read it (with this instance's sections laid over a letter kept beside), never the derived cache; the rules element-fits-schema (problems only about graphContext set aside, and, for word, those of the allowed list of wordTypes an install by the old route leaves in its schema) and enumerated-value-allowed (from the owner's point of view, whatever pov is). A node is an instance of every concept whose class thread reaches it, so after graph link-set brings it into a concept it must fit that concept's schema too, in its own section. When it doesn't fit, \`problems\` gives the first ${MAX_PROBLEMS}, each the field and what is wrong, and \`problemsMore\` counts the rest; each path and message is cut at ${count(MAX_VALUE)} characters. graph list-misfits on the concept lists every problem whole, and graph add-to-concept gives a node a section it lacks. A node the point of view leaves out is judged all the same, and graph list-misfits names it only with pov=everyone. JSON too large for fields to answer is judged whole. \`fits\` is null, with \`problem\` saying why, when the concept has no JSON schema to judge by or the node's JSON isn't there or can't be read; the read refuses nothing for it.`,
    "Read from a point of view: the owner's by default, or everyone's (`pov=everyone`). The node itself is described whoever wrote it, and node.counts says whether the point of view counts it; the point of view decides which relationships are listed. The counts by type count every relationship, whatever the point of view.",
    `What is wrong with the node, or worth knowing before writing to it, comes back in problems, each { code, message }: ${Object.entries(PROBLEMS).map(([c, w]) => `${c}, ${w}`).join('; ')}.`,
    'Pass `view=lean` for a smaller answer holding `tapestryKey`, `name`, `kind`, `own` (whether it is the instance\'s own, as `node.own` says in the full view), `counts` (honouring `pov`), `memberOf` (concepts reaching it, each `{ tapestryKey, name }`), `json` (the node JSON as writes read it, or null with `jsonProblem` and `sections` when unreadable or too large), `relationshipCounts` (counted by type and direction), and `problemCodes` (warning codes from `problems`). The lean view leaves out whether the node fits each concept (`fits`): graph check-node judges one node against its concepts, and graph list-misfits a concept\'s elements. `view=full` is the default. graph list-relationships pages every relationship; graph history pages every change entry that names the node; graph walk goes further out.',
  ].join('\n\n'),
  inputs: {
    node: { ...RS.refInput('The node: its tapestryKey, or a name, slug, address or event id that names one node'), required: true },
    pov: R.POV_INPUT,
    view: R.VIEW_INPUT,
  },
  result: {
    description: 'The node, its fields, tags (`tags`), concepts (`concepts`), the concepts whose structure it is part of (`partOf`), its relationships and provenance, with what is wrong with it in `problems`; with `view=lean`, returns `tapestryKey`, `name`, `kind`, `own`, `counts`, `memberOf`, `json` (with `jsonProblem`/`sections` when null), `relationshipCounts`, and `problemCodes`',
    schema: {
      type: 'object',
      oneOf: [
        { required: FULL_ANSWER_KEYS, not: { required: ['json'] } },
        { required: LEAN_ANSWER_KEYS, not: { required: ['node'] } },
      ],
      properties: {
        tapestryKey: { type: 'string', description: "In view=lean, the node's tapestryKey" },
        name: { type: 'string', nullable: true, description: "In view=lean, the node's name" },
        kind: { type: 'string', enum: ['concept', 'superset', 'set', 'node'], description: "In view=lean, the node's kind" },
        own: { type: 'boolean', description: "In view=lean, whether it is the instance's own, as node.own says in the full view" },
        counts: { type: 'boolean', description: 'In view=lean, whether the point of view counts the node' },
        memberOf: {
          type: 'array',
          description: `In view=lean, the concepts whose class thread reaches the node, by name, up to ${MAX_CONCEPTS}`,
          items: { type: 'object', required: ['tapestryKey', 'name'], properties: { tapestryKey: { type: 'string' }, name: { type: 'string', nullable: true } } },
        },
        memberOfMore: { type: 'boolean', description: 'In view=lean, present when more concepts reach the node than are listed in memberOf' },
        json: { type: 'object', nullable: true, description: 'In view=lean, the node JSON as the writes read it, or null when unreadable or too large' },
        jsonProblem: { type: 'string', description: 'In view=lean, present only when json is null, naming why JSON could not be answered' },
        sections: SECTIONS_ARRAY_SCHEMA,
        sectionsMore: { type: 'boolean', description: 'In view=lean, present when sections is capped' },
        relationshipCounts: BY_TYPE_SCHEMA,
        relationshipCountsMore: { type: 'boolean', description: 'In view=lean, present when relationship types exceed MAX_TYPES in either direction' },
        problemCodes: {
          type: 'array',
          description: 'In view=lean, what is wrong with the node or worth knowing before writing to it, as codes from problems (each once; empty when sound)',
          items: { type: 'string', enum: Object.keys(PROBLEMS) },
        },
        node: {
          type: 'object',
          required: [...FACTS.required, 'kind', 'labels', 'labelsMore', 'hasLetter', 'person', 'placeholder', 'firmware', 'counts'],
          properties: {
            ...FACTS.properties,
            kind: { type: 'string', enum: ['concept', 'superset', 'set', 'node'], description: 'A concept header, a superset, a set (each with an address), or another node' },
            labels: { type: 'array', items: { type: 'string' }, description: `Its labels, sorted, up to ${MAX_LABELS}` },
            labelsMore: { type: 'boolean', description: 'Whether it has more labels than are listed' },
            hasLetter: { type: 'boolean', description: 'Whether it holds a signed event: an id, and it is no placeholder' },
            person: { type: 'boolean', description: 'Whether it is a NostrUser, which stands for a person' },
            placeholder: { type: 'boolean', description: "Whether it is a bare NostrEvent with no created_at, name, text or tags, made for an event this graph doesn't hold" },
            firmware: { type: 'boolean', description: "Whether it is one of firmware's own nodes, which a firmware reinstall writes: a node the installed-firmware list names (a firmware concept's header, a node at an address firmware's install definition lists, or a node firmware installed for a link between its sets), or the installed-firmware record itself" },
            counts: { type: 'boolean', description: 'Whether the point of view counts it: its author is none, the instance\'s own, or scored above the cutoff' },
          },
        },
        pov: R.POV,
        fields: FULL_FIELDS_SCHEMA,
        tags: {
          type: 'array',
          description: `Its tags other than json, by type, then by their values, up to ${MAX_TAGS}`,
          items: {
            type: 'object',
            required: ['tapestryKey', 'type', 'values', 'cut'],
            properties: {
              tapestryKey: { type: 'string', nullable: true, description: "The tag node's tapestryKey" },
              type: { type: 'string', description: `Its type: the first entry of the tag, up to ${count(MAX_VALUE)} characters` },
              values: { type: 'array', items: { type: 'string', nullable: true }, description: `Its values: the rest of the tag, up to four after the first, the trailing ones it lacks left off; each up to ${count(MAX_VALUE)} characters` },
              cut: { type: 'boolean', description: 'Whether its type or a value was cut: graph list-relationships of the node, type HAS_TAG, names the tag node, whose values it gives whole' },
            },
          },
        },
        tagsMore: { type: 'boolean', description: 'Whether it has more tags than are listed: graph list-relationships with type HAS_TAG lists every tag node' },
        concepts: { type: 'array', items: CONCEPT_ENTRY, description: `The concepts whose class thread reaches it, by name, up to ${MAX_CONCEPTS}, each with whether the node fits it` },
        conceptsMore: { type: 'boolean', description: 'Whether more concepts reach it than are listed: graph walk from it by HAS_ELEMENT, IS_A_SUPERSET_OF and IS_THE_CONCEPT_FOR, direction in, reaches them' },
        partOf: {
          type: 'array',
          description: `The concepts whose structure it is part of, up to ${MAX_PART_OF}: as their header; as a superset or set their class thread reaches; as a property in their property tree; or as a core node, by the wiring type from it to their header`,
          items: {
            type: 'object',
            required: ['concept', 'name', 'as'],
            properties: {
              concept: { type: 'string', description: "The concept header's tapestryKey" },
              name: { type: 'string', nullable: true, description: "The concept's singular name" },
              as: { type: 'string', enum: PART_AS, description: 'What the node is to it' },
            },
          },
        },
        partOfMore: { type: 'boolean', description: 'Whether it is part of more than are listed: graph list-relationships of the node, direction out, gives its wiring, and graph walk its class threads' },
        relationships: FULL_RELATIONSHIPS_SCHEMA,
        provenance: {
          type: 'object',
          required: ['author', 'own', 'origin', 'letter', 'cameFrom', 'installed', 'sent', 'changes'],
          properties: {
            author: { type: 'string', nullable: true, description: "Its author's hex pubkey; null when it records none" },
            own: { type: 'boolean', description: "Whether it is the instance's own" },
            origin: { type: 'string', enum: ORIGINS, description: "Where it came from, in one word, from its labels, its address and its install record: person (a NostrUser), placeholder, firmware (one of firmware's own nodes, which the installed-firmware list names by its address) or the installed-firmware record itself, imported (any other NostrEvent: it holds an event that came in as one, from the nostr import, or by a node made here being adopted when an event at its address came in; the label alone doesn't say which, and own, letter and sent say whose it is and whether this instance signed and sent it), tag (part of a letter), made-here (anything else)" },
            letter: {
              type: 'object',
              nullable: true,
              required: ['id', 'kind', 'created_at', 'address'],
              description: "The event it holds; null when it holds none, or when its id isn't text",
              properties: { id: { type: 'string' }, kind: { type: 'integer', nullable: true }, created_at: { type: 'integer', nullable: true }, address: { type: 'string', nullable: true } },
            },
            cameFrom: { type: 'object', nullable: true, description: `For a node lifecycle seed-firmware installed, the firmware file it came from; null for others, and when it is over ${count(MAX_RECORD)} characters or isn't JSON of an object (record-too-large)` },
            installed: { type: 'object', nullable: true, description: `For a node lifecycle seed-firmware installed, what it installed: its digest and parts; null for others, and as cameFrom when it can't be answered` },
            sent: {
              type: 'object',
              nullable: true,
              required: ['to', 'toMore', 'ids', 'idsMore'],
              description: "Where export nostr sent its letters, from the node's sentTo and sentIds; null when it holds neither. A letter no relay took leaves its id with to empty",
              properties: {
                to: { type: 'array', items: { type: 'string' }, description: `The relays that hold its current letter: own (this instance's relay), then each by URL, up to ${MAX_SENT_TO}` },
                toMore: { type: 'boolean' },
                ids: { type: 'array', items: { type: 'string' }, description: `The ids of the letters export signed for it, the latest last, up to the newest ${MAX_SENT_IDS}` },
                idsMore: { type: 'boolean' },
              },
            },
            changes: {
              type: 'object',
              required: ['entries', 'more'],
              properties: {
                entries: {
                  type: 'array',
                  description: `The newest ${MAX_CHANGES} change entries that name it, newest first, each with what it did to this node`,
                  items: {
                    type: 'object',
                    required: ['id', 'at', 'by', 'operation', 'did', 'didMore'],
                    properties: {
                      id: ENTRY.properties.id,
                      at: ENTRY.properties.at,
                      by: ENTRY.properties.by,
                      operation: ENTRY.properties.operation,
                      did: {
                        type: 'array',
                        description: `The entry's changes that name this node, by kind, each with how many, in the order the entry holds them, up to ${MAX_DID}`,
                        items: { type: 'object', required: ['change', 'count'], properties: { change: { type: 'string' }, count: { type: 'integer', minimum: 1 } } },
                      },
                      didMore: { type: 'boolean', description: 'Whether it holds more kinds of change to the node than are listed: graph history gives the entry whole' },
                    },
                  },
                },
                more: { type: 'boolean', description: 'Whether more entries name it: graph history with node pages them all' },
              },
            },
          },
        },
        problems: {
          type: 'array',
          description: 'What is wrong with the node, or worth knowing before writing to it, each code once; empty when there is nothing',
          items: { type: 'object', required: ['code', 'message'], properties: { code: { type: 'string', enum: Object.keys(PROBLEMS) }, message: { type: 'string' } } },
        },
      },
    },
  },
  refusals: [RS.BAD_REF, RS.UNKNOWN_REF, RS.AMBIGUOUS_REF, UNKNOWN_NODE, R.UNKNOWN_POV],
  // The caps, read through the declaration at each call, so a suite can shrink them.
  MAX_JSON,
  MAX_LABELS,
  MAX_SECTIONS,
  MAX_TAGS,
  MAX_CONCEPTS,
  MAX_PROBLEMS,
  MAX_PART_OF,
  MAX_TYPES,
  MAX_RELATIONSHIPS,
  MAX_CHANGES,
  MAX_DID,
  MAX_SENT_TO,
  MAX_SENT_IDS,
  MAX_TAG_OF,
  MAX_VALUE,
  MAX_RECORD,

  async run(inputs) {
    const D = module.exports;
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const key = await RS.refOf(read, {
      input: 'node',
      ref: inputs.node,
      kind: 'node',
      pov,
      tags: true,
      absent: (k) => refusal(UNKNOWN_NODE.code, unknownNode(k), { input: 'node' }),
    });
    if ((inputs.view || 'full') === 'lean') return describeLean(read, key, pov, D);
    return describe(read, key, pov, D);
  },
};

const unknownNode = (k) => `No node of this graph has the tapestryKey ${k}, which node names. A change entry is no node: graph history reads change entries, with node to find those that name a node. Pass a node's tapestryKey, or a name, slug, address or event id that names one node; graph resolve lists what a ref names.`;
const nodeGone = (k) => refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${k}; it went while it was read.`, { input: 'node' });

async function readCounts(read, key, pov) {
  const [t] = await read(`MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange
     ${R.trust('n')}
     RETURN counts`, { key, ...R.trustParams(pov) });
  return !!(t && t.counts === true);
}

// ── the answer ──

/** DN0: the node read whole, its kind's labels, and the properties provenance reads, each converted by the driver. */
const DN0 = `MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange
  RETURN n, n:ConceptHeader OR n:ListHeader AS isHeader, n:Superset AS isSuperset, n:Set AS isSet,
         n.id AS id, n.kind AS kind, n.created_at AS createdAt, n.sentTo AS sentTo, n.sentIds AS sentIds,
         n.cameFrom AS cameFrom, n.installed AS installed`;

/** The lean answer (view=lean): distinct keys with pov honoured, concept memberships, JSON, counts by type, and warning codes. */
async function describeLean(read, key, pov, D) {
  const N = require('./_nodes');
  const codes = [];
  const report = (code) => codes.push(code);

  const [row] = await read(DN0, { key });
  if (!row || !isObject(row.n)) throw nodeGone(key);
  const tagCount = require('../export/_scope').isBarePlaceholder(row.n) ? await N.tagCountOf(read, key) : undefined;
  const facts = N.factsOf(key, row.n, tagCount);
  const label = N.labelOf(facts);
  const tag = facts.labels.includes('NostrEventTag');
  const kind = RS.kindOf({ isHeader: row.isHeader === true, isSuperset: row.isSuperset === true, isSet: row.isSet === true, address: facts.uuid });
  const counts = await readCounts(read, key, pov);

  const { fields } = await fieldsPart(read, key, facts, label, report, D);
  const concepts = await conceptsList(read, key, D);
  if (facts.labels.includes('Property')) {
    const trees = await require('./_properties').conceptsOfProperty(read, key);
    if (trees.length > 1) report('tangled-tree');
  }
  if (recordOf(row.cameFrom, D).bad || recordOf(row.installed, D).bad) report('record-too-large');
  const { byType, byTypeMore } = await relationshipsByType(read, key, D);

  if (tag) report('tag-node');
  else if (!concepts.counted) report('no-concept');
  if (!counts) report('not-counted');
  if (facts.person) report('person-node');
  if (facts.placeholder) report('placeholder-node');
  if (facts.own && !facts.hasLetter && !facts.person && !facts.placeholder && !tag) report('no-letter');

  const out = {
    tapestryKey: key,
    name: facts.name,
    kind,
    own: facts.own,
    counts,
    memberOf: concepts.listed,
    json: fields.json,
    relationshipCounts: byType,
    problemCodes: [...new Set(codes)],
  };
  if (concepts.more) out.memberOfMore = true;
  if (byTypeMore) out.relationshipCountsMore = true;
  if (fields.problem !== null) out.jsonProblem = fields.problem;
  if (fields.sections !== null) {
    out.sections = fields.sections;
    if (fields.sectionsMore) out.sectionsMore = true;
  }
  return out;
}

/** The whole answer for the node keyed `key`, from the point of view `pov`, with the caps of `D`. */
async function describe(read, key, pov, D) {
  const N = require('./_nodes');
  const K = require('./_concepts');
  const problems = [];
  const report = (code, message) => problems.push({ code, message });

  const [row] = await read(DN0, { key });
  if (!row || !isObject(row.n)) throw nodeGone(key);
  const tagCount = require('../export/_scope').isBarePlaceholder(row.n) ? await N.tagCountOf(read, key) : undefined;
  const facts = N.factsOf(key, row.n, tagCount);
  const label = N.labelOf(facts);
  const tag = facts.labels.includes('NostrEventTag');
  const kind = RS.kindOf({ isHeader: row.isHeader === true, isSuperset: row.isSuperset === true, isSet: row.isSet === true, address: facts.uuid });
  const five = R.nodeOf({ tapestryKey: key, name: facts.name, address: facts.uuid, author: facts.author }, pov.own);
  const counts = await readCounts(read, key, pov);
  const labels = [...facts.labels].sort(byKey);

  const { fields, tags, letterTags } = await fieldsPart(read, key, facts, label, report, D);
  // A set link's node is firmware's when the installed-firmware list names it (ADR graph-operations-first-slice/0110).
  const firmware = K.isFirmwareOwn({ address: facts.uuid, author: facts.author, cameFrom: row.cameFrom, installed: row.installed, relationshipLetter: row.isSet !== true && letterTags });
  const concepts = await conceptsPart(read, key, D);
  const partOf = await partOfPart(read, key, kind, facts, label, report, D);
  const relationships = await relationshipsPart(read, key, pov, D);
  const provenance = await provenancePart(read, key, row, facts, five, firmware, tag, label, report, D);

  // The reports of the node itself, after those of its parts.
  if (tag) {
    const owners = await read(`MATCH (t:TapestryNode {tapestryKey: $key})<-[:HAS_TAG]-(n)
       RETURN ${R.nodeColumns('n')}
       ORDER BY tapestryKey
       LIMIT ${D.MAX_TAG_OF + 1}`, { key });
    const named = owners.slice(0, D.MAX_TAG_OF).map((o) => (o.name ? `${o.tapestryKey} ("${o.name}")` : o.tapestryKey));
    const more = owners.length > D.MAX_TAG_OF ? `${named.length ? ', and more' : 'more nodes than are named here'} (graph list-relationships of it, direction in, lists them)` : '';
    report('tag-node', owners.length
      ? `${label} is a tag (NostrEventTag), part of the letter of ${named.join(', ')}${more}. A tag records no author and is no element of any concept; graph describe-node of that node gives its tags.`
      : `${label} is a tag (NostrEventTag) that no node has (no HAS_TAG runs to it). A tag records no author and is no element of any concept.`);
  } else if (!concepts.counted) {
    report('no-concept', `${label} is an element of no concept but word: no other concept's class thread reaches it. The rule node-has-a-concept names it; graph add-to-concept gives it one.`);
  }
  if (!counts) report('not-counted', `${label}'s author, ${facts.author}, isn't counted from the ${pov.name === 'owner' ? "owner's" : pov.name} point of view: the web of trust scores it at or below the cutoff, or not at all. It is described all the same; reads from this point of view leave it out.`);
  if (facts.person) report('person-node', `${label} is a NostrUser: it stands for a person, as the web of trust reads one. Its name and its own JSON stay as the import made them; this instance's sections can be kept beside it (graph add-to-concept, graph update-node).`);
  if (facts.placeholder) report('placeholder-node', `${label} is a placeholder: a bare NostrEvent with no created_at, name, text or tags, which the import made for an event this graph doesn't hold. Its name and its own JSON stay as the import made them until that event is imported, which fills it in; this instance's sections can be kept beside it (graph add-to-concept, graph update-node).`);
  if (facts.own && !facts.hasLetter && !facts.person && !facts.placeholder && !tag) report('no-letter', `${label} is the instance's own and holds no event yet: provenance.letter is null. export nostr signs its first letter.`);

  return {
    node: {
      ...five,
      kind,
      labels: labels.slice(0, D.MAX_LABELS),
      labelsMore: labels.length > D.MAX_LABELS,
      hasLetter: facts.hasLetter,
      person: facts.person,
      placeholder: facts.placeholder,
      firmware,
      counts,
    },
    pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
    fields,
    tags: tags.list,
    tagsMore: tags.more,
    concepts: concepts.list,
    conceptsMore: concepts.more,
    partOf: partOf.list,
    partOfMore: partOf.more,
    relationships,
    provenance,
    problems: [...new Map(problems.map((p) => [p.code, p])).values()],
  };
}

/**
 * The node's JSON and its tags, read as the writes read them (_memberships.js's readNode, keptIn and jsonRead), refusing
 * nothing: what can't be read is fields.problem and a report (Decision 2). → { fields, tags: { list, more }, letterTags },
 * letterTags whether the node holds each of _concepts.js's LETTER_TAGS, read from all its tags
 */
async function fieldsPart(read, key, facts, label, report, D) {
  const M = require('./_memberships');
  const { row, tags } = await M.readNode(read, key, { values: true });
  const kept = M.keptIn(facts);
  const { LETTER_TAGS } = require('./_concepts');
  const letterTags = LETTER_TAGS.every((t) => tags.some((x) => x.type === t));
  const got = M.jsonRead(row, tags, kept, { letter: true });
  const offloaded = got.jsonTags.some((x) => typeof x.value === 'string' && x.value.startsWith('lmdb:'));
  const others = tags.filter((x) => x.type !== 'json')
    .map((x) => {
      const type = String(x.type);
      const values = (x.values || [x.value]).map((v) => (v === null || v === undefined ? null : String(v)));
      const cut = type.length > D.MAX_VALUE || values.some((v) => v !== null && v.length > D.MAX_VALUE);
      return { tapestryKey: text(x.key), type: type.slice(0, D.MAX_VALUE), values: values.map((v) => (v === null ? null : v.slice(0, D.MAX_VALUE))), cut };
    })
    .sort((a, b) => byKey(a.type, b.type) || byKey(JSON.stringify(a.values), JSON.stringify(b.values)) || byKey(a.tapestryKey || '', b.tapestryKey || ''));
  const listed = { list: others.slice(0, D.MAX_TAGS), more: others.length > D.MAX_TAGS };
  const out = { keptIn: kept, json: null, letter: null, ownSections: null, cached: got.cached, offloaded, problem: null, sections: null, sectionsMore: false };
  if (got.why) {
    out.problem = `${label}'s JSON can't be read: ${got.why}`;
    report('unreadable-json', `${out.problem}. fields.json is null; every write that reads the node's JSON refuses it (unreadable-json) until that is mended.`);
    return { fields: out, tags: listed, letterTags };
  }
  const size = Math.max(sizeOf(got.view), kept === 'beside' ? sizeOf(got.base) : 0);
  if (size > D.MAX_JSON) {
    const sections = Object.keys(got.view).sort(byKey).map((section) => ({ section: section.slice(0, D.MAX_VALUE), size: sizeOf(got.view[section]), cut: section.length > D.MAX_VALUE }));
    out.problem = `${label}'s JSON is ${count(size)} characters, over the ${count(D.MAX_JSON)} a describe answers`;
    out.sections = sections.slice(0, D.MAX_SECTIONS);
    out.sectionsMore = sections.length > D.MAX_SECTIONS;
    report('json-too-large', `${out.problem}. fields.json is null; fields.sections gives each top-level section with its size.`);
    return { fields: out, tags: listed, letterTags };
  }
  out.json = got.view;
  out.letter = kept === 'beside' ? got.base : null;
  out.ownSections = kept === 'beside' ? got.own : {};
  return { fields: out, tags: listed, letterTags };
}

/** The concepts whose class thread reaches the node (_walk.js's conceptsOf, Decision 4) → { listed, more, counted }. */
async function conceptsList(read, key, D) {
  const { conceptsOf } = require('./_walk');
  const { RESERVED_KEYS } = require('./_elements');
  const K = require('./_concepts');
  const all = (await conceptsOf(read, [key])).get(key) || [];
  const listed = all.slice(0, D.MAX_CONCEPTS);
  // Whether a concept the rule node-has-a-concept counts reaches it: one keyed other than word and graphContext.
  let counted = all.length > listed.length;
  if (!counted && listed.length) {
    const oKeys = new Map((await K.headersByKey(read, listed.map((c) => c.tapestryKey))).map((h) => [h.key, h.oKey]));
    counted = listed.some((c) => !RESERVED_KEYS.includes(oKeys.get(c.tapestryKey)));
  }
  return { listed, more: all.length > listed.length, counted };
}

/**
 * The concepts whose class thread reaches the node, each with whether the node fits it, judged by _misfits.js's
 * judgePairs as graph list-misfits judges (ADR graph-operations-first-slice/0077) → { list, more, counted }.
 */
async function conceptsPart(read, key, D) {
  const { listed, more, counted } = await conceptsList(read, key, D);
  const judged = listed.length ? await require('./_misfits').judgePairs(read, listed.map((c) => ({ row: { tapestryKey: key }, concept: c.tapestryKey }))) : [];
  const list = listed.map((c, i) => ({ ...c, ...verdictOf(judged[i], D) }));
  return { list, more, counted };
}

/** One judgePairs entry as a concept's verdict: { fits, problems, problemsMore, problem } (ADR 0077 Decision 2). */
function verdictOf(e, D) {
  if (e.gone) return { fits: null, problems: [], problemsMore: 0, problem: 'The node went while it was read, so it was not judged.' };
  if (e.outcome === null) return { fits: true, problems: [], problemsMore: 0, problem: null };
  if (e.outcome !== 'misfit') return { fits: null, problems: [], problemsMore: 0, problem: e.problem };
  const all = e.findings.flatMap((f) => f.problems.map((p) => ({ path: p.path, message: p.message })));
  // What one problem holds is cut, as the read cuts a tag's value (ADR 0066 review finding 2): an enum's every value
  // can be in a message, and a key can be any length. graph list-misfits gives them whole.
  const cut = (x) => String(x).slice(0, D.MAX_VALUE);
  const shown = all.slice(0, D.MAX_PROBLEMS).map((p) => ({ path: cut(p.path), message: cut(p.message) }));
  return { fits: false, problems: shown, problemsMore: Math.max(0, all.length - D.MAX_PROBLEMS), problem: null };
}

/**
 * The concepts whose structure the node is part of (Decision 6): the concept it heads; those whose class thread reaches
 * it, for a superset or a set (_elements.js's conceptsReaching); those whose tree holds it, for a property
 * (_properties.js's conceptsOfProperty, tangled-tree reported for two); and those it is a core node of, by the wiring
 * type from it to their header (DN2). → { list, more }
 */
async function partOfPart(read, key, kind, facts, label, report, D) {
  const K = require('./_concepts');
  const EL = require('./_elements');
  const P = require('./_properties');
  const parts = [];
  let more = false;
  if (kind === 'concept') parts.push({ concept: key, as: 'conceptHeader' });
  if (kind === 'superset' || kind === 'set') {
    const reaching = [...new Set((await EL.conceptsReaching(read, key)).map((c) => c.concept))].sort(byKey);
    more = more || reaching.length > D.MAX_PART_OF;
    for (const c of reaching.slice(0, D.MAX_PART_OF)) parts.push({ concept: c, as: kind });
  }
  if (facts.labels.includes('Property')) {
    const trees = await P.conceptsOfProperty(read, key);
    if (trees.length > 1) report('tangled-tree', `${label} hangs in the property trees of ${count(trees.length)} concepts (${trees.slice(0, D.MAX_PART_OF).join(', ')}${trees.length > D.MAX_PART_OF ? ', …' : ''}), where a property node is one concept's. The property writes refuse those concepts (tangled-tree) until it hangs in one.`);
    more = more || trees.length > D.MAX_PART_OF;
    for (const c of trees.slice(0, D.MAX_PART_OF)) parts.push({ concept: c, as: 'property' });
  }
  const R2 = roles();
  const wired = await read(`MATCH ${L.coreUp(Object.keys(R2), { c: 'n:TapestryNode {tapestryKey: $key}' })}
     WHERE (h:ConceptHeader OR h:ListHeader) AND ${L.isCore()}
     RETURN DISTINCT type(r) AS type, h.tapestryKey AS concept
     ORDER BY concept, type
     LIMIT ${D.MAX_PART_OF + 1}`, { key });
  more = more || wired.length > D.MAX_PART_OF;
  for (const w of wired.slice(0, D.MAX_PART_OF)) if (typeof w.concept === 'string' && R2[w.type]) parts.push({ concept: w.concept, as: R2[w.type] });
  const seen = new Set();
  const unique = parts.filter((p) => { const id = `${p.concept} ${p.as}`; if (seen.has(id)) return false; seen.add(id); return true; });
  const list = unique.slice(0, D.MAX_PART_OF);
  more = more || unique.length > list.length;
  const keys = [...new Set(list.map((p) => p.concept))];
  const names = new Map(keys.length ? (await K.headersByKey(read, keys)).map((h) => [h.key, h.names.singular || h.name || null]) : []);
  return { list: list.map((p) => ({ concept: p.concept, name: names.get(p.concept) || null, as: p.as })), more };
}

/** DN1: count every relationship of the node by type and direction, whatever the point of view. */
async function relationshipsByType(read, key, D) {
  const byType = [];
  let byTypeMore = false;
  for (const d of ['out', 'in']) {
    const arrow = d === 'out' ? '-[r]->(m)' : '<-[r]-(m)';
    const rows = await read(`MATCH (x:TapestryNode {tapestryKey: $key})${arrow}
       RETURN type(r) AS type, count(r) AS n
       ORDER BY type
       LIMIT ${D.MAX_TYPES + 1}`, { key });
    byTypeMore = byTypeMore || rows.length > D.MAX_TYPES;
    for (const r of rows.slice(0, D.MAX_TYPES)) byType.push({ type: r.type, direction: d, count: asCount(r.n) });
  }
  return { byType, byTypeMore };
}

/**
 * The node's relationships (Decision 5): DN1 counts them by type each way, whatever the point of view, reading no node
 * at the other end; and the first MAX_RELATIONSHIPS each way are _relationships.js's page statement, graph
 * list-relationships' first page with --direction out, and with --direction in.
 */
async function relationshipsPart(read, key, pov, D) {
  const { pageStatement } = require('./_relationships');
  const { byType, byTypeMore } = await relationshipsByType(read, key, D);
  const page = {};
  const more = {};
  for (const d of ['out', 'in']) {
    const rows = await read(pageStatement(d, null, D.MAX_RELATIONSHIPS + 1), {
      key, loops: true, tags: false, ...R.trustParams(pov), afterType: null, afterKey: null, afterRid: null,
    });
    page[d] = rows.slice(0, D.MAX_RELATIONSHIPS).map((row) => R.relationshipOf(row, { key, direction: d, own: pov.own }));
    more[d] = rows.length > D.MAX_RELATIONSHIPS;
  }
  return { byType, byTypeMore, out: page.out, in: page.in, more };
}

/**
 * A firmware record property as seed-firmware writes it, JSON text of an object (Neo4j holds no maps) → { value, bad }:
 * the object, or null; bad when it is there but over MAX_RECORD characters or not JSON of an object. lifecycle/_seed.js
 * reads the two together and drops both when installed is malformed; this answers each as it is.
 */
function recordOf(v, D) {
  if (v === null || v === undefined) return { value: null, bad: false };
  if (typeof v !== 'string' || v.length > D.MAX_RECORD) return { value: null, bad: true };
  try { const o = JSON.parse(v); return isObject(o) ? { value: o, bad: false } : { value: null, bad: true }; } catch { return { value: null, bad: true }; }
}

/**
 * Where the node came from and where it was sent (Decision 7): DN0's columns, and the newest MAX_CHANGES change entries
 * that name it, read by changes.js's readHistory as graph history reads them, each trimmed to what it did to this node.
 */
async function provenancePart(read, key, row, facts, five, firmware, tag, label, report, D) {
  const { readHistory, keysOf } = require('../../changes');
  const origin = facts.person ? 'person' : facts.placeholder ? 'placeholder' : firmware ? 'firmware'
    : facts.labels.includes('NostrEvent') ? 'imported' : tag ? 'tag' : 'made-here';
  const id = text(row.id);
  const letter = facts.hasLetter && id ? { id, kind: num(row.kind), created_at: num(row.createdAt), address: facts.uuid } : null;
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
  const sentTo = list(row.sentTo);
  const sentIds = list(row.sentIds);
  const sent = sentTo.length || sentIds.length
    ? { to: sentTo.slice(0, D.MAX_SENT_TO), toMore: sentTo.length > D.MAX_SENT_TO, ids: sentIds.slice(-D.MAX_SENT_IDS), idsMore: sentIds.length > D.MAX_SENT_IDS }
    : null;
  const history = await readHistory(read, { node: key, limit: D.MAX_CHANGES });
  const entries = history.entries.map((e) => {
    const did = new Map();
    for (const c of e.changes) {
      if (!isObject(c) || typeof c.change !== 'string' || !keysOf([c]).includes(key)) continue;
      did.set(c.change, (did.get(c.change) || 0) + 1);
    }
    const all = [...did.entries()].map(([change, n]) => ({ change, count: n }));
    return { id: e.id, at: e.at, by: e.by, operation: e.operation, did: all.slice(0, D.MAX_DID), didMore: all.length > D.MAX_DID };
  });
  const cameFrom = recordOf(row.cameFrom, D);
  const installed = recordOf(row.installed, D);
  const bad = [cameFrom.bad && 'cameFrom', installed.bad && 'installed'].filter(Boolean);
  if (bad.length) report('record-too-large', `${label}'s firmware record (${bad.join(' and ')}) is over ${count(D.MAX_RECORD)} characters, or isn't JSON of an object, so provenance.${bad.join(' and provenance.')} ${bad.length > 1 ? 'are' : 'is'} null. A firmware reinstall writes the record again.`);
  return {
    author: five.author,
    own: five.own,
    origin,
    letter,
    cameFrom: cameFrom.value,
    installed: installed.value,
    sent,
    changes: { entries, more: history.cursor !== null },
  };
}

module.exports.PROBLEMS = PROBLEMS;
