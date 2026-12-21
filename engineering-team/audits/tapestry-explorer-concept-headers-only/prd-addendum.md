# PRD Addendum: tapestry-explorer — the picture "Concept headers only"

**Reconciles:** `product-team/prd/tapestry-explorer.md` §5.7 ("A second picture, 'Concept headers only'"), §6, §7.3, §9 and D63 to D77 *(immutable — never edited)*
**Build audit:** `engineering-team/audits/tapestry-explorer-concept-headers-only/audit.md`
**Date:** 2026-12-21
**Authored by:** engineering (Reviewer at book scope)

> This addendum stands beside the PRD and never edits it. The product team reads it when scoping what comes next.

## 1. Summary

The book set out to add the second picture of §5.7: one card per concept header, joined by SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR lines that are worked out when read, nearest-only, with hubs folded into counts. That picture shipped as designed and is on staging.
- **Headline divergences:** the read that works out the lines now has a budget, and a stated limit on what an attacker can empty. The owner's instance shows 98 cards, not 92.
- **Added beyond the PRD:** the lines are also a public read for agents and the CLI.

## 2. Deviations from the PRD

### 2.1 Intentional changes

- **A selected concept's preview has "Open"** (D75, the guide's Preview panel entry). The story had taken "Open" from every preview in the picture; the owner chose the guide's wording ("Yes, follow the guide"). Lines, counts and a concept's own-line button still have none. *Audit §4 #5.*

### 2.2 Deferred (cut to a later phase)

Nothing in §5.7 was cut. Four items the PRD or the book set aside stay open, each with a home:
- **Words for a line whose routes were not listed.** The guide has none, so such a line's preview is empty. It needs the product team's words, in the words file's §5.21, whenever the next Explorer design round runs. *Audit §6.*
- **Removing the 237 one-off edges on david.tapestry.ninja:** the owner's yes (ledger row `2026-12-20-remove-oneoff-concept-integration-edges`). It is outside any phase, an instance clean-up.
- **Whether firmware declares the three relationship types:** the owner's decision (ledger row `2026-12-20-integration-types-in-firmware`).
- **A check of the picture by eye on staging:** before the next promotion to production.

### 2.3 Added beyond the PRD

- **`graph concept-integration`, a read in the graph operations.** D63 left open whether the lines come from the Explorer alone. They now come from a read that the CLI, MCP and hand-written tools can call on any instance, with each line's routes and property count, whether or not that instance has the three relationship types. We recommend ratifying it into the product model: a builder or an agent can check how concepts hang together without the picture. *Audit §4 #1.*

### 2.4 Constraints discovered

- **The lines cost work to find, and anyone can publish the sets they run through (principle 2).** "Worked out when read" (D63, §7.3) set no limit on that work. The read now has one budget per read, shared fairly among the concepts in view and the lines into each. It is not visible on the owner's graph or staging, where every line keeps every route.
  - **The limit, stated as the owner chose:** about 70 concepts added under one shared superset, placed over every owner superset directly and through one more set carrying a 9-set cluster that only leads back, can leave some owner lines with no route.
  - **What that does to the picture:** it folds every one of those lines into counts, so in the picture the attack shows as extra cards and counts. Only a reader through the CLI or MCP loses the routes.
  - **What stays unbounded:** the walks up the class threads, and the gathering of each line's direct routes. A graph built to be slow can still make the read slow. *Audit §4 #3, #4.*
- **The design round's read counted concept headers differently from the Explorer's reads.** The 6 extra cards are `ListHeader`-only copies of six tag concepts from the nostr import, which "Concepts with their supersets" already showed. The owner kept them twice. They push two counts past five left out, so two count sentences no longer show on the owner's instance: word's "Not under word: …" and concept header's "Every other concept here is an instance of concept header." *Audit §4 #2.*

## 3. Impact on the product model

- **Personas / journeys:** none. "The Owner Organizing Their Graph" step 3 and "The Builder Checking the Graph" step 1 are served as §5.7 says. The new read adds a path for an agent or builder that the journeys don't yet name.
- **Scope / roadmap:** §9's "A second picture of a graph" is done.
- **Domain model (§6, §7.3):** "worked out when read" now carries a budget and a stated limit, and §7.3 can say so. The three relationship types remain unstored by design (D63).
- **Design rules:**
  - The guide has no words for a line with no listed route, and B14's preview rule should name which previews in this picture have "Open" (§2.1).
  - Whether `ListHeader`-only copies belong in this picture is unsettled (§5, question 3).

## 4. Recommended scope for the next phase

Input, not decision.
- Decide the read's growth: paging the lines, capping the concepts in view, or sharing the walks (audit §6, the first item). This is the only open item that changes how the picture behaves on a hostile graph.
- Give the words for a line whose routes were not listed, so the empty preview says why (audit §6).
- Name `graph concept-integration` in the journeys or the PRD's builder and agent sections, if the team ratifies it (§2.3).

## 5. Open questions for product

1. **The read's growth.** Options: A, page the lines; B, cap the concepts in view; C, share the walks across concepts; D, leave it as stated. D is today's answer, the owner's 2026-12-20 choice.
2. **A line with no listed route.** Options: A, say so in its preview with new words; B, leave the preview empty, as now.
3. **`ListHeader`-only copies of a concept.** Options: A, keep them as cards, as now; B, leave them out of this picture only; C, settle it for both pictures at once.
4. **`graph concept-integration` in the product model.** Options: A, ratify it as a builder and agent surface; B, keep it as the picture's internal read.
