# Story 67: Each operation's help says what its answer holds, by the answer's own keys

**Status:** Done
**Created:** 2026-12-09
**Type:** Fix (help texts, and one refusal's `input`)

## Background

An agent with only the external CLI and `clients/cli/skill/SKILL.md` built a small concept graph on firmware v1.0.0 and read it back. The CLI's `--help` shows an operation's summary, its description, its result's description and its refusals, and not the result's schema, so the help's words are all the agent has to find a part of the answer by. Where the agent stumbled, the help disagreed with the answer or said too little:

1. `rules check`'s and `rules check-brain`'s help call the list they answer "findings"; the answer's key is `violations`. `graph describe-concept`'s help gives each set "its own element count"; the answer's key for it is `links`.
2. `graph create-element`'s `invalid-fields` refusal names the field only in its words. The skill says a refusal names the input at fault in `input`, and the other refusals of create-element set it (`bad-fields` sets `fields`, `unknown-concept` sets `concept`). The rule `element-fits-schema` makes the refusal, through `_schemas.js`'s `checkElements`, which sets `rule` only.
3. `graph create-concept`'s help doesn't say what a new concept's elements must hold. `_concepts.js`'s `conceptNodes` makes a schema whose section, under the concept's key, requires `name`, `slug` and `description`, each text, and marks `name` and `slug` unique (`x-tapestry.unique`). An element made with no `description` in its fields is refused `invalid-fields`.
4. `rules check-brain`'s description is four paragraphs, the first about 960 words and the whole about 2,000, so an agent can't scan it for what it takes, what it answers, or what a code means.

A walk of every declaration finds more of the first kind: twelve other operations answer a list whose key their help never names (`copies` and `skipped` of the element writes, `filledIn` of the property writes, `partOf` of `graph describe-node`, `letterOutOfDate` of `lifecycle seed-firmware`, `fixed` of `rules repair`), and `lifecycle upload-backup`'s help gives its answer as `{ backup, holds, graph, offlineMs, sameInstance, alreadyHeld }` while its declared result has no `offlineMs`, which the answer holds. `rules repair` and `rules list-rules` call `rules check`'s violations findings too.

## User-facing description

As an agent reading an operation's `--help` or its /docs entry, I want the help to name each part of the answer by the key the answer gives it, and to say what a write needs before I call it, so that I find what I'm looking for in the answer and don't learn a schema's rules from a refusal.

## Acceptance criteria

- [ ] **AC1: Lists by their keys.** Every operation's help (its summary, description and result description) names each list at the top of its answer by its key, in backticks or in a shape it gives. `rules check`, `rules check-brain`, `rules repair` and `rules list-rules` call `rules check`'s and `rules check-brain`'s entries violations, as their key `violations` and `rules repair`'s input `violation` do, and say "finding" nowhere in their help, their result's schema or the shared item schema in `catalog/rules/_rules.js`. The words of `rules repair`'s refusals that name an id say a violation's id too. `graph describe-concept`'s help names `links` as each set's element count. The keys stay as they are.
- [ ] **AC2: Shapes by their keys.** Every shape a help gives in braces, such as `{ id, name, why }`, names only keys its answer has. `lifecycle upload-backup` declares the `offlineMs` it answers.
- [ ] **AC3: `invalid-fields` names its input.** When `graph create-element` refuses `invalid-fields`, the refusal's `input` is `name` when every problem it names is at the section's `name` or `slug`, which the name gives; `fields` when every problem is elsewhere in the concept's section, the part of the element's JSON `fields` fills; and it has no `input` for a mix of the two, or when a problem lies outside the section, such as in the word block's `wordTypes`. It has no `input` either when the concept's section doesn't take a `name` or a `slug` at all: every element's section holds both, so no input mends it. Its words, `rule` and status are as before, and no other refusal changes: not `no-schema`, not `value-not-allowed`, and not the `invalid-fields` of the other writes. Its description says so.
- [ ] **AC4: A new concept's schema.** `graph create-concept`'s help says what the schema it makes asks of each element: a section under the concept's key that requires `name`, `slug` and `description`, each text, with `name` and `slug` marked unique; that `graph create-element` fills `name` and `slug` from its name, so its `fields` must give a `description`; and that `graph add-property` and `graph set-schema` change the schema. A test reads the schema `conceptNodes` makes and holds the help to it.
- [ ] **AC5: `check-brain` in parts.** `rules check-brain`'s description says the same things in paragraphs of at most 200 words: what it takes, naming each input; what it answers, naming each key of the answer; the list of rules; what each violation holds; one paragraph for each rule, with what it judges, its codes and what it counts in `notJudged`; then `notJudged`, `notRun`, `complete` and paging. No operation's description has a paragraph over 400 words.
- [ ] **AC6: Held by a test.** One suite walks every declaration the catalog loads and fails when a help leaves a list of its answer unnamed, gives a shape with a key its answer lacks, or holds a paragraph over 400 words; it holds AC1's, AC4's and AC5's texts too. The CLI, the skill and `test/external-cli.test.js` need no change.

## Out of scope

- Renaming any key of any answer. `violations` stays, since `rules repair` takes `violation` and refuses `unknown-violation`; `links` stays, as `graph describe-concept` shipped it.
- `input` on the other writes' `invalid-fields` (`graph add-to-concept`, `graph update-node`, `graph create-set`, the property writes) and on `value-not-allowed`. Each is its own change to a refusal's shape.
- Showing the result's schema in the CLI's `--help`.
- The words of the rules' findings themselves (`src/operations/brain-rules/`, `src/operations/rules/`), which are messages in the answer, not help.
- Enforcing `x-tapestry.unique` in the element writes.

## Choices

There is no ADR: no choice here changes how an operation works. The three choices, and why:

1. **Change the words and keep the keys.** `violations` agrees with `rules repair`'s input `violation` and its refusal `unknown-violation`. The catalog's rows for the four rules operations said violation in places and finding in eleven others, and now say violation; "findings" was the odd one out, and renaming the key would break every caller. `links` is the one count `graph describe-concept` answers for a set, and the agent through the CLI already reads it.
2. **`input` names the one input that mends every problem.** The JSON the rule judges is built from `name`, `set` and `fields`. The section's `name` and `slug` come from `name`: `fields` may repeat them and may not change them (`_elements.js` refuses one that differs, `bad-fields`), so a problem at either is `name`'s to mend. Any other problem in the concept's section is one `fields` can mend. A problem in the word block comes from where the element goes, so naming `fields` there would send the agent to the wrong input, and problems that need two inputs mended name neither. A schema whose section doesn't take a `name` or a `slug` (`additionalProperties: false`, with neither among its properties) fits no element, since every element's section holds both, so no input mends it and the refusal names none. ajv reports a field the section doesn't take at the section's own path, so the check reads which field such a problem names from what `_schemas.js` keeps beside each problem, never from its words, and a problem's `path` and `message` are as before. With no one input at fault, the skill's "if one is" applies.
3. **`check-brain` by rule.** Each rule gets its own paragraph, opening with its id, holding what it judges, its codes and what it counts, so a reader looking up a code finds its rule's paragraph. The text is the old text moved, with "finding" read as violation and the joins the move loosened made plain: R3, R4, R5 and R7's `cannot-run` says, as R1's does, which run of `lifecycle seed-firmware` puts the concept back; the kept entries' paragraph says how they count `key-shared`, where it said "the same way"; R7's and R9's paragraphs say, as R4's does, that a fresh install breaks none of the three; and "What it takes" says a concept header's key stands for its concept.

## Linked artifacts
- Test plan: `engineering-team/stories/graph-operations-first-slice/67-help-matches-answers.test-plan.md`
