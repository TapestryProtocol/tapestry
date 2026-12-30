'use strict';
/**
 * graph check-reduction-readiness: a word's readiness checklist for the Explorer's tab "Node reduction", worked out in
 * one read (catalog §1; story node-reduction #1; ADR node-reduction/0001 Decisions 1 to 3, Amendment 1), and whether the
 * word can be reduced (story node-reduction-verdict #1; ADR node-reduction-verdict/0001). A read: it opens no write
 * transaction, writes nothing, and writes nothing to the store.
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
 *
 * _reduction.js holds the rules of the rest: rows 5 and 6 of an entry (propertyTree, propertyTreeMatch), `data`, the
 * rows about the word's own data, and `reducible`, the answer over every row but data.nostrFacts. This file gives it
 * the property trees of the word's concepts, one statement each, and placeOf the placement already read.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { UNKNOWN_NODE } = require('./_word');
// The check behind the word page's marks, as its answers give one (Decision 4).
const { CHECK } = require('./_check');
const { readinessOf } = require('./_readiness');
const A = require('./_atoms');

const REF = {
  tapestryKey: { type: 'string', description: "The node's tapestryKey" },
  name: { type: 'string', nullable: true, description: 'Its name: its tapestryValue, else its name property; null when it has neither' },
};
const OUTCOME = { type: 'string', enum: ['passes', 'fails', 'unchecked'], description: 'passes, fails, or unchecked when it could not be checked' };
const COUNT = (what) => ({ type: 'integer', minimum: 0, description: what });
const causeOf = (causes, description) => ({ type: 'string', nullable: true, enum: [...causes, null], description });
const TYPE = (where) => ({ description: `Its type in the ${where}: a name, a list of names, or null when it has none there` });
/** A row about the word's data that names the fields it fails on. */
const FIELDS_ROW = (description, cause, says, more = {}) => ({
  type: 'object',
  required: ['outcome', 'cause', 'fields', ...Object.keys(more)],
  description,
  properties: {
    outcome: OUTCOME,
    cause: causeOf([...[].concat(cause), ...(more.unreadable ? ['unreadable', 'too-large'] : []), 'blocked'], `${says}; blocked: the word's Tapestry JSON is missing or unreadable; null when it passes`),
    fields: { type: 'array', items: { type: 'string' }, description: "Each field it fails on, by its path from the section's key, joined with dots, in path order; else empty" },
    ...more,
  },
});

module.exports = {
  group: 'graph',
  name: 'check-reduction-readiness',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "Whether a word can be reduced, and its checklist: its Tapestry JSON, its own data, and each JSON Schema node with a validation thread to it, read from that node's Tapestry JSON",
  description: [
    "Check whether a word (`node`, its tapestryKey) is ready for node reduction. `reducible`, { outcome, notPassing, total }, is the answer: it fails when any row below fails, else could not be checked when any could not be, and else passes. `total` counts every row but `data.nostrFacts`, and `notPassing` those that don't pass. `schemas` holds an entry for each JSON Schema node `graph list-validation-nodes` lists for the word, in its order, as { tapestryKey, name, concept: { tapestryKey, name, key } }. Every row that uses a JSON Schema reads it from that JSON Schema node's Tapestry JSON in the Tapestry LMDB, its `jsonSchema` member, and from nowhere else: never from its json tag, which `graph check-node` reads.",
    "Each entry has six rows, each { outcome, cause }. `tapestryJson` passes when the Tapestry LMDB holds the JSON Schema node's Tapestry JSON, and fails with cause `missing` or `unreadable`. `usable` passes when its `jsonSchema` member is an object that compiles as a JSON Schema, and fails with cause `no-section` when there is no such object, or `no-compile` with the compile's `problem`. `ownSchemas` checks the JSON Schema node's own Tapestry JSON against each of its own JSON Schema nodes, one level deep, each read from its own Tapestry JSON: it passes when every check passes, fails with cause `checks` when any fails, and could not be checked with cause `checks` when any could not be, or `no-schemas` when it has none; it counts `failing`, `unchecked` and `total`, and gives its `checks`. `nodeFits` checks the word's Tapestry JSON against this JSON Schema and gives its `check`. A row an earlier row stops could not be checked, with cause `blocked`: `usable` and `ownSchemas` when `tapestryJson` fails, and `nodeFits` when `tapestryJson` or `usable` fails or the word's Tapestry JSON is missing or unreadable, with `blockedBy` naming the first of `tapestryJson`, `usable` and `word` that holds. A row that passes has cause null.",
    "The last two rows are about the property tree of the entry's concept, where each property node's field name and type come from its own Tapestry JSON. `propertyTree` passes when one primary property of the concept is joined to this JSON Schema node through IS_A_PROPERTY_OF or IS_THE_PRIMARY_PROPERTY_FOR, and fails with cause `none` or `several`; `primaryProperties` lists those joined. `propertyTreeMatch` compares the fields under that primary property with the concept's own section of the JSON Schema. It fails with cause `no-section` when there is no such section, or `differs`, with `differences` listing each field only one of them has (`only`: `schema` or `tree`) or that has another type (`only` null), as { path, only, schemaType, treeType }. Nothing below a field that either of them calls a list, by a type that names `array` and not `object`, is compared. It could not be checked with cause `unreadable` when `unreadable` of the tree's property nodes don't say which field they stand for, `too-large` when the tree has over 1,000 fields, or `blocked`, with `blockedBy` the first of `tapestryJson`, `usable` and `propertyTree` that doesn't pass.",
    "`data` holds six rows about the word's own data: its Tapestry JSON without `graphContext`, `cameFrom` and `installed`, and without `word.wordTypes` and `word.coreMemberOf`. `structure` fails with cause `part` when the word is part of a concept's own structure, `as` saying which part and `concept` whose; `concept` is null for a node labelled Superset, Set, Property or JSONSchema that no concept holds as one. `propertyNodes` fails with cause `no-node`, naming in `fields` each field with no property node at its place, and a section whole when no concept with its key has a primary property; or with cause `shared`, naming the fields that share a property node, whose Atoms couldn't say which field each holds; or could not be checked with cause `unreadable` or `too-large`. `noLists` fails with cause `lists`, naming each field that is a list. `keyLengths` fails with cause `too-long`, naming each text over 1,978 bytes. `textValues`, { outcome, causes }, fails when a value can't be a value node, whose tapestryKey is the value itself: `causes` gives `no-data`, naming no field, when the word has no data of its own, `not-text`, naming each number, true or false, null, empty text, empty object, the text {} and section that isn't an object, and `taken-key`, naming each value that is the key of the word itself, of one of its tags or of a change entry, neither of which may change. Those four could not be checked, with cause `blocked`, when the word's Tapestry JSON is missing or unreadable. `nostrFacts` is not worked out yet, so it always could not be checked.",
    "`word`, the first row, { outcome, cause, failing, unchecked, total }, fails with cause `no-json` when the Tapestry LMDB holds no Tapestry JSON for the word, or could not be checked with cause `no-document` when the word is a relationship record that holds no JSON document, as `graph check-node` reads one. It could not be checked with cause `unreadable-json` when what the store holds can't be read, or `no-schemas` when `schemas` is empty. Otherwise it fails with cause `schemas` when any `nodeFits` fails, could not be checked with cause `schemas` when any could not be, and else passes. `failing` and `unchecked` count the outcomes of `nodeFits`, and `total` the entries. `json` is `held`, `missing` (no entry, or one with no data) or `unreadable`. Every outcome is `passes`, `fails` or `unchecked`, and each check is as `graph check-node` gives one.",
    "`atoms`, { count, match, fits }, is about the Atoms `graph create-atoms` made of the word, and isn't counted in `reducible`. With none, `count` is 0 and the other two are null. `match` compares the JSON rebuilt from them with the word's own data: it fails with cause `differs`, `differences` listing each field that differs as { path, only }, `only` being `word` or `atoms` when one of them alone has it and null when its Atom holds another value or none, and `unplaced` counting the Atoms that no longer say which field they hold. `fits` checks that JSON, with what the graph rebuilds put back, against each JSON Schema of `schemas`: { outcome, cause, failing, unchecked, total, checks }. Both could not be checked, with cause `blocked`, when the word's Tapestry JSON is missing or unreadable.",
    "Read from a point of view, the owner's by default or `pov=everyone`: the point of view decides nothing here, and the answer says which it read from. No paging. Changes nothing, the store included.",
  ].join('\n\n'),
  inputs: {
    node: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A word's tapestryKey: check whether it is ready for node reduction" },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The word, the point of view, whether its Tapestry JSON is held, whether it can be reduced, the first row, the rows about its own data, an entry for each JSON Schema node with a validation thread to it, and its Atoms',
    schema: {
      type: 'object',
      required: ['node', 'pov', 'json', 'reducible', 'word', 'data', 'schemas', 'atoms'],
      properties: {
        node: { type: 'string', description: 'The tapestryKey asked' },
        pov: R.POV,
        json: { type: 'string', enum: ['held', 'missing', 'unreadable'], description: "What the store holds for the word: held, missing (no entry, or one with no data), or unreadable (data that isn't an object, or an entry the store can't decode)" },
        reducible: {
          type: 'object',
          required: ['outcome', 'notPassing', 'total'],
          description: 'Whether the word can be reduced: from every row but data.nostrFacts',
          properties: {
            outcome: OUTCOME,
            notPassing: COUNT('How many of those rows fail or could not be checked'),
            total: COUNT('How many rows: the first row, five of the data rows, and six for each JSON Schema node'),
          },
        },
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
        data: {
          type: 'object',
          required: ['structure', 'propertyNodes', 'noLists', 'keyLengths', 'textValues', 'nostrFacts'],
          description: "The word's own data: its Tapestry JSON without what the graph rebuilds and the install record",
          properties: {
            structure: {
              type: 'object',
              required: ['outcome', 'cause', 'as', 'concept'],
              description: "It isn't part of a concept's own structure",
              properties: {
                outcome: OUTCOME,
                cause: causeOf(['part'], "part: it is part of a concept's own structure; null when it passes"),
                as: { type: 'string', nullable: true, description: 'Where it stands in `concept`, as graph describe-node says it; the part its labels name when no concept holds it as one; else null' },
                concept: { type: 'object', nullable: true, required: ['tapestryKey', 'name'], properties: REF, description: 'The concept it stands in; null when there is none, and for a part that no concept holds' },
              },
            },
            propertyNodes: FIELDS_ROW('Every field has a property node of its own at its place', ['no-node', 'shared'], 'no-node: a field has none; shared: every field has one, and some share one; unreadable: a field has none, and a property node that doesn\'t say its field may stand for it; too-large: a field may have its node in a property tree with over 1,000 fields, which isn\'t searched', {
              unreadable: COUNT('With cause unreadable, how many property nodes don\'t say which field they stand for; else 0'),
            }),
            noLists: FIELDS_ROW('No field is a list', 'lists', 'lists: a field is one'),
            keyLengths: FIELDS_ROW('No value is too long to be a key', 'too-long', 'too-long: a text is over 1,978 bytes in UTF-8'),
            textValues: {
              type: 'object',
              required: ['outcome', 'causes'],
              description: 'Every value can be a value node',
              properties: {
                outcome: OUTCOME,
                causes: {
                  type: 'array',
                  description: 'Why not, one for each cause that holds, not-text first; empty when it passes',
                  items: {
                    type: 'object',
                    required: ['cause', 'fields'],
                    properties: {
                      cause: { type: 'string', enum: ['no-data', 'not-text', 'taken-key', 'blocked'], description: "no-data: the word has no data of its own; not-text: a value is empty, or isn't a text; taken-key: a value is the key of the word, of one of its tags, or of a change entry; blocked: the word's Tapestry JSON is missing or unreadable" },
                      fields: { type: 'array', items: { type: 'string' }, description: 'Each such field, by its path, in path order; empty for no-data and when blocked' },
                    },
                  },
                },
              },
            },
            nostrFacts: {
              type: 'object',
              required: ['outcome', 'cause'],
              description: 'Its nostr facts have a place: not worked out yet, and not counted in reducible',
              properties: { outcome: OUTCOME, cause: causeOf(['not-worked-out'], 'not-worked-out: no rule for it yet') },
            },
          },
        },
        atoms: {
          type: 'object',
          required: ['count', 'match', 'fits'],
          description: 'Its Atoms, which reducible does not count',
          properties: {
            count: COUNT('How many Atoms it has, those in an object included'),
            match: A.MATCH,
            fits: {
              type: 'object',
              nullable: true,
              required: ['outcome', 'cause', 'failing', 'unchecked', 'total', 'checks'],
              description: 'Whether the JSON rebuilt from them fits each of its JSON Schemas; null with no Atoms',
              properties: {
                outcome: OUTCOME,
                cause: causeOf(['schemas', 'no-schemas', 'blocked'], "schemas: from its checks; no-schemas: it has no JSON Schema node; blocked: the word's Tapestry JSON is missing or unreadable; null when it passes"),
                failing: COUNT('How many of its checks fail'),
                unchecked: COUNT('How many of its checks could not be checked'),
                total: COUNT('How many checks'),
                checks: { type: 'array', items: CHECK, description: 'One for each entry of schemas, in its order; empty when blocked' },
              },
            },
          },
        },
        schemas: {
          type: 'array',
          description: 'One entry for each JSON Schema node with a validation thread to the word, in the order of graph list-validation-nodes',
          items: {
            type: 'object',
            required: ['tapestryKey', 'name', 'concept', 'tapestryJson', 'usable', 'ownSchemas', 'nodeFits', 'propertyTree', 'propertyTreeMatch'],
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
              propertyTree: {
                type: 'object',
                required: ['outcome', 'cause', 'primaryProperties'],
                description: 'Row 5: one primary property of the concept is joined to it through IS_A_PROPERTY_OF or IS_THE_PRIMARY_PROPERTY_FOR',
                properties: {
                  outcome: OUTCOME,
                  cause: causeOf(['none', 'several'], 'none: no primary property is joined to it; several: more than one is; null when it passes'),
                  primaryProperties: { type: 'array', items: { type: 'string' }, description: 'The tapestryKeys of those joined to it, in order' },
                },
              },
              propertyTreeMatch: {
                type: 'object',
                required: ['outcome', 'cause', 'blockedBy', 'unreadable', 'differences'],
                description: "Row 6: the property tree and the JSON Schema's section for the concept hold the same fields, of the same types",
                properties: {
                  outcome: OUTCOME,
                  cause: causeOf(['no-section', 'differs', 'blocked', 'unreadable', 'too-large'], "no-section: the JSON Schema has no section under the concept's key; differs: from its differences; blocked: an earlier row stops it; unreadable: a property node doesn't say which field it stands for; too-large: the property tree has over 1,000 fields; null when it passes"),
                  blockedBy: { type: 'string', nullable: true, enum: ['tapestryJson', 'usable', 'propertyTree', null], description: "The first of rows 1, 2 and 5 that doesn't pass; null when it runs" },
                  unreadable: COUNT('With cause unreadable, how many of its property nodes don\'t say which field they stand for; else 0'),
                  differences: {
                    type: 'array',
                    description: 'Each field that differs, in path order; empty unless cause is differs',
                    items: {
                      type: 'object',
                      required: ['path', 'only', 'schemaType', 'treeType'],
                      properties: {
                        path: { type: 'string', description: "The field, from the concept's key, joined with dots" },
                        only: { type: 'string', nullable: true, enum: ['schema', 'tree', null], description: 'schema: only in the JSON Schema; tree: only in the property tree; null: in both, with another type' },
                        schemaType: TYPE('JSON Schema'),
                        treeType: TYPE('property tree'),
                      },
                    },
                  },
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
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const { plan, ...answer } = await readinessOf(read, inputs.node);
    return { node: inputs.node, pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored }, ...answer };
  },
};
