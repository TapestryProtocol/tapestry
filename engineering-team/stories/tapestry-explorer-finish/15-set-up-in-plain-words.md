# Story 15: Set up in plain words

**Status:** Built, waiting for the owners' approval
**Created:** 2026-12-30
**Type:** Copy change

## Background
Set up is the first page an owner sees in a new brain. It tells them what a concept is, says it is preparing each node, and counts the nodes of each finished piece. None of that helps a person who has not used the brain yet. When both pieces are in, the page says the Explorer can be opened, while its button goes to Home.

## User-facing description
As an instance's owner, I want the Set up page to use words I already know, so that I can set up my brain without learning how it is stored.

## Acceptance criteria
- [ ] Given the page is open, then the line under Firmware reads "What every brain runs on: how it holds ideas, how they link, and the rules that keep it sound." The name stays Firmware.
- [ ] Given a step or a pack is in the last phase of its install, then the page reads "Getting it ready…", on screen and in what a screen reader is given.
- [ ] Given a step or a pack is installed, then its row reads "Installed" with its tick and no count.
- [ ] Given both pieces are installed and neither is still installing, then the page reads "Both pieces are installed. Go to Home to start."
- [ ] Given any state of the page, then every other word is as it was.

## Concepts touched
None.

## Out of scope
- The Foundation's name and sentence.
- The words the server sends when an install fails.
- Home's own words.

## Open questions
None.

## Linked artifacts
- ADR: none
- Test plan: [`15-set-up-in-plain-words.test-plan.md`](./15-set-up-in-plain-words.test-plan.md)
