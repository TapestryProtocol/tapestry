# Story 2: A brain keeps its publish setting, and a launch can ask to publish outside

**Status:** Done
**Created:** 2026-12-02
**Type:** Feature
**Epic:** brains-launcher
**Loom:** G6.6 (from P-174)

## Background

The launcher writes every brain's `.env` with `BRAINSTORM_PUBLISH_LOCAL_ONLY=true`, so everything a brain publishes,
its Assistant's profile included, stays on the brain's own relay. david.tapestry.ninja shows "This instance is set to
publish locally only" on its Assistant profile page, and its `/api/publish-policy` answers `allowExternalPublish:false`.

An owner who wants their brain to publish to outside relays has no lasting way to get it. Editing the brain's `.env` on
the droplet works until the launcher next writes that file from its template, which a restore does and so does every
roll, the routine update of all brains to a new image. Editing `brainstorm.conf` inside the container does nothing,
because the container's environment is read first.

This story is the stopgap. Loom's G6.7 adds the owner's own switch in Tapestry's Settings → Relays, stored on the brain's
data volume. Once that ships, the launcher's value only sets a new brain's starting point.

## User-facing description

As a team member launching a brain, I want to choose whether it publishes to outside relays, and have that choice
stay put, so that my brain's Assistant profile and other events reach the relays I mean them to reach.

## Acceptance criteria

- [ ] **Default unchanged.** Given the launch page with its new "Publish to outside relays" box left unticked, when a
      member launches a brain, then the brain answers `allowExternalPublish:false` at `/api/publish-policy`, as every
      brain does today.
- [ ] **Launch publishing outside.** Given the box ticked, when a member launches a brain, then once it is `running`
      it answers `allowExternalPublish:true`.
- [ ] **A roll keeps it.** Given a brain publishing outside (launched so, or set so by editing its `.env`), when the
      operator runs a roll, then after the roll it still answers `allowExternalPublish:true`. A local-only brain stays
      local-only.
- [ ] **Destroy and restore keep it.** Given a brain publishing outside, when its owner destroys it and restores it
      within the grace week, then it still answers `allowExternalPublish:true`.
- [ ] **Brains from before this story.** Given a brain whose `.env` predates this story, when it is rolled or restored,
      then it keeps the value its `.env` holds, and `true` when the line is missing.

## Concepts touched

None in the concept graph. This is deployment configuration for the launcher in `deploy/`.

## Out of scope

- Changing the setting from the launcher after launch. Until G6.7 ships, an owner changes it with a one-time `.env`
  edit on the droplet, which this story makes last.
- The owner's switch in Tapestry's Settings → Relays, and making the router and syncs obey the setting: G6.7.
- Self-hosters running one brain from `deploy/templates/brain.compose.yml` by hand: they already write their own `.env`.
  The runbook's line on the setting is updated to say how a launch chooses it.

## Open questions

None. Settled with David on 2026-12-02: the choice is a box on the launch page, unticked by default; changing it after
launch waits for G6.7.

## Linked artifacts
- Loom task: https://loom.brainstorm.world/t/G6.6
- ADR: `engineering-team/decisions/brains-launcher/0002-the-brains-env-holds-its-publish-setting.md`
- Test plan: `engineering-team/stories/brains-launcher/2-keep-the-publish-setting.test-plan.md`
- Review: `engineering-team/reviews/brains-launcher/2-keep-the-publish-setting.md`
