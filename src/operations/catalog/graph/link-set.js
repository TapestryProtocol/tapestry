'use strict';
/**
 * graph link-set — put an existing set, or a concept's superset, under another parent (catalog §2, Sets; story
 * graph-operations-first-slice #28, AC1–AC3 and AC6; ADR graph-operations-first-slice/0028 Decision 1).
 *
 * A write through the write path: it has no guard, it is safe to repeat by set and parent, it records a change entry
 * when it makes the link, and it signs nothing. After its MERGE, while Neo4j holds both ends' locks, it refuses a link
 * that would leave one a firmware reinstall's prune takes out (Decision 6), or that puts a superset the prune covers
 * below itself (ADR graph-operations-first-slice/0102 Decision 6). Either refusal rolls the link back.
 *
 * A link may close a loop: `parent` may be `set` itself, or below it (story graph-operations-first-slice #102, ADR
 * graph-operations-first-slice/0102 Decisions 1 to 4). Before the MERGE it walks up from `parent` and, when `set` is
 * among what it meets, answers `loop`: the shortest chain of sets from `set` down to `parent`, as the rule
 * class-thread-acyclic named it when it refused one; the note says what the loop means and how to take it out.
 *
 * Before the MERGE it reads the concepts whose class threads reach `parent` and those that reach `set`, each by walking
 * up with _elements.js's conceptsReaching; the answer's `concepts` are the first less the second, with a note naming
 * graph list-misfits (story graph-operations-first-slice #76, ADR graph-operations-first-slice/0072 Question 4). It
 * reads no schema and nothing below `set`: link-set refuses nothing for schemas (ADR 0028). From the same two reads it
 * refuses an end in the class thread of atom or tapestry value, made-elsewhere (ADR node-reduction-verdict/0002 Amendment 1).
 *
 * It locks `parent` before anything in it reads, and refuses a parent no superset reaches, unreached-parent, since by
 * the firmware's R6 a link starts at a set, which a superset reaches (story graph-operations-first-slice #101, ADR
 * graph-operations-first-slice/0101 Decisions 9 and 11). The lock keeps an unlink-set of `parent` from leaving it
 * unreached while this call runs. Nothing reads before the lock.
 *
 * Either end may be a concept's header, which stands for its superset (story graph-operations-first-slice #140, ADR
 * graph-operations-first-slice/0140 Decision 2): a batch's label names a new concept by its header, so one label serves
 * to put the concept under another and to make its elements.
 */

const { CHANGE_ENTRY } = require('../../changes');
const { refusal } = require('../../refusal');
const { REFUSALS: FORMATS } = require('../../formats');
const N = require('./_nodes');
const S = require('./_sets');
const EL = require('./_elements');

const FIRMWARE_PRUNES = Object.freeze({ code: 'firmware-prunes', status: 409, when: "The link would leave a direct link from a firmware concept's superset to a set also below it through another set (the link itself, or one made before), which a firmware reinstall takes out as redundant (a link from word's superset to the superset of a concept the firmware's rule R10 asks it for never counts); or it would close a loop through such a superset, putting it below itself, so that a reinstall would take out every element directly in it and every other set directly under it" });
/** How many sets of a loop the answer names, at most (ADR 0102 Decision 3). */
const LOOP_NAMED = 12;

/** What firmware-prunes says: each link the prune would take out now, and lifecycle seed-firmware. */
async function prunesMessage(read, setNode, parentNode, links) {
  const named = async (key) => S.describe((await S.nodeOf(read, key)) || { key });
  const what = [];
  for (const l of links) {
    what.push(l.isNew
      ? `make a link straight from ${await named(l.parent)} to a set already below it through another set`
      : `leave the earlier link from ${await named(l.parent)} to ${await named(l.set)} redundant, since that set would then be below it through another set too`);
  }
  return `${S.describe(setNode)} under ${S.describe(parentNode)} would ${what.join(', and ')}. A firmware reinstall takes out a direct link from a firmware concept's superset to a set that is also below it through another set, so the link wouldn't last; the set's elements belong to that concept either way. Nothing changed. Firmware's own class threads change through lifecycle seed-firmware.`;
}

/** What firmware-prunes says of a loop through a superset the prune covers, or several (ADR 0102 Decision 6). */
function loopsMessage(setNode, parentNode, loops) {
  const named = loops.map((l) => S.describe(l.node));
  const one = named.length === 1;
  const list = one ? named[0] : `${named.slice(0, -1).join(', ')} and ${named[named.length - 1]}`;
  const what = one ? "a firmware concept's superset, putting it below itself" : "each a firmware concept's superset, putting each below itself";
  const where = one ? 'that superset' : 'each of them';
  return `${S.describe(setNode)} under ${S.describe(parentNode)} would close a loop through ${list}, ${what}. A firmware reinstall takes out a direct link from such a superset to a set that is also below it through another set, and every set on the loop is, so it would take out every element directly in ${where} and every other set directly under it. Nothing changed. Firmware's own class threads change through lifecycle seed-firmware.`;
}

/** The loop a link closes, as the answer gives it (ADR 0102 Decision 3). */
const LOOP = Object.freeze({
  type: 'object',
  nullable: true,
  required: ['length', 'sets'],
  properties: {
    length: { type: 'integer', description: 'How many sets are on the shortest chain from `set` down to `parent`, both counted: 1 for a set under itself' },
    sets: {
      type: 'array',
      items: {
        type: 'object',
        required: ['tapestryKey', 'name'],
        properties: {
          tapestryKey: { type: 'string', description: "The set's tapestryKey" },
          name: { type: 'string', nullable: true, description: "The set's name, or null when it has none" },
        },
      },
      description: `The first ${LOOP_NAMED} sets of that chain, from \`set\` down to \`parent\``,
    },
  },
  description: 'The loop the link closed: the shortest chain of sets from `set` down to `parent`, which is now below every set on it. Null when the link closed none, and on already-linked',
});

/**
 * The loop a link from `parent` to `set` would close, read before it is made → { length, sets } or null: null unless
 * `parent` is `set` or below it (ADR 0102 Decision 3). It walks up from `parent` as the rule class-thread-acyclic did,
 * and gives the chain in the rule's order, from `set` down to `parent`.
 */
async function loopOf(read, { parent, set, setNode, parentNode }) {
  const nodes = new Map([[parent, parentNode], [set, setNode]]);
  if (parent === set) return { length: 1, sets: [{ tapestryKey: set, name: setNode.name }] };
  const up = await S.ancestors(read, parent, { nodes });
  if (!S.isAbove(up, set)) return null;
  const keys = S.chain(up, parent, set).reverse();
  return { length: keys.length, sets: keys.slice(0, LOOP_NAMED).map((k) => ({ tapestryKey: k, name: (nodes.get(k) || {}).name || null })) };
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
 * The concepts whose class threads reach `parent` and don't reach `set`, from _elements.js's conceptsReaching of each end → [{ concept, name }], by name (a header with none last), then by tapestryKey, as conceptsOf sorts them.
 */
function newConcepts({ parent, set }) {
  const had = new Set(set.map((c) => c.concept));
  return parent
    .filter((c) => !had.has(c.concept))
    .map((c) => ({ concept: c.concept, name: c.name }))
    .sort((a, b) => ((a.name === null) - (b.name === null)) || cmp(a.name || '', b.name || '') || cmp(a.concept, b.concept));
}

/** What the note says of the concepts the link brought the elements below `set` into; null for none. */
function conceptsNote(setNode, concepts) {
  if (!concepts.length) return null;
  const named = concepts.map((c) => S.describe({ key: c.concept, name: c.name }));
  const list = named.length === 1 ? named[0] : `${named.slice(0, -1).join(', ')} and ${named[named.length - 1]}`;
  const head = `Every element of ${S.describe(setNode)}, and of the sets below it, is now an instance of ${list}`;
  return concepts.length === 1
    ? `${head} and must fit its schema too. If that concept has a schema, graph list-misfits --concept ${concepts[0].concept} lists the elements that don't fit it, and graph add-to-concept gives an element the section it lacks. link-set checked no schema.`
    : `${head} and must fit each one's schema too. For each of them that has a schema, graph list-misfits --concept <its key> lists the elements that don't fit it, and graph add-to-concept gives an element the section it lacks. link-set checked no schema.`;
}

/**
 * What the note says of the loop the link closed; null for none (ADR 0102 Decision 4). `wasReached` is whether a
 * superset reached `set` before the link: when none did, the link is what reaches it now, and graph unlink-set of it is
 * refused not-empty, so the note names the way on instead.
 */
function loopNote(setNode, parentNode, loop, wasReached) {
  if (!loop) return null;
  const where = loop.length === 1
    ? `${S.describe(setNode)} is now under itself`
    : `the link closed a loop of ${loop.length} sets, from ${S.describe(setNode)} down to ${S.describe(parentNode)}: each set on it is now below every other and holds the others' elements`;
  const start = loop.length === 1 ? where : where.charAt(0).toUpperCase() + where.slice(1);
  const undo = `graph unlink-set --set ${setNode.key} --parent ${parentNode.key}`;
  if (wasReached) return `${start}. ${undo} takes the link out again.`;
  return `${start}. No superset reached ${S.describe(setNode)} before this link, and one reaches it now only through it, so ${undo} is refused until ${S.describe(setNode)} is under another parent a superset reaches (graph link-set).`;
}

/** The answer's note: the concepts' sentence, then the loop's; null when there is neither (ADR 0102 Decision 4). */
function noteOf(setNode, parentNode, concepts, loop, wasReached) {
  const parts = [conceptsNote(setNode, concepts), loopNote(setNode, parentNode, loop, wasReached)].filter(Boolean);
  return parts.length ? parts.join(' ') : null;
}

module.exports = {
  group: 'graph',
  name: 'link-set',
  kind: 'write',
  access: 'owner-and-admins',
  summary: "Put an existing set, or a concept's superset, under another parent",
  description: [
    "Links the set or superset `set` directly under the superset or set `parent`, each named by its tapestryKey: one class-thread link from `parent` to `set`. A concept may be named by its header's tapestryKey at either end, and stands for its superset; `link` answers the superset's key. Every concept whose class thread reaches `parent` then reaches `set`, the sets below it and their elements, which become elements of those concepts too; `set` keeps its other parents. A concept's superset linked under another concept's superset or set claims that every instance of the one concept is an instance of the other, and each instance must then fit both concepts' schemas. Called again with the same two, it changes nothing, records nothing and answers `already-linked`.",
    "`concepts` names each concept the link brought the elements below `set` into: those whose class threads reach `parent` and didn't reach `set` before, each `{ concept, name }`, by name and then tapestryKey. Every element of `set`, and of the sets below it, is now an instance of each and must fit its schema, and `note` says so: `graph list-misfits` on each concept that has a schema finds the elements that don't fit, and `graph add-to-concept` gives an element the section it lacks. The CLI skill's section \"A node in more than one concept\" gives the steps in order. A link inside one concept, such as one between two of its sets, brings none, and a repeat brings none: `concepts` is empty and `note` is null. link-set refuses nothing for schemas; it reads no schema and nothing below `set`.",
    "It refuses a `parent` no superset reaches (`unreached-parent`): one no IS_THE_CONCEPT_FOR link ends at, or at any node above it. By the firmware's rules a link starts at a set, and a set is a superset or a node a superset reaches. Put `parent` under a superset or a set a superset reaches first, or delete it (`graph delete-set`). A set may go under itself, or under one of its own subsets however far down: the link closes a loop, and `loop` names it, `{ length, sets }`, the shortest chain of sets from `set` down to `parent` (the first twelve), or null when the link closed none. Every set on a loop is then below every other and holds the others' elements, and `note` says so and how to take the link out again: `graph unlink-set` with the same `set` and `parent`, or, when no superset reached `set` before the link, `graph link-set` of `set` under another parent first, since until then that unlink-set is refused. It refuses a link that a firmware reinstall would undo: one straight from a firmware concept's superset to a set already below it through another set, one that would leave such an earlier link, or one that closes a loop through such a superset. A concept's Properties Set, as `set` or as `parent`, is refused (`properties-set`): it sits under property's superset and holds the concept's properties, which graph add-property and graph remove-property change. Nothing is signed; `export nostr` is what sends a link out. A link from word's superset to the superset of one of this instance's own concepts whose intension is a JSON schema is the one the firmware's rule R10 asks for, so it is never a reason to refuse: such a superset goes under another concept's, and word's link to it stays. Every other node directly under word's superset, a plain set or a firmware concept's superset, is judged as under any firmware concept's. A link that puts word's superset under a concept's superset, or under a set below one, would close a loop through word's, and is refused `firmware-prunes`.",
  ].join('\n\n'),
  inputs: {
    set: N.keyInput("The tapestryKey of the set to link: a set, a concept's superset, or a concept's header, which stands for its superset"),
    parent: N.keyInput("The tapestryKey of the parent to put it directly under: a superset, a set, or a concept's header, which stands for its superset"),
  },
  result: {
    description: 'The link, whether this call made it or it was there already; the concepts the link brought the elements below `set` into (`concepts`, empty when it brought none); the loop it closed (`loop`, null when it closed none); a `note` saying what each element must now fit and what the loop means (null when there are no concepts and no loop); and the change entry this call recorded (null when it changed nothing)',
    schema: {
      type: 'object',
      required: ['link', 'outcome', 'concepts', 'loop', 'note', 'change'],
      properties: {
        link: S.LINK,
        outcome: { type: 'string', enum: ['linked', 'already-linked'], description: 'linked, or already-linked when the set was directly under the parent before this call' },
        concepts: { type: 'array', items: CONCEPT, description: "The concepts whose class threads reach `parent` and didn't reach `set` before the link, by name (a header with none last), then by tapestryKey. Every element of `set`, and of the sets below it, is now an instance of each. Empty when the link brought none, and on already-linked" },
        loop: LOOP,
        note: { type: 'string', nullable: true, description: 'In words, when `concepts` names one: every element of `set`, and of the sets below it, must now fit each concept\'s schema; `graph list-misfits` on each concept that has a schema finds the elements that don\'t, and `graph add-to-concept` gives an element the section it lacks. Then, when `loop` isn\'t null: the link closed a loop, each set on it is now below every other and holds the others\' elements, and `graph unlink-set` with the same `set` and `parent` takes the link out again; or, when no superset reached `set` before the link, that unlink-set is refused until `set` is under another parent a superset reaches. Null when `concepts` is empty and `loop` is null' },
        change: CHANGE_ENTRY,
      },
    },
  },
  refusals: [S.UNKNOWN_SET_OR_PARENT, S.NOT_A_SET_END, S.NOT_A_PARENT_END, S.PROPERTIES_SET, S.UNREACHED_PARENT, EL.NO_SETS, FIRMWARE_PRUNES, ...FORMATS],
  guards: [],
  repeatKey: ['set', 'parent'],

  async apply(inputs, ctx) {
    // The parent's lock comes first (ADR 0101 Decision 11): an unlink-set of it, which locks it too, runs before this
    // call or after it, so the judging below sees the graph that call leaves. No guard reads before it (ADR 0102).
    const read = (cypher, params) => ctx.tx.read(cypher, params);
    const { setNode, parentNode } = await S.lockedEnds(ctx.tx, { set: inputs.set, parent: inputs.parent }, 'parent');
    // The link's own ends from here on: a concept given by its header is its superset (ADR 0140 Decision 2).
    const set = setNode.key;
    const parent = parentNode.key;
    const link = { set, parent };
    // Before any refusal only a new link could earn, so a repeat never refuses (Decision 1, step 3).
    const repeat = { link, outcome: 'already-linked', concepts: [], loop: null, note: null };
    if (await S.isLinked(read, parent, set)) return { data: repeat, changes: [] };
    // R6: a link starts at a set, which a superset reaches (ADR 0101 Decision 9).
    await S.requireReached(read, parentNode, 'parent');
    // Read before the link is made, each walking up from one end.
    const above = { set: await EL.conceptsReaching(read, set), parent: await EL.conceptsReaching(read, parent) };
    EL.requireSetsAllowed({ set: { key: set, concepts: above.set }, parent: { key: parent, concepts: above.parent } });
    const concepts = newConcepts(above);
    // The loop is read before the MERGE, with the other reads of the graph as it was (ADR 0102 Decision 3). The new link
    // runs from `parent` down to `set`, so it adds nothing above `parent`, and a read after the MERGE would answer the same.
    const loop = await loopOf(read, { parent, set, setNode, parentNode });
    // A set no superset reached before is reached now only through this link, which graph unlink-set then refuses to
    // take out: the note says so (ADR 0102 Decision 4). A set under itself is `parent`, which a superset reaches.
    const wasReached = !loop || loop.length === 1 || (await S.reachedBySuperset(read, set)).reached;
    const before = await S.firmwarePrunes(read, { parent, set });
    const loopsBefore = await S.firmwareLoops(read, { parent, set });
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
    const prunes = await S.firmwarePrunes(read, { parent, set, before });
    if (prunes.length) throw refusal(FIRMWARE_PRUNES.code, await prunesMessage(read, setNode, parentNode, prunes));
    const loops = await S.firmwareLoops(read, { parent, set, before: loopsBefore });
    if (loops.length) throw refusal(FIRMWARE_PRUNES.code, loopsMessage(setNode, parentNode, loops));
    return {
      data: { link, outcome: 'linked', concepts, loop, note: noteOf(setNode, parentNode, concepts, loop, wasReached) },
      changes: [{ change: 'set-linked', type: PROP, from: parent, to: set }],
    };
  },
};
