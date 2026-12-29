'use strict';
/**
 * enumerated-value-allowed: each value of a field that an ENUMERATES ends at is tapestry:<tapestryKey>, naming an
 * element of the link's source concept that counts from the owner's point of view (story graph-operations-first-slice
 * #19, AC2 and AC3; ADR graph-operations-first-slice/0019 Decisions 6–8 and 13). Its entry in the rules document is
 * §10 of docs/GRAPH_RULES.md, and its two reads and its check are in src/operations/catalog/graph/_enumerations.js,
 * which graph enumerate's report on a concept's elements uses too.
 *
 * Its items are { concept, json }: the JSON a write is about to store, as rule 4's write form takes it. graph
 * create-element, update-node and add-to-concept run it in apply, right after rule 4, over the same items, once they
 * hold their locks (their guards' items are empty: the JSON comes from the graph). For each concept of the items, its
 * first read finds the concept's enumerated properties, each by its chain of IS_A_PROPERTY_OF through property nodes
 * to the concept's primary property; a concept with none costs that read alone. Its second read judges every
 * reference the items hold, all in one UNWIND: whether its key names a node, whether the source's class thread reaches
 * that node, and whether it counts from the owner's point of view (reads.js's trust test, ADR 0011). A list is judged
 * item by item; a null, as a field's value or as an item of a list, and a field left out, aren't judged. The allowed
 * values are the source's elements as they are
 * when a write is checked, so the rule takes no lock and keeps nothing (Decision 8).
 *
 * A property may name another format for its values (x-tapestry.valuesFrom in its own schema, ADR
 * graph-operations-first-slice/0136): each is then the text an element that counts holds there, with nothing standing in.
 *
 * It reads firmware's form of the link too (story graph-operations-first-slice #123, ADR
 * graph-operations-first-slice/0122 Decisions 1 to 3 and Amendment 1): an ENUMERATES from a source concept's superset
 * into the concept's JSON schema node, carrying sourcePath and destinationPath, as firmware install writes its own. A
 * second first read finds those links for each concept, so a concept neither form reaches costs two reads. The field is
 * the value at destinationPath, and a value is allowed when it is a string equal to one an element of the source gives
 * that counts from the owner's point of view: what the element's JSON holds at sourcePath, else its slug, then its
 * name. Each source a call needs is read once for all its items. The link into word.wordTypes isn't read: the rule
 * word-types-hold-concept-keys is in charge of it (Decision 3).
 */

const NAME = 'enumerated-value-allowed';

module.exports = {
  name: NAME,
  summary: "Each value of a field an ENUMERATES ends at is tapestry:<tapestryKey>, naming an element of the link's source concept that counts from the owner's point of view, or, where the property names a format (x-tapestry.valuesFrom), the text such an element holds there; at a field firmware's form of the link names by its destinationPath, a value an element of the source gives at the link's sourcePath, else its slug or name",
  refuses: true,
  refusals: [
    { code: 'value-not-allowed', status: 400, when: "The element's JSON holds, at a field a link makes enumerated, a value that isn't tapestry:<tapestryKey> of an element of the link's source concept from the owner's point of view: not a reference, a key that names no node, or a node the source doesn't hold, or doesn't hold from that point of view. Where the property names a format (x-tapestry.valuesFrom, such as rabbitBreed.slug), a value that isn't the text such an element holds there; the refusal then names the format and the values allowed now, the first 50. At a field firmware's form of the link names (an ENUMERATES from the source's superset into the concept's JSON schema node, its destinationPath the field), a value that isn't text equal to one an element of the source gives, at the link's sourcePath, else its slug, then its name, from the owner's point of view. The refusal names the field, each value and why, the source concept by name and key, and the way on: graph resolve, graph list-elements on the source, or graph create-element there; for firmware's form, the values allowed now, the first 50, and graph create-element or graph add-to-concept on the source" },
  ],

  async violations(items, read) {
    const list = Array.isArray(items) ? items.filter((i) => i && typeof i === 'object' && !Array.isArray(i) && typeof i.concept === 'string' && i.concept) : [];
    if (!list.length) return [];
    // Required here, not at load: the rules' loader opens nothing (ADR graph-operations-foundation/0004 Decision 4).
    const E = require('../catalog/graph/_enumerations');
    const R = require('../reads');
    const fields = new Map();
    const schemaFields = new Map();
    for (const concept of new Set(list.map((i) => i.concept))) {
      fields.set(concept, await E.enumeratedFieldsOf(read, concept));
      schemaFields.set(concept, await E.schemaFieldsOf(read, concept));
    }
    if (![...fields.values(), ...schemaFields.values()].some((f) => f.length)) return [];
    const pov = await R.resolvePov(read, 'owner');
    return E.check(read, list, { fields, schemaFields, pov });
  },
};
