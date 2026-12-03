# Two router configs under setup/ hold upload streams the publish switch never filters

**Id:** 2026-12-03-unused-router-configs-ignore-publish-switch
**Type:** cleanup
**Opened:** 2026-12-03 (publish-switch #2 (Loom G6.7), story Out of scope)
**Status:** OPEN
**Done:** —

`setup/strfry-router-tapestry.config` is referenced by nothing, and `setup/strfry-router-install.config` is the bare-metal systemd router's config. Neither is written by `buildConfigFromState`, so neither obeys local-only (ADR publish-switch/0002 § 2). Fix shape: delete the unreferenced one; generate or gate the bare-metal one, or document that bare-metal installs are not covered.

**Pointer:** engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.md § Out of scope
