# ADR 0075: `graph create-concept` names firmware's concepts and matches by word

**Status:** Accepted (the decider, 2026-12-10, every recommendation as written)
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/75-create-concept-names-firmware-and-matches-by-word.md`
**Amends:** ADR graph-operations-first-slice/0016, Decision 8 (`similar`) and its statement C8, and Decision 7's `note`
**Builds on:** ADR graph-operations-first-slice/0072 (Questions 2 and 3, accepted; open question 2), 0016 (create-concept, `similar`), 0008 (`graph search`'s words and stop words)

## Context

1. **What ADR 0072 ruled.** Question 3, option C: each `similar` entry and the answer's `concept` gain `firmware`, and `similar` gains a fourth match, `shares-word`, sorted after the three whole-name matches. Question 2, option D: an agent reads the firmware concept and picks a move, and an `already-exists` answer for a firmware concept says so in its note. ADR 0072 left two things to this story: the stop words (its open question 2), and whether the word match runs in the query or in code.
2. **How `similar` is read today.** `nearMatches` in `_concepts.js` sends one statement, C8. It reads every `ConceptHeader` and `ListHeader` with its `names` and `slug` tags, keeps those whose lowercased name, names or slug equals the asked singular or plural, and returns at most 500 keys in key order. `headersByKey` then reads those headers, each with its `slug`, `names`, `json` and `description` tags. Code names the match, sorts by match and then by address, and cuts the list to `MAX_SIMILAR`, ten. `moreSimilar` is true when more than ten matched.
3. **How a name is read.** `headerOf` takes a concept's singular from its `names` tag, then its JSON's `oNames`, then the node's `name`. It takes the plural from the `names` tag's second value, then the JSON. C8 tests the node's `name` and the `names` tag. A header whose names are only in its JSON is not found by C8 today.
4. **The firmware test.** `K.isFirmware(uuid)` is true when the address is the assistant's for a slug of the active firmware. Every write that refuses `firmware-concept` uses it. It reads no node.
5. **`K.CONCEPT` is shared.** The answers of update-concept, declare-shared, defer-sharing, wire-to-shared, describe-concept, list-concepts, delete-concept and delete-node use the same schema, and most build the object with `answerOf`. `graph describe-concept` already answers `firmware` in a field of its own.
6. **`graph search`'s words.** `_search.js` exports `segments(text)`, which gives a text's words as Unicode's word segments, lowercased, and `STOP_WORDS`, Lucene's English list of 33 words. A space, a hyphen, a slash, a comma and most other punctuation end a word, so `nostr-relay` is the words `nostr` and `relay`, and `cat/dog` is `cat` and `dog`. An apostrophe, a full stop or a colon between two letters doesn't, nor a full stop or a comma between two digits, nor an underscore: `dog's bed` is the words `dog's` and `bed`, and `dog.house`, `pet_dog` and `1.5` are each one word.
7. **What the test fakes run.** C8 is a read with an `OPTIONAL MATCH`, which `graphFake.js` hands to `pathCypherFake.js`. That fake reads `CONTAINS`, `toLower`, `coalesce`, `size`, a list comprehension with a `WHERE`, and an `ORDER BY` over a returned column. It has no `split`, no `any()` and no regular expression.
8. **`note` today.** create-concept's result documents `note` as "On created: where the concept is kept". An `already-exists` answer has none.

## Decision

### Decision 1. `firmware` on create-concept's answer only

The answer's `concept` gains `firmware`, and so does each `similar` entry. Both are `K.isFirmware` of the header's address.

**Options for `concept.firmware`.**

- **A. On `K.CONCEPT` and in `answerOf`.** Every operation that answers a concept gains the field. Six of them refuse a firmware concept, so theirs is always false. `graph describe-concept` would answer the flag twice. Every suite that compares a whole concept changes.
- **B. On create-concept's answer alone.** `create-concept.js` declares its own schema, `K.CONCEPT` with `firmware` added and required, and sets the field after the concept is read or made. No other answer changes.

**Chosen: B.** The accepted question names create-concept, and that is the call where an agent meets a firmware concept by name. The other answers can take the field in a story that needs it.

On `created` the flag is false in every ordinary case, since a firmware concept with the slug is the instance's own and the answer would be `already-exists`. It is the address test all the same. See open question 1.

### Decision 2. The note for a firmware concept

An `already-exists` answer whose concept is firmware's has `note`, this text:

> This concept is firmware's own. Writes to its properties or its schema are refused (firmware-concept). The CLI skill's section "Before you make a concept" says what to do.

It is one constant, `FIRMWARE_NOTE`, in `create-concept.js`. It names no operation, so a new property write doesn't date it. The section's title is quoted as ADR 0072 names it; the story that writes the section keeps that title.

An `already-exists` answer for any other concept has no `note`, as today. A `created` answer keeps today's note. `note`'s description becomes: "On created: where the concept is kept. On already-exists for a firmware concept: that it is firmware's, and what refuses it".

### Decision 3. What `shares-word` matches

A name's **words** are `_search.js`'s `segments` of it. A concept has two **forms**, its singular and its plural as `headerOf` reads them. The asked name has two, the singular and plural the call derives. A form with no word is skipped.

Form A is **held in** form B when A's words are a run of B's words, side by side and in order, and at least one of A's words is no stop word.

A name is **made only of stop words** when every word of its singular is one. Such a name takes no part in the word match, by either form, whether it is the asked name or a concept's.

A concept is `shares-word` when no earlier match names it, neither name is made only of stop words, and one of its forms is held in one of the asked forms, or one of the asked forms is held in one of its forms.

| Asked | Concept | Why |
|---|---|---|
| `pet dog` | `dog` | `dog` is a word of the asked singular |
| `pet dogs` | `dog` | its plural, `dogs`, is a word of the asked singular |
| `dog` | `pet dog` | the asked singular is a word of its singular |
| `old coffee house` | `coffee house` | its two words are a run of the asked three |
| `fast nostr-relay` | `nostr relay` | a hyphen ends a word, as a space does |
| `catalog` | `cat` | none: `cat` is no whole word of `catalog` |
| `living will` | `will` | none: `will` is a stop word |

**Choices inside it.**

- **A run, for a concept of more than one word.** ADR 0072's words are "a concept whose singular or plural is one of the asked name's words". Read to the letter, `old coffee house` would not list `coffee house`. A run of words covers that case and every case the accepted text names, and it is the same test in both directions. See open question 2.
- **The asked plural counts.** Its words are matched as the singular's are. The concept's plural counts too, which is how `pet dogs` finds `dog` with no stemming. `_search.js`'s `formsOf` is not used: each side already has its two forms, and a guessed plural would add matches neither side wrote.
- **Case and punctuation.** `segments` lowercases and splits by Unicode's word rules, the rules `graph search` and its index use. `Coffee-House`, `coffee house` and `COFFEE  HOUSE` have the same words. Not every mark ends a word: an apostrophe, a full stop or a colon between two letters, and an underscore, keep the word whole (Context 6). So `dog's bed` doesn't list `dog`, and `cat/dog` lists both.
- **Names only.** The slug is not matched by word. It is the name's letters with hyphens, and a slug changed by hand (cat's `feline`) says nothing about the name's words.
- **A form equal to an asked form** is held in it. The whole-name matches come first, so this names only a concept whose plural equals the asked plural while its singular differs.
- **Each concept once.** The match is the first that applies: `same-slug`, `same-name`, `plural-swap`, then `shares-word`.

### Decision 4. Stop words: `graph search`'s list

**Options.**

- **A. Reuse `_search.js`'s `STOP_WORDS`.** One list in the code. The word match and `graph search` leave out the same words. The list holds `will`, `no`, `not` and `it`, which a person may use as a concept's name. Such a concept is never a word match. The whole-name matches still find it, and so does `graph search`, which keeps a stop word when it is the only word.
- **B. A shorter list for names:** articles, prepositions and conjunctions only. `living will` would then list `will`. It is a second list to keep, and the two reads would disagree on which words count.
- **C. No stop words.** A concept named `of` or `the` would be listed for every name that holds the word. ADR 0072's accepted text says "stop words aside".

**Chosen: A.** Because the match is by run, the list does one thing: a name made only of stop words matches nothing by word. Stop words inside a longer name stay where they are, so `bill of sale` is three words and `of sale` is held in it. An asked name that is one stop word, such as `will`, gets no word matches at all, and no second statement is sent for it. The cost is the handful of stop words that are also nouns.

The test is on the name's singular, and it covers both forms. Without that, the plural would undo the list: `wills` is no stop word, so `will` would list `living will` through `living wills`, while `will maker` would not list `will`. One rule for the name avoids the two answers.

### Decision 5. The query narrows, the code confirms

**Options.**

- **A. Match in code over every header's names.** One statement returns each header's key and names with no cap, and code does the rest. The match is exact. The rows returned grow with the graph: an instance that has imported 50,000 list headers sends 50,000 rows on every create.
- **B. Match in the query.** Cypher would split each name into words and compare. `split` breaks on one separator, so `nostr-relay` and `nostr relay` would differ, and the query's words would not be `graph search`'s words. The fakes have no `split` and no `any()`, so `pathCypherFake.js` would gain both.
- **C. Narrow through the full-text index.** `graph_search_text` splits words as `segments` does. It indexes a node's `name` and a tag's first value, so a concept's plural, the `names` tag's second value, is not in it. A write would also depend on an index that may still be filling.
- **D. The query narrows by letters, and code confirms by words.** A second statement returns the keys of headers one of whose names holds one of the asked words as a substring. Code reads those headers and applies Decision 3. The fakes run the statement as they are.

**Chosen: D.**

C8 stays as it is, word for word, with its `LIMIT 500`. A second statement, C8w, is sent after it unless the asked name is made only of stop words:

```
MATCH (h)
WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL
OPTIONAL MATCH (h)-[:HAS_TAG]->(t:NostrEventTag)
WHERE t.type = 'names'
WITH h, t
WHERE size([w IN $words WHERE toLower(h.name) CONTAINS w OR toLower(t.value) CONTAINS w OR toLower(t.value1) CONTAINS w]) > 0
RETURN DISTINCT h.tapestryKey AS key, coalesce(h.pubkey = $ta, false) AS own, size(coalesce(h.name, '')) AS length
ORDER BY own DESC, length, key
LIMIT 201
```

`$words` is every distinct word of the two asked forms that is no stop word. `$ta` is the assistant's key, or null. The limit is `WORD_CANDIDATES` plus one, written into the text; `nearMatches` takes a limit from 1 to 1000 and throws on any other before it reads, and no caller passes one from input.

**Why the narrowing loses nothing.** A form held in another has a word that is no stop word, and that word is in both forms, so it is a word of an asked form. It is one of `$words`, and the concept's name holds its letters. So every concept Decision 3 would name is a candidate, when its names are on the node or in its `names` tag. A header whose names are only in its JSON is not offered, which is C8's limit today (Context 3).

**Why whole-name matches are never crowded out.** They come from C8, which has its own limit and is not changed. C8w's rows are added to C8's. No word candidate takes a whole-name match's place in the read, and the sort puts the whole-name matches first.

**What bounds the work.** Each statement reads every header and its `names` tag once, as C8 does today. That part grows with the graph, and this decision doubles it. What comes back is bounded: at most 500 keys from C8 and 201 from C8w. `headersByKey` is called once for both sets, so it reads at most 700 headers, each with its four tags. The answer holds ten.

**Why the instance's own come first.** The narrowing is wide. Asked `art list`, it offers every header with `art` or `list` in its name: `party`, `article`, each imported list. With key order alone, a graph with 300 such headers could cut firmware's `list` at the limit. C8w orders the instance's own first, and firmware's concepts are the instance's own, so the limit cuts other authors' headers first.

**Why the shorter name comes next.** The instance's own can crowd each other out too. With more than 200 of its own headers that hold an asked word's letters, such as `carpet 0` to `carpet 200` for `pet`, key order could cut the instance's `pet` itself. Short words make that likelier: `set` is in `asset`, `dataset` and `settings`. A name that is the word itself, or close to it, is the shortest name that can hold its letters, so C8w orders by the length of the header's `name` after `own` and before the key. A header with no `name` counts as length 0 and comes first; its names are in its `names` tag alone, and such headers are few. The length is the node's `name`, not the tag's, because `DISTINCT` keeps one row for each returned row, and a header with two `names` tags would give two lengths.

**`moreSimilar`.** It is true when more than ten concepts matched, as today, or when C8w returned more than `WORD_CANDIDATES` rows. In the second case some candidates were never read, so there may be word matches the list doesn't hold, and `moreSimilar` is true even when fewer than ten entries are listed: the live check saw it true with two. Its description says so and names `graph search` with `kind: concept` as the read that finds the rest.

### Decision 6. The order, and the cap

`similar` is sorted by match (`same-slug`, `same-name`, `plural-swap`, `shares-word`), then by address, as today. Among `shares-word` entries the instance's own come before other authors', then by address. The list is cut to `MAX_SIMILAR`, which stays ten. So the cap drops other authors' word matches first, then the instance's own word matches, and a whole-name match only when ten whole-name matches are ahead of it, as today.

The order of the three whole-name matches among themselves doesn't change.

This is the list's order. The order C8w returns its candidates in, the instance's own first and then the shorter name, decides only which candidates are read (Decision 5); among the word matches read, the list sorts by own and then by address.

### Decision 7. What the declaration says

- `SIMILAR`'s `match` enum is `['same-slug', 'same-name', 'plural-swap', 'shares-word']`, in the order they sort. Its items gain `firmware`, required: "Whether it is firmware's own: its address is the assistant's for a concept of the active firmware. Property and schema writes refuse such a concept". Its description gains the fourth match and the order.
- create-concept's description: the paragraph on `similar` names `shares-word` with the two examples (`pet dog` lists `dog`; `dog` lists `pet dog`), says the word matches come last and the instance's own first among them, says each entry and `concept` have `firmware`, and says an `already-exists` answer for a firmware concept has a note. The paragraph on repeats says the concept answered may be firmware's.
- The result's description, `moreSimilar`'s and `note`'s change as Decisions 2 and 5 say.
- `docs/GRAPH_OPERATIONS_CATALOG.md`'s row for `create-concept` says near matches include a concept that shares a word, and that the answer says when a concept is firmware's.

### Decision 8. The fakes need nothing new

C8w has C8's shape: one node, an `OPTIONAL MATCH` of its tags, a `WITH` and a `WHERE`. `pathCypherFake.js` reads the comprehension, `CONTAINS`, `toLower`, `coalesce`, `size`, the comparison to a parameter and the `ORDER BY` over a boolean column. This was read from the fake's code and has not been run. If the fake refuses any part, the tester extends the fake in Phase 3 and says so in the test plan; `any()` in place of the comprehension is not worth an extension.

## Consequences

- Asked `pet dog` on firmware 1.0.0, an agent sees `dog` in `similar` with `match: shares-word` and `firmware: true`. Asked `dog`, it gets `already-exists` with `concept.firmware: true` and a note that says what will refuse the concept and where to read what to do.
- The word match serves a person's own concepts as well: `show dog` lists the person's `dog`.
- An agent that switches on `match` meets a fourth value. An agent that compares a whole entry meets a new key.
- A common word brings entries that don't matter. `list` is a word of many names. They sort last, and the instance's own sort first among them.
- create-concept reads the headers twice. The live check measures it on a graph with many headers. If it costs too much, the two statements can become one that returns a column saying which test passed; that is left until a measurement asks for it.
- A header whose names are only in its JSON is still not matched, by whole name or by word. Nor is a header whose `names` tag holds its singular alone, through its plural: the plural is in its JSON only, and neither statement reads that.
- The asked plural is a guess when none is given, the name with an s, and the guess is matched by word as a given plural is. So `new` lists an own `news feed` through `news`. It is noise at the end of the list, the reason Decision 3 gives for not using `formsOf`, come in by another door; giving the plural removes it.
- **Measured.** The review's live check, on Neo4j 5.26 with 20,000 list headers added, 303 of them other authors' with `dog` in their names: `create-concept --name "pet dog"` answered in 0.82 s cold and 0.25 to 0.35 s after, 0.16 s of it the CLI's start. PROFILE: C8, unchanged, made 81,527 database accesses in about 260 ms; C8w made 122,041 in about 125 ms. Firmware's `dog` was still listed. Two changes are left for a measurement that asks for them: a header read without the `json` tag for the word candidates, which need only the names and the slug, and lowercasing each name once in C8w's `WITH` rather than once for each word. That run was before C8w ordered by the name's length.
- Neo4j's `toLower` and JavaScript's `toLowerCase` differ on a few letters, such as the dotted capital I. A name holding one may not be offered. C8 has the same limit today.
- `K.CONCEPT` and every other operation's answer are unchanged.
- **Firmware reinstall required?** No. No firmware file changes.

## Implementation notes

- File: `src/operations/catalog/graph/_concepts.js`.
  - `WORD_CANDIDATES = 200`, exported.
  - `nearMatches(read, { singular, plural, slug, exclude, wordCandidates = WORD_CANDIDATES })`. After C8: build the asked forms' words with `segments`, required from `./_search` when first called, as the file's other late requires are. Build `$words`. When the asked name is made only of stop words, skip C8w. Otherwise send C8w with `LIMIT ${wordCandidates + 1}`, the number checked as an integer from 1 to `MAX_WORD_CANDIDATES`, 1000, before it goes into the text. Keep the first `wordCandidates` keys. Call `headersByKey` once with C8's keys and C8w's, the excluded key left out.
  - In the loop, after the three tests: `else if (sharesWord(...)) match = 'shares-word'`. `sharesWord` is a pure function of the two pairs of forms: Decision 3's test, both ways.
  - Each entry gains `firmware: isFirmware(h.uuid)`.
  - The sort: `ORDER` gains `'shares-word': 3`; for two `shares-word` entries, own first, then address.
  - `moreSimilar: found.length > MAX_SIMILAR || rows.length > wordCandidates`.
  - `SIMILAR` as Decision 7 says. `CONCEPT` is not touched.
- File: `src/operations/catalog/graph/create-concept.js`.
  - `FIRMWARE_NOTE`, Decision 2's text.
  - The result's `concept` schema: `K.CONCEPT` with `firmware` added to `properties` and `required`, built here.
  - `apply`: on `already-exists`, `concept.firmware = K.isFirmware(concept.address)`, and `note: FIRMWARE_NOTE` when it is true. On `created`, `firmware: K.isFirmware(concept.address)`.
  - The description, and `moreSimilar`'s and `note`'s, as Decision 7 says.
- File: `docs/GRAPH_OPERATIONS_CATALOG.md`: the row, as Decision 7 says.
- Nothing under `src/operations/rules/`, `src/firmware/` or `firmware/` changes. `_search.js` is read and not changed.

## Out of scope

- The skill's section "Before you make a concept". Another story writes it.
- `firmware` on any other operation's answer.
- Saying in an entry which word matched.
- Misspellings and stemming.
- A cap or an index for the header scan that C8 and C8w share.

## Open questions

1. **A concept made at a firmware address.** When the active firmware names a slug and the instance has no header there, create-concept makes the concept at that address. It then answers `created` with `firmware: true`, and the next property write refuses the concept the call just made. The guard `not-installed` covers only the twelve concepts a new concept's nodes join. This story reports the flag as the address test gives it. Whether create-concept should refuse such a name is for the owner, in a story of its own.
2. **A run of words.** Decision 3 lists a concept of several words when its words are a run of the asked name, which is wider than ADR 0072's sentence read to the letter. "Single words only" narrows Decision 3 to that sentence: `old coffee house` then lists `coffee` and `house` and never `coffee house`.

## What the decider says to move it on

1. **Decision 1.** "On create-concept only" accepts. "On every concept answered" changes it to A.
2. **Decision 4.** "Search's list" accepts. "A list for names" changes it to B, and the story names the words.
3. **Decision 5.** "Narrow in the query, confirm in code" accepts.
4. **Open question 2.** "Runs" accepts Decision 3. "Single words only" narrows it.
