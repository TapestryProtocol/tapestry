# Another session's gate running on the same machine failed seven `operations/*` suites in a Review gate, and the record cannot say so

**Id:** 2026-12-04-co-tenant-gate-load-fails-suites
**Type:** meta
**Opened:** 2026-12-04 (tapestries #8 review, book graph-only-concepts-in-tapestries)
**Status:** OPEN
**Done:** —

Review gate `20261204T130623Z-88839-3868` on a clean tree at `4cebe12a` recorded 16 failing suites: the nine environmental ones (OPEN.md row `2026-12-03-main-checkout-lacks-micromark`, plus `router-stream-limit-on-connect`) and seven more: `operations/graph/delete-concept`, `delete-set`, `delete-concept-agent-through-cli`, `operations/import/nostr-relay`, `operations/lifecycle/seed-firmware`, `seed-firmware-record` and `migrate-job`. Every message was a 100 s harness time limit or "wrote no result"; another session's gate was running in a second worktree (load average 20 on 8 CPUs). The first six passed when re-run through the gate engine on the same tree (`20261204T140342Z-47508-4cd7`: PASS, 148 passed, 6/6 suites). `migrate-job` K3 and K4 failed alone under that load on this tree and on a scratch copy of the base commit `2dac868c1`, and passed 6 of 6 once the load dropped.

Establishing this cost the Reviewer a second gate run and a base-commit comparison. Same family as rows `2026-11-29-update-node-shared-load-flake`, `2026-12-03-playwright-setup-times-out-under-gate` and `2026-12-01-slept-gate-run-reads-as-fail`: the record has nothing that says the machine was loaded. Fix shape: have the gate record the load average (or other running gate processes) at start and at each suite's end, so a time-limit failure under load reads as one.

**Pointer:** engineering-team/reviews/done/tapestries/8-graph-only-concepts-in-tapestries.md, § Attribution and harness friction 1, 2
