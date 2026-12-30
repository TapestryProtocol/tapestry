# Story 11: An answer nobody can read is no refusal

**Status:** Built, waiting for the owners' approval
**Created:** 2026-12-30
**Type:** Bug

## Background
When a change gets no answer, or an answer with a server error, the Explorer says the change may or may not be saved. Two cases still slip past that.

An answer with a 4xx status whose body is not the server's own, such as the page of a proxy, reads "The graph refused this change. Nothing changed." The graph said no such thing. So does a 2xx answer that says neither that the change was made nor that it was not, and one that says it worked with an outcome the page does not know.

The firmware safety switch says in its panel that nobody knows whether safety changed. Above the panel the switch still reads "On" or "Off", and the line below it says what holds while it is on or off.

## User-facing description
As a person who changes a graph, I want "Nothing changed" to mean that the server said so, so that I look before I send a change twice.

## Acceptance criteria
- [ ] Given a change whose answer has a body that is not a JSON object, at any status but 401 and 403, then the panel says the change may or may not be saved, with "Reload".
- [ ] Given a 2xx answer that says neither that the change was made nor that it was not, then the same panel shows.
- [ ] Given a 2xx answer that says it worked, with an outcome the page does not know, then the same panel shows.
- [ ] Given the server's own refusal, then its title and sentence are as before.
- [ ] Given a 401 or a 403 page, then the sign-in gate shows as before.
- [ ] Given a change of the firmware safety switch with no readable answer, then the panel stands in the switch's place, no switch and no line says it is on or off, and firmware's own items stay locked.
- [ ] Given that state, when the switch is read again and the read answers, then the switch shows what the graph holds and the panel goes.
- [ ] Given that state, then nothing sends the change again.

## Concepts touched
None.

## Out of scope
- Making a repeated create safe on the server.
- Reading back whether a lost change was saved.

## Open questions
None.

## Linked artifacts
- ADR: [`firmware-safety-switch/0003`, Amendment 3](../../decisions/firmware-safety-switch/0003-explorer-follows-firmware-safety.md)
- Test plan: [`11-an-answer-nobody-can-read-is-no-refusal.test-plan.md`](./11-an-answer-nobody-can-read-is-no-refusal.test-plan.md)
