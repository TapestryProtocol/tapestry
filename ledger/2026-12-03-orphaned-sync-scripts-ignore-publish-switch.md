# Two orphaned negentropy sync scripts would upload whatever the publish switch says

**Id:** 2026-12-03-orphaned-sync-scripts-ignore-publish-switch
**Type:** cleanup
**Opened:** 2026-12-03 (publish-switch #2 (Loom G6.7), story Out of scope)
**Status:** OPEN
**Done:** —

`src/manage/negentropySync/syncDCoSL.sh` runs `strfry sync wss://dcosl.brainstorm.world … --dir both`, and `src/pipeline/batch/negentropySync.sh` runs `strfry sync wss://relay.primal.net` with no `--dir` (strfry's default is both). Neither asks the publish policy. No code calls them today (only docs and `CODEBASE_ANALYSIS.md` name them); if anything starts to, they bypass the download-only rule of ADR publish-switch/0002 § 3. Fix shape: delete them, or route them through `runStrfrySync`.

**Pointer:** engineering-team/decisions/done/publish-switch/0002-uploads-run-download-only-while-local-only.md § Out of scope
