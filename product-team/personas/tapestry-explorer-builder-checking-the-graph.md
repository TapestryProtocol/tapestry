# Persona: The Builder Checking the Graph

**Slug:** tapestry-explorer-builder-checking-the-graph
**Priority:** Primary (the owner's first audience)
**Date:** 2026-12-08

In this document "the owner" is the person who asked for the Explorer, and "they" is this profile.

## Who they are

A developer who builds on Tapestry and runs an instance of their own. They make concepts and words (a word is a node that carries a JSON document) through the product's screens, through agents and through command-line tools. Then they need to see what the graph now holds. They know the model's terms (concept, set, property, element, validation node) or are learning them from the concepts Tapestry installs. They use the Explorer as an instrument: they arrive with one check in mind and leave when it is answered. Some of them are also admins on the owner's instance. There the graph is someone else's, and they have no memory of what it holds.

The evidence is the owner's view of the team, given on 2026-12-08. The owner ticked all three uses on a list the product team wrote: "Checking their own work", "Finding what's broken" and "Learning the model". Nobody has asked the teammates themselves. The owner is this person too while building.

## What they want

To confirm in one short visit that the graph holds exactly what they just built, and to find the reason when it does not.

## Their core loop

Build or import something → open the Explorer and find it → read whether it is whole and valid → follow a failing part to its cause → fix it, in the Explorer when the fix is a word's stored JSON and with their own tools otherwise → come back and see the check pass. Each pass teaches them more of the model, so the next thing they build fails fewer checks.

## What they won't tolerate

The product team inferred these from the owner's view of the team and from the owner's decisions. No teammate has confirmed them.

- **Numbers that do not add up.** A count that differs from the rows it stands for sends them back to their own tools, and they stay there.
- **Anything left out without a word.** A list that stops short, or that hides the concepts Tapestry installs, makes every other list suspect.
- **A verdict with no reason.** "Fails" must come with which check failed and why.
- **Technical detail more than one step away.** The raw properties, the word's key (the identifier every node carries) and the stored copies of its JSON are what they came for on a bad day.
- **A thing they cannot match to their tool's report.** The key a tool printed must be the key they see.
- **Changing someone else's word by accident.** As an admin in the owner's graph they expect to know what an edit will touch before they make it.

## Notes

- The owner's brief names this audience first: "First my team, who are developers."
- Two profiles are Primary. The owner's rule holds for both: "Plain language first; technical detail one step away." The owner decided on 2026-12-08 that where the rule is silent, the second-brain reader's need wins over this profile's in the first version.
- A second situation is folded into this profile: the admin in the owner's graph. It is the same person, with no memory of that graph, arriving by a link, able to edit another person's words.
- Today's workaround, inferred in the discovery brief: they move between the Tapestries pages, where a word is JSON, and the Concepts and Nodes pages, where it has named fields. They also work through command-line tools of their own and through agents.
- The owner decided on 2026-12-08 that agents keep to the graph operations, which change the graph with no screen. An agent that holds an admin account is not a reader of the Explorer's pages. That settles the discovery brief's open question 3.
- Asked on 2026-12-08 whether any person besides the team is an admin on someone's instance, the owner answered "Not yet, but soon". No profile covers that person yet.
- The first version runs on a person's own instance (decision 13 of the discovery brief).
- Their pain today is not known at first hand. A short conversation with one teammate before Experience Design would replace the owner's view with their own.
