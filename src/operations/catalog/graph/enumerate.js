'use strict';
/**
 * graph enumerate — make a property's allowed values the elements of another concept, with no event: one ENUMERATES
 * from the source concept's superset to the property node (catalog §2, Properties and schema; story
 * graph-operations-first-slice #19, AC1–AC4, AC6 and AC7; ADR graph-operations-first-slice/0019 Decisions 1–4, 6 and
 * 9–12, and Amendment 1).
 *
 * A property write through the write path (src/operations/write.js), with the rule element-fits-schema declared as the
 * property writes declare it, so that its refusals are listed. It finds the property's concept, locks the concept's
 * header, and catches the concept's property nodes up to its schema when they aren't in line (ADR 0018 Decision 6), as
 * every property write does. It refuses a property that can't hold a reference, or whose schema refuses every one
 * (Decision 4), a source that isn't one (Decision 3), and a property already linked to another source. Then it writes
 * the link, carrying only its type (Decision 1): the property stays where it is in its tree, and the schema doesn't
 * change. The rule enumerated-value-allowed checks each value against the source when an element write stores it
 * (Decisions 7 and 8), so nothing about the values is kept. The answer lists the elements a value may name, from the
 * owner's point of view, and reports on the concept's elements whose values the link doesn't allow, refusing none
 * (Decision 9). The same link again answers already-enumerated (Decision 12). It signs nothing.
 *
 * Story tapestry-explorer-change #16 (ADR tapestry-explorer-change/0016 Decision 5): values.forProperty counts the
 * entries for the property linked; enumerated-elsewhere carries the other source as node, refuses-references the
 * keywords that refuse, and not-enumerable what the property holds, so a page can word each without the message.
 */

const { refusal } = require('../../refusal');
const { CHANGE_ENTRY } = require('../../changes');
const R = require('../../reads');
const K = require('./_concepts');
const N = require('./_nodes');
const S = require('./_sets');
const P = require('./_properties');
const { HAS_ATOMS } = require('./_atoms');
const E = require('./_enumerations');
const { REFUSALS: FORMATS } = require('../../formats');

/** The link, made once (Decision 1): between two keyed nodes, a superset and a property, as add-relationship's MERGE. */
const LINK = (ENUM) => `MATCH (a:TapestryNode {tapestryKey: $from}) WHERE a:Superset
  MATCH (b:TapestryNode {tapestryKey: $to}) WHERE b:Property
  MERGE (a)-[r:\`${ENUM}\`]->(b)
  RETURN count(r) AS n`;

module.exports = {
  group: 'graph',
  name: 'enumerate',
  kind: 'write',
  access: 'owner-and-admins',
  summary: "Make a property's allowed values the elements of another concept: one ENUMERATES from its superset to the property, with no event",
  description: [
    "Links the property whose tapestryKey is `property`, one of the fields of one of this instance's own concepts, to the concept whose header's tapestryKey is `source`: one ENUMERATES from the source's superset to the property node, which carries its type and nothing else. Nothing else changes: the property stays where it is in its concept's property tree, the concept's JSON schema stays as it is unless `format` changes it, and nothing is signed or sent anywhere. The property's own concept may be its source, as a person's mentor is a person; a firmware concept, or another author's, may be the source too.",
    "From then on, each value of the field is `tapestry:<tapestryKey>`, naming one element of the source, which survives renames: a field of type string holds one, and a list of strings any number. `graph create-element`, `update-node` and `add-to-concept` refuse a value that names a node any other way, or names a node that isn't an element of the source from the owner's point of view (the rule `enumerated-value-allowed`, `value-not-allowed`). The allowed values are the source's elements as they are when a write is checked, so an element added to the source is allowed from then on, and one taken out of it no longer is, with no further call. `allowed` lists them as they are now, the first 50 by tapestryKey, as `graph list-elements` lists the source.",
    "`format` gives the values a readable form instead (ADR graph-operations-first-slice/0136): the path of a text field of the source, starting with the source's key, such as rabbitBreed.slug. Each value is then exactly the text an element holds there, and `allowed` gives each element's `value`. The source's JSON Schema must require the field and list it in x-tapestry.unique, and every element must have its own text there. The property's own schema keeps it, as x-tapestry.valuesFrom. A call on a linked property with another format changes that alone (`format-changed`), `format` tapestryKey takes it out, and a call without `format` leaves it as it is. No element changes: those that hold the other form are named in `values`. While a property has a format, any graph write that would break the field's promise, leave it empty, repeat a value, or change one that elements hold, is refused; one `graph batch` renames an element and corrects those that name it together.",
    "`values` judges the concept's elements as the element writes would, everyone's, from their JSON: those whose values the link doesn't allow are counted and named, and refused nothing; `values.forProperty` counts those of this property alone. A later write to one of them is judged as any write is. It refuses a property that can't hold a reference (`not-enumerable`: a type other than string, or a list whose items aren't strings), one whose own schema would refuse every reference (`refuses-references`: its own enum or const, a pattern or a length a reference can't meet, or any other keyword that leaves no reference or list of references, each named; and a list whose minItems is beyond 10,000, the most it tries), and one already linked to another source (`enumerated-elsewhere`), which `graph unenumerate` takes out first. A source keyed `word` or `graphContext` is refused (`reserved-source`), and one with no superset, or more than one (`no-superset`).",
    "As every property write, it first brings the concept's property nodes in line with its schema when they aren't (`caughtUp`), and reports on the concept's elements as the rule `element-fits-schema` judges them (`elements`). Safe to repeat: a property already linked from the source's superset, by this operation or by today's `POST /api/normalize/enumerate`, which only the owner can call, changes nothing, records nothing and answers `already-enumerated`. Only this instance's own concepts change, firmware's aside, and a concept whose property tree isn't a tree is refused (`tangled-tree`). After the commit, the JSON the Tapestry LMDB holds for each node the write changed is built again from the graph; `cacheNotRebuilt` names each one still behind, and why.",
  ].join('\n\n'),
  inputs: {
    property: N.keyInput("The tapestryKey of the property: one of a concept's fields, not its primary property, of type string or a list of strings"),
    source: N.keyInput("The tapestryKey of the source concept's header: the concept whose elements the property's values name"),
    format: { schema: { type: 'string', minLength: 1, maxLength: 500 }, description: "How a value names an element: the path of a text field of the source, starting with the source's key, such as rabbitBreed.slug, or tapestryKey for tapestry:<tapestryKey>. Left out, the property keeps the format it has, which is tapestryKey unless one was set" },
  },
  result: {
    description: "Whether the link was made or was there; the property; the source; the elements a value may name; the report on the property's concept's elements; what catching up changed first; what the write filled in (`filledIn`); the property writes' report; whether a letter or the cache no longer match; and the change entry this call recorded (null when it changed nothing)",
    schema: {
      type: 'object',
      required: ['outcome', 'property', 'source', 'format', 'allowed', 'values', 'caughtUp', 'filledIn', 'elements', 'letterOutOfDate', 'cacheOutOfDate', 'cacheNotRebuilt', 'change'],
      properties: {
        outcome: { type: 'string', enum: ['enumerated', 'format-changed', 'already-enumerated'], description: "enumerated; format-changed when an ENUMERATES already ran from the source's superset to the property and its format changed; or already-enumerated when neither changed" },
        property: P.PROPERTY,
        source: E.SOURCE,
        format: E.FORMAT,
        allowed: E.ALLOWED,
        values: E.VALUES,
        caughtUp: P.CAUGHT_UP,
        filledIn: P.FILLED_IN,
        elements: P.ELEMENTS,
        letterOutOfDate: P.LETTER,
        cacheOutOfDate: P.CACHE,
        cacheNotRebuilt: P.CACHE_NOT_REBUILT,
        change: CHANGE_ENTRY,
      },
    },
  },
  refusals: [P.NOT_INSTALLED, P.UNKNOWN_PROPERTY, P.NOT_OWN_CONCEPT, P.FIRMWARE_CONCEPT, P.NO_PRIMARY_PROPERTY, P.NOT_IN_SCHEMA, P.NOT_WRAPPED_NOW, P.UNREADABLE_SCHEMA, P.TANGLED_TREE, P.NOT_OWN_NODE, HAS_ATOMS, P.MARKED_FIELD, P.SCHEMA_TOO_LARGE, P.BAD_SCHEMA, P.NO_FREE_ADDRESS, P.UNKNOWN_CONCEPT, E.NOT_ENUMERABLE, E.REFUSES_REFERENCES, E.ENUMERATED_ELSEWHERE, E.RESERVED_SOURCE, E.NO_SUPERSET, E.UNKNOWN_FORMAT, E.FORMAT_NOT_DEPENDABLE, E.REFUSES_VALUES, ...FORMATS],
  // As the property writes declare it, so that no-schema and invalid-fields stay listed: commit runs the rule over
  // what it writes (ADR 0018 Decision 10; ADR 0019 Implementation notes).
  guards: [{ rule: 'element-fits-schema', items: () => [] }],
  repeatKey: ['property', 'source', 'format'],

  // After the commit: the Tapestry LMDB brought in line for each node the write changed (ADR word-property-nodes/0001
  // Decision 5; _refresh.js).
  async afterCommit(data) {
    return require('./_refresh').refreshedList(data);
  },

  async apply(inputs, ctx) {
    const { tx } = ctx;
    const read = (cypher, params) => tx.read(cypher, params);
    const key = inputs.property;

    // 1. Installed; 2. the property's concept; 3. the lock on its header, this write's first write (Decision 12).
    const inst = await P.requireInstalled(read);
    const concept = await P.conceptOfProperty(read, key);
    if (!concept) throw E.say.unknownProperty(key);
    await S.lockNode(tx, concept);

    // 4. The concept, its tree, and its tree caught up to its schema, with every check the property writes make.
    const st = await P.load(read, concept, { inst, missing: () => E.say.unknownProperty(key) });

    // 5 and 6. The property as the caught-up tree holds it: it can hold a reference, and its piece accepts one (Decision 4).
    const aside = P.asideRefusal(st.t0, key);
    if (aside) throw aside;
    const rec = P.findRec(st.t1, key);
    if (!rec || rec.ref === st.t1.root) throw E.say.unknownProperty(key);
    const place = P.placeOf(st.oKey, P.pathOf(st.t1, rec));
    if (!E.holdsReference(rec.piece)) {
      const holds = P.viewType(rec.piece);
      throw refusal(E.NOT_ENUMERABLE.code, E.say.notEnumerable(key, place, st.header, rec.piece), { input: 'property', ...(typeof holds === 'string' ? { holds } : {}) });
    }
    // The format its values will have (ADR graph-operations-first-slice/0136 Decision 2): the one given, else its own.
    const had = E.formatOf(rec.piece);
    const format = inputs.format === undefined ? had : inputs.format === E.BY_KEY ? null : inputs.format;
    const reformat = format !== had;
    if (!format && !E.acceptsReference(rec.piece)) {
      const keywords = E.keywordsOf(rec.piece);
      throw refusal(E.REFUSES_REFERENCES.code, E.say.refusesReferences(key, place, st.header, rec.piece), { input: 'property', ...(keywords ? { keywords } : {}) });
    }

    // 7. The source (Decision 3).
    const source = await E.sourceOf(read, inputs.source);

    // 8 and 9. The links already into the property: one from the source's superset makes this call a repeat; one from
    // anywhere else is refused, whether or not the source's is there too, since a property has one source.
    const links = await E.linksInto(read, key);
    const repeat = links.some((l) => l.start === source.superset);
    const elsewhere = links.filter((l) => l.start !== source.superset);
    if (elsewhere.length) {
      const headers = new Map((await K.headersByKey(read, elsewhere.map((l) => l.concept).filter(Boolean))).map((h) => [h.key, h]));
      throw refusal(E.ENUMERATED_ELSEWHERE.code, E.say.enumeratedElsewhere(key, place, elsewhere, headers), { input: 'property', node: E.linkNode(elsewhere[0], headers) });
    }

    // A format is judged when it is new to the property or to the source (ADR 0136 Decision 3), under the lock its later
    // changes take.
    const pov = await R.resolvePov(read, 'owner');
    if (format && (reformat || !repeat)) {
      await S.lockNode(tx, source.concept);
      const [header] = await K.headersByKey(read, [source.concept]);
      const problem = await E.formatProblem(read, { format, piece: rec.piece, source: header, superset: source.superset, pov });
      if (problem) throw refusal(problem.code, E.say.badFormat(key, place, st.header, format, problem), { input: problem.code === E.REFUSES_VALUES.code ? 'property' : 'format', ...(problem.nodes ? { nodes: problem.nodes } : {}) });
    }

    // 10. The property writes' steps 7 to 12 with the schema as it is but for the format, as add-property's already-exists
    // takes them: any catch-up is written and recorded, and commit gives the property's answer.
    let target = st.section1;
    if (reformat) {
      target = P.copy(st.section1);
      E.withFormat(P.defAt(target, P.pathOf(st.t1, rec)), format);
    }
    const done = await P.commit(tx, read, st, { target, frame: st.doc0 });

    // 11. The link, unless it was there (Decision 1).
    const { ENUM } = K.rel();
    const changes = [...done.changes];
    if (!repeat) {
      const { rows } = await tx.run(LINK(ENUM), { from: source.superset, to: key });
      if (!rows.length || Number(rows[0].n) !== 1) throw new Error(`the link from ${source.superset} to ${key} found ${rows.length ? rows[0].n : 0} pairs of nodes to join, not 1: one of them went missing while it was linked; try again`);
      changes.push({ change: 'enumeration-added', type: ENUM, from: source.superset, to: key, concept: source.concept, nodes: [concept] });
    }

    // 12. The elements a value may name, and the report on the concept's elements, from the owner's point of view,
    // judged with the link as it now stands (Decision 9).
    const allowed = await E.allowedOf(read, source.superset, pov, format);
    const values = await E.valuesReport(read, concept, await E.enumeratedFieldsOf(read, concept), pov, place);
    return {
      data: {
        outcome: !repeat ? 'enumerated' : reformat ? 'format-changed' : 'already-enumerated',
        property: done.now(rec.ref),
        source: { concept: source.concept, name: source.name, superset: source.superset },
        format,
        allowed,
        values,
        caughtUp: done.caughtUp,
        filledIn: done.filledIn,
        elements: done.elements,
        letterOutOfDate: done.letterOutOfDate,
        cacheOutOfDate: done.cacheOutOfDate,
        cacheNotRebuilt: done.cacheNotRebuilt,
      },
      changes,
    };
  },
};
