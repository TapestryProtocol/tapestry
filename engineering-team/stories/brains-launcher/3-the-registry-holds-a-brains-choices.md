# Story 3: The registry holds a brain's choices

**Status:** Done
**Created:** 2026-12-26
**Type:** Feature
**Epic:** `brains-launcher`
**Book:** `engineering-team/audits/private-by-default/book.md`

## Background

A brain is one hosted Tapestry instance, run by the launcher. A brain is getting a setting for who may read it (ADR
`security-auth-exposure/0012`). The launcher has to give each new brain a value, keep it whenever it writes the brain's
files again, and settle it for the brains that were there first. ADR 0003 decides that the launcher's registry holds each
brain's choices and that the files are written from there.

This story records what each brain is to be. The value takes effect when the brain runs an image that reads it.

## User-facing description

As a member of the team, I want my brain's choices to last through every update and restore, so that a brain I left private
never comes back public, nor the other way round. When it starts over with empty data, its publish setting lasts and its
read access goes back to private (story 7).

As the launcher's operator, I want to see which brains the upgrade closed and which it left open, so that I
know the state of each.

## Acceptance criteria

- [ ] **AC-1 A new brain is private.** Given a launch, when the brain is made, then its record and its `.env` both say
      `private`. The launch form has no box for it, and a request that names a read access changes nothing.
- [ ] **AC-2 Every path keeps the choices.** Update, restore, Start fresh, and a retry of a brain that has or hasn't run:
      each writes the read access, the upgrade marks and the publish setting that the record holds, for a private brain and
      for a public one. So does the launcher when it starts a brain whose container is gone.
      Story 7 changes this for a path that deletes the data first: that brain's record is set to private before the write.
- [ ] **AC-3 A forgotten choice stops the write.** When the read access is missing or isn't one of the two values, the
      publish setting isn't text on one line, a record holds both upgrade dates, or an upgrade date contradicts
      `readAccess`, no file is written and no container is touched (including before deleting data in Start fresh or
      Retry).
- [ ] **AC-4 A brain from before this becomes private, and is marked.** Given a record with no choices, when the launcher
      starts, then before it takes any work the record says `private` with `closedByUpgrade` and the date. It holds the
      publish setting from the brain's `.env`, or local-only where there is none. A second start changes nothing. So every
      such brain is marked before it first starts on a new image. A launcher that can't write the registry exits.
- [ ] **AC-5 A brain named to stay open stays public.** Given its name is in `keepPublicAtUpgrade` in `launcher.json`, then
      the record says `public` with `leftPublicByUpgrade` and the date. No record holds both dates. When at least one
      live record needs marking, `keepPublicAtUpgrade` must be present (use `[]` to keep none): a missing key stops the
      launcher before marking any record. An empty list keeps no brain open and logs one line. With a value that isn't a
      list of strings, or a name that matches no live brain (exact match with the first column of `cli.js list`), the
      launcher stops before marking any record, naming the key and what it found or the unknown name in quotes. A listed
      name that is live and already marked is left unchanged and logged. A `launcher.json` that can't be read or whose
      top level isn't a JSON object stops the launcher at every start (printing the message alone, without a stack), so
      nothing is marked and no update runs. The list is read only when at least one live record still needs marking, so a
      later edit reopens nothing and nothing is logged when nothing needs marking.
- [ ] **AC-6 It is said in three places.** The launcher says which brains the upgrade closed and which it left open, with the
      date: on each one's row on the launcher's page, at the end of the update's output, and in a column of `cli.js list`.
      A brain is called closed only once a start with `private` has succeeded (`closedByUpgradeDone`). The update's last
      lines name every marked live brain once under the line that is true for it: `left public by upgrade:`,
      `closed by upgrade:`, `marked private, still open until its next update:`,
      `marked private, not confirmed closed until it is started again with Retry:` (for a `failed` brain that may still
      be open, settled by Retry), and `marked private, not running:`. Only non-empty lines print. In `cli.js list`, a
      marked brain not yet closed reads `private, marked <date>, not confirmed closed` when `failed`, and otherwise
      `private, marked <date>, not closed yet`. A row for a brain left open says "Open to anyone with the address". A row
      for a running marked brain not yet closed says "This brain will be set to private at its next update."; for a
      `failed` one, "This brain will be set to private when it is started again with Retry."; for a `stopped` one, "This
      brain will be set to private when it is restored." After its own update has succeeded, it says "The update of
      <date> set it to private. Its owner can change that in the brain's own settings."
- [ ] **AC-7 The record wins over a hand edit.** When a brain's `.env` disagrees with its record, the next write puts the
      record's value back, and the brain's log names the line and gives no value.
- [ ] **AC-8 The password stays where it is.** It is carried across in the brain's `.env` as before, and the registry file
      never holds it.
- [ ] **AC-9 The ready check passes on a private brain.** A create and a restore finish when the brain answers only
      `GET /api/ready` to a stranger.

## Concepts touched

None in the concept graph. This is deployment configuration for the launcher in `deploy/`.

## Out of scope

- What the setting does inside a brain: ADR `security-auth-exposure/0012`.
- Following a choice that the owner makes inside the brain (ADR 0003, point 7).
- The firmware choice. `'v1'` is written now; a later story reads it.
- Changing a brain's choices from the launcher after launch.
- The launcher page's general warning. It stays until every door of a brain asks (ADR 0003, Implementation notes).

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/brains-launcher/0003-the-registry-holds-each-brains-choices.md`
- Test plan: `engineering-team/stories/brains-launcher/3-the-registry-holds-a-brains-choices.test-plan.md`
- Review: `engineering-team/reviews/brains-launcher/3-the-registry-holds-a-brains-choices.md`
