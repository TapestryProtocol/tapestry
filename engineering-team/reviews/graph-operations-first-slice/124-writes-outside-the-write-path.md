# Review: Story 124, the writes outside the write path, guarded or owner-only

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-11

## Round 1

**Diff:** `git diff origin/staging...5e5c27874` (the design commit, ten build commits, ADR 0124 Amendment 1).
**Verdict:** CHANGES_REQUESTED, nothing blocking.

### Quality gates

- [x] The reviewer read ADR 0124, story 124 and its test plan, ADR 0100, `protected.js`, `write.js`'s `writeStep` and the whole diff.
- [x] Every write `record` makes in `catalog/import/_letters.js` and every way `export nostr` signs, sends or records was traced. No way was found for an admin's import or export to change or publish a protected node, or a node of `protected` or `ruling`, without a ruling that opens it.
- [x] The owner-only change holds on every path through the operations: the internal command runs as `local`, the external CLI goes over HTTP where the central check refuses an admin, the list route hides the three, and migrate's job passes the run's caller to seed-firmware.
- [x] 37 mutations on a throwaway copy outside the worktree: 28 killed, 9 survived (one of them holds more, the safe way).
- [x] Suites on the branch as it stood: the new suite 19 passed; `protected-concepts` 35; the import suites (`cypher-engine` 12, `nostr-agent-through-cli` 1, `nostr-filter` 10, `nostr-graph` 12, `nostr-order` 11, `nostr-own` 7, `nostr-record` 15, `nostr-relay` 9, `nostr` 15); the export suites (`markdown-links` 10, `nostr-agent-through-cli` 1, `nostr-letters` 12, `nostr-links` 8, `nostr-own` 6, `nostr-send` 24, `nostr-shared-concepts` 6, `nostr` 16); lifecycle `migrate` 34, `migrate-job` 16, `restore` 23, `seed-firmware` 45, `seed-firmware-agent-through-cli` 1; `listen-host-and-local-trust` 23. All passed; the two live suites skipped.
- [x] No protected path, person's name or task id in the diff or the commit messages.
- [ ] The full gate was not run by the reviewer, and nothing ran against a live instance.

### Findings

1. **should-fix.** `import/nostr.js`, the graph import's second record of a letter ("again"). When that second record is held, the answer says `protected` with `node: null`, though the first record had already committed the node and its change entry; only the relationships the second pass would add were rolled back. Untested: removing the branch survives every suite.
2. **should-fix.** No test holds a `changed` letter of a protected node in export. Holding only `new` letters survives every suite, and the owner editing a node after an earlier export is the common case.
3. **should-fix.** Four places in `import/_letters.js` that count a node as changed are untested, and removing any one survives every suite: the references a placeholder merge moves (`MOVED_FROM`), the memberships WIRE makes for a new `IS_THE_CONCEPT_FOR`, the person node's new `AUTHORS`, and the merged placeholder's own key.
4. **should-fix.** Skipping import's read of the state after the write is caught only by OW16's count of reads. No test has an event whose outcome only the state after the write decides.
5. **nit.** Export's description says a link to a held node is dropped to its text. It is dropped only when the held node has no letter; otherwise it names the node's letter.
6. **nit.** ADR 0124 says seed-firmware, called from migrate, passes `gate`, and that a job sees `not-allowed`. `callOperation` runs no access check, and neither does the job; the run carries the caller that the HTTP check let through. A migrate an admin queued before this change deploys would still run.
7. **nit.** On an instance with no assistant pubkey, `stateOf` answers an empty state, so import holds nothing, as ADR 0100 accepted for writes.
8. **nit, by the ruling.** Since a new `AUTHORS` counts its `from`, an owner who puts a person node into a protected concept holds an admin's import of every new event by that person.

### Mutations that survived

| Mutation | Where | Finding |
|---|---|---|
| Skip the read after the write | `import/_letters.js` | 4 (caught only by a read count) |
| Drop the `MOVED_FROM` touches | `import/_letters.js` | 3 |
| Drop the `AUTHORS` touch | `import/_letters.js` | 3 |
| Drop the WIRE touches | `import/_letters.js` | 3 |
| Drop the unlink touches | `import/_letters.js` | near-equivalent: the event's own node is counted in both states |
| Drop the touches of placeholders the event made | `import/_letters.js` | equivalent: the nodes are new |
| Drop the merged placeholder's key | `import/_letters.js` | 3 |
| Drop the "again" branch | `import/nostr.js` | 1 |
| Hold only `new` letters | `export/nostr.js` | 2 |
| Ignore local-only publishing | `export/nostr.js` | none: holds more |

### Answered

Commits `59cc1e5e5`, `45caec713`, `b6e8e0330` and `d3cc7059b`. The second reading's hold keeps the first record's node (finding 1, OW21); OW13 goes on to hold a changed letter (finding 2); OW22 to OW25 hold each of the four touches (finding 3); OW26 is held by the state after the write alone (finding 4); the export's description, ADR 0124 Amendment 1 items 3 and 4, a line in its Consequences, and a line in the CLI's skill answer findings 5 to 8.

## Round 2

**Diff:** `git diff 5e5c27874..d3cc7059b`.
**Verdict:** CHANGES_REQUESTED, one small should-fix.

### Quality gates

- [x] Each round 1 finding was checked against the code and the new tests. Seven are answered; finding 1 is answered for the case it named.
- [x] Each new test reaches the path it names and checks the graph is unchanged as well as the outcome.
- [x] The round 1 mutations that survived, run again: the after-read caught by OW26 on behaviour; `MOVED_FROM` by OW22; `AUTHORS` by OW25; WIRE by OW23; the merged placeholder's key by OW24; the "again" branch by OW21; holding only `new` letters by OW13. The unlink touches and the touches of placeholders the event made still survive, near-equivalent and equivalent as in round 1.
- [x] Suites: the new suite 25 passed; `protected-concepts` 35; the import and export suites as in round 1; all 25 lifecycle suites passed (four live tests skipped); `listen-host-and-local-trust` 23.
- [ ] The full gate was not run by the reviewer. The builder's run at `d3cc7059b`: 11,591 passed, 3 failed, 670 skipped, the three in `router-stream-limit-on-connect`, which fails on every macOS run.

### Findings

1. **should-fix.** `import/nostr.js`: the words added to a second reading's hold say the letter was recorded earlier in the call whatever the first reading's outcome was. A letter held on its first reading, or failed, is read again when a graph's imports follow it, and its answer then claims a record that never happened. The reviewer ran it in a scratch probe: G1, held on both readings, answered `protected` with `node` null and words saying its node and record stay.
2. **nit.** The same words say "recorded earlier in this call" when the first reading was `unchanged`, the letter having been in the graph before the call.

### Answered

The words are added only when the first reading left the letter's node in the graph, and they say which: recorded earlier in the call, or in the graph before it. A first reading that left no node gives the judge's words alone and `node` null. OW27 (held on both readings) and OW28 (in the graph before the call) each fail on `d3cc7059b` and pass with the change. The import's outcome description and the CLI's skill say the same.
