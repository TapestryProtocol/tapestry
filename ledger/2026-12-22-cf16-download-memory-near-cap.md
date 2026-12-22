# CF16's 200 MB download once went over its 185 MiB memory limit on this Mac, though CI's runs peak near 110 MiB

**Id:** 2026-12-22-cf16-download-memory-near-cap
**Type:** bug
**Opened:** 2026-12-22 (found by a parallel session fixing CF18, whose branch was set aside; recorded by story `test-suite-hermeticity` #9)
**Status:** OPEN
**Done:** —

**What was seen.** `test/operations/cli-files-agent-through-cli.test.js` CF16 streams a 200 MB upload and a 200 MB download through the CLI and requires each to stay under 185 MiB of RSS. In one run on this Mac it failed, on the CLI as it is on staging: "200 MB download memory capped (maxRSS 209.3 MiB, peakRSS 209.3 MiB, peakHeap 11.8 MiB, peakAB 48.9 MiB)". The heap stayed small; RSS and ArrayBuffers grew.

**How close it runs.** The download's highest RSS, as the suite reports it (`maxRSS`):
- this Mac, the parallel session's runs: 120.5 to 179.6 MiB, besides the one failure (the main checkout's `tmp/cf18/phase3/*.log`);
- this Mac, story #9's runs: 119.0 to 143.7 MiB (`tmp/cf18-probe/phase4/after-*.log`, `tmp/cf18-probe/round2/after-tests-*.log`);
- Linux in a `node:22` container: 105.1 to 106.7 MiB (`tmp/cf18-probe/phase4/linux-after-*.log`);
- CI, eight runs from 50935036026 to 50955628198: 109.5 to 115.5 MiB, all passing (the main checkout's `tmp/cf18/phase3/ci-cf16.txt`).

So the limit has room on CI and little on a fast Mac. No CI run is known to have failed on it.

**The cause isn't known.** The faster the download (about 250 ms on this Mac against about 1 s on CI), the higher the peak, which points at buffers filling faster than the file's writes drain them. That is a guess, not a finding.

**Fix direction (not done).** Find what holds the memory before changing any limit. Never a retry. Its own story in `test-suite-hermeticity`.

**Pointer:** `test/operations/cli-files-agent-through-cli.test.js` CF16. The parallel session's branch, `fix/cf18-grows-before-the-last-read` (tip `48bf701a6`, local only), filed this with CF6 as one row, `2026-12-22-cli-file-suite-cf6-cf16`. CF6 is ledger row `2026-12-22-cf6-refusal-lost-to-reset`.
