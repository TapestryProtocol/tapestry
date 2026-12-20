# create-concept's note on a firmware concept says writes are refused, which is untrue with firmware safety off

**Id:** 2026-12-20-create-concept-firmware-note-outdated
**Type:** bug
**Opened:** 2026-12-20 (story firmware-safety-switch #2, review round 1 finding 2)
**Status:** OPEN
**Done:** —

create-concept of a concept that is firmware's own answers `already-exists` with a note: "Writes to its properties or its schema are refused (firmware-concept)." With firmware safety off, those writes go through, so the note is untrue. Story firmware-safety-switch #2 left the words alone on purpose: its AC-9 holds every answer other than the four locks' and the delete note unchanged, with safety on or off.

The likely fix is a note that says those writes are refused while firmware safety is on, in story firmware-safety-switch #3 or a follow-up. The note names no operation, so the fix touches no other answer.

**Pointer:** `src/operations/catalog/graph/create-concept.js` (`FIRMWARE_NOTE`, used where it answers `already-exists`, and the operation's description, which says the same); the suites that pin the note's words, `test/operations/graph/create-concept.test.js` and `test/operations/graph/concepts-agent-through-cli.test.js`; ADR firmware-safety-switch/0002 Decision 5.
