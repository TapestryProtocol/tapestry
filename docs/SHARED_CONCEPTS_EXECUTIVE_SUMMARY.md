# Shared Concepts — Executive Summary (for Vinney, taking over from David)

**Date:** 2026-08-20 · **Author:** Claude (overnight investigation) · **Companion doc:** [SHARED_CONCEPTS_ROADMAP.md](./SHARED_CONCEPTS_ROADMAP.md)

**Status of this doc:** synthesis of five parallel deep-reads: the shipped code (origin/main), the protocol drafts, the three engineering books' paper trail, the firmware/dcosl substrate, and the new NosFabrica protocols repo.

---

## 0. The one-paragraph version

Between Aug 5–11, David (driving his "Nous" agent) shipped three complete books of work — **shared-concepts-adoption**, **shared-concepts-legibility**, **shared-concepts-seeding** — all merged to prod. Together they build the *sharing and adoption machinery* for concepts: an owner can declare a local concept "shared" (a self-pointing `b` tag broadcast to `dcosl.brainstorm.world`), wire a local concept to someone else's (a pointer-`b`), deliberately keep one private (a sentinel), see nominations of foreign concepts their community is already using, and view a POV-relative "trusted dictionary" of concepts in use by trusted people. **Crucially: everything on the wire today is `pointer`-typed b-tags — correspondence, not deference. The `inherit` b-type (the "defer to the vet" mechanism), its resolver, deference aggregation, and clouds are fully specified in `protocols/drafts/` but implemented nowhere.** That unimplemented layer is exactly where the roadmap's expertise-deferral vision lives.

## ⚠️ Before you touch anything

1. **Your local branches predate all of this.** `buzz-communities-integration` is based on main from **July 13**; none of the shared-concepts files exist in that working tree. Everything below lives on `origin/main` / `origin/staging`. First step of any hands-on work: branch from current staging (or merge it in).
2. The three books are **closed and in prod** (PRs #510, #525/#527, #540). OPEN.md **#153** still wants a first-use verification on prod (first Trusted Dictionary snapshot mint, first pin/TL dual-z check on tapestry.brainstorm.world).
3. David's likely next feature (from your call: "automatically wiring up Z tags to point to both the user's concept and the community one") is **F4 stage-2** — see §6. Don't build it.

---

## 1. Vocabulary and wire primitives (learn these cold)

| Term | Wire reality |
|---|---|
| **Concept header** | kind **39998** addressable event; handle/coordinate `39998:<pubkey>:<d-tag>`. Firmware uses the slug as d-tag. |
| **Element / list item** | kind **39999**, filed under a concept via **z-tag**: `["z", "39998:<pubkey>:<slug>"]`. Multi-z allowed. |
| **b-tag** | `["b", <a-tag coord or 64-hex event-id>, <type?>]` on 39998 *and* 39999. Closed two-value type registry (community-reference ADR 0029): `"pointer"` (correspondence — navigation only, **zero consensus weight**) and `"inherit"` (live definitional deference). **Absent type reads as pointer** (fail-safe). Type is positional, not indexed — `#b` relay filters return both; consumers filter locally. |
| **Sentinel** | `["b", "b-tag-deferred"]` (no type element) = "deliberately no shared affiliation." Local-only, never broadcast, replaced by any real b. Single owner of these semantics: `src/lib/bValueForms.js` (UI mirror pinned by a structural test). |
| **Self-declared shared concept** | a 39998 header carrying a b whose value is *its own* coordinate, published to the community relay. **The choice IS the pointer-b** — there is no registry ordering field (owner-ratified, ADR 0004). |
| **n / s tags** | class-thread relationships (kind-39999 only, derivation direction *flipped*): `n` → `HAS_ELEMENT`, `s` → `IS_A_SUPERSET_OF`. Not part of the sharing machinery but adjacent. |
| **Registry** | elements of the local `shared concept` concept: 39999 events z-tagged `39998:<TA>:shared-concept`, payload `json.sharedConcept = {name, slug, description, identifiers: {"a-tag", "event-id"}}`. Hand-curated catalogue (Add + "Recognize"); "materialization writers" are a queued, unpicked intake arc. |
| **Community relay** | `wss://dcosl.brainstorm.world` — the opt-in DList mirror/discovery relay. "Just another relay, not a canonical home" (BIBLE). Hardcoded in **8 client/server sites** today, each with a "future source is the nostr-relays concept" comment. |
| **Trusted Lists** | TA-signed kinds **30392–30395** (list analog of NIP-85 30382): pubkey/event/addressable/i-tag members. Spec `trusted-lists.md` is **branch-stranded on feat/tags** (not on main) — the NosFabrica index points at a dead path. |
| **Instance identity (W15 → BIBLE §31)** | "me" = **the TA pubkey**. Every first-person query is `authors: [TA]`. The owner is a distinct correspondent. |

**TA-pubkey hygiene:** the new code is clean — all runtime lookups (`getOwnerAssistantPubkey()` / `useConfig().taPubkey`), no new literals. The ADR-0015 `LEGACY_*` carve-out is untouched.

## 2. The S-taxonomy and F-ladder (David's organizing frame)

The owner taxonomy from the 2026-08-05 intake (verbatim in `engineering-team/stories/_intake.md`):

- **S1** author-promoted (author self-b-tags their own header)
- **S2** user-promoted (b-tag by a non-author) — S2a: by me · S2b: by my trust network
- **S3** user-used (z-tag by a non-author) — S3a: by me · S3b: by my trust network

Six features, **all shipped at stage 1**:

- **F0** — instance-identity doctrine (docs-mode ADR → BIBLE §31).
- **F1** — **Adoption Queue**: nominations = S3 ∖ S2a (foreign headers with cross-author z-usage that I haven't wired). Owner ratifies: *Adopt* (pointer-b from a local twin), *Recognize* (registry element), *Decline* (dated, supersedable local ledger under the runtime `adoption disposition` concept). Nothing ever auto-acts.
- **F2** — inverse queue "Mine to publish": my headers with cross-author usage and no self-b → "Submit as a Shared Concept"; deferred-but-in-use behind a collapsed reveal.
- **F3** — **Trusted Dictionary**: live per-POV view of concepts z-used by ≥ N distinct trusted authors (influence > `VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF`, default 0.01; `TRUSTED_DICTIONARY_MIN_USERS`, default 2), plus owner-minted, dated, TA-signed **snapshot** events (`derivation: 'z-usage'`, local-only). Explicitly **not** the inherit-consensus signal.
- **F4 stage 1** — **publish-time default dual-z stamping**: the central `create-element` seam stamps every element with the personal handle **plus** the header's pointer-b targets (`selectPointerTargets`, `STAMP_CAP = 5`); pins and TLs got parity.
- **F5** — b-coverage audit + guided disposition on concept pages (states: wired / self-declared / deliberately-private / undispositioned; shipped the generalized `b-append` primitive).

## 3. What's actually in the product (12 pages + concept-page surgery)

Nav group **🤝 Shared Concepts** (`ui/src/pages/shared-concepts/`, routes in `App.jsx`):

| Page | Route | What it is |
|---|---|---|
| Registry (`Index.jsx`) | `/tapestry/shared-concepts` | the hand-curated stored catalogue (local 39999s z-tagged `shared-concept`) |
| Add to Registry (`New.jsx`) | `…/new` | owner-only cataloguing form (a-tag and/or event-id) — publishes nothing external |
| Registry detail (`Detail.jsx`) | `…/:uuid` | entry + referenced event (local ∪ dcosl, newest-wins) |
| Active b-tags (`ActiveBTags.jsx`) | `…/b-tags` | wire inspector: every real b on TA-authored headers, targets resolved on dcosl |
| b-tag detail (`BTagDetail.jsx`) | `…/b-tags/:uuid?b=` | side-by-side local ↔ b-target pair view |
| Active z-tags (`ActiveZTags.jsx`) | `…/z-tags` | local usage tallies of foreign-authored concepts (all vs cross-author) |
| Shared with the community (`SelfDeclaredSharedConcepts.jsx`) | `…/self-declared` | the **community directory**: all self-declared 39998s on dcosl + local usage indicator columns (`b`/`record`/`z`) |
| (detail) `SelfDeclaredDetail.jsx` | `…/self-declared/:uuid` | dcosl-only event view |
| Shared by me (`SharedByMe.jsx`) | `…/mine` | my self-declared headers with honest tri-state (🤝 shared / ⚠️ didn't reach / ⏳ unconfirmed) + "N waiting →" signpost into the filtered Concepts list |
| Adoption Queue (`AdoptionQueue.jsx`) | `…/adoption-queue` | F1 + F2 + Declined, with Adopt/Recognize/Decline/Submit/Keep-private actions |
| Trusted Dictionary (`TrustedDictionary.jsx`) | `…/dictionary` | F3 live view + 📸 publish snapshot; POV disclosure line (`fellBackToHouse`) |
| Header event (`HeaderEvent.jsx`) | `…/header/:coord` | raw newest event at a coordinate ("seed of a future concept-header detail page") |

Concept pages grew: **ConceptDetail** — sharing-state chips (exactly one of ⏳/🤝/⚠️/not-yet + 🔗 wired links + 🔒 private), "Publish concept to community" (export-set → browser-publish to dcosl) and "Submit as a Shared Concept" buttons. **ConceptList** — disposition chip column, inline **DispositionPanel** (Submit / Keep private / Wire, with community picker + "Next undispositioned →" iterator), and a six-state Coverage filter where **the URL is the source of truth** (`?state=not-yet-shared` etc. — SharedByMe's signpost links into it).

## 4. The API surface (`src/api/`, registered in `src/api/index.js`)

Owner-gated writers (all re-sign the header **as the TA**, `created_at` strictly newer, publish to **local strfry + Neo4j only** — the *browser* does the dcosl broadcast; ADR 0004 "Option A"):

- `POST /api/concept/:handle/self-declare` — append `['b', selfCoord, 'pointer']`, strip sentinel; idempotent (`already-declared`).
- `POST /api/concept/:handle/b-append` — append pointer-b to a validated a-tag target; refuses self (→ use self-declare); idempotent.
- `POST /api/concept/:handle/b-defer` — append the sentinel **only if no real b exists**; never broadcast.
- `POST /api/normalize/adoption-disposition` — mint a declined/requeued ledger record (39999 under `adoption-disposition`).
- `POST /api/normalize/trusted-dictionary-snapshot` — **recomputes server-side** (client-posted member lists are never trusted), mints a snapshot element.

Readers (public):

- `GET /api/concept/:handle/sharing-state` — local disposition + relay tri-state (`published: true|false|null`; `null` = "could not ask", never rendered as "not shared").
- `GET /api/shared-by-me` — bulk: my self-declared headers × relay confirmation. Local-scan failure → **503** (an empty list would lie); relay failure → 200 with `published: null`.
- `GET /api/adoption-queue` — streaming strfry scans (`strfryScanStream`, the PR #500 corpus-scale fix) → nominations / declined / publishCandidates / deferredInUse (pure cores in `src/lib/adoptionQueue.js`).
- `GET /api/trusted-dictionary?wotPov=&userPubkey=` — Neo4j influence gate (house branch or personalized `NostrUserWotMetricsCard` with disclosed fallback) × z-usage.
- `GET /api/adoption-twins` — graph-derived list of my headers usable as wiring twins.

**Relay-targeting rule as built:** concepts go to `CONCEPT_PUBLISH_RELAYS = ['wss://dcosl.brainstorm.world']` **only** — never the social `PUBLISH_RELAYS`. All browser publishes honor the `BRAINSTORM_PUBLISH_LOCAL_ONLY` gate (`/api/publish-policy`, fail-open, module-scope cached).

## 5. The state machine

Two orthogonal axes:

**Local disposition** (derived purely from b-values on the TA-authored header — `dispositionOf` in `src/lib/bValueForms.js`): `wired` (≥1 real b to a foreign target) · `selfDeclared` (self-pointing b) · both can co-occur · `deferred` (sentinel and no real b) · `undispositioned` (none — the prompt set).

**Publication** (`resolveSharingState`, `src/lib/sharingState.js`): `published = null` if the relay couldn't be asked, else "the newest relay copy carries the self-pointer." Tri-state is load-bearing; "declared-but-unsent is a *failure to retry*, not a category" (the entire "offering" vocabulary was retired on that ruling).

Transitions are all owner-initiated: undispositioned → {self-declared | wired | deferred}; deferred → real-b (sentinel stripped, re-sign forced strictly newer to win same-second replaceable races); declared-but-unsent → shared (idempotent re-submit). Foreign concepts get a *separate* stance ledger (open → declined ⇄ requeued; latest-wins, ties prefer requeued).

**House rulings you should not relitigate** (marked do-not-reopen in the reviews): no category between shared and not-shared; nomination ≠ owner-initiated sharing (don't fold F2 into F1's list); workflow surfaces named for the **verb**, wire inspectors named for the **tag**; zero/empty are *claims* — withhold them when inputs are unsound (compute counts in the same function that builds the list).

## 6. Protocol layer — what's spec'd vs what's real

Specs live in **`protocols/`** (the "drafting workshop"); the estate graduation tier is **`~/src/nosfabrica-protocols`** (only `trusted-assertions.md` (30382) and `graperank.md` have graduated; 7 commits, all 2026-08-17). Final tier = NostrHub publication (kind 30817). The published DCoSL base NIP is flagged "update pending" vs its Feb-2026 snapshot.

Key drafts: `nips/decentralized-lists.md` (z, kinds 9998/9999/39998/39999) · `drafts/inherit-from.md` (**b**: pointer/inherit, resolver pseudocode, read-time-only resolution, no direction flip — incoming edges enumerate deferrers) · `drafts/shared-concepts.md` (the policy layer, **no new wire format**) · `drafts/stamping.md` (z-selection write rule: personal z required + capped cloud handles; readers MUST NOT rely on order/freshness/ancestor stamps) · `drafts/class-thread-relationships.md` (n/s).

The Shared Concepts NIP's normative spine:

- **Observer-relativity is normative**: every aggregate is an observer's view; no implementation may present a global fact. (POV-first, in spec form.)
- **Affiliation ≠ deference**: pointer-b = navigation, **zero aggregation weight**. Only **inherit**-typed b is the aggregable "deference" signal, weighted by the observer's trust (GrapeRank) in each deferring author.
- **Reach** = the any-type transitive b closure; permission-shaped, never action-shaped; binds publishers (SHOULD stamp within reach), not readers.
- **Clouds** = derived top-k of aggregated deference; never a published object; selector precedence `deference-resolved top-k → firmware-blessed cluster → none`.
- **Implementation status line in the spec itself:** pointer-b firmware seed is implemented; **resolver, deference aggregation, and cloud computation exist on no deployment.**

Open worksheet items that gate the vision: **W1** cross-deployment concept identity (the `LEGACY_Z_TAG_PUBKEY` wound; trajectory: firmware-blessed pointer → registry-as-DList → deference aggregation) · **W2** single-letter tag registry (z,n,s,b claimed; `B` reserved) · **W16** implemented as the sentinel.

**Spec gaps confirmed** (matches your call TODOs): no **pubkeys** spec, no **events/content** spec, no **dictionaries** spec — anywhere. "Dictionary" today is only F3's derived artifact + the owner's intake quote; nothing on the wire, and no doc yet says dictionaries replace firmware.

## 7. Firmware today (the thing dictionaries will replace)

Versioned JSON on disk (`firmware/versions/v1.0.0`, `active` symlink): manifest declares ~37 concepts + 11 relationship types. Install = `POST /api/firmware/install`, two passes (skeletons → schema enrichment), TA-signed, local-strfry + Neo4j only. A third pass seeds **communityReference** pointer-b's for exactly **4 concepts** (`nostr-relay`, `tag`, `nostr-user-tag`, `tag-pinning`) toward dcosl + the canonical `82b7…` pubkey — i.e., the firmware seed is itself just a declared affiliation. Known wart: b-tag **never-clobber is within-run only — a firmware reinstall re-seeds and can clobber** (OPEN #8, accepted). BIBLE names firmware's centralized cold-start as "Flaw A" with the designed exit being registry-as-DList / deference aggregation — which is precisely the dictionaries direction.

## 8. Rough edges & debt (fix-worthy, some roadmap-relevant)

1. **dcosl hardcoded at 8 sites** (server: `sharingState.js`, `sharedByMe.js`; client: `useCommunitySharedConcepts.js`, `dispositionActions.js`, `ConceptDetail.jsx`, `Detail.jsx`, `ActiveBTags.jsx`, `BTagDetail.jsx`, `SelfDeclaredDetail.jsx`). Acknowledged debt; future source = the `nostr-relay` concept. Blocks multi-relay discovery.
2. **`fetchFromRelays` conflates empty and failed** (`[]` for both) — the honesty regime covers sharing-state/shared-by-me but the directory pages (SelfDeclared*, ActiveBTags, BTagDetail, Detail) still render "cannot locate" on an unreachable relay.
3. **Community directory fetches ALL kind-39998 from dcosl** and filters client-side (relay filters can't express "has b"); dcosl carries **~1.3M junk events** (podcastindex firehose) — all syncs must be scoped `{"kinds":[39999],"#z":[…]}` with explicit `--dir` (see `docs/TAG_FEDERATION_OPS.md`, OPEN #25).
4. Silent partial results: ActiveZTags chunk failures; AdoptionQueue twins failure (`catch { setTwins([]) }`).
5. **Bulk share missing**: sharing the ~33 unshared firmware concepts is a one-at-a-time errand today (owner: "everything in firmware needs to have a community shared concept").
6. **Adoption is gated at the far end**: a freshly shared concept is never nominated on other instances because nominations derive from z-*usage*, which a new offering doesn't have. Named in the seeding audit as the highest-leverage open product question.
7. Deferred with a ready map: **F4 stage-2** client-writer sweep (ADR `decisions/done/shared-concepts-adoption/0004…` lists the candidates: `NewDListItem.jsx`, tapestry create/republish drafts confirmed; `DListItemNeo4j.jsx` unmapped; `NewElement/NewProperty` possibly display-only; `syncPinnedExportsForTag`). **This is the closest match to David's stated next feature — leave it to him.** The June `feat/dual-z-writer` branch is a red herring (merged in PR #311 two months ago; that was the tag-stack dual-z).
8. Also deferred: snapshot lifecycle (consuming other instances' snapshots, retention); registry-reads-graph → materialization-writers arc (intake 2026-08-09, not picked up); TA↔owner handshake (parked — every Author column shows an unattributable robot); blank concept page when Neo4j lacks the node (OPEN #159); cutoff divergence 0.01 batch vs 0.05 live (parked); `_weft_todos.txt` sitting untracked in your nosfabrica-protocols checkout.

## 9. Mental model to carry forward

David built the **S1/S2 layer**: declaring, wiring, cataloguing, and *noticing* (queues, dictionary) — the correspondence economy, all pointer-typed, all owner-ratified, with a rigorous honesty regime. The vision you're taking over needs the **deference economy** on top: inherit-typed b's, read-time resolution, trust-weighted aggregation ("which expert wins for me?"), clouds, and dictionaries as installable, publishable artifacts that retire firmware. The specs for almost all of that already exist as drafts; the wire primitives are in place; nothing about it requires new event kinds. The roadmap doc breaks this into buildable features and proposes the split with David.
