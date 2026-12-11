'use strict';
/**
 * rules repair — fix one violation, or every violation of one rule in a scope (catalog §4; story
 * graph-operations-first-slice #45, ADR graph-operations-first-slice/0045 Decisions 6 to 10 and Amendment 1).
 *
 * A write through the write path, with no guard: the rule refuses nothing, and the repair judges inside apply. In one
 * transaction it judges the candidates once, locks each node it may change (in tapestryKey order, at most 100 fixes a
 * call), judges them again on the graph as it is now, makes each fix, judges the fixed nodes once more, and records one
 * change entry. Every finding with no fix is left, with why and the way on. Nothing is signed.
 *
 * It repairs one rule, word-types-hold-concept-keys: its fix, of kind add-word-types (story
 * graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 3), gives one of the instance's own
 * nodes a key its wordTypes lack (_wordTypes.js) and locks that node. Firmware's own nodes and another author's carry no
 * fix. One violation fixes its one finding: its one key. Story #106 (ADR graph-operations-first-slice/0106 Decision 7)
 * took out rule 11's fix and firmwareOverride with it: a retired rule is refused here, as in rules check.
 *
 * A violation is found by its id among its subject's findings, since a rule may name one node more than once; an entry
 * a rule marks unjudged is no finding, here as in rules check (story #47, ADR graph-operations-first-slice/0047 Decision
 * 6). An id has two forms, one for a finding about one node and one for any other (story #53, ADR
 * graph-operations-first-slice/0053 Decision 2).
 */

const { refusal } = require('../../refusal');
const { CHANGE_ENTRY } = require('../../changes');
const S = require('../graph/_sets');
const X = require('./_rules');
const WT = require('./_wordTypes');

const MAX_FIXES = 100;
const RULE_NAME = '^[a-z][a-z0-9]*(-[a-z0-9]+)*$';

const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

const FIXED = Object.freeze({
  type: 'object',
  properties: {
    id: { type: 'string' },
    node: { type: 'object', description: 'The node, as reads answer one' },
    concept: { type: 'string', nullable: true, description: "The concept whose key the node was given" },
    key: { type: 'string', description: "word-types-hold-concept-keys: the concept's key added to the node's wordTypes" },
    wordTypes: { type: 'object', description: "word-types-hold-concept-keys: the node's wordTypes { was, now }; was is null when it had none, or no word block" },
    letterOutOfDate: { type: 'boolean', description: "word-types-hold-concept-keys: whether the node has a letter, which now differs from it until export nostr (A10.34) sends a new one" },
    cacheOutOfDate: { type: 'boolean', description: "word-types-hold-concept-keys: whether the derive step had cached the node's JSON (tapestryJsonUpdatedAt): readers of the cache may see its old JSON until cache rebuild (A10.36)" },
  },
});
const LEFT = Object.freeze({
  type: 'object',
  properties: {
    id: { type: 'string' }, node: { type: 'object' },
    why: { type: 'string', description: 'Why the repair left it' },
    wayOn: { type: 'string', description: 'How to go on' },
  },
});

module.exports = {
  group: 'rules',
  name: 'repair',
  kind: 'write',
  access: 'owner-and-admins',
  summary: 'Fix one violation, or every violation of one rule in a scope; the choices it leaves, with the way on',
  description: [
    'Takes `violation`, a violation\'s id as `rules check` gives it in `violations`, or `rule` and `scope` together (a scope as `rules check` takes one). It repairs one rule, word-types-hold-concept-keys: it gives each of the instance\'s own nodes the concept keys its `word.wordTypes` lack, added at the end of the list, sorted; a node with no list gets `["word", ...keys]`, and one with no word block gets one made from its name. One violation adds its one key; `rule` with a scope adds every key in it. It leaves firmware\'s own nodes, whose keys a firmware reinstall gives, and another author\'s, each with why and the way on.',
    "A rule `rules check` doesn't run is refused (`not-checkable`): one with no scan, and a retired one, which the firmware's rules dropped, with property-has-one-parent among them; the refusal names `rules check-brain`, which judges the firmware's rules. It judges again in its own transaction, after locking each node it may change, so it writes on the graph as it is: a violation is found by its id among its node's violations; one whose node breaks the rule differently since its check is refused (`changed-since-check`), naming its violation's id now; one that is gone answers `nothing-to-repair`. Each fix it makes is answered in `fixed`, and every violation it doesn't fix in `left`, with why and the way on.",
    'At most 100 fixes a call: `remaining` says how many more there are, and the next call fixes them. For a node given its keys, the answer says whether its letter and its cached copy now differ from it. One change entry records every node\'s word types changed; nothing is signed or sent.',
  ].join('\n\n'),
  inputs: {
    violation: { schema: { type: 'string', minLength: 1, maxLength: 300 }, description: "A violation's id as rules check gives it, <rule>:<tapestryKey>:<12 hex digits>, or <rule>:<kind>=<part>+<part>:<12 hex digits> for a violation that isn't about one node; or give rule and scope instead" },
    rule: { schema: { type: 'string', pattern: RULE_NAME }, description: 'The rule whose violations to repair, with scope' },
    scope: { ...X.SCOPE_INPUT, required: false },
  },
  result: {
    description: 'repaired, left or nothing-to-repair; each fix made (`fixed`); each violation left (`left`), with why and the way on; how many fixable violations remain past the cap (`remaining`); and the change entry this call recorded (null when it changed nothing)',
    schema: {
      type: 'object',
      required: ['outcome', 'fixed', 'left', 'remaining', 'change'],
      properties: {
        outcome: { type: 'string', enum: ['repaired', 'left', 'nothing-to-repair'] },
        fixed: { type: 'array', items: FIXED },
        left: { type: 'array', items: LEFT },
        remaining: { type: 'integer', minimum: 0, description: `How many fixable violations remain past the cap of ${MAX_FIXES}` },
        note: { type: 'string', description: "When it gave nodes their word types: that nothing was signed or sent, and which letters now differ" },
        change: CHANGE_ENTRY,
      },
    },
  },
  refusals: [X.BAD_TARGET, X.UNKNOWN_VIOLATION, X.UNKNOWN_RULE, X.NOT_CHECKABLE, X.UNKNOWN_SCOPE, X.CHANGED_SINCE_CHECK],
  guards: [],
  repeatKey: ['violation', 'rule', 'scope'],

  async apply(inputs, ctx) {
    const { tx } = ctx;
    const read = (cypher, params) => tx.read(cypher, params);

    // 1. The inputs.
    const hasViolation = inputs.violation !== undefined;
    const hasRule = inputs.rule !== undefined;
    const hasScope = inputs.scope !== undefined;
    if (hasViolation ? hasRule || hasScope : !(hasRule && hasScope)) {
      throw refusal(X.BAD_TARGET.code, 'Give violation (a violation\'s id from rules check), or rule and scope together, and not both. Nothing changed.', { input: hasViolation ? 'violation' : 'rule' });
    }
    let rule;
    let scope;
    let wanted = null;
    if (hasViolation) {
      wanted = X.parseId(inputs.violation);
      [rule] = X.rulesAsked([wanted.rule], 'violation');
      // A finding about one node is looked for in that node's scope; any other, among the rule's items over the graph
      // (ADR graph-operations-first-slice/0053 Decision 2).
      scope = wanted.subject.kind === 'node' ? { kind: 'node', key: wanted.subject.key } : { kind: 'graph' };
    } else {
      [rule] = X.rulesAsked([inputs.rule], 'rule');
      scope = await X.scopeOf(read, inputs.scope);
    }
    // A fix of kind add-word-types is the rule's plan for one of the instance's own nodes, allowed as planned (ADR 0054
    // Decision 3); it is the one kind there is (ADR 0106 Decision 7), and any other finding is left.
    const allowed = (f) => !!f.fix && f.fix.kind === 'add-word-types';
    const lockKey = (f) => f.fix.node;

    // 2 and 3. The candidates, judged once; 4. the locks on the nodes the allowed fixes change.
    const textOf = (f) => X.subjectText(X.subjectOfFinding(rule, f));
    const listed = await rule.scan(read, scope);
    // A whole rule compares its items with each other, so it is given them all; any other is given that subject's.
    const items = wanted && wanted.subject.kind !== 'node' && rule.whole !== true ? listed.filter((item) => textOf({ item }) === wanted.text) : listed;
    // An entry a rule marks unjudged is a node it couldn't judge, not a finding (ADR 0047 Decision 6). A finding about
    // one node whose rule gave it no `node` is given one, as rules check answers it (ADR 0053 Decision 1).
    const findingsOf = async (xs) => (await X.withNodes(read, (await rule.violations(xs, read)).filter((f) => !(f && f.unjudged === true)).map((finding) => ({ rule, finding })))).map((x) => x.finding);
    const first = await findingsOf(items);
    const locked = [...new Set(first.filter(allowed).slice(0, MAX_FIXES).map(lockKey))].sort(byKey);
    for (const key of locked) await S.lockNode(tx, key);

    // 5. Judged again, on the graph as it is now.
    const now = await findingsOf(items);
    const idOf = (f) => X.idOf(rule, f);
    const leftOf = (f) => ({ id: idOf(f), node: f.node, why: (f.choice && f.choice.why) || 'nothing is planned for it', wayOn: (f.choice && f.choice.wayOn) || 'The owner decides.' });

    // 6. One violation.
    let todo;
    let left;
    let remaining = 0;
    if (wanted) {
      // Found by its id among the node's findings: a rule may name one node more than once (ADR 0047 Decision 6).
      const mine = now.filter((x) => textOf(x) === wanted.text);
      if (!mine.length) return { data: { outcome: 'nothing-to-repair', fixed: [], left: [], remaining: 0 }, changes: [] };
      const f = mine.find((x) => idOf(x) === inputs.violation);
      if (!f) {
        const id = idOf(mine[0]);
        throw refusal(X.CHANGED_SINCE_CHECK.code, `${mine[0].message}. That isn't what the violation ${inputs.violation} found: the node breaks the rule differently now than when it was checked. As it is now, the violation's id is ${id}. Check again, then repair that. Nothing changed.`, { input: 'violation' });
      }
      if (!allowed(f)) return { data: { outcome: 'left', fixed: [], left: [leftOf(f)], remaining: 0 }, changes: [] };
      if (!locked.includes(lockKey(f))) {
        // Its node wasn't one this write locked: the graph moved between the two judgments.
        throw refusal(X.CHANGED_SINCE_CHECK.code, `${f.message}. The graph changed while the violation ${inputs.violation} was being repaired: its node, ${f.fix.node}, is now one it may change. Check again, then repair it. Nothing changed.`, { input: 'violation' });
      }
      todo = [f];
      left = [];
    } else {
      // 7. The policy, over a scope.
      const fixable = now.filter(allowed);
      todo = fixable.filter((f) => locked.includes(lockKey(f))).slice(0, MAX_FIXES);
      remaining = fixable.length - todo.length;
      left = now.filter((f) => !allowed(f)).map(leftOf);
    }

    // 8. The writes.
    const fixed = [];
    const changes = [];
    // Each node given the keys its fixes plan, in key order, one write a node (ADR 0054 Decision 3). A key the node
    // holds by now is skipped; a node nextWordTypes can't give its keys is left.
    const byNode = new Map();
    for (const f of todo) {
      if (!byNode.has(f.fix.node)) byNode.set(f.fix.node, []);
      byNode.get(f.fix.node).push(f);
    }
    let lettersBehind = 0;
    for (const node of [...byNode.keys()].sort(byKey)) {
      const planned = byNode.get(node);
      const w = await WT.writeWordTypes(tx, read, node, planned.map((f) => f.fix.key));
      if (!w) continue;
      if (w.why) {
        for (const f of planned) left.push({ id: idOf(f), node: f.node, why: `${f.node.name ? `"${f.node.name}"` : node}: ${w.why}`, wayOn: 'The owner decides.' });
        continue;
      }
      changes.push({ change: 'field-changed', node, field: w.field, was: w.was, now: w.now, rule: rule.name });
      const wordTypes = w.field === 'word'
        ? { was: w.was && typeof w.was === 'object' && !Array.isArray(w.was) && 'wordTypes' in w.was ? w.was.wordTypes : null, now: w.now.wordTypes }
        : { was: w.was, now: w.now };
      if (w.letterOutOfDate) lettersBehind += 1;
      for (const f of planned) {
        if (!w.added.includes(f.fix.key)) continue;
        fixed.push({ id: idOf(f), node: f.node, concept: (f.concepts[0] && f.concepts[0].tapestryKey) || null, key: f.fix.key, wordTypes, letterOutOfDate: w.letterOutOfDate, cacheOutOfDate: w.cacheOutOfDate });
      }
    }

    // 9. What was written, judged once more: a fix that didn't fix rolls the whole write back.
    // Only the findings it fixed count: a node's other findings, which one violation leaves, don't (ADR 0054 Decision 3).
    if (fixed.length) {
      const fixedIds = new Set(fixed.map((x) => x.id));
      const still = (await findingsOf([...new Set(fixed.map((x) => x.node.tapestryKey))].map((node) => ({ node })))).filter((x) => fixedIds.has(idOf(x)));
      if (still.length) throw new Error(`rules repair made the planned fixes, but ${still.map((x) => x.node.tapestryKey).join(', ')} still break ${rule.name}: ${still[0].message}`);
    }

    const outcome = fixed.length ? 'repaired' : now.length ? 'left' : 'nothing-to-repair';
    const data = { outcome, fixed, left, remaining };
    if (fixed.some((x) => x.wordTypes)) {
      const notes = ["Changed in this instance's graph only: nothing was signed or sent anywhere."];
      if (lettersBehind) notes.push(`${lettersBehind === 1 ? "One node's letter now differs from it" : `${lettersBehind} nodes' letters now differ from them`}, until export nostr (A10.34) sends new ones.`);
      data.note = notes.join(' ');
    }
    return { data, changes };
  },
};
