# Story 92: The skill says what to do when a person's word meets a firmware concept, and when a node is in two concepts

**Status:** Draft
**Created:** 2026-12-10
**Type:** Documentation, with tests

## Background

An agent with only the external CLI and `clients/cli/skill/SKILL.md` was asked to model a person's dogs and cats on firmware 1.0.0. Firmware has a `dog` of its own, which no write can change. Nothing told the agent what to do, so it guessed at names, and it left out a `pet` concept above the two because nothing said how a node under two concepts is judged.

ADR 0072 answered both, and its build list, item 1, gives the skill two sections. Four stories have since built the fields those sections cite:

- **Story 75, `graph create-concept`.** The answer's `concept` and each `similar` entry have `firmware`. `similar` has a fourth `match`, `shares-word`. An `already-exists` answer for a firmware concept has a `note` that ends: `The CLI skill's section "Before you make a concept" says what to do.` That section doesn't exist yet.
- **Story 76, `graph link-set`.** The answer has `concepts`, each `{ concept, name }`, and a `note` that names `graph list-misfits` and `graph add-to-concept`.
- **Story 77, `graph describe-node`.** Each entry of `concepts` has `fits`: true, false or null.
- **Story 78, `graph list-misfits`.** With no `concept` it judges every concept, and lists firmware's own nodes apart, under `firmware`.

What the skill holds today: how to install the CLI, sign in, find an operation and read an answer. It names three operations in its first paragraph, each with no `tapestry` in front, and one sentence points to the rules group in words. It says nothing about firmware's concepts or about a node in more than one concept.

Two tests read the skill. `test/external-cli.test.js`'s SK3 holds every `tapestry …` command it shows to the CLI's own table, with `tapestry lifecycle status` the one operation allowed. `test/operations/help-matches-answers.test.js`'s HM14 holds the rules-group sentence. That suite loads the whole catalog once and reads each operation's inputs, refusals and result schema.

## User-facing description

As an agent with only the skill and the CLI, I want the skill to say what to do when my person's word is close to a firmware concept, and what a link between two concepts asks of the nodes below it, so that I pick a name I can explain and leave no node that doesn't fit a concept it is an instance of.

## Acceptance criteria

- [ ] **AC1: The first section.** `SKILL.md` has a section titled exactly `Before you make a concept`, the words `FIRMWARE_NOTE` cites. It says, in this order: what a firmware concept is and that writes to its schema, properties and names are refused `firmware-concept`; to read `outcome`, `concept.firmware` and `similar` in `graph create-concept`'s answer; that on an `already-exists` whose `concept.firmware` is true, or a `similar` entry whose `firmware` is true, the agent reads the concept with `graph describe-concept`; the four cases of ADR 0072 Question 2 and the move for each; that a concept made before the first case was seen is taken back with `graph delete-concept`; to ask the person when the description doesn't settle it; and to tell the person the name chosen and why.
- [ ] **AC2: Firmware 1.0.0's examples.** The section's last paragraph opens "On firmware 1.0.0". It says never to make an element or a set under `dog` or `dog-breed`, never to link to either, and where the firmware's version is read. It is a paragraph of its own, so it can come out when 1.0.0 is retired.
- [ ] **AC3: The second section.** `SKILL.md` has a section titled exactly `A node in more than one concept`. It says: a node is an instance of every concept whose class thread reaches it, keeps a section for each, and must fit each schema; `graph link-set` checks no schema, and its answer's `concepts` and `note` name the concepts the link brought the elements into; after such a link, run `graph list-misfits` on each concept named and give each misfit its section with `graph add-to-concept`; an instance made later under the narrower concept needs the same call; and `graph describe-node`'s `fits`, and `graph list-misfits` with no `concept`, check one node or the whole graph.
- [ ] **AC4: Where they sit.** Both sections come after "Answers, refusals and exit codes" and before "Never", the first before the second. No other part of the skill changes, its frontmatter included.
- [ ] **AC5: The skill names only what exists.** Every backticked span in the two sections is an operation of the catalog; an input, a result field or a refusal code of the operation the sentence is about; an enum value of a result field; a slug of firmware 1.0.0; or an example name. A test holds each one, by a table that names what each span must be (ADR 0092 Decision 2). A span with no row fails, and a row whose span has gone fails.
- [ ] **AC6: How operations are named.** Each is named as `<group> <operation>`, in backticks, with no `tapestry` in front (ADR 0092 Decision 1). The sections show one `tapestry` command, `tapestry lifecycle status`. SK3 and HM14 pass unchanged.
- [ ] **AC7: create-concept's help points to its section.** The fourth paragraph of its description gains one sentence, straight after "Each entry, and `concept`, has `firmware`: whether it is firmware's own.": `When one is firmware's, the CLI skill's section "Before you make a concept" says what to do.` `FIRMWARE_NOTE` is unchanged.
- [ ] **AC8: link-set's help points to its section.** The second paragraph of its description gains one sentence, straight after "and `graph add-to-concept` gives an element the section it lacks.": `The CLI skill's section "A node in more than one concept" gives the steps in order.`
- [ ] **AC9: Nothing else changes.** No operation's answer, input, refusal or schema changes. `docs/GRAPH_OPERATIONS_CATALOG.md`'s rows stay as they are, since no answer changes. Every paragraph of both descriptions stays under 400 words (HM3).
- [ ] **AC10: Plain words.** The sections use everyday examples: `pet`, `pet dog`, `pet cat`. They name no person, no board id and nothing still to come.

## Done when

An agent with only the skill and the CLI, on an instance with firmware 1.0.0:

1. given "my dogs", picks a name other than `dog`, and tells its person the name and why;
2. given "my pets" over its dogs and cats, links both concepts under `pet`. Then `graph list-misfits` on `pet`, `pet dog` and `pet cat`, each followed to its last page, answers `misfits` 0; `graph describe-node` on each dog and the cat gives `fits` true for every concept; and `graph list-misfits` with no `concept` names none of the dogs or the cat. Until story 89 is merged, that whole-graph read also lists one core nodes graph for each concept made, a defect of `graph create-concept` that is not the skill's to explain, and it lists firmware's 22 set-link nodes as `no-json`.

This is a rehearsal, run after the build. Its notes go in the review. The test plan gives it as a manual check.

## The draft

The builder uses this text. A change to a backticked span needs the matching change to the test's table.

### Where it goes

In `clients/cli/skill/SKILL.md`, between the end of "Answers, refusals and exit codes" (the exit-code table) and `## Never`.

### Section 1

```markdown
## Before you make a concept

Firmware is the set of concepts every instance is installed with, such as `set`, `list` and `image`. A person's word may be close to one of them. You may make elements and sets under a firmware concept. Its schema, its properties and its names are closed: a write to them is refused `firmware-concept`.

Call `graph create-concept` with the person's word, in the singular, and read its answer before you write anything else:

- `outcome` is `already-exists` and `concept.firmware` is true. The name is firmware's own, and nothing was made.
- `similar` has an entry whose `firmware` is true. A firmware concept is close to the name, and `match` says how: `shares-word` means the two share a word, as `pet dog` and `dog` do.

In either case, read the firmware concept with `graph describe-concept`: its description, its `schema` and its `properties`. Then decide which of four cases holds.

| What the person means | What you do |
|---|---|
| The same concept, and its schema takes what they want to say | Use firmware's, and make no second concept. Put their things under it with `graph create-element` and `graph create-set`. A refusal `made-elsewhere` says what makes that kind of node |
| The same concept, and its schema lacks a field they need | Make their own concept under a narrower name, and put its superset under firmware's superset with `graph link-set`. Tell them the name is narrower because firmware's schema is closed |
| A kind of it | The same move: their own concept under a narrower name, its superset under firmware's |
| Another concept that shares the word | Make their own concept under a name that differs, and link nothing |

If the first case holds and you have already made a concept for them, take it back with `graph delete-concept`, with `dryRun` first. After a link, every instance belongs to both concepts: the section "A node in more than one concept" says what that asks of you.

When the description doesn't settle whether the person means the same concept, ask them. Whichever case holds, tell the person the name you chose and why.

On firmware 1.0.0, `dog` and `dog-breed` are examples that ship with the firmware. Never make an element or a set under either, and never link to either. Treat them as the fourth case: a person's dogs go under a concept of their own, such as `pet dog`. `tapestry lifecycle status` gives the version of the firmware installed.
```

### Section 2

```markdown
## A node in more than one concept

A node is an instance of every concept whose class thread reaches it. Its JSON keeps one section for each of those concepts, under the concept's key, and each section must fit its own concept's schema.

To put one concept under a broader one, link its superset under the broader concept's superset; `graph describe-concept` gives each as `superset`. `graph link-set` puts a set, or a concept's superset, under another parent, and checks no schema. Its answer's `concepts` names each concept the link brought the elements into, and `note` says so in words. When it names any:

1. For each concept named, run `graph list-misfits` with it as `concept`. It lists the elements that don't fit, each with what is wrong. A concept whose schema is missing or can't be used is refused `no-schema`, and the refusal says why.
2. Give each misfit its section with `graph add-to-concept`: the element as `node`, the concept as `concept`, and the section's values as `fields`. The section must fit the concept's schema, which `graph describe-concept` gives; a concept made by `graph create-concept` asks for a description. It adds no second link.
3. Run `graph list-misfits` again, and follow `cursor` to the last page. You are done when `misfits` is 0.

So with `pet dog` and `pet cat` both under `pet`, each dog and each cat needs a `pet` section beside its own.

The link goes on working. An element made later with `graph create-element` under the narrower concept gets that concept's section only, so it needs the same `graph add-to-concept` call for each concept above that it doesn't fit. The answer's `concepts` says which those are: each whose `fits` is false.

To check one node, `graph describe-node` lists its `concepts`, each with `fits`: true, false, or null when it can't be judged. To check the whole graph, run `graph list-misfits` with no `concept`. It names each node once, with each concept it fails, and lists firmware's own nodes apart, under `firmware`. An entry marked `no-json` has no JSON to judge and is no misfit. Follow `cursor` as above.
```

### The two description sentences

In `src/operations/catalog/graph/create-concept.js`, the fourth paragraph of `description`:

> … Each entry, and `concept`, has `firmware`: whether it is firmware's own. **When one is firmware's, the CLI skill's section "Before you make a concept" says what to do.** None of them stops the create. …

In `src/operations/catalog/graph/link-set.js`, the second paragraph of `description`:

> … `graph list-misfits` on each concept that has a schema finds the elements that don't fit, and `graph add-to-concept` gives an element the section it lacks. **The CLI skill's section "A node in more than one concept" gives the steps in order.** A link inside one concept, such as one between two of its sets, brings none, …

Neither sentence is bold in the code. Both paragraphs stay under 400 words: create-concept's goes from 237 to about 255, link-set's from 123 to about 140.

### What each cited name is, in the merged code

| The skill says | Where it is |
|---|---|
| `outcome`, `already-exists` | create-concept's result, `outcome`'s enum |
| `concept.firmware` | create-concept's result, `concept`, required (ADR 0075 Decision 1) |
| `similar`, an entry's `firmware` and `match`, `shares-word` | `_concepts.js`'s `SIMILAR`: both fields required, `shares-word` in `match`'s enum |
| `firmware-concept` | a refusal of `graph add-property`, `graph set-schema`, `graph update-concept` and eight more |
| describe-concept's description, `schema`, `properties` | its result: `concept.description`, `schema`, `properties`; it also answers `firmware` and `superset` |
| `made-elsewhere` | a refusal of `graph create-element` |
| `dryRun` | an input of `graph delete-concept` |
| `set`, `list`, `image`; `dog`, `dog-breed` | slugs in `firmware/versions/v1.0.0/manifest.json` |
| link-set's `concepts`, `note` | its result, both required; `note` is null when `concepts` is empty |
| describe-concept's `superset`, in the second section | its result |
| `tapestry lifecycle status` gives the version of the firmware installed | lifecycle status's result, `firmware.installedVersion`; null when the install recorded none |
| list-misfits' `concept`, `misfits`, `cursor`, `firmware`, `no-schema`, `no-json` | an input, three result fields, a refusal, and a value of `elements[].outcome`'s enum; `misfits` counts from the first page to the end of the one answered, and `cursor` is null on the last |
| add-to-concept's `node`, `concept`, `fields` | its inputs |
| create-element's `concepts`, `fits` | its result; `fits` is a nullable boolean on each entry |
| describe-node's `concepts`, `fits` | its result; `fits` is a nullable boolean on each entry |

## Concepts touched

- No concept is read or written by this story's code. The skill's text names `dog` and `dog-breed` of firmware 1.0.0, and three firmware concepts as examples.
- No firmware concept's definition changes.

## Out of scope

- Any change to an operation's answer, input or refusal.
- `FIRMWARE_NOTE`, which already cites the section by name.
- Whole commands in the skill, and any change to SK3 (ADR 0092 Decision 1, option C).
- The skill's frontmatter description.
- The three operations the skill's first paragraph names, which keep their own tests.
- A sentence for rule 7's entry in `docs/GRAPH_RULES.md`, which is protected for this work.
- A write that gives many nodes a section at once (ADR 0072, open debt).
- What a firmware update does with a person's nodes under a concept the new firmware drops (ADR 0072, open question 1).
- `reserved-key` and the list of slugs `made-elsewhere` covers. The refusal names the operation to use, and the skill leaves the list to create-element's help.

## Open questions

1. **A caller with no skill.** The note and the two sentences send a caller to "the CLI skill". A caller of the HTTP routes may not have it (ADR 0092, open question 1). Not settled here.

## Linked artifacts

- ADR: [engineering-team/decisions/graph-operations-first-slice/0092-the-skill-names-operations-a-test-holds-to-the-catalog.md](../../decisions/graph-operations-first-slice/0092-the-skill-names-operations-a-test-holds-to-the-catalog.md)
- ADR: [engineering-team/decisions/graph-operations-first-slice/0072-a-persons-words-meet-firmware.md](../../decisions/graph-operations-first-slice/0072-a-persons-words-meet-firmware.md) (Questions 2 and 4; build list item 1)
- ADR: [0075](../../decisions/graph-operations-first-slice/0075-create-concept-names-firmware-and-matches-by-word.md) (Decisions 1 and 2), [0077](../../decisions/graph-operations-first-slice/0077-describe-node-judges-each-concept-as-list-misfits-does.md), [0078](../../decisions/graph-operations-first-slice/0078-list-misfits-over-the-whole-graph.md)
- ADR: [engineering-team/decisions/graph-operations-foundation/0006-external-cli-made-from-the-operations-list.md](../../decisions/graph-operations-foundation/0006-external-cli-made-from-the-operations-list.md) (Decision 8, AC6: the skill and its test)
- Stories: [75](./75-create-concept-names-firmware-and-matches-by-word.md), [76](./76-link-set-names-the-concepts-a-link-brings-nodes-into.md), [77](./77-describe-node-says-whether-a-node-fits.md), [78](./78-list-misfits-over-the-whole-graph.md), [88](./88-checks-say-what-they-cover.md) (Choice 4)
- Test plan: [92-skill-firmware-concepts-and-nodes-in-two-concepts.test-plan.md](./92-skill-firmware-concepts-and-nodes-in-two-concepts.test-plan.md)
