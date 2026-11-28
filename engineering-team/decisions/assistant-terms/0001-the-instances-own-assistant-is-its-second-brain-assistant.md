# ADR 0001: The instance's own assistant is its Second Brain Assistant (SBA), a Tapestry Assistant is always someone's, and living docs stop writing "TA"

**Status:** Accepted
**Date:** 2026-11-28
**Story:** none. This ADR answers Loom decision task G5.8, drafted from proposal P-166. Its plan is [docs/loom/G5.8.md](../../../docs/loom/G5.8.md). Its decider accepts it by merging it.

Counts in this ADR were taken on tapestry's `staging` at `9d75fce81` (2026-11-28). "Uses TA" means a tracked text file has "TA" as a word of its own (so `TA-authored` counts, and `TA_PUBKEY` doesn't) or the phrase "Tapestry Assistant" (`git grep -IlE '(^|[^A-Za-z0-9_])TA([^A-Za-z0-9_]|$)|Tapestry Assistant'`). "Code" means `src`, `ui/src`, `setup`, `bin`, `scripts`, `firmware` and `public`; "tests" means `test` and `tests`.

## Context

Each Tapestry instance makes one assistant at its first startup (`setup/create_nostr_identity.sh`). Its key is kept in SecureKeyStorage as `tapestry-assistant`, and its pubkey in `brainstorm.conf` as `BRAINSTORM_RELAY_PUBKEY` (BIBLE §14). The docs call it the Tapestry Assistant (TA). Admins and customers have since been given assistants of their own, each kept in SecureKeyStorage under that person's hex pubkey (BIBLE §14, "Assistant Keys"), so "Tapestry Assistant" now names two things. On 2026-11-28 David defined the terms in the tapestry glossary entry concept on david.tapestry.ninja, as G5.8's detail quotes them:

- **assistant**: a nostr profile that publishes nostr events even when its owner is offline. Its nsec is a hot nsec: it lives on the server.
- **Brainstorm Assistant** and **Tapestry Assistant**: a personalized assistant made for, and tied to, the external npub of one user, whether owner, admin or customer. An instance holds the nsecs of many.
- **Second Brain Assistant (SBA)**, also the Second Brain Brainstorm Assistant (SBBA) or the Second Brain Tapestry Assistant (SBTA): the one assistant per instance that serves the instance itself, chiefly by publishing data from neo4j to nostr for its peers, and perhaps later backups through nostr. The owner and, typically, each admin may publish through it; later tiers of admins may not.

His reason, from P-166: "At first, each instance had only one Assistant, which served the role of the Owner's Assistant as well as the SBA. [...] Now that we are in the process of building the tooling for the SBA, we realize it needed a name to distinguish it."

What bears on the choice:

- **The startup key still does both jobs.** It signs the instance's own headers, firmware, brain writes and letters, and BIBLE §31 makes it the instance's "me": every first-person question is answered by its author (ADR self-ontology/0002). It is also the owner's own assistant. `getAssistantKeys` sends the owner's pubkey (`BRAINSTORM_OWNER_PUBKEY`) to the `tapestry-assistant` key, and everyone else to a key of their own (`src/utils/assistantKeys.js`). So `getAssistantPubkeyFor(owner)` returns the instance's key, and so do the owner's session `assistantPubkey` (`src/api/auth/getUserClassification.js`), the owner's My Assistant pages, and the owner's scores pipeline (`resolveViewer` in `src/api/assistant/scores.js`). The owner's kind 10040, which the owner signs, names it as the signer of the owner's kind-30382 Trusted Assertions: the unsigned event is built with `getAssistantKeys(owner)` (`src/api/export/nip85/commands/create-unsigned-kind10040.js`). The owner has no other assistant. Under David's terms, this one key is today both the owner's Tapestry Assistant and the SBA.
- **§31 already says the key is the instance's, not the owner's second key.** "The TA is not 'the owner's second key': it is the instance's own name", because the person who holds its nsec may be a hired administrator, not the owner. The new terms give that doctrine a name.
- **The UI already uses "Tapestry Assistant" for a person's own assistant.** "You don't have a Tapestry Assistant on this instance yet" (six handlers in `src/api/assistant/`), "Your Tapestry Assistant" (`ui/src/pages/BrainstormSettings.jsx`), a default profile name of "<person>'s Tapestry Assistant", which `src/api/assistant/profileDefaults.js` offers to every assistant, the owner's included, and the published identification tag definitions "My Tapestry Assistant" and "My Brainstorm Assistant", which Nous authored (`src/lib/my-assistant-tags/index.js`). A few strings use it for the instance's key instead: "This instance's Tapestry Assistant key is missing" (`ui/src/components/AssistantProfileEditor.jsx`), "Tapestry Assistant key not configured" (`src/api/normalize/helpers.js`, `index.js`), and "Tapestry Assistant of <owner or this instance>" (`ui/src/components/Avatar.jsx`).
- **"TA" has three meanings in the living docs.**
  - **The instance's key:** `<TA>` in the handles of content-categories, dlist-header-declaration, event-taggings, pins and trust-determination-methods; "Signer: the deployment's Tapestry Assistant" in trusted-lists; BIBLE §§14, 21 and 31; CLAUDE.md; AGENTS.md.
  - **A person's own assistant:** assistant-designation ("The user's Tapestry Assistant (TA)", which the user names in their own kind 10040, and `39998:<TA>:<S>` for that user's assistant's header), tapestry-concepts, dlist-auxiliary-events, treasure-map and treasure-maps ("my Tapestry Assistant").
  - **A Trusted Assertion:** "TL kind = TA kind + 10" in trusted-lists, a "= TA + 10" column in amendments-2026-09, and "Trust Assertions (TAs)" in BIBLE §21.
- **CONCEPTS.md is where the estate's words are defined.** NosFabrica/protocols' CONCEPTS.md defines the words no one spec owns, under "Cross-cutting vocabulary". Its cast already calls a provider's "dedicated per-Observer key" "the 'assistant' key", which is a person's Brainstorm or Tapestry Assistant under these terms. Its section on the concept graph's words ends with a "Retired words" list, empty today, where a renamed word of that section is listed "so older writing still reads correctly". "TA" was never one of its words. ADR graph-rules/0001 keeps glossary entries in CONCEPTS.md (its decision 9) and says BIBLE §21 should point there rather than keep definitions of its own. CONCEPTS.md says it is "not a statement of any deployment's policy", and as a public repo it takes no names, team process or plans (Loom's topic `team/public-repos`).
- **How many files use TA.** 1,548 tracked text files:
  - 1,055 records: stories, reviews, ADRs, audits, epics, the ledger, OPEN.md and `engineering-team/follow-ups.md`;
  - 269 tests;
  - 168 code files;
  - 56 docs.
- **How widely the code names the key.** Code outside tests uses the key's names in `taPubkey` 66 files, `getOwnerAssistantPubkey` 33, `TA_PUBKEY` 23, `signAs` 18, `tapestry-assistant` 14, `BRAINSTORM_RELAY_PUBKEY` 10 and `/api/assistant/pubkey` 7. Some of these names reach past the repo:
  - `/api/assistant/pubkey` is the route AGENTS.md §1 tells every agent to call.
  - `signAs: "assistant"` is a request parameter.
  - `tapestry-assistant` is a file name on every instance's disk.
  - `BRAINSTORM_RELAY_PUBKEY` is a key in every instance's `brainstorm.conf`.
  - `TA_PUBKEY` is also an environment variable, the first place `getOwnerAssistantPubkey` looks.
- **Both orientation files are at their line budgets.** CLAUDE.md has 190 lines and AGENTS.md 102, which are their limits in `scripts/harness-budgets.txt`. CLAUDE.md's section "Per-deployment TA pubkey — NEVER hardcode" is cited by name in at least ten test files and many records.
- **Other work is writing about the key now.** G5.6's pins stories (open PR #213) and G5.7's update of the Pins draft. P-165 (open) would have admins' actions sign as "the owner's Tapestry Assistant", which is the SBA under these terms. Open PR #8 edits CLAUDE.md, OPERATIONS.md and docs/CONFIGURATION.md.

## Options considered

### Decision 1: the words and their abbreviations

**Option 1A: "TA" moves to a person's Tapestry Assistant.** "TA" would mean a person's Tapestry Assistant, and "SBA" the instance's key.

- For: it is short, and assistant-designation already uses it that way.
- Against: the 1,055 records keep their words (decision 4), and in them "TA" mostly means the instance's key, so old records would read wrongly to anyone who knows only the new meaning. The same letters also abbreviate Trusted Assertion, which is what a person's Tapestry Assistant signs, so "the TA's TAs" becomes possible. And a retired-words note can't both retire a word and give it a new meaning.

**Option 1B: "TA" retires from living docs in all three senses.** The instance's key is the SBA, a person's assistant is "<whose> Tapestry Assistant", written out, and a Trusted Assertion is written out too.

- For: one abbreviation, SBA, has one meaning, and "TA" in any record means what it meant when it was written.
- Against: the docs get a little longer, and assistant-designation and treasure-maps lose an abbreviation they use.

### Decision 2: where the words are defined

**Option 2A: in CONCEPTS.md only.** It has no place for tapestry's own facts: which file holds the key, who may publish through it, and §31's doctrine.

**Option 2B: in the BIBLE only.** "Brainstorm Assistant" is Brainstorm's word, and CONCEPTS.md's "assistant key" is the same thing. A reader of the public specs would find no definition, and the BIBLE would keep definitions of its own, against graph-rules/0001.

**Option 2C: CONCEPTS.md defines the words, and the BIBLE points there and adds tapestry's facts.** Each word is defined once, where the specs' readers look, and each repo says how it builds the word.

### Decision 3: code identifiers

**Option 3A: rename the identifiers**, routes, parameters, the key file and the conf key.

- For: the code would say what the docs say.
- Against:
  - The route and the parameter are called by agents and CLIs outside the repo.
  - The key file and the conf key are on every instance's disk, so renaming them needs a migration that touches the hot nsec.
  - Those seven names are in 120 code files and 224 test files, many of which the pins and export work are changing now.
  - A rename that stops partway says two things, which is the case against that P-166 records.

**Option 3B: rename nothing in code.** The words people read in the UI and in API errors would go on calling the instance's key "the Tapestry Assistant", now that the docs say otherwise.

**Option 3C: the words people read follow the terms, and the identifiers stay.** Code changes only where a person reads a word. The header comment of `src/utils/assistantKeys.js` maps the names to the terms.

### Decision 4: past records

Records keep their words, or records are edited too. Editing 1,055 records would rewrite what each one said when it was decided, and a quote such as P-165's "Owner Tapestry Assistant" would change meaning. Nobody argued for it.

## Decision

We chose **1B, 2C, 3C, and records keep their words.**

1. **The words.**
   - **assistant**: a nostr profile that publishes nostr events even when its owner is offline, with a hot nsec that a server holds.
   - **Tapestry Assistant**, and on a Brainstorm instance **Brainstorm Assistant**: a person's assistant, made for and tied to one person's own npub, whether owner, admin or customer. It is always someone's, so living docs say whose: "the owner's Tapestry Assistant", "a customer's Tapestry Assistant", "your Tapestry Assistant". It is the per-Observer "assistant key" of CONCEPTS.md's cast, the key that signs that person's Trusted Assertions.
   - **Second Brain Assistant (SBA)**: the one assistant per instance that serves the instance itself. Tapestry's docs write "Second Brain Assistant (SBA)" at a doc's first use and "SBA" after it. "SBTA" and "SBBA" are used only where a Tapestry instance's and a Brainstorm instance's both come up. In handles and event templates, `<SBA>` takes the place of a `<TA>` that stands for the instance's key, and a `<TA>` that stands for a person's assistant names whose it is instead.
   - **The startup key is the SBA.** It is the key BIBLE §31 calls the instance's "me", and that doctrine stays as it is, under the new name. Today the same key is also the owner's Tapestry Assistant. Living docs call the key "the SBA", and they say "the owner's Tapestry Assistant" only where a sentence is about what it does for the owner as a person, with a note that today it is the same key as the SBA. Whether the owner gets a Tapestry Assistant of their own, apart from the SBA, is not decided here. It would be a proposal of its own.
   - **"TA" retires from living docs**, as the instance's key, as a person's assistant and as a Trusted Assertion. Retiring the word renames no key: the owner's Tapestry Assistant and the SBA stay one key until someone decides otherwise.
2. **Where they are defined.**
   - **CONCEPTS.md** gets the three words under "Cross-cutting vocabulary", and its cast's "assistant key" links to them.
   - **A retired-words note on "TA"** goes beside them, since CONCEPTS.md's own "Retired words" list covers only the concept graph's words. It says that in Tapestry's writing before this ADR, "the TA" most often means the instance's own key, which is now the SBA, and in some drafts a person's Tapestry Assistant or a Trusted Assertion. CONCEPTS.md gets no instance policy, such as who may publish through the SBA.
   - **BIBLE §21's** "Assistant" and "Tapestry Assistant (TA)" entries become one line each that points to CONCEPTS.md, plus tapestry's facts: where each key is kept and who makes it. "Trust Assertions (TAs)" drops "(TAs)".
   - **BIBLE §31** names the SBA in its keys table and its text.
   - **BIBLE §14** says which assistant each key slot holds.
3. **Code.**
   - **Kept:** every identifier, route, parameter, key file name and conf key: `getOwnerAssistantPubkey`, `getOwnerAssistantKeys`, `TA_PUBKEY`, `taPubkey`, `/api/assistant/pubkey`, `signAs: "assistant"`, `tapestry-assistant`, `BRAINSTORM_RELAY_PUBKEY`, and ADR 0015's `LEGACY_*` constants.
   - **Changed:** the words a person reads. That covers UI text, API error messages, the OpenAPI descriptions and setup's log lines. They follow decision 1, in one story: a string about the instance's key says SBA, and a string about a person's own assistant says whose Tapestry Assistant it is.
   - **Comments** change when their code is next changed. There is no sweep.
   - **A rename of identifiers,** if anyone wants one later, is a proposal of its own.
4. **Records keep their words.** These keep "TA" as it was written, and readers map it through BIBLE §21 and CONCEPTS.md's note on "TA":
   - ADRs, stories, test plans, reviews, audits and epics;
   - the ledger and OPEN.md's existing rows;
   - handoffs marked ADDRESSED or SUPERSEDED;
   - test names, such as `recognizable-published-ta-profile.test.js`;
   - quotes of what someone said, in any doc.

   New records use the new words. These are the living docs that follow:
   - the BIBLE, CLAUDE.md, AGENTS.md and OPERATIONS.md;
   - the protocol drafts, `protocols/README.md` and the worksheet's open entries;
   - the reference docs in `docs/` that people still work from: ARCHITECTURE, CONFIGURATION, GRAPH_OPERATIONS_CATALOG, GRAPH_RULES, the event-tagging integration guide for external clients, NORMALIZATION_TOOLING.

   The product team's files follow when the product team next edits them.

## Consequences

- **One word, one thing.** "SBA" names the instance's key. "Tapestry Assistant" always comes with whose it is. "TA" in a record means what it meant then.
- **P-165 can be written in the new words.** Its "owner's Tapestry Assistant" is the SBA, so it would have admins' actions sign as the SBA.
- **The code and the docs use different names for one thing.** `getOwnerAssistantPubkey` returns the SBA's pubkey. The comment in `assistantKeys.js` and BIBLE §14 say so. Someone who reads only code has to learn one mapping.
- **The owner's case stays the one subtle spot.** Until the owner has an assistant apart from the SBA, one key has both names. The docs say which role a sentence is about.
- **The docs stories have limits.** The CLAUDE.md and AGENTS.md edits must fit inside their budgets with no new lines, and must keep "TA pubkey" findable in CLAUDE.md's heading, as "(formerly the TA pubkey)".
- **No wire format changes.** `<TA>` in the drafts is a placeholder in prose. The identification tag definitions keep their names, which already mean a person's assistant.
- **Firmware reinstall required?** No.

## Implementation notes

Five stories follow. Each is a task of its own once this ADR is merged, and each is one pull request.

1. **Tapestry's core docs** (TapestryProtocol/tapestry, into `staging`).
   - The whole BIBLE: §§14, 21 and 31 as decision 2 says, and every other section that uses TA.
   - CLAUDE.md, AGENTS.md and OPERATIONS.md, in place and within their budgets. CLAUDE.md's heading becomes "Per-deployment SBA pubkey (formerly the TA pubkey) — NEVER hardcode". AGENTS.md §1 calls the pubkey the SBA's and keeps the route.
   - The `docs/` reference docs that decision 4 lists.
   - Coordinate with open PR #8, which edits CLAUDE.md, OPERATIONS.md and docs/CONFIGURATION.md.
2. **The protocol drafts** (TapestryProtocol/tapestry, into `staging`). Every draft that uses TA, `protocols/README.md`, and the worksheet's open entries. The drafts are amendments-2026-09, assistant-designation, content-categories, dlist-auxiliary-events, dlist-header-declaration, duty-menus, event-taggings, pins, tags, tapestry-concepts, treasure-map, treasure-maps, trust-determination-methods and trusted-lists. Each use is sorted into one of three:
   - the instance's key becomes the SBA, and its `<TA>` becomes `<SBA>`;
   - a person's assistant becomes "<whose> Tapestry Assistant", and its `<TA>` names whose, as assistant-designation's `39998:<TA>:<S>` would for U;
   - a Trusted Assertion is written out.

   No wire format changes. The pins draft goes after G5.7's update, or into it.
3. **CONCEPTS.md** (NosFabrica/protocols, into `main`). The three words under "Cross-cutting vocabulary", the cast's "assistant key" linked to them, and the retired-words note on "TA" beside them. This must follow the repo's public-repo rules: no names, no team process, no plans and no deployment's policy.
4. **The words people read** (TapestryProtocol/tapestry, into `staging`, a build story).
   - What it changes:
     - UI text, such as `ui/src/components/AssistantProfileEditor.jsx`, `Avatar.jsx` and `AuthorCell.jsx`;
     - API error messages, such as `src/api/normalize/helpers.js`, `index.js` and `nodes.js`, `src/api/assistant/index.js` and `src/api/strfry/commands/publishEvent.js`;
     - `src/api/openapi.yaml`'s descriptions;
     - `setup/create_nostr_identity.sh`'s log lines;
     - possibly the default profile in `src/api/assistant/profileDefaults.js`. Today it offers one default for every assistant, "<person>'s Tapestry Assistant", which is true even of the owner's key. The story decides whether the SBA is offered a default of its own. Either way, only what is offered changes, never a profile already published.
   - It amends the header comment of `src/utils/assistantKeys.js`, so that "owner assistant" and "TA" in its names map to the SBA.
   - It keeps every identifier that decision 3 lists, ADR 0015's `LEGACY_*` constants among them. Tests that pin these strings are updated in its test phase.
5. **No code rename story.** Decision 3 asks for none.

The decider merging this ADR accepts it. G5.8 has no decider yet, and naming one is a person's job on Loom.

## Out of scope

- **Who may publish through the SBA.** ADR security-auth-exposure/0005's decision 3 settles that, and P-165 proposes changing it.
- **A Tapestry Assistant for the owner apart from the SBA,** and moving the owner's assistant work onto it.
- **Brainstorm's names.** Whether brainstorm_server's house key is its SBBA, and what it calls its per-person assistants, is for that repo's docs. CONCEPTS.md defines only the words.
- **The glossary entries on david.tapestry.ninja.** They stay as David wrote them. Graph-rules/0001 has glossary entries live in CONCEPTS.md and reach a graph from there, and a glossary concept made from CONCEPTS.md is not proposed yet. Keeping David's entries and CONCEPTS.md's in step is not decided here.
