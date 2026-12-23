'use strict';
/**
 * graph create-atoms — give a word that can be reduced its Atoms, one for each field of its own data, with their value
 * nodes and the relationships between them (catalog §2; story node-reduction-verdict #2; ADR node-reduction-verdict/0002
 * Decisions 1 to 3 and 5). Nothing is taken out of the word.
 *
 * A write through the write path (src/operations/write.js), with no guard and no afterCommit: no Tapestry JSON changes.
 * The order of its steps is Decision 1's. What it reads and makes is _atoms.js's, and whether the word can be reduced is
 * _readiness.js's, the rules graph check-reduction-readiness answers by, run in this transaction.
 */

const { refusal } = require('../../refusal');
const { CHANGE_ENTRY } = require('../../changes');
const N = require('./_nodes');
const S = require('./_sets');
const A = require('./_atoms');
const { UNKNOWN_NODE } = require('./_word');
const { readinessOf } = require('./_readiness');

const NOT_READY = Object.freeze({ code: 'not-ready', status: 409, when: 'The instance lacks something Atoms need: the concept atom or tapestry value, the superset of one, one that sits under no other set, or one of the relationship types IS_ATOMIZED_INTO, IS_AN_ATOM_OF and HAS_TAPESTRY_VALUE; `missing` names each' });
const NOT_REDUCIBLE = Object.freeze({ code: 'not-reducible', status: 409, when: "The word can't be reduced, by graph check-reduction-readiness's rules; `problems` gives each of its rows that doesn't pass, as { path, message }" });
const WOULD_DIFFER = Object.freeze({ code: 'atoms-would-differ', status: 409, when: "The JSON rebuilt from the Atoms it made isn't the word's own data: a fault in this operation, so nothing is kept" });

/** What a row that doesn't pass says, by its member of the readiness answer. */
const ROW = Object.freeze({
  structure: "it is part of a concept's structure",
  noLists: 'a field is a list',
  keyLengths: 'a value is too long to be a key',
  textValues: "a value can't be a value node",
  tapestryJson: 'the JSON Schema node has no Tapestry JSON that can be read',
  usable: "the JSON Schema can't be used",
  ownSchemas: "the JSON Schema node doesn't fit its own JSON Schemas",
  nodeFits: "the word doesn't fit the JSON Schema",
  propertyTree: "the JSON Schema has no property tree of its own, or several",
  propertyTreeMatch: "the property tree doesn't match the JSON Schema",
});
/** What the word's own row and the property nodes' row say, by cause. */
const WORD_ROW = Object.freeze({
  'no-json': 'the Tapestry LMDB holds no Tapestry JSON for the word',
  'unreadable-json': "the word's Tapestry JSON can't be read",
  'no-document': 'the word is a relationship record that holds no Tapestry JSON',
  'no-schemas': 'the word has no JSON Schema to fit',
  schemas: "the word doesn't fit all its JSON Schemas",
});
const NODES_ROW = Object.freeze({ shared: 'two fields or more share a property node' });
const NO_DATA = 'the word has no data of its own';
const SCHEMA_ROWS = ['tapestryJson', 'usable', 'ownSchemas', 'nodeFits', 'propertyTree', 'propertyTreeMatch'];

function problemsOf({ word, data, schemas }) {
  const out = [];
  const put = (path, row, text, known = row.outcome === 'fails') => {
    if (row.outcome === 'passes') return;
    const fields = [...new Set([...(row.fields || []), ...(row.causes || []).flatMap((c) => c.fields)])];
    out.push({ path, message: `${known ? text : `could not check whether ${text}`}${fields.length ? `: ${fields.join(', ')}` : ''}` });
  };
  // Only `schemas` can be a check that didn't run: every other cause says what the word lacks.
  put('word', word, WORD_ROW[word.cause], word.outcome === 'fails' || word.cause !== 'schemas');
  for (const [name, row] of Object.entries(data)) {
    if (name !== 'nostrFacts') put(`data.${name}`, row, name === 'propertyNodes' ? NODES_ROW[row.cause] || 'a field has no property node' : (row.causes || []).some((c) => c.cause === 'no-data') ? NO_DATA : ROW[name]);
  }
  for (const s of schemas) for (const name of SCHEMA_ROWS) put(`schemas.${s.tapestryKey}.${name}`, s[name], ROW[name]);
  return out;
}

/** What the instance holds for Atoms (_atoms.js's instanceOf), or not-ready, naming what it lacks. */
async function readyFor(read) {
  const at = await A.instanceOf(read);
  if (at.missing.length) {
    throw refusal(NOT_READY.code, `This instance isn't ready for Atoms. It is missing: ${at.missing.join(', ')}. Nothing changed.`, { missing: at.missing });
  }
  return at;
}

module.exports = {
  group: 'graph',
  name: 'create-atoms',
  kind: 'write',
  access: 'owner-and-admins',
  summary: 'Give a word that can be reduced its Atoms: one for each field of its own data, with their value nodes and relationships',
  description: [
    "Makes the Atoms of the word whose tapestryKey is `node`: one for each field of its own data, an object's fields too. Each hangs from the word, or from the Atom of the object its field is in, through `IS_ATOMIZED_INTO`, and points to the field's property node through `IS_AN_ATOM_OF`. Unless the field is an object, it points to its value node through `HAS_TAPESTRY_VALUE`: a node whose tapestryKey is the value itself, made once, or the node that has that key already, whatever kind it is.",
    "Nothing is taken out of the word: its node, its JSON and its relationships stay as they are, and the word may be another author's. Each Atom becomes an element of the concept atom, and each value node an element of tapestry value, with the label TapestryValue. A word with Atoms can't be deleted yet, and nothing takes them out again.",
    'It refuses an instance that lacks the two concepts or the three relationship types, or where a set holds the superset of either concept, since its elements would then be that set\'s too (`not-ready`, with `missing`), and a word that `graph check-reduction-readiness` says can\'t be reduced (`not-reducible`, with `problems`). Before it keeps anything, it rebuilds the word\'s JSON from the Atoms and compares it with the word\'s own data.',
    'Call it with `dryRun: true` first: it does the same work, keeps none of it, and answers `would-create` with the counts. Safe to repeat: a word that has Atoms answers `already-atomized`, with whether they still match it, changing nothing.',
  ].join('\n\n'),
  inputs: {
    node: N.keyInput("The word's tapestryKey"),
    dryRun: { schema: { type: 'boolean' }, description: 'true: keep nothing, and answer what the same call would make (would-create)' },
  },
  result: {
    description: 'What it made, whether the JSON rebuilt from the Atoms is the word\'s own data, and the change entry this call recorded (null when it changed nothing)',
    schema: {
      type: 'object',
      required: ['outcome', 'atoms', 'values', 'match', 'change'],
      properties: {
        outcome: { type: 'string', enum: ['created', 'would-create', 'already-atomized'], description: 'created; would-create for a dry run; already-atomized when the word had Atoms' },
        atoms: { type: 'integer', minimum: 0, description: 'How many Atoms the word has, or would have' },
        values: {
          type: 'object',
          required: ['made', 'shared'],
          description: 'Its values, each counted once however many Atoms point to it; 0 and 0 for already-atomized',
          properties: {
            made: { type: 'integer', minimum: 0, description: 'How many got a node of their own' },
            shared: { type: 'integer', minimum: 0, description: 'How many had a node with that key already' },
          },
        },
        match: A.MATCH,
        change: CHANGE_ENTRY,
      },
    },
  },
  refusals: [NOT_READY, UNKNOWN_NODE, NOT_REDUCIBLE, WOULD_DIFFER],
  guards: [],
  repeatKey: ['node'],

  async apply(inputs, ctx) {
    const { tx } = ctx;
    const read = (cypher, params) => tx.read(cypher, params);
    const key = inputs.node;
    const dryRun = inputs.dryRun === true;

    const found = await readyFor(read);
    for (const k of [...new Set([key, found.atom.header, found.value.header])].sort()) await S.lockNode(tx, k);
    // Again under the locks: what it found may have gone while it waited for them (Amendment 1, point 6).
    const at = await readyFor(read);

    const { plan, ...ready } = await readinessOf(read, key);
    if (ready.atoms.count) {
      return { data: { outcome: 'already-atomized', atoms: ready.atoms.count, values: { made: 0, shared: 0 }, match: ready.atoms.match }, changes: [], dryRun };
    }
    if (ready.reducible.outcome !== 'passes') {
      const problems = problemsOf(ready);
      throw refusal(NOT_REDUCIBLE.code, `This word can't be reduced yet: ${problems.map((p) => p.message).join('; ')}. Nothing changed.`, { problems });
    }

    const { changes, values } = await A.make(tx, key, A.planOf(plan.ownData, plan.treesOf), at);
    const made = await A.atomsOf(read, key);
    const match = A.matchOf(plan.ownData, await A.readAtoms(read, made, plan.storedOf, plan.ownData, plan.concepts));
    if (match.outcome !== 'passes') {
      throw refusal(WOULD_DIFFER.code, `The JSON rebuilt from the Atoms this would make isn't the word's own data${match.differences.length ? `: ${match.differences.map((d) => d.path).join(', ')}` : ''}. Nothing changed.`);
    }
    return { data: { outcome: dryRun ? 'would-create' : 'created', atoms: made.length, values, match }, changes, dryRun };
  },
};
