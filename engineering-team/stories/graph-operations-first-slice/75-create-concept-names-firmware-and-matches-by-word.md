# Story 75: `graph create-concept` names firmware's concepts and matches by word

**Status:** Done
**Created:** 2026-12-10
**Type:** Feature

## Background

An agent asked to model a person's dogs on firmware 1.0.0 called `graph create-concept --name "pet dog"`. Firmware has a `dog` of its own. The answer's `similar` list was empty, because `similar` matches whole names only: "pet dog" equals neither `dog` nor `dogs`. Had the agent asked for `dog`, the answer would have been `already-exists` with firmware's concept, and nothing in it would have said the concept is firmware's or that the property writes refuse it (`firmware-concept`).

ADR 0072 ruled on both gaps. Its Question 3, option C: each `similar` entry and the answer's `concept` say whether the concept is firmware's, and `similar` lists a concept that shares a word with the asked name. Its Question 2, option D: the agent reads the firmware concept and picks a move, and the `already-exists` answer tells it where to read what to do. ADR 0072 left the stop words, and where the word match runs, to this story.

`nearMatches` in `_concepts.js` reads the headers with one statement that matches whole names and returns at most 500 keys, then names each match in code and cuts the list to ten. `K.isFirmware` is the address test every write uses before it refuses `firmware-concept`. `_search.js` holds the words and stop words `graph search` uses.

## User-facing description

As an agent making a concept for a person, I want `graph create-concept` to tell me when a concept is firmware's, and to list the concepts that share a word with the name I asked for, so that I see firmware's `dog` when I ask for `pet dog` and know what to do about it before I write anything else.

## Acceptance criteria

- [x] **AC1: The flag.** The answer's `concept` and each `similar` entry have `firmware`, a boolean: `K.isFirmware` of the header's address. It is true for a firmware concept and false for any other of the instance's own and for every other author's. It is there on `created` and on `already-exists`, and for every `match`.
- [x] **AC2: The note.** An `already-exists` answer whose concept is firmware's has `note`, word for word: `This concept is firmware's own. Writes to its properties or its schema are refused (firmware-concept). The CLI skill's section "Before you make a concept" says what to do.` An `already-exists` answer for any other concept has no `note`. A `created` answer keeps the note it has today.
- [x] **AC3: `shares-word`.** `similar` gains a fourth `match`. A name's words are `_search.js`'s `segments` of it. A concept is `shares-word` when no earlier match names it and one of its two forms, singular or plural, is held in the asked singular or plural, or one of those is held in one of its forms. One form is held in another when its words are a run of the other's words, side by side and in order. So `pet dog` lists `dog`, `pet dogs` lists `dog` through its plural, `dog` lists `pet dog`, and `old coffee house` lists `coffee house`. It holds for firmware's concepts, the instance's own and other authors'.
- [x] **AC4: Words, case, punctuation and stop words.** A word matches a whole word only: `catalog` doesn't list `cat`. Case doesn't count. A hyphen ends a word as a space does: `fast nostr-relay` lists `nostr relay`. An apostrophe or a full stop between two letters, and an underscore, don't end a word: `dog's bed` doesn't list `dog`. The stop words are `_search.js`'s `STOP_WORDS`. A name whose singular is made only of stop words matches nothing by word, by its singular or its plural: `living will` doesn't list `will`, `bill of sale` doesn't list a concept named `of`, and the asked name `will` gets no word matches. Stop words inside a longer name stay in it.
- [x] **AC5: Order and cap.** Each concept is listed once, under the first match that applies: `same-slug`, `same-name`, `plural-swap`, then `shares-word`. The list is sorted in that order, then by address; among `shares-word` entries the instance's own come before other authors'. It is cut to ten. A whole-name match is never dropped for a word match. `moreSimilar` is true when more than ten matched, or when the word read met its limit.
- [x] **AC6: A bounded read.** The whole-name statement and its limit of 500 don't change. The word candidates come from a second statement that returns at most 201 keys, the instance's own first and then the shorter names. It is not sent when the asked name is made only of stop words. The headers of both sets are read in one call. No word candidate takes a whole-name match's place in what is read.
- [x] **AC7: The declaration, and it reaches agents.** `SIMILAR`'s `match` enum holds the four values in the order they sort, and its items require `firmware`. create-concept's result requires `concept.firmware`. Its description names `shares-word` with the two examples, the order, the flag and the note; `note`'s and `moreSimilar`'s descriptions say what they now hold. The /docs entry and the list of operations come from the declaration. `docs/GRAPH_OPERATIONS_CATALOG.md`'s row for `create-concept` says near matches include a concept that shares a word and that the answer says when a concept is firmware's. An agent with the external CLI reads the new match, the flag and the note, and the CLI needed no change.
- [x] **AC8: Nothing else changes.** `K.CONCEPT` has no `firmware`, and update-concept's, declare-shared's, defer-sharing's, wire-to-shared's, describe-concept's, list-concepts' and the delete operations' answers are as they were. create-concept makes the same nodes, records the same change entry, refuses what it refused and signs nothing. No near match stops a create.

## Done when

On an instance with firmware 1.0.0, `graph create-concept --name "pet dog"` lists firmware's `dog` in `similar` with `match: shares-word` and `firmware: true`, and `graph create-concept --name dog` answers `already-exists` with `concept.firmware: true` and the note of AC2. The suite holds each behaviour stack-free with firmware concepts every firmware keeps, and the live check runs the two calls as written.

## Concepts touched

- Every concept header, read by name. None is written.
- `dog` (firmware 1.0.0), in the live check only.

## Out of scope

- The skill's section "Before you make a concept". Another story writes it; this one quotes its title.
- `firmware` on any other operation's answer.
- Saying in an entry which word matched.
- Misspellings, stemming, and matching a slug by word.
- A change to the header scan the whole-name statement already makes.
- A refusal for a name whose address the active firmware names while the instance holds no header there (ADR 0075, open question 1).

## Open questions

Two for the owner, set out in ADR 0075: whether a concept of several words is matched as a run of words (the ADR recommends it), and what create-concept should do with a name at a firmware address the instance has no header for.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0075-create-concept-names-firmware-and-matches-by-word.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/75-create-concept-names-firmware-and-matches-by-word.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/75-create-concept-names-firmware-and-matches-by-word.md`
