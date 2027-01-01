# Test plan — story 26: page insides for one relationship, non-word nodes, Advanced, remaining floor states, and Wefts

- `DI1`: Relationship page two-column layout, one phone mark and one trail across `reading`, `failed`, `not-found`, and loaded states; `refused` returns `null`; `TypeName` renders in `h1` and Type cell; `explorer-rel-props` scopes properties card.
- `DI2`: Non-word node and its Advanced render in `PageColumns` with one phone mark and one trail; `NonWordHead` puts `KindLine` after `h1` in column mode; change-entry solo Advanced link sits in no `<nav>`; `ChangeOverview` wraps `.explorer-change-table` in a named `ScrollBox` and reserves touched-node row height.
- `DI3`: `StoredJsonTab` passes `heading={false}` to `NoNode` when `GONE` and sets `tabIndex={0}` on `JsonViewer`; `NodeReductionTab` carries `explorer-node-reduction-tab` so `ConceptHealthAudit` stays isolated.
- `DI4`: `ExplorerPage` wraps `!open` gate states in one `.explorer-phone-page[data-explorer-phone=""]` while keeping the `status` region in the same tree position; `ExplorerStart` reading paragraph and `WordPage` `at.form === 'none'` each carry one phone mark.
- `DI5`: `WeftsPage` carries one phone mark and `WeftFiles.jsx` remains untouched.
- `DI6`: Exact-selector assertions covering every added rule in `explorer.css`, `kilim.css`, and `linen.css` for mutation testing.
