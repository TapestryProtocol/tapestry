# ADR 0001: Node Reduction runs the word's own rules, a hundred words at a time

**Status:** Accepted (by the owner, 2026-12-26: "Design approved. Proceed.")
**Date:** 2026-12-26
**Story:** `engineering-team/stories/graph-node-reduction/1-node-reduction.md`

## Context

- **The rules exist, for one word.** `_readiness.js`'s `readinessOf` says whether a word can be reduced and why not. `graph check-reduction-readiness` (the word's tab), `create-atoms` and `describe-atoms` all run it.
- **It reads the graph afresh for each word:** its concepts, their JSON Schemas, each JSON Schema's own JSON Schemas, the property trees, and where the word sits. Words of one concept share nearly all of that. Asking for the owner's 3,253 words one by one, three at a time, took about 15 minutes.
- **AC2 wants the same answer in both places,** and AC9 wants all of them in 30 seconds.
- **`graph list-node-status` already lists every word** with its name, concepts, tapestryKey and whether it has Atoms, and stops listing above 50,000 rows. `graph check-validation` and `useNodeStatus.js` already work through words 100 at a time, three requests at once.

**Measured on 2026-12-26.** A prototype kept `readinessOf`'s rules as they are and changed only where its facts come from: read once for 100 words. It ran here, over a copy of the owner's Tapestry JSON, with each statement sent to david.tapestry.ninja, read only.

| | |
|---|---|
| Words given the same answer as `check-reduction-readiness` gave on 2026-12-25 | 3,253 of 3,253: every row's result, every field named, every JSON Schema |
| Time for all | 16 s, each statement crossing the internet |
| Statements | 303, for 33 requests |
| One request | 0.9 s median, 7.1 s the slowest, the first ones |
| Of that, applying the rules to 100 words | 36 ms median |

## Options considered

### Option A: one set of rules, with two ways to fetch the facts
- For: the page and the word's tab can't differ on a rule, since there is one copy. Measured fast enough.
- Against: it changes the file that also decides whether Atoms may be made.

### Option B: a second, faster check for the page
- For: `_readiness.js` stays untouched.
- Against: two copies of every rule. AC2 would rest on tests alone, and the copies would drift.

### Option C: ask for each word as today, more at once
- For: no server change.
- Against: 3,253 requests. Even at ten at a time it takes minutes, and it loads the instance.

## Decision

We chose **Option A**.

### Decision 1: `readinessOf` takes its facts from a source

`readinessOf(read, key, facts)` keeps every rule it has. What it reads goes through `facts`: a word with its concepts and JSON Schemas, the property trees, where the word sits, the keys no value may be, whether it holds a json tag, its Atoms, and the Tapestry JSON.

- **For one word,** the default, `facts` sends the statements sent today, in the same order. The three operations that use it don't change.
- **For many words,** `_readinessFacts.js`'s `factsFor(read, keys)` reads them together, in about ten statements, and keeps what words share: the trees, each JSON Schema's own checks, the placement of concepts.
- **What a word's Atoms say is still read word by word,** and only for words that have some. See Consequences.

### Decision 2: `graph check-reduction-states`, up to 100 words

It takes tapestryKeys as `check-validation` does, and gives each `{ node, state, part, atoms, reasons }`.

- **`state`:** `reduced` when it has Atoms; else `part` when it is part of a concept's own structure; else `ready` when `readinessOf` says it can be reduced; else `not-ready`. Null for a key that is no word's.
- **`part`:** which part it is, as the word's tab says it.
- **`atoms`:** `{ count, current }`. `current` is false when the Atoms differ from the word's data or the rebuilt JSON fails a JSON Schema, null when that can't be told, else true.
- **`reasons`:** for `not-ready`, each `{ reason, names, more }`: up to three fields or concepts, and how many more.

Access is the owner and admins, as for the word's own check. It reads only.

### Decision 3: each row that doesn't pass gives one reason

A pure module, `_reductionState.js`, turns `readinessOf`'s answer into the state and the reasons. A row that is only blocked by another gives none, since the other row does. Every other row that doesn't pass gives one, so no word is left without a reason.

| Reason | Words | On the mockup |
|---|---|---|
| `list` | A field is a list | yes |
| `schema-fails` | A JSON Schema it is checked against doesn't validate | yes |
| `no-json` | It has no Tapestry JSON | yes |
| `too-long` | A value is too long | yes |
| `not-text` | A value is empty or isn't text | yes |
| `fails` | The word doesn't validate | yes |
| `no-property-node` | A field has no property node | yes |
| `tree-differs` | A JSON Schema and its property tree don't match | yes |
| `schema-unusable` | A JSON Schema can't be used | in it, none today |
| `schema-unchecked` | A JSON Schema it is checked against can't be checked itself | **new** |
| `no-schema` | It has no JSON Schema to fit | **new** |
| `shared-property-node` | Two fields share a property node | **new** |
| `tree-unreadable` | A property tree can't be read | **new** |
| `no-data` | It has no data of its own | **new** |
| `taken-value` | A value is another node's key | **new** |
| `not-checked` | The Explorer can't check it | **new** |

None of the new ones occurs on david.tapestry.ninja. `not-checked` is the page's own, for a word whose tapestryKey is missing or can't be sent. "It has no Tapestry JSON" also covers one that can't be read.

### Decision 4: the page

- **`list-node-status` gives the words,** so this page and Node Status count the same ones. Above 50,000 the page says there are too many to check.
- **The loop that sends 100 words at a time moves out of `useNodeStatus.js`** into a hook both pages use. A failed request stops new ones and keeps what arrived, and "Try again" goes on from there.
- **`src/lib/explorerNodeReduction.js`,** pure, turns both answers into the headline, the four counts, the list of reasons, the buttons and the rows. `NodeReduction.jsx` draws them.
- **"Graphical View"** is a link in the last column to the word's tab of that name. It stands in the rows of ready and reduced words, and its accessible name includes the word's.
- **A word's name** opens its Advanced tab "Node reduction".

### Decision 5: while it checks

Every word has its row from the start, by name, with "Not checked yet" until its answer is in. The counts go on with "so far". No row moves, and the buttons for a state or a reason can't be pressed, until the last word is in. Then the rows take their order once. This is how Node Status behaves. The mockup listed only the words checked so far, which would move the rows under the reader's hand.

### Decision 6: a second filter in the shared table

The Explorer's table has one filter beside its buttons, here the concept. A table's spec may now name another, here the reason, with "Only: …" for a reason alone. It stands in the address with the rest of the view. A table that doesn't name one behaves as before. Pressing a count in "What is in the way" sets it.

## Consequences

- **A change to a rule changes both places at once.**
- **`create-atoms` runs through a changed file.** Its default path keeps its statements, and its existing tests must pass untouched.
- **Many reduced words would slow the page.** Reading what one word's Atoms say takes a few statements of its own. With one reduced word it doesn't show. With several hundred, those reads should be joined too.
- **The first requests after a quiet spell are slow,** 7 seconds in the measurement. The page counts on meanwhile.
- **Firmware reinstall required?** No.

## Implementation notes

- **New:** `src/operations/catalog/graph/check-reduction-states.js`, `_readinessFacts.js`, `_reductionState.js`; `src/lib/explorerNodeReduction.js` with its alias in `ui/vite.config.js`; `ui/src/pages/explorer/NodeReduction.jsx`, `useNodeReduction.js`, and the shared hook.
- **Changed:** `_readiness.js`, `useNodeStatus.js`, `HealthAuditPage.jsx` and `explorerRoutes.jsx` (the sub-tab), `explorerTable.js` and `ExplorerTable.jsx` (Decision 6), `explorerWords.js` (from HA57), `explorer.css`.
- **Also with the code:** the operation in the catalog doc and the CLI skill; the new words in the words file, and the page in the design guide.
- **Tests that must change (Test Design):** whatever counts the graph operations, and the picture suite's placeholder for this sub-tab.
- **At Test Design:** over one made-up graph that holds every reason, the many-word check must give each word what the one-word check gives.
- **At review:** the comparison over the owner's words, run again with the finished code.

## Out of scope

- Creating Atoms from this page, reducing lists, mending what it finds, the Overview's Reduction line, and Node Reduction for one tapestry.
