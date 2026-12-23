'use strict';
/**
 * graph lookup-name: the nodes whose shown name is a name, case aside, from a point of view, each with its Explorer
 * kind, its concepts and whether it is in the concept given; and the element graph create-element would answer
 * already-exists with for that name in that concept (`repeat`). The box under a new element's Name reads it.
 * Story tapestry-explorer-change #5; ADR tapestry-explorer-change/0005 Decision 1.
 *
 * A read: it opens no write transaction and writes nothing.
 *
 * "A node whose name it is" is graph resolve's (src/operations/resolve.js, NAMED), over every keyed node that is not a
 * change entry, an event's tag node or a person node. The repeat is found by _elements.js's findRepeat at the address
 * plainAddress gives, the same calls create-element makes, outside the point of view.
 *
 * With of=concepts (story tapestry-explorer-change #15; ADR tapestry-explorer-change/0015 Decisions 2 and 3), the
 * matches are the keyed concept headers whose singular or plural, read by _concepts.js's headerOf rule, is the name,
 * case aside, each judged by the point of view and carrying its names and whether firmware made it; the name is cleaned
 * and checked as create-concept checks it; and the repeat is the concept create-concept would answer already-exists
 * with, found by K.repeatOf, the function create-concept calls. The box under a new concept's Name reads it. Node mode
 * is unchanged.
 */

const graph = require('../../graph');
const R = require('../../reads');
const RS = require('../../resolve');
const { PLACEHOLDER } = require('../../brain-rules/r1');
const { conceptsOf, isReachedWord, asCount } = require('./_walk');
const { openKind } = require('./_nodeRows');
const { povSummary } = require('./_nonWord');
const { refusal } = require('../../refusal');
const N = require('./_nodes');
const K = require('./_concepts');
const F = require('./_fields');
const X = require('./_elements');

const READ = 'graph lookup-name';
const KEY = new RegExp(N.KEY_PATTERN);

const MATCHED = `MATCH (n:TapestryNode)
     WHERE ${RS.KEYED} AND ${RS.VISIBLE} AND NOT n:NostrUser AND ${RS.NAMED}`;

const WORD = `MATCH (h:TapestryNode {uuid: $word})
     WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
     RETURN h.tapestryKey AS key
     ORDER BY key
     LIMIT 1`;

const MATCH_SCHEMA = {
  type: 'object',
  required: [...R.NODE.required, 'kind', 'concepts', 'inConcept'],
  properties: {
    ...R.NODE.properties,
    kind: { type: 'string', enum: ['word', 'atom', 'tapestry-value', 'outside', 'placeholder'], description: "Its Explorer kind: placeholder, else word when some concept's class thread reaches it, atom and tapestry value aside, else atom or tapestry-value by its label, else outside" },
    concepts: {
      type: 'array',
      description: 'The concepts whose class threads reach it, by name, then by tapestryKey',
      items: { type: 'object', required: ['tapestryKey', 'name'], properties: { tapestryKey: { type: 'string' }, name: { type: 'string', nullable: true } } },
    },
    inConcept: { type: 'boolean', nullable: true, description: 'Whether it is in the concept given; null when no concept is given' },
    names: {
      type: 'object',
      description: 'With of=concepts only: the concept\'s singular and plural names, its names tag, else its JSON\'s oNames, else the header\'s name for the singular; a form it holds nowhere is empty',
      properties: { singular: { type: 'string' }, plural: { type: 'string' } },
    },
    firmware: { type: 'boolean', description: "With of=concepts only: whether it is firmware's own concept" },
  },
};

/** Concept mode's headers: every keyed concept header, once, judged by the point of view, as graph list-concepts reads them. */
const HEADERS = `MATCH (n:TapestryNode)
     WHERE (n:ConceptHeader OR n:ListHeader) AND n.tapestryKey IS NOT NULL AND n.tapestryKey <> '' AND n.tapestryKey <> '{}'
     WITH DISTINCT n
     ${R.trust('n')}
     WHERE counts
     RETURN ${R.nodeColumns('n')}, CASE WHEN ${PLACEHOLDER} THEN 'placeholder' END AS rawKind, labels(n) AS labels`;

module.exports = {
  group: 'graph',
  name: 'lookup-name',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "The nodes whose name is a name, case aside, and the element create-element would answer already-exists with",
  description: [
    "Every node whose name (its tapestryValue, else its name property) is `name`, case aside, with the name's extra white space cleaned as graph create-element cleans it; never a name that holds it or that it holds. A change entry, an event's tag node, a person node and a node with no tapestryKey are never matches. The whole graph is read, not one tapestry.",
    "Each match is { tapestryKey, name, address, author, own }, with its Explorer `kind` (placeholder, word, atom, tapestry-value or outside), its `concepts` as { tapestryKey, name }, and `inConcept`: whether it is in `concept`, or null when no concept is given. `wordKey` is the concept word's tapestryKey, null when the graph has none. `matches` come up to `limit` a page in tapestryKey order; pass the answer's `cursor` for the next page. `total` counts every match the point of view kept.",
    "Read from a point of view: the owner's by default; `pov=everyone` counts every author's. With `concept`, `repeat` is the element graph create-element would answer `already-exists` with for this name in that concept (this instance's own element of it, by name or at the address the name gives), with the same facts as a match, whatever the point of view; null when there is none or no concept is given. Use it before graph create-element to see whether a node of that name already exists.",
    "With `of=concepts`, the matches are the concepts of the graph whose singular or plural name is `name`, case aside: each keyed concept header, as graph list-concepts lists them, judged by the point of view; a word that is not a concept is never a match. The name is cleaned and checked as graph create-concept checks it, and refused `bad-name` in its words. Each match also carries `names` { singular, plural } and `firmware`: whether it is firmware's own concept. `repeat` is the concept graph create-concept would answer `already-exists` with for the name, found by the same function, whatever the point of view; null when there is none. `concept` is not taken with it (`invalid-input`). Use it before graph create-concept to see whether a concept of that name already exists.",
  ].join('\n\n'),
  inputs: {
    name: { schema: { type: 'string', maxLength: 1000 }, required: true, description: 'The name to look up, such as Rover (trimmed, its white space folded; up to 200 characters)' },
    concept: { schema: { type: 'string', pattern: N.KEY_PATTERN }, description: "A concept header's tapestryKey: the concept a new element would be made in, for `inConcept` and `repeat`" },
    of: { schema: { type: 'string', enum: ['nodes', 'concepts'], default: 'nodes' }, description: 'nodes (the default): every node of the name; concepts: the concepts whose singular or plural is the name, and the concept graph create-concept would answer already-exists with' },
    pov: R.POV_INPUT,
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: 'The point of view, the name as cleaned, the concept given, the concept word\'s key, how many match, a page of the matches, the repeat, and the cursor for the next page (null on the last)',
    schema: {
      type: 'object',
      required: ['pov', 'name', 'concept', 'wordKey', 'total', 'matches', 'repeat', 'cursor'],
      properties: {
        pov: R.POV,
        name: { type: 'string', description: 'The name as cleaned: trimmed, its white space folded, its case kept' },
        concept: { type: 'string', nullable: true, description: 'The concept given; null when none was' },
        wordKey: { type: 'string', nullable: true, description: "The tapestryKey of the concept word's header; null when the graph has none" },
        total: { type: 'integer', minimum: 0, description: 'How many nodes match that the point of view kept, across the whole list' },
        matches: { type: 'array', items: MATCH_SCHEMA, description: 'This page of the matches, in tapestryKey order' },
        repeat: { ...MATCH_SCHEMA, nullable: true, description: "The element create-element would answer already-exists with for this name in the concept; null when none, or no concept is given" },
        cursor: { type: 'string', nullable: true, description: 'Pass it as cursor for the next page; null on the last' },
      },
    },
  },
  refusals: [X.BAD_NAME, F.UNKNOWN_CONCEPT, R.UNKNOWN_POV, R.INVALID_CURSOR],

  async run(inputs) {
    if (inputs.of === 'concepts') return conceptsRun(inputs);
    // The name is cleaned and checked as create-element cleans it, before anything is read.
    const name = X.cleanName(inputs.name);
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`${READ}'s limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);

    let concept = null;
    if (typeof inputs.concept === 'string' && inputs.concept) {
      concept = await F.conceptOf(read, inputs.concept);
      if (!concept) throw refusal(F.UNKNOWN_CONCEPT.code, F.say.unknownConcept(inputs.concept), { input: 'concept' });
    }

    const scope = R.scopeOf([name.toLowerCase(), concept ? concept.key : null, pov.name]);
    const after = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, (p) => typeof p === 'string' && KEY.test(p)) : null;
    const params = { name, ...R.trustParams(pov) };

    const counted = await read(
      `${MATCHED}
     ${R.trust('n')}
     RETURN count(CASE WHEN counts THEN 1 END) AS total`,
      params,
    );
    const total = counted.length ? asCount(counted[0].total) : 0;
    // The limit is a checked whole number, so it goes into the text: the driver would send a parameter as a float.
    const rows = await read(
      `${MATCHED} AND ($after IS NULL OR n.tapestryKey > $after)
     ${R.trust('n')}
     WHERE counts
     RETURN ${R.nodeColumns('n')}, CASE WHEN ${PLACEHOLDER} THEN 'placeholder' END AS rawKind, labels(n) AS labels
     ORDER BY tapestryKey
     LIMIT ${limit + 1}`,
      { ...params, after },
    );
    const page = R.pageOf(rows.filter((r) => typeof r.tapestryKey === 'string'), limit, (last) => R.encodeCursor(READ, scope, last.tapestryKey));

    // The repeat: create-element's own test, outside the point of view.
    let repeatRow = null;
    const ta = concept ? K.assistant() : null;
    if (concept && ta) {
      const address = concept.uuid ? X.plainAddress(name, concept.uuid, ta) : null;
      const found = await X.findRepeat(read, { concept: concept.key, name, ta, address });
      if (found) {
        repeatRow = page.items.find((r) => r.tapestryKey === found.key) || null;
        if (!repeatRow) {
          const [row] = await read(
            `MATCH (n:TapestryNode {tapestryKey: $key})
     RETURN ${R.nodeColumns('n')}, CASE WHEN ${PLACEHOLDER} THEN 'placeholder' END AS rawKind, labels(n) AS labels
     LIMIT 1`,
            { key: found.key },
          );
          repeatRow = row && typeof row.tapestryKey === 'string' ? row : { tapestryKey: found.key, name: found.name, address: found.uuid, author: ta, rawKind: null };
        }
      }
    }

    const keys = [...new Set([...page.items.map((r) => r.tapestryKey), ...(repeatRow ? [repeatRow.tapestryKey] : [])])];
    const conceptMap = keys.length ? await conceptsOf(read, keys) : new Map();
    const matchOf = (row) => {
      const isWord = isReachedWord(conceptMap, row.tapestryKey);
      const reached = conceptMap.get(row.tapestryKey) || [];
      const concepts = isWord ? reached : [];
      const kind = row.rawKind === 'placeholder' ? 'placeholder' : openKind(isWord, row.labels);
      return { ...R.nodeOf(row, pov.own), kind, concepts, inConcept: concept ? reached.some((c) => c.tapestryKey === concept.key) : null };
    };

    const word = K.firmwareUuid('word');
    const wordRows = word ? await read(WORD, { word }) : [];
    const wordKey = wordRows.length && typeof wordRows[0].key === 'string' ? wordRows[0].key : null;

    return {
      pov: povSummary(pov),
      name,
      concept: concept ? concept.key : null,
      wordKey,
      total,
      matches: page.items.map(matchOf),
      repeat: repeatRow ? matchOf(repeatRow) : null,
      cursor: page.cursor,
    };
  },
};

/** lookup-name with of=concepts (ADR tapestry-explorer-change/0015 Decisions 2 and 3). */
async function conceptsRun(inputs) {
  if (typeof inputs.concept === 'string' && inputs.concept) {
    throw refusal('invalid-input', "'concept' is not taken with of=concepts: a new concept is made in no concept.", { input: 'concept' });
  }
  // The name is cleaned and checked as create-concept checks it, before anything is read: bad-name in its words.
  const { name } = K.cleanInputs({ name: inputs.name });
  const limit = inputs.limit;
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`${READ}'s limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
  const read = (cypher, params) => graph.read(cypher, params);
  const pov = await R.resolvePov(read, inputs.pov);
  // The mode is in the scope, so a cursor of one mode is refused in the other.
  const scope = R.scopeOf([name.toLowerCase(), null, pov.name, 'concepts']);
  const after = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, (p) => typeof p === 'string' && KEY.test(p)) : null;

  // The names may be in an lmdb: ref, so the match is made here, after the headers and their names are read.
  const rows = (await read(HEADERS, R.trustParams(pov))).filter((r) => typeof r.tapestryKey === 'string');
  const namesOf = new Map((await K.headersByKey(read, rows.map((r) => r.tapestryKey))).map((h) => [h.key, h.names]));
  const lower = name.toLowerCase();
  const isNamed = (n) => !!n && [n.singular, n.plural].some((x) => typeof x === 'string' && x.toLowerCase() === lower);
  const matched = rows.filter((r) => isNamed(namesOf.get(r.tapestryKey))).sort((a, b) => (a.tapestryKey < b.tapestryKey ? -1 : a.tapestryKey > b.tapestryKey ? 1 : 0));
  const total = matched.length;
  const page = R.pageOf(matched.filter((r) => after === null || r.tapestryKey > after), limit, (last) => R.encodeCursor(READ, scope, last.tapestryKey));

  // The repeat: create-concept's own rule, outside the point of view.
  let repeatRow = null;
  const ta = K.assistant();
  const found = ta ? K.repeatOf(await K.ownConcepts(read), name, ta) : null;
  if (found && typeof found.key === 'string') {
    repeatRow = matched.find((r) => r.tapestryKey === found.key) || null;
    if (!repeatRow) {
      const [row] = await read(
        `MATCH (n:TapestryNode {tapestryKey: $key})
     RETURN ${R.nodeColumns('n')}, CASE WHEN ${PLACEHOLDER} THEN 'placeholder' END AS rawKind, labels(n) AS labels
     LIMIT 1`,
        { key: found.key },
      );
      repeatRow = row && typeof row.tapestryKey === 'string' ? row : { tapestryKey: found.key, name: found.name, address: found.uuid, author: ta, rawKind: null };
    }
    if (!namesOf.has(found.key)) namesOf.set(found.key, found.names);
  }

  const keys = [...new Set([...page.items.map((r) => r.tapestryKey), ...(repeatRow ? [repeatRow.tapestryKey] : [])])];
  const conceptMap = keys.length ? await conceptsOf(read, keys) : new Map();
  const matchOf = (row) => {
    const isWord = isReachedWord(conceptMap, row.tapestryKey);
    const concepts = isWord ? conceptMap.get(row.tapestryKey) : [];
    const kind = row.rawKind === 'placeholder' ? 'placeholder' : openKind(isWord, row.labels);
    const n = namesOf.get(row.tapestryKey) || {};
    const node = R.nodeOf(row, pov.own);
    return { ...node, kind, concepts, inConcept: null, names: { singular: n.singular || '', plural: n.plural || '' }, firmware: K.isFirmware(node.address) === true };
  };

  const word = K.firmwareUuid('word');
  const wordRows = word ? await read(WORD, { word }) : [];
  const wordKey = wordRows.length && typeof wordRows[0].key === 'string' ? wordRows[0].key : null;

  return {
    pov: povSummary(pov),
    name,
    concept: null,
    wordKey,
    total,
    matches: page.items.map(matchOf),
    repeat: repeatRow ? matchOf(repeatRow) : null,
    cursor: page.cursor,
  };
}
