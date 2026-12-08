# Journey: The Owner Who Is Not a Developer

**Slug:** tapestry-explorer-owner-not-a-developer
**Persona:** `product-team/personas/tapestry-explorer-owner-not-a-developer.md`
**Date:** 2026-12-08

A short path. Nobody has observed this person, so every step is a guess except where it carries the owner's statement of what they need. They own the instance and are signed in, so the first visit needs no new account. A person who is neither an instance's owner nor one of its admins cannot open the Explorer (decision 2). In this document "the owner" is the person who asked for the Explorer, and "they" is this profile.

## Steps

### 1. First opening (the first visit)
- **Trigger:** Their instance exists. Someone else, or an agent, set it up, and it already holds things they and their agents put in.
- **Action:** They open the Explorer to see what is there.
- **Expected experience:** Names and descriptions in plain words. They start reading without knowing one term of the model.
- **Emotional state:** Wary, then reassured.

### 2. Getting a feel for how it is organized
- **Trigger:** A name they recognize.
- **Action:** They open it and follow what it is connected to.
- **Expected experience:** In the owner's words, they "get an intuitive feel for its conceptualization". A label that uses one of the model's terms makes sense to someone who has never met the term. They never see JSON and never write a query.
- **Emotional state:** Curious.

### 3. Meeting a failing mark
- **Trigger:** They open a word (a node that carries a JSON document), and it carries a mark that says it fails a check.
- **Action:** They read what the mark says.
- **Expected experience:** A plain statement of what is wrong and whether anything is lost. Nobody asks them to fix it. The technical detail stays out of their way.
- **Emotional state:** Unbothered if the statement is plain. Anxious if it is not.

### 4. Changing the shape
- **Trigger:** Something sits in the wrong place.
- **Action:** They move it.
- **Expected experience:** In the owner's words, they change the structure "quickly and efficiently without the need to think about anything other than the data itself".
- **Emotional state:** Capable.

### 5. Coming back
- **Trigger:** A question of their own about something in their second brain.
- **Action:** They return and look for it by a term they remember.
- **Expected experience:** The thing turns up from a term in its name or its description. They learn what it is and where it sits.
- **Emotional state:** At ease.

## Friction points

- **Most of this is a guess.** No such person has been observed. One session with a real one replaces the guesses.
- **Step 4 is outside the first version.** Changing the structure waits for the second phase (decision 4). Until then a move happens outside the Explorer, on today's pages or through the graph operations, which have no screen. Scope takes this to the owner first.
- **Labels.** The owner's brief asks for the model's exact terms in labels. The Second Brain style guide bans several of those terms from anything its reader sees. The discovery brief's open question 5 holds this for Experience Design.
- **A failing mark on everything they search for.** As drawn on the design canvas, every word reached by search carries one (the draft product document's open question 24).
- **Their own things sit among Tapestry's.** The first list holds every concept, unmarked (decision 3). On a new instance the concepts Tapestry installs are the whole list, and their names are the model's terms.
- **An edit within reach.** They own their instance, so the first version's edit of a word's stored JSON is open to them. They cannot judge whether the JSON is right.
- **A failing mark with no next step.** Step 3 tells them something is wrong. Nothing in the decisions says what a person who cannot repair it does next.
