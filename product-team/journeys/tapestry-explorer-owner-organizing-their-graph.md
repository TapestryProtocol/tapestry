# Journey: The Owner Organizing Their Graph

**Slug:** tapestry-explorer-owner-organizing-their-graph
**Persona:** `product-team/personas/tapestry-explorer-owner-organizing-their-graph.md`
**Date:** 2026-12-08

From a first look at their own graph to keeping a changing subject in order. They already run the instance and are signed in, so the first visit needs no new account. A person who is neither an instance's owner nor one of its admins cannot open the Explorer (decision 2). What has to work on the first visit is recognition. In this document "the owner" is the person who asked for the Explorer, and "they" is this profile.

## Steps

### 1. First opening (the first visit)
- **Trigger:** The Explorer appears as a new entry in the account menu of their own instance.
- **Action:** They open it with no particular question.
- **Expected experience:** They recognize what they see: their own concepts, by name and in plain words. Nothing asks for a query. Nothing shows JSON.
- **Emotional state:** Recognition. "This is what I have."

### 2. Finding something half remembered
- **Trigger:** In the middle of other work a question comes up: "Where did I put that?"
- **Action:** They type the term they remember, or scan a list for it.
- **Expected experience:** The thing, a concept or a word (a word is a node that carries a JSON document), turns up from a term in its name or its description. They learn what it is and where it sits.
- **Emotional state:** Relief.

### 3. Seeing how it hangs together
- **Trigger:** They have found the thing and want its surroundings, or they want to look over a whole subject.
- **Action:** They follow it to its concept, its sets, its neighbouring elements and the concepts it draws its values from.
- **Expected experience:** Each move reads in plain words. They know the route they took and can go back along it. After a search, the route starts from where the thing sits. When a word belongs to several concepts, they can see it from each. They can also take in a concept and its surroundings at one glance.
- **Emotional state:** Oriented.

### 4. Judging what an agent made
- **Trigger:** An agent or a tool has worked in the graph while they did something else, or a word looks wrong.
- **Action:** They open the things the agent made or changed, and the reason for any failing mark.
- **Expected experience:** They judge the work without reading JSON. Each word reads as a thing with named parts. A failing word says in plain words what fails and against which check. Technical detail is one step away. They fix the word themselves, or send a teammate a link that opens the same place.
- **Emotional state:** In charge.

### 5. Looking at one subject
- **Trigger:** They are working on one subject and want only its part of the graph.
- **Action:** They narrow the Explorer to one tapestry.
- **Expected experience:** Everything in front of them narrows with it: that tapestry's concepts, their sets and properties, and every element of those concepts. The counts follow.
- **Emotional state:** Unhurried. The rest of the graph is out of the way.

### 6. Placing or moving an idea
- **Trigger:** A new idea needs a place, or an idea that landed in one concept, a stub for example, now belongs in another.
- **Action:** They place it or move it.
- **Expected experience:** The idea is in its new place, and what pointed at it still finds it.
- **Emotional state:** In flow.

### 7. The first place they look
- **Trigger:** Any question about the graph, and any change to its shape.
- **Action:** They open the Explorer first, where today they try four places.
- **Expected experience:** One place answers it. A link they kept opens the same place, with the route they took.
- **Emotional state:** At home.

## Friction points

- **Step 6 is outside the first version.** The owner's real case is about managing changes to a tapestry's structure. A moving idea is the owner's example. The first version reads the graph and edits one word's stored JSON (decision 4). Until the second phase a move happens outside the Explorer: on today's pages, which publish, or through the graph operations (the product's ways to change the graph with no screen), which publish nothing. Operations exist that add a word to a concept, take it out of one, and move it between a concept's sets. No screen calls them. Scope takes this to the owner first. "What pointed at it still finds it" is the product team's reading of the owner's link idea, and the owner has not confirmed it.
- **Step 2 needs a way to find by a word.** Which product owns search is undecided (the discovery brief's open question 14). Without it they go back to asking an agent. As drawn on the design canvas, every word reached by search carries a failing mark (the draft product document's open question 24).
- **Step 4 needs a way to reach what changed.** The owner's brief asks for none, and the owner confirmed "What an agent made" as a reason to look. The graph already keeps an entry for each change made through the graph operations, and no screen shows them. Scope decides whether the first version does.
- **A failing word loses its named parts.** The owner's brief lays a word out by its schema only when the word passes it. A word that fails shows a name and a description, and its faulty part is visible only as JSON. At step 4 a failing word keeps its plain reasons, as drawn, and loses its named parts. The only fix in the first version is a JSON edit, which this person wants out of the way.
- **Recognition at step 1.** The first list also holds the concepts Tapestry installs and other authors' words, unmarked (decision 3). They may read another author's word as their own, or as an agent's (open question 9).
- **Several routes to one thing.** The owner raised this and asked the team to "try not to get tripped up by all these options". Three cases of the route shown on screen are undrawn and go to a design round (decision 9). The owner has not thought through jumping from one route to another.
- **A link opens only for an instance's owner or an admin.** A link sent to anyone else opens a refusal. Showing and teaching go to a separate public page, designed later. Nothing decided says where they happen until then.
- **Step 5 needs a tapestry in the graph.** The first version cannot make one or change its members (decision 4). A tapestry that exists only as a signed record does not appear (open question 10).
