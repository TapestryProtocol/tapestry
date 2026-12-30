# Story 8: Set up says when it does not know whether an install ran

**Status:** Built, waiting for the owners' approval
**Created:** 2026-12-30
**Type:** Bug

## Background
The Set up page sends one install at a time and then reads the setup's state. When the state holds no job for the step, the page says "The server did not start it. Nothing was installed."

That is right when the server refused the step. It can be false when no readable answer came back. A proxy may give up while the install runs, and the server keeps its job in memory only, so a restart forgets it. A second press has the same trouble: if its answer is lost, the page shows the first press's error as if it belonged to the second.

The page already shows a step's error beside "Installed", and already says so when it cannot read the state after sending. This story closes the case between them.

## User-facing description
As an instance's owner, I want the Set up page to tell me when it does not know what became of an install, so that I look again before I send it twice.

## Acceptance criteria
- [ ] Given an install whose request failed or whose answer could not be read, when the state read after it has no job of that press and the part is not in the graph, then the page says it does not know whether the install started or finished, and offers "Check again".
- [ ] Given that notice, when "Check again" is pressed, then the page reads the state once and sends no install. When the state answers, the notice goes and the page shows what the state says.
- [ ] Given a step that failed and a second press whose answer is lost, then the first press's error is not shown for the second.
- [ ] Given the server answered that it did not run the step, then the page says the server did not start it and nothing was installed.
- [ ] Given a lost answer and a part the graph holds, then no notice shows.
- [ ] Given a step that ended with an error and a part the graph holds, then both show, with the server's sentence.

## Concepts touched
None.

## Out of scope
- Naming the nodes that were not prepared after an install. `setup-status` does not say, so it needs a change on the server.
- A job that outlives a restart of the server.

## Open questions
None.

## Linked artifacts
- ADR: none. The rule is the one the page already follows when it cannot read the state.
- Test plan: [`8-set-up-says-when-it-does-not-know.test-plan.md`](./8-set-up-says-when-it-does-not-know.test-plan.md)
