'use strict';
/**
 * What rules check and rules repair share (catalog §4; story graph-operations-first-slice #45, ADR
 * graph-operations-first-slice/0045 Decisions 2 to 5).
 *
 *   SCOPE_INPUT, RULES_INPUT        the scope (graph, or a tapestryKey) and the rules to run
 *   scopeOf(read, scope)            the parsed scope, { kind, key?, name? } (Decision 4), or unknown-node
 *   rulesNamed(names)               the rules to run, each with a scan: every such rule when names is left out, else
 *                                   unknown-rule or not-checkable (Decision 5)
 *   walk(read, scope, rules, { limit, from, bounds, now, order })  the check itself, rule by rule, a read of items at a
 *                                   time, until the page is full, a limit is met or the rules end → { page: [{ rule,
 *                                   finding, subject, id }], judged, found, notJudged, next, stopped }; an entry marked
 *                                   unjudged is counted in notJudged, not found (story graph-operations-first-slice
 *                                   #53, ADR graph-operations-first-slice/0053 Decision 4; ADR 0047 Decision 5)
 *   WALK                            its bounds: 500 items a read, 20,000 items and 20 seconds a call
 *   inOrder(rules)                  the rules by their number in the rulebook, then by name
 *   judgeNodes(read, rules, keys)   each rule over each node's own scope, all judged in one call for a rule →
 *                                   { judged, findings }, in the walk's order; lifecycle seed-firmware's check
 *   withNodes(read, findings)       the same findings, each about one node given its `node` when the rule gave none
 *   subjectOfFinding(rule, finding) what a finding is about, { kind, key }
 *   rulebook()                      the rulebook's rules, from the firmware's graph-rule element files, read once:
 *                                   [{ number, name, status }] (story graph-operations-first-slice #50, ADR
 *                                   graph-operations-first-slice/0050); readBook(dir) reads a folder of them, and
 *                                   bookItems(dir) keeps each file's JSON (ADR graph-operations-first-slice/0051); bookDir()
 *                                   is the folder
 *   coverageOf({ ran, book, loaded, problems })  which of them didn't run, and why → { notRun, known }
 *   completeOf(coverage, notJudged) whether every rule ran and judged everything it counted
 *   idOf(rule, finding)             a finding's id, `<rule>:<tapestryKey>:<12 hex>` (Decision 3), or
 *                                   `<rule>:<kind>=<part>+<part>:<12 hex>` for a subject that isn't one node (ADR 0053
 *                                   Decision 2); `rule` is the rule, or its name
 *   parseId(text)                   { rule, subject, text, digest }, or unknown-violation
 *   answerOf(rule, finding)         a finding as check answers it
 *   the refusals both declare
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { refusal } = require('../../refusal');
const { loadRules, subjectOf, subjectText } = require('../../rules');
const N = require('../graph/_nodes');

const KEY_BODY = N.KEY_PATTERN.replace(/^\^/, '').replace(/\$$/, '');
const RULE_NAME = '^[a-z][a-z0-9]*(-[a-z0-9]+)*$';
const MAX_RULES = 20;

const SCOPE_INPUT = Object.freeze({
  schema: { type: 'string', pattern: `^(graph|${KEY_BODY})$` },
  required: true,
  description: "What to judge: graph for the whole graph; a concept header's tapestryKey for that concept (its primary property, its property tree and what hangs on its JSON schema node); any other node's tapestryKey for that node",
});
const RULES_INPUT = Object.freeze({
  schema: { type: 'array', items: { type: 'string', pattern: RULE_NAME }, minItems: 1, maxItems: MAX_RULES },
  description: `The rules to run, 1 to ${MAX_RULES}, one value for each (rules=<name>&rules=<name>, or --rules <name> --rules <name>); leave it out to run every rule the check can run`,
});

const D = (code, status, when) => Object.freeze({ code, status, when });
const UNKNOWN_SCOPE = D('unknown-node', 404, 'A scope that names no node of the graph: a change entry and a tag are not one; the refusal names the scope');
const UNKNOWN_RULE = D('unknown-rule', 400, 'A rule the rulebook\'s code holds none of; the refusal names it and the rules there are');
const NOT_CHECKABLE = D('not-checkable', 409, 'A rule the check can\'t run: it declares no scan, or it is retired, a rule the firmware\'s rules dropped. The refusal names the rules the check runs, and rules check-brain');
const UNKNOWN_VIOLATION = D('unknown-violation', 400, 'A violation that isn\'t an id as rules check gives one, <rule>:<tapestryKey>:<12 hex digits> or <rule>:<kind>=<part>+<part>:<12 hex digits>');
const CHANGED_SINCE_CHECK = D('changed-since-check', 409, "A violation whose node breaks the rule differently now than when it was checked: its parents changed. The refusal gives the violation's id as it is now, so check again");
const BAD_TARGET = D('bad-target', 400, 'Neither a violation nor a rule and a scope, or both: a repair takes one violation, or a rule and a scope together');
const FIRMWARE_CONCEPT = D('firmware-concept', 409, "A violation in a firmware concept, repaired only with firmwareOverride: true; the refusal names the concept");

const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const show = (x) => JSON.stringify(x);

/** The parsed scope (Decision 4). */
async function scopeOf(read, scope) {
  if (scope === 'graph') return { kind: 'graph' };
  const rows = await read('MATCH (n:TapestryNode {tapestryKey: $key}) RETURN labels(n) AS labels, coalesce(n.tapestryValue, n.name) AS name', { key: scope });
  const labels = rows.length && Array.isArray(rows[0].labels) ? rows[0].labels : null;
  if (!labels || labels.includes('GraphChange') || labels.includes('NostrEventTag')) {
    const what = !labels ? 'names no node of this graph' : labels.includes('GraphChange') ? 'names a change entry, which is part of the history, not of the graph' : "names a tag, which is part of a letter, not a node a rule judges";
    throw refusal(UNKNOWN_SCOPE.code, `The scope ${scope} ${what}. Pass graph, a concept header's tapestryKey or a node's. Nothing changed.`, { input: 'scope' });
  }
  const name = typeof rows[0].name === 'string' && rows[0].name ? rows[0].name : null;
  const concept = labels.includes('ConceptHeader') || labels.includes('ListHeader');
  return { kind: concept ? 'concept' : 'node', key: scope, name };
}

/** The rules to run: each a loaded rule with a scan (Decision 5). */
function rulesNamed(names, input = 'rules') {
  const all = loadRules().rules;
  if (names === undefined || names === null) return all.filter((r) => typeof r.scan === 'function');
  const out = [];
  for (const name of [...new Set(names)]) {
    const rule = all.find((r) => r.name === name);
    if (!rule) throw refusal(UNKNOWN_RULE.code, `There is no rule ${show(name)}. The rules are ${all.map((r) => r.name).join(', ')}. Nothing changed.`, { input });
    if (typeof rule.scan !== 'function') {
      const can = all.filter((r) => typeof r.scan === 'function' && !RETIRED.includes(r.name)).map((r) => r.name);
      throw refusal(NOT_CHECKABLE.code, `The rule ${name} can't be checked over the graph: it declares no scan. Today a check runs ${can.join(', ') || 'none'}; rules check-brain runs the firmware's rules. Nothing changed.`, { input });
    }
    out.push(rule);
  }
  return out;
}

/**
 * The rules the firmware's rules dropped, which rules check and rules repair don't run, though a rule file and a scan
 * may still hold them (story graph-operations-first-slice #101, ADR graph-operations-first-slice/0101 Decision 12): one
 * list, read by rulesAsked, coverageOf and list-rules. set-has-a-parent's rule file stays as it is, and no write runs it
 * as a guard any more; the firmware's R6 is what judges a set now, through rules check-brain.
 */
const RETIRED = Object.freeze(['set-has-a-parent']);

/**
 * The rules a check or a repair runs (ADR 0101 Decision 13): rulesNamed's, less the `retired` ones. Left out, every rule
 * with a scan that isn't retired; a retired rule named is refused not-checkable, naming the rules the check runs and
 * rules check-brain; any other name is as rulesNamed answers it.
 */
function rulesAsked(names, input = 'rules', retired = RETIRED) {
  if (names === undefined || names === null) return rulesNamed().filter((r) => !retired.includes(r.name));
  const gone = [...new Set(names)].find((n) => retired.includes(n));
  if (gone !== undefined) {
    const can = rulesNamed().filter((r) => !retired.includes(r.name)).map((r) => r.name);
    throw refusal(NOT_CHECKABLE.code, `The rule ${gone} was dropped by the firmware's rules, so neither rules check nor rules repair runs it; \`rules check-brain\` judges the fifteen rules the firmware holds. Today a check runs ${can.join(', ') || 'none'}. Nothing changed.`, { input });
  }
  return rulesNamed(names, input);
}

// ── the walk (ADR graph-operations-first-slice/0053 Decision 4) ──
/** A call's bounds: the items one read asks for, and the items and the milliseconds after which a call stops. ADR 0053's section Measured says what one graph showed. */
const WALK = Object.freeze({ read: 500, items: 20000, ms: 20000 });

/** The rules by their number in the rulebook, those with none last, then by name. */
function inOrder(rules) {
  const numbers = new Map(rulebook().map((r) => [r.name, r.number]));
  const rank = (r) => (Number.isInteger(numbers.get(r.name)) ? numbers.get(r.name) : Infinity);
  return [...rules].sort((a, b) => (rank(a) === rank(b) ? byKey(a.name, b.name) : rank(a) - rank(b)));
}

/** What a finding is about: its item's subject. */
const subjectOfFinding = (rule, finding) => subjectOf(rule, finding && finding.item);

/**
 * What a rule's violations say of `items`, by subject, in the items' order → [{ text, subject, unjudged: [codes],
 * findings: [{ rule, finding, subject, id }] }], a subject's findings by id. A subject named twice by one scan, an
 * entry about no item of the scan, or two findings of one subject with one id, is the rule's error.
 */
function bySubject(rule, items, entries) {
  const out = new Map();
  for (const item of items) {
    const subject = subjectOf(rule, item);
    const text = subjectText(subject);
    if (out.has(text)) throw new Error(`${rule.name}: its scan lists ${text} twice, where it lists one item for each subject`);
    out.set(text, { text, subject, unjudged: [], findings: [] });
  }
  for (const entry of entries || []) {
    const subject = subjectOfFinding(rule, entry);
    const at = out.get(subjectText(subject));
    if (!at) throw new Error(`${rule.name}: it judged ${subjectText(subject)}, which its scan didn't list`);
    if (entry && entry.unjudged === true) at.unjudged.push(String(entry.code));
    else at.findings.push({ rule, finding: entry, subject, id: idOf(rule, entry) });
  }
  for (const at of out.values()) {
    at.findings.sort((x, y) => byKey(x.id, y.id));
    // A place in the walk is a subject and an id, so one subject's findings each need their own.
    const twice = at.findings.find((f, i) => i > 0 && f.id === at.findings[i - 1].id);
    if (twice) throw new Error(`${rule.name}: it gave two findings of ${at.text} one id, ${twice.id}, where each finding has its own`);
  }
  return [...out.values()];
}

/**
 * The check, from the start or from where the last call stopped → { page, judged, found, notJudged, next, stopped }.
 *
 * It goes through `rules` in the rulebook's order, or in the order `order(rules)` answers (rules check-brain keeps its
 * registry's: story graph-operations-first-slice #57, ADR graph-operations-first-slice/0057 Decision 3). For each it
 * takes `bounds.read` items at a time, in the order of their subjects (over the graph, a read of the rule's scan each
 * time; over a concept or a node, one scan a call, cut here), and judges each read with one call of the rule's
 * violations. A rule marked `whole` is read and judged in one go, and its findings are then taken a page at a time. It
 * stops when the next finding doesn't fit the page (`page-full`), when `bounds.items` items have been handed to the
 * rules in this call (`item-limit`), or when `bounds.ms` have passed (`time-limit`); the last two are looked at before
 * each read. A full page doesn't end the call by itself: the walk goes on past items that break nothing.
 *
 * A rule that declares countLeftOut has what its scan leaves out counted when the rule ends: in the call that reads
 * past its last item, or, for a whole rule, the call that starts it. A call that stops inside the rule adds nothing, so
 * a check counts them once however many calls it takes (rules check-brain's R1: story graph-operations-first-slice #59,
 * ADR graph-operations-first-slice/0059 Decision 3). No rule of rules check declares one.
 *
 * `judged`, `found` and `notJudged` count from the check's start to the end of this page. `next` is null at the end,
 * else what the next call takes as `from`: { at: [rule, subject, id], judged, found, notJudged }. In `at`, a null subject
 * is the rule's start; a null id means the subject is finished; an id means the page filled inside the subject, so the
 * next call judges it again, drops its findings up to that id, and doesn't count it twice.
 */
async function walk(read, scope, rules, { limit, from = null, bounds = WALK, now = Date.now, order = inOrder } = {}) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`a walk's limit must be a whole number from 1; got ${show(limit)}`);
  const ordered = order(rules);
  const started = now();
  let budget = bounds.items;
  let judged = from ? from.judged : 0;
  let found = from ? from.found : 0;
  const tally = new Map((from ? from.notJudged : []).map((t) => [`${t.rule}|${t.why}`, { rule: t.rule, why: t.why, count: t.count }]));
  const page = [];

  const count = (rule, at) => {
    if (!at.unjudged.length) { judged++; return; }
    for (const why of at.unjudged) {
      const key = `${rule.name}|${why}`;
      const t = tally.get(key) || { rule: rule.name, why, count: 0 };
      t.count++;
      tally.set(key, t);
    }
  };
  /** What the rule's scan left out, counted by the rule when it ends. */
  const leftOut = async (rule) => {
    if (typeof rule.countLeftOut !== 'function') return;
    for (const { why, count } of await rule.countLeftOut(read, scope)) {
      if (!(Number.isInteger(count) && count > 0)) continue;
      const key = `${rule.name}|${why}`;
      const t = tally.get(key) || { rule: rule.name, why: String(why), count: 0 };
      t.count += count;
      tally.set(key, t);
    }
  };
  const notJudged = () => [...tally.values()].sort((a, b) => byKey(a.rule, b.rule) || byKey(a.why, b.why));
  const answer = (stopped, at) => ({
    page, judged, found, notJudged: notJudged(),
    next: at ? { at, judged, found, notJudged: notJudged() } : null,
    stopped,
  });
  const put = (f) => { page.push(f); found++; };
  /** Why the walk can't read again, or null. */
  const spent = () => (budget <= 0 ? 'item-limit' : now() - started >= bounds.ms ? 'time-limit' : null);

  let index = from ? ordered.findIndex((r) => r.name === from.at[0]) : 0;
  if (index < 0) throw new Error(`a walk's place names ${show(from.at[0])}, which isn't one of its rules`);
  let after = from ? from.at[1] : null; // the last subject finished, or the one the page filled inside
  let within = from ? from.at[2] : null; // the id the page filled at, inside `after`

  for (; index < ordered.length; index++, after = null, within = null) {
    const rule = ordered[index];

    if (rule.whole === true) {
      const first = after === null;
      // A whole rule is one read: with the page full, the next call runs it.
      if (page.length >= limit) return answer('page-full', [rule.name, after, within]);
      const why = spent();
      if (why) return answer(why, [rule.name, after, within]);
      const items = await rule.scan(read, scope);
      budget -= items.length;
      const subjects = bySubject(rule, items, items.length ? await rule.violations(items, read) : []).sort((x, y) => byKey(x.text, y.text));
      // Its items are counted on the call that starts it, and on no later one.
      if (first) {
        for (const at of subjects) count(rule, at);
        await leftOut(rule);
      }
      const left = subjects.flatMap((at) => at.findings.map((f) => ({ text: at.text, f })))
        .filter(({ text, f }) => first || text > after || (text === after && within !== null && f.id > within));
      for (const { text, f } of left) {
        if (page.length >= limit) return answer('page-full', [rule.name, after, within]);
        put(f);
        after = text;
        within = f.id;
      }
      continue;
    }

    let inclusive = within !== null;
    // The whole graph is read a page at a time by the rule's own scan. A concept's or a node's items are listed once
    // for the rule in this call, and cut here: the scan of one lists it whole whatever page it is given.
    const paged = !scope || scope.kind === 'graph';
    let listed = null;
    const itemsOf = async (size) => {
      if (paged) return rule.scan(read, scope, { after, limit: size, inclusive });
      if (listed === null) {
        listed = (await rule.scan(read, scope)).map((item) => ({ item, text: subjectText(subjectOf(rule, item)) })).sort((x, y) => byKey(x.text, y.text));
        const twice = listed.find((x, i) => i > 0 && x.text === listed[i - 1].text);
        if (twice) throw new Error(`${rule.name}: its scan lists ${twice.text} twice, where it lists one item for each subject`);
      }
      return listed.filter((x) => after === null || (inclusive ? x.text >= after : x.text > after)).slice(0, size).map((x) => x.item);
    };
    for (;;) {
      const why = spent();
      if (why) return answer(why, [rule.name, after, within]);
      const size = Math.min(bounds.read, budget);
      const items = await itemsOf(size);
      if (!items.length) break;
      if (items.length > size) throw new Error(`${rule.name}: its scan listed ${items.length} items, where it was asked for ${size} at most`);
      budget -= items.length;
      const subjects = bySubject(rule, items, await rule.violations(items, read));
      for (const at of subjects) {
        const again = inclusive && at.text === after; // the subject the page filled inside, judged again
        if (after !== null && !again && !(at.text > after)) throw new Error(`${rule.name}: its scan listed ${at.text} after ${after}, where its subjects rise`);
        const left = again ? at.findings.filter((f) => f.id > within) : at.findings;
        if (left.length && page.length >= limit) return answer('page-full', [rule.name, after, within]);
        if (!again) count(rule, at);
        after = at.text;
        inclusive = false;
        within = null;
        for (let i = 0; i < left.length; i++) {
          if (page.length >= limit) return answer('page-full', [rule.name, after, left[i - 1].id]);
          put(left[i]);
        }
      }
      if (items.length < size) break;
    }
    // The rule has ended in this call: what its scan left out is counted now, and on no other call.
    await leftOut(rule);
  }
  return answer(null, null);
}

/**
 * Each rule over each node's own scope, as a check over that node would list it, all of a rule's items judged in one
 * call → { judged, findings: [{ rule, finding, subject, id }] }: `judged` the number of subjects some rule judged, and
 * the findings in the walk's order, each id once. lifecycle seed-firmware runs it over the firmware's own nodes (ADR
 * 0053 Decision 7).
 */
async function judgeNodes(read, rules, keys) {
  const judged = new Set();
  const findings = [];
  for (const rule of inOrder(rules)) {
    const items = [];
    const listed = new Set();
    for (const key of keys) {
      for (const item of await rule.scan(read, { kind: 'node', key })) {
        const text = subjectText(subjectOf(rule, item));
        if (!listed.has(text)) { listed.add(text); items.push(item); }
      }
    }
    const seen = new Set();
    for (const at of bySubject(rule, items, items.length ? await rule.violations(items, read) : []).sort((x, y) => byKey(x.text, y.text))) {
      if (!at.unjudged.length) judged.add(at.text);
      for (const f of at.findings) if (!seen.has(f.id)) { seen.add(f.id); findings.push(f); }
    }
  }
  return { judged: judged.size, findings };
}

/**
 * The same findings, each about one node given its `node`, as reads answer one, when its rule gave none: one read for
 * them all. A node that is gone is answered by its key alone.
 */
async function withNodes(read, findings) {
  const R = require('../../reads');
  const lacking = findings.filter((x) => !(x.finding && x.finding.node)).map((x) => subjectOfFinding(x.rule, x.finding)).filter((sub) => sub.kind === 'node').map((sub) => sub.key);
  if (!lacking.length) return findings;
  const rows = await read(`UNWIND $keys AS key MATCH (n:TapestryNode {tapestryKey: key}) WHERE NOT n:GraphChange RETURN ${R.nodeColumns('n')}`, { keys: [...new Set(lacking)] });
  const own = R.ownKeys();
  const nodes = new Map(rows.filter((r) => typeof r.tapestryKey === 'string').map((r) => [r.tapestryKey, R.nodeOf(r, own)]));
  return findings.map((x) => {
    if (x.finding && x.finding.node) return x;
    const subject = subjectOfFinding(x.rule, x.finding);
    if (subject.kind !== 'node') return x;
    return { ...x, finding: { ...x.finding, node: nodes.get(subject.key) || R.nodeOf({ tapestryKey: subject.key }, own) } };
  });
}

// ── what a check didn't run (ADR graph-operations-first-slice/0050) ──
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const RULE_FILE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*\.json$/;

/** The rules a folder of graph-rule element files holds, by file name, each with its file's JSON → [{ number, name, status, json }]; a file that can't be read gives its name alone. */
function bookItems(dir) {
  let files;
  try { files = fs.readdirSync(dir); } catch { return []; }
  return files.filter((f) => RULE_FILE.test(f)).sort(byKey).map((f) => {
    const named = { number: null, name: f.slice(0, -'.json'.length), status: null, json: null };
    let json;
    try { json = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return named; }
    const item = isObject(json) ? json.graphRule : null;
    if (!isObject(item)) return named;
    return {
      number: Number.isInteger(item.number) ? item.number : null,
      name: typeof item.name === 'string' && item.name ? item.name : named.name,
      status: typeof item.status === 'string' ? item.status : null,
      json,
    };
  });
}

/** The same, without the JSON. */
const readBook = (dir) => bookItems(dir).map(({ number, name, status }) => ({ number, name, status }));

/** The folder of the firmware this instance runs that holds them. */
function bookDir() {
  const { firmwareDir } = require('../../../api/normalize/firmware');
  return path.join(firmwareDir(), 'concepts', 'graph-rule', 'elements');
}

let book = null;
/** The rulebook's rules, as the firmware this instance runs holds them, read once. */
function rulebook() {
  if (!book) {
    const read = readBook(bookDir());
    if (!read.length) return read; // not kept: a folder that can't be read now may be later
    book = read;
  }
  return book;
}

/**
 * Which rules a check didn't run, and why → { notRun: [{ rule, number, why }], known }: those of the book, retired ones
 * left out (a retired rule has no code: src/firmware/graph-rules.js refuses one that does), and any the code holds beside
 * them. By number, those with none last, then by name. `known` is false when the
 * book gave no rule. A loaded rule on the `retired` list is `retired` (ADR graph-operations-first-slice/0101 Decision
 * 14): the firmware's rules dropped it, so the check doesn't run it.
 */
function coverageOf({ ran, book: rules, loaded, problems, retired = RETIRED }) {
  const numbers = new Map(rules.filter((r) => r.status !== 'retired').map((r) => [r.name, r.number]));
  const failed = new Set(problems.map((p) => path.basename(String(p.file), '.js')));
  const code = new Map(loaded.map((r) => [r.name, r]));
  const names = [...new Set([...numbers.keys(), ...code.keys(), ...failed])].filter((n) => !ran.includes(n));
  const whyOf = (n) => (failed.has(n) ? 'not-loaded' : !code.has(n) ? 'no-code' : retired.includes(n) ? 'retired' : typeof code.get(n).scan !== 'function' ? 'no-scan' : 'not-asked');
  const numberOf = (n) => (Number.isInteger(numbers.get(n)) ? numbers.get(n) : null);
  const rank = (n) => (numberOf(n) === null ? Infinity : numberOf(n));
  names.sort((a, b) => (rank(a) === rank(b) ? byKey(a, b) : rank(a) - rank(b)));
  return { notRun: names.map((rule) => ({ rule, number: numberOf(rule), why: whyOf(rule) })), known: rules.length > 0 };
}

/** Whether every rule ran, and judged everything it counted. */
const completeOf = ({ notRun, known }, notJudged) => known && notRun.length === 0 && notJudged.length === 0;

const ruleOf = (rule) => (typeof rule === 'string' ? loadRules().rules.find((r) => r.name === rule) || { name: rule } : rule);

/**
 * A finding's id (Decision 3): the same for the same finding on the same graph, and new when the node's parents change.
 * A finding that carries a `key` (word-types-hold-concept-keys) is also told apart by that key and its concepts, so a
 * node's findings for two concepts have two ids; a finding with no `key`, as rule 11's, has the id it always had (ADR
 * graph-operations-first-slice/0047 Decision 5).
 *
 * Its middle is the subject's text (ADR graph-operations-first-slice/0053 Decision 2): a node's tapestryKey, with the
 * digest it always had, or <kind>=<part>+<part> for any other subject, whose digest covers the subject in place of the
 * node. `rule` is the rule, or its name.
 */
function idOf(rule, finding) {
  const r = ruleOf(rule);
  const subject = subjectOfFinding(r, finding);
  const parents = (finding.parents || []).map((p) => p.tapestryKey).sort(byKey);
  const about = typeof finding.key === 'string'
    ? { key: finding.key, concepts: (finding.concepts || []).map((c) => c && c.tapestryKey).filter((k) => typeof k === 'string').sort(byKey) }
    : {};
  const of = subject.kind === 'node' ? { node: subject.key } : { subject: subjectText(subject) };
  const digest = crypto.createHash('sha256').update(JSON.stringify({ code: finding.code, ...of, parents, ...about })).digest('hex').slice(0, 12);
  return `${r.name}:${subjectText(subject)}:${digest}`;
}

const ID_RULE = '[a-z][a-z0-9]*(?:-[a-z0-9]+)*';
// A part as encodeURIComponent leaves one: never empty, and with no `:` and no `+`.
const ID_PART = "[A-Za-z0-9_.!~*'()%-]+";
const ID_NODE = new RegExp(`^(${ID_RULE}):(${KEY_BODY}):([0-9a-f]{12})$`);
const ID_OTHER = new RegExp(`^(${ID_RULE}):(${ID_RULE})=(${ID_PART}(?:\\+${ID_PART})*):([0-9a-f]{12})$`);

/** A violation's parts → { rule, subject: { kind, key }, text, digest }, `text` the subject as the id holds it; or unknown-violation. */
function parseId(text) {
  const node = ID_NODE.exec(String(text));
  if (node) return { rule: node[1], subject: { kind: 'node', key: node[2] }, text: node[2], digest: node[3] };
  const other = ID_OTHER.exec(String(text));
  if (!other || other[2] === 'node') {
    throw refusal(UNKNOWN_VIOLATION.code, `${show(text)} isn't a violation's id. An id is <rule>:<tapestryKey>:<12 hex digits>, or <rule>:<kind>=<part>+<part>:<12 hex digits> for a violation that isn't about one node, as rules check gives one. Nothing changed.`, { input: 'violation' });
  }
  return { rule: other[1], subject: { kind: other[2], key: other[3] }, text: `${other[2]}=${other[3]}`, digest: other[4] };
}

/** A finding as check answers it. `node` is null when the finding carries none: withNodes fills one for a subject that is a node. */
function answerOf(rule, f) {
  const r = ruleOf(rule);
  return {
    id: idOf(r, f), rule: r.name, code: f.code, message: f.message,
    subject: subjectOfFinding(r, f),
    node: f.node || null, primary: f.primary === true, concepts: f.concepts || [], parents: f.parents || [],
    key: typeof f.key === 'string' ? f.key : null,
    fix: f.fix || null, choice: f.choice || null,
  };
}

const PARENT = Object.freeze({
  type: 'object',
  properties: {
    tapestryKey: { type: 'string' }, name: { type: 'string', nullable: true }, address: { type: 'string', nullable: true }, author: { type: 'string', nullable: true }, own: { type: 'boolean' },
    kind: { type: 'string', enum: ['primary-property', 'property', 'json-schema', 'other'], description: "What the parent is: a primary property, another property, a JSON schema node, or another kind of node" },
    concept: { type: 'string', nullable: true, description: 'The concept header it belongs to, or null' },
    ofItsConcept: { type: 'boolean', description: "Whether that concept is one of the node's own" },
  },
});
const FINDING = Object.freeze({
  type: 'object',
  required: ['id', 'rule', 'code', 'message', 'subject', 'node', 'fix', 'choice'],
  properties: {
    id: { type: 'string', description: "The violation's id, which rules repair takes as violation: <rule>:<tapestryKey>:<12 hex digits> for a violation about one node, <rule>:<kind>=<part>+<part>:<12 hex digits> for any other" },
    rule: { type: 'string' },
    code: { type: 'string', description: 'What breaks the rule, such as more-than-one-parent' },
    message: { type: 'string' },
    subject: {
      type: 'object',
      required: ['kind', 'key'],
      description: 'What the violation is about (ADR graph-operations-first-slice/0053 Decision 1)',
      properties: {
        kind: { type: 'string', description: 'node for one node; a later rule may name a link, a link type, a concept or a field' },
        key: { type: 'string', description: "The node's tapestryKey; for any other kind, its parts as the id holds them, each URI-encoded and joined by +" },
      },
    },
    node: { type: 'object', nullable: true, description: "The node, as reads answer one: tapestryKey, name, address, author, own; null when the subject isn't one node" },
    primary: { type: 'boolean', description: "Whether the node is a concept's primary property" },
    concepts: { type: 'array', items: { type: 'object' }, description: 'The concepts whose trees hold it ({ tapestryKey, name, address, own, firmware }); for a primary property, its concept' },
    parents: { type: 'array', items: PARENT },
    key: { type: 'string', nullable: true, description: "word-types-hold-concept-keys: the key of the concept, in concepts, that the node's wordTypes lack; null for a rule whose violations aren't about a key" },
    fix: { type: 'object', nullable: true, description: "What rules repair would do: for property-has-one-parent, { concept, removes: [{ type, from, to }], firmware }; for word-types-hold-concept-keys, { kind: 'add-word-types', node, key }, the key added to the node's wordTypes; null when it does nothing" },
    choice: { type: 'object', nullable: true, description: 'Why nothing is planned, and how to go on: { why, wayOn }; null when there is a fix' },
  },
});
/** One count of what a rule couldn't judge (ADR graph-operations-first-slice/0047 Decision 5). */
const NOT_JUDGED = Object.freeze({
  type: 'object',
  required: ['rule', 'why', 'count'],
  properties: {
    rule: { type: 'string' },
    why: { type: 'string', description: 'Why the rule couldn\'t judge them: for word-types-hold-concept-keys, no-json (no json tag, and no sections kept beside it) or unreadable-json' },
    count: { type: 'integer', minimum: 1, description: 'How many items so far, up to the end of this page' },
  },
});

/** One rule a check didn't run (ADR graph-operations-first-slice/0050). */
const NOT_RUN = Object.freeze({
  type: 'object',
  required: ['rule', 'number', 'why'],
  properties: {
    rule: { type: 'string', description: "The rule's name" },
    number: { type: 'integer', nullable: true, description: "Its number in the rulebook; null when that isn't known" },
    why: { type: 'string', enum: ['no-scan', 'no-code', 'not-loaded', 'not-asked', 'retired'], description: "no-scan: its rule file declares no scan; no-code: the rulebook has it and no rule file does, whatever else enforces it; not-loaded: its rule file failed to load, or was left out as invalid; not-asked: the call named other rules; retired: the firmware's rules dropped it, so the check doesn't run it, whatever its rule file holds, and rules check-brain judges the firmware's rules" },
  },
});

module.exports = {
  SCOPE_INPUT, RULES_INPUT, FINDING, NOT_JUDGED, NOT_RUN,
  UNKNOWN_SCOPE, UNKNOWN_RULE, NOT_CHECKABLE, UNKNOWN_VIOLATION, CHANGED_SINCE_CHECK, BAD_TARGET, FIRMWARE_CONCEPT,
  WALK,
  RETIRED,
  scopeOf, rulesNamed, rulesAsked, walk, inOrder, judgeNodes, withNodes, subjectOfFinding, subjectText,
  bookItems, bookDir, readBook, rulebook, coverageOf, completeOf, idOf, parseId, answerOf,
};
