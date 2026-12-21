# ADR 0002: The owner's safety switch, and the graph operations' firmware guards follow it

**Status:** Accepted (David, 2026-12-20); Amendment 1 ratified (David, 2026-12-20, at the test gate: "Approve the tests"; the Architect's choice); Amendment 2 ratified (David, 2026-12-20, at the review gate: "Proceed"; the Architect's choice, revised after review round 2)
**Date:** 2026-12-20
**Story:** `engineering-team/stories/firmware-safety-switch/2-safety-switch-and-firmware-guards.md`

## Context

Story 2 (Loom A12.15.b) adds the owner's firmware safety switch. With safety on, which is the default, firmware stays locked as it is today. With safety off, everyone who can write may change firmware's concepts, memberships, set links and nodes, except for a load-bearing few, which need an explicit acceptance input. The approved design is `docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md`, §1 to §5 and §9.

The story's acceptance criteria, in short:

- **AC-1:** with no choice stored, or an unreadable settings file, every operation answers as today. The only difference is one added line in each of the four firmware refusals.
- **AC-2:** `GET /api/firmware-safety` answers for the owner, an admin and the instance itself.
- **AC-3:** `PUT /api/firmware-safety` works for the owner and the instance itself, and refuses an admin. A flip reaches the next operation, and safety stays off until the owner turns it on.
- **AC-4:** the general settings routes refuse the key, for everyone.
- **AC-5:** safety off opens the four locks, for the owner, admins and local callers. Each write keeps its change entry.
- **AC-6:** the reads report what the write will take.
- **AC-7:** what stays guarded with safety off.
- **AC-8:** the load-bearing few are refused with their own code unless the call passes an acceptance input.
- **AC-9:** a firmware delete's answer says the next install puts the item back. Nothing says safety is off.
- **AC-10:** turning safety on locks again and keeps every edit.
- **AC-11:** the docs.

David answered two questions at the story gate:
- the owner's sign-in, or the instance itself, flips the switch;
- the owner, admins and the instance itself read it.

### Concepts

The local Concept Graph shows relationship type as a firmware concept header, `39998:<SBA>:relationship-type`, with its superset and core nodes. This story changes no concept, schema or firmware file.

### What the code holds today (staging 10a739e1d)

**The four locks.** Each is decided by the installed-firmware reader (`src/lib/installedFirmware.js`), as ADR graph-operations-first-slice/0110 set it up. `isFirmwareConcept` is at `:547-554`, `isFirmwareNode` at `:556-563` and `madeRelationship` at `:565-574`. Each lock is thrown from the write's own code:

| Code | Thrown at | Writes |
|---|---|---|
| `firmware-concept` | `_properties.js:670` (in `load()`), `update-concept.js:85`, `delete-concept.js:121`, `_dispositions.js:87` (in `headerOf`) | the six property writes, update-concept, delete-concept, declare-shared, defer-sharing, wire-to-shared |
| `firmware-membership` | `move-element.js:296-297`, `remove-from-concept.js:124-125`, through `M.firmwareMembership` (`_memberships.js:568-600`); the words are `M.say.firmwareMembership` (`:152-156`) | move-element, remove-from-concept |
| `firmware-link` | `unlink-set.js:97-101`, through `S.isFirmwareLink` (`_sets.js:333-347`) | unlink-set |
| `firmware-node` | `update-node.js:138` (in `theirs()`, thrown at `:247`, `:251`, `:302`), `delete-node.js:203-205`, `_setTarget.js:63-65` (in `targetRefusal`, thrown by `delete-set.js:97-98`) | update-node, delete-node, delete-set |

No other code throws these four codes, and no other refusal exists only because firmware made the item. Every refusal goes through `refusal(code, message, extra)` (`src/operations/refusal.js:92-94`). `extra` keeps only `EXTRA_FIELDS` (`:33`, which holds `rule`, `input`, `holds` and `author`) and a few named cases.

**The caller.** An operation sees its caller as `ctx.caller.role`: `local`, `owner` or `admin`, from `callerOf` in `src/operations/http.js:25-33`. The in-container CLI is `local` (`cli.js:36`). There is no `agent` role: an agent arrives as one of the three. The helpers that throw the locks get no `ctx`. Since the switch opens the locks for every writer alike, they don't need one.

**The reads.**
- list-element-moves reports a firmware membership as `refused: 'firmware-membership'` (`list-element-moves.js:152`).
- list-set-links reports `links[].firmware` (`:169`, through `isFirmwareLink`) and `deleteRefused: 'firmware-node'` (`:163`, through the same `targetRefusal` delete-set uses).
- describe-section reports `firmware-node` for a set link's node (`:146`), and `whose: 'firmware'` with `KIND_CODE.firmware` for a firmware element's rename and fields (`:51`, `:55`, `:145`, `:166`).
- describe-concept's `writable` is `author !== null && own && !K.isFirmware(h.uuid)` (`describe-concept.js:297`). It goes into the schema and properties parts of the answer, so it predicts the property writes too.

The Explorer turns three of these reads straight into controls, in `src/lib/explorerChange.js`:
- `setPlaces` (`:865-897`) gives "Delete" from `deleteRefused === null`, and the take-out control from `firmware !== true`;
- `moveControls` (`:1689-1704`) gives "Move" from `refused === null`;
- `sectionEdit` (`:1560-1584`) gives "Edit fields" from `fields === 'yes'`.

The Explorer's own firmware branches are separate: `conceptControls` (`:1365`), CH162 `propertiesWriter` (`:1137`) and CH71 `descriptionOffer` (`:579`). They read describe-concept's `firmware` fact, which this story leaves alone.

**What stays guarded.** Graph-rule elements are firmware nodes, but `made-elsewhere` refuses them first: at `update-node.js:244`, `delete-node.js:202`, `move-element.js:212` and `_memberships.js:268` (in `theNode`), before every firmware-node and firmware-membership check. `CHANGED_ELSEWHERE` and `MADE_ELSEWHERE` in `_elements.js:95-127` list `graph-rule`. So graph-rule items stay refused, whatever the switch says. The graph-rule concept's header, its sets and its links are firmware like any other, and nothing tells them apart today.

The other refusals AC-7 lists are thrown apart from the four:
- `author-claim` at `move-element.js:300` and `remove-from-concept.js:128`;
- `peer-link` at `unlink-set.js:105`;
- `protected-concept`, judged after apply (`write.js:113-117`);
- `firmware-prunes` at `link-set.js:222-224`;
- `firmware-slug` at `update-concept.js:90-92`;
- `firmware-unlisted`, before every graph write (`index.js:148-152`, `:180`);
- `made-elsewhere` and `reserved-key`.

**The publish switch** (publish-switch ADR 0001) is the pattern. `src/api/publish-policy/index.js` reads `settings.json` through `getOverridesStrict()` (`src/config/settings.js:68-75`) on every call:
- a missing file gives `{}`;
- an unreadable or unparseable file, or one that doesn't hold an object, throws, and the reader fails closed;
- its `PUT` checks the body exactly, refuses 500 `settings-unreadable` on a corrupt file rather than overwrite it, and writes with `updateOverrides`.

Its routes are registered at `src/api/index.js:665-668`. In `src/middleware/routeAccess.js`, `PUT` is `OWNER_ONLY_ACTION` (`:372`). The tiers are:
- `OWNER_READ` (`:47`): owner, admins and direct-local callers;
- `OWNER_ONLY_ACTION` (`:50`): owner and direct-local callers.

A direct-local caller passes every tier (`src/middleware/auth.js:363-380`). `OWN_ROUTE_REFUSALS` in `src/api/settings/settingsApi.js:72-76` makes `PUT /api/settings` (`:135-138`) and `DELETE /api/settings/*` (`:191-194`) refuse a key with a route of its own, with 403, for everyone. An operation already reads settings this way: export nostr calls `isPublishLocalOnly()` per call (`src/operations/catalog/export/nostr.js:294`).

### What the code looks up by name: checking the load-bearing list

The story lists the load-bearing few from `KERNEL` (`installedFirmware.js:76-102`: 17 concept slugs and 14 relationship types). It also asks this ADR to check that list against everything the code requires of firmware by name. A10.87, which lists that from the code, hasn't landed. Its detail confirms the code finds a firmware concept by its address. What the check found:

| Change | What it breaks today |
|---|---|
| Delete one of the 17 concepts | A great deal. `conceptAddress` still answers the address (`installedFirmware.js:406`), and every write that needs the concept refuses `not-installed` (`_concepts.js:1084`, `:1115`; `supersetsOf`, `lock`). |
| Change one's slug | No lookup. update-concept rewrites only the header's `slug` tag (`update-concept.js:149-153`). The code finds the concept by its address's d-tag, which no operation changes. But refs, agents and ADR 0103's `firmware-slug` rule name a firmware concept by its slug. |
| Change a relationship type's alias | A great deal. `relName` and `rel()` answer the graph's alias (`installedFirmware.js:336-343`, `:388`), while about 90 Cypher statements write `HAS_TAG`, `REFERENCES` and `AUTHORS` out as text. So the two disagree. |
| Change one's category | `relationship-type-allowed`'s categories (`relationship-type-allowed.js:54-70`), and what import and export letters carry (`import/_letters.js:192`, `export/_letters.js:460`). |
| Change one's slug | The element becomes `unreadable-type`, since update-node only takes a slug matching the name, and the reader wants uppercase (`installedFirmware.js:57`, `:207`). The code falls back to its own table, and the rules check reports a problem. |
| Delete one of the 14 elements | No lookup. The reader starts from `kernelTypes()` (`:327`) and lays the graph over it, so the type still answers. But the graph no longer declares one of the code's types. |
| Delete the set of neo4j properties that are also fields (`39999:<SBA>:the-set-of-neo4j-properties-that-are-also-fields`) | Every field mark disappears (`_fields.js:39`, `:242-253`), and mark-field refuses `not-installed` (`:89-92`). It is a firmware set of the `neo4j-property` concept, which `KERNEL` doesn't name. |
| Delete the set of general-purpose relays (`39999:<SBA>:the-set-of-general-purpose-relays`) | The relay source falls back to fixed relays (`src/api/_shared/relaySource.js:23`, `:64-75`), so feeds and notes stop using the owner's relays. It is a firmware set of the `nostr-relay` concept. |

The check found nothing else the switch can reach:
- a firmware concept's key can't change, since its header holds `oKeys`, and update-concept moves a key only when the header holds none (`update-concept.js:107-119`);
- the name-keyed concepts keep `name-keyed` (`update-concept.js:99-106`, `delete-concept.js:122-123`), which isn't a firmware lock;
- graph-rule items stay refused;
- the tagging concepts are matched as `z` tag strings, so deleting one breaks no lookup;
- the installed-firmware graph isn't on its own list, so no firmware lock covers it.

## Options considered

### Option A: a switch module read fresh at each lock, with one helper deciding and wording the four locks (chosen)

One module beside the publish switch reads the owner's choice from `settings.json` on every call, and fails safe. One helper in the graph catalog asks it whether firmware is locked, and builds the four locks' refusals with the added line. Each throw site keeps its own firmware test. It asks the helper only once the item is firmware's, and goes on when firmware is open. The load-bearing check sits beside each lock that covers a load-bearing write, after the lock passes.

- **Pros:**
  - the switch is read the way the publish switch is: no cache, no restart;
  - the helpers need no `ctx`, because the answer is the same for every writer;
  - each site's own rules and their order stay where they are, so what stays guarded stays guarded;
  - facts about who made a node stay true.
- **Cons:**
  - every lock site changes, in eleven files;
  - a write can read `settings.json` more than once, though it is one small file;
  - a flip mid-write may let one write see both states.

### Option B: read the switch once per operation call, and pass it down

`callOperation` (`src/operations/index.js:166-209`) reads the switch once and puts it on `ctx`.

- **Pros:** one read per call, and one state for the whole call.
- **Cons:**
  - the helpers that throw (`load()`, `headerOf`, `theirs()`, `targetRefusal`, `firmwareMembership`) and the reads' `run(inputs)` get no `ctx` today;
  - threading it through means changing their signatures and every caller, list-set-links and delete-set among them, for no gain in what the owner sees.

### Option C: have the installed-firmware reader answer "not firmware" while safety is off

Make `isFirmwareConcept`, `isFirmwareNode` and `madeRelationship` answer false while safety is off. Then every lock opens in one place.

- **Pros:** one change.
- **Cons:**
  - the same reader answers facts, not permissions: describe-node's and list-concepts' `firmware`, the misfits page's firmware list, seed-firmware, rules, and story 1's read of firmware edits (`_edits.js`);
  - with safety off they would all say firmware made nothing, and story 1's stop would stop seeing edits;
  - the load-bearing check needs the facts.

Rejected.

### Sub-choice 1: where the four locks' added line comes from

- **Chosen:** the helper builds each refusal with the line appended, at the site.
- **Rejected:** appending by code where the answer is built (`index.js:200`). That's one place, but it would add words to a message the code never wrote. The site would no longer be where a refusal's words are read. And list-set-links reads `targetRefusal`'s code as data, so the two would drift.

### Sub-choice 2: which load-bearing changes to refuse

- **Chosen:** the story's list, plus the two firmware sets the code finds by a fixed address. Three entries on the story's list break no lookup today: a concept's slug, a relationship type's slug, and deleting one of the 14 elements. They stay, as the design and AC-8 have them. Their refusals say truthfully what relies on them. The cost is one acceptance input, and A10.87 may yet make the code read the graph's declarations first. Trimming them would need AC-8 amended, so it's for the owner to ask.
- **Rejected:** `KERNEL` alone. It misses the fields set, whose loss breaks every field mark.

## Decision

We chose **Option A**.

### 1. The switch and its reader

A new module, `src/api/firmware-safety/index.js`, beside `src/api/publish-policy/index.js`.

**The choice is kept in `settings.json`** as `firmwareSafety: { on: <boolean> }`. Safety is off only when `firmwareSafety.on === false`.

**The reader** is `readFirmwareSafety()` → `{ on, source }`. It calls `getOverridesStrict()` on every call, with no cache:

| What it finds | Answer |
|---|---|
| a thrown read (unreadable, unparseable, not an object) | `{ on: true, source: 'unreadable' }` |
| `firmwareSafety` an object whose `on` is a boolean | `{ on, source: 'owner' }` |
| anything else (key absent, malformed) | `{ on: true, source: 'default' }` |

There is no environment or `brainstorm.conf` layer (design §1). `isFirmwareSafetyOn()` returns `.on`.

**The routes.**
- **`GET /api/firmware-safety`** answers 200 `{ success: true, on, source }`.
- **`PUT /api/firmware-safety`** takes a body of exactly `{ "on": <boolean> }`. Otherwise it answers 400 `bad-request`, with the sentence `Send { "on": true } or { "on": false }.`
  - It first calls `getOverridesStrict()`. If that throws, it answers 500 `settings-unreadable` and writes nothing, as the publish switch does.
  - Then it writes `updateOverrides({ firmwareSafety: { on } })`, and answers 200 with the fresh read.
  - Writing the value already held records the owner's choice (`source: 'owner'`).
  - There is no reaction to run: every lock reads fresh.
- Any other failure goes through `answerFailure` (`src/lib/answer-failure.js`), never `err.message`, so the failure-answers scan stays as it is.
- The routes are registered in `src/api/index.js` beside the publish switch's. In `routeAccess.js`, `'GET /api/firmware-safety'` is `OWNER_READ` and `'PUT /api/firmware-safety'` is `OWNER_ONLY_ACTION`. That answers David's two rulings: the owner's sign-in or the instance itself flips it, and an admin is refused 403 by the middleware before the handler runs.

**The general settings routes.** `OWN_ROUTE_REFUSALS` gains `firmwareSafety: 'Firmware safety has a route of its own: PUT /api/firmware-safety.'`. So `PUT /api/settings` and `DELETE /api/settings/firmwareSafety…` refuse it with 403, for everyone.

### 2. The four locks follow it

A new helper, `src/operations/catalog/graph/_firmwareSafety.js`:

- **`firmwareLocked()`:** `true` unless the switch reads safety off. It is read fresh on every call.
- **`lockRefusal(code, message, extra)`:** `refusal(code, \`${message} ${SAFETY_LINE}\`, extra)`, where `SAFETY_LINE` is `Only the owner can open firmware's own items, by turning firmware safety off.`
- **`loadBearing(…)`** checks, and **`LOAD_BEARING`** declares the refusal: see section 3.

At each site, the existing firmware test is kept, and the throw becomes conditional:

```js
if (K.isFirmware(h.uuid) && FS.firmwareLocked()) throw FS.lockRefusal(FIRMWARE_CONCEPT.code, `…as today…`, { input: 'concept' });
```

The sites are those in the table above:
- `_properties.js:670`, `update-concept.js:85`, `delete-concept.js:121`, `_dispositions.js:87`;
- `move-element.js:296-297` and `remove-from-concept.js:124-125`, with `M.say.firmwareMembership` gaining the line;
- `unlink-set.js:100-101`;
- update-node's `theirs()` firmware branch, thrown at `:247`, `:251` and `:302`;
- `delete-node.js:203-205`;
- `_setTarget.js:63-65`.

Each throw that is skipped falls through to the checks after it, exactly as for the instance's own item. `_setTarget.js`'s firmware branch is the last in `targetRefusal`, which then answers `null`.

**update-node writes firmware's element in place.** Firmware's own elements are "kept beside" (`M.keptIn`, `_memberships.js:248-251`, ADR dlist-watchlist/0002). update-node changes only the sections the instance keeps beside them, in `tapestryOwnSections`, and refuses the rest through `theirs()`. The element's own JSON is its json tag in the graph (`jsonRead`, `_memberships.js:456-467`), which a write can change. With firmware open, the three places `theirs()` is thrown for a firmware element take the path of the instance's own element:
- a rename (`:247`) changes the node's name;
- the node firmware installed for a set link (`:251`) changes whole: its name, its tags and any JSON on it;
- a section only the node's json tag holds (`:302`) changes in the json tag, recorded `field-changed` as for an own node.

A section the instance already keeps beside the element still changes beside it. So the owner's own sections and firmware's sections never trade places. `keptIn` itself doesn't change, since add-to-concept and the reads use it too.

`theirs()`'s person, placeholder and not-own branches are untouched. A firmware element is never refused `not-own-node` today: it reaches the firmware branch first.

When the installed-firmware list can't be read (state `unread`), the helpers count every node under the assistant as firmware's. Safety off opens those too, and they are the owner's own either way. When the state is `unlisted`, `firmware-unlisted` still refuses every graph write first.

### 3. The load-bearing few

`LOAD_BEARING = { code: 'load-bearing', status: 409, when: … }` is declared in the helper and listed in each operation's refusals below. The acceptance input is `acceptBreaking: true`, an optional boolean added to each of those operations' inputs. It is ignored when the write isn't load-bearing.

The check runs only where the firmware lock would have refused, and safety is off. With safety on, the lock refuses first, as today, `acceptBreaking` or not.

| Operation | Load-bearing when | The refusal says (in substance) |
|---|---|---|
| delete-concept | the header's address is `conceptAddress(s)` for one of `KERNEL.slugs` | every write that needs this concept refuses until the next firmware install puts it back |
| update-concept | `slug` changes on such a concept | refs and agents name this firmware concept by its slug, and other concepts may not take it |
| update-node | the node is an element of relationship type (one of its headers is `conceptAddress('relationship-type')`), its JSON's `relationshipType.slug` is one of `KERNEL.types`, and `fields` changes `relationshipType.slug`, `.alias` or `.category` | for alias: statements that name the type by its alias would disagree with the graph; for category: which relationships the rules allow, and what import and export carry; for slug: the element becomes unreadable, and the code falls back to its own table |
| delete-node | the same element | the graph would no longer declare one of the code's relationship types until the next install puts it back |
| delete-set | the set's address is the fields set's or the general-purpose relays set's | every field mark disappears; or feeds and notes stop using the instance's own relays |

The refusal writes nothing and carries `input: 'acceptBreaking'`. A dry run (delete-concept, delete-node) gets the same refusal, as it does for every refusal today.

Moving a relationship type between relationship type's sets is never load-bearing. The reader reads only the element's JSON (`installedFirmware.js:155-159`, `:204-209`).

### 4. The reads match

With safety off:
- list-element-moves stops answering `refused: 'firmware-membership'` for a firmware membership;
- list-set-links reports `firmware: false` and a `deleteRefused` that `targetRefusal` computes past the firmware branch;
- describe-section answers past its firmware branches, `:146`, `:145` and `:166`;
- describe-concept's `writable` drops `!K.isFirmware(h.uuid)`.

Each asks `FS.firmwareLocked()` where it tests firmware today. Facts stay as they are, with safety on or off:
- describe-concept's `firmware`;
- describe-node's, list-concepts', lookup-name's and create-concept's `firmware`;
- describe-section's `whose: 'firmware'`;
- the misfits page's firmware list.

A load-bearing delete still shows as offered, since it goes through with `acceptBreaking`. The write's own refusal tells the caller. Story 4 adds the Explorer's confirm.

### 5. What answers say

**The added line.** With safety on, each of the four locks ends with `SAFETY_LINE`. Its `when` text in each declaration adds the same idea, which is what the catalog and `--help` show.

**Deletes.** With safety off, a delete of firmware's own item adds one sentence to its answer's `note`: `It is one of firmware's own, so the next firmware install puts it back.` That covers delete-node (`:259-267`), delete-concept and delete-set (`_removal.js`'s `noteOf`, `:577-585`). No answer's schema changes.

Nothing in any answer says that safety is off.

### 6. Graph rules, read precisely

"Graph-rule items" (AC-7, design "Untouched") means the graph-rule concept's elements, the rules. `made-elsewhere` refuses them before any firmware lock, and this ADR leaves that order alone.

The graph-rule concept's header, sets and links are firmware like any other, so safety off opens them. Deleting the concept or changing its slug is load-bearing. The next install puts back a rule set the owner deleted. ADR 0041's rulebook is about the rules, and it holds.

### 7. Docs

- `docs/GRAPH_OPERATIONS_CATALOG.md`: a convention line on the switch, and the rows naming the four codes (list-element-moves `:90`, list-set-links `:97`, delete-concept `:123`, update-node `:148`, remove-from-concept `:151`, move-element `:152`, delete-node `:155`, unlink-set `:163`, delete-set `:164`, the property writes, update-concept and the sharing writes) say what safety off opens and what is load-bearing. The operations' declarations follow, since `/docs` and `--help` show them.
- `src/api/openapi.yaml`: both routes, under the Firmware tag, after the publish switch's pattern (`:4831-4882`), and the `/api/settings` PUT note.
- `clients/cli/skill/SKILL.md` `:205`, "Its schema, its properties and its names are closed", says they are closed while safety is on. A new backticked code in the "Before you make a concept" section needs its `CITED_FIRST` row (`test/operations/help-matches-answers.test.js:628-…`).
- BIBLE: a §11 "Settings (Owner only)" row for the two routes; §7 Firmware gets the switch; §14's top-level keys gain `firmwareSafety`.
- `docs/CONFIGURATION.md`: a section after "Publish policy".

### Amending earlier ADRs

The firmware locks set by graph-operations-first-slice ADRs 0016, 0017, 0018, 0019, 0021, 0022, 0023, 0026, 0028, 0048, 0095, 0110 and 0119 hold while safety is on, as written. While it is off, they open as this ADR says. Each still names its lock correctly for an instance with safety on, so none is superseded. ADR 0072's advice to agents still holds while safety is on. ADR 0041 holds.

## Consequences

**What this enables.**
- The owner turns safety off through `PUT /api/firmware-safety`, signed in as the owner or from the instance itself.
- Then the owner's or an admin's agent rearranges a firmware concept such as relationship type through the graph operations, for example by moving its elements between its sets.
- Every such write keeps its change entry, so story 1's stop sees it, and no reinstall undoes it without saying so.

**The Explorer opens partly before story 3.** It turns list-set-links, list-element-moves and describe-section straight into controls. So with safety off, firmware rows gain Delete, take-out, Move and Edit-fields controls, and those writes go through.
- The concept-level controls stay hidden: the Explorer's own branches read describe-concept's `firmware` fact.
- Story 3's words don't exist yet: the lock line, and the delete confirm's "comes back" line. The delete's answer carries its note.
- Only the owner can open this, through the route, so it is a state the owner chose. The story allows it as long as each control offers only what the write takes.

**The tests change.** About 24 suites name `firmware-concept`, and some match a lock's words exactly. The added line makes those Phase 3's to update. The Tester re-aims them: a lock's words now end with the line.

**Follow-ups and limits.**
- A kernel concept's header that the installed-firmware list doesn't name isn't firmware's today, so delete-concept deletes it with safety on or off. That is a gap from before this story, which the load-bearing check leaves alone. AC-1 forbids a new refusal with safety on, and a check with safety off alone would be stricter than safety on. Write it as an OPEN.md row.
- The installed-firmware graph isn't on its own list, and no lock covers it. Deleting it makes every graph write refuse `firmware-unlisted`. That is also a gap from before this story, outside the switch. Write it as an OPEN.md row.
- When A10.87 lists what the code requires of firmware, the load-bearing table should agree with it. Story 4's restore and confirm build on this.

**Firmware reinstall required?** No. No concept definition, schema or firmware file changes.

## Implementation notes

- **`src/api/firmware-safety/index.js`** (new): `readFirmwareSafety`, `isFirmwareSafetyOn`, `handleGetFirmwareSafety`, `handlePutFirmwareSafety`, and the `BAD_BODY` sentence. Lazy-require `../../config/settings`, as `publish-policy` does, so tests can point `TAPESTRY_SETTINGS_PATH` at a temporary file in a child process.
- **`src/api/index.js`**: register the two routes beside `:665-668`.
- **`src/middleware/routeAccess.js`**: `'GET /api/firmware-safety': OWNER_READ` and `'PUT /api/firmware-safety': OWNER_ONLY_ACTION`, beside `:370-372`, with a comment naming this ADR.
- **`src/api/settings/settingsApi.js`**: the `OWN_ROUTE_REFUSALS` entry (`:72-76`).
- **`src/operations/catalog/graph/_firmwareSafety.js`** (new): `firmwareLocked()`, `lockRefusal()`, `SAFETY_LINE`, `LOAD_BEARING`, and the load-bearing tests by operation. It requires `../../../api/firmware-safety`, as export nostr requires `publish-policy`. Read `KERNEL` and `conceptAddress` from `src/lib/installedFirmware.js`, and build the two set addresses with the runtime assistant pubkey, never a literal.
- **The lock sites**, as section 2 lists them. Keep each site's own message, and add the line through `lockRefusal`. `M.say.firmwareMembership` gains the line in both branches.
- **update-node's three `theirs()` sites** (`:247`, `:251`, `:302`): with firmware open, take the own-node write for what they would have refused. That means the name tag for a rename, the whole node for a set link's node, and the json tag for a section only it holds. Leave sections kept beside where they are. describe-section's branches (`:145`, `:146`, `:166`) answer to match.
- **The load-bearing checks**, as section 3's table gives them: in delete-concept (after `:121`), update-concept (after `:85`, when `slug` changes), update-node (where `theirs()` would have refused for a firmware element and `fields` touches the three paths), delete-node (after `:203`), and delete-set (where `targetRefusal`'s firmware branch would have refused). Each declares `acceptBreaking` in its inputs and `LOAD_BEARING` in its refusals.
- **The reads**, as section 4 gives them.
- **The delete notes**, as section 5 gives them.
- **`src/operations/refusal.js`**: no new extra field is needed, since `input` is already kept.
- **Docs**, as section 7 lists them.
- **Tests (Phase 3):** a new top-level suite for the switch, mirroring `test/publish-switch-owner.test.js`. Its readers, routes and route table run in child processes with temporary `TAPESTRY_SETTINGS_PATH`, `BRAINSTORM_CONF_PATH` and `BRAINSTORM_BASE_DIR`. Its middleware cases go through `test/helpers/accessHarness.js`. It is registered in `test/registry.js`.
  - The locks, reads, load-bearing checks and delete notes get an operations suite under `test/operations/`.
  - The whole-table suites take the new routes without change: `admin-action-sweep`, `legacy-routes-owner-only` (new keys are allowed) and `openapi-coverage` (both routes must be documented, and the gap ceiling can't rise).
  - Suites that match a lock's exact words are re-aimed to the added line.
- **Branches:** staging alone. `feat/tags` has no graph operations of this shape.

## Out of scope

- The Explorer's switch, its lock line, its delete line, and the design addition (story 3).
- The Explorer's load-bearing confirm, and "Restore firmware's version" (story 4).
- A record of who flipped the switch, or when. A banner, or any "safety is off" notice.
- Keeping a deleted firmware item deleted across installs (decision 6).
- Retiring `firmware-prunes` (A10.53).
- The older pages' own write routes.
- The two gaps from before this story named under Consequences.

## Amendment 1 (Test Design, 2026-12-20; the Architect's choice, ratified by the owner at the test gate): what else a firmware delete and rename meet

Writing the tests turned up four places where the decision above was silent, or would block what the story asks for. Each is ruled here. The tests follow these rulings.

1. **The installed-firmware graph's list is not a use.** delete-set and delete-concept refuse `in-use` when a graph element's JSON holds one of the addresses they would delete (`_removal.js:443-467`, the `listed` reason). The installed-firmware graph (`39999:<SBA>:installed-firmware`) lists every firmware node's address. So, as decided above, every firmware set or concept delete would still be refused with safety off: AC-5 couldn't be met, list-set-links would offer a delete the write refuses (against AC-6), and AC-9's note could never appear.
   - **The rule:** the `listed` read leaves out the installed-firmware graph. It is firmware's record of what it installed, which every install rewrites. It isn't something else depending on the item.
   - With safety on, nothing changes: the list names only firmware's items, and the firmware lock refuses them first.
   - With safety off, the delete goes through. The list keeps naming the item until the next install puts it back. Story 1's stop sees the delete's `node-deleted` or `concept-deleted` entry (`_edits.js:44`).
   - Every other graph that lists the address still makes the delete refuse `in-use`, as today.
   - *Implementation:* in the `listed` read, add `AND e.uuid <> $installed` with `installedGraphAddress(ta)` (`lifecycle/_seed.js`), or the reader's `listAddress()`.
2. **A firmware node with no json tag is renamed without one.** Seed-firmware's set-link nodes carry no json tag. The instance's own path refuses a node with none, `unreadable-json` (`update-node.js:310`). Decision 2 says the set link's node "changes whole: its name, its tags and any JSON on it", so with safety off:
   - a rename of such a node goes through, reading its JSON as `{}`;
   - a call that changes a section of it still refuses `no-section`, as it would for any node whose JSON has no such section.
   - The instance's own nodes are left as they are, `unreadable-json` included: this story changes nothing for them.
3. **The settings-unreadable sentence** is the publish switch's own: `This instance's settings file can't be read, so nothing was changed.` (`src/api/publish-policy/index.js:122`).
4. **delete-set's dry run** gets the same `load-bearing` refusal as delete-concept's and delete-node's. Decision 3 named only those two, but delete-set takes `dryRun` too.

Also confirmed, with no change to the decision: while safety is off, no answer says anything about safety, the `load-bearing` refusals included (Decision 5's last line). A load-bearing refusal says what relies on the item, not why the write reached it.

## Amendment 2 (Review, 2026-12-20; the Architect's choice, for the owner to ratify at the review gate): the list counts as a use while safety is on, and what export can send

Review round 1 found two places where this ADR said less than the code does. Each is ruled here.

1. **Amendment 1 item 1 applies only while firmware safety is off.** Item 1 said that with safety on nothing changes, because "the firmware lock refuses them first". That doesn't hold for delete-concept, whose lock asks only about the header, while the `listed` read checks the address of every part it would delete. So on an instance whose list names a concept's core nodes but not its header, leaving the list out let delete-concept delete a concept that staging refuses `in-use`, with safety on. AC-1 allows no such change.
   - **The rule:** the `listed` read leaves out the installed-firmware graph only while firmware safety is off. With safety on, the read is exactly staging's, and the list counts as a use, as before.
   - With safety off, item 1 stands as written.
   - *Implementation:* in `_removal.js`'s `listed` read, pass `$installed` as `null` while `FS.firmwareLocked()`, and write the clause as `($installed IS NULL OR e.uuid IS NULL OR e.uuid <> $installed)`.
2. **export nostr can send an opened edit to firmware's element.** With safety off, renaming firmware's element, or changing a section that only its json tag holds, makes the node differ from its letter, and update-node says so with `letterOutOfDate`. Firmware's elements are the assistant's kind-39999 letters, and export nostr has no firmware test (`classOf` in `src/operations/catalog/export/_letters.js`). So its `node`, `graph` or `everything` scope would sign the edited element under the assistant's key and put it into the instance's own relay. Nothing stops that for the owner's own export.
   - The publish switch set to local-only keeps the letter off outside relays (it answers `not-sent` for each), but the element is still signed and put into the instance's own relay. Otherwise it goes to the outside relays too.
   - The protected concepts hold back only a guarded caller's export (`heldOf` in `src/operations/catalog/export/nostr.js`, through `isGuarded` in `src/operations/protected.js`). The owner and a local caller aren't guarded, and only the owner can turn safety off.
   - The story puts publishing firmware edits out of scope. This ADR doesn't close the path, and it doesn't decide that sending is fine either.
   - **The rule:** the path is recorded, not changed. The decision is ledger row `2026-12-20-export-sends-opened-firmware-edits`: either export nostr leaves firmware's elements out, or sending them is decided to be fine.
