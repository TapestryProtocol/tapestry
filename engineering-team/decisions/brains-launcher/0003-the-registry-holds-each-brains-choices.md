# ADR 0003: The launcher's registry holds each brain's choices

**Status:** Proposed
**Date:** 2026-12-26
**Story:** `engineering-team/stories/brains-launcher/3-the-registry-holds-a-brains-choices.md`
**Supersedes (in part):** ADR `brains-launcher/0002`: its Decision (Option A, the brain's `.env` is the record of its
publish setting) and the consequence that a hand edit to `.env` survives a roll. Its launch-form box, its local-only
default, its raw-string rule and its rule that only the JSON value `true` turns outside publishing on all stand.
**Changes:** one consequence of ADR `brains-launcher/0001`, that a brain's contents are public to anyone with its URL. It
will hold only for a brain set to `public`.
**Builds on:** ADR `security-auth-exposure/0012`, which defines read access inside a brain and reads
`BRAINSTORM_READ_ACCESS`.

## Context

A brain is one hosted Tapestry instance, run by the launcher. It gets a read-access setting (ADR
`security-auth-exposure/0012`). The launcher has to give each new brain its value, keep it through every rewrite of the
brain's files, and settle it for the brains that existed before the setting did.

What the runbook says that shapes it:

- What is in a brain can be read by anyone with its URL.
- The launcher sets a brain's starting value for publishing outside, in the brain's `.env`. That value lasts through
  rolls, restores, Retry and Start fresh.
- Once a brain's owner uses the publish switch, the switch wins (ADR `publish-switch/0001`).

ADR 0002 rejected the registry for one reason: a hand edit to `.env` had to survive a roll, because the edit was then the
way to change a running brain. The owner's publish switch is that way now, and read access works the same way: it is saved
inside the brain and wins over the environment. An owner has no need to edit `.env`, so the reason is gone.

No concepts are touched; this is deploy configuration.

## Options considered

### Option A: A line in `.env`, carried across at each place

What ADR 0002 does for the publish setting, repeated for read access.

- For: the pattern exists and is tested, and a hand edit survives.
- Against: each new choice needs its own code wherever the file is written, and a missed one is silent.
  For read access, a silent miss changes who can read a brain. The launcher can't list its brains' settings without
  opening each `.env`.

### Option B: The registry holds the choices, and the files are rendered from it *(chosen)*

- For: one record, written the way the registry already writes (to a temporary file, then renamed). Every path renders
  from it, so a path can't forget a choice. It outlives a purge. It can be listed.
- Against: a hand edit to `.env` no longer lasts. Existing records need a first value.

### Option C: The brain's own settings alone

The launcher writes nothing, and each brain keeps its choice in its own `settings.json`.

- For: the launcher stops owning a brain-level setting.
- Against: a new brain has no such file on its first start. Start fresh deletes it. The launcher couldn't say which brains
  the upgrade closed and which it left open, and that notice is part of the upgrade.

## Decision

**Option B.**

1. **The record.** Each brain's registry record gets a `choices` object:

   | Field | Holds | Reaches the brain as |
   |---|---|---|
   | `readAccess` | `private` or `public` | `BRAINSTORM_READ_ACCESS` |
   | `leftPublicByUpgrade` | the date the upgrade left it public, or `null` | `BRAINSTORM_READ_ACCESS_LEFT_PUBLIC` |
   | `closedByUpgrade` | the date the upgrade made it private, or `null` | nothing: it is the launcher's own note |
   | `publishLocalOnly` | the raw string of ADR 0002 | `BRAINSTORM_PUBLISH_LOCAL_ONLY` |
   | `firmware` | `'v1'`, written now (point 5) | nothing yet |

   Every write of a brain's `.env` and compose file (create, update, restore, start fresh, retry) renders from the record.
   The launcher also writes both files from the record before it starts a brain whose container is gone.
   No path reads a choice back from `.env`, except once, in point 3. The database password is not a choice. It stays in
   the brain's `.env` and never enters the registry.

2. **A new brain is `private`.** The launch form has no box for it. The owner opens a brain from inside it.

3. **A brain from before this change becomes private, unless it is named to stay open.** The first time the launcher meets
   a record with no `choices`, it marks it:
   - `readAccess: 'private'` and `closedByUpgrade` with the date, when the brain's name isn't on the keep-open list;
   - `readAccess: 'public'` and `leftPublicByUpgrade` with the date, when it is.

   A record never holds both dates. `publishLocalOnly` comes from the brain's `.env`, or is `'true'` when there is no line.
   The launcher does this as it starts, for every live record, before it takes any work, so a hand edit to the publish
   setting made before this change is kept. If it can't write the registry, it exits and serves nothing.

   **The keep-open list** is `keepPublicAtUpgrade` in the launcher's `launcher.json`, a list of brain names. It is read
   only when at least one live record still has no `choices`, so editing it later reopens no marked record. The key must
   be present when marking runs (use `[]` to keep no brain open); missing or `undefined` stops the launcher before
   marking any record, with an error saying that the key is not set and takes the list or `[]`. An empty list keeps no
   brain open and logs one line. Not a list of strings, or a name that matches no live brain (exact match with the first
   column of `cli.js list`): the launcher stops before marking any record, with an error naming the key and what it found
   or the unknown name in quotes. A listed name that is live and already marked changes nothing and logs one line naming
   it in quotes. A `launcher.json` that cannot be read or whose top level is not a JSON object stops the launcher at
   every start (printing the message alone, without a stack trace), so nothing is marked and no update runs.

   **How this fits the app's own rule.** Left to itself, the app keeps an install that already holds data open (ADR
   `security-auth-exposure/0012` Decision 7). On a hosted brain the launcher's value comes before that first-start rule, so
   the launcher's marking decides.

   The order is safe in either merge order because `deploy/host/roll-brains.sh` rebuilds the edge stack, the launcher
   with it, before it runs `cli.js roll`. If the launcher change arrives first, existing brains are marked before they
   restart on an image that reads the setting. If the app's gate arrives first, existing brains stay open under the app's
   first-start rule until the launcher marks them and restarts them with their values; any brain created in between is
   already private and must not be added to `keepPublicAtUpgrade`.

4. **The notice.** The launcher says which brains the upgrade closed and which it left open, and names a brain as closed
   only after a start with `private` has succeeded (`closedByUpgradeDone`):
   - on the launcher's page, the row of a brain left open says "Open to anyone with the address" and the date; the row
     of a marked brain not yet closed says it will be set to private at its next update (when `failed`, when it is
     started again with Retry; when `stopped`, when it is restored). Once that brain's own update has succeeded, the row
     says that the update set it to private and that its owner can change that in the brain's own settings;
   - the update's output ends with separate lines naming every marked live brain once: `left public by upgrade:`,
     `closed by upgrade:`, `marked private, still open until its next update:`,
     `marked private, not confirmed closed until it is started again with Retry:`, and `marked private, not running:`.
     Only non-empty lines print;
   - `cli.js list` shows `private, closed by the update of <date>` only once closed, `private, marked <date>, not confirmed closed`
     when `failed` and not yet confirmed, and otherwise `private, marked <date>, not closed yet`.

   The owner of a brain left open also sees a notice inside the brain while it is public (ADR
   `security-auth-exposure/0012` Decision 7), which is where the action that closes it is. The launcher passes
   `leftPublicByUpgrade` in for that.

5. **The firmware choice lives in the same record.** `'v1'` is written now into every new and marked record so a later
   change needs no second marking. Nothing reads the field yet.

6. **When `.env` and the record disagree, the record wins.** The next write replaces the file and notes the replaced
   line's name in the brain's log.

7. **The record follows the owner's choice (in a later change).** An owner changes read access inside the brain, and
   that saved choice wins there. In a later change, before it updates a brain, before it destroys one, and before it
   purges one that is running, the launcher will ask the brain for its read access, from inside the container, on the
   app's own port. Only an answer that comes from the owner's saved choice will change the record: its mode is written,
   and both upgrade marks are cleared. Any other answer leaves the record alone, and so does a brain that can't answer.
   Where the record and the answer differ, the update's output names the brain.
   *Added with story 7, and it takes the place of what this record says elsewhere about read access after a purge:* a
   brain that starts over with empty data (Start fresh, or a Retry that deletes the data first) starts private, whatever
   its record said, because the launcher sets the record to private before it deletes any brain's data; its owner opens it
   again from inside.

8. **Tests** (in the launcher's own suites, `deploy/launcher/test/`):
   - create: a new brain is `private`, in its record and in its `.env`;
   - update, restore, start fresh, and both kinds of retry: each writes the record's choices, for a `private` and for a
     `public` brain;
   - restart of the launcher: the record is unchanged, and nothing is marked a second time;
   - an old record off the keep-open list: it becomes `private` with `closedByUpgrade`, takes the publish setting from
     `.env`, and is named by the roll and by `list`;
   - an old record on the list: the same, with `public` and `leftPublicByUpgrade`;
   - an old record with no `.env`: marked, local-only;
   - the list itself: missing, empty, not a list of strings, a name with no record, and a change made after the marking;
   - a `launcher.json` that can't be read: the launcher stops, and nothing is marked;
   - a brain whose container is gone: it is started from files written from its record;
   - the row of a closed brain, before its own update and after it;
   - a hand-edited `.env` that disagrees with the record: the record's value is written, and the log names the line;
   - the owner's choice: a brain closed from inside is `private` in the record after the next update, its marks are
     gone, and Start fresh brings it back `private`; a brain that can't answer keeps its record;
   - the password: carried across as before, and absent from the registry file;
   - the template names every variable `renderBrain` writes, so a value can't stop at `.env`.

## Consequences

- A brain's choices last through every path the launcher has, and a new choice is one field, one line in `renderBrain` and
  one line in the template.
- **A hand edit to a choice in `.env` no longer survives an update.** The owner's switches inside the brain are how a
  running brain is changed. `deploy/RUNBOOK.md` says so.
- **The record will lag the owner's choice by up to a day** once the later change (point 7) lands: the launcher will
  ask at each update, at destroy and at a purge. Between those, its page shows the last answer. A brain that is down
  when it is purged starts again from the last answer the launcher had.
- **An existing brain that isn't on the keep-open list becomes private** once it runs an image that reads the setting. Its
  owner can open it from inside. The list has to be in place before the launcher is first rebuilt with this change.
- The first update after this change restarts every brain, even one whose image didn't change, because its settings did.
- An older launcher ignores `choices` and would write `.env` without the read-access line. A brain whose owner has saved
  no choice would then follow its own first-start rule: private if the launcher change ran first, or whatever first-start
  recorded if the app's gate ran first (ADR `security-auth-exposure/0012` Decision 7), until the launcher is rolled
  forward again.
- **Firmware reinstall required?** No.

## Implementation notes

- `deploy/launcher/lib/registry.js`: a record's `choices` is replaced whole by `patch`, so a caller passes the full
  object.
- `deploy/launcher/lib/brains.js`:
  - `create` adds `choices` to a new record: `readAccess: 'private'`, both dates `null`, and `publishLocalOnly`
    from the box.
  - A new `adoptOldRecords()` does point 3. It alone asks `deploy/launcher/lib/config.js` for the
    keep-open list. `deploy/launcher/server.js` calls it before `reconcile()` and before the
    control socket or the page answers.
  - `runCreate` and `runRestore`, and the restore inside `roll`, pass the record's `choices` to the backend. The read of
    the publish setting before a purge goes.
  - A later change will add `syncChoices(slug)` for point 7, called by `roll`, `destroy` and the purge path.
  - `reconcile` passes the record's `choices` and image tag to `ensureUp`.
  - A start that ends ready notes on the record, outside `choices`, the read access its files held
    (`startedReadAccess`). The row's sentence for a closed brain follows from it.
  - `list()` and `detail()` return `readAccess`, `leftPublicByUpgrade`, `closedByUpgrade` and `closedByUpgradeDone`.
    `roll` says the names at its end, a stopped early roll included.
- `deploy/launcher/backends/compose.js`: `create`, `restore` and `ensureUp` take `choices`. `ensureUp` writes the files and
  still leaves a container that is there alone. `readPublishLocalOnly` stays, used only by `adoptOldRecords`. The verbs
  list in the header comment follows.
- `deploy/launcher/lib/render.js`: `renderBrain` takes `choices` and throws when `readAccess` isn't one of the two values,
  so a caller that forgets it fails instead of writing a file without the line.
- `deploy/templates/brain.compose.yml`: `BRAINSTORM_READ_ACCESS` and `BRAINSTORM_READ_ACCESS_LEFT_PUBLIC` in the
  environment. A brain run by hand from an `.env` without them gets empty strings, which the app reads as not set (ADR
  `security-auth-exposure/0012` Decision 2).
- `deploy/launcher/cli.js`: the new column in `list`.
- `deploy/launcher/public/`: the row's notice in `page.js`. The warning at the top of `index.html` stays until every door
  of a brain asks the read-access policy and a check from outside has passed on a private brain. A change of its own then
  replaces it with a line saying that a new brain can be read only by its owner and the admins they add.
- `deploy/RUNBOOK.md`: the row "Do new brains publish outside?"; the `.env` under "Run one brain
  yourself", which gains `BRAINSTORM_READ_ACCESS=private`; the keep-open list, and when it has to be in place; how
  to see which brains the upgrade closed and which it left open; and how an owner opens a brain afterwards. The opening
  paragraph changes with the page's warning, and no sooner.
- The launcher's ready check needs no change. `GET /api/ready` stays open on a private brain.
- **Long-lived branches.** Only `staging` carries the launcher (ADR 0002), so `feat/tags` and `feature-magic-carpet` need
  no port. They get these files when they next take `staging`'s changes, and nothing on them runs the launcher.
- Tests are Phase 3's: `render.test.js`, `registry.test.js`, `compose.test.js`, `brains.test.js` and `http.test.js`, and
  `test/brains-launcher-repo.test.js` for the template.

## Out of scope

- Changing a brain's choices from the launcher after launch.
- What the firmware choice does.
- Backups of a brain or of the registry.
