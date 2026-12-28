'use strict';
/**
 * rules check-brain — run the firmware's rules over the whole graph, and name what breaks them (story
 * graph-operations-first-slice #57, ADR graph-operations-first-slice/0057; R2, story #58, ADR 0058; R1, story #59, ADR
 * 0059; R4, R7 and R9, story #62, ADR 0062, whose R9 can answer a gate in notRun; tapestry-link-names-a-node, story
 * #63, ADR 0063).
 *
 * A read. It goes through the fixed list in src/operations/brain-rules/ (R0 to R11, then the three entries of the old
 * rulebook kept beside them), runs each one that has a scan and can run over the scope, and pages its findings with the
 * walk rules check uses (catalog/rules/_rules.js; ADR graph-operations-first-slice/0053). Every rule of the list is in
 * the answer: in `rules` when it ran, else in `notRun` with why. It changes nothing and records nothing. rules check
 * and its rulebook are untouched (ADR 0057 Decision 1).
 */

const graph = require('../../graph');
const R = require('../../reads');
const X = require('./_rules');
const B = require('../../brain-rules');

/**
 * Raised with each rule built: a cursor made before would carry on past the new rule's place, so the rule would never
 * run and notRun wouldn't name it. 2: R2 built (story #58). 3: R1 built (story #59). 4: two kept entries built
 * (story #60). 5: R3, R5 and R6 built (story #61). 6: R4, R7 and R9 built (story #62). 7: tapestry-link-names-a-node
 * built (story #63). 8: R7's validated-many, a new finding, so a cursor made before would leave it out of the pages
 * before its place (ADR 0062 Amendment 1).
 */
const CURSOR_VERSION = 'brain-rules-8';
const isCount = (n) => Number.isInteger(n) && n >= 0;
const isText = (x) => typeof x === 'string' && x.length > 0;
/** Whether `p` is a place a walk of `names` stopped at, with its counts so far, as rules check reads one. */
function isPlace(p, names) {
  if (p === null || typeof p !== 'object' || Array.isArray(p)) return false;
  const at = p.at;
  if (!Array.isArray(at) || at.length !== 3 || !names.includes(at[0])) return false;
  if (!(at[1] === null || isText(at[1])) || !(at[2] === null || isText(at[2])) || (at[1] === null && at[2] !== null)) return false;
  if (!isCount(p.judged) || !isCount(p.found) || !Array.isArray(p.notJudged)) return false;
  return p.notJudged.every((t) => t !== null && typeof t === 'object' && names.includes(t.rule) && isText(t.why) && Number.isInteger(t.count) && t.count >= 1);
}

const NOT_RUN = Object.freeze({
  type: 'object',
  required: ['id', 'name', 'why'],
  properties: {
    id: { type: 'string', description: "The rule's id, such as graph-rule/R3" },
    name: { type: 'string', description: "Its name, such as r3, as `rules` takes it and a violation's id holds it" },
    why: { type: 'string', description: "not-built: no scan is built for it yet; cannot-run: <reason>: it can't run over this scope or this graph, and the reason says why; no-set-concept: <reason>: R9, on a graph that holds no set concept, which the firmware's engine doesn't run R9 on either; not-asked: the call named other rules" },
  },
});

module.exports = {
  group: 'rules',
  name: 'check-brain',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "Run the firmware's rules over the whole graph, and name what breaks them; it reports only",
  description: [
    "Runs the firmware's rules over `scope`, the whole graph, a concept or one node, and names what breaks them. It reports only: it changes nothing and records nothing. `rules check` runs the old rulebook; this command doesn't touch it. A fresh install of firmware v1.0.0 already breaks R5 before any write of yours: some of firmware's own supersets aren't instances of the superset concept (σ), and R5 names each, as its paragraph below says.",
    "What it leaves out: R10 and R11 aren't built, so they are in `notRun` on every call, and `complete` is false on every instance today, whatever the graph holds. The ten firmware rules, R0 to R9, judge the whole graph only: with a node's or a concept's `scope` they don't run (`cannot-run` in `notRun`, when asked for), and only the three kept entries run. element-fits-schema, whether an element fits its concepts' schemas, isn't among the 15: `graph list-misfits` judges it, over one concept's elements or, with no `concept`, over the whole graph. `rules check` runs word-types-hold-concept-keys, the one rule of the old rulebook it still runs.",
    "What it takes: `scope`, which is `graph` for the whole graph, or a node's tapestryKey, a concept header's standing for that concept. `rules`, which rules to run, by name (r0 to r11, or the kept entry's name); left out, all 15. A name that is none of them is refused (`unknown-rule`). `limit` and `cursor` page the answer, as Paging below says.",
    "What it answers: `scope`, what it ran over; `rules`, the names of the rules it ran; `violations`, a page of what breaks them; `judged`, `found` and `notJudged`, what it judged, found and couldn't judge so far; `notRun`, each rule it didn't run and why; `complete`, whether the answer speaks for every rule; and `stopped` and `cursor`, where the page ends and how to carry on. The paragraphs below say what each holds.",
    "The rules are a fixed list of 15, in this order: R0, R1, R2, R3, R4, R5, R6, R7, R8, R9, R10 and R11, then tapestry-link-names-a-node, enumerated-value-allowed and word-types-hold-concept-keys, the three entries of the old rulebook the firmware keeps. Today thirteen run, ten of the firmware's and the three kept entries; R10 and R11 aren't built. The ten of the firmware's judge the whole graph only; the kept entries run over the whole graph, a concept or a node. A paragraph below gives each rule that runs: what it judges, its codes, and what it counts in `notJudged`.",
    "Each violation in `violations` comes as { id, rule, code, message, subject, node, primary, concepts, parents, key, fix, choice }, as `rules check` gives one. `subject` says what it is about, { kind, key }. `node` is null on the violations of R0, R2 and R8. `fix` is null on each but word-types-hold-concept-keys', and `choice` says how to go on; a `fix` says what `rules repair` would do, and this command never runs it.",
    "R0, every node has one identifier: the uniqueness rule on TapestryNode.tapestryKey is in place, every node has a tapestryKey, and the graph holds a node. Its codes: `no-key-rule`, about { kind: constraint, key: TapestryNode.tapestryKey }; `no-key`, about { kind: element-id, key }, a node with no key named by its Neo4j element id, URI-encoded; `no-node`, about { kind: graph, key: graph }. R0 doesn't yet list keys that two nodes already share, and a node with a key and no label TapestryNode is outside the uniqueness rule's reach.",
    "R1, every node is an instance of some concept (an element of a set on some concept's class thread: IS_THE_CONCEPT_FOR to a superset, IS_A_SUPERSET_OF at most 12 sets down, then HAS_ELEMENT), and of some concept other than word, whose class thread reaches nearly every element. word is the concept at this instance's address for firmware's word; with no concept there in the graph, R1 is `cannot-run` and says which run of lifecycle seed-firmware puts it back: a plain run when word's header is gone, `--takeAll` when only its IS_THE_CONCEPT_FOR link is. It judges each TapestryNode with a tapestryKey but tags and change entries, which it neither lists nor counts. Its codes: `no-concept`, no concept's class thread reaches the node, or `only-word`, word's alone does, about { kind: node, key: <its tapestryKey> }, with `node` given and a way on that fits the node (a concept header or a structural node, one of firmware's own nodes, another author's node, or one of the instance's own).",
    "R1 counts in `notJudged`, once a check, the nodes it doesn't judge, by the first kind each fits: `no-key` (no tapestryKey, '', '{}', a key that isn't text, or no label TapestryNode: R0 names each), `person-node` (a NostrUser), `placeholder` (no created_at, and either a bare NostrEvent with no name, text or tags, or a node with an address and no other label) and `trust-pipeline-node` (a card set or a card); and a key two nodes share, once, as `key-shared`, judging neither node. With any of them in the graph, `complete` stays false.",
    "R2, every middle node is an instance of ρ: each relationship type db.relationshipTypes() lists, that some link has, is declared by an element of a set on the class thread of this instance's relationship type concept, its json's relationshipType.alias naming it. R2 lets no type pass for what writes it: the types the software writes that firmware v1.0.0 doesn't declare, such as TAGS, FOLLOWS and INHERITS_FROM, are violations, and the message names what writes each. Its code: `not-declared`, about { kind: type, key: <the type, URI-encoded> }, one for each type in use, in the order of that key; its message gives how many links have the type and one or two of them by their ends' tapestryKeys. When the LMDB store can't give some element's json (a read of it throws, or it has no entry for the reference), R2 leaves each type no readable element declares unjudged, counted in `notJudged` as `json-unreadable`.",
    "R3, every node with an instance is an instance of κ: each node an IS_THE_CONCEPT_FOR link starts at, with an element of a set on its class thread, is an element of a set on the class thread of κ, this instance's concept-header concept. Its code: `not-a-concept`, about { kind: node, key }, a concept with an instance that isn't an instance of κ.",
    "R4, no node is of two sorts, of the four sorts concept, relationship type, set and intension: an instance of κ, an instance of ρ, a set, an instance of ν, this instance's validation-tool concept. Its code: `two-sorts`, about { kind: node, key }, its message naming each sort in the order concept, relationship type, set, intension. A fresh install of firmware v1.0.0 breaks none of R4, R7 and R9.",
    "R5, every concept has exactly one superset: each instance of κ starts IS_THE_CONCEPT_FOR links to one node, however many links; each node such a link ends at is an instance of σ, this instance's superset concept; and each instance of σ is a set, a node an IS_THE_CONCEPT_FOR link ends at or one at most 12 sets below such a node. Its codes: `no-superset` and `many-supersets`, about an instance of κ; `superset-not-in-superset-concept`, about a node an IS_THE_CONCEPT_FOR link ends at; `not-a-set`, about an instance of σ; one node can have more than one. A fresh install of firmware v1.0.0 leaves some of firmware's own supersets outside σ's, and R5 reports each as it finds it.",
    "R6, every ε and π triple starts at a set: each node a HAS_ELEMENT or IS_A_SUPERSET_OF link starts at is a set. R6 needs no concept. Its code: `not-a-set`, about { kind: node, key }, its message counting the HAS_ELEMENT and IS_A_SUPERSET_OF links that start at it.",
    "R7, every concept is validated by one intension: each instance of κ is the end of IS_THE_JSON_SCHEMA_FOR links from exactly one node, and each node such a link starts at is an instance of ν whose links end at one node. Two links between the same two nodes count once. Its codes: `not-validated` and `validated-many`, about an instance of κ that no such link ends at, or that links from more than one node end at; `not-an-intension` and `validates-many`, about a node an IS_THE_JSON_SCHEMA_FOR link starts at; one node can have both. A fresh install of firmware v1.0.0 breaks none of R4, R7 and R9.",
    "R8, π is an instance of ρ: such an element declares IS_A_SUPERSET_OF. Its codes: `no-concept` or `not-an-instance`, about { kind: type, key: IS_A_SUPERSET_OF }. When the LMDB store can't give some element's json, R8 leaves IS_A_SUPERSET_OF unjudged unless another element names it, counted in `notJudged` as `json-unreadable`.",
    "R9, every set is an instance of τ, this instance's set concept. R9 runs only when the graph holds a TapestryNode at τ's address, as the firmware's engine runs it only then: with none, R9 is in `notRun` as `no-set-concept: <reason>`, which is no failure. It is `cannot-run` when a node at τ's address starts no IS_THE_CONCEPT_FOR link. Its code: `not-in-set-concept`, about a set. A fresh install of firmware v1.0.0 breaks none of R4, R7 and R9.",
    "R3, R4, R5 and R7 are `cannot-run` when no concept is at the address of a concept they read (κ, ρ, σ or ν) in the graph, and say, as R1 does for word, which run of lifecycle seed-firmware puts that concept back (`--takeAll` also writes every firmware node edited since the install again as its file says, and brings each firmware link whose properties were changed back in line, so an edit kept on purpose is lost). Each violation of R3, R4, R5, R6, R7 and R9 gives `node` and a way on that fits it (one of firmware's own nodes, for R5 and R6 a set or superset that graph link-set takes, another author's node, a concept header, a JSON schema, a set or superset, a property, or one of the instance's own).",
    "R3, R4, R5, R6, R7 and R9 judge each node they reach but tags and change entries, placeholders, person nodes and the trust pipeline's nodes among them. In `notJudged` they count `no-key`, once a check, the nodes they reach and can't list, a node once however many ways it is reached, and `key-shared` the same way, judging neither node. When a concept they read has no address (no assistant key), a violation they were handed is `no-address`.",
    "tapestry-link-names-a-node: every tapestry: link in the markdown of the instance's own nodes names a node of this graph other than a tag or a change entry, whoever's node it is. Each keyed node is an item. Of one of the instance's own, its JSON with the sections kept beside it laid over is read, of any other node only those sections, its author's letter left alone. Every string is markdown, read with a CommonMark parser, so a link in code isn't one; a string that is an lmdb: reference whole is read from the store. A link counts when its destination, as written, starts with tapestry:, and is dead when the rest isn't a key in the graph's form or no node has it; nostr: links aren't judged.",
    "tapestry-link-names-a-node's code: `dead-link`, about { kind: node, key }, one for each node with a dead link, the violation's `key` null, a message naming each field (its place, such as dog.description, marked when it is in a section kept beside the node) and each dead key in it, at most 20 named and the rest counted, and a way on that fits the node and where the links are (one of firmware's own, a node another graph operation changes, such as a concept header's description through graph update-concept, a section kept beside the node, an own node no concept but word reaches, or the instance's own element). In `notJudged` it has no `no-json`: a node with no json tag and no sections beside it holds no link, and is judged. Its `unreadable-json` takes in an lmdb: reference inside the JSON (lmdb: and a key; any other string is text) the store can't give, and its `no-key` counts only the nodes it can't list that hold something it would read.",
    "enumerated-value-allowed: each value of an enumerated property names an element of the set that enumerates it, read as the write guard reads one (tapestry:<tapestryKey>, the key in lower case, naming a node the source concept's superset reaches that counts from the owner's point of view; a null, or a field left out, isn't judged), over the elements of each concept with an enumerated field. It reads firmware's form of the link too, as the guard does: an ENUMERATES from a superset into a concept's JSON schema node, its destinationPath the field (word.wordTypes aside), whose values are text equal to one an element of the source gives that counts, at the link's sourcePath, else its slug, then its name; a value no element gives is `not-a-source-value`. Its code: `value-not-allowed`, about { kind: node, key }, one for each node, concept and field, with the field's place in `key` (bot.team.lead), the concept in `concepts`, a message naming each value and why, and a way on that fits the node (the instance's own, a section kept beside another author's node, another author's letter, or one of firmware's own) and each reason.",
    "word-types-hold-concept-keys: a node's wordTypes hold the key of each concept whose class thread reaches it, which is the old rulebook's rule as `rules check` runs it. Its code: `missing-concept-key`, about { kind: node, key }, with the same id `rules check` gives it, and its `fix` or `choice` as there.",
    "The three kept entries count in `notJudged` `key-shared` as R3, R4, R5, R6, R7 and R9 do, once a check and a node once however many ways it is reached, judging neither node; `no-json` and `unreadable-json`, a node whose JSON (its json tag, with the owner's sections kept beside it laid over) can't be read; and, once a check over the graph, `no-key`, a node they reach and can't list.",
    "`notJudged` gives what each rule couldn't judge so far, by rule then why, as { rule, why, count }; the paragraphs above say what each rule counts there. Anything counted keeps `complete` false.",
    "`notRun` names each of the 15 it didn't run, in the list's order, as { id, name, why }: `not-built`, no scan is built for it yet; `cannot-run: <reason>`, it can't run over this scope or this graph; `no-set-concept: <reason>`, R9 on a graph with no set concept, which the firmware's engine doesn't run R9 on either; `not-asked`, the call named other rules (a rule not built says `not-built` whether or not it was named).",
    "`complete` is true only on the last page, when all 15 ran and nothing was counted in `notJudged`. Until R10 and R11 are built, it is false on every call.",
    "Paging: it pages as `rules check` does, rule by rule, in the list's order, then by subject, then by id. A call stops when the next violation doesn't fit the page of `limit`, when it has judged 20,000 items, or after 20 seconds; `stopped` says which, and is null on the last page. Pass the answer's `cursor` with the same scope and rules to carry on; it is null on the last page. `judged`, `found` and `notJudged` count so far; the last page holds the totals.",
  ].join('\n\n'),
  inputs: {
    scope: X.SCOPE_INPUT,
    rules: { ...X.RULES_INPUT, description: 'The rules to run, by name (r0 to r11, tapestry-link-names-a-node, enumerated-value-allowed, word-types-hold-concept-keys), one value for each; leave it out to run all 15' },
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: 'The scope, the rules run, how many items were judged and how many violations there are so far, what a rule couldn\'t judge so far, each rule it didn\'t run and why, whether the answer is complete, a page of the violations (`violations`), why the call stopped, and the cursor to carry on with (both null on the last page)',
    schema: {
      type: 'object',
      required: ['scope', 'rules', 'judged', 'found', 'notJudged', 'notRun', 'complete', 'violations', 'stopped', 'cursor'],
      properties: {
        scope: { type: 'object', description: '{ kind: graph | concept | node, tapestryKey, name }' },
        rules: { type: 'array', items: { type: 'string' }, description: 'The names of the rules run, in the list\'s order' },
        judged: { type: 'integer', minimum: 0, description: 'How many items the rules judged so far, up to the end of this page; on the last page, in the whole check' },
        found: { type: 'integer', minimum: 0, description: 'How many violations there are so far, up to the end of this page; on the last page, in the whole check' },
        notJudged: { type: 'array', items: X.NOT_JUDGED, description: 'What each rule couldn\'t judge so far, by rule then why: [{ rule, why, count }]' },
        notRun: { type: 'array', items: NOT_RUN, description: 'Each of the 15 rules this check didn\'t run, in the list\'s order, and why; empty when all ran' },
        complete: { type: 'boolean', description: 'False on a page that has a cursor. On the last page, whether all 15 rules ran and nothing was counted in notJudged; today always false, since R10 and R11 aren\'t built' },
        violations: { type: 'array', items: X.FINDING, description: 'A page of the violations, by rule in the list\'s order, then subject, then id; it may hold fewer than limit, or none, and still have a cursor' },
        stopped: { type: 'string', nullable: true, enum: ['page-full', 'item-limit', 'time-limit', null], description: `Why the call stopped before the end: page-full, the next violation doesn't fit the page; item-limit, it judged ${X.WALK.items.toLocaleString('en-US')} items; time-limit, ${X.WALK.ms / 1000} seconds passed. Null on the last page` },
        cursor: { type: 'string', nullable: true, description: 'Pass it to carry on from where this call stopped; null on the last page' },
      },
    },
  },
  refusals: [X.UNKNOWN_SCOPE, B.UNKNOWN_RULE, R.INVALID_CURSOR],

  async run(inputs) {
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`rules check-brain's limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const asked = B.named(inputs.rules);
    const scope = await X.scopeOf(read, inputs.scope);
    const runs = [];
    const notRun = [];
    for (const entry of B.RULES) {
      const out = (why) => notRun.push({ id: entry.id, name: entry.name, why });
      // As rules check has it, a rule it couldn't have run says so before it says it wasn't asked for.
      if (!entry.rule) { out('not-built'); continue; }
      if (!asked.includes(entry)) { out('not-asked'); continue; }
      const why = await entry.canRun(read, scope);
      // A gate the firmware's engine has, such as R9's no-set-concept, is { why, reason } (ADR 0062 Decision 5).
      if (why && typeof why === 'object') out(`${why.why}: ${why.reason}`);
      else if (why) out(`cannot-run: ${why}`);
      else runs.push(entry.rule);
    }
    const names = runs.map((r) => r.name);
    // The fingerprint holds the names asked for; a place names a rule that runs, so a cursor whose rule can't run now
    // is refused rather than carried on.
    const fingerprint = R.scopeOf([CURSOR_VERSION, inputs.scope, asked.map((e) => e.name)]);
    const from = inputs.cursor === undefined ? null : R.decodeCursor('rules check-brain', fingerprint, inputs.cursor, (p) => isPlace(p, names));
    const walked = await X.walk(read, scope, runs, { limit, from, order: (rs) => rs });
    const page = await X.withNodes(read, walked.page);
    return {
      scope: scope.kind === 'graph' ? { kind: 'graph' } : { kind: scope.kind, tapestryKey: scope.key, name: scope.name },
      rules: names,
      judged: walked.judged,
      found: walked.found,
      notJudged: walked.notJudged,
      notRun,
      complete: walked.next === null && notRun.length === 0 && walked.notJudged.length === 0,
      violations: page.map(({ rule, finding }) => X.answerOf(rule, finding)),
      stopped: walked.stopped,
      cursor: walked.next === null ? null : R.encodeCursor('rules check-brain', fingerprint, walked.next),
    };
  },
};
