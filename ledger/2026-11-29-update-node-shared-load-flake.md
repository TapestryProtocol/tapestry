# operations/graph/update-node-shared fails under load with "the child printed no result"

**Id:** 2026-11-29-update-node-shared-load-flake
**Type:** bug
**Opened:** 2026-11-29 (owner-assistant #3, Loom G5.9.c)
**Status:** OPEN
**Done:** —

Its SN11 failed twice in one day, each time while other heavy work ran on the machine:
- a full gate on a scratch copy of HEAD, beside a second full gate;
- round 2's review gate (`20261129T192515Z-92654-2f24`), beside a build, a browser probe and mutants.

Run alone it passes 13 of 13 in about 9 seconds. No changed file is on its path. It looks like a timeout or child-process race under load.

**Pointer:** gate records 20261129T174111Z-60660-6610 (the scratch HEAD copy) and 20261129T192515Z-92654-2f24
