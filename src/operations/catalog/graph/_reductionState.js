'use strict';
/**
 * A word's state on the Explorer's Node Reduction, and what is in its way, from the answer of _readiness.js's readinessOf
 * (story graph-node-reduction #1; ADR graph-node-reduction/0001 Decisions 2 and 3).
 *
 *   stateOf(answer) → { state, part, atoms, reasons }
 *     state    reduced, it has Atoms; part, it is part of a concept's structure; ready, it can be reduced; not-ready
 *     part     which part, as `structure` says; null for another state
 *     atoms    { count, current } for reduced: current is false when they differ from the word's data or the JSON rebuilt
 *              from them fails a JSON Schema, null when that can't be told, else true; null for another state
 *     reasons  for not-ready, one for each row that doesn't pass, in REASONS order: { reason, names, more }, names the first
 *              NAMED fields or concepts behind it, null for a concept with no name, and more how many there are beside
 *   REASONS    every reason
 *
 * A row that waits for another (cause blocked) gives no reason: the other row does. Pure.
 */

const REASONS = Object.freeze(['list', 'schema-fails', 'no-json', 'too-long', 'not-text', 'fails', 'no-property-node', 'tree-differs', 'schema-unusable',
  'schema-unchecked', 'no-schema', 'shared-property-node', 'tree-unreadable', 'no-data', 'taken-value']);
const NAMED = 3;

const NO_JSON = ['no-json', 'no-document', 'unreadable-json'];
const TEXTS = { 'not-text': 'not-text', 'taken-key': 'taken-value', 'no-data': 'no-data' };
const waits = (row) => row.outcome === 'passes' || row.cause === 'blocked';

function reasonsOf({ word, data, schemas }) {
  const found = new Map();
  const add = (reason, names = []) => found.set(reason, new Set([...(found.get(reason) || []), ...names]));

  if (NO_JSON.includes(word.cause)) add('no-json');
  if (word.cause === 'no-schemas') add('no-schema');
  if (!waits(data.noLists)) add('list', data.noLists.fields);
  if (!waits(data.keyLengths)) add('too-long', data.keyLengths.fields);
  for (const c of data.textValues.causes) if (c.cause !== 'blocked') add(TEXTS[c.cause], c.fields);
  const nodes = data.propertyNodes;
  if (!waits(nodes)) add(nodes.outcome === 'unchecked' ? 'tree-unreadable' : nodes.cause === 'shared' ? 'shared-property-node' : 'no-property-node', nodes.fields);

  for (const s of schemas) {
    const its = (row, fails, unchecked) => { if (!waits(row)) add(row.outcome === 'fails' ? fails : unchecked, [s.concept.name]); };
    its(s.tapestryJson, 'schema-unusable', 'schema-unusable');
    its(s.usable, 'schema-unusable', 'schema-unusable');
    its(s.ownSchemas, 'schema-fails', 'schema-unchecked');
    its(s.nodeFits, 'fails', 'schema-unusable');
    its(s.propertyTree, 'tree-differs', 'tree-unreadable');
    its(s.propertyTreeMatch, 'tree-differs', 'tree-unreadable');
  }
  return REASONS.filter((r) => found.has(r)).map((reason) => {
    const names = [...found.get(reason)];
    return { reason, names: names.slice(0, NAMED), more: Math.max(0, names.length - NAMED) };
  });
}

function stateOf(answer) {
  const { atoms, data, reducible } = answer;
  const is = (state, more = {}) => ({ state, part: null, atoms: null, reasons: [], ...more });
  if (atoms.count) {
    const rows = [atoms.match, atoms.fits];
    const current = rows.some((r) => r.outcome === 'fails') ? false : rows.every((r) => r.outcome === 'passes') ? true : null;
    return is('reduced', { atoms: { count: atoms.count, current } });
  }
  if (data.structure.outcome !== 'passes') return is('part', { part: data.structure.as });
  if (reducible.outcome === 'passes') return is('ready');
  return is('not-ready', { reasons: reasonsOf(answer) });
}

module.exports = { stateOf, REASONS };
