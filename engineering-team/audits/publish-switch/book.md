# Book of Work: The owner decides whether the instance publishes outside

**Slug:** publish-switch
**Status:** Closed
**Opened:** 2026-12-02
**Closed:** 2026-12-03
**Close artifacts:** `audit.md` (Build Audit), `prd-seed.md` (no PRD: seed), in this folder.
**Confidence:** medium (acceptance-frame anchor; stack-free and mocked-UI evidence; no CI run on the branch yet; see `audit.md` § 5).

## Intent anchor

**Acceptance frame (no PRD).** Loom task G6.7 (`https://loom.brainstorm.world/t/G6.7`), from proposal P-175. David's
words: "I would like to pursue not only the smaller fix, but also the bigger fix: an owner-only switch. And I think
somewhere in settings, such as at /tapestry/settings/relays, would make more sense than to put it on my Tapestry
Assistant's page." ngit issue `8c5a6972` asks for the same switch and for the router and syncs to obey it.

### Acceptance frame

- [ ] The owner turns publishing to outside relays on or off from Settings → Relays (`/tapestry/settings/relays`).
- [ ] `/api/publish-policy` answers with the new value at once, and the value survives a restart and a launcher restore.
- [ ] An admin who is not the owner, and anyone else, can't change it.
- [ ] Everything that sends this instance's events outside obeys it: the server's own publishes (the Assistant's
      profile among them), the browser's publishes, the router and the syncs.
- [ ] The Assistant profile page links to the switch and does not host it.

## Epics in this book

- `publish-switch` — the owner's switch, and one meaning for "local-only" everywhere.
