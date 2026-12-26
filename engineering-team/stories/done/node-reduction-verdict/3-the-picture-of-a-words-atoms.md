# Story 3: The picture of a word's Atoms, seen from one concept

**Status:** Done
**Approved:** David, 2026-12-23: "Approve the story"
**Created:** 2026-12-23
**Type:** Feature

**Epic:** `node-reduction-verdict` (#3), `engineering-team/epics/node-reduction-verdict.md`
**Book:** `engineering-team/audits/node-reduction-verdict/book.md` (acceptance frame, last bullet, added with this story)
**Loom:** none. The owner decides whether to file one.
**Builds on:** `node-reduction-verdict` #2, which creates a word's Atoms, and `concept-graphical-view` #1, whose arrangement and node styles this picture keeps.
**Reversed in part by:** `node-reduction-verdict` #5 (2026-12-25), which puts "Create its Atoms…" on this tab. It takes back the first line of "Out of scope" and the last sentence of AC8. The text below stays as approved.
**Mockup:** [Node reduction atom tree](https://claude.ai/artifact/L8JbLKtUbtpdtAEwChgt9w) (private to the owner)

A string marked *(new words)* binds: the owner approves it with the story.

## Background

Story 2 gives a word its Atoms, and the tab "Node reduction" says so in words. Nothing draws them. The owner asked for the picture on 2026-12-22 and saw a mockup. On 2026-12-23 he said "Yes, let's build it" and settled where it goes:

> "Any given word can potentially have multiple atomizations, […] one for each concept of which the word is an element. And so I think it would make sense to put this graphical view of the atomization when you're looking at a word embedded inside a particular concept view. That way there's no ambiguity over the nature of the atomization, and also we avoid having a view that is overly crowded due to atomizations from multiple concepts."

A word's page already names the concept it is seen through: the switch "Seen from". This picture follows it.

**How the graph holds it.** A word's Atoms are made once, for all its concepts together. Each Atom points to one property node, and that node stands in a concept's property tree. So one concept's atomization is the Atoms whose property nodes are in its tree.

**Settled earlier by the owner**

- The picture is the concept's Graphical View without the word's sibling elements, and without the sets the word isn't in. The Atoms, "whether already existing or only proposed", are "a tree off to the left" that matches the property tree (2026-12-22).
- The primary property gets no Atom. The Atoms hang straight from the word (2026-12-22).
- `word.wordTypes` and `word.coreMemberOf` get no Atom, since the graph rebuilds them (2026-12-21).
- Property nodes are rectangles. A superset is round and slightly bigger than a set, both almost white (2026-12-21).
- What an Atom for a list looks like is open.

**The first real word.** "Holland Lop, from 81b2ba84" on david.tapestry.ninja has had nine Atoms since 2026-12-23. By its fields, six belong to *external source* and three to *word*. Of *word*'s six properties, three have no Atom: `description` is not filled, and the other two come from the graph.

**What an instance will show.** On david.tapestry.ninja about 38 of 3,041 words could be reduced on 2026-12-22, and one has its Atoms. So nearly every picture will be of proposed Atoms, many with fields that can't have one yet. No other instance has the concepts and relationship types Atoms need, so there every Atom is a proposed one.

**What it needs from the server.** Today no read says which property node and value each Atom has, or which Atoms a word would get. So this needs one new read, which changes nothing. The ADR settles its shape.

## User-facing description

As the owner or an admin looking at a word through one of its concepts, I want to see its Atoms drawn beside that concept's property tree, so that I can see at a glance what each piece of its data is, which property it fills and what is missing.

## Acceptance criteria

- [x] **AC1. The tab.** A word's page has a third tab, "Graphical View", after "Relationships", with an address of its own that keeps `?from=`. The other tabs do not change. A node that is no word, such as an Atom, does not get it.

- [x] **AC2. One concept at a time.** The picture is of the concept named in "Seen from", and choosing another there draws that one's. An Atom is drawn only for the concept whose property tree holds its property node. When Atoms of the word are left out for this, a line over the picture says how many and which concepts hold them: "{n} of its {m} Atoms belong to **{concept}**. The others belong to **{concepts}**." *(new words)*

- [x] **AC3. The frame.** The concept header, its superset, its JSON Schema node and its property tree stand as in that concept's Graphical View. Below the superset stand only the sets on the way down to the word, each once, and then the word. No sibling of the word is drawn.

- [x] **AC4. The Atoms.** They run left from the word, each in the same place as its property in the tree above. An Atom of an object has its own Atoms further left. Each Atom has a line to its property node, `IS_AN_ATOM_OF`, and one to its value, `HAS_TAPESTRY_VALUE`, which is a node of its own with the start of its text. Two Atoms with one value share its node.

- [x] **AC5. Proposed Atoms.** For a word with no Atoms, each field that could have one shows a dashed Atom and a dashed value: the ones "Create its Atoms" would make, when the word can be reduced. A line says "It has no Atoms yet. The dashed ones are proposed." *(new words)* When the word can't be reduced it says "It can't be reduced yet. The dashed Atoms are the ones it could have." *(new words)*, with a link to "Node reduction", which says why.

- [x] **AC6. No Atom.** A property of this concept with no Atom keeps an empty place that says why: "not filled", "from the graph", "a list", "can't be a value node" or "no Atom" *(new words)*. A field of the word with no property node stands below the others and says "no property node" *(new words)*.

- [x] **AC7. When they differ.** When the word was edited after its Atoms were made, the picture draws the Atoms as they are, never proposed ones beside them. An Atom whose value is not the word's says "differs" *(new words)*, a field added since says "no Atom", and a line says "Its Atoms no longer match its data." *(new words)*, with the link to "Node reduction".

- [x] **AC8. Using it.** Nodes drag, "Put back" returns them, and zoom, "Fit all" and the key work as on a concept's Graphical View. Pressing an Atom lights it and its property node together, and the preview panel shows its field and its whole value. On a phone it opens at a readable size on the word and its Atoms. While it reads, and when a read fails, it says so, and a failed read offers "Try again". A concept with no property tree says "The concept **{concept}** has no property tree, so it holds none of this word's Atoms." *(new words)* Nothing in the tab changes the graph.

## Concepts touched

Read only. Each handle takes the instance's assistant key, resolved at runtime.

- `39998:<SBA>:atom`, `39998:<SBA>:tapestry-value`: the Atoms and value nodes drawn. On david.tapestry.ninja alone today.
- `39998:<SBA>:property`, `39998:<SBA>:primary-property`, `39998:<SBA>:json-schema`, `39998:<SBA>:superset`, `39998:<SBA>:set`: the frame, by the roles the reads give.

## Out of scope

- **Creating Atoms from this tab.** "Create its Atoms…" stays on "Node reduction" alone.
- **Names for Atoms in the Explorer's lists, and a page for a value node.** ADR 0002 left both to this story. They touch other pages and other reads, so they become story 4 (question 3 below).
- **What an Atom for a list looks like.** The picture only marks the place.
- **The wrong sentence on the Elements tab of *tapestry value*,** which calls value nodes words. Story 4 can take it.
- **All of a word's concepts in one picture.** The owner ruled it out.
- **Putting the concepts and relationship types Atoms need on another instance.**
- **A concept's own Graphical View,** and the tab "Pictures".

## Open questions

None. Each had a pick, and the owner's approval of 2026-12-23 took all three. The message he answered named them, and the new words.

1. **Is a value a node of its own, or text under its Atom?** The mockup had text. *Pick: a node.* The graph now holds one for each value, and two Atoms that share a value would show it.
2. **Does a word that can't be reduced get a picture of proposed Atoms?** *Pick: yes, for each field that could have one.* Otherwise the tab would be empty for nearly every word.
3. **Do names for Atoms in lists, and a page for a value node, wait for story 4?** *Pick: yes.* The picture can be tried sooner, and it names each Atom by its field.

## Linked artifacts
- ADR: `engineering-team/decisions/done/node-reduction-verdict/0003-one-read-places-a-words-atoms.md`
- Test plan: `engineering-team/stories/done/node-reduction-verdict/3-the-picture-of-a-words-atoms.test-plan.md`
- Review: `engineering-team/reviews/done/node-reduction-verdict/3-the-picture-of-a-words-atoms.md`
