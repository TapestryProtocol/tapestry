'use strict';
/**
 * graph describe-concept — a concept's definition in one answer, and which fields its elements use (catalog §1; story
 * graph-operations-first-slice #65; ADR graph-operations-first-slice/0065). A read: it opens no write transaction and
 * writes nothing.
 *
 * It takes a ref (resolve.js's refOf, Decision 2) and answers one object, every list in it capped and each capped list
 * saying when it is cut. Where another read pages what was cut, the list names it; properties, fieldsUsed and problems
 * have no such read (Decision 3). What is wrong with the concept comes back in `problems`;
 * only a ref that names nothing, or more than one concept, or a node that is no concept header is refused (Decision 5).
 * Each part is read by the module that already reads it for the operations (Decision 1):
 *
 *   the concept, its author   _concepts.js's rolesOf and headersByKey, as describeConcept answers one
 *   its schema                _schemas.js's schemaOf, as the derive step and the rule element-fits-schema read it
 *   its properties            _properties.js's tree, as the property writes read it (treeOf, planFor), with the marks
 *                             (_fields.js's marksOf) and the enumerations (_enumerations.js's enumeratedFieldsOf)
 *   its sets and what it is under  statements DC1 and DC2 below, one level each way
 *   its elements              _walk.js's two statements, the ones graph list-elements runs (Decision 4)
 *   fieldsUsed                the first SAMPLE elements of that page, each one's JSON as the writes read it
 *                             (_memberships.js's nodesWithJson, keptIn and jsonFrom)
 */

const graph = require('../../graph');
const R = require('../../reads');
const RS = require('../../resolve');
const { refusal } = require('../../refusal');
const { types, countElements, pageOf, asCount } = require('./_walk');

// The caps (Decision 3): the property writes' bound on a tree, and the bound the element writes put on a node's JSON.
const MAX_PROPERTIES = require('./_properties').MAX_PROPERTIES;
const MAX_SCHEMA = require('./_elements').MAX_JSON;
const MAX_SETS = 50;
const MAX_UNDER = 50;
const MAX_FIRST = 10;
const SAMPLE = 200;
// fieldsUsed's two lists, each as long as the sample; the concepts named for one node; the tangled properties reported.
const MAX_FIELDS = 200;
const MAX_SECTIONS = 200;
const MAX_CONCEPTS = 50;
const MAX_TANGLED = 10;

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const count = (n) => Number(n).toLocaleString('en-US');
const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

const UNKNOWN_CONCEPT = Object.freeze({ code: 'unknown-concept', status: 404, when: "A concept given as a tapestryKey that names no node of this graph, or names a change entry or an event's tag node" });
const NOT_A_CONCEPT = Object.freeze({ code: 'not-a-concept', status: 409, when: "A concept given as a tapestryKey that names a node which isn't a concept header (a node labelled ConceptHeader, or ListHeader for one the nostr import brought in); for a set or a superset, the refusal names the concepts whose class thread reaches it, to ask for instead; for any other node, graph describe-node" });

/** The reports, each { code, message } in the answer's problems: what is wrong with the concept, which a describe still answers. */
const PROBLEMS = Object.freeze({
  'no-schema': 'no JSON schema node, more than one, or one whose JSON can\'t be read or isn\'t a schema: schema.problem says which',
  'not-wrapped': "a schema whose top level isn't the concept's key alone (word's own may have graphContext beside it), so its fields can't be told from its sections",
  'unreadable-schema': "a wrapped schema the property writes can't read (a field with no type or one that isn't a definition, a key no field can have, a description they refuse, properties under a field that isn't an object, more than 1,000 properties or 32 levels, or one that doesn't compile): the property writes refuse the concept (unreadable-schema) and graph set-schema replaces the schema; treeInLine is null",
  'no-superset': 'no superset, or more than one: superset, sets and under are read from the first',
  'no-primary-property': 'no primary property, on a concept made here, or more than one: properties is null',
  'tangled-tree': `a property node under more than one parent, or more than 32 levels down: it and what hangs under it are left out of properties; the first ${MAX_TANGLED} are named, one report each, and one more report counts the rest`,
  'tree-behind-schema': "the property tree and the schema differ (treeInLine false): for the instance's own concept, not firmware's, the next property write brings the tree in line",
  'definitions-behind': "the primary property, or a property with properties under it, doesn't hold their full definitions as their own nodes do: each such node is named with the fields that differ. The schema and what fits it are unaffected; for the instance's own concept, not firmware's while firmware safety is on, the next property write or graph align-properties brings them in line (graph set-schema alone when the schema isn't one the property writes can read), but for another author's node, which stays as it is and is reported apart. A field with no node of its own isn't judged here: that is tree-behind-schema",
  'missing-core-node': "a core node is missing (not if light, nor if a firmware v2 file brought it with three): concept.nodes holds null for it; where the primary property is missing and still in the graph, joined to nothing, it is named",
  'unreadable-elements': "sampled elements whose JSON can't be read: fieldsUsed.unreadable counts them",
  'schema-too-large': `a schema document over ${count(MAX_SCHEMA)} characters: schema.document is null`,
  'properties-cut': `more than ${count(MAX_PROPERTIES)} properties: the first ${count(MAX_PROPERTIES)}, in path order, are listed`,
});

const FACTS = R.NODE;
const KINDED = (extra, required) => ({
  type: 'object',
  required: [...FACTS.required, 'kind', ...required],
  properties: { ...FACTS.properties, kind: { type: 'string', enum: ['concept', 'superset', 'set', 'node'], description: 'A concept header, a superset, a set (each with an address), or another node' }, ...extra },
});
const CONCEPT_REF = { type: 'object', required: ['tapestryKey', 'name'], properties: { tapestryKey: { type: 'string' }, name: { type: 'string', nullable: true } } };

const PROPERTY = {
  type: 'object',
  required: ['property', 'name', 'path', 'type', 'required', 'description', 'marked', 'enumerates', 'holdsReference', 'retired'],
  properties: {
    property: { type: 'string', description: "The property node's tapestryKey" },
    name: { type: 'string', description: 'Its key: the field it is under its parent' },
    path: { type: 'array', items: { type: 'string' }, description: "The keys from the concept's section down to it, such as ['address', 'city']" },
    type: { type: 'string', nullable: true, description: 'Its type, or the first type other than null of a list of them' },
    required: { type: 'boolean', description: 'Whether its parent requires it' },
    description: { type: 'string', nullable: true, description: 'Its description, or null' },
    marked: { type: 'string', nullable: true, description: "The node property each element carries for it, <key>_<field> such as dog_breed, when it is marked (graph mark-field); null otherwise" },
    enumerates: {
      type: 'object',
      nullable: true,
      required: ['superset', 'concept', 'format'],
      description: "Where its values come from (graph enumerate): the superset or set linked to it, and that superset's concept (null for a set); null when it is not enumerated",
      properties: { superset: { type: 'string' }, concept: { type: 'string', nullable: true }, format: require('./_enumerations').FORMAT },
    },
    retired: { type: 'string', nullable: true, description: 'The weft and version that retired it, such as dogs 2, or the weft alone when an update skipped versions: it stays for what holds a value in it, and no form offers it for a new thing. Null for one in use' },
    // ADR tapestry-explorer-change/0016 Decision 3.
    holdsReference: { type: 'string', nullable: true, description: "Whether it can hold a reference, tapestry:<tapestryKey>: one, a list of them, or null, as graph enumerate's not-enumerable test reads its type" },
  },
};

module.exports = {
  group: 'graph',
  name: 'describe-concept',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "A concept's definition in one answer: its schema, properties, sets and elements, and which fields its elements use",
  description: [
    "Describes one concept (`concept`): its tapestryKey, or a ref graph resolve reads (a name, a slug or an address). A name or a slug two concepts share is refused ambiguous-ref with the candidates; pass the tapestryKey of the one meant. Nothing guesses.",
    `The answer holds: the concept (its names, slug, key, description and core nodes), whose it is and whether it is firmware's; its JSON schema, as the schema check reads it; its properties, up to ${count(MAX_PROPERTIES)} in path order, each with its type, whether it is required, its mark and where its values come from, with their format; whether the property tree is in line with the schema; its superset, the sets directly under it (${MAX_SETS} listed, by tapestryKey, each with its own element count in \`links\`) and the supersets and sets it is directly under (${MAX_UNDER} listed); its elements, counted exactly across the whole class thread from the point of view, with the first ${MAX_FIRST}; and fieldsUsed: which fields the first ${SAMPLE} elements by tapestryKey hold under the concept's key, against what the schema declares, and which other sections they carry.`,
    "Read from a point of view: the owner's by default, or everyone's (`pov=everyone`), as graph list-elements reads one. The point of view decides which elements count; the concept, its sets and its properties are answered whoever wrote them.",
    `A broken concept is still described: what is wrong comes back in problems, each { code, message }: ${Object.entries(PROBLEMS).map(([c, w]) => `${c}, ${w}`).join('; ')}.`,
    'graph list-elements pages every element; graph walk goes further down the sets; graph list-misfits judges each element against the schema.',
  ].join('\n\n'),
  inputs: {
    concept: { ...RS.refInput("The concept: its header's tapestryKey, or a name, slug or address that names one concept"), required: true },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The concept, its schema, properties (`properties`), sets, elements and the fields its elements use, with what is wrong with it in `problems`',
    schema: {
      type: 'object',
      required: ['concept', 'author', 'own', 'firmware', 'light', 'pov', 'schema', 'properties', 'treeInLine', 'superset', 'sets', 'under', 'elements', 'fieldsUsed', 'problems'],
      properties: {
        concept: require('./_concepts').CONCEPT,
        author: { type: 'string', nullable: true, description: "Its header's author, a hex pubkey; null when it records none" },
        own: { type: 'boolean', description: "Whether it is the instance's own: its header's author is the instance's assistant or its owner, or it records none" },
        firmware: { type: 'boolean', description: 'Whether it is a firmware concept, which a firmware reinstall rebuilds from its definition' },
        light: { type: 'boolean', description: "Whether it is light (graph create-concept's `light`): it has its header, its superset and its JSON schema node alone, which is no problem, and `properties` is empty. The first graph add-property, set-schema or align-properties on it makes the rest" },
        retired: { type: 'string', description: 'Only on a concept a newer version of its weft retired: the weft and version, such as dogs 2, or the weft alone when an update skipped versions. What is in it stays, and it takes nothing new' },
        pov: R.POV,
        schema: {
          type: 'object',
          required: ['node', 'document', 'problem'],
          properties: {
            node: { type: 'string', nullable: true, description: "The JSON schema node's tapestryKey; null when there isn't exactly one" },
            document: { type: 'object', nullable: true, description: `The schema, as the schema check reads it; null when it can't be read or is over ${count(MAX_SCHEMA)} characters` },
            problem: { type: 'string', nullable: true, description: "Why there is no document, in words; null when there is one" },
          },
        },
        properties: { type: 'array', nullable: true, items: PROPERTY, description: `The property tree under the primary property, in path order (each parent before what is under it), up to ${count(MAX_PROPERTIES)}; null with no primary property, or more than one` },
        treeInLine: { type: 'boolean', nullable: true, description: "Whether the property tree says what the schema says: false when they differ, so the next property write brings the tree in line; null when they can't be compared (no tree, or a schema that isn't wrapped or can't be read)" },
        superset: { ...FACTS, nullable: true, description: "Its superset, as the read conventions answer a node; null when it has none" },
        sets: {
          type: 'object',
          required: ['count', 'listed', 'more'],
          description: 'The sets and supersets directly under its superset',
          properties: {
            count: { type: 'integer', minimum: 0, description: 'How many there are' },
            listed: { type: 'array', items: KINDED({ concept: { ...CONCEPT_REF, nullable: true, description: "For another concept's superset under this one, that concept; else null" }, links: { type: 'integer', minimum: 0, description: 'How many elements hang directly under it (its HAS_ELEMENT relationships), whoever wrote them' } }, ['concept', 'links']), description: `The first ${MAX_SETS} by tapestryKey` },
            more: { type: 'boolean', description: 'Whether there are more than are listed: graph walk from the superset lists them all' },
          },
        },
        under: {
          type: 'object',
          required: ['count', 'listed', 'more'],
          description: 'The supersets and sets its superset is directly under',
          properties: {
            count: { type: 'integer', minimum: 0 },
            listed: { type: 'array', items: KINDED({ concepts: { type: 'array', items: CONCEPT_REF, description: `The concepts whose class thread reaches it, by tapestryKey, up to ${MAX_CONCEPTS}` }, conceptsMore: { type: 'boolean', description: 'Whether more concepts reach it than are listed: graph walk from it by IS_A_SUPERSET_OF and IS_THE_CONCEPT_FOR, direction in, reaches them' } }, ['concepts', 'conceptsMore']), description: `The first ${MAX_UNDER} by tapestryKey` },
            more: { type: 'boolean', description: "Whether there are more than are listed: graph list-relationships of the superset, direction in, lists them all" },
          },
        },
        elements: {
          type: 'object',
          required: ['kept', 'leftOut', 'first', 'more'],
          description: 'Its elements, across its whole class thread, each once, from the point of view: the count graph list-elements gives',
          properties: {
            kept: { type: 'integer', minimum: 0, description: 'How many the point of view keeps' },
            leftOut: { type: 'integer', minimum: 0, description: 'How many it leaves out' },
            first: { type: 'array', items: FACTS, description: `The first ${MAX_FIRST} it keeps, by tapestryKey` },
            more: { type: 'boolean', description: 'Whether it keeps more than are listed: graph list-elements pages them all' },
          },
        },
        fieldsUsed: {
          type: 'object',
          required: ['sampled', 'complete', 'unreadable', 'noJson', 'noSection', 'withSection', 'fields', 'fieldsMore', 'sections', 'sectionsMore'],
          description: `What the first ${SAMPLE} elements the point of view keeps, by tapestryKey, hold: each one's JSON as the writes read it, with this instance's sections kept beside another author's letter laid over`,
          properties: {
            sampled: { type: 'integer', minimum: 0, description: `How many elements were read, at most ${SAMPLE}: unreadable, noJson, noSection and withSection add up to it` },
            complete: { type: 'boolean', description: 'Whether they are every element the point of view keeps' },
            unreadable: { type: 'integer', minimum: 0, description: "How many of them have JSON that can't be read" },
            noJson: { type: 'integer', minimum: 0, description: 'How many have no json tag and no section kept beside them, or went before their JSON was read' },
            noSection: { type: 'integer', minimum: 0, description: "How many have JSON that holds no object under the concept's key (none, or a value of another kind)" },
            withSection: { type: 'integer', minimum: 0, description: "How many hold an object under the concept's key" },
            fields: {
              type: 'array',
              description: `Each field the schema declares, and up to ${MAX_FIELDS} in all with those the sampled elements hold under the concept's key and the schema doesn't declare (the most held first, then by name), listed by name. graph list-misfits names each element whose fields the schema refuses`,
              items: {
                type: 'object',
                required: ['field', 'count', 'declared', 'marked'],
                properties: {
                  field: { type: 'string' },
                  count: { type: 'integer', minimum: 0, description: 'How many sampled elements hold it' },
                  declared: { type: 'boolean', description: "Whether the schema declares it (the property tree's, when the schema can't be read)" },
                  marked: { type: 'string', nullable: true, description: 'The node property its mark copies it to, or null' },
                },
              },
            },
            fieldsMore: { type: 'boolean', description: 'Whether the sampled elements hold more undeclared fields than are listed' },
            sections: {
              type: 'array',
              description: `Each other top-level key the sampled elements carry, such as word, graphContext or another concept's key: up to ${MAX_SECTIONS}, the most carried first, then by name, listed by name`,
              items: { type: 'object', required: ['section', 'count'], properties: { section: { type: 'string' }, count: { type: 'integer', minimum: 0 } } },
            },
            sectionsMore: { type: 'boolean', description: 'Whether they carry more sections than are listed' },
          },
        },
        problems: {
          type: 'array',
          description: `What is wrong with the concept, each with its code and words; empty when nothing is. Each code is reported once, but tangled-tree, reported for each of the first ${MAX_TANGLED} tangled properties and once more for the rest`,
          items: { type: 'object', required: ['code', 'message'], properties: { code: { type: 'string', enum: Object.keys(PROBLEMS) }, message: { type: 'string' } } },
        },
      },
    },
  },
  refusals: [RS.BAD_REF, RS.UNKNOWN_REF, RS.AMBIGUOUS_REF, UNKNOWN_CONCEPT, NOT_A_CONCEPT, R.UNKNOWN_POV],
  // The caps, read through the declaration at each call, so a suite can shrink them.
  MAX_PROPERTIES,
  MAX_SETS,
  MAX_UNDER,
  MAX_FIRST,
  SAMPLE,
  MAX_SCHEMA,
  MAX_FIELDS,
  MAX_SECTIONS,
  MAX_CONCEPTS,
  MAX_TANGLED,

  async run(inputs) {
    const D = module.exports;
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const key = await RS.refOf(read, {
      input: 'concept',
      ref: inputs.concept,
      kind: 'concept',
      pov,
      absent: (k) => refusal(UNKNOWN_CONCEPT.code, `No node of this graph has the tapestryKey ${k}, which concept names (a change entry or an event's tag node is none). Pass a concept header's tapestryKey, or a name, slug or address that names one concept; graph resolve lists what a ref names.`, { input: 'concept' }),
    });
    await requireHeader(read, key, D);
    return describe(read, key, pov, D);
  },
};

// ── the concept (Decision 5) ──

/**
 * The node keyed `key` is a concept header, else not-a-concept, naming the concepts to ask for when it is a set, up to
 * MAX_CONCEPTS. refOf has read that the node is there; it is refused unknown-concept here only if it went in between.
 */
async function requireHeader(read, key, D) {
  const [n] = await read(
    `MATCH (n:TapestryNode {tapestryKey: $key})
     WHERE NOT n:GraphChange
     RETURN n.tapestryKey AS key, coalesce(n.tapestryValue, n.name) AS name, n.uuid AS address, n:ConceptHeader OR n:ListHeader AS isHeader,
            n:Superset AS isSuperset, n:Set AS isSet`,
    { key },
  );
  if (!n) throw refusal(UNKNOWN_CONCEPT.code, `No node of this graph has the tapestryKey ${key}, which concept names.`, { input: 'concept' });
  if (n.isHeader) return;
  const kind = RS.kindOf(n);
  const what = n.name ? `${key} ("${n.name}")` : key;
  if (kind === 'superset' || kind === 'set') {
    const EL = require('./_elements');
    const K = require('./_concepts');
    const all = [...new Set((await EL.conceptsReaching(read, key)).map((c) => c.concept))].sort(byKey);
    const keys = all.slice(0, D.MAX_CONCEPTS);
    const headers = new Map((await K.headersByKey(read, keys)).map((h) => [h.key, h]));
    const named = keys.map((k) => `${k}${headers.get(k) && headers.get(k).names.singular ? ` ("${headers.get(k).names.singular}")` : ''}`);
    const more = all.length - keys.length;
    const which = named.length
      ? ` The concepts whose class thread reaches it: ${named.join(', ')}${more ? `, and ${more} more (graph walk from it by IS_A_SUPERSET_OF and IS_THE_CONCEPT_FOR, direction in, reaches them)` : ''}; pass one as concept.`
      : " No concept's class thread reaches it.";
    throw refusal(NOT_A_CONCEPT.code, `${what} is a ${kind}, not a concept header: graph describe-concept describes a concept.${which}`, { input: 'concept', concepts: keys });
  }
  throw refusal(NOT_A_CONCEPT.code, `${what} is not a concept header (a node labelled ConceptHeader, or ListHeader for one the nostr import brought in): graph describe-concept describes a concept, and graph describe-node any other node.`, { input: 'concept', concepts: [] });
}

// ── the answer ──

/** The whole answer for the concept header keyed `key`, from the point of view `pov`, with the caps of `D`. */
async function describe(read, key, pov, D) {
  const K = require('./_concepts');
  const problems = [];
  const report = (code, message) => problems.push({ code, message });

  // The concept, and whose it is.
  const roles = await K.rolesOf(read, key);
  const [h] = await K.headersByKey(read, [key]);
  if (!roles || !h) throw refusal(UNKNOWN_CONCEPT.code, `No concept header has the tapestryKey ${key}; it went while it was read.`, { input: 'concept' });
  const concept = K.answerOf(h, roles.nodes);
  const label = `${h.names.singular || 'The concept'} (${h.uuid || key})`;
  const author = typeof h.author === 'string' && h.author ? h.author : null;
  // A light concept lacks five of the eight on purpose, and so does a file's (ADR graph-operations-first-slice/0141
  // Decision 2 and Amendment 1).
  const whole = await require('./_light').wholeWithThree(read, roles.nodes, key);
  const light = whole === 'light';
  const missing = whole ? [] : K.ROLES.filter((r) => roles.nodes[r] === null);
  // In the new shape of the link, a concept that lost its JSON Schema node is cut off from its primary property too.
  const cut = missing.includes('primaryProperty') ? await K.cutOffPrimaries(read, h.uuid) : [];
  const cutOff = cut.length ? ` Its primary property is still in the graph, cut off from it: ${cut.map((p) => `"${p.name || p.uuid}" (${p.uuid || p.key}, tapestryKey ${p.key})`).join(', ')}.` : '';
  if (missing.length) report('missing-core-node', `${label} lacks ${missing.length === 1 ? 'its core node' : `${missing.length} of its core nodes`}: ${missing.join(', ')}.${cutOff}`);
  const supersets = roles.supersets || [];
  if (supersets.length !== 1) {
    report('no-superset', supersets.length
      ? `${label} has ${supersets.length} supersets (${supersets.join(', ')}), where a concept has one: superset, sets and under are read from the first, and its elements are counted through each.`
      : `${label} has no superset, so no class thread: it has no sets and no elements.`);
  }

  // Its schema, its properties and its fields, with each mark (_fields.js's marksOf) read once.
  const marks = await require('./_fields').marksOf(read, { concept: key });
  // A firmware concept's property writes open with the owner's firmware safety switch off (ADR
  // firmware-safety-switch/0002 § 4); its firmware fact below stays as it is.
  const writable = author !== null && pov.own.includes(author) && !(K.isFirmware(h.uuid) && require('./_firmwareSafety').firmwareLocked());
  const conceptRow = await require('./_fields').conceptOf(read, key);
  const schema = await schemaPart(read, h, label, report, D, writable);
  const tree = light ? { properties: [], inLine: null, tree: null } : await propertiesPart(read, key, label, h.oKey, schema, marks, report, D, writable);

  // Its superset, its sets and what it is under.
  const T = types();
  const superset = roles.nodes.superset ? await nodeFacts(read, roles.nodes.superset, pov) : null;
  const sets = superset ? await setsPart(read, superset.tapestryKey, pov, D) : { count: 0, listed: [], more: false };
  const under = superset ? await underPart(read, superset.tapestryKey, pov, D) : { count: 0, listed: [], more: false };

  // Its elements: the count and the page graph list-elements reads (Decision 4).
  const walk = { fromConcept: true, direct: false };
  const params = { key, ...R.trustParams(pov) };
  // With no superset there is no class thread, so nothing to count or sample.
  const { seen, kept } = supersets.length ? await countElements(read, T, walk, params) : { seen: 0, kept: 0 };
  const sample = supersets.length ? await read(pageOf(T, walk, D.SAMPLE), { ...params, after: null }) : [];
  const first = sample.slice(0, D.MAX_FIRST).map((r) => R.nodeOf(r, pov.own));
  const fieldsUsed = await fieldsPart(read, h.oKey, sample, kept, schema, tree, marks, report, D);

  return {
    concept,
    author,
    own: author === null || pov.own.includes(author),
    firmware: K.isFirmware(h.uuid),
    light,
    ...(conceptRow && conceptRow.retired ? { retired: conceptRow.retired } : {}),
    pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
    schema: { node: schema.node, document: schema.document, problem: schema.problem },
    properties: tree.properties,
    treeInLine: tree.inLine,
    superset,
    sets,
    under,
    elements: { kept, leftOut: Math.max(0, seen - kept), first, more: kept > first.length },
    fieldsUsed,
    problems,
  };
}

/**
 * The schema, as _schemas.js's schemaOf reads it → { node, document, problem, section, comparable }: section is the
 * definition under the concept's key, for fieldsUsed's declared; comparable, whether planFor may read it, which the
 * property writes let it do only once schemaProblem finds nothing (Decision 5).
 */
async function schemaPart(read, { key, uuid, oKey }, label, report, D, writable) {
  const X = require('./_schemas');
  const P = require('./_properties');
  const s = await X.schemaOf(read, key);
  if (!s.schema) {
    // schemaOf names the concept by its quoted name; the reports name it by label.
    const said = s.problem || "its JSON schema can't be read";
    const problem = s.label && said.startsWith(s.label) ? `${label}${said.slice(s.label.length)}` : said;
    report('no-schema', `${problem}.`);
    return { node: s.nodes && s.nodes.length === 1 ? s.nodes[0].tapestryKey : null, document: null, problem, section: null, comparable: false };
  }
  const size = JSON.stringify(s.schema).length;
  const unread = P.schemaProblem(s.schema, oKey, { word: X.isWordHeader(uuid) });
  let section = null;
  if (unread && unread.code === 'not-wrapped') report('not-wrapped', `${label}'s JSON schema isn't wrapped: ${unread.message}. Its fields can't be told from its sections.`);
  else {
    if (oKey && isObject(s.schema.properties) && isObject(s.schema.properties[oKey])) section = s.schema.properties[oKey];
    if (unread) report('unreadable-schema', `${label}'s JSON schema can't be read as the property writes read one: ${unread.message}. ${writable ? ' They refuse the concept (unreadable-schema) until graph set-schema replaces the schema with one they can read.' : " The property writes change only the instance's own concepts that aren't firmware's, so it stays as it is here."} Its tree isn't compared with it.`);
  }
  const comparable = !unread && section !== null;
  if (size > D.MAX_SCHEMA) {
    const problem = `${label}'s JSON schema is ${count(size)} characters, over the ${count(D.MAX_SCHEMA)} a describe answers`;
    report('schema-too-large', `${problem}.`);
    return { node: s.node, document: null, problem, section, comparable };
  }
  return { node: s.node, document: s.schema, problem: null, section, comparable };
}

/**
 * The property tree, as the property writes read it → { properties, inLine, tree: the tree or null }. `writable`: the
 * concept is the instance's own and not firmware's, so a property write would take it.
 */
async function propertiesPart(read, key, label, oKey, schema, marked, report, D, writable) {
  const K = require('./_concepts');
  const P = require('./_properties');
  const EN = require('./_enumerations');
  const tops = await P.topsOf(read, key);
  const pps = tops.map((t) => t.key);
  if (pps.length !== 1) {
    report('no-primary-property', `${label} has ${pps.length ? `${pps.length} primary properties (${pps.join(', ')})` : 'no primary property'}, where its fields' property nodes hang under one: properties is null.`);
    return { properties: null, inLine: null, tree: null };
  }
  const tree = await P.treeOf(read, { pp: pps[0], oKey: oKey || '', ...(tops[0].schema ? { section: schema.section } : {}) });
  for (const { rec, why } of tree.tangled.slice(0, D.MAX_TANGLED)) report('tangled-tree', `${label}'s property tree isn't a tree: ${P.labelOfRec(rec)}: ${why}. It is left out of properties, with what hangs under it.`);
  if (tree.tangled.length > D.MAX_TANGLED) report('tangled-tree', `${label}'s property tree has ${count(tree.tangled.length - D.MAX_TANGLED)} more tangled properties than the ${D.MAX_TANGLED} named, each left out of properties with what hangs under it.`);
  // A field said in the schema alone has no node to list; a node set aside from the schema is listed after the rest.
  const recs = [...P.below(tree).filter((r) => !r.said), ...tree.aside.map((x) => x.rec)];
  const pathOf = new Map(tree.aside.map((x) => [x.rec.ref, x.path]));
  if (recs.length > D.MAX_PROPERTIES) report('properties-cut', `${label} has ${count(recs.length)} properties, more than the ${count(D.MAX_PROPERTIES)} a describe answers: the first ${count(D.MAX_PROPERTIES)}, in path order, are listed.`);
  const marks = new Map(marked.map((m) => [m.node, m.property]));
  const enums = new Map();
  for (const e of await EN.enumeratedFieldsOf(read, key)) {
    if (!enums.has(e.property)) enums.set(e.property, new Map());
    enums.get(e.property).set(e.superset, e);
  }
  const properties = recs.slice(0, D.MAX_PROPERTIES).map((rec) => {
    const old = isObject(rec.json) && isObject(rec.json.property) ? rec.json.property : {};
    const descTag = (rec.tags || []).find((t) => t.type === 'description');
    const description = isObject(rec.piece) ? (typeof rec.piece.description === 'string' ? rec.piece.description : null)
      : (typeof old.description === 'string' ? old.description : descTag && typeof descTag.value === 'string' ? descTag.value : null);
    const t = isObject(rec.piece) ? P.viewType(rec.piece) : P.viewType({ type: P.typeOfRec(rec) });
    const linked = enums.get(rec.key);
    return {
      property: rec.key,
      name: rec.field,
      path: pathOf.get(rec.ref) || P.pathOf(tree, rec),
      type: typeof t === 'string' ? t : null,
      required: P.requiredIn(tree, rec),
      description,
      marked: marks.get(rec.key) || null,
      // A property has one source (graph enumerate refuses a second); were there more, the first by key is given.
      enumerates: linked ? [...linked.entries()].sort(([a], [b]) => byKey(a, b)).map(([superset, e]) => ({ superset, concept: e.source || null, format: e.format }))[0] : null,
      holdsReference: isObject(rec.piece) ? EN.holdsReference(rec.piece) : null,
      retired: typeof rec.node.retired === 'string' ? rec.node.retired : null,
    };
  });
  const behind = tree.tangled.length ? [] : P.listsBehind(tree, schema.section);
  if (behind.length) {
    const fieldsOf = (l) => `${l.slice(0, 10).join(', ')}${l.length > 10 ? ` and ${l.length - 10} more` : ''}`;
    const said = (list) => list.map(({ rec, fields }) => `${rec.field ? `${JSON.stringify(rec.field)} ` : ''}(${rec.key}): ${fieldsOf(fields)}`).join('; ');
    // In the instance's own concept, another author's node keeps what it holds (ADR graph-operations-first-slice/0138 Amendment 2).
    const theirs = writable ? behind.filter(({ rec }) => !rec.own) : [];
    const ours = behind.filter((b) => !theirs.includes(b));
    const inTheWay = P.below(tree).some((r) => !r.own) ? " Either is refused where it would have to change another author's node." : '';
    if (ours.length) report('definitions-behind', `In ${label}, these don't hold the definitions the properties under them do. ${said(ours)}.${!writable ? '' : schema.comparable ? ` The next property write brings them in line, and graph align-properties does only that.${inTheWay}` : ' The property writes refuse this concept until graph set-schema replaces its schema, which brings them in line too.'}`);
    if (theirs.length) report('definitions-behind', `In ${label}, these of another author's don't hold the definitions the properties under them do. ${said(theirs)}. No operation changes another author's node, so they stay as they are; the schema and what fits it are unaffected.`);
  }
  let inLine = null;
  if (schema.comparable && !tree.tangled.length) {
    const plan = P.planFor(tree, schema.section);
    inLine = !(plan.added.length || plan.changed.length || plan.removed.length || plan.rootChanged);
    if (!inLine) {
      const named = [...plan.added.map((x) => `${x.path.join('.')} has no node`), ...plan.changed.map((x) => `${x.path.join('.')} differs`), ...plan.removed.map((x) => `${x.path.join('.')} isn't in the schema`)];
      report('tree-behind-schema', `${label}'s property tree doesn't say what its schema says${named.length ? `: ${named.slice(0, 10).join('; ')}${named.length > 10 ? `; and ${named.length - 10} more` : ''}` : ': its primary property holds another definition of the section'}. ${writable ? 'The next property write (graph add-property, update-property, remove-property or set-schema) brings the tree in line.' : "The property writes change only the instance's own concepts that aren't firmware's (not-own-concept, firmware-concept), so the tree stays as it is here."}`);
    }
  }
  return { properties, inLine, tree };
}

/** Concept headers' names by key: the names tag's singular, as headersByKey reads it, else the node's name. */
async function conceptNames(read, keys) {
  const K = require('./_concepts');
  const list = [...new Set(keys.filter((k) => typeof k === 'string'))];
  return new Map(list.length ? (await K.headersByKey(read, list)).map((x) => [x.key, x.names.singular || x.name || null]) : []);
}

/** A node's five facts, by its tapestryKey; null when it went. */
async function nodeFacts(read, key, pov) {
  const [r] = await read(`MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange RETURN ${R.nodeColumns('n')}`, { key });
  return r ? R.nodeOf(r, pov.own) : null;
}

/** DC1: the sets and supersets directly under the superset keyed `superset`, counted, the first MAX_SETS listed. */
async function setsPart(read, superset, pov, D) {
  const K = require('./_concepts');
  const { PROP, TERM, INIT } = K.rel();
  const match = `MATCH (sup:TapestryNode {tapestryKey: $key})-[:${PROP}]->(s:TapestryNode)
     WHERE NOT s:GraphChange AND s.tapestryKey IS NOT NULL AND s.tapestryKey <> '{}'`;
  const [c] = await read(`${match}
     RETURN count(DISTINCT s) AS n`, { key: superset });
  const n = c ? asCount(c.n) : 0;
  const rows = n ? await read(`${match}
     WITH DISTINCT s
     ORDER BY s.tapestryKey
     LIMIT ${D.MAX_SETS}
     RETURN ${R.nodeColumns('s')}, s:Superset AS isSuperset, s:Set AS isSet, COUNT { MATCH (s)-[:${TERM}]->() } AS links
     ORDER BY tapestryKey`, { key: superset }) : [];
  const keys = rows.map((r) => r.tapestryKey);
  const conceptOf = new Map();
  if (rows.some((r) => r.isSuperset === true)) {
    const heads = await read(
      `MATCH (h:TapestryNode)-[:${INIT}]->(s:TapestryNode)
       WHERE s.tapestryKey IN $keys AND (h:ConceptHeader OR h:ListHeader)
       RETURN s.tapestryKey AS holder, h.tapestryKey AS concept
       ORDER BY concept`,
      { keys },
    );
    // Each concept's name as under's are read: its names tag's singular (headersByKey).
    const names = await conceptNames(read, heads.map((x) => x.concept));
    for (const x of heads) if (typeof x.holder === 'string' && typeof x.concept === 'string' && !conceptOf.has(x.holder)) conceptOf.set(x.holder, { tapestryKey: x.concept, name: names.get(x.concept) || null });
  }
  return {
    count: n,
    listed: rows.map((r) => ({ ...R.nodeOf(r, pov.own), kind: RS.kindOf(r), concept: conceptOf.get(r.tapestryKey) || null, links: asCount(r.links) })),
    more: n > rows.length,
  };
}

/** DC2: the supersets and sets the superset keyed `superset` is directly under, each with the concepts reaching it. */
async function underPart(read, superset, pov, D) {
  const K = require('./_concepts');
  const EL = require('./_elements');
  const { PROP } = K.rel();
  const match = `MATCH (sup:TapestryNode {tapestryKey: $key})<-[:${PROP}]-(u:TapestryNode)
     WHERE NOT u:GraphChange AND u.tapestryKey IS NOT NULL AND u.tapestryKey <> '{}'`;
  const [c] = await read(`${match}
     RETURN count(DISTINCT u) AS n`, { key: superset });
  const n = c ? asCount(c.n) : 0;
  const rows = n ? await read(`${match}
     WITH DISTINCT u
     ORDER BY u.tapestryKey
     LIMIT ${D.MAX_UNDER}
     RETURN ${R.nodeColumns('u')}, u:ConceptHeader OR u:ListHeader AS isHeader, u:Superset AS isSuperset, u:Set AS isSet
     ORDER BY tapestryKey`, { key: superset }) : [];
  const reaching = new Map();
  for (const r of rows) reaching.set(r.tapestryKey, [...new Set((await EL.conceptsReaching(read, r.tapestryKey)).map((x) => x.concept))].sort(byKey));
  const names = await conceptNames(read, [...new Set([...reaching.values()].flatMap((ks) => ks.slice(0, D.MAX_CONCEPTS)))]);
  return {
    count: n,
    listed: rows.map((r) => ({
      ...R.nodeOf(r, pov.own),
      kind: RS.kindOf(r),
      concepts: reaching.get(r.tapestryKey).slice(0, D.MAX_CONCEPTS).map((k) => ({ tapestryKey: k, name: names.get(k) || null })),
      conceptsMore: reaching.get(r.tapestryKey).length > D.MAX_CONCEPTS,
    })),
    more: n > rows.length,
  };
}

/** fieldsUsed, from the sampled elements' JSON, against the schema's top-level fields (the tree's when it has none), capped. */
async function fieldsPart(read, oKey, sample, kept, schema, tree, marked, report, D) {
  const M = require('./_memberships');
  const counts = new Map();
  const sections = new Map();
  let unreadable = 0;
  let noJson = 0;
  let noSection = 0;
  let withSection = 0;
  const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  const nodes = sample.length ? await M.nodesWithJson(read, sample.map((r) => r.tapestryKey)) : new Map();
  for (const r of sample) {
    const got = nodes.get(r.tapestryKey);
    // An element that went between the page and this read has no JSON to read.
    if (!got) { noJson += 1; continue; }
    let json;
    try {
      json = M.jsonFrom(got.facts, got.row, got.tags, M.keptIn(got.facts), { letter: true });
    } catch (e) {
      if (!e || e.code !== M.UNREADABLE_JSON.code) throw e;
      unreadable += 1;
      continue;
    }
    if (!json.jsonTags.length && !Object.keys(json.own).length) { noJson += 1; continue; }
    if (oKey && isObject(json.view[oKey])) {
      withSection += 1;
      for (const f of Object.keys(json.view[oKey])) bump(counts, f);
    } else noSection += 1;
    for (const k of Object.keys(json.view)) if (!(oKey && k === oKey)) bump(sections, k);
  }
  if (unreadable) report('unreadable-elements', `${unreadable} of the ${sample.length} elements sampled have JSON that can't be read, so what they hold isn't counted: graph list-misfits names each, with why.`);
  const declared = new Set(schema.section && isObject(schema.section.properties) ? Object.keys(schema.section.properties)
    : tree && tree.tree ? require('./_properties').childrenOf(tree.tree, tree.tree.root).map((r) => r.field) : []);
  const marks = new Map(marked.map((m) => [m.field, m.property]));
  // Every declared field, then the undeclared ones the most held first, then by name, up to MAX_FIELDS in all.
  const mostFirst = (m) => (a, b) => (m.get(b) - m.get(a)) || byKey(a, b);
  const undeclared = [...counts.keys()].filter((f) => !declared.has(f)).sort(mostFirst(counts));
  const room = Math.max(0, D.MAX_FIELDS - declared.size);
  const names = [...declared, ...undeclared.slice(0, room)].sort(byKey);
  const kinds = [...sections.keys()].sort(mostFirst(sections));
  return {
    sampled: sample.length,
    complete: sample.length >= kept,
    unreadable,
    noJson,
    noSection,
    withSection,
    fields: names.map((f) => ({ field: f, count: counts.get(f) || 0, declared: declared.has(f), marked: marks.get(f) || null })),
    fieldsMore: undeclared.length > room,
    sections: kinds.slice(0, D.MAX_SECTIONS).sort(byKey).map((k) => ({ section: k, count: sections.get(k) })),
    sectionsMore: kinds.length > D.MAX_SECTIONS,
  };
}

// For a suite: the reports and their words.
module.exports.PROBLEMS = PROBLEMS;
