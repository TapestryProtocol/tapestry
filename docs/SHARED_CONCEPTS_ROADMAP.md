# Shared Concepts → Community Knowledge: the Roadmap

**Date:** 2026-08-20 · **Author:** Claude (overnight synthesis from the 2026-08 call notes + full investigation) · **Companion:** [SHARED_CONCEPTS_EXECUTIVE_SUMMARY.md](./SHARED_CONCEPTS_EXECUTIVE_SUMMARY.md)

**The target experience** (from the call): *"I just learned about 'cat breeds'. I want a shared concept for 'cat breeds'"* → as few steps as possible → *"here is a list of 10 cat breeds."* Either I create the concept because I'm the expert, or I create my local concept and **defer** it to an existing expert (a veterinarian). "Dictionaries" are installable sets of concepts (animals, places, nostr-conferences…) sourced from the network, eventually replacing firmware. No mechanical de-duplication — agents project/curate the messy public corpus per-POV.

**Design constraints carried from the specs** (don't fight these):
- Pointer-b = navigation, zero weight. **Inherit-b = deference, the only aggregable signal.** (ADR 0029, shared-concepts NIP.)
- Every aggregate is an observer's view — never present a global fact. Filter at read time.
- Publication is permissionless; the owner ratifies everything on their own instance; nothing auto-acts.
- No new event kinds needed for any of this. The whole vision composes from 39998/39999 + z + typed b + trust scores.

---

## How the phases map to the vision

```
Vision element                          → Phase
"I'm the expert, create + share"        → mostly SHIPPED; Phase 1 finishes seeding
"see all elements of a concept"         → Phase 2 (browse: the cat-breeds page)
"wire my concept to the vet's"          → pointer-b SHIPPED; inherit-b = Phase 3
"how do I pick between experts?"        → Phase 3 (GR-weighted deference)
"install the animals dictionary"        → Phase 4
"dictionaries replace firmware"         → Phase 4 (last step)
"agents de-dupe/curate the corpus"      → Phase 5 (explicitly later)
protocol specs (pubkeys, events, dict.) → parallel Spec Track
```

Phases 1–2 are independent of Phase 3; Phase 4 depends on 1 (a populated dcosl corpus) and benefits from 3 (deference-ranked dictionary entries) but can start with pointer-only dictionaries. Ship value at every step: after Phase 1 the corpus exists; after Phase 2 the "list of 10 cat breeds" demo works; after Phase 3 deferral works; after Phase 4 the investor-video story ("install a dictionary, get trusted knowledge") works.

---

## Phase 0 — Groundwork (small, unblocks everything) — *suggested: Vinney, days not weeks*

**0.1 Get current.** Branch from `origin/staging`; none of the shared-concepts code exists on your July-13-based branches. Bring the local Docker stack up and walk every Shared Concepts page yourself (the owner-walkthrough David did is what spawned two of the three books — do your own).

**0.2 Community-relay indirection.** Replace the 8 hardcoded `wss://dcosl.brainstorm.world` sites with one shared lookup (server helper + client hook), defaulting to dcosl, sourced from config now and from the `nostr-relay` concept's elements later (dcosl is already a firmware-seeded element of it). Every later phase (multi-relay discovery, dictionary installs) goes through this seam. *Prereq for: 2.3, 4.4.*

**0.3 Honest directory reads.** Give `fetchFromRelays` a tri-state contract (or a wrapper) and fix the ~8 caller pages that currently render "cannot locate event" / empty tables when dcosl is merely unreachable. This is a straight extension of the honesty regime David's books established — cheap, and it protects every demo.

**0.4 Prod first-use (OPEN #153).** Mint the first real Trusted Dictionary snapshot on tapestry.brainstorm.world; verify pin/TL dual-z. Closes the loop on the shipped books and forces you to operate the feature end-to-end.

## Phase 1 — Seed the public corpus ("every firmware concept has a community definition") — *suggested: Vinney*

The adoption flywheel is dual-gated: nominations on other instances derive from z-usage, and new offerings have none. The corpus has to exist before anything downstream matters. Owner quote already on record: "everything in firmware needs to have a community shared concept."

**1.1 Bulk share.** "Share all / share selected" over the not-yet-shared set (today: ~33 one-at-a-time errands). Reuse `declareAndBroadcast` per item; per-item honest outcomes (the tri-state machinery already exists via `/api/shared-by-me`); sequential with progress, not a fire-and-forget batch. Carried in the seeding audit as the top deferred item — no story exists yet, so write one.

**1.2 Retry-in-place.** ⚠️ "Didn't reach the community" rows on Shared by me get a retry button right there instead of a click-through to the concept page. (Deferred from seeding #4.)

**1.3 Un-gate the far end.** The highest-leverage open product question from the seeding audit: make *fresh* offerings discoverable before they accrue z-usage. Smallest honest step: a second nomination source in the Adoption Queue — "newly shared by people my POV trusts" (author-trust-weighted, clearly labeled as a different evidence class than usage nominations, per the do-not-reopen ruling that nomination classes stay distinct). This turns two isolated instances into an actual loop: A shares → B sees "trusted author shared X" → B adopts/uses → C gets a usage nomination.

**1.4 Publish the dictionary snapshot outward (optional, cheap).** Snapshots are TA-signed 39999s that today stay local. Add "broadcast snapshot to community relay" (browser-side, same Option-A pattern). First taste of dictionaries-as-shareable-artifacts, zero new wire format.

## Phase 2 — Browse the corpus (the "list of 10 cat breeds" page) — *suggested: Vinney; this is the demo*

**2.1 Concept corpus page.** For a given concept handle: **all elements filed under it**, local ∪ community — a read-union `#z` query across local strfry + the community relay (through the 0.2 seam), grouped by author, **dupes welcome** (the call explicitly ruled out mechanical de-dupe). Also union over the b-graph: elements filed under headers that are wired (pointer or inherit) to this one, so "my cat-breeds" and "the vet's cat-breeds" read as one corpus. This page *is* the product pitch ("I want a list of the nostr conferences!").

**2.2 Concept-header detail page.** Grow `HeaderEvent.jsx` (its own comment calls it "the seed of a future concept-header detail page") into: definition, b-affiliations in/out (incoming b-edges enumerate deferrers — the spec's own suggested surface), usage stats, elements (→ 2.1), sharing state, actions (adopt/wire/defer for foreign headers).

**2.3 Scoped hoard for search.** For concepts the instance cares about, sync dcosl elements into local strfry with the mandatory scoped filters (`{"kinds":[39999],"#z":[…]}`, explicit `--dir` — the ~1.3M-junk-event hazard, OPEN #25) so Meili search covers community content. Read-union (2.1) for live browse; hoard for search — the two levers `TAG_FEDERATION_OPS.md` already names.

## Phase 3 — Deference: the expertise engine (inherit-b) — *the big new build; suggested: Vinney owns, David consults (he wrote the specs)*

Everything here is specified in `protocols/drafts/inherit-from.md` + `shared-concepts.md` and implemented **nowhere** — greenfield with a blueprint. Order matters:

**3.1 Emit inherit-typed b.** Extend DispositionPanel/wire flows with the spec's own rubric as UI copy: *"when they edit their list, should the meaning of yours change?"* → **Wire (pointer)** vs **Defer (inherit)**. Wire shape is one word: `['b', target, 'inherit']`. Self-inherit forbidden; inherit never stamps (already enforced in `selectPointerTargets`). Requires extending `bValueForms.js` classification + the `b-append` endpoint with a type param. First on-wire inherit anywhere in the estate — coordinate the moment with David, since consumers exist that assume pointer-only.

**3.2 Resolved-definition resolver.** Read-time, never snapshotted: own fields win; first-listed inherit wins conflicts; visited-set cycle guard (pseudocode is in the spec). Surface on the 2.2 header page: "resolved definition (inherits from X)". Settle the payload↔field binding question the spec left open (`inherit-from.md` — likely your first real ADR).

**3.3 Deference aggregation.** Per-observer: count inherit-edges into each header, weighted by the observer's GrapeRank influence in each deferring author (the F3 endpoint already does exactly this shape of Neo4j trust-gating over z-usage — same pattern, different edge type). Answers the call's open question "how do you decide between the concepts? probably GR score for now" — yes, and it's spec-mandated: trust-weighted inherit counts, per-POV. Surface: ranked candidates in the wire/defer picker and on the community directory.

**3.4 Clouds + cloud stamping (stage 2 of stamping).** Top-k (~5) of aggregated deference per observer; never published; selector precedence per spec. Feeds the stamping cap so published elements land in the right community threads automatically. This completes F4's protocol story — sequence it *after* David's stage-2 writer sweep to avoid collision.

## Phase 4 — Dictionaries — *split with David (he flagged one-click install in the call; see Ownership below)*

**4.1 Dictionary as a published artifact.** A dictionary = a concept whose 39999 elements each reference a concept header (a-tag), i.e. **a DList of concepts** — the existing registry pattern generalized and published. Needs a small spec first (see Spec Track S1): entry payload (a-tag + optional relay hints + optional pinned event-id), provenance (derivation: curated | z-usage | deference), and the relationship between a *curated* dictionary and an F3 *snapshot* (same shape, different derivation — design them as one).

**4.2 One-click install.** Given a dictionary event: for each entry, fetch the community header → create the local twin (the firmware installer's Pass-1 machinery, generalized) → **auto-wire pointer-b to the community header** → optional per-entry upgrade to inherit ("adopt the expert's definition") → dual-z stamping then flows automatically via shipped F4. Owner ratifies once per dictionary, not per concept ("automate setting this all up as much as possible" — but keep the single ratification gate). This is the firmware `communityReference` pass, data-driven from the network instead of the manifest.

**4.3 Dictionary discovery.** Browse dictionaries on the community relay (a `#z` scan over the dictionary concept's handle — cheap once 4.1 fixes the shape); "installed vs available" state; later, hop relays via the `nostr-relay` concept (through the 0.2 seam).

**4.4 Firmware becomes the bootstrap dictionary.** Repackage firmware's manifest as dictionary #0 installed at first boot by the 4.2 path. Fix OPEN #8 (reinstall clobbering b-tags) as part of this — the installer must honor existing dispositions across runs. End state: "instead of installing the firmware, decide to install the animals dictionary." Do this **last**; it touches every deployment's cold start.

## Phase 5 — Agents & curation (explicitly later)

Parking lot, per the call: agent-projected/de-duped views of large corpora; published curated views; snapshot lifecycle (consuming *other instances'* snapshots — deferred from the adoption book); the registry materialization-writers arc (queued intake, 2026-08-09); TA↔owner attribution handshake (parked by David — needs a wire-format decision). Don't start any of these before Phases 1–4 give agents something to curate.

---

## Spec Track (parallel, feeds the NosFabrica protocols repo)

From your call TODOs + confirmed gaps. Each is a `protocols/drafts/` draft first (the workshop), graduating to `~/src/nosfabrica-protocols` when estate-adopted:

- **S1 — Dictionaries spec** *(Vinney, blocks 4.1)*: the DList-of-concepts shape above. Smallest spec on the list; write it as part of Phase 4 planning.
- **S2 — Pubkeys spec** *(good early Vinney contribution)*: the estate's pubkey roles in one place — TA-as-instance-identity (BIBLE §31), owner vs TA, NIP-85 per-observer provider keys, delegated POV keys, the canonical-`82b7` legacy carve-out (ADR 0015), and the W1 cross-deployment identity problem statement. Mostly *transcription* of settled doctrine — high value, low invention.
- **S3 — Events/content spec** *(either)*: the estate's kind census — 39998/39999 + tag registry (z/n/s/b, W2), 30382, 30392–95, 10040, the `json`-tag payload convention.
- **S4 — Housekeeping** *(David's lane — he's already moving specs)*: un-strand `trusted-lists.md` (exists only on feat/tags; the NosFabrica index points at a dead path); refresh the stale NostrHub DList snapshot; delete the stray `_weft_todos.txt` from your nosfabrica-protocols checkout.
- **S5 — Inherit-b conformance note** *(with 3.1)*: when the first inherit lands on the wire, the shared-concepts NIP's "implementation status" line and consumer guidance need updating in the same PR.

## Ownership: the proposed split with David

**David's declared lane** (from the call's next-steps — don't touch): F4 **stage-2 client-writer sweep** (the "auto-wire z-tags" item; ADR 0004 has his confidence-tagged candidate map ready), the user-process walkthrough of create/adopt, protocols-repo cleanup/moves (S4), search/tags integration with Vitor/Gabby, and the demo video.

**Vinney (you):** Phases 0–3 outright — groundwork, seeding, browse, and the deference engine. Phase 3 is the right thing to own as the new lead: it's the biggest missing piece of the vision, fully spec'd, and doesn't collide with anything David has in flight. Plus specs S1/S2. Plus the separate call TODO: pins → Brainstorm.

**⚠️ One conflict to resolve in the morning:** the Zoom next-steps assigned **"one-click dictionary install" to David**, but you're taking over shared concepts and Phase 4 sits squarely inside it. Suggested split to propose: you own 4.1 (the artifact + S1 spec) and 4.4 (firmware migration); David owns 4.2/4.3 (the installer UX) since it composes with his walkthrough work — or you take all of Phase 4 and he stays on F4-stage-2 + protocols. Either works; decide before anyone starts Phase 4.

**Sequencing snapshot:** Vinney: 0 → 1 → 2, then 3 (start S2 whenever). David: F4 stage-2 → walkthrough → S4. First sync point: 3.1 (first on-wire inherit — joint review). Second: Phase 4 kickoff (ownership decision + S1 spec review).

## Suggested first week

1. Phase 0 complete (0.1–0.4).
2. Story for **1.1 bulk share** through the eng harness (David flagged wanting to try "eng-team lite" — this well-bounded story is a good trial).
3. Draft **S1 dictionaries spec** + **S2 pubkeys spec** skeletons in `protocols/drafts/`.
4. Message David: confirm the F4-stage-2 / Phase-3 boundary and the Phase-4 ownership question.
