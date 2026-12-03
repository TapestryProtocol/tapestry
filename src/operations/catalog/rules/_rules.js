'use strict';
/**
 * What rules check and rules repair share (catalog §4; story graph-operations-first-slice #45, ADR
 * graph-operations-first-slice/0045 Decisions 2 to 5).
 *
 *   SCOPE_INPUT, RULES_INPUT        the scope (graph, or a tapestryKey) and the rules to run
 *   scopeOf(read, scope)            the parsed scope, { kind, key?, name? } (Decision 4), or unknown-node
 *   rulesNamed(names)               the rules to run, each with a scan: every such rule when names is left out, else
 *                                   unknown-rule or not-checkable (Decision 5)
 *   findingsIn(read, scope, rules)  each rule's scan, then its violations → { judged, findings: [{ rule, finding }],
 *                                   notJudged }, by the node's tapestryKey, then by rule, then by id; an entry marked
 *                                   unjudged is counted in notJudged, not found (ADR 0047 Decision 5)
 *   rulebook()                      the rulebook's rules, from the firmware's graph-rule element files, read once:
 *                                   [{ number, name, status }] (story graph-operations-first-slice #50, ADR
 *                                   graph-operations-first-slice/0050); readBook(dir) reads a folder of them, and
 *                                   bookItems(dir) keeps each file's JSON (ADR graph-operations-first-slice/0051); bookDir()
 *                                   is the folder
 *   coverageOf({ ran, book, loaded, problems })  which of them didn't run, and why → { notRun, known }
 *   completeOf(coverage, notJudged) whether every rule ran and judged everything it counted
 *   idOf(rule, finding)             a finding's id, `<rule>:<node>:<12 hex>` (Decision 3)
 *   parseId(text)                   { rule, node, digest }, or unknown-violation
 *   answerOf(rule, finding)         a finding as check answers it
 *   the refusals both declare
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { refusal } = require('../../refusal');
const { loadRules } = require('../../rules');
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
const NOT_CHECKABLE = D('not-checkable', 409, 'A rule the check can\'t run yet: it declares no scan (A10.31 runs the rest)');
const UNKNOWN_VIOLATION = D('unknown-violation', 400, 'A violation that isn\'t a finding\'s id, <rule>:<tapestryKey>:<12 hex digits>, as rules check gives one');
const CHANGED_SINCE_CHECK = D('changed-since-check', 409, "A violation whose node breaks the rule differently now than when it was checked: its parents changed. The refusal gives the finding's id as it is now, so check again");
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
      const can = all.filter((r) => typeof r.scan === 'function').map((r) => r.name);
      throw refusal(NOT_CHECKABLE.code, `The rule ${name} can't be checked over the graph yet: it declares no scan. A10.31 will run it; today a check runs ${can.join(', ') || 'none'}. Nothing changed.`, { input });
    }
    out.push(rule);
  }
  return out;
}

/**
 * Each rule's scan, then its violations, over `read` → { judged, findings: [{ rule, finding }], notJudged: [{ rule, why,
 * count }] }. An entry a rule marks `unjudged: true` is a node it couldn't judge, not a finding: it is counted in
 * notJudged, by its code, and left out of judged (ADR graph-operations-first-slice/0047 Decision 5).
 */
async function findingsIn(read, scope, rules) {
  let judged = 0;
  const findings = [];
  const tally = new Map();
  for (const rule of rules) {
    const items = await rule.scan(read, scope);
    let unjudged = 0;
    for (const finding of await rule.violations(items, read)) {
      if (finding && finding.unjudged === true) {
        unjudged++;
        const at = `${rule.name}|${finding.code}`;
        const t = tally.get(at) || { rule: rule.name, why: String(finding.code), count: 0 };
        t.count++;
        tally.set(at, t);
        continue;
      }
      findings.push({ rule: rule.name, finding });
    }
    judged += items.length - unjudged;
  }
  findings.sort((a, b) => byKey(nodeKeyOf(a.finding), nodeKeyOf(b.finding)) || byKey(a.rule, b.rule) || byKey(idOf(a.rule, a.finding), idOf(b.rule, b.finding)));
  const notJudged = [...tally.values()].sort((a, b) => byKey(a.rule, b.rule) || byKey(a.why, b.why));
  return { judged, findings, notJudged };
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
 * book gave no rule.
 */
function coverageOf({ ran, book: rules, loaded, problems }) {
  const numbers = new Map(rules.filter((r) => r.status !== 'retired').map((r) => [r.name, r.number]));
  const failed = new Set(problems.map((p) => path.basename(String(p.file), '.js')));
  const code = new Map(loaded.map((r) => [r.name, r]));
  const names = [...new Set([...numbers.keys(), ...code.keys(), ...failed])].filter((n) => !ran.includes(n));
  const whyOf = (n) => (failed.has(n) ? 'not-loaded' : !code.has(n) ? 'no-code' : typeof code.get(n).scan !== 'function' ? 'no-scan' : 'not-asked');
  const numberOf = (n) => (Number.isInteger(numbers.get(n)) ? numbers.get(n) : null);
  const rank = (n) => (numberOf(n) === null ? Infinity : numberOf(n));
  names.sort((a, b) => (rank(a) === rank(b) ? byKey(a, b) : rank(a) - rank(b)));
  return { notRun: names.map((rule) => ({ rule, number: numberOf(rule), why: whyOf(rule) })), known: rules.length > 0 };
}

/** Whether every rule ran, and judged everything it counted. */
const completeOf = ({ notRun, known }, notJudged) => known && notRun.length === 0 && notJudged.length === 0;

const nodeKeyOf = (f) => (f && f.node && typeof f.node.tapestryKey === 'string' ? f.node.tapestryKey : (f && f.item && f.item.node) || '');

/**
 * A finding's id (Decision 3): the same for the same finding on the same graph, and new when the node's parents change.
 * A finding that carries a `key` (word-types-hold-concept-keys) is also told apart by that key and its concepts, so a
 * node's findings for two concepts have two ids; a finding with no `key`, as rule 11's, has the id it always had (ADR
 * graph-operations-first-slice/0047 Decision 5).
 */
function idOf(rule, finding) {
  const node = nodeKeyOf(finding);
  const parents = (finding.parents || []).map((p) => p.tapestryKey).sort(byKey);
  const about = typeof finding.key === 'string'
    ? { key: finding.key, concepts: (finding.concepts || []).map((c) => c && c.tapestryKey).filter((k) => typeof k === 'string').sort(byKey) }
    : {};
  const digest = crypto.createHash('sha256').update(JSON.stringify({ code: finding.code, node, parents, ...about })).digest('hex').slice(0, 12);
  return `${rule}:${node}:${digest}`;
}

/** A violation's parts, or unknown-violation. */
function parseId(text) {
  const m = new RegExp(`^([a-z][a-z0-9]*(?:-[a-z0-9]+)*):(${KEY_BODY}):([0-9a-f]{12})$`).exec(String(text));
  if (!m) throw refusal(UNKNOWN_VIOLATION.code, `${show(text)} isn't a finding's id. An id is <rule>:<tapestryKey>:<12 hex digits>, as rules check gives one. Nothing changed.`, { input: 'violation' });
  return { rule: m[1], node: m[2], digest: m[3] };
}

/** A finding as check answers it. */
function answerOf(rule, f) {
  return {
    id: idOf(rule, f), rule, code: f.code, message: f.message,
    node: f.node, primary: f.primary === true, concepts: f.concepts || [], parents: f.parents || [],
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
  required: ['id', 'rule', 'code', 'message', 'node', 'fix', 'choice'],
  properties: {
    id: { type: 'string', description: "The finding's id, <rule>:<tapestryKey>:<12 hex digits>, which rules repair takes as violation" },
    rule: { type: 'string' },
    code: { type: 'string', description: 'What breaks the rule, such as more-than-one-parent' },
    message: { type: 'string' },
    node: { type: 'object', description: 'The node, as reads answer one: tapestryKey, name, address, author, own' },
    primary: { type: 'boolean', description: "Whether the node is a concept's primary property" },
    concepts: { type: 'array', items: { type: 'object' }, description: 'The concepts whose trees hold it ({ tapestryKey, name, address, own, firmware }); for a primary property, its concept' },
    parents: { type: 'array', items: PARENT },
    key: { type: 'string', nullable: true, description: "word-types-hold-concept-keys: the key of the concept, in concepts, that the node's wordTypes lack; null for a rule whose findings aren't about a key" },
    fix: { type: 'object', nullable: true, description: 'What rules repair would do: { concept, removes: [{ type, from, to }], firmware }; null when it does nothing' },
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
    count: { type: 'integer', minimum: 1, description: 'How many items, across all pages' },
  },
});

/** One rule a check didn't run (ADR graph-operations-first-slice/0050). */
const NOT_RUN = Object.freeze({
  type: 'object',
  required: ['rule', 'number', 'why'],
  properties: {
    rule: { type: 'string', description: "The rule's name" },
    number: { type: 'integer', nullable: true, description: "Its number in the rulebook; null when that isn't known" },
    why: { type: 'string', enum: ['no-scan', 'no-code', 'not-loaded', 'not-asked'], description: "no-scan: the check can't run it yet; no-code: the rulebook has it and no rule file does, whatever else enforces it; not-loaded: its rule file failed to load, or was left out as invalid; not-asked: the call named other rules" },
  },
});

module.exports = {
  SCOPE_INPUT, RULES_INPUT, FINDING, NOT_JUDGED, NOT_RUN,
  UNKNOWN_SCOPE, UNKNOWN_RULE, NOT_CHECKABLE, UNKNOWN_VIOLATION, CHANGED_SINCE_CHECK, BAD_TARGET, FIRMWARE_CONCEPT,
  scopeOf, rulesNamed, findingsIn, bookItems, bookDir, readBook, rulebook, coverageOf, completeOf, idOf, parseId, answerOf, nodeKeyOf,
};
