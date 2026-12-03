# External Sources — Keeping My Own Element for Something Another Author Published — Design Handoff

**Status:** 🔴 OPEN — the questions in §5 answered by Vinney on 2026-12-03, except 3 and 7
**Created:** 2026-12-03
**Provenance:** Scoped with Vinney on 2026-12-02 and 2026-12-03, while importing rabbit breeds between instances. It is built and running outside this repo, in the brainstorm-harness CLI (`brain adopt`, `brain follow`, vcavallo/brainstorm-harness commit 6addd1b), against vinney.tapestry.ninja. Loom proposal P-177 asks for it in Tapestry. On 2026-12-03 Vinney chose to bring it to Tapestry as designed, not as a scheduled run of the curated-list Update. This is the **Capture** step of the Protocol-Spec Workflow (`engineering-team/workflows/protocol-spec-workflow.md`): what is settled, what it changes in decisions already accepted, and the questions for David. Ratify settled pieces into `protocols/` + ADRs in docs-mode; flip this to ✅ SUPERSEDED once they land.

---

## 1. What it is for

**The intention, in one sentence:** an instance keeps **its own element** for something another author published, and records **where it came from** in a form that is independent of how it came (a nostr event today; a URL, an IPFS object or a git repository later), that one element can hold several of, and that the graph keeps even when the original's events are gone.

The first case: Vinney's "rabbit breed" list is shared on dcosl. David published "Dutch" into it and Avi published "English Lop". Vinney's instance should hold Dutch and English Lop as rabbit breeds of its own — elements it can edit, link and build on — without losing that they are David's and Avi's, and without copying their wording into its own events.

What exists today does not do this:

| Existing | What it does | Why it isn't this |
|---|---|---|
| `import nostr` | reads another author's events into the graph as they are | the element stays the other author's; nothing of mine exists to edit or link |
| curated copy (`curated-dlist-update` ADR 0001; [Assistant Designation](../protocols/drafts/assistant-designation.md) § "Curation copies") | my assistant re-publishes chosen items of a shared list under my curated list, `q`-linked to the original | the copy carries the original's words as my assistant's event; the back-reference is a nostr `q`, so a source that isn't a nostr event has no place; one copy per original, so the same thing from two people is two items; curation refuses my own list |
| `IMPORT` (editorial family) | absorb a parent's elements, superset implied | wire format unspecified; whole-list, not per element |
| a `b` tag on my element | — | ADR 0001 §2C rejected an item-level `pointer` `b` (see §4) |

## 2. The shape (SETTLED — Vinney, 2026-12-02)

Three concepts, one relationship type, and one `b` tag. Every event below is the adopting instance's own unless it says otherwise.

1. **My element.** A plain kind-39999 element of my concept, filed under my header by `z`, carrying only its name. No `b`, no `q`, no copied fields. It is the thing my graph builds on.
2. **`source type`** — a concept whose elements are the kinds of source. Its first element is **`nostr event`**. Later: a URL, an IPFS object, a git repository.
3. **`external source`** — a concept whose elements each describe one source of one of my elements. Its properties:
   - **`source type`**, horizontally integrated: the `source type` concept ENUMERATES it, so its values are `source type`'s elements;
   - for a nostr source, **`b tag`** (the original's address) and **`b tag type`** (`inherit`);
   - nothing else for now: no version, no time (§5, Q5).

   For a nostr source the element also carries the real tag, `["b", "<original's address>", "inherit"]`, so readers derive `(external source)-[INHERITS_FROM]->(original)` per [Inherit-From](../protocols/drafts/inherit-from.md).
4. **`SOURCED_FROM`** — a relationship type (category `provenance`), written as a relationship letter (`nodeFrom` my element, `nodeTo` the external source, `relationshipType SOURCED_FROM`). Both ends are mine, so it meets BIBLE §6's rule that a letter links two nodes its author signed.
5. **One element per name, many sources.** When a second person publishes the same thing, my element gains a second external source and a second `SOURCED_FROM`. "Already taken" is answered by the external sources' `b tag` values.
6. **The original is read in as signed,** in no list of mine, so it is at hand. A newer version of it is reported, not taken (Q5).

**Why `inherit`, not `pointer`** (Vinney: "it does make sense to describe a source as inherit"). Inherit-From's question is "when they edit theirs, should the meaning of mine change?" For the *description of the source*, yes: the external source says "this is David's Dutch", and David's Dutch is what it resolves to. My element is not the one deferring — it carries no `b` — so editing David's Dutch never rewrites my element.

**Why a node of its own, not tags on my element.** My element stays plain Tapestry. Everything particular to the source sits on the source: a nostr source has a `b`, a URL source will have a URL. A new kind of source is a new element of `source type` and, if needed, a property, never a change to elements or to `SOURCED_FROM`. And the graph holds the provenance as nodes and a relationship, so it survives without the original's events (BIBLE §30; §6 here).

### Live example (vinney.tapestry.ninja, 2026-12-02; `V` = Vinney's assistant `f23a1ed7…`, `D` = David's `a7173e2c…`)

```
39999:V:dutch-d4af8ca1                     my element
  d dutch-d4af8ca1 · name Dutch · z 39998:V:rabbit-breed

39999:V:dutch-from-david-abaaed7c          its external source
  d … · name "Dutch, from David" · z 39998:V:external-source
  b 39999:D:dutch-93114653 inherit
  json {"name":"Dutch, from David","sourceType":"39998:V:nostr-event",
        "bTag":"39999:D:dutch-93114653","bTagType":"inherit"}

39999:V:dutch-sourced-from-dutch-from-david-d52d38   the relationship letter
  z 39998:V:relationship · relationshipType SOURCED_FROM
  nodeFrom 39999:V:dutch-d4af8ca1 · nodeTo 39999:V:dutch-from-david-abaaed7c

39999:D:dutch-93114653                     the original, read in, in no list of V's
  z 39998:V:rabbit-breed · z 39998:D:rabbit-breed · name Dutch · json {…}
```

Two things in the harness's events are not part of the proposal: the `b` tag carries a fourth element, a note ("the original element this external source describes"), which Inherit-From doesn't define; and the letter carries the harness's `scope` and `reason` tags. Both go before ratification.

`source type`, `external source`, `nostr event` and `SOURCED_FROM` are published on dcosl by Vinney's instance, as shared concepts other instances can take; David set out on 2026-12-02 to take them and adopt Avi's English Lop with them; how that went is not recorded here.

## 3. Following a list (SETTLED as behaviour; built in the harness)

Taking elements one at a time is the operation; following is the automation over it, and P-177's subject.

- A person **follows a list of theirs**. Every few minutes the instance reads the items filed under it — `#z` on its header, and on other authors' copies whose `b` points at it — by the people it trusts for that list, and takes each one it hasn't (§2.5).
- **Trust is per followed list:** a point of view, or **a list of people** in the graph. Vinney: "the list of people is important for early days where the broadest (non-contextual yet) trust might be too wide."
- **Straight into the list,** no review queue. Vinney: "I'll be careful with my circles."
- The harness runs it on a 5-minute timer. In Tapestry, P-177 places it as an adopt Pin beside G6.4's alert Pin (the same watching, seen-set and trust check, "adopt" for "alert"), first as one Scheduled Task on the negentropy-presets pattern.

## 4. What it changes in decisions already accepted

**`curated-dlist-update` ADR 0001 §2C** rejected an item-level `b` back-reference for two reasons:

| ADR 0001's reason | Here |
|---|---|
| "a pointer `b` is a declared affiliation, which drags item-level stamping in" | The `b` is **`inherit`**, which is not an affiliation: affiliation is pointer-only and "the inherit family anchors no stamps" ([Shared Concepts](../protocols/drafts/shared-concepts.md) § "Declared affiliation"). And it sits on the external source element, not on the element in my list. |
| "Element 2 must be an a-tag, so a 9999 original cannot be named" | **Still holds.** A kind-9999 original, or any immutable event, has no address to inherit from. Q3. |

Vinney ruled (§5, Q1) that sourced elements replace the curated copy: ADR 0001 and the drafts that describe curated copies are marked superseded when this ratifies.

**The editorial-relationship family** ([Inherit-From](../protocols/drafts/inherit-from.md) § "Place in the editorial-relationship family") gains a row:

| Relationship | Posture | Liveness | Override | Implies `IS_A_SUPERSET_OF`? |
|---|---|---|---|---|
| **sourced element** (my element `SOURCED_FROM` an external source, which `inherit`s the original) | keep my own element; the **sources** are recorded, many per element | my element: none (it is mine); its source: live (re-resolved each read) | my element never changes with the original | **no** |

**BIBLE §6, "How `import nostr` records an event" (Claims):** a relationship letter yields its relationship only for a type firmware declares (outside `nostr`) or `IMPORT`, `SUPERCEDES`, `PROVIDED_THE_TEMPLATE_FOR`. `SOURCED_FROM` is none of these today, so on a Tapestry instance the letter derives nothing until it is declared (Q4).

## 5. The questions, answered (Vinney, 2026-12-03, for the team)

David is the protocol's usual decider; Vinney answered these on 2026-12-03 for the team ("i can answer them (from him if needed)"). David may still overturn any of them on this doc's pull request.

1. **Beside curated copies, or instead of them? — Instead.** Vinney: "this basically replaces it. nobody uses that anyway." The curated copy (`curated-dlist-update` ADR 0001, Assistant Designation § "Curation copies", the family-table row, Stamping's curated-copies paragraph) is superseded by sourced elements. Ratification marks those superseded; whether the built curated-list pages are removed, and when, is its own later decision.
2. **The operation's name — adopt.** The element-level counterpart of adopting a shared concept into my Dictionary.
3. **Originals with no address — OPEN.** Vinney asked why a `b` can't point at a kind-9999 event. Inherit-From's value form is closed: element 2 is an a-tag (`<kind>:<pubkey>:<d>`), and a kind-9999 event, being regular rather than addressable, has no `d` and so no a-tag; it can only be named by its event id. Allowing ids in `b` is a change to the `b` spec (its own ADR), not something this work needs. Recommended: record the id as an `event id` property of the external source, with no `b` tag.
4. **Where the concepts come from — firmware.** `source type`, `external source` and the relationship type `SOURCED_FROM` ship in firmware, so every instance declares `SOURCED_FROM` and BIBLE §6 lets its letters through; the ones Vinney's instance published on dcosl are their shared twins. `source type`'s first element is firmware's existing `nostr-event` concept, not a new one.
5. **A newer version of the original — later.** For now a newer version is reported and not taken, as the harness does.
6. **Trust as a list of people — yes.** A followed list's trust is a point of view or a list of people kept in the graph, read at each run.
7. **Where the spec lives — OPEN.** Vinney asked whether a spec is needed when firmware describes the concepts properly. Firmware says what an external source *is* (its properties and schema); it does not say what other implementations must do (that the `b` is `inherit`, which way `SOURCED_FROM` points, how "already adopted" is judged, one element per name), and since curated copies are superseded, the drafts that describe them change anyway. Recommended: no new draft; the firmware concepts' descriptions carry the definitions, and the existing drafts (Inherit-From's family table, Assistant Designation's "Curation copies", Stamping) are amended to point at them.
8. **Who signs — the instance's assistant**, for all three events, like any other element.

## 6. Where this meets other work

- **P-177** (Loom proposal: adopt into a list of mine what trusted people add to it) — this doc is its stories (a) and (e).
- **G5.6 / G6.4 / G6.5** (Pins & Pinnings; alerts on trusted additions to a pinned list; the alert Pin in the spec) — P-177's (d) moves followed lists onto an adopt Pin once G5.6 lands.
- **BIBLE §30 / Self-ontology handoff §4** (the provenance primitive): my element, its external source and the letter are class (a), asserted here; the original is class (c), peer-received. An external source is provenance written as graph content, so a rebuild without the original's events keeps where each element came from.
- **The tapestry LMDB protocol handoff, C4**: David's deck calls JSON "imported from an external source, such as a nostr event" the Packed state. Same words, same sense; `external source` would be the concept those sources are elements of.

## 7. Where we paused

- §5 answered on 2026-12-03 except Q3 (originals with no address) and Q7 (whether a spec is written beside firmware). David may still overturn any answer on the pull request.
- Next: the `external-sources` epic in the Engineering flow — firmware first, then adopt one item, then following — with the docs changes ratified alongside.
- The harness keeps running as the reference: `brain adopt <item address> --into <concept>`, `brain follow <concept>`, `brain follow --run` on a 5-minute timer against vinney.tapestry.ninja.
