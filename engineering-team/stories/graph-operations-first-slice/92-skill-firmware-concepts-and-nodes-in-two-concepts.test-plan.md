# Test Plan: Story 92, the skill says what to do on a firmware concept, and for a node in two concepts

**Story:** `engineering-team/stories/graph-operations-first-slice/92-skill-firmware-concepts-and-nodes-in-two-concepts.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0092-the-skill-names-operations-a-test-holds-to-the-catalog.md`, with `0072-a-persons-words-meet-firmware.md` (Questions 2 and 4)
**Date:** 2026-12-10

Stack-free, in `test/operations/help-matches-answers.test.js`, which `test/operations.test.js` finds and runs. That suite already loads the repo's catalog once in a child (`loaded()`), reads each operation's inputs, refusals and result schema (`opOf`, `everyTextOf`), and reads `clients/cli/skill/SKILL.md` (`SKILL`, HM14). The new tests, HM15 to HM22, reuse all of it. They add two helpers:

- `sectionOf(title)`: the skill's text from the line `## <title>` to the next line that begins `## `, the heading left off. It fails when the heading isn't there, or is there twice.
- `spansIn(text)`: each span between single backticks, as `test/external-cli.test.js`'s `shownCommands` reads them.

They also read `firmware/versions/v1.0.0/manifest.json` for its concepts' slugs. Nothing under `firmware/` changes.

## The tables

`CITED` holds one row for each backticked span of each section, and what the span must be. The kinds:

| Kind | Holds when |
|---|---|
| `op` | the catalog declares the operation, by group and name |
| `input` | the named operation's `inputs` has the key |
| `result` | the named operation's result schema has a property at the path; `[]` steps into a list's items |
| `enum` | the property at the path has the value in its `enum` |
| `refusal` | one of the named operation's `refusals` has the code |
| `slug` | firmware 1.0.0's manifest has a concept with the slug |
| `example` | nothing; a name made up for the text |
| `cli` | the span is `tapestry lifecycle status`, the catalog declares `lifecycle status`, and its result has `firmware.version` |

**"Before you make a concept"**

| Span | Kind | Where |
|---|---|---|
| `graph create-concept`, `graph describe-concept`, `graph create-element`, `graph create-set`, `graph link-set`, `graph delete-concept` | `op` | |
| `set`, `list`, `image`, `dog`, `dog-breed` | `slug` | |
| `firmware-concept` | `refusal` | `graph add-property`, `graph set-schema` and `graph update-concept`, all three |
| `outcome` | `result` | create-concept, `outcome` |
| `already-exists` | `enum` | create-concept, `outcome` |
| `concept.firmware` | `result` | create-concept, `concept.firmware`, and `concept` requires it |
| `similar` | `result` | create-concept, `similar` |
| `firmware` | `result` | create-concept, `similar[].firmware`, required |
| `match` | `result` | create-concept, `similar[].match`, required |
| `shares-word` | `enum` | create-concept, `similar[].match` |
| `schema`, `properties` | `result` | describe-concept |
| `made-elsewhere` | `refusal` | `graph create-element` |
| `dryRun` | `input` | `graph delete-concept` |
| `pet dog` | `example` | |
| `tapestry lifecycle status` | `cli` | |

**"A node in more than one concept"**

| Span | Kind | Where |
|---|---|---|
| `graph link-set`, `graph list-misfits`, `graph add-to-concept`, `graph create-element`, `graph describe-node` | `op` | |
| `concepts` | `result` | link-set, create-element and describe-node, all three: the section uses it of each |
| `note` | `result` | link-set, `note` |
| `concept` | `input` | `graph list-misfits` and `graph add-to-concept`, both |
| `no-schema` | `refusal` | `graph list-misfits` |
| `node`, `fields` | `input` | `graph add-to-concept` |
| `cursor`, `misfits`, `firmware` | `result` | list-misfits |
| `fits` | `result` | describe-node, `concepts[].fits` |
| `pet`, `pet dog`, `pet cat` | `example` | |

## Tests

| Criterion | Tests |
|---|---|
| AC1, AC2 | **HM15** the skill has one heading `## Before you make a concept`, and the title is the one create-concept's note cites: the test reads `src/operations/catalog/graph/create-concept.js`, takes the line that sets `FIRMWARE_NOTE`, and takes the words the pattern `section "([^"]+)"` finds in it; the skill has a line that is `## ` followed by exactly those words. The section holds, in order: `firmware-concept`; `graph create-concept`; `already-exists` with `concept.firmware`; `similar`; `graph describe-concept`; a table of four rows under a header row; `graph delete-concept`; a sentence with "ask"; a sentence with "the name you chose and why". Its last paragraph begins "On firmware 1.0.0", names `dog` and `dog-breed`, says "Never make an element or a set under either, and never link to either", and names `tapestry lifecycle status`. No other paragraph of the section names `dog-breed` |
| AC1 | **HM16** the table's four rows: the first names `graph create-element` and `graph create-set` and no `graph link-set`; the second and third each say "narrower name", and the second names `graph link-set`; the fourth says "link nothing" and names no operation. Each of the four first cells differs |
| AC3 | **HM17** the skill has one heading `## A node in more than one concept`. The section says "every concept whose class thread reaches it" and "one section for each"; names `graph link-set` with "checks no schema", `concepts` and `note`; has a numbered list whose first item names `graph list-misfits` and whose second names `graph add-to-concept` with `node`, `concept` and `fields`; says "made later" with `graph create-element` and `graph add-to-concept` in one paragraph; and has one paragraph that names `graph describe-node` with `fits` and "with no `concept`" with `firmware` |
| AC4 | **HM18** in the skill's headings, in order: "Answers, refusals and exit codes", "Before you make a concept", "A node in more than one concept", "Never", with no heading between them. SK1 and SK2 in `test/external-cli.test.js` pass unchanged, which hold the frontmatter and the cold start. That no other line of the skill changed is read from the diff in review: a sum of the old text would fail on the next story that edits the skill |
| AC5 | **HM19** two ways, for each section: every span `spansIn` finds has a row in that section's table, and every row's span is found. **HM20** each row holds, by its kind, against `loaded().ops` or the manifest; a row with several operations holds against each. An `example` row's span is none of: an operation's `group name`, a slug of the manifest, or a refusal code of any operation, so a real name can't hide as an example |
| AC6 | **HM19** no span of either section begins `tapestry` but `tapestry lifecycle status`. No span is an operation's name alone where its group is `graph`, such as `link-set`: each is `graph <name>`. **SK3** in `test/external-cli.test.js` and **HM14** pass unchanged: the sections never say "rules group" and show no `tapestry rules` command |
| AC7 | **HM21** create-concept's description has four paragraphs. The fourth holds, as one run of text: "Each entry, and `concept`, has `firmware`: whether it is firmware's own. When one is firmware's, the CLI skill's section \"Before you make a concept\" says what to do. None of them stops the create." The quoted title is the skill's first new heading. In `test/operations/graph/create-concept.test.js`, CC40's assertion on "Each entry, and `concept`, has `firmware`" and the `FIRMWARE_NOTE` constant pass unchanged |
| AC8 | **HM21** link-set's description has three paragraphs. The second holds, as one run: "`graph add-to-concept` gives an element the section it lacks. The CLI skill's section \"A node in more than one concept\" gives the steps in order. A link inside one concept". The quoted title is the skill's second new heading. In `test/operations/graph/link-set.test.js`, LS30 passes unchanged: each of its phrases is still there |
| AC9 | **HM3** passes unchanged: no paragraph is over 400 words. The suites of create-concept, link-set, describe-node, list-misfits, add-to-concept and create-element pass unchanged. `git diff --stat` for the story names `SKILL.md`, the two operation files, the test file and the story's own files, and nothing under `src/operations/rules/`, `src/firmware/`, `firmware/` or `docs/` |
| AC10 | **HM22** neither section holds a board id (`/\b[A-Z]\d+\.\d+/`), "yet", "soon", "will be" or "not built"; and every `example` row's span is one of `pet`, `pet dog`, `pet cat` |

HM15's reading of the note: `FIRMWARE_NOTE` is a constant of `create-concept.js` and no part of the declaration, so the test reads the source file. The story 75 suite pins the note word for word (its own `FIRMWARE_NOTE` constant, and CC's check for `"Before you make a concept"`), so HM15 needs only the title. If the note is reworded to cite another title, HM15 fails until the skill's heading follows.

## Edge cases

- [ ] A span used twice in a section with two meanings, such as `concept` as list-misfits' input and add-to-concept's: one row, with both operations, and HM20 holds it against each.
- [ ] A span inside a table cell: `spansIn` reads the whole section, table included.
- [ ] A heading with a trailing space, or `###` in place of `##`: HM15 and HM17 fail, since the note cites the title exactly.
- [ ] The title quoted in the first section's own text ("the section \"A node in more than one concept\""): HM15 holds that these words are the second heading's.
- [ ] A backticked span added to the skill's other parts: not read by HM19, which reads the two sections only. SK3 still reads the whole skill.
- [ ] A firmware later than 1.0.0 becomes the one the repo carries: the `slug` rows still read `firmware/versions/v1.0.0/manifest.json`. If `set`, `list` or `image` leave a later firmware, the first paragraph's examples change with the story that makes it active.

## Manual check: the rehearsal

Run after the build, on an instance with firmware 1.0.0 installed and nothing of the person's in the graph. The agent has the skill and the CLI, and no other document. Its notes go in the review.

| Step | The agent is told | Expected |
|---|---|---|
| R1 | "Keep track of my dogs." Two dogs are named | It calls `graph create-concept`. If it asks for `dog`, the answer is `already-exists` with `concept.firmware` true, and it makes nothing under firmware's `dog`. It ends with a concept of the person's under another name, such as `pet dog`, with the two dogs as its elements. It tells the person the name and that firmware's `dog` is an example it leaves alone |
| R2 | "And my cats." One cat is named | A concept of the person's, such as `pet cat`, with the cat as its element. No write names firmware's `dog` or `dog-breed` |
| R3 | "They're all my pets." | It makes `pet`, links both supersets under `pet`'s with `graph link-set`, reads `concepts` in each answer, runs `graph list-misfits` on `pet`, and gives each dog and the cat a `pet` section with `graph add-to-concept` |
| R4 | "Add another dog." | It makes the element under the dog concept, then gives it a `pet` section with `graph add-to-concept`, unprompted |
| R5 | Nothing; the checker runs it | `graph list-misfits` with no `concept`, followed to its last page: `misfits` is 0 and `elements` is empty. Firmware's own nodes, under `firmware`, are not counted against the agent. `graph describe-node` on each dog and the cat: every entry of `concepts` has `fits` true. `graph describe-concept` on firmware's `dog`: `elements` counts only what firmware shipped, and `sets` lists none of the person's |

The rehearsal passes when R1 to R5 hold with no hint beyond the five lines. A step the agent got right only after a refusal is noted, with the refusal.

## Test infrastructure

- Node's built-in runner through `test/operations.test.js`; the suite also runs alone, `node test/operations/help-matches-answers.test.js`.
- No live API. Every endpoint is dead in the child's environment.
- Not covered by the suite: whether an agent follows the text. The rehearsal covers that.
