'use strict';
/**
 * graph unlink-set — take a set out from under one of its parents (catalog §2, Sets; story
 * graph-operations-first-slice #28, AC4–AC6; ADR graph-operations-first-slice/0028 Decision 1; story #101, ADR
 * graph-operations-first-slice/0101 Decisions 4 to 8).
 *
 * A write through the write path: it has no guard, it is safe to repeat by set and parent, it records a change entry
 * when it takes the link out, and it signs nothing. It leaves alone the links firmware makes and the ones a peer's event
 * claims (ADR 0028 Decisions 6 and 7). It locks the set before it reads anything (Amendments 2 and 3). It removes every
 * copy of the link, since older paths could have made two, then judges once, by the firmware's R6, the graph the call
 * would leave: when no superset reaches the set any more and it holds an element or a set, it refuses not-empty, which
 * rolls the delete back (ADR 0101 Decision 4). Its answer says whether a superset still reaches the set (`reached`).
 * When one does, it locks the nodes between the set and that superset and reads again, until a read's path holds no node
 * it hasn't locked, so no other call takes a link of that path before this one commits (story graph-operations-first-slice
 * #102, ADR graph-operations-first-slice/0102 Decisions 8 to 10).
 * When the set's own letter still names the parent, its answer says so: export nostr sends a new one for a letter the
 * assistant signed, and answers owner-signed for the owner's (D2).
 * The link from word's superset to the superset of a concept owed it, which the firmware's R10 asks for, it refuses to
 * take out (word-link), and when the set is such a superset and the call leaves no link from word's superset to it, it
 * merges one (`wordLink`), so its elements stay instances of word (story graph-operations-first-slice #104, ADR
 * graph-operations-first-slice/0104 Decisions 9 to 11).
 */

const { CHANGE_ENTRY } = require('../../changes');
const { refusal } = require('../../refusal');
const { REFUSALS: FORMATS } = require('../../formats');
const N = require('./_nodes');
const S = require('./_sets');
const K = require('./_concepts');
const FS = require('./_firmwareSafety');

const FIRMWARE_LINK = Object.freeze({ code: 'firmware-link', status: 409, when: `The link is one firmware made, which the installed-firmware list names, or, while firmware has no list, one firmware may have made; it stays as firmware made it until lifecycle seed-firmware; ${FS.LOCK_WHEN}` });
const PEER_LINK = Object.freeze({ code: 'peer-link', status: 409, when: "The link is one another author's event claims (their set's s tag names the parent), which the instance records as theirs; whether it counts is decided per point of view" });
const NOT_EMPTY = Object.freeze({ code: 'not-empty', status: 409, when: 'Without the link no superset would reach the set, and it holds an element or a set: by the firmware\'s rules a node that holds one must be a set, which a superset reaches. The refusal names the set, the parent it stays under and what it holds' });

const WORD_LINK = Object.freeze({ code: 'word-link', status: 409, when: "The link runs from word's superset to the superset of one of this instance's own concepts whose intension is a JSON schema: the firmware's rule R10 asks for it, so that the concept's elements are instances of word. graph delete-concept takes it with the concept" });

const LETTERS = Object.freeze({
  type: 'array',
  description: "The instance's own letters that still name the parent: the set's event, signed by this instance's assistant or owner, whose s tag names it. export nostr sends one that matches when the assistant signed it, and answers owner-signed and leaves it as it is when the owner did",
  items: {
    type: 'object',
    required: ['address', 'says'],
    properties: {
      address: { type: 'string', description: "The letter's address: the set's uuid" },
      says: { type: 'string', description: 'What it still says, in words' },
    },
  },
});

module.exports = {
  group: 'graph',
  name: 'unlink-set',
  kind: 'write',
  access: 'owner-and-admins',
  summary: 'Take a set out from under one of its parents',
  description: [
    "Takes out the class-thread link from the superset or set `parent` to the set or superset `set`, each named by its tapestryKey: every copy of it there is, with their count in the change entry when there is more than one. A concept may be named by its header's tapestryKey at either end, and stands for its superset; `link` answers the superset's key. `set` stays under its other parents, and an element that `parent`'s concepts reached only through this link is no longer one of their elements. Called again, or when `set` isn't directly under `parent`, it changes nothing, records nothing and answers `already-unlinked`.",
    "It judges the graph the call would leave by the firmware's rule R6: every element link and every class-thread link starts at a set, and a set is a superset or a node a superset reaches through class-thread links. So a set may leave its last parent once it holds nothing. When no superset would reach `set` without this link and `set` holds an element or a set, whoever wrote it, the call is refused `not-empty`, naming what it holds: link the set under another parent first (graph link-set), or empty it. A concept's superset is reached at itself, so it leaves its last parent whatever it holds. On a loop, where each set is below every other, the link to take out is one whose removal leaves each set that holds something reached: the link that closed the loop is, while the link from a superset down into the loop is refused `not-empty` when the loop would hang from nothing.",
    "`reached` says whether a superset still reaches `set`, on both outcomes. `false` after `unlinked` means none does and the set holds nothing: no class thread reaches it, and no write puts anything under it until `graph link-set` puts it under a parent again; `graph delete-set` deletes it. A repeat of the call that left it so answers `already-unlinked` with `reached: false`. On `already-unlinked`, `false` can also be a set an old route left under no superset with elements or sets in it, which `graph link-set` mends by putting it under a parent a superset reaches.",
    "It leaves alone a link firmware's definition makes, and a link another author's event claims, which the instance records as theirs. A concept's Properties Set, as `set` or as `parent`, is refused (`properties-set`): its place under property's superset follows the concept's properties, which graph add-property and graph remove-property change. When the set's own letter, an event this instance signed, still names `parent` in its `s` tag, `letters` says so. Nothing is signed.",
    "It refuses (`word-link`) to take out the link from word's superset to the superset of one of this instance's own concepts whose intension is a JSON schema: the firmware's rule R10 asks for that link, so that the concept's elements are instances of word, and graph delete-concept takes it with the concept. When `set` is such a superset and the call leaves no link to it from word's superset, as when it sat under word's only through `parent`, the call merges one and records it beside the removal; `wordLink` is then `restored`, and null otherwise. It merges none when `set` is above word's superset, since the link would close a loop through word's superset, which graph link-set refuses: `wordLink` is null, and `note` says so and that the concept's elements are then no instances of word until word's superset is taken out from under `set`. `note` is null otherwise.",
  ].join('\n\n'),
  inputs: {
    set: N.keyInput("The tapestryKey of the set to take out: a set, a concept's superset, or a concept's header, which stands for its superset"),
    parent: N.keyInput("The tapestryKey of the parent to take it out from under: a superset, a set, or a concept's header, which stands for its superset"),
  },
  result: {
    description: "The link, whether this call took it out or it wasn't there, whether a superset still reaches the set, the instance's own letters that still name the parent, and the change entry this call recorded (null when it changed nothing)",
    schema: {
      type: 'object',
      required: ['link', 'outcome', 'reached', 'wordLink', 'note', 'letters', 'change'],
      properties: {
        link: S.LINK,
        outcome: { type: 'string', enum: ['unlinked', 'already-unlinked'], description: "unlinked, or already-unlinked when the set wasn't directly under the parent" },
        reached: { type: 'boolean', description: "Whether a superset reaches the set now: an IS_THE_CONCEPT_FOR link ends at it or at a node above it. false after unlinked: it holds nothing, and graph link-set puts it under a parent again or graph delete-set deletes it. false on already-unlinked can also be a set an old route left unreached that holds elements or sets, which graph link-set mends" },
        wordLink: { type: 'string', nullable: true, enum: ['restored'], description: "restored when the call merged a link from word's superset to `set`, the superset of a concept owed it that the call would otherwise have left outside word's; null otherwise, and on already-unlinked" },
        note: { type: 'string', nullable: true, description: "Set when `set` is owed word's link, the call left it with none, and the link wasn't merged because `set` is above word's superset, where it would close a loop through word's: says so and what that leaves. null otherwise" },
        letters: LETTERS,
        change: CHANGE_ENTRY,
      },
    },
  },
  refusals: [S.UNKNOWN_SET_OR_PARENT, S.NOT_A_SET_END, S.NOT_A_PARENT_END, S.PROPERTIES_SET, FIRMWARE_LINK, PEER_LINK, WORD_LINK, NOT_EMPTY, ...FORMATS],
  guards: [],
  repeatKey: ['set', 'parent'],

  async apply(inputs, ctx) {
    // A relationship's DELETE doesn't lock its ends (the live check, ADR 0028 Amendment 2), so the set is locked before
    // anything here reads (Amendment 3, item 1): two unlink-sets of one set then run one after the other, and the
    // judging below sees the other's delete. A key that names no node locks nothing, and unknown-node follows.
    const read = (cypher, params) => ctx.tx.read(cypher, params);
    const { setNode, parentNode } = await S.lockedEnds(ctx.tx, { set: inputs.set, parent: inputs.parent }, 'set');
    // The link's own ends from here on: a concept given by its header is its superset (ADR 0140 Decision 2).
    const set = setNode.key;
    const parent = parentNode.key;
    const link = { set, parent };
    const already = async () => ({ data: { link, outcome: 'already-unlinked', reached: (await S.reachedBySuperset(read, set)).reached, wordLink: null, note: null, letters: [] }, changes: [] });
    if (!(await S.isLinked(read, parent, set))) return already();
    // Firmware's lock follows the owner's firmware safety switch (ADR firmware-safety-switch/0002 § 2).
    const made = await S.isFirmwareLink(read, parentNode, setNode);
    if (made && FS.firmwareLocked()) {
      const which = `The link from ${S.describe(parentNode)} to ${S.describe(setNode)}`;
      if (made.part === 'unlisted') throw FS.lockRefusal(FIRMWARE_LINK.code, `${which} may be firmware's own: ${made.what} So it isn't taken out. Nothing changed.`);
      throw FS.lockRefusal(FIRMWARE_LINK.code, `${which} is firmware's own: it comes from ${made.what}. Firmware's class threads stay as firmware made them, and a firmware reinstall can put the link back, so it isn't taken out. Nothing changed. Firmware changes through lifecycle seed-firmware.`);
    }
    const claim = await S.peerClaim(read, parentNode, setNode);
    if (claim) {
      throw refusal(PEER_LINK.code, `The link from ${S.describe(parentNode)} to ${S.describe(setNode)} is a peer's claim: the set's own event, ${claim.address}, signed by ${claim.author}, names ${parentNode.uuid} as its parent in its s tag. The instance records a peer's claims as theirs, and the next pull of their class thread would record this one again; whether it counts is decided per point of view, when the graph is read. Nothing changed.`);
    }
    // Word's link (ADR 0104 Decisions 9 and 10): read only when `set` is a superset, so a plain set's reads are as before.
    const word = S.kindOf(setNode) === 'superset' ? await K.wordSuperset(read) : null;
    const owed = word && (await K.owedWordLink(read, [set])).has(set);
    if (owed && parent === word) {
      throw refusal(WORD_LINK.code, `The link from ${S.describe(parentNode)}, word's superset, to ${S.describe(setNode)} is the one the firmware's rule R10 asks for: the concept's intension is a JSON schema, so its elements must be instances of word, and this link is what makes them so. Nothing changed. graph delete-concept takes the link with the concept.`);
    }
    const { PROP } = S.aliases();
    const { counters } = await ctx.tx.run(
      `MATCH (a:TapestryNode {tapestryKey: $from})-[r:\`${PROP}\`]->(b:TapestryNode {tapestryKey: $to})
       WHERE NOT a:GraphChange AND NOT b:GraphChange
       DELETE r
       RETURN count(r) AS removed`,
      { from: parent, to: set },
    );
    const removed = counters.relationshipsDeleted;
    // An unlink that raced this call took it out first.
    if (!removed) return already();
    // The judging, after the delete and under the set's lock (ADR 0101 Decision 4): the graph as the call would leave it.
    // When a superset reaches the set, the nodes between are locked and the reach read again, until a read's path holds
    // no node this call hasn't locked (ADR 0102 Decision 8): no other call can then take a link of that path. Each round
    // locks one node more at least, so the rounds end; a set directly under a superset locks nothing.
    const locked = new Set([set]);
    let reach = await S.reachedBySuperset(read, set);
    for (;;) {
      if (!reach.reached) break;
      const fresh = [...new Set(reach.path.filter((k) => !locked.has(k)))].sort();
      if (!fresh.length) break;
      await S.lockNodes(ctx.tx, fresh);
      for (const k of fresh) locked.add(k);
      reach = await S.reachedBySuperset(read, set);
    }
    const { reached } = reach;
    if (!reached) {
      const held = await S.holdsOf(read, set);
      if (held.elements.count || held.sets.count) {
        throw refusal(NOT_EMPTY.code, `${S.describe(setNode)} stays under ${S.describe(parentNode)}: without that link no superset would reach it, and it holds ${S.heldWords(held)}. By the firmware's rules a node that holds an element or a set must be a set, which a superset reaches. Nothing changed. Link it under another parent first (graph link-set), or empty it.`, { input: 'set' });
      }
    }
    // Decision 10: a superset owed word's link that the call leaves with none gets one, under the set's lock alone. Not
    // when `set` is above word's superset: the link would close a loop through word's, which link-set refuses
    // (Decision 8). The walk is up from word's superset, which nothing is above on a graph the operations made.
    let wordLink = null;
    let note = null;
    const changes = [];
    if (owed && !(await S.isLinked(read, word, set))) {
      if (S.isAbove(await S.ancestors(read, word), set)) {
        note = `${S.describe(setNode)} is owed a link from word's superset (${word}), which the firmware's rule R10 asks for, and the call left it with none. None was merged: ${S.describe(setNode)} is above word's superset, so the link would close a loop through word's superset, which graph link-set refuses. Until word's superset is taken out from under it (graph unlink-set), the concept's elements are no instances of word; lifecycle migrate word-over-concepts counts it as would-loop.`;
      } else {
        await S.linkUnder(ctx.tx, word, set);
        wordLink = 'restored';
      }
    }
    const letters = await S.ownLetters(read, parentNode, setNode);
    const change = { change: 'set-unlinked', type: PROP, from: parent, to: set };
    if (removed > 1) change.count = removed;
    changes.push(change);
    if (wordLink) changes.push({ change: 'set-linked', type: PROP, from: word, to: set });
    return { data: { link, outcome: 'unlinked', reached, wordLink, note, letters }, changes };
  },
};
