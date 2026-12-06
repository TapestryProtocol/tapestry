# On a Mac whose local image is old, `scripts/scratch-stack.sh up` fails: the current `src/` needs modules the image lacks, and `lifecycle backup` fails on the image's Neo4j layout

**Id:** 2026-12-01-scratch-stack-fails-on-stale-image
**Type:** meta
**Opened:** 2026-12-01 (story graph-operations-first-slice #49, Loom A10.22.a: the implementation's live check, on the MacBook Air)
**Status:** OPEN
**Done:** —

**What was seen.** `scripts/scratch-stack.sh` boots its instance from the local image `tapestry-tapestry` and mounts only this checkout's `src/` over it. On the MacBook Air, that image was seven months old (OPEN.md row 69).

1. **The app never started.** `up` reported "the scratch app did not come up in time" and removed the instance. Booted by hand, supervisor showed `brainstorm` in BACKOFF, and its error log said `Cannot find module 'ioredis'`, required from `src/api/streaming-etl/index.js`. The image's `node_modules` predates that dependency.
   - Workaround used: `docker cp` the checkout's `package.json` and `package-lock.json` into `/usr/local/lib/node_modules/brainstorm`, run `npm ci --omit=dev` there (21 seconds, 402 packages), then `supervisorctl restart brainstorm`. It runs inside the throwaway container only, and goes with it at `down`.
2. **`lifecycle backup` failed** once the app ran: `neo4j-admin database info failed: Database does not exist: 'neo4j'. Directory '/var/lib/neo4j/data/databases/neo4j' does not contain a database`. That looks like the same stale image's Neo4j layout (OPEN.md row 6). So the backup-and-restore live checks can't run on such an image at all.

The ledger rows about the scratch stack were all written on the Mac Studio, whose image is evidently fresh enough. Nothing in the script or the test plans says how old an image may be.

**Fix shape.**
- `up` checks the app's log when the app doesn't answer, and says so: "the image's node_modules lack <module>: rebuild the image, or let `up` install this checkout's dependencies into the scratch container". Or it does that install itself, behind a flag.
- Its own image check could compare the image's `package-lock.json` with the checkout's and warn first.
- The backup failure needs its own look on a current image before it's called the image's fault.

**Seen again, 2026-12-05** (story dlist-watchlist #1's review, OPEN.md row `2026-12-06-dlist-1-live-check-not-run`). Same `ioredis` failure. A variant of `up` mounted the shared stack's `tapestry_tapestry-node-modules` volume read-only, plus the checkout's `bin/`, `firmware/` and `package.json`. The app then started, but `POST /api/firmware/install` passed the script's 600-second curl limit (exit 28) while the Mac's load average was about 30, so `up` removed the instance. There is a second limit: with the shared stack using about 5 GiB of Docker's 5.8 GiB, a second instance's database doesn't fit. `up` could check the Docker VM's free memory before booting.

**Pointer:** `scripts/scratch-stack.sh`; ADR graph-operations-first-slice/0049 Amendment 2 (the run and its L5); OPEN.md rows 6 and 69.
