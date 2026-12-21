'use strict';
/**
 * graph check-reduction-readiness: a word's readiness checklist for the Explorer's tab "Node reduction", worked out in
 * one read (catalog §1; story node-reduction #1; ADR node-reduction/0001 Decisions 1 to 3, Amendment 1). A read: it
 * opens no write transaction, writes nothing, and writes nothing to the store.
 *
 * Its entries are graph list-validation-nodes' rows, in its order (Decision 2). Every row that uses a JSON Schema reads
 * it from that JSON Schema node's Tapestry JSON, never from its json tag (the owner's answers 3 and 8): the schema text
 * is { jsonSchema } of the Tapestry JSON's jsonSchema member, when that member is an object, so readSchema never falls
 * back to the whole object. Every check is _check.js's checkOf, so the rules are those of the word page's marks; only
 * the schema copy differs. Each Tapestry JSON is read once a call, and each schema text compiled once (validatorFor).
 *
 *   row 1 tapestryJson  passes when the store holds the node's Tapestry JSON; fails, cause missing or unreadable
 *   row 2 usable        passes when the jsonSchema member is an object that readSchema reads and validatorFor compiles;
 *                       fails, cause no-section or no-compile (with problem); blocked when row 1 fails
 *   row 3 ownSchemas    the node's Tapestry JSON against its own JSON Schema nodes, one level: passes, fails (checks),
 *                       unchecked (checks, no-schemas); blocked when row 1 fails
 *   row 4 nodeFits      the word's Tapestry JSON against this schema: the check's outcome; blocked by the first of
 *                       tapestryJson, usable and word (the word's Tapestry JSON missing or unreadable) that holds
 *   word                the first row: no-json (no-document for a relationship record with no JSON document, as
 *                       check-node reads one), unreadable-json, no-schemas, then schemas from row 4's outcomes
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { placementGraph, conceptOrder } = require('./_conceptParts');
// The walk up from a node, its refusal of a node no node has, the orders, and the store's entry (ADR
// tapestry-explorer-read/0005 Decision 1).
const { wordOf, nameOrder, schemaOrder, storedJsonOf, isRelationshipRecord, UNKNOWN_NODE } = require('./_word');
const { readSchema } = require('./_schemas');
// The check behind the word page's marks, its compile cache and its answer schema (Decision 4).
const { checkOf, validatorFor, CHECK } = require('./_check');

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
/** The schema text of a JSON Schema node's Tapestry JSON (Decision 3), or null when it holds no jsonSchema object. */
const schemaTextOf = (stored) => (stored.json && isObject(stored.json.jsonSchema) ? JSON.stringify({ jsonSchema: stored.json.jsonSchema }) : null);
const labelOf = (s, concept) => `${concept.name ? `"${concept.name}"` : concept.tapestryKey}'s JSON schema node (${s.tapestryKey})`;
const counted = (checks, outcome) => checks.filter((c) => c.outcome === outcome).length;

const REF = {
  tapestryKey: { type: 'string', description: "The node's tapestryKey" },
  name: { type: 'string', nullable: true, description: 'Its name: its tapestryValue, else its name property; null when it has neither' },
};
const OUTCOME = { type: 'string', enum: ['passes', 'fails', 'unchecked'], description: 'passes, fails, or unchecked when it could not be checked' };
const COUNT = (what) => ({ type: 'integer', minimum: 0, description: what });
const causeOf = (causes, description) => ({ type: 'string', nullable: true, enum: [...causes, null], description });

module.exports = {
  group: 'graph',
  name: 'check-reduction-readiness',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "A word's readiness checklist for node reduction: its Tapestry JSON, and each JSON Schema node with a validation thread to it, read from that node's Tapestry JSON",
  description: [
    "Check whether a word (`node`, its tapestryKey) is ready for node reduction. `schemas` holds an entry for each JSON Schema node `graph list-validation-nodes` lists for the word, in its order, as { tapestryKey, name, concept: { tapestryKey, name, key } }. Every row that uses a JSON Schema reads it from that JSON Schema node's Tapestry JSON in the Tapestry LMDB, its `jsonSchema` member, and from nowhere else: never from its json tag, which `graph check-node` reads.",
    "Each entry has four rows, each { outcome, cause }. `tapestryJson` passes when the Tapestry LMDB holds the JSON Schema node's Tapestry JSON, and fails with cause `missing` or `unreadable`. `usable` passes when its `jsonSchema` member is an object that compiles as a JSON Schema, and fails with cause `no-section` when there is no such object, or `no-compile` with the compile's `problem`. `ownSchemas` checks the JSON Schema node's own Tapestry JSON against each of its own JSON Schema nodes, one level deep, each read from its own Tapestry JSON: it passes when every check passes, fails with cause `checks` when any fails, and could not be checked with cause `checks` when any could not be, or `no-schemas` when it has none; it counts `failing`, `unchecked` and `total`, and gives its `checks`. `nodeFits` checks the word's Tapestry JSON against this JSON Schema and gives its `check`. A row an earlier row stops could not be checked, with cause `blocked`: `usable` and `ownSchemas` when `tapestryJson` fails, and `nodeFits` when `tapestryJson` or `usable` fails or the word's Tapestry JSON is missing or unreadable, with `blockedBy` naming the first of `tapestryJson`, `usable` and `word` that holds. A row that passes has cause null.",
    "`word`, the first row, { outcome, cause, failing, unchecked, total }, fails with cause `no-json` when the Tapestry LMDB holds no Tapestry JSON for the word, or could not be checked with cause `no-document` when the word is a relationship record that holds no JSON document, as `graph check-node` reads one. It could not be checked with cause `unreadable-json` when what the store holds can't be read, or `no-schemas` when `schemas` is empty. Otherwise it fails with cause `schemas` when any `nodeFits` fails, could not be checked with cause `schemas` when any could not be, and else passes. `failing` and `unchecked` count the outcomes of `nodeFits`, and `total` the entries. `json` is `held`, `missing` (no entry, or one with no data) or `unreadable`. Every outcome is `passes`, `fails` or `unchecked`, and each check is as `graph check-node` gives one.",
    "Read from a point of view, the owner's by default or `pov=everyone`: the point of view decides nothing here, and the answer says which it read from. No paging. Changes nothing, the store included.",
  ].join('\n\n'),
  inputs: {
    node: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A word's tapestryKey: check whether it is ready for node reduction" },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The word, the point of view, whether its Tapestry JSON is held, the first row, and an entry for each JSON Schema node with a validation thread to it',
    schema: {
      type: 'object',
      required: ['node', 'pov', 'json', 'word', 'schemas'],
      properties: {
        node: { type: 'string', description: 'The tapestryKey asked' },
        pov: R.POV,
        json: { type: 'string', enum: ['held', 'missing', 'unreadable'], description: "What the store holds for the word: held, missing (no entry, or one with no data), or unreadable (data that isn't an object, or an entry the store can't decode)" },
        word: {
          type: 'object',
          required: ['outcome', 'cause', 'failing', 'unchecked', 'total'],
          description: "The first row: the word's Tapestry JSON is in the Tapestry LMDB and fits each of its JSON Schemas",
          properties: {
            outcome: OUTCOME,
            cause: causeOf(['no-json', 'no-document', 'unreadable-json', 'no-schemas', 'schemas'], "no-json: the store holds no Tapestry JSON for the word; no-document: a relationship record holding no JSON document; unreadable-json: what it holds can't be read; no-schemas: no JSON Schema node; schemas: from the outcomes of nodeFits; null when it passes"),
            failing: COUNT('How many nodeFits fail'),
            unchecked: COUNT('How many nodeFits could not be checked'),
            total: COUNT('How many entries'),
          },
        },
        schemas: {
          type: 'array',
          description: 'One entry for each JSON Schema node with a validation thread to the word, in the order of graph list-validation-nodes',
          items: {
            type: 'object',
            required: ['tapestryKey', 'name', 'concept', 'tapestryJson', 'usable', 'ownSchemas', 'nodeFits'],
            properties: {
              ...REF,
              concept: {
                type: 'object',
                required: ['tapestryKey', 'name', 'key'],
                description: 'The concept it is the JSON Schema for',
                properties: { ...REF, key: { type: 'string', nullable: true, description: "Its header's key, oKeys.singular, else its singular name's; null when it has none" } },
              },
              tapestryJson: {
                type: 'object',
                required: ['outcome', 'cause'],
                description: "Row 1: the Tapestry LMDB holds the JSON Schema node's Tapestry JSON",
                properties: { outcome: OUTCOME, cause: causeOf(['missing', 'unreadable'], "missing: the store holds none; unreadable: what it holds can't be read as JSON; null when it passes") },
              },
              usable: {
                type: 'object',
                required: ['outcome', 'cause', 'problem'],
                description: 'Row 2: its jsonSchema member is a usable JSON Schema',
                properties: {
                  outcome: OUTCOME,
                  cause: causeOf(['no-section', 'no-compile', 'blocked'], "no-section: no jsonSchema member that is an object; no-compile: it doesn't compile; blocked: row 1 fails; null when it passes"),
                  problem: { type: 'string', nullable: true, description: "With cause no-compile, why it can't be used, in _schemas.js's words; else null" },
                },
              },
              ownSchemas: {
                type: 'object',
                required: ['outcome', 'cause', 'failing', 'unchecked', 'total', 'checks'],
                description: "Row 3: the JSON Schema node's Tapestry JSON fits its own JSON Schemas, one level deep",
                properties: {
                  outcome: OUTCOME,
                  cause: causeOf(['checks', 'no-schemas', 'blocked'], 'checks: from its checks; no-schemas: it has no JSON Schema node of its own; blocked: row 1 fails; null when it passes'),
                  failing: COUNT('How many of its checks fail'),
                  unchecked: COUNT('How many of its checks could not be checked'),
                  total: COUNT('How many checks'),
                  checks: { type: 'array', items: CHECK, description: 'One for each of its own JSON Schema nodes, by concept name, then schema name, then tapestryKey; empty when blocked' },
                },
              },
              nodeFits: {
                type: 'object',
                required: ['outcome', 'cause', 'blockedBy', 'check'],
                description: "Row 4: the word's Tapestry JSON fits this JSON Schema",
                properties: {
                  outcome: OUTCOME,
                  cause: causeOf(['blocked'], 'blocked: an earlier row stops it; null when it runs'),
                  blockedBy: { type: 'string', nullable: true, enum: ['tapestryJson', 'usable', 'word', null], description: "The first that holds of row 1 failing, row 2 failing, and the word's Tapestry JSON missing or unreadable; null when it runs" },
                  check: { ...CHECK, nullable: true, description: 'The word checked against this JSON Schema; null when blocked' },
                },
              },
            },
          },
        },
      },
    },
  },
  refusals: [UNKNOWN_NODE, R.UNKNOWN_POV],

  async run(inputs) {
    const key = inputs.node;
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const word = await wordOf(read, key, { keys: true, schemas: true });
    const concepts = new Map(word.concepts.map((c) => [c.tapestryKey, c]));
    const order = concepts.size ? conceptOrder([...concepts.keys()], await placementGraph(read)) : [];
    const at = new Map(order.map((k, i) => [k, i]));

    const held = new Map();
    const storedOf = (k) => { if (!held.has(k)) held.set(k, storedJsonOf(k)); return held.get(k); };
    const mine = storedOf(key);
    const json = mine.json ? 'held' : mine.missing ? 'missing' : 'unreadable';
    // A relationship record with no JSON document, as check-node.js works it out (Amendment 1, point 1).
    let noDocument = false;
    if (mine.missing && isRelationshipRecord(word.concepts)) {
      const tagRows = await read(
        `MATCH (n:TapestryNode {tapestryKey: $key})-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
         RETURN t.tapestryKey AS k LIMIT 1`,
        { key },
      );
      noDocument = tagRows.length === 0;
    }

    /** Row 3's check against one own JSON Schema node; one whose schema text can't be had is built as checkOf builds an unusable one. */
    const ownCheck = (s, concept, stored) => {
      const its = storedOf(s.tapestryKey);
      const text = schemaTextOf(its);
      if (text !== null) return checkOf({ tapestryKey: s.tapestryKey, name: s.name, json: text }, concept, stored);
      const why = its.json ? 'has no jsonSchema section' : its.missing ? 'has no Tapestry JSON in the Tapestry LMDB' : "has a Tapestry JSON that can't be read as JSON";
      return {
        schema: { tapestryKey: s.tapestryKey, name: s.name },
        concept: { tapestryKey: concept.tapestryKey, name: concept.name, key: concept.key },
        olderWordSchema: false, outcome: 'unchecked', cause: 'schema', problem: `${labelOf(s, concept)} ${why}, so its JSON Schema can't be read`, findings: [],
      };
    };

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

      let ownSchemas;
      if (!stored.json) ownSchemas = { outcome: 'unchecked', cause: 'blocked', failing: 0, unchecked: 0, total: 0, checks: [] };
      else {
        const own = await wordOf(read, s.tapestryKey, { keys: true, schemas: true });
        const ownConcepts = new Map(own.concepts.map((c) => [c.tapestryKey, c]));
        const checks = own.schemaNodes.map((o) => ownCheck(o, ownConcepts.get(o.concept), stored)).sort(schemaOrder);
        const failing = counted(checks, 'fails');
        const unchecked = counted(checks, 'unchecked');
        const [outcome, cause] = !checks.length ? ['unchecked', 'no-schemas'] : failing ? ['fails', 'checks'] : unchecked ? ['unchecked', 'checks'] : ['passes', null];
        ownSchemas = { outcome, cause, failing, unchecked, total: checks.length, checks };
      }

      const blockedBy = tapestryJson.outcome === 'fails' ? 'tapestryJson' : usable.outcome === 'fails' ? 'usable' : !mine.json ? 'word' : null;
      let nodeFits;
      if (blockedBy) nodeFits = { outcome: 'unchecked', cause: 'blocked', blockedBy, check: null };
      else {
        const check = checkOf({ tapestryKey: s.tapestryKey, name: s.name, json: text }, concept, mine);
        nodeFits = { outcome: check.outcome, cause: null, blockedBy: null, check };
      }

      schemas.push({
        tapestryKey: s.tapestryKey,
        name: s.name,
        concept: { tapestryKey: concept.tapestryKey, name: concept.name, key: concept.key },
        tapestryJson, usable, ownSchemas, nodeFits,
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

    return {
      node: key,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      json,
      word: { outcome: first[0], cause: first[1], failing, unchecked, total },
      schemas,
    };
  },
};
