# ADR 0092: The skill names operations and fields, and a test holds each one to the catalog

**Status:** Accepted (the decider, 2026-12-10, every recommendation as written)
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/92-skill-firmware-concepts-and-nodes-in-two-concepts.md`
**Amends:** ADR graph-operations-foundation/0006, Decision 8 and its AC6 ("lists no operation by hand"), for the two sections this story adds
**Builds on:** ADR graph-operations-first-slice/0072 (Questions 2 and 4, accepted as written; its build list, item 1), 0075 (create-concept's `firmware`, `shares-word` and its note), 0077 (`graph describe-node`'s `fits`), 0078 (`graph list-misfits` with no concept), and story 88's Choice 4 (the skill names the rules group in words)

## Context

1. **What ADR 0072 asks of the skill.** Its build list, item 1, gives `clients/cli/skill/SKILL.md` two sections: "Before you make a concept" and "A node in more than one concept". Both are procedures. An agent can only follow them if they name the operations to call and the fields to read.
2. **What ADR 0006 says.** Its AC6 asks for a skill "that lists no operation by hand, with a test that keeps it in step with the CLI". The reason is that the skill must not go stale when an operation changes. Story 88 kept to it: its one sentence names the rules group in words, and its test (HM14) holds that the paragraph names no operation.
3. **What SK3 checks.** `test/external-cli.test.js`'s SK3 reads every `tapestry …` command the skill shows in backticks or a code block. Each must be a command of the CLI's own table, a `<group>` placeholder, or `tapestry lifecycle status`. Its last line fails any `tapestry <group> <operation>` but that one. It reads nothing that doesn't begin with `tapestry`.
4. **The skill already names three operations.** Its first paragraph names `import nostr`, `export nostr` and `graph declare-shared`, each without `tapestry` in front, and each sentence has a test in its operation's own suite. So "lists no operation by hand" already means "shows no `tapestry <group> <operation>` command", and no test holds those three names to the catalog.
5. **The note already cites the section.** create-concept's `FIRMWARE_NOTE` ends: `The CLI skill's section "Before you make a concept" says what to do.` (ADR 0075 Decision 2). The title is fixed.
6. **Where `similar` comes from.** `similar` is part of `graph create-concept`'s answer. A call with a name no own concept has makes the concept and then lists what is close to it. A call with firmware's own name makes nothing and answers `already-exists`. ADR 0072 Question 3 chose `similar` over a `graph search` first, so that the agent learns of the firmware concept "at the call where it decides".
7. **What the catalog test can read.** `test/operations/help-matches-answers.test.js` loads the whole catalog once in a child and reads each operation's inputs, refusals and result schema. It already reads `SKILL.md`.

## Decision

### Decision 1. The two sections name operations, as `<group> <operation>` with no `tapestry` in front

**Options.**

- **A. Name none; describe each in words.** "The read that describes a concept", "the write that links a set". ADR 0006's AC6 holds as story 88 read it. The agent must then find each operation in the listing by its summary, and the procedure can't say which field to read. The rehearsal this work came from failed because nothing told the agent what to do, and prose without names tells it less.
- **B. Name each as `graph link-set`, in backticks, with no `tapestry` in front.** This is how the skill's first paragraph names its three. SK3 passes unchanged, since it reads only `tapestry …` commands. A new test holds every name to the catalog (Decision 2), which is the thing AC6 wanted from "lists none".
- **C. Show whole commands, `tapestry graph link-set --set … --parent …`.** The clearest for a reader. SK3's last line must then let any catalog operation through, and its flag check must read each operation's inputs. That rewrites a test of the CLI package to read the instance's catalog, which the CLI doesn't hold.

**Chosen: B.** The agent already knows from "Find and call an operation" that `tapestry <group> <operation> --help` shows what a call takes. The sections name the operation and the input or field that matters, and leave the flags to the help.

**What changes in ADR 0006's AC6.** The skill still lists no operation: it gives no table of them, and `tapestry`, with no arguments, is still how an agent learns what exists. A section may name an operation, a field, a refusal code or a match when a test holds each one to the catalog. The one exception to SK3 stays `tapestry lifecycle status`.

### Decision 2. Every backticked word in the two sections is accounted for

The test keeps a table for each section. Each row is one backticked span and what it must be: an operation; an input, a result field or a refusal code of a named operation; an enum value at a named place in a result schema; a firmware 1.0.0 slug, read from `firmware/versions/v1.0.0/manifest.json`; or an example name.

Two tests use the tables:

- every backticked span in a section has a row, and every row's span is in the section, so a name added to the skill without a row fails, and so does a row left behind;
- each row holds against the loaded catalog or the manifest.

**Options.**

- **A. A list of names the sections must hold.** The declare-shared, export and import tests do this. It catches a sentence removed. It doesn't catch a field renamed in the code, or a new name in the skill that nothing declares.
- **B. The two-way table.** As above. It costs a row for each span, and a row must be changed when the prose is.
- **C. Parse the prose.** Read "its answer's `concepts`" and work out which operation is meant. Fragile, and it would shape the prose to suit the parser.

**Chosen: B.** A span such as `concepts` is a field of four answers. The table says which one the sentence means, a reviewer checks that by eye once, and from then on a rename in the code fails the test.

### Decision 3. The section reads create-concept's answer, and says how to take back a concept made in error

"Before you make a concept" has the agent call `graph create-concept` and read `outcome`, `concept.firmware` and `similar` before any other write.

**Options.**

- **A. Look first with `graph search`, `kind` `concept`.** Nothing is made before the agent has looked. ADR 0072 Question 3 set this aside (its option A): a search match has no `firmware`, and the agent is one more call away at the moment it decides.
- **B. Read create-concept's answer.** One call. When the name is firmware's own, nothing is made. When the name only shares a word with a firmware concept, the concept is made, and in three of the four cases that is what the agent wanted. In the first case, the same concept, the agent has made a second one it shouldn't keep.
- **C. B, with the way back.** The section adds one sentence: in the first case, a concept already made is taken back with `graph delete-concept`, `dryRun` first.

**Chosen: C.** It follows the accepted question, and it leaves no case where the agent is told "make no second one" after it has made one.

### Decision 4. The firmware 1.0.0 rule is a paragraph of its own

The rule for `dog` and `dog-breed` sits in its own paragraph, the last of the first section, which opens "On firmware 1.0.0". ADR 0072 says the sentence goes when 1.0.0 is retired, so it should come out without touching the rest. The test holds that both slugs are in 1.0.0's manifest. When a later firmware is the one the repo carries, that test still reads the 1.0.0 folder, which a pinned release keeps (ADR 0043).

## Consequences

- **An agent has the names it needs.** Each section names its operations, and the test fails when one is renamed, removed, or loses a field the skill cites.
- **The skill is longer.** About 700 words more, in two sections after "Answers, refusals and exit codes".
- **A change to an operation the sections cite may now fail a skill test.** The builder of that change then learns the skill cites it.
- **The three older names stay as they are.** `import nostr`, `export nostr` and `graph declare-shared` in the first paragraph keep their own tests and gain no row. A later story may bring them under the table.
- **SK3 and HM14 pass unchanged.** The sections show one `tapestry` command, `tapestry lifecycle status`, and never the words "rules group".
- **Firmware reinstall required?** No. No firmware file changes.

## Out of scope

- Whole commands in the skill, and any change to SK3.
- The skill's frontmatter description.
- A write that gives many nodes a section at once (ADR 0072, open debt).
- The rehearsal itself, which is run after the build and recorded in the review.

## Open questions

1. **Whether the skill may assume it is read.** `FIRMWARE_NOTE` and the two description sentences send a caller to "the CLI skill". A caller of the HTTP routes with no skill has only the operations' help. The help of create-concept and link-set already says what each answer means; the skill adds the order of the steps. Nothing here changes that, and a later story may put the steps in the help as well.

## What the decider says to move it on

1. **Decision 1.** "Name them, held by a test" accepts. "Words only" changes it to A, and the story's draft is rewritten without names.
2. **Decision 2.** "Two-way table" accepts. "A list is enough" changes it to A.
3. **Decision 3.** "Read the answer, and say the way back" accepts. "Search first" changes it to A, against ADR 0072 Question 3.
4. **Decision 4.** "Its own paragraph" accepts.
