# Style Guide: Tapestry Explorer

**Slug:** tapestry-explorer
**Date:** 2026-12-09

> Governs every word the Explorer shows: each label, sentence, caption, button and accessible name. Binding during engineering review. It inherits the product team's language guardrails and never relaxes them. The words file of the design guide holds the exact words of every label, sentence and accessible name under a string id. Where this guide and the words file differ on a string, the words file binds.

This guide says how the Explorer speaks. It gives each rule once, with one or two strings from the words file as examples. A builder takes every word from the words file and invents none. A builder who needs a word that the words file lacks gets it from the product team.

**How this guide cites.** A D number, such as D19, is one of the owner's decisions in Appendix A of the Explorer's requirements document. "Open question 16" is question 16 in section 11 of that document. "Design call 1" is row 1 of the design guide's table "The product team's calls". A string id, such as X30 or TL2, names a string of the words file. P1 to P15 and B1 to B35 are the design guide's page types and behaviors.

**Standing.** The owner's brief and the owner's decisions set the voice and the terms. The product team wrote every string that the brief does not give in the design step that ended on 2026-12-09. It set the words file's own rules in the same step. The owner kept those strings and those rules at the review of the canvas on 2026-12-11 (design call 65, D57), and changed one string, RL2. A rule below names the owner's decision where one stands behind it. The examples come from the owner's instance as read on 2026-12-08, unless a line marks a value as a sample.

## Voice

The Explorer sounds plain, exact and quiet. It says what the graph holds, what each thing is called and what joins it to the rest.

Three readers hear it. The owner reads their own instance as a second brain and wants plain language, though technical (D17). A teammate checks a build on their own instance, or reads the owner's instance as an admin (D16, D52). An instance's owner who is not a developer is a guess that the owner kept as a test (D20): "would someone who has never met the terms get through each step?"

- **Plain first, technical one step away.** The owner's brief sets the rule: "Plain language first; technical detail one step away." D19 keeps it for both main user profiles. Where it is silent, the second-brain reader's need wins. A page leads with names, descriptions and plain sentences. The stored record waits one step away in "Advanced", which opens with X196: "Advanced. This is the node as the graph stores it. This tab only reads."
- **Exact.** A label uses the brief's term or the owner's storage term and never a near synonym. A count carries its noun. Text read from the graph shows as stored.
- **Facts first, and the reader judges.** A sentence states what the graph holds and stops. X97 says of a concept outside the concept **word**: "The concept **{concept}** is outside the concept **word**. The JSON Schema of the concept **word** does not check its elements. The Explorer cannot change this." It names no fault and no fix (design call 63, unconfirmed). In "Advanced" no sentence judges a difference between two places (B21).
- **Quiet.** No praise, no alarm and no exclamation mark. The Explorer reports no success, because it changes nothing (D3).
- **The Explorer is the actor of its own work.** "The Explorer could not read the graph." (X30). Where another part of the instance failed, the sentence names that part: "Neo4j did not answer." (X31).
- **It addresses no one, with named exceptions.** Its sentences speak of the graph, its nodes and the Explorer, and no string says "we", "our" or "us". The fixed strings that say "you" each speak of the reader's own role, place or next step. The role: X2 "Your instance" and X3 "You are an admin here". The place: X12 "Where you are" (the trail's accessible name), X20 "You are here" and X67. The sign-in: X23, X24, X25, X27 and X29. What the reader can do: X6, X15, X62 "You cannot choose these yet." and X105. Where a person changes the graph: X7, X108, L16 and L17, as in X7 "The Explorer only reads. It changes nothing in the graph. You change your graph on the product's other pages, or an agent does." The account menu's own entry "Your pins" keeps the product's spelling (B1).

Traces to: The Owner Who Is Not a Developer, step 1 (First opening); The Owner Organizing Their Graph, step 1 (First opening); D19.

## Language rules

These rules bind the Explorer's own words: every string of the words file and every string that a later change adds. Text read from the graph follows its own rule, at the end of this section.

### The six base rules

1. **No filler.** A string states a fact, names a control or says what to do. X56 reads "Type two or more characters."
2. **No superlatives and no praise.** Nothing is "seamless" or "effortless". A mark states a result and grades nothing.
3. **No term without its explanation.** Every term of the brief that stands in a label has a sentence in the terms panel. The labels listed under "The terms and how the Explorer explains them" also carry a hint. In the first version, which builds no terms panel and no hint (PRD D58), the kind line and the sentence under each title carry this rule.
4. **Active voice, with a named actor.** "The Explorer could not check who is signed in." (X212). A string that holds "is", "are" or "was" followed by "by" needs a second reading, because that shape signals the passive. The three marks and "Not set" are fixed terms, so this rule leaves them alone. A state label with no verb may stand: "Built", "Never built", "Copied".
5. **Short sentences.** One fact to a sentence where the fact is new to the reader. RS4 takes three sentences: "This word is saved in the graph. The Explorer's prepared copy of it is missing, so its details cannot be shown or checked here. That does not mean the word is wrong." (PRD D59, ADR `tapestry-explorer-finish/0006`)
6. **Specific over vague.** A string gives the number and the name. X38: "The checks did not finish. {m} of {n} elements have no mark."

### The guardrails, as they apply to the Explorer

- No em dash and no en dash anywhere. A range takes "to": "{a} to {b} of {n}" (X72), as in "1 to 25 of 29,320". No exclamation mark, no emoji and no gendered pronoun.
- No sentence of the shape "X, not Y" or "not X but Y", no declarative-negative, no contrast scaffolding, no hedged opener, no stacked hedges and no false intimacy.
- No passive deflection. A failure names what failed and who did not answer: "Neo4j did not answer, so the Explorer cannot say what this place holds." (X47).
- Tell the reader what happened to what they see: "The Explorer could not read the next rows. The rows below are the last ones it read." (X35).

### The words file's own rules

**The brief's terms, exactly.** Labels use the terms of the owner's brief exactly: Node, Relationship, Word, Concept, element, set, superset, property, core nodes, concept header, JSON Schema, Validation node, Graph, tapestry, brain, and Tier 1, Tier 2 and Tier 3 with "generic", "schema-driven" and "custom". The brief says: "Use the terms above exactly in labels, and plain language everywhere else." The style guide of Second Brain bars some of these terms on that product's pages. That ban stays with Second Brain, and the Explorer uses the terms (design call 32, open question 9).

**The owner's storage terms, exactly.** Labels and sentences write tapestryValue, Tapestry LMDB, tapestryKey, json tag node and Tapestry JSON as given. The owner named the three places that hold a word's JSON for "Advanced" to show: the json tag node, tapestryValue and the Tapestry JSON (D37). The Tapestry JSON sits in the Tapestry LMDB under the node's tapestryKey (RA9). The places stand on the tab "Stored JSON" of "Advanced", beside the tab "Neo4j properties" (X198), and its cards carry the same names (X205). "json tag node" always carries the word "node". No string calls one of the three places a "copy", a "built copy", a "cache" or a "blob". "Copy" is a button only: "Copy key" and "Copy link". No string uses "copy" as a noun.

**Plain language everywhere else.** The six base rules hold. The kind lines K21 to K24 keep the clause "which is not a word".

**Key, field, property, section.** "Key" always says whose key it is. "tapestryKey" is a node's key, "Public key" names an author or a signed-in reader, and "Concept key" names a concept's section in a word's JSON. "Field" is a name in a word's JSON. "Property" is the property node. "Section" is a named block at the top of a word's JSON. No string uses "part" for anything inside a word's JSON. The block title "Part of the concept **{concept}**" (X146) uses "part" for a node's place in a concept, which is another sense.

**A concept's name against a term.** Set, superset, property, relationship, graph, concept header, json schema and tapestry are terms. Each is also the name of a concept on the owner's instance. A concept's name is semibold and follows "the concept": "the concept **set**". A term is plain: "a set". No sentence makes a possessive from a concept's name. It reads "the JSON Schema of the concept **dog**". Kind lines, column headings and the head of the list panel keep the short form "of **dog**". A name from the graph is the link where the reader can open it. A sentence that the Explorer builds names a JSON Schema node "the JSON Schema of the concept **{concept}**", and a page that shows the node uses its real name.

**Two names for one node.** The Core nodes table names a concept's validation node by its role, "JSON Schema". A word's page lists its checks under "Validation nodes". In the Main picture the node's caption reads "JSON Schema · validation node" (X183). The Core nodes table uses the eight role names of T10 as written.

**Capitals.** The Explorer's own words take sentence case, and a term is lower case inside a sentence. JSON Schema, Tier 1, Tier 2, Tier 3, Neo4j, Tapestry JSON and Tapestry LMDB keep their capitals. tapestryKey and tapestryValue keep their spelling. The account menu's own entries keep the product's spelling (B1).

**Counts, totals, dates and numbers.** A count carries its noun: "98 concepts", "1 element". The counts of one are W6: "1 set" · "1 property" · "1 element". A table of one page shows its count with its noun on the total line, as in "3 concepts" (L20) on the Concepts table of the tapestry physics. A page of a total reads X72. A filtered total reads X73, as in "12 of 98 concepts", and a filtered total over 25 reads X74. Thousands take a comma: "29,320". No string uses a slash form, and no dash stands between numbers. A date reads "8 Dec 2026, 20:14 UTC", here from a sample change entry. Inside a sentence the day alone reads "16 Nov 2026". All times are UTC, which the owner kept (design call 34). A raw timestamp in "Advanced" shows the stored number and the readable date beside it. No string gives a character count or speaks of versions of the Explorer.

**Nothing there.** A field with no value shows "Not set" (X83). A list with no rows shows its own words (see "Empty states" below). A node with no name of its own shows a worked-out name with the caption "no name of its own" (X84), as in "json tag node of Rover". "You are here" (X20) marks the current row of the list panel only.

**Failures.** A failure has a title, one sentence on what happened and one on what to do. It sits in the part that failed, and the rest of the page stays readable. A failure panel offers "Try again" (X33). A mark that has not arrived never reads "Could not be checked". Dark shows the same states with the same words.

**Text read from the graph, shown as stored.** The rules above bind the Explorer's own words only. Names, descriptions and field values show as the graph stores them. So do a stored label, a relationship type and a word type. The Explorer sets five kinds of text in mono: a key, a stored label, a relationship type as stored, a field path and stored JSON. A stored label pairs with a plain meaning in the Explorer's own words: "{label} · {meaning} · {count}" (X170), where NostrEventTag means "tag nodes" (B27). A relationship type gets a plain sentence only where a simple rule gives a true one (D46), as in RT4: "{node} is directly in {set}." Any other type shows no sentence.

## The terms and how the Explorer explains them

The terms table lives in the words file under T ids: T1 to T53, the four lines T2a to T2d, and T-none. This guide does not repeat it. Each row gives the term, its sentence and an example from the owner's instance. Each sentence agrees with the owner's answers (D29 to D46).

The Explorer explains a term in up to three ways, listed below. The first version builds the first alone: the hint and the panel wait for a later phase (PRD D58), and the terms will then live in each instance's graph.
1. **The kind line and the sentence under the title** say on every page what the thing is (K1 to K26). The sentence comes from the terms table. On a word's page, K5 puts T2 under the title: "A node whose data is expected to be JSON."
2. **A hint.** A term with a hint is a button that shows the term with a dotted underline. Pressing it or pointing at it opens the hint, and Esc closes it. The hint holds the term's sentence, then "Example: " (X19) and the example where the row has one. The screen R3-Hint shows one hint open.
3. **The panel.** The top bar link "What the terms mean" (X4) opens the panel. It lists every row in the order T1 to T32, then T52 and T53, then T33 to T51. Its first line is X7. The screen R3-Terms shows it open.

Hints stand on these labels and no others: every column heading that is a term; "Seen from"; "Validation nodes"; the tier name in a tier line; the three marks in the filter of the Elements table; "Word types, from this word's own JSON"; "tapestryKey"; the names of the three places in "Advanced"; "Author on record"; and "In by". The name of a kind at the head of the graph picker's right pane is a plain heading with no hint (B3).

**How a term's sentence reads.** It says what the thing is in one or two short sentences of plain words: T3 "A category of words." and T5 "A named group of a concept's elements. A set can sit inside another set." A thing that is not a word says so: T37 ends with "A tag node is not a word." The panel's examples are plain text from the owner's instance, as for T18: "Rover is directly in superset for the concept of dogs." A row marked "no example" shows no "Example:" line. A term with no example on the owner's instance shows T-none, "None in this graph yet.", and so does any term that the graph in view gives no example for.

**How the Explorer tells a word.** Under T2 the panel holds a block with the title "How the Explorer tells a word" (W1). D39 gives the owner's rule: a node is a word if and only if its data is expected to be JSON. The four lines T2a to T2d state the product team's reading of that rule as the Explorer's own, as in T2c: "A tag node, a change entry, a person node and a placeholder are not words." The owner confirmed the reading on 2026-12-11 (design call 13, D57), and kept the label "Seen from" that T19 explains (design call 1). One more term carries an open point. T32 reads "Like a tapestry, with stricter rules." for Brain (D5), and no document states those rules yet (open question 46).

Traces to: The Owner Who Is Not a Developer, step 2 (Getting a feel for how it is organized); The Builder Checking the Graph, step 1 (First opening, on a fresh instance); D20. Making the newcomer's test a must-ship line is the product team's call (open question 9).

## UI copy patterns

### Button and link labels

- Words name actions where pictograms would stand. Three rules clash here. The brief asks for the design system, whose pictograms come from an icon kit. The product team's guardrail bars icon kits. The owner decides which rule gives way (design call 10, open question 57).
- A label is a verb, or a verb with its object: "Preview" (X69), "Try again" (X33), "Clear the filter" (B34), "Copy link" (X13), "Open the results page" (X213). A link that opens a page says what it opens: "Open the concept header as a word" (X99), "Back to {name}" (X197).
- A toggle names what pressing it does now: "Show list" · "Hide list" (X16), "Show all" · "Show less" (X70).
- No label names a change to the graph. The first version only reads (D3).

Traces to: The Owner Organizing Their Graph, step 3 (Seeing how it hangs together).

### Empty states

- A table with no rows has a title that says nothing is there yet. Its body says what will show and where a person adds it: "No elements yet." (X107), then X108 "The words that belong to the concept **{concept}** will show here. You add elements on the Dashboard, outside the Explorer, or an agent adds them." On 2026-12-08 the concept image on the owner's instance held no elements, and R3-EmptyConcept draws that state.
- L16 and L17 follow the same form for an empty Concepts table and an empty Nodes table. No screen draws either, and the owner kept the words (design call 85).
- Some places hold one sentence and no control: "No brains yet." (X61), "No other graphs in this instance." (X64), "This graph holds no tapestry yet." (X65), "No tapestry lists this concept." (X98) and "No element is directly in this set yet." (X109). The design guardrail asks that an empty state also say how to start. These places set that aside, which the owner confirmed on 2026-12-11 (design call 83).
- A control stands where it leads somewhere useful. "Clear the filter" stands under X80, "No {thing} here has “{text}” in its name." The not-found page carries the two links of X51.

Traces to: no path step names an empty state. The product team's design guardrail on empty states puts them in (B34).

### Reading states

- While the Explorer reads a part, a caption says what it reads and ends with "…": "Reading the concepts of this graph…" (X85), "Searching {graph}…" (X57), "Drawing the picture of {name}…" (X189).
- Where the reading state is one value or one line, words stand in the value's place and no bar shows: "Checking who is signed in…" (X21), "Checking…" in place of a mark (X104), "Working out which view to show…" (TL6). The design guardrail asks for a skeleton at least, and the owner confirmed this exception on 2026-12-11 (design call 84).
- A mark that has not arrived never reads "Could not be checked".

Traces to: D10, which put the reading states in a third design round, and round 3 drew them. No path step names them.

### Failure messages and the strip with "Try again"

- A failure panel has a title, one sentence on what happened and one on what to do, then "Try again" · "Show details" (X33). For the whole page: "The Explorer could not read the graph." (X30), "Neo4j did not answer." (X31) and "Try again. If it keeps failing, the instance's owner can check Neo4j from the Dashboard." (X32).
- A failure of one part sits in that part and names it: "The Explorer could not read {name}." (X43). {name} reads in running words with "the", as in "the tapestries that list this concept". A failure names the store that did not answer: "The Tapestry LMDB did not answer, so the Explorer cannot say what this place holds." (X46).
- A table that keeps its rows after a failed read shows a strip over them with "Try again": "The Explorer could not read the next rows. The rows below are the last ones it read." (X35). Over the Concepts table the strip reads X43, with "the counts" for {name} (B34).
- A cell keeps short words in its value's place: "Not counted" · "Not read" (X40), "No mark" (X39), "name not read" (X41).

Traces to: D10, which put the failure states in a third design round, and round 3 drew them. No path step names them.

### Marks and their reasons

- Each validation node of a word gets one of three marks (D31): "Passes", "Fails" or "Could not be checked" (W3). The word is the mark's own and never changes. The owner chose three marks. The forms "Passes" and "Fails" are the product team's (design call 18).
- Each reason is one sentence that the Explorer builds by rule from a finding (RS1 to RS11, design call 19). RS2 reads "The field {path} is missing.", with the path in mono. A real case: "The field graph.graphType is missing." A finding with no rule reads RS8, "The JSON Schema reports a finding that the Explorer has no sentence for.", with the product's own words in mono under "Show details".
- One line sits under a reason where the reader may ask what to do (RL1 to RL6). RL6 reads "The check only reads. It changes no word." Under "This word holds no JSON document." (RS9), RL3 reads "This is not a fault in the word. The Explorer had nothing it could check."
- In "Advanced" a reason names the place and never the word's building: "graphContext is missing." (RA4). A place with nothing in it reads "Could not be checked. This place holds nothing." (RA6). A fact that is no mark is text, label then value: "Holds · JSON" (RA2), "Compared · strictly equal" (RA13).

Traces to: The Builder Checking the Graph, step 3 (Tracking down what is broken); The Owner Organizing Their Graph, step 4 (Judging what an agent made); The Owner Who Is Not a Developer, step 3 (Meeting a failing mark).

### Kind lines, tier lines and captions

- A kind line opens every page: the term, a middle dot, then what the thing is or where it belongs. "Concept · a category of words" (K3). "Word · superset of **{concept}** · the set that holds every element of the concept" (K9). A node that is not a word says so: "Node · a tag node, which is not a word" (K21). The sentence under the title explains the term in plain words (design calls 31 and 64).
- A tier line names the tier with the brief's word, a middle dot, then what the page shows and why: "Tier 2, schema-driven · the fields that the JSON Schema of the concept **{concept}** names" (TL1). "Tier 1, generic · name and description, because this word fails the JSON Schema of the concept **{concept}**" (TL2). The first version uses TL1 to TL7. TL8 and TL9 wait for a Tier 3 view (open question 47). The design guide keeps these rendering tiers apart from the design system's verification tiers.
- A table carries one caption sentence under its title, in the brief's own words: "A concept is a category of words. Its elements are the words that belong to it." (CP1). A caption under a value says what the value is: "no name of its own" (X84), "Plain text. It links to no element of the concept **{concept}**." (X142), "Names a node this graph does not hold." (X144).

Traces to: The Owner Organizing Their Graph, step 3 (Seeing how it hangs together), for kind lines and captions; The Owner Organizing Their Graph, step 4 (Judging what an agent made), for tier lines.

### Accessible names

- A control whose visible word repeats on a page has an accessible name with its object: "Preview {name}" (AN1), "View the {place} of {name}" (AN8). Where a button shows words and has an accessible name, the name holds the visible words, as "Copy key" and "Copy link" do (AN7).
- A landmark, a panel, a box that scrolls and a line in a picture carry a name too, and two landmarks of one kind never share one. "Where you are" (X12) names the trail, and "Tabs of {name}" (L4) names the tabs, as in "Tabs of dog". A solid line in a picture takes the RT sentence of its type, with the names filled in and no bold.
- A link by key inside a text reads its own words and then its target's name (AN9). Where the two are equal, capitals aside, it reads its words alone.

Traces to: no path step and no decision names them. The design guide's accessibility baseline puts them in.

### No confirmation messages

The Explorer changes nothing in the graph (D3), so it has no confirmation message and no success message. After a press of "Copy key" or "Copy link" the button reads "Copied" (X14) for two seconds. When the browser refuses, a line follows the button: "Could not copy. Select the text and copy it yourself." (X15).

## Forbidden phrases

The guardrails' list holds in full, in every string of the Explorer: the LLM tics "I'd be happy to help", "Great question", "Let's dive in", "That said", "It's worth noting" and "Here's the thing"; an em dash or an en dash; declarative-negatives such as "It's not just X, it's Y"; contrast scaffolding such as "Whether you're X or Y" and "From X to Y"; hedged openers and stacked hedges; superlative inflation such as "revolutionary", "game-changing", "cutting-edge", "next-generation", "seamless" and "effortless"; false intimacy such as "We're excited to announce"; passive deflection such as "Mistakes were made"; emoji; and exclamation marks.

The Explorer adds these:

- "Something went wrong" and "An error occurred". A failure says what the Explorer could not do and who did not answer (X30, X31).
- "copy", "built copy", "cache" and "blob" for a word's JSON or a place that holds it, and "copy" as a noun at all. Name the place: the json tag node, tapestryValue or the Tapestry JSON. "json tag" never stands without "node".
- The abbreviation for a minimum viable product. Say "first version".
- "the system" as the actor. Name the actor: the Explorer, Neo4j, the Tapestry LMDB, the graph or a JSON Schema.
- "successfully" and "Oops". The Explorer reports no success, and a failure states facts.
- Any word for a change in a control label, such as "Add", "Create", "Edit", "Save", "Delete", "Connect" or "Publish". Nothing in the Explorer changes the graph (D3).
- "part" for anything inside a word's JSON. Say "field" or "section".
- "Not valid JSON". A place that holds text that is not JSON reads "Holds · text that is not JSON" (RA2).
- A possessive made from a concept's name, such as "dog's JSON Schema". Say "the JSON Schema of the concept **dog**".
- A slash form for numbers, a dash between numbers, a character count and a version of the Explorer.
- "Could not be checked" for a mark that has not arrived. Say "Checking…" (X104).
- "You are here" anywhere but the current row of the list panel.
- A sentence that judges a difference between two places in "Advanced".

## Wording calls

The product team made each wording call below. The owner reviewed the design calls they rest on with round 3 of the canvas on 2026-12-11, and kept every one but call 20, whose line RL2 changed (D57). The last column names the open question a call answered. The owner was not asked about two rows: the line on whether anything is lost, which open question 60 holds, and the form of a link in text. A call that changes takes its strings with it.

| The call | Strings | What the owner could choose in its place | Design call | Open question |
|---|---|---|---|---|
| The switch reads "Seen from" where the brief says "embedded in" and "switch the embedding". | X124, X125, T19, W2 and every string that says "seen from" | "Embedded in", or "Seen as" | 1 | 16 |
| The Concepts table says "Sits under", "Under …" and "Outside the concept **word**". "subset of" stands in the hint T16. | X86 to X92 | "Subset of" in the table | 2 | 17 |
| How the Explorer tells a word, stated as the Explorer's own reading. | W1, T2a to T2d | another rule from the owner | 13 | 21 |
| The marks read "Passes", "Fails" and "Could not be checked". The brief says "marked pass or fail". | W3, X103 and every mark | other words, such as "Pass" and "Fail" | 18 | none |
| Every reason is a sentence built by rule, RS8 serves a finding with no rule, and two reasons have a second form. | RS1 to RS11; RS6 and RS7 | the product's own words for every finding; one form for each reason | 19, 81 | none |
| RL1 names the Dashboard, where an instance's owner builds words. RL2 names the older JSON Schema of the concept **word** and the remedy, where the Explorer can tell that the cause holds, and RL6 serves where it cannot. The owner changed RL2 on 2026-12-11 (D57). | RL1, RL2, RL6 | no cause and no remedy, as the screens drew it | 20 | 23 |
| Two lines under "Could not be checked" are the design's own, and every reason of a fail carries a line. | RL4, RL5; RL6 | other words, or one line for all three cases; no line, or a line that says where a person changes a word | 66, 80 | none |
| No line says whether anything is lost. The path of The Owner Who Is Not a Developer, step 3 (Meeting a failing mark), expects a plain statement of it. | RL1 to RL6 | "Nothing is lost." under each reason where it holds | none | 60 |
| What a stored place holds reads as plain text. | RA2 | a pill | 22 | none |
| "Advanced" judges each place alone, and a place that holds nothing reads "Could not be checked" there. | RA1, RA5, RA6 | judge the places together, or set one place aside | 55 | 31 |
| The author shows as "Author on record", with its caption under every value. | X199, X201, X202 | another label; the caption only where an author is on record | 60, 96 | none |
| A person node shows no name. | NW7, W7 | a name the graph holds for that public key | 61 | 33 |
| A page opens with a kind line, a title and one sentence, and a node that is not a word reads "Node · a tag node, which is not a word". | K1 to K26; K21 to K24 | the head of the sibling pages: a kicker, a bold title and a lede; the kind alone, as in "Node · a tag node" | 31, 64 | none |
| The sentence on a concept outside the concept **word** states a consequence and leaves the judgment to the reader. | X97 | a warning, or the fix named | 63 | none |
| A word that fails, or that the Explorer could not check, points to "Advanced" for the rest. | X128 | the fields the word holds at Tier 2, with the faults marked | 8 | none |
| A word's Relationships tab leaves out its HAS_TAG and AUTHORS rows. | X139, X140 | a last group that opens closed | 45 | 28 |
| A note names the fields that have no property node. | X119 | list and count every field the JSON Schema names | 15 | 22 |
| The Elements table has a column of marks, a concept's Relationships table gains "Listed by", and a tapestry's Nodes table gains "In by". | X102, X103; X112, X113; X173, X174 | the marks on each word's page only; leave either column out | 3, 46, 43 | none |
| A node that a tapestry lists and the graph does not hold stays a row. | X175, X176 | leave the row out and say how many are missing | 44 | none |
| A link that leaves a tapestry widens the graph in view, and one line says so. | X67, X68, X241 | stay inside the tapestry, or show the link as plain text | 40 | 25 |
| Inside a tapestry the preview of a join says whether the tapestry's own list names each relationship. | X187 | follow the tapestry's own list only | 41 | 26 |
| The picker lists no names for the kinds a reader cannot choose. | X62, X63 | the names as plain text | 6 | none |
| The top bar gains the page's name, the instance's web address, a role line and the link to the terms panel. | X1 to X4 | the wordmark and the account menu only | 25 | 8 |
| The account menu gains "Explorer", and "Searching as" changes nothing in the Explorer. | B1, X6 | another place in the menu or another way in; a choice that changes what the Explorer lists | 26, 27 | 6 |
| The refusal names the reader by a cut sample key on the canvas and by the account's name in the product. | X23, X24 | a sample account name on the canvas | 68 | none |
| Words stand where pictograms would stand. | X69, X78, X180, X194, X207 and the account menu on the canvas | the design system's icon kit | 10 | 57 |
| Dates are in UTC. | the dates of the words file's section 2.8 | the reader's local time | 34 | none |
| The terms that the Second Brain style guide bars stay in use here. | the brief's terms | bar them here too, with plain words in their place | 32 | 9 |
| Some places with nothing to show hold one sentence and no control, and some reading states are words with no bar. | X61, X64, X65, X98, X109; X21, X104, TL6, X145, X210 | a second sentence and a control in each; a skeleton bar in each | 83, 84 | none |
| Eleven accessible names are the design's own. | L4 to L8, L10, L11, L13, L14, L24, L25 | other words for any of them | 65, 92 | none |
| An empty Concepts table and an empty Nodes table say what will show and where a person adds it. | L16, L17 | other words, or a screen that draws each | 85 | none |
| Six strings name the canvas's caption under a cut stored text, the row of a concept whose sets no read gives, the counts of one page, an empty table on a word's Relationships tab, a label button with no count and Neo4j's own id. | L18 to L23 | other words; a tapestry's label button with X170 and its count | 92 | none |
| The sheets and the trail screen carry words of their own. | X213 to X240, L2, L3 | other words for any of them | 76 | none |
| The trail cuts a step's name longer than 32 characters in the middle, and a concept header opened as a word reads its concept's name twice, as in "tag › Core nodes › tag". | the steps of the trail (B13) | a cut at the end of the name; another last step, such as its role | 91, 95 | 59 |
| A link in text reads its own words and then its target's name. | AN9 | the target's name alone | none | none |
| The Explorer keeps a caption for a link whose target sits outside the source concept, and no screen draws it. | X143 | a screen that draws it, or no such caption | 94 | none |
| The product team set the words of every string that the brief does not give. | L1 to L15 and every other string | other words for any string | 65 | none |
