'use strict';
/**
 * What _readiness.js's rules read, for many words at once (story graph-node-reduction #1; ADR graph-node-reduction/0001
 * Decision 1). graph check-reduction-states reads up to 100 words with it.
 *
 *   factsFor(read, keys) → { ...what _readiness.js's factsOf gives, words }: words, a Set of those of `keys` that are words
 *     by graph list-nodes' tests, as in graph check-validation. wordOf answers for these and for their JSON Schema nodes.
 *
 * It reads in shared statements, ten or so whatever the number of words, and keeps what words share: the property trees, each
 * JSON Schema's own checks, and how the concepts sit under each other. What a word's Atoms are is read word by word, for a
 * word that has some.
 *
 * Like the other _*.js modules, it opens nothing when it loads.
 */

const { types, conceptsOf, isReachedWord } = require('./_walk');
const L = require('../../../lib/primaryPropertyLink');
const { rel, headersByKey, holdsNoWords } = require('./_concepts');
const { placementGraph, conceptOrder, wiringRoles, nameOrder } = require('./_conceptParts');
const { schemaNodesOf, storedJsonOf } = require('./_word');
const { KIND } = require('./_nodeRows');
const { treeRowsOf, forestOf, ownDataOf, textsOf } = require('./_reduction');
const A = require('./_atoms');

const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const keyed = (k) => typeof k === 'string' && k !== '' && k !== '{}';
const uniq = (list) => [...new Set(list)];

const nodesStatement = (roles) => `UNWIND $keys AS k
     MATCH (n:TapestryNode {tapestryKey: k})
     WITH n WHERE ${KIND} IS NULL
     OPTIONAL MATCH ${L.coreUp(roles, { c: 'n' })} WHERE (h:ConceptHeader OR h:ListHeader) AND ${L.isCore()}
     WITH n, collect(DISTINCT [type(r), h.tapestryKey]) AS wired
     RETURN n.tapestryKey AS key, coalesce(n.tapestryValue, n.name) AS name, labels(n) AS labels, (n:ConceptHeader OR n:ListHeader) AS header, wired,
            EXISTS { MATCH (n)-[:HAS_TAG]->(:NostrEventTag {type: 'json'}) } AS jsonTag,
            EXISTS { MATCH (n)-[:${A.TYPES.INTO}]->() } AS atoms,
            [(n)-[:HAS_TAG]->(t:NostrEventTag) | t.tapestryKey] AS tags`;

const ENTRIES = 'MATCH (c:TapestryNode) WHERE c.tapestryKey IN $values AND c:GraphChange RETURN c.tapestryKey AS k';

async function factsFor(read, keys) {
  const byType = wiringRoles(rel());
  const held = new Map();
  const storedOf = (k) => { if (!held.has(k)) held.set(k, storedJsonOf(k)); return held.get(k); };

  const nodes = new Map((await read(nodesStatement(Object.keys(byType)), { keys: keys.filter(keyed) })).map((r) => [r.key, r]));
  const reached = await conceptsOf(read, [...nodes.keys()]);
  const words = new Set([...nodes.keys()].filter((k) => isReachedWord(reached, k)));

  // The words' concepts, those concepts' JSON Schema nodes, and what the same two reads say of the JSON Schema nodes.
  const keysOf = (map, of) => uniq([...of].flatMap((k) => (map.get(k) || []).map((c) => c.tapestryKey))).filter(keyed);
  const concepts = keysOf(reached, words);
  const schemas = await schemaNodesOf(read, concepts);
  const schemaKeys = uniq(schemas.map((s) => s.tapestryKey));
  const further = await conceptsOf(read, schemaKeys.filter((k) => !reached.has(k)));
  for (const [k, list] of further) reached.set(k, list);
  const others = keysOf(reached, schemaKeys).filter((k) => !concepts.includes(k));
  schemas.push(...await schemaNodesOf(read, others));
  const headers = new Map((await headersByKey(read, [...concepts, ...others])).map((h) => [h.key, h]));
  const schemasOf = new Map();
  for (const s of schemas) schemasOf.set(s.concept, [...(schemasOf.get(s.concept) || []), { tapestryKey: s.tapestryKey, name: s.name, concept: s.concept }]);

  const placed = concepts.length ? await placementGraph(read) : { headers: [], links: [], wordKey: null };
  const forest = forestOf(await treeRowsOf(read, concepts), storedOf);
  const values = uniq([...words].flatMap((k) => (storedOf(k).json ? textsOf(ownDataOf(storedOf(k).json)) : [])));
  const entries = values.length ? (await read(ENTRIES, { values })).map((r) => r.k) : [];

  const own = new Map();
  return {
    words,
    storedOf,
    placement: async () => placed,
    wordOf: async (key) => {
      const its = (reached.get(key) || []).filter((c) => keyed(c.tapestryKey)).map((c) => {
        const h = headers.get(c.tapestryKey);
        return { tapestryKey: c.tapestryKey, name: c.name, uuid: (h && text(h.uuid)) || null, key: (h && text(h.oKey)) || null };
      }).sort((a, b) => (holdsNoWords(a.uuid) - holdsNoWords(b.uuid)) || nameOrder(a, b));
      return { node: nodes.get(key) || null, concepts: its, schemaNodes: its.flatMap((c) => schemasOf.get(c.tapestryKey) || []) };
    },
    hasJsonTag: (key) => nodes.get(key).jsonTag === true,
    forest: async () => forest,
    ownChecks: async (key, check) => {
      if (!own.has(key)) own.set(key, await check());
      return own.get(key);
    },
    placeOf: async (key, word) => {
      const { header, name, wired } = word.node;
      if (header) return { as: 'conceptHeader', concept: { tapestryKey: key, name: text(name) } };
      const its = wired.filter(([type, h]) => byType[type] && keyed(h));
      const at = (as, k) => ({ as, concept: { tapestryKey: k, name: text((placed.headers.find((h) => h.tapestryKey === k) || {}).name) } });
      if (its.length) {
        const first = conceptOrder(uniq(its.map(([, h]) => h)), placed)[0];
        const roles = its.filter(([, h]) => h === first).map(([type]) => byType[type]);
        return at(Object.values(byType).find((role) => roles.includes(role)), first);
      }
      // A set or a property is known by its labels alone (_reduction.js's strayPart), so no walk looks for its concept.
      return word.concepts.length ? at('element', word.concepts[0].tapestryKey) : null;
    },
    takenKeys: (key) => new Set([key, ...nodes.get(key).tags.filter((t) => typeof t === 'string'), ...entries]),
    atomsOf: async (key) => (nodes.get(key).atoms ? A.atomsOf(read, key) : []),
  };
}

module.exports = { factsFor };
