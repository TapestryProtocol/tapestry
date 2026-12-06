# operations/graph/update-node-shared fails under load with "the child printed no result"

**Id:** 2026-11-29-update-node-shared-load-flake
**Type:** bug
**Opened:** 2026-11-29 (owner-assistant #3, Loom G5.9.c)
**Status:** OPEN
**Done:** —

Its SN11 failed twice in one day, each time while other heavy work ran on the machine:
- a full gate on a scratch copy of HEAD, beside a second full gate;
- round 2's review gate (`20261129T192515Z-92654-2f24`), beside a build, a browser probe and mutants.

Run alone it passes 13 of 13 in about 9 seconds.

Seen again on 2026-12-01 (owner-assistant #8, Loom G5.9.h), on the harness's 100-second timeout. Gate run `20261201T071739Z-94440-affb` failed SN11 here, `operations/lifecycle/migrate-job` K3 and K4, and `operations/lifecycle/seed-firmware` SF2. Gate run `20261201T125518Z-10646-14c3` failed seed-firmware SF2 again. Each passed alone, and the review's clean-tree run passed all three. So it is not only this suite: the heaviest operations suites run out of harness time when the machine is busy. No changed file is on its path. It looks like a timeout or child-process race under load.

Seen again on 2026-12-04 (tapestry-lmdb-protocol #2, Loom A10.54.b), while another session's full gate ran in another worktree. Gate run `20261204T133615Z-79101-22a7` failed `operations/graph/delete-concept` DC52, `operations/lifecycle/migrate-job` K3 and K4, and `operations/lifecycle/seed-firmware` SF2, SF3 and SF4, each on the harness's 100-second timeout or with no result written. The three rerun together (`20261204T140118Z-34585-0676`) passed delete-concept and seed-firmware, and failed migrate-job K3 and K4 again. Run alone, migrate-job passed 6 of 6 on the change (`20261204T140725Z-49502-ed30`) and on its base, `2dac868c1` (`20261204T140529Z-48972-30cb`). Only `.md` files differed from the base.

Seen again at that story's review, round 1, with no other gate running: no run in any worktree's `tmp/gate-runs/` overlapped it, and the process list showed none. Gate run `20261204T151641Z-16589-2d29` (8 jobs on 8 CPUs) failed `operations/lifecycle/migrate-job` K3 and K4, each "the harness run (exit 1) wrote no result". Alone it passed 6 of 6 on the change (`20261204T153522Z-40013-aeb5`) and on the base copy (`20261204T153603Z-40145-4256`). So the gate's own load is enough to trip migrate-job: another session's gate isn't needed. Staging's ledger row `2026-12-04-co-tenant-gate-load-fails-suites` puts such failures down to a co-tenant's gate, which this run didn't have.

**Pointer:** gate records 20261129T174111Z-60660-6610 (the scratch HEAD copy) and 20261129T192515Z-92654-2f24
