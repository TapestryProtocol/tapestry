'use strict';
/**
 * rules repair — fix one violation, or every violation of one rule in a scope (catalog §4; story
 * graph-operations-first-slice #45, ADR graph-operations-first-slice/0045 Decisions 6 to 10 and Amendment 1).
 *
 * A write through the write path, with no guard: the rule refuses nothing, and the repair judges inside apply. In one
 * transaction it judges the candidates once, locks each concept header it may change (in tapestryKey order, at most
 * 100 fixes a call), judges them again on the graph as it is now, takes off the links each allowed fix plans, judges the
 * fixed nodes once more, names the relationship elements that still record a removed link, and records one change
 * entry. It changes the instance's own concepts, and firmware's only with firmwareOverride; another author's concept,
 * and every finding with no fix, are left, with why and the way on. Nothing is signed.
 *
 * A fix has a kind (story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 3). Rule 11's,
 * with none, takes off links in a concept and locks that concept. word-types-hold-concept-keys's, add-word-types, gives
 * one of the instance's own nodes a key its wordTypes lack (_wordTypes.js) and locks that node; firmwareOverride doesn't
 * reach it, since firmware's own nodes carry no fix. One violation fixes its one finding: for this rule, its one key.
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
const DELETE_LINK = (type) => `MATCH (a:TapestryNode {tapestryKey: $from})-[r:\`${type}\`]->(b:TapestryNode {tapestryKey: $to})
  WHERE NOT a:GraphChange AND NOT b:GraphChange
  DELETE r
  RETURN count(r) AS removed`;
const LETTERS = `MATCH (e:TapestryNode)-[:HAS_TAG]->(t1:NostrEventTag {type: 'relationshipType', value: $type})
  MATCH (e)-[:HAS_TAG]->(t2:NostrEventTag {type: 'nodeFrom', value: $from})
  MATCH (e)-[:HAS_TAG]->(t3:NostrEventTag {type: 'nodeTo', value: $to})
  RETURN DISTINCT e.tapestryKey AS tapestryKey, e.uuid AS address`;

const FIXED = Object.freeze({
  type: 'object',
  properties: {
    id: { type: 'string' },
    node: { type: 'object', description: 'The node, as reads answer one' },
    concept: { type: 'string', description: "The concept header whose tree the node is in" },
    removed: { type: 'array', items: { type: 'object' }, description: 'Each link taken off: { type, from, to, count }' },
    firmwareOverride: { type: 'boolean', description: "Whether the fix was made in a firmware concept, with firmwareOverride" },
    letters: { type: 'array', items: { type: 'object' }, description: 'The relationship elements that still record a removed link ({ tapestryKey, address }), as today\'s enumerate route signs one: graph delete-node deletes one' },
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
    'Takes `violation`, a violation\'s id as `rules check` gives it in `violations`, or `rule` and `scope` together (a scope as `rules check` takes one). It repairs two rules. property-has-one-parent: it takes off a property\'s IS_A_PROPERTY_OF to its own concept\'s JSON schema node when the property also hangs under one parent in that concept\'s tree, keeping that link. word-types-hold-concept-keys: it gives each of the instance\'s own nodes the concept keys its `word.wordTypes` lack, added at the end of the list, sorted; a node with no list gets `["word", ...keys]`, and one with no word block gets one made from its name. One violation adds its one key; `rule` with a scope adds every key in it. It leaves firmware\'s own nodes, whose keys a firmware reinstall gives, and another author\'s, each with why and the way on. The violations of set-has-a-parent carry no fix: it leaves each in `left`, with why and the way on, and changes nothing.',
    "It judges again in its own transaction, after locking each concept or node it may change, so it writes on the graph as it is: a violation is found by its id among its node's violations; one whose node breaks the rule differently since its check is refused (`changed-since-check`), naming its violation's id now; one that is gone answers `nothing-to-repair`. For property-has-one-parent it changes the instance's own concepts; a firmware concept only with `firmwareOverride: true` (refused `firmware-concept` without it); and never another author's. `firmwareOverride` doesn't reach word-types-hold-concept-keys: firmware's own nodes carry no fix. Each fix it makes is answered in `fixed`, and every violation it doesn't fix in `left`, with why and the way on.",
    'At most 100 fixes a call: `remaining` says how many more there are, and the next call fixes them. The answer names the relationship elements that still record a removed link, which `graph delete-node` deletes, and, for a node given its keys, whether its letter and its cached copy now differ from it. One change entry records every link taken off and every node\'s word types changed; nothing is signed or sent.',
  ].join('\n\n'),
  inputs: {
    violation: { schema: { type: 'string', minLength: 1, maxLength: 300 }, description: "A violation's id as rules check gives it, <rule>:<tapestryKey>:<12 hex digits>, or <rule>:<kind>=<part>+<part>:<12 hex digits> for a violation that isn't about one node; or give rule and scope instead" },
    rule: { schema: { type: 'string', pattern: RULE_NAME }, description: 'The rule whose violations to repair, with scope' },
    scope: { ...X.SCOPE_INPUT, required: false },
    firmwareOverride: { schema: { type: 'boolean', default: false }, description: "True to repair a firmware concept's violations too (--firmwareOverride true on a command line); false by default" },
  },
  result: {
    description: 'repaired, left or nothing-to-repair; each fix made (`fixed`), with the relationship elements that still record its link; each violation left (`left`), with why and the way on; how many fixable violations remain past the cap (`remaining`); and the change entry this call recorded (null when it changed nothing)',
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
  refusals: [X.BAD_TARGET, X.UNKNOWN_VIOLATION, X.UNKNOWN_RULE, X.NOT_CHECKABLE, X.UNKNOWN_SCOPE, X.CHANGED_SINCE_CHECK, X.FIRMWARE_CONCEPT],
  guards: [],
  repeatKey: ['violation', 'rule', 'scope', 'firmwareOverride'],

  async apply(inputs, ctx) {
    const { tx } = ctx;
    const read = (cypher, params) => tx.read(cypher, params);
    const override = inputs.firmwareOverride === true;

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
      [rule] = X.rulesNamed([wanted.rule], 'violation');
      // A finding about one node is looked for in that node's scope; any other, among the rule's items over the graph
      // (ADR graph-operations-first-slice/0053 Decision 2).
      scope = wanted.subject.kind === 'node' ? { kind: 'node', key: wanted.subject.key } : { kind: 'graph' };
    } else {
      [rule] = X.rulesNamed([inputs.rule], 'rule');
      scope = await X.scopeOf(read, inputs.scope);
    }
    // Decision 7 and Amendment 1: a fix is made only in a concept that is the instance's own (its header's author is
    // the instance's assistant), and in firmware's only with the override. The rule plans no fix for another author's
    // concept; this keeps that true here too, whatever a rule plans.
    const ownConcept = (f) => !!f.fix && (f.concepts || []).some((c) => c.tapestryKey === f.fix.concept && c.own === true);
    // A fix of kind add-word-types is the rule's plan for one of the instance's own nodes, allowed as planned (ADR 0054
    // Decision 3); a fix with no kind is rule 11's.
    const isWordTypes = (f) => !!f.fix && f.fix.kind === 'add-word-types';
    const allowed = (f) => isWordTypes(f) || (ownConcept(f) && (!f.fix.firmware || override));
    const lockKey = (f) => (isWordTypes(f) ? f.fix.node : f.fix.concept);

    // 2 and 3. The candidates, judged once; 4. the locks on the concepts the allowed fixes change.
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
    const leftOf = (f) => {
      if (f.fix && !ownConcept(f)) {
        return { id: idOf(f), node: f.node, why: `the concept ${f.fix.concept} isn't this instance's own: its property tree is its author's claim (design D4)`, wayOn: "rules repair changes only the instance's own concepts, and firmware's with firmwareOverride. The concept's author changes it, in their own letters." };
      }
      if (f.fix && f.fix.firmware && !override) {
        const name = (f.concepts[0] && f.concepts[0].name) || f.fix.concept;
        return { id: idOf(f), node: f.node, why: `"${name}" is a firmware concept, whose tree rules repair changes only with firmwareOverride: true`, wayOn: 'Call again with firmwareOverride: true to repair it.' };
      }
      return { id: idOf(f), node: f.node, why: (f.choice && f.choice.why) || 'nothing is planned for it', wayOn: (f.choice && f.choice.wayOn) || 'The owner decides.' };
    };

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
      if (!f.fix || (!isWordTypes(f) && !ownConcept(f))) return { data: { outcome: 'left', fixed: [], left: [leftOf(f)], remaining: 0 }, changes: [] };
      if (f.fix.firmware && !override) {
        const name = (f.concepts[0] && f.concepts[0].name) || f.fix.concept;
        throw refusal(X.FIRMWARE_CONCEPT.code, `"${name}" (${f.fix.concept}) is a firmware concept, whose tree a firmware install builds from its definition: rules repair changes it only with firmwareOverride: true. Nothing changed.`, { input: 'firmwareOverride' });
      }
      if (!locked.includes(lockKey(f))) {
        // Its concept (or node) wasn't one this write locked: the graph moved between the two judgments.
        const moved = isWordTypes(f) ? `its node, ${f.fix.node}, is now one it may change` : `its concept is now ${f.fix.concept}`;
        throw refusal(X.CHANGED_SINCE_CHECK.code, `${f.message}. The graph changed while the violation ${inputs.violation} was being repaired: ${moved}. Check again, then repair it. Nothing changed.`, { input: 'violation' });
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
    for (const f of todo.filter((x) => !isWordTypes(x))) {
      const removed = [];
      const letters = [];
      for (const rm of f.fix.removes) {
        const { counters } = await tx.run(DELETE_LINK(rm.type), { from: rm.from, to: rm.to });
        const count = counters.relationshipsDeleted;
        if (!count) continue;
        removed.push({ type: rm.type, from: rm.from, to: rm.to, count });
        changes.push({
          change: 'relationship-removed', type: rm.type, from: rm.from, to: rm.to, node: f.node.tapestryKey,
          concept: f.fix.concept, rule: rule.name, count, ...(f.fix.firmware ? { firmwareOverride: true } : {}),
        });
        // 10. The letters that still record the link.
        const target = f.parents.find((p) => p.tapestryKey === rm.to);
        if (f.node.address && target && target.address) {
          for (const r of await read(LETTERS, { type: rm.type, from: f.node.address, to: target.address })) {
            if (typeof r.tapestryKey === 'string' && !letters.some((l) => l.tapestryKey === r.tapestryKey)) letters.push({ tapestryKey: r.tapestryKey, address: typeof r.address === 'string' ? r.address : null });
          }
        }
      }
      if (removed.length) fixed.push({ id: idOf(f), node: f.node, concept: f.fix.concept, removed, firmwareOverride: f.fix.firmware === true, letters: letters.sort((a, b) => byKey(a.tapestryKey, b.tapestryKey)) });
    }

    // 8b. word-types-hold-concept-keys: each node given the keys its fixes plan, in key order, one write a node (ADR
    // 0054 Decision 3). A key the node holds by now is skipped; a node nextWordTypes can't give its keys is left.
    const byNode = new Map();
    for (const f of todo.filter(isWordTypes)) {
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
