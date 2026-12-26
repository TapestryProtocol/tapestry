# Story 1: The whole graph's Node Reduction

**Status:** Done
**Approved:** by the owner, 2026-12-26 (UTC): "Story approved. Ready for design.", with the three picks under Open questions.
**Created:** 2026-12-26
**Type:** Feature

**Epic:** `graph-node-reduction` (#1), `engineering-team/epics/graph-node-reduction.md` (new with this story)
**Book:** `engineering-team/audits/graph-node-reduction/book.md` (acceptance frame, new with this story)
**Mockup:** [Node Reduction mockup](https://claude.ai/artifact/LDNcW2mdzdo4hCpvx5VHDi) (private to the owner)
**Loom:** none

The mockup's words bind, where this story does not say otherwise. Numbers in it are the owner's graph on 2026-12-25.

## Background

The Health Audit's sub-tab "Node Reduction" is a placeholder. Node Status already says whether each word is reduced. The owner asked on 2026-12-25 what this page should say besides that. What nothing says today is which words could be reduced now, and what stops the rest. A word's own Advanced tab "Node reduction" answers it, for one word at a time.

Measured on david.tapestry.ninja on 2026-12-25, by asking for each of its 3,253 words, without changing it:

| State | Words |
|---|---|
| Reduced | 1 |
| Ready | 48 |
| Not ready yet | 1,696 |
| Part of a concept's structure | 1,508 |

| What is in the way of the 1,696 | Words | No other reason |
|---|---|---|
| A JSON Schema it is checked against doesn't validate | 1,585 | 252 |
| A field is a list | 1,184 | 62 |
| It has no Tapestry JSON | 103 | none |
| A value is too long | 70 | 12 |
| A value is empty or isn't text | 63 | none |
| The word doesn't validate | 51 | 7 |
| A field has no property node | 49 | none |
| A JSON Schema and its property tree don't match | 11 | none |

Asking word by word took about 15 minutes, too slow for a page.

The owner approved the mockup on 2026-12-25, with one change: "How about we have a link to the word's Graphical View tab, which contains the Create its Atoms button?"

## User-facing description

As the owner or an admin of an instance, I want one page that shows which words can be reduced now and what stops the others, so that I can create the Atoms of those that are ready, and see which fix would make the most of the others ready.

## Acceptance criteria

- [x] **AC1. Four states.** With the whole graph in view, Node Reduction puts each word in exactly one state, and shows each state's count.
  - **Reduced:** it has Atoms.
  - **Part of a concept's structure:** it has no Atoms and is part of a concept's own structure, such as a set or a property.
  - **Ready:** neither of those, and the word's own tab "Node reduction" says it can be reduced.
  - **Not ready yet:** every other word.

  The headline reads "1 of 3,253 words is reduced. 48 more can be." No state carries "Passes" or "Fails".

- [x] **AC2. The same answer as the word's own tab.** For any word, this page and the word's "Node reduction" tab agree on whether it can be reduced, and on why not.

- [x] **AC3. What is in the way.** A list gives each reason that stops a word that is not ready yet, with how many words it stops and how many of those have no other reason. The reason that stops the most words comes first, and a reason that stops none is left out. Every word not ready yet has at least one reason. Pressing a count shows those words in the table. The words of a concept's structure are not counted here.

- [x] **AC4. The table.** It has a row for each word, with the columns "Word", "State" and "What's in the way". Under the word's name stand its concepts.
  - A word not ready yet lists each of its reasons, with the fields or concepts behind it. Past three it names three and says how many more.
  - A word that is part of a concept says which part it is.
  - A reduced word says how many Atoms it has, and whether they match its data.

- [x] **AC5. Reduced words that are out of date.** A reduced word whose Atoms no longer match its data, or whose rebuilt JSON no longer fits its JSON Schemas, reads "Reduced, out of date" and still counts as reduced. When there are any, the top of the page says how many, and offers to show them. When there are none, it says nothing of them.

- [x] **AC6. The link to the picture.** A row of a ready word has the link "Graphical View", which opens that word's tab of that name, where "Create its Atoms…" stands. A reduced word's row has it too, to see its Atoms. Other rows don't. The rest of a row opens the word's own "Node reduction" tab. Each link says to a screen reader which word it is for.

- [x] **AC7. Finding words.** The table shows 25 rows at a time, and 50 or 100 on request.
  - **Buttons** show one state alone, each with its count, and "Out of date" when there are any. Apart from "All", one with no words is left out.
  - **"Sort and filter"** filters by name, concept and reason, or by a reason alone, and sorts by state, word or number of reasons. A column heading sorts too.
  - **At first** the order is out of date, ready, reduced, not ready yet, then parts of a concept's structure, each by name.

- [x] **AC8. While it checks.** The check starts when the page opens. The page shows how many words are checked, and marks its counts as the counts so far until all are done.

- [x] **AC9. How long it takes.** On david.tapestry.ninja, all its words are checked in 30 seconds or less.

- [x] **AC10. Failing.** When the words can't be read, the page says so, shows no count, and offers "Try again". When the check stops partway, what was checked stays, the page says that it is not complete, and "Try again" is offered.

- [x] **AC11. What stays.** With one tapestry in view, Node Reduction shows its placeholder as today. Node Status and the Overview don't change. The page only reads: it changes nothing and keeps no result.

## Concepts touched

Read only. Each handle takes the instance's assistant key, resolved at runtime.

- `39998:<SBA>:word`, `39998:<SBA>:concept-header`, `39998:<SBA>:json-schema`, `39998:<SBA>:primary-property`, `39998:<SBA>:property`, `39998:<SBA>:atom`, `39998:<SBA>:tapestry-value`

## Out of scope

- **Creating Atoms from this page,** for one word or many. The link leads to where one word's are made.
- **Reducing lists.** How to is not designed yet.
- **Mending what it finds.** In a sample of 35 JSON Schemas, each of the 27 that failed did so only because its word types don't name it a validation tool.
- **Whether the words of a concept's structure should ever be reduced.**
- **This page's results on the Overview.** Its Reduction line stays as it is.
- **Node Reduction for one tapestry.**

## Open questions

Each has a pick, which stands unless the owner says otherwise.

1. **Are the words of a concept's structure listed?** *Pick: yes, last, as in the mockup, so every word can be found.*
2. **What counts as fast enough?** *Pick: 30 seconds, as AC9 says. Node Status took about 12 there. If the design finds that this can't be met, it comes back to the owner.*
3. **What about a graph with very many words?** *Pick: above Node Status's limit of 50,000 rows, the page says that there are too many words to check.*

## Linked artifacts
- ADR: `engineering-team/decisions/graph-node-reduction/0001-one-set-of-rules-a-hundred-words-at-a-time.md`
- Test plan: `engineering-team/stories/graph-node-reduction/1-node-reduction.test-plan.md`
- Review: `engineering-team/reviews/graph-node-reduction/1-node-reduction.md` (PASS)
