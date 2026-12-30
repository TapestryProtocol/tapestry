# Story 10: A word whose prepared copy is missing says so in plain words

**Status:** Built, waiting for the owners' approval
**Created:** 2026-12-30
**Type:** Bug

## Background
The Explorer checks a word against a copy it prepares from the graph. When the copy is missing, a word's page, its checks, the preview panel and the tables explain it with the names of a store, a file and a build, and send the reader to the Dashboard. They also say "The Explorer only reads", which stopped being true when the Explorer learned to change the graph.

A reader sees "Fails" and may think the word is broken. The word is in the graph. The Explorer has nothing prepared to check it with, which is common in the minutes after an install.

## User-facing description
As a reader of a graph, I want the Explorer to tell me when it has no prepared copy of a word, so that I do not take the word for a broken one.

## Acceptance criteria
- [ ] Given a word whose prepared copy is missing, when its page, its checks, its preview or its mark in a table gives the reason, then the reason says that the word is saved in the graph, that the copy is missing, that its details cannot be shown or checked here, and that this does not mean the word is wrong.
- [ ] Given the graph holds the date the copy was last prepared, then the reason gives it.
- [ ] Given that reason on a word's page or its checks, then the line under it says the Explorer may still be preparing the copy, for example just after an install.
- [ ] Given a node with no prepared copy, when the preview panel's "Tapestry JSON" tab is open, then the tab says the copy is missing. When the read fails, the tab says the Explorer could not read it.
- [ ] Given a change that was saved and a copy that could not be prepared after it, then the Fields card says so without naming a build.
- [ ] Given any other reason, then the line under it says that the check only reads.
- [ ] Given "Neo4j properties" or "Stored JSON" in Advanced, then the head says that the tab only reads.
- [ ] Given a word whose prepared copy is missing, then its mark is still "Fails" and its fields still read "Not set".

## Concepts touched
None.

## Out of scope
- The mark, the counts and "Not set" for such a word (PRD D59).
- The Health Audit's rows and the Node reduction tab, which name the store on purpose.
- Naming "Derive All" as a remedy.

## Open questions
None.

## Linked artifacts
- ADR: [`0006-words-for-a-missing-prepared-copy.md`](../../decisions/tapestry-explorer-finish/0006-words-for-a-missing-prepared-copy.md)
- Test plan: [`10-a-word-whose-prepared-copy-is-missing.test-plan.md`](./10-a-word-whose-prepared-copy-is-missing.test-plan.md)
