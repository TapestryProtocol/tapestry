'use strict';
/**
 * graph link-set — put an existing set, or a concept's superset, under another parent (catalog §2, Sets; story
 * graph-operations-first-slice #28, AC1–AC3 and AC6; ADR graph-operations-first-slice/0028 Decision 1).
 *
 * A write through the write path: its guard is class-thread-acyclic, it is safe to repeat by set and parent, it records
 * a change entry when it makes the link, and it signs nothing. After its MERGE, while Neo4j holds both ends' locks, it
 * runs the rule again, for a link another writer committed meanwhile (Decision 9), and refuses a link that would leave
 * one a firmware reinstall's prune takes out (Decision 6). Either refusal rolls the link back.
 *
 * Before the MERGE it reads the concepts whose class threads reach `parent` and those that reach `set`, each by walking
 * up with _elements.js's conceptsReaching; the answer's `concepts` are the first less the second, with a note naming
 * graph list-misfits (story graph-operations-first-slice #76, ADR graph-operations-first-slice/0072 Question 4). It
 * reads no schema and nothing below `set`: link-set refuses nothing for schemas (ADR 0028).
 *
 * It locks `parent` before anything in it reads, and refuses a parent no superset reaches, unreached-parent, since by
 * the firmware's R6 a link starts at a set, which a superset reaches (story graph-operations-first-slice #101, ADR
 * graph-operations-first-slice/0101 Decisions 9 and 11). The lock keeps an unlink-set of `parent` from leaving it
 * unreached while this call runs. Its guard reads before the lock; the guard judges cycles, which the lock doesn't bear on.
 */

const { CHANGE_ENTRY } = require('../../changes');
const { refusal } = require('../../refusal');
const { findRule } = require('../../rules');
const N = require('./_nodes');
const S = require('./_sets');
const EL = require('./_elements');

const RULE = 'class-thread-acyclic';
const FIRMWARE_PRUNES = Object.freeze({ code: 'firmware-prunes', status: 409, when: "The link would leave a direct link from a firmware concept's superset to a set also below it through another set (the link itself, or one made before), which a firmware reinstall takes out as redundant" });

/** What firmware-prunes says: each link the prune would take out now, and lifecycle seed-firmware. */
async function prunesMessage(read, setNode, parentNode, links) {
  const named = async (key) => S.describe((await S.nodeOf(read, key)) || { key });
  const what = [];
  for (const l of links) {
    what.push(l.isNew
      ? `make a link straight from ${await named(l.parent)} to a set already below it through another set`
      : `leave the earlier link from ${await named(l.parent)} to ${await named(l.set)} redundant, since that set would then be below it through another set too`);
  }
  return `${S.describe(setNode)} under ${S.describe(parentNode)} would ${what.join(', and ')}. A firmware reinstall takes out a direct link from a firmware concept's superset to a set that is also below it through another set, so the link wouldn't last; the set's elements belong to that concept either way. Nothing changed. Firmware's own class threads change through lifecycle seed-firmware (A10.37).`;
}

/** One concept the link brings the elements below `set` into: its header's key and name. */
const CONCEPT = Object.freeze({
  type: 'object',
  required: ['concept', 'name'],
  properties: {
    concept: { type: 'string', description: "The tapestryKey of the concept's header" },
    name: { type: 'string', nullable: true, description: "The header's name (its tapestryValue, else its name), or null when it has none" },
  },
});

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * The concepts whose class threads reach `parent` and don't reach `set`, read before the link is made, each walking up
 * from one end → [{ concept, name }], by name (a header with none last), then by tapestryKey, as conceptsOf sorts them.
 */
async function newConcepts(read, { parent, set }) {
  const had = new Set((await EL.conceptsReaching(read, set)).map((c) => c.concept));
  return (await EL.conceptsReaching(read, parent))
    .filter((c) => !had.has(c.concept))
    .map((c) => ({ concept: c.concept, name: c.name }))
    .sort((a, b) => ((a.name === null) - (b.name === null)) || cmp(a.name || '', b.name || '') || cmp(a.concept, b.concept));
}

/** What the answer's note says for the concepts the link brought the elements below `set` into; null for none. */
function noteOf(setNode, concepts) {
  if (!concepts.length) return null;
  const named = concepts.map((c) => S.describe({ key: c.concept, name: c.name }));
  const list = named.length === 1 ? named[0] : `${named.slice(0, -1).join(', ')} and ${named[named.length - 1]}`;
  const head = `Every element of ${S.describe(setNode)}, and of the sets below it, is now an instance of ${list}`;
  return concepts.length === 1
    ? `${head} and must fit its schema too. If that concept has a schema, graph list-misfits --concept ${concepts[0].concept} lists the elements that don't fit it, and graph add-to-concept gives an element the section it lacks. link-set checked no schema.`
    : `${head} and must fit each one's schema too. For each of them that has a schema, graph list-misfits --concept <its key> lists the elements that don't fit it, and graph add-to-concept gives an element the section it lacks. link-set checked no schema.`;
}

module.exports = {
  group: 'graph',
  name: 'link-set',
  kind: 'write',
  access: 'owner-and-admins',
  summary: "Put an existing set, or a concept's superset, under another parent",
  description: [
    "Links the set or superset `set` directly under the superset or set `parent`, each named by its tapestryKey: one class-thread link from `parent` to `set`. Every concept whose class thread reaches `parent` then reaches `set`, the sets below it and their elements, which become elements of those concepts too; `set` keeps its other parents. A concept's superset linked under another concept's superset or set claims that every instance of the one concept is an instance of the other, and each instance must then fit both concepts' schemas. Called again with the same two, it changes nothing, records nothing and answers `already-linked`.",
    "`concepts` names each concept the link brought the elements below `set` into: those whose class threads reach `parent` and didn't reach `set` before, each `{ concept, name }`, by name and then tapestryKey. Every element of `set`, and of the sets below it, is now an instance of each and must fit its schema, and `note` says so: `graph list-misfits` on each concept that has a schema finds the elements that don't fit, and `graph add-to-concept` gives an element the section it lacks. The CLI skill's section \"A node in more than one concept\" gives the steps in order. A link inside one concept, such as one between two of its sets, brings none, and a repeat brings none: `concepts` is empty and `note` is null. link-set refuses nothing for schemas; it reads no schema and nothing below `set`.",
    "It refuses a `parent` no superset reaches (`unreached-parent`): one no IS_THE_CONCEPT_FOR link ends at, or at any node above it. By the firmware's rules a link starts at a set, and a set is a superset or a node a superset reaches. Put `parent` under a superset or a set a superset reaches first, or delete it (`graph delete-set`). It refuses a cycle (the rule `class-thread-acyclic`): a `parent` that is `set` itself, or already below it in the class thread, naming the chain of sets from `set` down to `parent`. It also refuses a link that a firmware reinstall would undo: one straight from a firmware concept's superset to a set already below it through another set, or one that would leave such an earlier link. A concept header is not a set: pass its superset's tapestryKey. Nothing is signed; `export nostr` is what sends a link out.",
  ].join('\n\n'),
  inputs: {
    set: N.keyInput("The tapestryKey of the set to link: a set, or a concept's superset"),
    parent: N.keyInput('The tapestryKey of the parent to put it directly under: a superset or a set'),
  },
  result: {
    description: 'The link, whether this call made it or it was there already; the concepts the link brought the elements below `set` into (`concepts`, empty when it brought none), with a `note` saying what each element must now fit (null when it brought none); and the change entry this call recorded (null when it changed nothing)',
    schema: {
      type: 'object',
      required: ['link', 'outcome', 'concepts', 'note', 'change'],
      properties: {
        link: S.LINK,
        outcome: { type: 'string', enum: ['linked', 'already-linked'], description: 'linked, or already-linked when the set was directly under the parent before this call' },
        concepts: { type: 'array', items: CONCEPT, description: "The concepts whose class threads reach `parent` and didn't reach `set` before the link, by name (a header with none last), then by tapestryKey. Every element of `set`, and of the sets below it, is now an instance of each. Empty when the link brought none, and on already-linked" },
        note: { type: 'string', nullable: true, description: 'In words, when `concepts` names one: every element of `set`, and of the sets below it, must now fit each concept\'s schema; `graph list-misfits` on each concept that has a schema finds the elements that don\'t, and `graph add-to-concept` gives an element the section it lacks. Null when `concepts` is empty' },
        change: CHANGE_ENTRY,
      },
    },
  },
  refusals: [S.UNKNOWN_SET_OR_PARENT, S.NOT_A_SET, S.NOT_A_PARENT, S.UNREACHED_PARENT, FIRMWARE_PRUNES],
  guards: [{ rule: RULE, items: (inputs) => [{ set: inputs.set, parent: inputs.parent }] }],
  repeatKey: ['set', 'parent'],

  async apply(inputs, ctx) {
    const { set, parent } = inputs;
    // The parent's lock comes first (ADR 0101 Decision 11): an unlink-set of it, which locks it too, runs before this
    // call or after it, so the judging below sees the graph that call leaves.
    await S.lockNode(ctx.tx, parent);
    const read = (cypher, params) => ctx.tx.read(cypher, params);
    const { setNode, parentNode } = await S.requireEnds(ctx.tx, { set, parent });
    const link = { set, parent };
    // Before any refusal only a new link could earn, so a repeat never refuses (Decision 1, step 3).
    const repeat = { link, outcome: 'already-linked', concepts: [], note: null };
    if (await S.isLinked(read, parent, set)) return { data: repeat, changes: [] };
    // R6: a link starts at a set, which a superset reaches (ADR 0101 Decision 9).
    await S.requireReached(read, parentNode, 'parent');
    const concepts = await newConcepts(read, { parent, set });
    const before = await S.firmwarePrunes(read, { parent, set });
    const { PROP } = S.aliases();
    const { counters, rows } = await ctx.tx.run(
      `MATCH (a:TapestryNode {tapestryKey: $from}) WHERE NOT a:GraphChange
       MATCH (b:TapestryNode {tapestryKey: $to}) WHERE NOT b:GraphChange
       MERGE (a)-[r:\`${PROP}\`]->(b)
       RETURN count(r) AS n`,
      { from: parent, to: set },
    );
    // It made none and found none: another write deleted a node since it was found.
    if (!counters.relationshipsCreated) await N.requireLink(ctx.tx, rows, [['set', set], ['parent', parent]]);
    // A repeat that raced this call made it first.
    if (!counters.relationshipsCreated) return { data: repeat, changes: [] };
    const rule = findRule(RULE);
    const found = await rule.violations([{ set, parent }], read);
    if (found.length) throw refusal(found[0].code, found[0].message, { rule: rule.name });
    const prunes = await S.firmwarePrunes(read, { parent, set, before });
    if (prunes.length) throw refusal(FIRMWARE_PRUNES.code, await prunesMessage(read, setNode, parentNode, prunes));
    return {
      data: { link, outcome: 'linked', concepts, note: noteOf(setNode, concepts) },
      changes: [{ change: 'set-linked', type: PROP, from: parent, to: set }],
    };
  },
};
