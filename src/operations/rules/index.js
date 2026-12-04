'use strict';
/**
 * The graph's rules, each defined once, one file each: src/operations/rules/<name>.js (story
 * graph-operations-foundation #4, ADR graph-operations-foundation/0004 Decision 4; design D3). The rules document,
 * docs/GRAPH_RULES.md, says what each one holds.
 *
 * A rule is a plain object:
 *   name        its file's name
 *   summary     one line: what it holds
 *   refuses     true for a guard that refuses a write; false for one that only reports (design §5, question 3)
 *   refusals    [{ code, status (4xx), when }]: what a write that breaks it is refused with
 *   violations  async (items, read) => [{ item, code, message }] — the rule's one definition. The write path calls it
 *               as a guard, with the write's items and its transaction's read; rules check (A10.31) calls it as a
 *               check, with a read session and the items its scan lists. A finding may carry more than these three.
 * and, optionally (story graph-operations-first-slice #45, ADR graph-operations-first-slice/0045 Decision 2):
 *   scan        async (read, scope, page) => items — the items a check over `scope` judges: { kind: 'graph' },
 *               { kind: 'concept', key } or { kind: 'node', key }. It lists; it never judges. rules check runs only a
 *               rule that has one. It lists one item for each subject, in the order of the subjects' text. With a
 *               `page`, { after, limit, inclusive }, it lists at most `limit` of them past the subject `after` (from it
 *               when `inclusive` is true; from the first when `after` is null); with none, every item (story
 *               graph-operations-first-slice #53, ADR graph-operations-first-slice/0053 Decision 3). pagedKeys and
 *               pageClauses below cut a list and a read that way.
 *   subjectOf   (item) => { kind, key } — what an item is about. `key` is text, or a list of texts for a subject with
 *               parts. Left out, an item is about one node, { kind: 'node', key: item.node } (ADR 0053 Decision 1).
 *   whole       true for a rule that compares its items with each other: rules check gives its scan no page, and
 *               judges every item in one call (ADR 0053 Decision 3). Its scan lists WHOLE_LIMIT items at most: past
 *               that, ceilingOf below lists one, which its violations counts as not judged, why too-many-to-compare
 *               (story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 9).
 *   fixes       true when a finding of this rule may carry a fix, which rules repair makes; rules list-rules answers it
 *               as `repaired` (ADR graph-operations-first-slice/0051 Decision 4).
 *
 * The loader reads the folder once. A rule that breaks a rule above is left out and reported, and a guard that names
 * it makes its declaration invalid. Loading opens nothing (ADR graph-operations-foundation/0001 Decision 10): a rule
 * requires what it reads when violations() runs.
 */

const fs = require('fs');
const path = require('path');

const FILE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*\.js$/;
const CODE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
let loaded = null;

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** Every rule `rule`, found in `<name>.js`, breaks, as sentences. */
function problemsOf(rule, name) {
  if (!isObject(rule)) return ['the file does not export a rule object'];
  const problems = [];
  if (rule.name !== name) problems.push(`its name ${JSON.stringify(rule.name)} must be ${JSON.stringify(name)}, the file's name`);
  if (typeof rule.summary !== 'string' || !rule.summary.trim()) problems.push('it has no summary');
  if (typeof rule.refuses !== 'boolean') problems.push('refuses must be true (it refuses a write) or false (it only reports)');
  if (!Array.isArray(rule.refusals)) problems.push('its refusals must be a list of { code, status, when }');
  else {
    for (const r of rule.refusals) {
      if (!isObject(r) || !CODE.test(String(r.code))) { problems.push(`a refusal's code ${JSON.stringify(r && r.code)} must be kebab-case`); continue; }
      if (!Number.isInteger(r.status) || r.status < 400 || r.status > 499) problems.push(`its refusal '${r.code}' must have a 4xx status`);
      if (typeof r.when !== 'string' || !r.when.trim()) problems.push(`its refusal '${r.code}' must say when it happens`);
    }
  }
  if (typeof rule.violations !== 'function') problems.push('it has no violations(items, read)');
  if (rule.fixes !== undefined && typeof rule.fixes !== 'boolean') problems.push('its fixes, when it has it, must be true or false');
  if (rule.scan !== undefined && typeof rule.scan !== 'function') problems.push('its scan, when it has one, must be a function scan(read, scope, page)');
  if (rule.subjectOf !== undefined && typeof rule.subjectOf !== 'function') problems.push('its subjectOf, when it has one, must be a function subjectOf(item)');
  if (rule.whole !== undefined && typeof rule.whole !== 'boolean') problems.push('its whole, when it has it, must be true or false');
  return problems;
}

/** Load the rules, once. → { rules, problems: [{ file, problem }] } */
function loadRules() {
  if (loaded) return loaded;
  const rules = [];
  const problems = [];
  for (const f of fs.readdirSync(__dirname).sort()) {
    if (f === 'index.js' || !FILE.test(f)) continue;
    const name = f.slice(0, -3);
    let rule;
    try {
      rule = require(path.join(__dirname, f));
    } catch (e) {
      problems.push({ file: `rules/${f}`, problem: `it failed to load: ${String((e && e.message) || e).split('\n')[0]}` });
      continue;
    }
    const issues = problemsOf(rule, name);
    if (issues.length) { problems.push({ file: `rules/${f}`, problem: issues.join('; ') }); continue; }
    rules.push(rule);
  }
  for (const p of problems) console.warn(`[operations] left out ${p.file}: ${p.problem}`);
  loaded = Object.freeze({ rules: Object.freeze(rules), problems: Object.freeze(problems) });
  return loaded;
}

/** The rule named `name`, or null. */
function findRule(name) {
  return loadRules().rules.find((r) => r.name === name) || null;
}

// ── what an item is about, and a scan's page (ADR graph-operations-first-slice/0053 Decisions 1 and 3) ──
const KIND = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/**
 * What `item` of `rule` is about → { kind, key }, the key as text: a node's tapestryKey, or a subject's parts, each
 * through encodeURIComponent and joined by `+`, so that no part holds `:` or `+`. An item that says nothing readable
 * is an error: the rule's scan or its subjectOf is wrong.
 */
function subjectOf(rule, item) {
  const said = rule && typeof rule.subjectOf === 'function' ? rule.subjectOf(item) : { kind: 'node', key: isObject(item) ? item.node : undefined };
  const kind = isObject(said) ? said.kind : undefined;
  const parts = isObject(said) ? (Array.isArray(said.key) ? said.key : [said.key]) : [];
  const name = (rule && rule.name) || 'a rule';
  if (typeof kind !== 'string' || !KIND.test(kind) || !parts.length || parts.some((p) => typeof p !== 'string' || !p)) {
    throw new Error(`${name}: an item's subject must be { kind, key }, the key text or a list of texts, none empty; got ${JSON.stringify(said)} for ${JSON.stringify(item)}`);
  }
  if (kind === 'node') {
    if (parts.length !== 1) throw new Error(`${name}: a subject of kind node has one key, a tapestryKey; got ${JSON.stringify(said)}`);
    return { kind, key: parts[0] };
  }
  return { kind, key: parts.map(encodeURIComponent).join('+') };
}

/** A subject's text, as an id and a cursor hold it: a node's key, or <kind>=<part>+<part>. */
const subjectText = (subject) => (subject.kind === 'node' ? subject.key : `${subject.kind}=${subject.key}`);

/** A subject's parts, as the rule gave them. */
const subjectParts = (subject) => (subject.kind === 'node' ? [subject.key] : String(subject.key).split('+').map(decodeURIComponent));

/** A page's limit, checked: a whole number from 1, or null for no page. */
function limitOf(page) {
  if (page === undefined || page === null) return null;
  if (!isObject(page) || !Number.isInteger(page.limit) || page.limit < 1) throw new Error(`a scan's page must be { after, limit, inclusive }, the limit a whole number from 1; got ${JSON.stringify(page)}`);
  return page.limit;
}

/** `keys`, each once and none empty, in order, cut to `page`: past `after` (from it when inclusive), at most `limit`; all of them with no page. */
function pagedKeys(keys, page) {
  const sorted = [...new Set(keys.filter((k) => typeof k === 'string' && k))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const limit = limitOf(page);
  if (limit === null) return sorted;
  const after = typeof page.after === 'string' ? page.after : null;
  const past = after === null ? sorted : sorted.filter((k) => (page.inclusive === true ? k >= after : k > after));
  return past.slice(0, limit);
}

/**
 * The parts of a read that pages by `expr`, a key's Cypher expression → { where, tail, params }: `where`, one condition
 * for the read's WHERE; `tail`, to follow its RETURN … AS key; and the parameters. The limit is checked and written into
 * the text, since the driver sends a JavaScript number as a float.
 */
function pageClauses(expr, page) {
  const limit = limitOf(page);
  // From the start, the read asks for keys past the empty one: a key that is missing or empty is no item, and left out
  // here it can't make a read short before the rule's end.
  if (limit === null) return { where: `${expr} > $after`, tail: ' ORDER BY key', params: { after: '' } };
  const after = typeof page.after === 'string' ? page.after : null;
  return {
    where: after === null ? `${expr} > $after` : `${expr} ${page.inclusive === true ? '>=' : '>'} $after`,
    tail: ` ORDER BY key LIMIT ${limit}`,
    params: { after: after === null ? '' : after },
  };
}

// ── a whole rule's ceiling (story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 9) ──
/** The most items a whole rule's scan lists, and so one call of its violations holds: the walk's item limit. Its read asks for one more. */
const WHOLE_LIMIT = 20000;
const TOO_MANY = 'too-many-to-compare';

/**
 * A whole rule's items from the rows its scan read: itemsOf(rows), or past WHOLE_LIMIT rows the first item alone,
 * marked `tooMany`. The rows are counted before itemsOf leaves any out, so 20,001 rows of which one has no key still
 * read as past the ceiling.
 */
function ceilingOf(rows, itemsOf = (x) => x) {
  const items = itemsOf(rows);
  return rows.length > WHOLE_LIMIT && items.length ? [{ ...items[0], tooMany: true }] : items;
}

/** Whether `item` is the one ceilingOf lists past the ceiling. */
const isPastCeiling = (item) => isObject(item) && item.tooMany === true;

/** What a whole rule gives for that item: an entry that isn't a finding, counted in notJudged as too-many-to-compare. */
function pastCeiling(rule, item) {
  return {
    item,
    unjudged: true,
    code: TOO_MANY,
    message: `${rule} compares its items with each other, and the graph holds more than ${WHOLE_LIMIT.toLocaleString('en-US')} of them, more than one call compares: it judged none`,
  };
}

module.exports = {
  loadRules, findRule, problemsOf, subjectOf, subjectText, subjectParts, pagedKeys, pageClauses,
  WHOLE_LIMIT, TOO_MANY, ceilingOf, isPastCeiling, pastCeiling,
};
