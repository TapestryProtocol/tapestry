# Story 136: a property names the format of its enumerated values

**Status:** Approved
**Created:** 2026-12-28
**Type:** Feature
**Loom:** no task of its own, and no earlier decision on a readable format (searched 2026-12-28). Nearby: P-8 (horizontal integration) and A10.81/P-209 (firmware's five enumerated fields), which stage 4 of the design touches and this story does not.
**Builds on:** `graph-operations-first-slice` #19 (enumerate and the rule `enumerated-value-allowed`) and #123 (that rule reads firmware's older links). Stage 1 of four in the approved design, [2026-12-28-enumerates-allowlist-design.md](../../../docs/superpowers/specs/2026-12-28-enumerates-allowlist-design.md).

## Background

An `ENUMERATES` relationship from *rabbit breed* to a rabbit's `breed` makes the breeds the allowed values of that field. Today each value has to be `tapestry:<tapestryKey>`. On staging and on david, Clover's breed is `holland-lop` and Thumper's is `dutch`, so both are reported as not fitting *rabbit*, though each names a real breed.

The owner wants the tapestryKey to stay the default, because every element is sure to have one. A readable value may replace it only where the property says so, and only when the source concept makes that field required and unique. Story 19 left values by slug out, for a later story to add. This is that story.

## User-facing description

As the owner, or an admin agent working for them, I want a property to say that its values are written in a readable form, such as `holland-lop`, so that people can read the data and a mistyped value is still caught.

## Acceptance criteria

- [ ] **AC1: A property can name a readable format.** Given a property of one of this instance's own concepts, when the owner or an admin links it to a source with `graph enumerate` and names a field of the source, such as `rabbitBreed.slug`, then the property records that format, and reading the property or its concept shows it. Calling it again on a linked property changes the format, or takes it back to the tapestryKey, and records the change. The same call twice changes nothing the second time. A call that names no format leaves an existing format as it is. `graph unenumerate` removes the format with the link. A property with no format behaves exactly as it does today.
- [ ] **AC2: Values are checked in that format.** With *rabbit*'s `breed` set to `rabbitBreed.slug`, Clover (`holland-lop`) and Thumper (`dutch`) fit *rabbit*. Creating or changing a rabbit accepts `belgian-hare`, and refuses `holand-lop` and Holland Lop's tapestryKey, saying which form is expected and which values are allowed. A breed added to the source is allowed from then on, with no further call. A breed that doesn't count from the owner's point of view isn't allowed. A list of values is checked one by one.
- [ ] **AC3: Only a dependable field is accepted.** Naming a format is refused, with the reason and nothing changed, when:
  - the source's JSON Schema has no such field, or the field doesn't hold text;
  - the field, or any part of the path to it, isn't required;
  - the source's JSON Schema doesn't declare the field unique;
  - an element that counts from the owner's point of view has no value there, or two share one, naming those elements;
  - the property's own rules would refuse the values.
- [ ] **AC4: It stays dependable while it is in use.** While a property uses a field as its format, a graph operation is refused, naming that property, when it would:
  - remove the field from the source, or make it optional, no longer unique, or no longer text;
  - leave an element that counts without a value there, or give two such elements the same one;
  - delete a concept whose value is held, as `graph delete-concept` already refuses when the value is a tapestryKey (ADR 0136 Amendment 1);
  - change a value that elements of the property's concept hold, naming those elements. Renaming Holland Lop is refused while Clover holds `holland-lop`, whether it is renamed as an element or as the concept it now is.
- [ ] **AC5: The Explorer picks values in that format.** When someone adds or edits a rabbit in the Explorer and picks Holland Lop as its breed, the form saves `holland-lop`, and shows a saved `holland-lop` as Holland Lop. For a property with no format, such as a dog's `breed`, it still saves the tapestryKey.

## Concepts touched

`<SBA>` is the instance's assistant; the Architect resolves the handles.

- `39998:<SBA>:rabbit` and `39998:<SBA>:rabbit-breed`: the readable example, on staging and david. *Rabbit*'s `breed` gains the format.
- `39998:<SBA>:dog` and `39998:<SBA>:dog-breed`: the default example. Unchanged, and tested to stay so.
- `39998:<SBA>:property`: a property may carry the new setting. Whether its firmware definition needs to say so is for the Architect.

## Out of scope

- **The lists of allowed values** on the superset, property, primary property and JSON Schema: stage 2. Until then the JSON Schema shows the format, and the live check does the checking.
- **Dog's older link, and Rover's breed:** stage 3.
- **`word.wordTypes`:** stage 4. `word` stays refused as a source.
- **Rewriting existing values** when a property's format changes. The answer reports the elements that no longer fit, as `graph enumerate` does today.
- **Deleting an ordinary breed that rabbits still name, or taking one out of *rabbit breed*.** Both are allowed today and reported afterwards, and stay so. (ADR 0136 Amendment 1.)
- **Changes made outside the graph operations,** such as an import, the older routes or new trust scores. They are not refused; what no longer fits is reported.
- **Setting the format on staging and david.** That is the first real use once this is deployed, with the owner's yes for each site.

## Open questions

None for the owner. For the Architect, not blocking approval:

- How a call says "take the format back to the tapestryKey", given that leaving it out keeps the format.
- Which operations can break AC4, and what checking them costs on a source with many elements.
- Two people writing at the same moment: what keeps a rename and a new rabbit from passing each other.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0136-a-property-names-the-format-of-its-values.md` (its Amendment 1, approved by the owner on 2026-12-28, corrects its two amendments to this story, and is written in above)
- Test plan: `engineering-team/stories/graph-operations-first-slice/136-a-property-names-the-format-of-its-values.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/136-a-property-names-the-format-of-its-values.md` (round 1: CHANGES_REQUESTED)
