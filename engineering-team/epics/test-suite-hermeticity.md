# Epic: test-suite-hermeticity

**Created:** 2026-08-10
**Status:** In Progress
**Book:** `engineering-team/audits/honest-test-gate/book.md` (joined 2026-09-12 with the assertion sweep, #2)

## Goal

Make the test suites answer their own question and nothing else. A test that goes red for a reason
unrelated to its assertion is not a weak test — it is an **absence of a test**, plus a recurring tax
on every gate that runs it. This epic removes the environmental couplings that make suites report on
the machine's ambient state instead of on the code under test.

Named in OPEN.md row 13 (2026-07-02 harness sweep) and reinforced by its reviewer input (PR #337,
vcavallo): *"a CI gate must surface flakes, not normalize retry-until-green."* This epic is where
that normalization gets undone, one coupling at a time.

## Why it matters

Retry-until-green is not a workaround; it is a slow leak. Each spurious red costs a human the
judgment call "is this real?", and the cheapest way to answer it — re-run, or quiesce and re-run —
trains everyone to discount that suite's verdict. Once discounted, a **true** red in the same test
is indistinguishable from the noise, and the assertion has stopped protecting anything.

Row 150's flake is the worked example: it guards a **principle-4 invariant** (the relationship
primitives are strfry-free — BIBLE §30), which is exactly the class of assertion that must stay
trustworthy, and it is the one that had degraded furthest.

## Stories

`stories/test-suite-hermeticity/`:

1. **narrow-strfry-write-assertion-brackets** — the two whole-corpus `scan/count` brackets in
   `relationship-primitives` H8 and `relationship-primitives-probe` H4 measure the entire strfry
   corpus, so live `strfry-router` ingest inside the bracket window fails them. Closes OPEN.md
   row 150.
2. *(anticipated, not yet planned)* **assertion sweep** — the assertion patterns that report the
   wrong result: environmental skips masking zombie tests (row 59), same-second replaceable-event
   ties (row 60), loops over collections the feature hasn't produced yet (row 108), byte-offset
   source windows (row 109), and presence checks inside a capped page (row 126). Part of the
   `honest-test-gate` book.
3. **rw7-times-restarts-from-the-real-start** — RW7, in the tagging-edges real-time wrapper's suite,
   times a start by when the suite notices it. Inside the full gate's one big process, a burst of
   process launches makes it notice late, so RW7 failed about one CI run in 28 (2026-11-13 to 11-18).
   Ledger row `2026-10-08-realtime-wrapper-timing-flake-under-load`. A Bug: Architecture skipped, no
   ADR. Numbered past #2, which is cited elsewhere (ledger row
   `2026-11-16-story-numbers-ignore-planned-stories`).
4. **suite-env-changes-fail-the-gate** — the gate fails a suite that leaves `process.env` changed,
   at load or after its run, naming the keys, and gives every other suite the environment the gate
   began with. Story `graph-operations-first-slice` #46's suite showed the leak; ledger row
   `2026-11-20-suite-env-changes-reach-every-suite`. A Feature. It takes from #2 the cross-suite env
   hygiene that ADR `honest-test-gate/0001` sent there, `search-api-result-type-settings`'
   deliberate `TAPESTRY_SETTINGS_PATH` leak included. Also numbered past #2.
5. **operation-counts-come-from-the-catalog** — six suites (DS14, EN29, MF15, LM23, CB15, AD40)
   pin the graph operations catalog's stated counts as literals, so two branches that each add an
   operation merge cleanly into a wrong total that every suite still passes. They take the counts
   from the catalog's own rows instead, and a check holds the stated counts to the rows and every
   registered operation to a row. A Refactor. Also numbered past #2.
6. **describe-node-store-check-sees-the-run** — describe-node's DN13 and DN18 check for a store in the
   home folder of the process running the suite, which isn't the home folder describe-node runs with.
   So they fail on a machine that already holds `~/.tapestry/lmdb`, and on CI they can't see a store
   the run makes. Ledger row `2026-12-09-describe-node-home-lmdb-absence-check`. A Bug. Also numbered
   past #2.
7. **ci17g-fails-on-the-work-not-the-runner** — `graph concept-integration`'s CI17g pins the stop
   inside a search's expansion with a 1 s bound on one call, set on this Mac. CI runs that call 3.5 to
   5 times slower, so the check failed a markdown-only pull request at 1,236 ms (2026-12-21). Ledger
   row `2026-12-21-ci17g-wall-clock-bound-flake`. A Bug. Also numbered past #2.
8. **key-new-profile-keeps-its-entry** — the named-profiles suite's NP11b found the external CLI
   counting on time: a `key new --profile` run read its entry back 100 ms after writing `config.json`,
   assuming every other run had written by then. On CI one run's write landed later and dropped a
   profile whose run had exited 0 (2026-12-21). Every CLI write of `config.json` now takes a lock
   (ADR `test-suite-hermeticity/0006`). Ledger row `2026-12-21-np11b-profile-dropped-under-load`. A
   Bug. Also numbered past #2.
9. **growing-file-never-arrives-whole** — the file suite's CF18 found the external CLI checking for a
   growing file too late: when a read ended exactly at the size it checked, as it always does for a
   multiple of 64 KiB such as CF18's 8 MiB, it read past that size only after it had sent every
   checked byte. So the instance held the whole old-size body, and on CI it sometimes answered before the CLI
   noticed, and the CLI printed success (2026-12-21). The CLI now holds back the last checked bytes
   until it reads the file's end. Ledger row `2026-12-22-cf18-grown-file-reaches-instance-whole`. A
   Bug: Architecture skipped as obvious. Also numbered past #2.
10. **fault-server-refusals-arrive-whole** — the file suite's CF6 sometimes loses its 403, and the
   CLI exits 3 saying the answer was lost. The suite's fault server answers a refused upload and closes
   at once, while the CLI is still sending, and the kernel's reset can throw the answer away. The
   instance stopped doing that in story `graph-operations-first-slice` #131: it reads a refused body,
   within 8 MiB and 2 s, before it closes. The fault server's four early-answer upload modes now do the
   same. Ledger row `2026-12-22-cf6-refusal-lost-to-reset`. A Bug. Also numbered past #2.

## Out of scope (whole epic, unless a later story says otherwise)

- **The CI job** and the stack-free/live-API suite split — OPEN.md row 13 (b) and (c). This epic
  fixes couplings; standing up CI is its own story and depends on the split.
- **Playwright / e2e in CI** — explicitly deferred by row 13's reviewer input (heavy dependency
  setup, relay-state pollution). The hosted-throwaway-relay question belongs to that later phase.
- **Rewriting suites that are merely slow.** Slow is not flaky. Only couplings that produce wrong
  verdicts are in scope.

## Related

- OPEN.md row 13 — the parent finding (test-suite hermeticity + no CI).
- OPEN.md row 150 — the six-sighting flake story #1 closes.
- `docs/HARNESS_REVIEW_HANDOFF_2026-07-02.md` §4.1 R-E3.
