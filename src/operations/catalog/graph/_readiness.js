'use strict';
/**
 * Whether a word can be reduced, and what its Atoms say, over a given `read` (stories node-reduction-verdict #1 and #2;
 * ADR node-reduction-verdict/0001 Decisions 1 to 5, ADR node-reduction-verdict/0002 Decisions 3 and 4). graph
 * check-reduction-readiness answers it, graph create-atoms runs it in its own transaction, and graph check-reduction-states
 * runs it for up to 100 words, so all go by one set of rules.
 *
 *   readinessOf(read, key, facts) → the read's answer without `node` and `pov`, and `plan`: { ownData, treesOf, storedOf, concepts }, what
 *     _atoms.js's planOf and readAtoms take, and what _atomPlaces.js arranges (ADR node-reduction-verdict/0003 Decision 3):
 *     `trees`, each of those concepts as { tapestryKey, name, key, primaries } with its primary properties' ids; `under`,
 *     forestOf's nodesUnder; `taken`, the keys no value may be; and `said`, readAtoms' answer, null with no Atoms. It
 *     refuses unknown-node.
 *   factsOf(read)          where the rules get what they read, for one word: the default. `facts` is what stands in for it
 *     when many words are read together, _readinessFacts.js's (ADR graph-node-reduction/0001 Decision 1):
 *       storedOf(key)          the store's entry for a node, read once
 *       wordOf(key)            the node, its concepts and their JSON Schema nodes, as _word.js's wordOf
 *       placement()            _conceptParts.js's placementGraph, read once
 *       hasJsonTag(key)        whether the node has a json tag
 *       forest(concepts)       _reduction.js's forestOf over those concepts' property trees
 *       ownChecks(key, check)  what check() gives for a JSON Schema node
 *       placeOf(key, word)     the part of a concept the node is, as _word.js's placeOf
 *       takenKeys(key, own)    the keys no value of its own data may be
 *       atomsOf(key)           its Atoms, as _atoms.js's atomsOf
 *
 * Like the other _*.js modules, it opens nothing when it loads.
 */

const { placementGraph, conceptOrder } = require('./_conceptParts');
// The walk up from a node, its refusal of a node no node has, the orders, and the store's entry (ADR
// tapestry-explorer-read/0005 Decision 1).
const { wordOf, placeOf, nameOrder, schemaOrder, storedJsonOf, isRelationshipRecord } = require('./_word');
const { readSchema } = require('./_schemas');
// The check behind the word page's marks and its compile cache (Decision 4).
const { checkOf, validatorFor } = require('./_check');
// A check against the JSON Schema the Tapestry LMDB holds, shared with graph check-validation (ADR graph-health-overview/0002 Decision 4).
const { schemaTextOf, labelOf, storedCheckOf } = require('./_storedSchema');
const { treeRows, forestOf, treeRow, matchRow, strayPart, dataRows, ownDataOf, textsOf, rollUp } = require('./_reduction');
const A = require('./_atoms');

const counted = (checks, outcome) => checks.filter((c) => c.outcome === outcome).length;

/**
 * Which of `values` can be no value node's key, since the node that has it may not change: the word itself, one of its
 * tags, or a change entry (ADR node-reduction-verdict/0002 Decision 4) → a Set.
 */
async function takenKeys(read, key, values) {
  const out = new Set([key]);
  if (!values.length) return out;
  for (const r of await read('MATCH (:TapestryNode {tapestryKey: $key})-[:HAS_TAG]->(t:NostrEventTag) RETURN t.tapestryKey AS k', { key })) if (typeof r.k === 'string') out.add(r.k);
  for (const r of await read('MATCH (c:TapestryNode) WHERE c.tapestryKey IN $values AND c:GraphChange RETURN c.tapestryKey AS k', { values })) out.add(r.k);
  return out;
}

/** Whether the node has a json tag. */
async function hasJsonTag(read, key) {
  const rows = await read(
    `MATCH (n:TapestryNode {tapestryKey: $key})-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN t.tapestryKey AS k LIMIT 1`,
    { key },
  );
  return rows.length > 0;
}

function factsOf(read) {
  const held = new Map();
  const storedOf = (k) => { if (!held.has(k)) held.set(k, storedJsonOf(k)); return held.get(k); };
  let placed = null;
  const placement = async () => { if (!placed) placed = await placementGraph(read); return placed; };
  return {
    storedOf,
    placement,
    wordOf: (key) => wordOf(read, key, { keys: true, schemas: true }),
    hasJsonTag: (key) => hasJsonTag(read, key),
    forest: async (concepts) => {
      const rows = [];
      for (const c of concepts) for (const r of await treeRows(read, c)) rows.push(r);
      return forestOf(rows, storedOf);
    },
    ownChecks: (key, check) => check(),
    placeOf: (key, word) => placeOf(read, key, { node: word.node, concepts: word.concepts, graph: placement }),
    takenKeys: (key, own) => takenKeys(read, key, textsOf(own)),
    atomsOf: (key) => A.atomsOf(read, key),
  };
}

/** The row "It fits its own JSON Schemas" of the JSON Schema node keyed `key`, whose Tapestry JSON is `stored`. */
async function ownChecksOf(facts, key, stored) {
  const own = await facts.wordOf(key);
  const concepts = new Map(own.concepts.map((c) => [c.tapestryKey, c]));
  const checks = own.schemaNodes.map((o) => storedCheckOf(o, concepts.get(o.concept), stored, facts.storedOf(o.tapestryKey))).sort(schemaOrder);
  const failing = counted(checks, 'fails');
  const unchecked = counted(checks, 'unchecked');
  const [outcome, cause] = !checks.length ? ['unchecked', 'no-schemas'] : failing ? ['fails', 'checks'] : unchecked ? ['unchecked', 'checks'] : ['passes', null];
  return { outcome, cause, failing, unchecked, total: checks.length, checks };
}

async function readinessOf(read, key, facts = factsOf(read)) {
  const { storedOf } = facts;
  const word = await facts.wordOf(key);
  const concepts = new Map(word.concepts.map((c) => [c.tapestryKey, c]));
  const order = concepts.size ? conceptOrder([...concepts.keys()], await facts.placement()) : [];
  const at = new Map(order.map((k, i) => [k, i]));

  const mine = storedOf(key);
  const json = mine.json ? 'held' : mine.missing ? 'missing' : 'unreadable';
  // A relationship record with no JSON document, as check-node.js works it out (Amendment 1, point 1).
  const noDocument = !!mine.missing && isRelationshipRecord(word.concepts) && !(await facts.hasJsonTag(key));

  const forest = await facts.forest([...concepts.keys()]);

  const schemas = [];
  const nodes = word.schemaNodes.slice().sort((a, b) => at.get(a.concept) - at.get(b.concept) || nameOrder(a, b));
  for (const s of nodes) {
    const concept = concepts.get(s.concept);
    const stored = storedOf(s.tapestryKey);
    const tapestryJson = stored.json ? { outcome: 'passes', cause: null } : { outcome: 'fails', cause: stored.missing ? 'missing' : 'unreadable' };

    const text = schemaTextOf(stored);
    let usable;
    if (!stored.json) usable = { outcome: 'unchecked', cause: 'blocked', problem: null };
    else if (text === null) usable = { outcome: 'fails', cause: 'no-section', problem: null };
    else {
      const r = readSchema(text, labelOf(s, concept));
      const v = r.problem ? r : validatorFor(r.schema);
      usable = v.problem ? { outcome: 'fails', cause: 'no-compile', problem: v.problem } : { outcome: 'passes', cause: null, problem: null };
    }

    const ownSchemas = stored.json
      ? await facts.ownChecks(s.tapestryKey, () => ownChecksOf(facts, s.tapestryKey, stored))
      : { outcome: 'unchecked', cause: 'blocked', failing: 0, unchecked: 0, total: 0, checks: [] };

    const blockedBy = tapestryJson.outcome === 'fails' ? 'tapestryJson' : usable.outcome === 'fails' ? 'usable' : !mine.json ? 'word' : null;
    let nodeFits;
    if (blockedBy) nodeFits = { outcome: 'unchecked', cause: 'blocked', blockedBy, check: null };
    else {
      const check = checkOf({ tapestryKey: s.tapestryKey, name: s.name, json: text }, concept, mine);
      nodeFits = { outcome: check.outcome, cause: null, blockedBy: null, check };
    }

    const joined = forest.primariesOf(concept.tapestryKey).filter((p) => p.joined.has(s.tapestryKey));
    const propertyTree = treeRow(joined);
    const propertyTreeMatch = matchRow({
      blockedBy: tapestryJson.outcome !== 'passes' ? 'tapestryJson' : usable.outcome !== 'passes' ? 'usable' : propertyTree.outcome !== 'passes' ? 'propertyTree' : null,
      jsonSchema: stored.json && stored.json.jsonSchema,
      key: concept.key,
      tree: () => forest.fieldsUnder(joined.map((p) => p.id)),
    });

    schemas.push({
      tapestryKey: s.tapestryKey,
      name: s.name,
      concept: { tapestryKey: concept.tapestryKey, name: concept.name, key: concept.key },
      tapestryJson, usable, ownSchemas, nodeFits, propertyTree, propertyTreeMatch,
    });
  }

  const fits = schemas.map((e) => e.nodeFits);
  const failing = counted(fits, 'fails');
  const unchecked = counted(fits, 'unchecked');
  const total = schemas.length;
  let first;
  if (json === 'missing') first = noDocument ? ['unchecked', 'no-document'] : ['fails', 'no-json'];
  else if (json === 'unreadable') first = ['unchecked', 'unreadable-json'];
  else if (!total) first = ['unchecked', 'no-schemas'];
  else if (failing) first = ['fails', 'schemas'];
  else if (unchecked) first = ['unchecked', 'schemas'];
  else first = ['passes', null];

  const wordRow = { outcome: first[0], cause: first[1], failing, unchecked, total };

  const place = await facts.placeOf(key, word);
  const whole = !!place && place.as !== 'element';
  // A part no concept holds: placeOf says element or nothing of it, and its labels say what it is (ADR
  // node-reduction-verdict/0001 Amendment 2, point 1).
  const stray = whole ? null : strayPart(word.node.labels);
  const structure = {
    outcome: whole || stray ? 'fails' : 'passes', cause: whole || stray ? 'part' : null,
    as: stray || (place ? place.as : null), concept: place && !stray ? { tapestryKey: place.concept.tapestryKey, name: place.concept.name } : null,
  };
  const primariesOf = (concept) => forest.primariesOf(concept).map((p) => p.id);
  // In the word page's order, so the first of two concepts with one key gives a field its property node.
  const treesOf = (section) => order.map((k) => concepts.get(k)).filter((c) => c.key === section)
    .map((c) => primariesOf(c.tapestryKey))
    .filter((primaries) => primaries.length)
    .map(forest.fieldsUnder);
  const ownData = mine.json ? ownDataOf(mine.json) : null;
  const taken = ownData ? await facts.takenKeys(key, ownData) : new Set();
  const own = dataRows(mine.json, treesOf, taken);
  const counts = [wordRow, structure, ...Object.values(own),
    ...schemas.flatMap((e) => [e.tapestryJson, e.usable, e.ownSchemas, e.nodeFits, e.propertyTree, e.propertyTreeMatch])];

  // Its Atoms, and whether they say the word's own data still (ADR node-reduction-verdict/0002 Decisions 3 and 4).
  const found = await facts.atomsOf(key);
  const atoms = { count: found.length, match: null, fits: null };
  const said = found.length ? await A.readAtoms(read, found, storedOf, ownData, order) : null;
  if (found.length && !mine.json) {
    atoms.match = { outcome: 'unchecked', cause: 'blocked', unplaced: 0, differences: [] };
    atoms.fits = { outcome: 'unchecked', cause: 'blocked', failing: 0, unchecked: 0, total: 0, checks: [] };
  } else if (found.length) {
    atoms.match = A.matchOf(ownData, said);
    const its = { ...mine, json: A.rebuilt(mine.json, said) };
    const checks = nodes.map((s) => storedCheckOf(s, concepts.get(s.concept), its, storedOf(s.tapestryKey)));
    const [bad, not] = [counted(checks, 'fails'), counted(checks, 'unchecked')];
    const [outcome, cause] = !checks.length ? ['unchecked', 'no-schemas'] : bad ? ['fails', 'schemas'] : not ? ['unchecked', 'schemas'] : ['passes', null];
    atoms.fits = { outcome, cause, failing: bad, unchecked: not, total: checks.length, checks };
  }

  return {
    json,
    reducible: rollUp(counts),
    word: wordRow,
    data: { structure, ...own, nostrFacts: { outcome: 'unchecked', cause: 'not-worked-out' } },
    schemas,
    atoms,
    plan: {
      ownData, treesOf, storedOf, concepts: order, taken, said, under: forest.nodesUnder,
      trees: order.map((k) => ({ tapestryKey: k, name: concepts.get(k).name, key: concepts.get(k).key, primaries: primariesOf(k) })),
    },
  };
}

module.exports = { readinessOf };
