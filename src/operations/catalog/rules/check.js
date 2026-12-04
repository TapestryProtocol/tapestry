'use strict';
/**
 * rules check — run the rules over a node, a concept or the whole graph (catalog §4; story
 * graph-operations-first-slice #45, ADR graph-operations-first-slice/0045 Decision 5 and Amendment 1; story #47, ADR
 * graph-operations-first-slice/0047 Decision 5; story #53, ADR graph-operations-first-slice/0053).
 *
 * A read. It runs each rule that declares a scan (today, relationship-type-allowed, field-mark-allowed,
 * concept-slug-unique, class-thread-acyclic, set-has-a-parent, property-has-one-parent and word-types-hold-concept-keys:
 * story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054), in the rulebook's order, a read of
 * items at a time: it judges what the scan lists with
 * the rule's own violations, counts what a rule couldn't judge in notJudged, and stops when the page is full or a limit
 * is met. Its cursor holds where it stopped and the counts so far, so the next call carries on. Each finding has an id,
 * which rules repair takes. It changes nothing and records nothing. Its answer names each rule of the rulebook it didn't
 * run (story graph-operations-first-slice #50, ADR graph-operations-first-slice/0050).
 */

const graph = require('../../graph');
const { loadRules } = require('../../rules');
const R = require('../../reads');
const X = require('./_rules');

const CURSOR_VERSION = 'rule-by-rule-1';
const isCount = (n) => Number.isInteger(n) && n >= 0;
const isText = (x) => typeof x === 'string' && x.length > 0;
/**
 * Whether `p` is a place a walk of `names` stopped at, with its counts so far: { at: [rule, subject, id], judged, found,
 * notJudged }. A null subject is the rule's start, and a null id a finished subject.
 */
function isPlace(p, names) {
  if (p === null || typeof p !== 'object' || Array.isArray(p)) return false;
  const at = p.at;
  if (!Array.isArray(at) || at.length !== 3 || !names.includes(at[0])) return false;
  if (!(at[1] === null || isText(at[1])) || !(at[2] === null || isText(at[2])) || (at[1] === null && at[2] !== null)) return false;
  if (!isCount(p.judged) || !isCount(p.found) || !Array.isArray(p.notJudged)) return false;
  return p.notJudged.every((t) => t !== null && typeof t === 'object' && names.includes(t.rule) && isText(t.why) && Number.isInteger(t.count) && t.count >= 1);
}

module.exports = {
  group: 'rules',
  name: 'check',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Run the rules over a node, a concept or the whole graph, and name what breaks them, with the repair for each',
  description: [
    "Runs the rules over `scope`: `graph` for the whole graph; a concept header's tapestryKey for that concept; or any other node's tapestryKey for that node. Each rule judges what it judges in a scope: relationship-type-allowed the relationship types in use, over a concept those on its nodes' links, over a node those on its links; field-mark-allowed each node the set of neo4j properties that are also fields holds, over a concept those in its property tree; concept-slug-unique the instance's own concepts, over a concept or a node that header when it is one; class-thread-acyclic each class-thread link between two sets or supersets that have an address, over a concept the links under its superset, over a node the links into it and out of it; set-has-a-parent every set, a concept's class thread's sets and the sets among its elements; property-has-one-parent a concept's primary property, its property tree and what hangs on its JSON schema node; word-types-hold-concept-keys a concept's header, its core nodes, its class thread's sets and the nodes they reach. `rules` names which to run; left out, every rule the check can run. Today those are these seven; a rule with no scan yet is refused (`not-checkable`), and A10.31 will run the rest.",
    "Each finding comes as { id, rule, code, message, subject, node, primary, concepts, parents, key, details, fix, choice }. `subject` says what it is about, { kind, key }: one node and its tapestryKey, with `node` filled; for relationship-type-allowed a relationship type (`type`), and for class-thread-acyclic a link (`link`: its parent, its type and its set), each with `node` null. `details` holds what a rule counts, or null: relationship-type-allowed's { count, examples }, how many links of the graph have the type and two of them, { from, to } by tapestryKey, an end with none null; class-thread-acyclic's { from, type, to }, the link. For relationship-type-allowed: a type in use that the graph doesn't declare (`undeclared-type`). For field-mark-allowed: a mark whose field changed type or left the schema, or whose property name another mark yields, its property name in `key` and its concept in `concepts`, one finding for each concept whose section the node hangs on; and `mark-without-field` for a marked node on no concept's section. For concept-slug-unique: a concept that shares its slug or its key with others of the instance's own, which `concepts` names. For class-thread-acyclic: each link on a loop, its message naming the chain. For set-has-a-parent: a set under no superset or set. For property-has-one-parent: the node and the concepts whose trees hold it, each parent with what it is (`kind`), the concept it belongs to and whether that is the node's own. For word-types-hold-concept-keys: the node, the one concept whose key its wordTypes lack, and that `key`, one finding for each key it lacks. Then either `fix`, what `rules repair` would do, or `choice`, why nothing is planned and how to go on. Pass a finding's `id` to `rules repair` as `violation`. The id changes when the node's parents do, or the key it lacks; `details` isn't part of it.",
    'Every author\'s nodes are judged, whoever made them. The check goes rule by rule, in the rulebook\'s order, then by subject, then by id. A call stops when the next finding doesn\'t fit the page of `limit`, when it has judged 20,000 items, or after 20 seconds, looked at between reads; `stopped` says which (`page-full`, `item-limit`, `time-limit`), and is null on the last page. concept-slug-unique and class-thread-acyclic compare their items with each other, so each is read and judged in one go, 20,000 items at most. Pass the answer\'s `cursor` to carry on, with the same scope and rules; it is null on the last page. A page may hold fewer findings than `limit`, or none, and still have a cursor, so go on until `cursor` is null. `judged` counts the items the rules judged so far, up to the end of this page, `found` the findings so far, and `notJudged` the items a rule couldn\'t judge so far, by rule and why, each counted there and named nowhere: a node whose JSON word-types-hold-concept-keys can\'t read, or that has none (`no-json`, `unreadable-json`); a reserved relationship type in use (`reserved-type`), since no link records who made it; and the items of a rule that compares them with each other when there are more than 20,000 (`too-many-to-compare`). The last page holds the totals. A change to the graph between calls can add or take away a finding. It changes nothing and records nothing.',
    "An answer with no findings speaks only for the rules it ran. `notRun` names each rule of the rulebook it didn't run, with its number and why: `no-scan`, the check can't run it yet; `no-code`, the rulebook has it and no rule file does, though something else may enforce it, as the database does tapestry-key-unique; `not-loaded`, its rule file failed to load or was left out as invalid; `not-asked`, the call named other rules. It is the same on every page. `complete` is false on every page that has a cursor. On the last page it is true when the rulebook's list could be read, every rule on it ran and nothing was counted in `notJudged`. Every graph uses reserved relationship types, so a check that runs relationship-type-allowed isn't complete. When the list can't be read, `notRun` holds only the rules the code holds, with no numbers, and `complete` is false. It doesn't speak for what a rule leaves out without counting it.",
  ].join('\n\n'),
  inputs: {
    scope: X.SCOPE_INPUT,
    rules: X.RULES_INPUT,
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: 'The scope, the rules run, how many items were judged and how many findings there are so far, what a rule couldn\'t judge so far, the rules it didn\'t run, whether the answer is complete, a page of the findings, why the call stopped, and the cursor to carry on with (both null on the last page)',
    schema: {
      type: 'object',
      required: ['scope', 'rules', 'judged', 'found', 'notJudged', 'notRun', 'complete', 'violations', 'stopped', 'cursor'],
      properties: {
        scope: { type: 'object', description: '{ kind: graph | concept | node, tapestryKey, name }' },
        rules: { type: 'array', items: { type: 'string' }, description: 'The rules run' },
        judged: { type: 'integer', minimum: 0, description: 'How many items the rules judged so far, up to the end of this page; on the last page, in the whole check' },
        found: { type: 'integer', minimum: 0, description: 'How many findings there are so far, up to the end of this page; on the last page, in the whole check' },
        notJudged: { type: 'array', items: X.NOT_JUDGED, description: 'What each rule couldn\'t judge so far, up to the end of this page, by rule then why: [{ rule, why, count }], empty when nothing went unjudged (ADR graph-operations-first-slice/0047 Decision 5)' },
        notRun: { type: 'array', items: X.NOT_RUN, description: 'Each rule of the rulebook this check didn\'t run, by number, and why (ADR graph-operations-first-slice/0050); empty when every rule ran' },
        complete: { type: 'boolean', description: 'False on a page that has a cursor. On the last page, whether the rulebook\'s list could be read, every rule on it ran and nothing was counted in notJudged' },
        violations: { type: 'array', items: X.FINDING, description: 'A page of the findings, by rule (its number in the rulebook, then its name), then subject, then id; it may hold fewer than limit, or none, and still have a cursor' },
        stopped: { type: 'string', nullable: true, enum: ['page-full', 'item-limit', 'time-limit', null], description: `Why the call stopped before the end: page-full, the next finding doesn't fit the page; item-limit, it judged ${X.WALK.items.toLocaleString('en-US')} items; time-limit, ${X.WALK.ms / 1000} seconds passed. Null on the last page` },
        cursor: { type: 'string', nullable: true, description: 'Pass it to carry on from where this call stopped; null on the last page' },
      },
    },
  },
  refusals: [X.UNKNOWN_SCOPE, X.UNKNOWN_RULE, X.NOT_CHECKABLE, R.INVALID_CURSOR],

  async run(inputs) {
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`rules check's limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const rules = X.rulesNamed(inputs.rules);
    const scope = await X.scopeOf(read, inputs.scope);
    const names = rules.map((r) => r.name);
    // The fingerprint's version: a cursor from before the check went rule by rule is refused (ADR 0053 Decision 5).
    const fingerprint = R.scopeOf([CURSOR_VERSION, inputs.scope, [...names].sort()]);
    const from = inputs.cursor === undefined ? null : R.decodeCursor('rules check', fingerprint, inputs.cursor, (p) => isPlace(p, names));
    const walked = await X.walk(read, scope, rules, { limit, from });
    const loaded = loadRules();
    const coverage = X.coverageOf({ ran: names, book: X.rulebook(), loaded: loaded.rules, problems: loaded.problems });
    const page = await X.withNodes(read, walked.page);
    return {
      scope: scope.kind === 'graph' ? { kind: 'graph' } : { kind: scope.kind, tapestryKey: scope.key, name: scope.name },
      rules: names,
      judged: walked.judged,
      found: walked.found,
      notJudged: walked.notJudged,
      notRun: coverage.notRun,
      complete: walked.next === null && X.completeOf(coverage, walked.notJudged),
      violations: page.map(({ rule, finding }) => X.answerOf(rule, finding)),
      stopped: walked.stopped,
      cursor: walked.next === null ? null : R.encodeCursor('rules check', fingerprint, walked.next),
    };
  },
};
