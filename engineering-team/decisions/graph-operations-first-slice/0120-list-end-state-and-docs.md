# ADR 0120: The list at its end state, and the docs

**Status:** Proposed
**Date:** 2026-12-11
**Story:** `engineering-team/stories/graph-operations-first-slice/120-list-end-state-and-docs.md`
**Builds on:** ADR 0080 (the installed-firmware reader; Context 3 and Decision 10), ADR 0096 (Decision 5, the carried folder), ADR 0110 (the installed-firmware list, the install route and the migration), ADR 0112 (Decisions 5, 11 and 13), ADR 0113 (Decision 13)

## Context

1. **The list holds six files after story 112** (`test/operations/firmware-files-readers.test.js`, `LISTED`): `src/api/firmware/carried.js`, `src/firmware/element-sync.js`, `src/firmware/graph-rules.js`, `src/firmware/install.js`, `src/operations/catalog/graph/_concepts.js` and `src/operations/catalog/lifecycle/seed-firmware.js`. A file is found when it requires the files module, `src/api/normalize/firmware.js`, or reads the firmware's folder itself.
2. **What each of the six reads**, checked in the code at this story's base:

   | File | Its read | Who requires the file |
   |---|---|---|
   | `src/firmware/install.js` | requires the files module at line 26 and calls `firmwareDir` (6 times), `getManifest` (4), `getTAPubkey` (7), `relAlias` (4), `categoryToSlug` (1) and `conceptUuid` (1) | `src/api/firmware/installRoute.js` |
   | `src/firmware/element-sync.js` | `relAlias`, required inside one function at line 72 | `src/firmware/install.js` alone |
   | `src/firmware/graph-rules.js` | `firmwareDir`, in `elementsDir` at line 300, the folder its element files go to | run as `node src/firmware/graph-rules.js`; a test runs its `--check` |
   | `src/operations/catalog/lifecycle/seed-firmware.js` | `firmwareDir`, at line 135, which it hands to `buildTarget` in `src/firmware/target.js` | the operations' catalog |
   | `src/api/firmware/carried.js` | reads the folder with `fs` and does not require the files module | `src/api/firmware/index.js`, `src/operations/catalog/lifecycle/_migrations.js` and `src/api/normalize/index.js` |
   | `src/operations/catalog/graph/_concepts.js` | `JSON_SCHEMA_WORD_TYPES`, in `conceptNodes` at line 260 | the graph operations, and `src/firmware/target.js` |

3. **The three readers of `carried.js`.**
   - `src/api/firmware/index.js` reads `carried().version` to decide whether `POST /api/firmware/install` is today's install or the refusal, and reads `carried()` for `GET /api/firmware/versions` and for the carried version in status (ADR 0096 Decisions 5, 6 and 12).
   - `_migrations.js` reads `carried({ versionsDir: null }).version` in the `installed-firmware-list` migration, which writes the list by running seed-firmware over the carried files (ADR 0110 Decision 8).
   - `apply-enumerations` in `src/api/normalize/index.js` reads `carriedEnumerations()` for the switch `enforce-wordType-conditionals`, an instruction to today's install (ADR 0112 Decision 5).
4. **`JSON_SCHEMA_WORD_TYPES` has a home in code.** `src/lib/jsonSchemaWordTypes.js` holds the frozen list `['word', 'validationTool', 'jsonSchema']` since story 112. The files module requires that file and exports the same array "for the readers that have not moved". Under `src/` the one such reader is `conceptNodes`.
5. **The files module exports fifteen names.** Callers were found by reading every file that requires the module (5 under `src/`, 24 under `test/`, none under `tools/` or `ui/`) and by a word search for each name across `src/`, `test/`, `tools/` and `ui/src/`.

   | Export | Callers through the module |
   |---|---|
   | `firmwareDir` | `install.js`, `graph-rules.js`, `seed-firmware.js`; tests that build a target from the folder |
   | `getManifest` | `install.js`; five test files, one of which replaces it on the module object |
   | `getTAPubkey` | `install.js`; one test file, which replaces it |
   | `relAlias` | `install.js`, `element-sync.js`; tests and two test helpers |
   | `categoryToSlug` | `install.js` |
   | `conceptUuid` | `install.js` |
   | `JSON_SCHEMA_WORD_TYPES` | `_concepts.js`; `test/firmware-nodes-hold-their-concepts-keys.test.js`, `test/operations/route-firmware.test.js`, `test/operations/graph/core-nodes-graph-slug.test.js`, `test/helpers/todaysCreateConcept.js`, `test/helpers/todaysFirmwareRoutes.js` |
   | `relCanonical` | none |
   | `allRelationshipTypes` | none |
   | `getConcept` | none |
   | `allConcepts` | none |
   | `getConceptSchema` | none |
   | `loadElements` | none |
   | `conceptSlugFromUuid` | none |
   | `clearCache` | none |

   Other files define functions with the same names as some exports and are no callers of the module: `conceptUuid` and `relAlias` in `src/lib/routeFirmware.js`, `categoryToSlug` in `src/firmware/target.js`, `clearCache` in `src/utils/customerManager.js`, and `conceptUuid` as a field name in files under `ui/src/`. `test/operations/older-routes-read-graph.test.js` holds five of the names as text, to check that the older route files do not name them.
6. **The files module is not under a protected path.** It is `src/api/normalize/firmware.js`. None of the eight uncalled exports is used by a file under `src/firmware/`.
7. **`firmwareHeadersIn` is gone.** Story 110 removed it from `_concepts.js` with its export (ADR 0110 Decision 2). Nothing under `src/`, `tools/` or `ui/` names it, and three suites assert its absence.
8. **What the three docs say about reading firmware today.**
   - `docs/STACK.md`, the Firmware section: "The operations read firmware from the files, through `src/api/normalize/firmware.js`. They find firmware nodes by slug (...) at the address `39998:<assistant>:<slug>`." It also says of seed-firmware that "Nothing calls it on its own yet", and names `src/api/firmware/index.js` as the file of the install route. Its table of open questions says of slugs and addresses: "The operations find firmware by them; changing them means changing the operations."
   - `AGENTS.md` says nothing about how code reads firmware. §2 sends an agent with no stack to `firmware/*.json`, "the concept definitions the graph is built from". §5 says of an instance's assistant pubkey: "Once you have it, you can construct handles deterministically from slugs."
   - `BIBLE.md` §7, under Location: "The server reads from `firmware/active/` at runtime." Under Key Design: "The function `firmware.conceptUuid(slug)` computes this from the SBA pubkey + slug. No more hardcoded UUIDs in config files." Under seed-firmware: "An instance seed-firmware alone installed reads as not installed to `GET /api/firmware/install-status`, which counts only the headers labelled `NostrEvent`".
9. **What the code does**, for the doc sentences above.
   - Graph operations, the rules, status, readiness, the Firmware page, the older routes and the Tapestries pages take relationship names, firmware addresses, the installed concepts, the rulebook and what firmware made from `src/lib/installedFirmware.js` (stories 93, 96, 110, 111, 112 and 113). Routes reach it through `src/lib/routeFirmware.js`.
   - `KERNEL` in the reader is the one table that holds firmware's slugs, the header kind 39998 and the relationship types' names. Its own comment calls it "the one place for the assumption that firmware keeps today's slugs and that a firmware concept's header sits at `39998:<assistant>:<slug>`".
   - `POST /api/firmware/install` is handled by `src/api/firmware/installRoute.js`, which runs today's install and then `lifecycle seed-firmware`, which writes the installed-firmware list (ADR 0110 Decision 7). The `installed-firmware-list` migration runs seed-firmware on an instance installed before there was a list.
   - `readInstallState` counts headers labelled `NostrEvent` or `TapestryNode` when the instance has a list, so an instance seed-firmware installed reads as installed (ADR 0096 Decision 2 and the ruling under its Decision 4).
10. **`docs/GRAPH_RULES.md` is protected** and is not read for this story's changes.

## Options considered

### `carried.js` at the end state

- **Take it off the list by excluding it from the test's patterns.** The board's wording names three kinds of file, and `carried.js` is none of them by name. But it reads `firmware/active`, and a test that stops finding it stops guarding the one file routes read the folder through. Rejected.
- **Move its reads into `src/firmware/install.js`.** That is a protected path, and the migration and the versions route would then require today's install to read a version string. Rejected.
- **Keep it on the list as the fifth file.** ADR 0096 Decision 5 put it there "until the story that removes `firmware/` from the repository". Each of its readers serves today's install, the migration that runs seed-firmware, or the description of the carried files. Chosen (Decision 1), with Question 1 for the owner.

### The exports nothing calls

- **Leave them.** They read files and nothing reaches them, so they cost nothing at run time. But the next reader finds `getConcept` or `getConceptSchema` ready to use and the list test is the only thing that stops it. Rejected.
- **Remove them, and hold the rest to their callers.** Chosen (Decisions 3 and 4).

### How the docs are held to the code

- **Edit the docs and add no test.** The three docs said the old thing through six stories because nothing failed. Rejected.
- **A test that pins the full sentences.** A wording fix would fail it. Rejected.
- **A test that pins what must be named and what must be gone.** Chosen (Decision 8).

## Decision

### Decision 1. The end-state list is five files

| File | Stays or goes | Why |
|---|---|---|
| `src/firmware/install.js` | stays | It is today's install. It signs firmware from the files, so it reads them. |
| `src/firmware/element-sync.js` | stays | It is part of today's install. `install.js` is its only requirer, and ADR 0080 Context 3 names the two together. Its one read is `relAlias`, from the same files the install is writing. |
| `src/firmware/graph-rules.js` | stays | It is the generator. It writes the graph-rule concept's element files into the firmware folder, so it must know where the folder is. |
| `src/operations/catalog/lifecycle/seed-firmware.js` | stays | It is seed-firmware's source: the folder it hands to `buildTarget`. |
| `src/api/firmware/carried.js` | stays | It is the carried-firmware read that feeds today's install (whether the install route is registered, and the enumeration switch), the migration that runs seed-firmware, and the versions route and status, which describe the carried files. It reads `firmware/active` and `firmware/versions` by path, so the test finds it whatever the list says. It leaves with `firmware/` (ADR 0096 Decision 5). |
| `src/operations/catalog/graph/_concepts.js` | goes | Its one read is a constant that is code's and has its own file (Decision 2). |

The board's words for the end state are today's install, the generator and seed-firmware's source. The list reads those words as: today's install with what it needs (`install.js`, `element-sync.js`, and `carried.js` for its registration and its switch), the generator (`graph-rules.js`), and seed-firmware's source (`seed-firmware.js`, and `carried.js` for the migration that runs it). `carried.js` is one file serving two of the three. No file under `src/firmware/` is edited to reach this list.

`src/firmware/target.js` reads the files of the folder it is given and is on no list: it names neither `TAPESTRY_FIRMWARE_DIR` nor a path to `firmware/active`, and does not require the files module. Its callers are seed-firmware and tests. This story does not change the test's patterns to find it.

### Decision 2. `conceptNodes` takes the word types from their home

In `src/operations/catalog/graph/_concepts.js`, line 260 becomes

```
wordTypes: [...require('../../../lib/jsonSchemaWordTypes').JSON_SCHEMA_WORD_TYPES],
```

and nothing else in the file changes. The array is the one the files module exported, so the eight nodes `conceptNodes` builds are equal to before, for the graph operations and for `src/firmware/target.js`, which calls it. `_concepts.js` then requires nothing of the files and leaves the list.

### Decision 3. The files module exports six names

`src/api/normalize/firmware.js` keeps `firmwareDir`, `getManifest`, `getTAPubkey`, `relAlias`, `categoryToSlug` and `conceptUuid`.

Nine exports go, with their functions:

| Export | What goes with it |
|---|---|
| `relCanonical` | its function. `_aliasToCanonical` stays: `relAlias` reads it for a name that is already an alias |
| `allRelationshipTypes` | its function. `loadRelationshipTypes` stays, for `relAlias` |
| `getConcept`, `allConcepts` | both functions, `loadConcepts` and the `_concepts` cache, which only they used |
| `getConceptSchema` | its function |
| `loadElements` | its function |
| `conceptSlugFromUuid` | its function |
| `clearCache` | its function. Nothing clears the module's caches today, and no deployment swaps the active folder under a running server |
| `JSON_SCHEMA_WORD_TYPES` | the module's `require` of `src/lib/jsonSchemaWordTypes.js` and the comment above it |

The module's header comment is rewritten. It says that the module reads the firmware's files for today's install, the rules generator and seed-firmware's source; that every other reader takes the installed firmware from `src/lib/installedFirmware.js`; and that `test/operations/firmware-files-readers.test.js` holds the list of files that may require it.

The six that stay are not edited. `install.js` reads them through the module object when it is called, and two suites replace `getManifest`, `getTAPubkey` or `firmwareDir` on that object, so the names and the object's shape for those six are kept.

### Decision 4. An export stays only while a listed file calls it

The list test gains a rule: the files module exports the six names and no other, and each is named, in code and not in a comment, by at least one of the listed files that require the module. A seventh export fails it. An export whose last caller under `src/` goes fails it too, and the message says to remove the export.

Test files are not counted as callers. A function kept for a test alone is a file read nobody uses.

### Decision 5. `docs/STACK.md`

In the Firmware section, three bullets change and one is added. The first bullet, on `firmware/active`, stays.

**The install bullet.** Now: "An instance gets it from `POST /api/firmware/install` (`src/api/firmware/index.js`, running `src/firmware/install.js`), which signs each node with the instance's assistant key. `tools/firmware-on-boot.sh` calls that route on first boot when `TAPESTRY_FIRMWARE_ON_BOOT=true`."

Replaced by:

> An instance gets it from `POST /api/firmware/install` (`src/api/firmware/installRoute.js`, running `src/firmware/install.js`), which signs each node with the instance's assistant key. After a full install the route runs `lifecycle seed-firmware`, which writes the installed-firmware list. `tools/firmware-on-boot.sh` calls the route on first boot when `TAPESTRY_FIRMWARE_ON_BOOT=true`, and on later starts runs the migration that gives an older install its list.

**The seed-firmware bullet.** Now: "`lifecycle seed-firmware` (`src/operations/catalog/lifecycle/seed-firmware.js`) installs the same files unsigned, as ADR 0043's install path. Nothing calls it on its own yet."

Replaced by:

> `lifecycle seed-firmware` (`src/operations/catalog/lifecycle/seed-firmware.js`) installs the same files unsigned, as ADR 0043's install path, and writes the installed-firmware list: the graph's own record of which nodes and relationships are firmware's. The install route and the `installed-firmware-list` migration both run it.

**The reading bullet.** Now: "The operations read firmware from the files, through `src/api/normalize/firmware.js`. They find firmware nodes by slug (`concept-header`, `set`, `property`, `relationship-type`, `graph-rule`) at the address `39998:<assistant>:<slug>`."

Replaced by two bullets:

> Code reads the installed firmware from the graph, through `src/lib/installedFirmware.js`: the relationship types' names, the firmware concepts and their addresses, the rulebook, and which nodes firmware made. Routes outside the operations reach it through `src/lib/routeFirmware.js`. Before its first load, and for what a graph doesn't hold, it answers from `KERNEL`, a table in the same file. `KERNEL` is the one place that holds the assumption that firmware keeps today's slugs and that a firmware concept's header is at `39998:<assistant>:<slug>`. No other code builds a firmware address from a slug.

> Five files still read the firmware's files, and a test holds the list (`test/operations/firmware-files-readers.test.js`): today's install (`src/firmware/install.js`, `src/firmware/element-sync.js`), the rules generator (`src/firmware/graph-rules.js`), seed-firmware's source (`src/operations/catalog/lifecycle/seed-firmware.js`), and `src/api/firmware/carried.js`, which says what files the instance carries. They read through `src/api/normalize/firmware.js`, except `carried.js`, which reads the folder itself. All five go when `firmware/` leaves the repository.

**The open question on slugs and addresses.** The cell "The operations find firmware by them; changing them means changing the operations." becomes:

> The assumption is held in one table, `KERNEL` in `src/lib/installedFirmware.js`. Changing a slug or the address rule means changing that table.

The file's first paragraph dates what it describes to a commit of 7 December 2026. This story does not change that line (Question 2).

### Decision 6. `AGENTS.md`

`AGENTS.md` tells an agent where to read. It keeps `firmware/*.json` as the reading for a session with no stack. Two places change.

**§2, the card.** After "Domain knowledge lives in the **concept graph** when the stack is up, and in `firmware/*.json` + BIBLE.md when it isn't." this sentence is added:

> That is where an agent reads. Server code reads the installed firmware from the graph, through `src/lib/installedFirmware.js`, and only today's install, the rules generator and seed-firmware read the firmware files (BIBLE §7).

**§5, Handle format.** Now: "The `pubkey` segment is always this instance's SBA pubkey (see §1). Once you have it, you can construct handles deterministically from slugs."

Replaced by:

> The `pubkey` segment is always this instance's SBA pubkey (see §1). Once you have it, you can construct a handle from a slug to query the graph. Code does not: the rule that a firmware concept sits at `39998:<SBA pubkey>:<slug>` is an assumption about firmware, held in one place, `KERNEL` in `src/lib/installedFirmware.js`. New code asks that module for a firmware address or a relationship name.

§4's rule against loading firmware JSON when the graph is reachable, and §6's install command, stay as they are.

### Decision 7. BIBLE §7

**Location.** The sentence "The server reads from `firmware/active/` at runtime." is replaced by:

> These files are what an install writes from. Once firmware is installed the server reads it from the graph, through `src/lib/installedFirmware.js`: relationship names, firmware concepts and their addresses, the rulebook, and which nodes firmware made. Five files still read `firmware/active/`: today's install (`src/firmware/install.js`, `src/firmware/element-sync.js`), the rules generator (`src/firmware/graph-rules.js`), `lifecycle seed-firmware`'s source, and `src/api/firmware/carried.js`, which reports what files the instance carries. A test holds that list (`test/operations/firmware-files-readers.test.js`). An instance whose firmware folder is empty starts and answers from the graph.

**Key Design: Deterministic D-Tags.** The paragraph "The function `firmware.conceptUuid(slug)` computes this from the SBA pubkey + slug. No more hardcoded UUIDs in config files." is replaced by:

> Code takes a firmware concept's address from `conceptAddress(slug)` in `src/lib/installedFirmware.js`. The slugs, the kind 39998 and the relationship types' names sit in one table there, `KERNEL`, the one place that holds the assumption that firmware keeps these slugs at these addresses. The reader answers from the graph where the graph has an installed-firmware list, and from `KERNEL` otherwise. Today's install still computes the address from the files' manifest, through `conceptUuid(slug)` in `src/api/normalize/firmware.js`.

**The seed-firmware bullet on install-status.** The words "An instance seed-firmware alone installed reads as not installed to `GET /api/firmware/install-status`, which counts only the headers labelled `NostrEvent`; a letter export nostr signs doesn't add that label." are replaced by:

> `GET /api/firmware/install-status` counts the installed firmware's headers. With an installed-firmware list it counts a header labelled `NostrEvent` or `TapestryNode`, so an instance seed-firmware installed reads as installed. With no list it counts only headers labelled `NostrEvent`.

The sentence that follows in that bullet says the boot install then runs today's signing install over such an instance. The build reads `tools/firmware-on-boot.sh` and the ready handler's marker, and keeps, changes or removes that sentence to match. It reports which in the story's Departures.

**"Last updated".** The line at the top of `BIBLE.md` is set to the build's date and names §7.

Nothing else in §7 changes: the folder layout, what the manifest defines, the install's passes and seed-firmware's behaviour are as written.

### Decision 8. A test holds the docs

A new suite, `test/operations/firmware-reading-docs.test.js`, reads the three docs as text. It pins names and absences, not sentences:

- each of `docs/STACK.md`'s Firmware section, `AGENTS.md` and BIBLE §7 names `src/lib/installedFirmware.js` and `KERNEL`;
- none of them holds the old claims: "read firmware from the files", "reads from `firmware/active/` at runtime", "`firmware.conceptUuid(slug)` computes", "Nothing calls it on its own yet", "construct handles deterministically";
- the paths under `src/` that `docs/STACK.md`'s five-files bullet names are those of `LISTED` and no others, which the list suite exports for this;
- BIBLE §7 names each of the five as well, `seed-firmware` by its operation's name.

A doc that drifts from the list fails with the difference named.

### Decision 9. The list test at its end state

`test/operations/firmware-files-readers.test.js`:

- **`LISTED`** is the five of Decision 1. FL1 asserts five.
- **The header** gains a paragraph for this story: the list is at its end state, each file's reason in a line, and that a file joins it only by an ADR.
- **FL2 and FL3** are unchanged. FL2's listed file is still `seed-firmware.js`.
- **FL4** is rewritten. `STAYING` goes. The check becomes: no file under `src/operations/catalog/graph/` requires the files module or reads the folder, by the suite's own patterns.
- **FL5, FL6 and FL7** are unchanged.
- **FL8** changes its last assertion and gains a file. `_concepts.js` joins its nine as a tenth that neither requires the module nor reads the folder nor is listed. Where it asserted that the files module requires `src/lib/jsonSchemaWordTypes.js`, it asserts that the module does not.
- **FL9** is new: Decision 4's rule.
- The suite exports `LISTED` beside `run`, for Decision 8.

### Decision 10. What the epic leaves, recorded

These were found during the epic and are not this story's. The story's Out of scope lists them so that the epic's close carries them forward.

| Follow-up | Where it stands |
|---|---|
| A home in the graph for `enforce-wordType-conditionals` | `apply-enumerations` reads it from the carried manifest through `carriedEnumerations`. It must move before `carried.js` can go. ADR 0112 Decision 5 suggests a property on the `ENUMERATES` relationship. |
| Three UI files build firmware addresses | `publishProfileTag.js` (`nostr-user-tag`), `publishTagPin.js` (`tag-pinning`) and `useProfileTags.js` (`tag`), each with a fixed key and with the instance's assistant. Moving one takes its slug in `KERNEL.slugs` and the read of ADR 0113 Decision 12. |
| Ten server files build firmware addresses (Amendment 1) | Each builds `39998:<pubkey>:<slug>` for a firmware slug outside any install. Five of their slugs, `tag`, `nostr-user-tag`, `nostr-event-tag`, `tag-pinning` and `tagging-with-specific-tag`, are not in `KERNEL.slugs`. Moving one takes its slug into the reader. `test/operations/firmware-address-builders.test.js` lists them, with the installs and the three UI files. |
| `firmwareHeadersIn` | Closed. Story 110 removed it (Context 7). |
| A Tapestry's page with no relay letter shows "Tapestry not found." | ADR 0113 Decision 8 proposes a story of its own. |
| ADR 0110's Question 4 | Open: `firmware-prunes` covers all 41 firmware concepts' supersets, 11 more than before story 110. |
| A community reference's relay hint | The pull reads one relay, a constant (ADR 0112 Decision 9). |

## Consequences

- **Enables:** the epic's claim holds in a test. Outside today's install, the generator, seed-firmware's source and the carried-folder file, no code under `src/` reads the firmware's files. The files module is six functions, each with a caller that leaves with the files.
- **Changes an answer?** No. `conceptNodes` writes the same array. No route or operation calls a removed export.
- **Costs:** none at run time. The docs test fails on a wording change that drops a pinned name, which is its purpose.
- **Risk:** a caller the search missed. A call through a computed name, or from a script outside `src/`, `test/`, `tools/` and `ui/`, would throw `is not a function` when reached. The search found none, and `scripts/` and `bin/` hold no requirer of the module.
- **Firmware reinstall required?** No.
- **Not checked, for the build:**
  - whether a suite that pins which modules a graph operation loads (`test/operations/graph/names-from-reader.test.js`, `test/operations/rules/rulebook-from-graph.test.js`, `test/operations/graph/memberships-shared.test.js`) counted on `conceptNodes` loading the files module. Each pins an absence, so each should pass;
  - whether any test stand-in for the files module is compared with the real module's keys;
  - what the on-boot script does over an instance seed-firmware installed (Decision 7).

## Questions for the owner

1. **`carried.js` on the end-state list (Decision 1), and whether the epic can close.** The board names today's install, the generator and seed-firmware's source. This ADR keeps `src/api/firmware/carried.js` as a fifth file. It stays partly because `apply-enumerations` reads the carried manifest's `enforce-wordType-conditionals` when a request runs: `handleApplyEnumerations` in `src/api/normalize/index.js` calls `carriedEnumerations()`, which reads `manifest.json` in `firmware/active`. Today's install calls that route (`src/firmware/install.js`), and the owner can call `POST /api/normalize/apply-enumerations` alone, so the read happens at runtime and outside today's install. The epic's condition is that nothing under `src/` reads the firmware's files at runtime, except today's install, the generator and seed-firmware's source. That condition holds only once the switch has a home in the graph (Decision 10, the first follow-up).

   Checked in the code for this question: `GET /api/firmware/versions` and `GET /api/firmware/install-status` also call `carried()` on each request (`src/api/firmware/index.js`). They read the carried manifest's version to report what files the instance carries, and they answer with no version once `firmware/` leaves. `apply-enumerations` is the one runtime reader that takes a firmware setting from the files and acts on it.

   - Can the epic close with that one runtime reader named as a follow-up?
   - If it can, is five the end state? The other choice is a list of four, with `carried.js` found by the test and allowed under a separate name such as "the carried-folder file". The code is the same either way. Only the test's wording and the docs' count differ.
2. **`docs/STACK.md`'s date line.** The file says it describes `staging` at a commit of 7 December 2026. After this story its Firmware section describes later code and the other sections do not. Should the build leave the line, or re-date the file and check its other sections, such as the count of operations, in a story of their own?
3. **Tests as callers (Decision 4).** The rule counts only files under `src/`. If the owner wants a function kept for tests that build fixtures from `firmware/active`, the rule needs an allowance. None of the nine removed exports has a test caller today.
4. **Who schedules the follow-ups (Decision 10).** The enumeration switch blocks removing `firmware/`. The three UI files, the ten server files that build firmware addresses (Amendment 1) and the Tapestry page do not. Until the ten and the three move, changing a firmware slug or the address rule means changing them as well as `KERNEL`. ADR 0110's Question 4 is still waiting for an answer.


## Amendment 1 (review round 1, finding 1)

The review found Decisions 5 to 7's sentences on `KERNEL` false. They said `KERNEL` is the one place holding the slug-and-address assumption and that no other code builds a firmware address from a slug. A search of `src/` and `ui/src/` for `39998:` finds these files that build a firmware concept's address from a slug themselves:

| Group | Files | Slugs |
|---|---|---|
| The installs, which the firmware's files serve | `src/api/normalize/firmware.js` (`conceptUuid`), `src/firmware/install.js`, `src/firmware/target.js`, `src/operations/catalog/lifecycle/_seed.js`, `src/operations/catalog/lifecycle/seed-firmware.js` | the manifest's; `graph`; `concept-header` |
| Server code outside any install | `src/operations/catalog/graph/update-concept.js` (the slug a caller gives), `src/operations/catalog/graph/_properties.js` (`property`, in a refusal's text), `src/lib/event-tagging/handles.js` (`tag`, `nostr-event-tag`, `tagging-with-specific-tag`), `src/lib/event-tagging/taggings.js` (`nostr-user-tag`, `nostr-event-tag`), `src/lib/tagging-edges/contract.js`, called from `sweep.js` (`nostr-user-tag`, `tag`), `src/api/assistant/identificationTaggings.js` (`nostr-user-tag`), `src/api/trustedList/index.js` (`tag-pinning`), `src/api/strfry/tapestryBrainWrite.js` (`tapestry`), `src/api/profile-tags/index.js` (`tag`, `nostr-user-tag`, `tag-pinning`), `src/api/concept/pullClassThread.js` (`set`, under a curator's key) | as named |
| The UI (Decision 10) | `ui/src/hooks/useProfileTags.js`, `ui/src/utils/publishProfileTag.js`, `ui/src/utils/publishTagPin.js` | `tag`, `nostr-user-tag`, `tag-pinning` |

Moving the ten server files is outside this story. They join Decision 10 as a follow-up the owner schedules (Question 4).

Four more files match a firmware concept's address by pattern and build none: `src/api/tagging-edges/drift.js` and `src/pipeline/tagging-edges/identities.js` (`nostr-user-tag`), `src/lib/event-tagging/classify.js` (`tagging-with-specific-tag`) and `ui/src/pages/tapestries/tapestryRows.mjs` (`tapestry`). The suite finds only a quoted `39998:`, so it does not list the first three. They join the same follow-up: a change to a slug or the address rule changes them too (review round 2, finding 2).

The docs say what is true instead:

- `docs/STACK.md`: the reader takes the assumption from `KERNEL`, and the graph operations, the rules, status, the Firmware page, the older routes and the Tapestries pages read through it. Other files still build a firmware concept's address from a slug themselves, and `test/operations/firmware-address-builders.test.js` lists them. The open question's cell names the table, the files and the list.
- `AGENTS.md` §5: in server code the reader holds the rule in `KERNEL`; some older files still build the address, and the same suite lists them; new code asks the reader.
- BIBLE §7: code that asks the reader takes the address from `conceptAddress(slug)`; the reader holds the kernel's slugs in `KERNEL`; the installs, ten server files and three UI files still build the address, and the suite lists them. The Location paragraph says seed-firmware's source is read through `src/firmware/target.js` (finding 7).

A new suite, `test/operations/firmware-address-builders.test.js`, holds the list. Every file under `src/` and `ui/src/` whose code holds a quoted `39998:` is on its list of builders or on its list of files whose 39998 addresses are not firmware's. A new file fails until it is put on one, so the docs that point to the list stay true. `test/operations/firmware-reading-docs.test.js` gains the old claims "the one place", "No other code builds a firmware address", "Code does not:" and "reads the firmware files", and requires each doc to name the suite.

## Out of scope

- Every follow-up of Decision 10, the ten server files and three UI files of Amendment 1 among them.
- Removing `firmware/`, `carried.js`, today's install or seed-firmware's file source.
- The 24 test files that require the files module.
- The test's patterns: `src/firmware/target.js` stays unfound (Decision 1).
- `docs/RELATIONSHIP_PRIMITIVES_HANDOFF.md`, and every doc other than the three named.
- The protected paths: `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`.
