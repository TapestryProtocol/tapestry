'use strict';
/**
 * graph describe-section — what graph update-node would do with a change to one concept's section of one node, and with
 * a new name, before any is sent (story tapestry-explorer-change #20, ADR tapestry-explorer-change/0020 Decision 3). The
 * Explorer's word page shows "Edit {name}'s fields" by it, and opens the edit form with the section it answers.
 *
 * It runs update-node's own checks, with its building blocks, in its order (update-node.js, steps 1 to 7):
 *   1 the assistant key (not-installed, refused); 3 the node (unknown-node, refused); 4 another operation looks after
 *   it (made-elsewhere), a new name on a node kept beside (its kind's code: person-node, placeholder-node,
 *   firmware-node, not-own-node; for `rename` only), one of firmware's set links (firmware-node), no concept but word
 *   (not-an-element); 6 the concept reserved (reserved-key), not one of the node's (not-its-concept); 7 its JSON that
 *   can't be read (unreadable-json), the section held only by the letter or firmware's file (its kind's code), no such
 *   section (no-section).
 * What a name or a value decides (bad-name, name-in-use, invalid-fields, value-not-allowed, no-schema) is left to the
 * save, and protected-concept is not predicted. test/operations/graph/describe-section.test.js's parity suite holds
 * the two orders to each other: a change to one without the other fails it.
 *
 * It writes nothing. It reads the graph, and the store only where update-node does: a json tag that is an lmdb:
 * reference is read through _fields.js's readJson, which resolves it from the store, so the two agree on
 * unreadable-json (a deviation from the ADR's "never the store", recorded in the story). The section it answers is
 * always the graph's copy, never the stored Tapestry JSON.
 *
 * firmwareEnumerated names the section's fields whose values firmware's form of an ENUMERATES link (into the concept's
 * JSON Schema node; _enumerations.js's schemaFieldsOf) makes another concept's elements. describe-concept's properties
 * give such a field no `enumerates`, so the edit could not tell it from free text; the Explorer shows it read-only (a
 * deviation recorded in the story, where the ADR asked describe-section to name such fields).
 */

const graph = require('../../graph');
const { refusal } = require('../../refusal');
const K = require('./_concepts');
const F = require('./_fields');
const X = require('./_elements');
const N = require('./_nodes');
const M = require('./_memberships');
const EN = require('./_enumerations');
const FS = require('./_firmwareSafety');

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const own = (o, k) => isObject(o) && Object.prototype.hasOwnProperty.call(o, k);

const NOT_INSTALLED = Object.freeze({ code: 'not-installed', status: 409, when: "The instance has no assistant key, so it can't tell its own nodes from another author's, or firmware's own" });
const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'A node that names no node of the graph (a change entry is not one)' });

const ANSWER = ['yes', 'made-elsewhere', 'firmware-node', 'firmware-record', 'not-own-node', 'person-node', 'placeholder-node', 'not-an-element', 'reserved-key', 'not-its-concept', 'unreadable-json', 'no-section'];

/** Whose a node is, as update-node's theirs() sorts it: person, placeholder, firmware, then another author. */
function whoseOf(facts, beside) {
  if (!beside) return 'own';
  if (facts.person) return 'person';
  if (facts.placeholder) return 'placeholder';
  if (X.firmwareElementOf(facts.uuid) || facts.own) return 'firmware';
  return 'author';
}
/** The code update-node refuses what stays theirs with, by whose. */
const KIND_CODE = Object.freeze({ person: 'person-node', placeholder: 'placeholder-node', firmware: 'firmware-node', author: 'not-own-node' });

module.exports = {
  group: 'graph',
  name: 'describe-section',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "Whether graph update-node would change one concept's section of a node, and its name, and the section as it stands",
  description: [
    "Answers, before any change is sent, what `graph update-node` would do with a change to the fields of the section of `concept` in the node `node`, and with a new name: `fields` and `rename` are each `yes`, or the code update-node would refuse with. It runs update-node's own checks in update-node's order: the installed-firmware record (`firmware-node` with firmware safety on, `firmware-record` with it off), `made-elsewhere`, a new name on a node kept beside (its kind's code), one of firmware's set links (`firmware-node`), `not-an-element`, `reserved-key`, `not-its-concept`, `unreadable-json`, a section only the author's letter or firmware's file holds (its kind's code: `not-own-node`, `firmware-node`, `person-node`, `placeholder-node`), and `no-section`. What a name or a value decides (`bad-name`, `name-in-use`, `invalid-fields`, `value-not-allowed`, `no-schema`) is left to the save, and so is `protected-concept`.",
    "`section` is the section as update-node merges into it: the json tag's for one of this instance's own nodes, or this instance's own section kept beside any other node; null when `fields` is not `yes`. It is the graph's copy, never the stored Tapestry JSON. `firmwareEnumerated` names its fields whose values firmware's form of an ENUMERATES link makes another concept's elements. `keptIn` says where the node's sections are kept, and `whose` whose the node is. Writes nothing.",
  ].join('\n\n'),
  inputs: {
    node: N.keyInput("The node's tapestryKey"),
    concept: N.keyInput("The tapestryKey of the concept whose section would change"),
  },
  result: {
    description: 'The node, the concept, where its sections are kept, whose it is, what update-node would do with a change to its fields and with a new name, and the section',
    schema: {
      type: 'object',
      required: ['node', 'concept', 'keptIn', 'whose', 'installedRecord', 'fields', 'rename', 'section', 'firmwareEnumerated'],
      properties: {
        node: {
          type: 'object',
          required: ['tapestryKey', 'name', 'address', 'author', 'own'],
          properties: {
            tapestryKey: { type: 'string', description: "The node's tapestryKey" },
            name: { type: 'string', nullable: true, description: "Its name as update-node reads it: its tapestryValue, else its name" },
            address: { type: 'string', nullable: true, description: 'Its address' },
            author: { type: 'string', nullable: true, description: 'The author it records, or null' },
            own: { type: 'boolean', description: "Whether it is one of this instance's own" },
          },
        },
        concept: {
          type: 'object',
          required: ['tapestryKey', 'name', 'key'],
          properties: {
            tapestryKey: { type: 'string', description: "The concept's tapestryKey" },
            name: { type: 'string', nullable: true, description: "The concept's name" },
            key: { type: 'string', nullable: true, description: "The concept's key: its section's name in an element's JSON" },
          },
        },
        keptIn: { type: 'string', nullable: true, enum: ['json-tag', 'beside', null], description: "Where the node's sections are kept: in its json tag (one of this instance's own), or beside it (any other node)" },
        whose: { type: 'string', enum: ['own', 'author', 'firmware', 'person', 'placeholder'], description: "Whose the node is" },
        installedRecord: { type: 'boolean', description: 'Whether the node is the installed-firmware record' },
        fields: { type: 'string', enum: ANSWER, description: "yes, or the code update-node would refuse a change to the section's fields with" },
        rename: { type: 'string', enum: ANSWER, description: 'yes, or the code update-node would refuse a new name with' },
        section: { type: 'object', nullable: true, additionalProperties: true, description: 'The section as update-node merges into it, or null when fields is not yes' },
        firmwareEnumerated: { type: 'array', items: { type: 'string' }, description: "The section's fields whose values firmware's form of an ENUMERATES link makes another concept's elements, which describe-concept's properties don't mark; empty when fields is not yes" },
      },
    },
  },
  refusals: [NOT_INSTALLED, UNKNOWN_NODE, F.UNKNOWN_CONCEPT],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const key = inputs.node;

    // 1. The assistant key.
    const ta = K.assistant();
    if (!ta) throw refusal(NOT_INSTALLED.code, `This instance has no assistant key, so it can't tell its own nodes from another author's, or firmware's own. ${K.NO_ASSISTANT_KEY}`);

    // 3. The node, and where its sections are kept.
    const facts = await N.whoseNode(read, key);
    if (!facts) throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${key}, which node names.`, { input: 'node' });
    const c = await F.conceptOf(read, inputs.concept);
    if (!c) throw refusal(F.UNKNOWN_CONCEPT.code, F.say.unknownConcept(inputs.concept), { input: 'concept' });
    const kept = M.keptIn(facts);
    const beside = kept === 'beside';
    const whose = whoseOf(facts, beside);
    // update-node's firmware lock follows the owner's firmware safety switch: with it off, firmware's element takes the
    // instance's own path for what the lock refused (ADR firmware-safety-switch/0002 § 4). whose and keptIn stay facts.
    const opened = whose === 'firmware' && !FS.firmwareLocked();

    // 4. Its concepts, and what kind of node it is.
    const conceptKeys = [...new Set((await F.conceptsOfNodes(read, [key])).map((r) => r.concept))].sort();
    const headers = conceptKeys.length ? await K.headersByKey(read, conceptKeys) : [];
    const byKey = new Map(headers.map((h) => [h.key, h]));
    const h = byKey.get(inputs.concept) || (await K.headersByKey(read, [inputs.concept]))[0] || null;
    const oKey = h && h.oKey ? h.oKey : c.oKey;
    const answer = (fields, rename, section = null, firmwareEnumerated = []) => ({
      node: { tapestryKey: key, name: facts.name || null, address: facts.uuid || null, author: facts.author || null, own: facts.own === true },
      concept: { tapestryKey: inputs.concept, name: (h && h.name) || c.name || null, key: oKey || null },
      keptIn: kept,
      whose,
      installedRecord: K.isInstalledRecord(facts.uuid),
      fields,
      rename,
      section: fields === 'yes' ? section : null,
      firmwareEnumerated: fields === 'yes' ? firmwareEnumerated : [],
    });

    const recordCode = FS.installedRecordCode(facts.uuid, 'firmware-node');
    if (recordCode) return answer(recordCode, recordCode);
    const elsewhere = X.changedElsewhere({ conceptUuids: headers.map((x) => x.uuid), labels: facts.labels, uuid: facts.uuid });
    if (elsewhere) return answer('made-elsewhere', 'made-elsewhere');
    // A new name on a node kept beside is refused by its kind before anything else is read.
    let rename = beside && !opened ? KIND_CODE[whose] : null;
    if (!opened && K.firmwareSetLinkOf(facts.uuid)) return answer('firmware-node', rename || 'firmware-node');
    const judged = conceptKeys.filter((x) => byKey.has(x) && !X.uncounted(byKey.get(x)));
    if (!judged.length) return answer('not-an-element', rename || 'not-an-element');

    // 6. The concept whose section changes.
    if (X.RESERVED_KEYS.includes(oKey)) return answer('reserved-key', rename || 'reserved-key');
    if (K.holdsNoWords(c.uuid)) return answer('made-elsewhere', rename || 'made-elsewhere');
    if (!judged.includes(inputs.concept)) return answer('not-its-concept', rename || 'not-its-concept');

    // 7. Its JSON, read as update-node reads it, and the section.
    let fields;
    let section = null;
    if (beside) {
      let got;
      try {
        got = await M.jsonOf(read, facts, 'beside');
      } catch (e) {
        if (e && e.code === 'unreadable-json') return answer('unreadable-json', rename || 'unreadable-json');
        throw e;
      }
      rename = rename || 'yes';
      if (own(got.own, oKey) && isObject(got.own[oKey])) { fields = 'yes'; section = got.own[oKey]; }
      else if (own(got.base, oKey) && isObject(got.base[oKey])) {
        fields = opened ? 'yes' : KIND_CODE[whose];
        if (opened) section = got.base[oKey];
      } else fields = 'no-section';
    } else {
      const { tags } = await M.readNode(read, key);
      const jsonTags = tags.filter((t) => t.type === 'json');
      const values = [...new Set(jsonTags.map((t) => t.value))];
      const got = values.length === 1 ? F.readJson(values[0]) : null;
      if (!got || got.problem || !isObject(got.json)) return answer('unreadable-json', 'unreadable-json');
      rename = 'yes';
      if (own(got.json, oKey) && isObject(got.json[oKey])) { fields = 'yes'; section = got.json[oKey]; }
      else fields = 'no-section';
    }
    // The fields firmware's form of the link fills in this section, by its destinationPath (<key>.<field>).
    const fixed = fields === 'yes'
      ? [...new Set((await EN.schemaFieldsOf(read, inputs.concept)).filter((x) => x.path.length === 2 && x.path[0] === oKey).map((x) => x.path[1]))].sort()
      : [];
    return answer(fields, rename, section, fixed);
  },
};
