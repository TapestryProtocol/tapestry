# Review: Story 63, `rules check-brain` runs `tapestry-link-names-a-node`

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-09
**Diff:** `git diff 367e90e4a..db1579187` (six commits on `rules-check-brain-kept-links`, rebased onto story 62's fixes).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/rules/check-brain.test.js`: 65 passed, 0 failed.
- [x] The old rulebook's suites: `firmware-element-sync` 23, `list-rules` 8, `check-not-run` 8, `rules-agent-through-cli` 2, `check` 11, `repair` 16. All passed.
- [x] `test/operations/lifecycle/tapestry-key-paths.test.js`, which reads `nostr-event-lookups-kept.json`: 20 passed. `test/concepts-list-shows-concepts-with-no-event.test.js`: 10 passed, 5 skipped.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `check-brain.test.js`, required in a fresh process, leaves `process.env` as it found it at load and at exit. `~/.tapestry` doesn't exist after the runs.
- [x] The reviewer read the diff, `docs/GRAPH_RULES.md` section 9, ADR graph-rules/0002, `src/lib/markdownLinks.js`, `src/lib/tapestry-resolve.js`, export's `rewriteString` in `catalog/export/_letters.js`, `_fields.js` (`readJson`, `ownSectionsOf`, `overlaySections`, `conceptsOfNodes`), `_nodes.js`'s `factsOf`, `_memberships.js`'s `keptIn`, `_elements.js`'s `changedElsewhere`, `update-node.js` from its step 3 to its step 7, `_concepts.js`'s `firmwareNodeAddresses`, the walk in `catalog/rules/_rules.js`, and, for the seed-firmware finding, `seed-firmware.js` and `_seed.js`'s `plan` and `contentOf`.
- [x] 84 mutations, one at a time, each file restored by `git checkout` after its run: 78 in the new rule file, 4 in `check-brain.js`, 2 in `index.js`. 58 were killed and 26 survived (finding 5 and Left 8). `git status` afterwards shows this file and nothing else.
- [x] One probe outside the suite: `findLinks` on nine forms of a link (finding 6, Left 4).
- [ ] Nothing was run against a real Neo4j by the reviewer, and no Docker. ADR 0063's Measured is the builder's. Left 1 says how far its numbers check against each other.

## Spec and ADR adherence

- [x] AC1 to AC6 and AC8 to AC12 are met by the code as tested, with the gaps finding 5 names. AC7 is met for the seven cases the builder followed; findings 2 and 3 name three places where a text and `graph update-node` part.
- [x] Whose text is read. Section 9 makes the rule about the instance's own nodes and leaves other people's letters alone. The rule calls a node the instance's own by `factsOf`, the test the writes make, on the judging read's row. It reads a json tag only for those nodes. For every other node it reads `tapestryOwnSections` alone, which this instance wrote through `graph add-to-concept` and `graph update-node`, so reading it is within the rule. `partsOf` ignores tags for a node that isn't the instance's own even if they were fetched (mutation T39), and reading a letter takes two changes at once (T38, killed).
- [x] What a link is. `findLinks` gives inline links, images, autolinks, definitions and references. `rewriteLinks` (`markdownLinks.js:151`) and the rule both test `destination.startsWith('tapestry:')`, in lower case, on the destination as written. Export's `rewriteString` asks `value.includes('tapestry:')` before it parses, as the rule does. `nostr:` and every other scheme fall out at that test. A mutation that folds the scheme's case fails CB62.
- [x] The key's form. `KEY_FORM` is the same expression as `REF` in `catalog/export/_letters.js:33` and `_enumerations.js:41`. Every writer of a key calls `randomUUID()`, in Cypher (`tapestry-key-cypher.js`, `_migrations.js`, `processNostrEvents.sh`) or in Node (`api/tapestry-key`), and both give lower case. ADR graph-rules/0002 says a key is written as the graph stores it, in lower case. `_nodes.js`'s `KEY_PATTERN` lets upper case through an input, and the lookup then matches nothing, since the match is exact. So no key the software makes is called dead for its form.
- [x] `lmdb:`. A json tag that is a pointer goes through `readJson`, as story 60 reads one. A string inside the JSON that starts with `lmdb:` is resolved once, and what it holds is read as text or walked as JSON. Finding 4 is about the test for "is a pointer".
- [x] Counts. A shared key is one item, since the scan is `DISTINCT`, and `violations` gives it one `key-shared` and judges neither node. `unreadable-json` is one a node. `no-key` comes from `countLeftOut`, which the walk calls once, when the rule ends. A node is keyed and listed, or it is in the `no-key` read, never both: that read asks for `NOT (n:TapestryNode AND <keyed>)`, and the scan lists only keyed `TapestryNode`s.
- [x] Paging. The scan is cut by `LIMIT` after its filter. The walk ends a rule on a page shorter than it asked for (`_rules.js`, `if (items.length < size) break`), so the scan's `DISTINCT` is what keeps a shared key from ending the rule early (finding 5, T7). Lookups go 1,000 keys a read (CB65).
- [x] The rebase. The description's way-on list for R3 to R9 reads the same at `367e90e4a` and at `HEAD`: "a concept header, a JSON schema, a set or superset, a property, or one of the instance's own". `_sorts.js` at `HEAD` has the `Property` branch it describes.
- [x] `CURSOR_VERSION` is `brain-rules-7`. CB11 pins it and refuses versions 1 to 6. Both mutations of the version were killed.
- [x] The added line in `nostr-event-lookups-kept.json` is the source line as it stands, and its reason is true of the code: `NO_KEY` starts `MATCH (n)`, finds no node by `NostrEvent`, and asks the label only of a node already found.
- [x] Hard rules. `git diff --stat` over `src/operations/rules`, `src/firmware`, `firmware`, `docs/GRAPH_RULES.md` and `catalog/lifecycle/_seed.js` is empty. The new file requires `_keys`, `_rho`, `../reads`, four files of `catalog/graph/` and two of `src/lib/`. CB13's fresh process runs the rule's every function over `enumToy`'s graph with a dead link, finds it, and loads nothing of the old rulebook or of `catalog/rules/`.
- [x] No person's name, no task id and no private path in the diff's added lines or the six commit messages.

## Findings

### Blocking

None.

### Non-blocking (fixed after `db1579187`, but finding 1)

1. **What `lifecycle seed-firmware` does, across stories 57 to 62.** The builder is right. `_seed.js`'s `plan` gives a node whose name, JSON or tags differ from what was installed the outcome `kept` on a plain run, and `changed` only when `take` names it or `takeAll` is set. A node that isn't in the graph is `added` on a plain run, with its relationships. A relationship gone between two nodes that are both there is `kept` with `missing: true` on a plain run, and only `takeAll` adds it; `take` names nodes and doesn't reach it. A relationship added since is `others` and no run takes it out. A graph-rule item (`updateElements`) is `put-back` on a plain run. `seed-firmware.js`'s own description says the same. Each text in `src/operations/brain-rules/` that names the command:

   | File and line | Story | What it claims | A plain run | Needs |
   |---|---|---|---|---|
   | `enumerated-value-allowed.js:160` | 60 | "Install the firmware again (lifecycle seed-firmware), which writes it as its file says" | No. An edited node is `kept` | `--take` naming the node. A value the file holds: neither |
   | `r1.js:61` | 59 | "which makes it again as its file says" | No. An R1 finding is a membership gone, a relationship between two nodes that are there | `takeAll`. A membership the install never makes: neither |
   | `r1.js:60` | 59 | "If it is one of firmware's nodes, install the firmware again" | No, the same | `takeAll` |
   | `r1.js:194` | 59 | `cannot-run`, no concept at word's address: "install the firmware again" | Yes when the header is gone. No when the header is there without its `IS_THE_CONCEPT_FOR` link | `takeAll` for the link |
   | `_thread.js:173` | 61 | the same `cannot-run` text, for R3, R4, R5, R7 and R9 | The same split | `takeAll` for the link |
   | `r3.js:27` | 61 | "which puts each of its concept headers in the concept for concepts" | No. A membership gone is `kept` | `takeAll` |
   | `r5.js:33` | 61 | "which makes it as its file says", for `no-superset`, `many-supersets` and `not-a-set` | No. A link gone is `kept` | `takeAll` for a link gone. A second `IS_THE_CONCEPT_FOR` link added since: neither |
   | `r5.js:43` | 61 | "makes the memberships the install makes" | No, for one taken out since | `takeAll`. The supersets the install leaves out: neither, as the text says |
   | `r6.js:28` | 61 | "which makes it and its links as its file says" | No | `takeAll` for a link gone. A link added since: neither |
   | `r2.js:28` | 58 | "it puts back the relationship type concept and the types it declares" | Yes for nodes that are gone. No for an element whose JSON was edited, or a membership cut | `--take` for the element, `takeAll` for the membership |
   | `r8.js:22` | 57 | "Install the firmware again": the relationship type concept holds class thread propagation | The same split as R2 | The same |
   | `r0.js:90` | 57 | `no-node`: "Install the firmware: lifecycle seed-firmware" | Yes | nothing more |
   | `r4.js:27` | 62 | "keeps a membership added since" | True, and true with `takeAll` | nothing |
   | `r7.js:44` | 62 | "keeps a link added since the install" | True, and true with `takeAll` | nothing |
   | `r7.js:33`, `r7.js:38`, `r9.js:25` | 62 | "doesn't put back a link (a membership) taken out since the install" | True of a plain run | The text stops there: `takeAll` does put it back, when the install makes it |
   | `tapestry-link-names-a-node.js:177` | 63 | `--take` naming it writes it again, a plain run keeps it | True | Finding 2 for a graph-rule item |

   `_sorts.js`, `_rho.js` and `word-types-hold-concept-keys.js` name the command nowhere. `check-brain.js`'s description repeats "says to install the firmware again" for R1, R3, R4, R5 and R7, and follows whatever those texts become. Fix: story 60's text is false as it stands and takes this story's wording. Stories 59 and 61's texts say `takeAll` for a link or membership gone, and keep the plain run for a node gone. Story 62's three "doesn't put back" texts add that `takeAll` does. The reviewer read `plan` and ran no install; whether `takeAll` adds each of these links back was read in the branch `else if (all)` and not followed on Neo4j.
   Left, as the coordinator asked: stories 57 to 62's texts get a story of their own. This story's text at `tapestry-link-names-a-node.js` was right for an edited node and is now right for a graph-rule item too (finding 2).
2. **The firmware text names `firmware-node` for nodes `graph update-node` refuses `made-elsewhere`.** `wayOf` takes `FIRMWARE` before `changedElsewhere`. `update-node.js:229` asks `changedElsewhere` first, so one of firmware's concept headers, supersets, JSON schemas, properties or sets is refused `made-elsewhere`, and only firmware's elements reach `firmware-node`. Most of firmware's nodes are of the first kind. The remedy the text gives holds for both. For a graph-rule item the text's "a plain run keeps it as it is" is wrong the other way: `plan` puts such an item back on a plain run. CB63's firmware case is an element, and swapping the two branches passes (T45). Fix: say "(graph update-node refuses it, firmware-node, or made-elsewhere for a header or a part of a concept)", say a graph-rule item is put back by a plain run, and add one of firmware's headers to CB63.
   Fixed: `FIRMWARE` says `graph update-node` refuses it, `firmware-node` for an element and `made-elsewhere` for a concept header or another part of a concept. A graph-rule item of firmware's gets its own text, `FIRMWARE_RULE`: `made-elsewhere`, any run of `lifecycle seed-firmware` puts it back, and a link the rulebook holds waits for the rulebook; no `--take`. The firmware test stays before `changedElsewhere`, since `graph update-concept --description` refuses firmware's headers too (`firmware-concept`), so `ELSEWHERE`'s header text would send the owner to an operation that refuses. CB63 adds word's header from `firmwareUuid('word')` with a dead link in its description (`made-elsewhere for a concept header`, no `graph update-concept --description`) and a firmware graph-rule element at its file's address (put back, no `--take`). Swapping the branches (T45) and giving a graph rule the other text are killed. ADR Decision 5 and AC7 say the same.
3. **The kept-beside text for a node `graph update-node` refuses.** `BESIDE` says `graph update-node --fields` with `--concept` changes the section. `update-node.js:233` refuses a node no concept but word reaches (`not-an-element`) before it reads a section, and line 252 refuses a `--concept` that no longer reaches the node (`not-its-concept`). By reading, a section can stay beside a node once `graph unlink-set` cuts the thread that reached it; the reviewer made no such node. For the links in its JSON the rule reads `its.judged` and says `not-an-element`; for the links beside it doesn't. Fix: when `its.judged` is false, give the `not-an-element` sentence for the links beside too, and say in `BESIDE` "while that concept's class thread reaches the node".
   Fixed: with `its.judged` false and the node not made elsewhere, the links beside get `BESIDE_NOT_AN_ELEMENT`: `graph update-node` refuses the node (`not-an-element`) and `graph add-to-concept` makes it an element of that concept again first. `BESIDE` adds "while that concept's class thread reaches the node (not-its-concept otherwise: graph add-to-concept puts the node in it again)". CB63 adds another author's node no concept reaches, with a dead link in a section beside it. ADR Decision 5, AC7 and the test plan say the same.
4. **A string that starts with `lmdb:` and isn't a pointer makes its node unreadable.** `stringsOf` takes any string that starts with `lmdb:` as a pointer, at any depth. A description that begins "lmdb: pointers hold …" is looked up in the store under the rest of its text, finds nothing, and the node is counted `unreadable-json` with the message "is an LMDB reference … whose entry is missing". `complete` then stays false for a node that has nothing wrong. Read in the code and not run: the suite's store throws. Fix: for a string inside the JSON, take it as a pointer only when the rest is a key in the graph's form, and read anything else as text; the whole json tag keeps `readJson`'s test.
   Fixed: `stringsOf` takes an inner string as a pointer only when it is `lmdb:` and `KEY_FORM` (the store is keyed by `tapestryKey`, `tapestry-store.js:4`; `toLmdbRef` prefixes a key). Anything else that starts with `lmdb:` is text. CB62 adds a description starting "lmdb: pointers hold text" with a dead link, judged and found; CB62 and CB64's stored entries are keyed by real keys now. A mutation back to any `lmdb:` string is killed. ADR Decision 2, AC3 and AC8 say the same.
5. **Cases the suite lacks**, each a surviving mutation.
   - The scan without `DISTINCT` passes (T7). With a key two nodes share and a read of 2, the page comes back one short and the walk ends the rule there. CB61 reads in pages of 1 only. Add a shared key to CB61 with a read of 2.
   - The concept scope at 11 sets passes (T10): CB61 has a node 13 down and none 12 down.
   - The judging read without its tag and change-entry filter passes (T15), and so do the concept read's two filters (T12, T13). Add a tag labelled `TapestryNode` that holds a judged node's key, and a check over a node scope that names a tag.
   - A person node's and a placeholder's letter left alone isn't pinned (T71, T72). In CB62 their letters' dead links sit in the `kettle` section, which the section kept beside replaces whole, so reading the letter would show nothing. Put the letter's dead link in another section. The json tags fetched for every node passes too (T39), so "another author's letter is never read" rests on `partsOf` alone; pin the tags read's keys in CB65.
   - AC9's "only strings that hold `tapestry:` are parsed" isn't pinned (T32), nor "concepts read only for the nodes with a finding" against a node whose links are all live (T65).
   - `ELSEWHERE.core` is never reached (T54): no superset or other core node has a dead link in CB63. No node is made elsewhere by its concept alone (T52), none has dead links both in its JSON and beside while made elsewhere (T48, T49), and none is reached by word alone (T67).
   - `no-key` for a keyless person node or placeholder with a json tag, and for an own keyless node whose only tag isn't a json tag (T21, T22, T25).
   - A node with exactly 20 dead links (T55).

   Fixed, each mutation rerun and killed (23 in all, the T numbers above and three for the new branches). CB61: a key two nodes share, read 2 at a time as well as 1 (T7); a node 12 sets down among the concept's items and one 13 down not (T10); a tag and a change entry held by the superset, labelled `TapestryNode`, not among them, and a tag's key naming no concept (T12, T13). CB62: a tag and a change entry holding judged nodes' keys (T15); the person's and placeholder's letters' dead links in a section the one beside doesn't replace (T71, T72). CB63: a finding for each of 20 named nodes and nothing unjudged; kettle's superset (T54); an element of firmware's set concept with no label of its own (T52); a property with dead links in its JSON and beside, one sentence and no beside text (T48, T49); a node word alone reaches (T67); 20 dead links named with no "more" (T55). CB64: a keyless person node and placeholder with a json tag, and an own keyless node whose one tag is a name tag, none counted (T21, T22, T25). CB65: `findLinks` wrapped and called 0 times on a page with no `tapestry:` (T32); the json tags read for the instance's own alone, another author's key not sent (T39); the concepts read for the node with a finding and not for one whose links are all live (T65).
6. **Measured's `tapestry:Proof Note` is no link.** `findLinks` on `[x](tapestry:Proof Note)` gives nothing: CommonMark ends a destination at a space. So the 200 nodes "with a link to `tapestry:Proof Note`" tested nothing, and the 2,000 findings agree with that. The rule's "a name" case is reached by a one-word name, or by `<tapestry:Proof Note>` in angle brackets, which the probe shows is a link. Fix: say so in Measured, and in Decision 3 say a name with a space is plain text unless it is in angle brackets.
   Fixed: Measured says the 200 nodes tested nothing and why. Decision 3 says a space ends a destination, so a name with a space is a link only as `[x](<tapestry:Proof Note>)`; `<tapestry:Proof Note>` written alone was no link in a probe of `findLinks` either, since an autolink holds no space. Rerun on a second throwaway `neo4j:5.26` (own name and port, auth off, bolt on 127.0.0.1, removed after), the large graph's build at a tenth of the size with `[a name](tapestry:proof-note)` and `[the same](<tapestry:Proof Note>)` in 20 own elements that are no hundredth: 220 findings (100, 100 and the 20), each of the 20 naming both as no tapestryKey, 2.2 s. Measured has the paragraph.

### Left

1. Cost. The reviewer measured nothing. Measured's counts agree with each other: 467, three times 100,000 and the new concept's 9 nodes make 300,476 judged; 300,476 items in reads of 500 make 601 reads and, at 20,000 a call, 16 calls; each call took 1.2 to 2.8 s against the walk's 20 s. The 1,000 sections kept beside with a dead link fit only if "each hundredth" counts over all 100,000 of the other authors' nodes.
2. The walk looks at its clock between reads. A page is 500 nodes, a node's JSON may be 1,000,000 characters through the writes, and every string that holds `tapestry:` goes to micromark. Measured's text was a description with two links. A page of large text wasn't measured, here or for story 60, which reads the same tags.
3. The `description` tag. The graph operations write the tag and the JSON together. `api/normalize/nodes.js` and `api/adoption/newConcept.js` write a `description` tag of their own, and `graph search` and the set reads show the tag. A dead link in a tag that the JSON doesn't hold is missed, as Decision 2 says.
4. What the parser doesn't call a link isn't judged: a destination written with an entity (`&#116;apestry:`), raw HTML (`<a href="tapestry:…">`), and a field whose whole value is `tapestry:<key>`, which export treats as a reference and `enumerated-value-allowed` judges only in an enumerated field.
5. Every string is markdown, so a JSON schema's `examples`, `default` or `const` that holds a link is judged as text would be. A fresh install has none. The ADR says a marker for markdown fields can narrow it.
6. Over a concept the items are its header and elements. Its JSON schema, properties and superset, whose descriptions hold markdown, are judged only over the graph or by their own key. `word-types-hold-concept-keys` takes a concept's core nodes in that scope.
7. The concept-header text says no graph operation changes a header's text but its description. For a section kept beside a header, `graph remove-from-concept` and `graph add-to-concept --fields` may write it anew; the reviewer didn't follow that.
8. Surviving mutations that change no answer: T27 (a tag holds no json tag and no sections), T36 (the next test catches the same node), T73 (the walk orders the findings), T57 (a node scope is one key), T79 (a key no node has gets no finding either way), T78 (a `'{}'` key under a class thread).
9. The description's first sentence still gives `scope` as the graph or a node's key, and names a concept only further on. It came with story 60.

### Harness friction

1. As in the reviews of stories 59 to 62, the suite's toys can't be required, so the reviewer probed through mutations and one call to `findLinks` and built no graph of its own.

## Mutations

Killed (58): T2 to T6, T8, T9, T11, T14, T16 to T20, T23, T24, T26, T28 to T31, T33 to T35, T37, T38, T40 to T44, T46, T47, T50, T51, T53, T56, T58 to T64, T66, T68 to T70, T74 to T76 and T1b in the rule file; D1 to D4 in `check-brain.js`; E1, E2 in `index.js`.

Survived (26): T7, T10, T12, T13, T15, T21, T22, T25, T32, T39, T45, T48, T49, T52, T54, T55, T65, T67, T71, T72 (findings 2 and 5); T27, T36, T57, T73, T78, T79 (Left 8).

## Verdict

**PASS WITH FIXES**

Finding 1 is the one to settle before any of the stack is public: story 60's text sends the owner to a command that keeps the node as it is, and stories 59 and 61's texts do the same for a link taken out. It is fixed in those stories' files, and this story's own text is right. Findings 2 and 3 are two texts and one branch of `wayOf`. Finding 4 is one test in `stringsOf`. Finding 5 is tests. Finding 6 is two sentences of the ADR.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, findings 2 to 6 fixed as above. Finding 1 is left for its own story, as the coordinator asked. Left 1 to 9 stand as the review wrote them. The fixes haven't been read by a second reviewer, and the pull request's CI is still to come.
