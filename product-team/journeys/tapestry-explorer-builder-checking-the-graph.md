# Journey: The Builder Checking the Graph

**Slug:** tapestry-explorer-builder-checking-the-graph
**Persona:** `product-team/personas/tapestry-explorer-builder-checking-the-graph.md`
**Date:** 2026-12-08

From a first look at a fresh instance to the check that ends every build. The builder already runs the instance and is signed in as its owner, so the first visit needs no new account. A person who is neither an instance's owner nor one of its admins cannot open the Explorer (decision 2). In this document "the owner" is the person who asked for the Explorer.

## Steps

### 1. First opening, on a fresh instance (the first visit)
- **Trigger:** A new instance is running. Once Tapestry's own concepts are installed, its graph holds only those. The builder wants to see how they are put together before building on them.
- **Action:** They open the Explorer from the account menu and open one of the installed concepts.
- **Expected experience:** The Explorer is useful before the builder has made anything. An installed concept reads like any other: its sets, its properties, its elements and its core nodes, in the model's own terms. They can also take in the concept's parts together, as one whole.
- **Emotional state:** Curious, then oriented. "So that is how a concept is built."

### 2. Checking what they just built
- **Trigger:** They made or imported a concept or a word (a word is a node that carries a JSON document) with the product's screens, an agent or a command-line tool, and the tool reported success.
- **Action:** They find the new thing by its name or its key (the identifier every node carries) and open it.
- **Expected experience:** They see what the graph holds now, whether or not anything was published. Every count equals the rows it stands for. The key they see is the key the tool reported.
- **Emotional state:** Reassured, or warned early.

### 3. Tracking down what is broken
- **Trigger:** Something is wrong and they do not yet know where: a tool reported a failure, a concept looks incomplete, or a count is off.
- **Action:** They look for the words that fail their checks and open one.
- **Expected experience:** They get from "something fails" to the failing word without opening every word in turn. Each validation node says pass or fail, with the reason for a fail. One step further they reach the raw properties, the key and the stored copies of the word's JSON.
- **Emotional state:** Focused. They are closing in on the cause.

### 4. Fixing a word's stored JSON
- **Trigger:** The cause sits in one word's JSON.
- **Action:** They edit the JSON in the Advanced view.
- **Expected experience:** They learn plainly whether the edit was saved and whether the word now passes. When the word is another author's, they learn what the edit will change before they make it.
- **Emotional state:** Careful, then satisfied.

### 5. Working in the owner's graph
- **Trigger:** The owner sends a link to a place in the owner's own graph and asks for a second pair of eyes. The builder is an admin there.
- **Action:** They open the link.
- **Expected experience:** The same place opens, with the route the owner took. The builder reads a graph they did not make by its structure, since they remember none of its names.
- **Emotional state:** A guest in someone else's house. Careful about touching anything.

### 6. The check that ends every build
- **Trigger:** Any build, import or agent run.
- **Action:** They open the Explorer first. Their own tools are for the unusual query.
- **Expected experience:** The check is short, and they believe what it says.
- **Emotional state:** Trusting.

## Friction points

- **No value before sign-in.** A visitor, a customer or any signed-in person without the role sees only a refusal. The product team's rule reads: "If the product requires an account before showing any value, that's a design problem to flag, not to accept." The owner chose this in decision 2, so the flag goes to the owner at this gate. The refusal screen is undrawn.
- **One wrong count ends trust.** Step 2 depends on counts that match their tables (decision 7) and on lists the product cannot give yet (the discovery brief's open question 13).
- **Nothing says what changed.** Step 2 works when the builder knows a name or a key. Nothing in the owner's brief says a key can be searched for, and the brief asks for no way to see what was added or changed lately. The graph already keeps an entry for each change made through the graph operations (the product's ways to change the graph with no screen), with who made it and when. An operation lists those entries, and no screen calls it. Scope decides whether the first version shows them.
- **Tracking down comes before reading.** As drawn on the design canvas, no list shows which words fail, so at step 3 the builder opens each word in turn. Today's Concepts pages mark each element of a concept as fitting its schema or not. An operation that lists the words in one concept that do not fit its schema also exists, and no screen calls it.
- **The key and the copies sit two steps away as drawn.** On the design canvas the Advanced view opens on the raw properties, and the key and the stored copies come a step after. A word's JSON can sit in two places: in the graph, and in a store beside it. Under the model the team agreed for them, the two copies are not meant to match, so a difference is no sign of a fault (open question 12).
- **Words an edit leaves alone.** Lists carry no mark for who wrote a word (decision 3). At step 4 an edit may leave another author's word as it is, and how the builder learns that before trying is open question 9. The graph operation that edits a word today also refuses a concept header, a core node, a JSON Schema, a property, a set and a graph rule. Second Brain's recorded facts are never edited (open question 11). A rebuild may overwrite a change to the copy in the store (open question 12).
- **Whose graph this is.** At step 5 nothing in the decisions tells an admin whose instance they are reading. The link opens only after they sign in there.
- **Repairs that leave the Explorer.** The first version edits a word's stored JSON and nothing else (decision 4). A builder who finds a missing relationship at step 3 goes back to their tools.
