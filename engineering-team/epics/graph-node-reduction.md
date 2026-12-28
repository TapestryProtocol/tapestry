# Epic: graph-node-reduction

**Created:** 2026-12-26
**Status:** Done
**Book:** `engineering-team/audits/graph-node-reduction/book.md` (acceptance frame)
**Source:** the owner's conversation of 2026-12-25; ledger row `2026-12-22-health-audit-tab-holds-placeholder`. It follows the epic `graph-health-overview`, whose book is closed.
**Guides:** the Explorer's design guide, words file and style guide.

## Goal

The whole graph's Health Audit says which words can be reduced now, and what stops the rest.

## Why it matters

A word's own tab "Node reduction" answers this for one word. Nobody can see from there that one kind of fix would make hundreds of words ready.

## Stories

1. `stories/done/graph-node-reduction/1-node-reduction.md`: the page, from the owner's mockup.

## Key facts / guardrails

- **This page and a word's own tab never disagree.** One set of rules says whether a word can be reduced.
- **It only reads,** and keeps no result. Atoms are created from the word's own tabs.
- **A word that isn't reduced is no fault** (book `graph-health-overview`). Nothing here carries "Passes" or "Fails".
