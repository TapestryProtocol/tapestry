'use strict';
/**
 * graph list-misfits' walk: one concept's elements, judged now, a chunk at a time (story dlist-watchlist #3; ADR
 * dlist-watchlist/0003 Decisions 2–4 and 6–8, and Amendment 1, which makes it a function that takes its bounds).
 *
 *   walk(read, { concept, pov, limit, from }, { bounds, now })  → { page, judged, misfits, notJudged: { noJson,
 *                                   unreadable }, stopped, next }
 *   callJudge(read)                 one call's judge → { judgePairs(pairs) }: every batch it judges shares one read and
 *                                   compile of each concept's schema and one read of its enumerated fields, for as long
 *                                   as the judge lives (ADR graph-operations-first-slice/0091 Decision 1). Both walks
 *                                   make one where their call starts and drop it with their answer
 *   judgePairs(read, pairs)         nodes judged now, each against one concept, by the same reads and rules as the walk,
 *                                   with a judge of its own: graph describe-node judges a node's concepts with it (ADR
 *                                   graph-operations-first-slice/0077 Decision 1)
 *   ELEMENT                         the schema of one element of a page
 *   OUTCOMES, KEPT_IN, STOPS        the values an element's outcome and keptIn, and an answer's stopped, take
 *   isPosition(p)                   whether `p` is a position a walk answered as `next`
 *
 * Which elements: list-elements' concept walk (_walk.js), each once, in tapestryKey order, those the point of view keeps
 * (Decision 2). Which JSON: the graph's, as the element writes read it, jsonFrom's view, never the derived cache
 * (Decision 3). Judged how: rule 7 (element-fits-schema) in its write form, { concept, json, record }, and rule 10
 * (enumerated-value-allowed) over { concept, json }, each over a chunk's items at once, and each finding matched back
 * to its element by its item (Decision 8). Rule 10 reads the owner's point of view, whatever `pov` is. Each finding is
 * _schemas.js's toleratedOf, tolerate's words and shape. A node with no JSON, or JSON that can't be read, is named
 * apart (Decision 4). A no-schema finding refuses the call, as the operation's own check does (Decision 5).
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const R = require('../../reads');
const { refusal } = require('../../refusal');
const { WALK } = require('../rules/_rules');
const { KEY_PATTERN } = require('./_nodes');
const { types, pageOf } = require('./_walk');

const RULE7 = 'element-fits-schema';
const RULE10 = 'enumerated-value-allowed';
const KEY = new RegExp(KEY_PATTERN);
const OUTCOMES = Object.freeze(['misfit', 'no-json', 'unreadable-json']);
const KEPT_IN = Object.freeze(['json-tag', 'beside']);
const STOPS = Object.freeze(['page-full', 'item-limit', 'time-limit']);

/** One element of a page: reads.js's NODE, where its section is kept, and what was found (Decision 7). */
function elementSchema() {
  const { TOLERATED_ITEM } = require('./_schemas');
  return {
    type: 'object',
    required: [...R.NODE.required, 'keptIn', 'outcome', 'findings', 'problem'],
    properties: {
      ...R.NODE.properties,
      keptIn: { type: 'string', enum: [...KEPT_IN], description: "Where its section for the concept is kept: json-tag, in its own JSON (one of the instance's own nodes); beside, in tapestryOwnSections, beside another author's letter or firmware's file" },
      outcome: { type: 'string', enum: [...OUTCOMES], description: "misfit: its JSON doesn't fit, and findings say how. no-json: it has no json tag and no section kept beside it, so its JSON isn't built yet. unreadable-json: its JSON can't be read, and problem says why. The last two aren't judged" },
      findings: { type: 'array', items: TOLERATED_ITEM, description: 'Every problem found, each as tolerated lists it: its rule, its code, the concept, the words a refusal of that rule uses, and its problems, each naming the field and what is wrong. Empty unless a misfit' },
      problem: { type: 'string', nullable: true, description: "Why it wasn't judged, for no-json and unreadable-json; null for a misfit" },
    },
  };
}

/** Whether `p` is a position a walk answered as `next`: { after, judged, misfits, noJson, unreadable }. */
function isPosition(p) {
  const count = (n) => Number.isInteger(n) && n >= 0;
  return !!p && typeof p === 'object' && !Array.isArray(p)
    && Object.keys(p).sort().join(',') === 'after,judged,misfits,noJson,unreadable'
    && typeof p.after === 'string' && KEY.test(p.after)
    && count(p.judged) && count(p.misfits) && count(p.noJson) && count(p.unreadable);
}

/**
 * One call's judge (ADR graph-operations-first-slice/0091 Decision 1) → { judgePairs(pairs) }, judgePairs below with
 * the judge's read. It makes one function with _schemas.js's sharing, kept to itself, and hands it to both rules as
 * their read: rule 7 then judges by the one schema judge of its store, reading and compiling each concept's schema the
 * first time a pair names the concept, and rule 10 reads each concept's enumerated fields of both forms once. Each
 * batch reads its nodes' JSON with the plain `read`, and rule 10 reads graph enumerate's references and the owner's point
 * of view each batch, and each firmware-form source once a call (story graph-operations-first-slice #123).
 * Nothing it holds outlives it: a call makes its own, never one at module level (Decision 5).
 */
function callJudge(read) {
  const shared = require('./_schemas').sharing(read);
  return {
    judgePairs: (pairs) => judgeWith(read, shared, pairs),
  };
}

/**
 * Nodes judged now, each against one concept (ADR graph-operations-first-slice/0077 Decision 1): `pairs` is a list of
 * { row, concept }, row a node's row with its tapestryKey, concept a concept header's tapestryKey. → one entry for each
 * pair, in order: { row, concept, keptIn, outcome, findings, problem }, or { row, concept, gone: true } for a node no
 * longer there. outcome is null for one that fits, misfit, no-json, unreadable-json, or no-schema when rule 7 finds the
 * concept's schema missing or broken, which no throw stands for: a pair with no-schema has no findings, rule 10's
 * dropped. Each node's JSON is read once, however many pairs name it; rule 7 and rule 10 each run once over every pair.
 * graph describe-node judges a node's concepts with it, and graph list-misfits its chunks with a judge of the same
 * making (callJudge), so the two agree. Each call has a judge of its own, whatever `read` it is given (ADR 0091
 * Decision 1).
 */
async function judgePairs(read, pairs) {
  return callJudge(read).judgePairs(pairs);
}

/** judgePairs' work: the nodes' JSON read with `read`, both rules run over `shared`, a judge's function from sharing. */
async function judgeWith(read, shared, pairs) {
  const M = require('./_memberships');
  const N = require('./_nodes');
  const Sch = require('./_schemas');
  const nodes = await M.nodesWithJson(read, pairs.map((p) => p.row.tapestryKey));
  // Each node's JSON, read once: { keptIn, json, record } (record, the install record's sections it carries), or
  // { keptIn, outcome, problem } for one that can't be judged.
  const views = new Map();
  const viewOf = (key) => {
    if (views.has(key)) return views.get(key);
    const got = nodes.get(key);
    let view = null;
    if (got) {
      const keptIn = M.keptIn(got.facts);
      try {
        const json = M.jsonFrom(got.facts, got.row, got.tags, keptIn, { letter: true });
        view = !json.jsonTags.length && !Object.keys(json.own).length
          ? { keptIn, outcome: 'no-json', problem: `${N.labelOf(got.facts)} has no json tag and no section kept beside it, so its JSON isn't built yet and there is nothing to judge.` }
          : { keptIn, json: json.view, record: got.facts.record };
      } catch (e) {
        if (!e || e.code !== M.UNREADABLE_JSON.code) throw e;
        view = { keptIn, outcome: 'unreadable-json', problem: e.message };
      }
    }
    views.set(key, view);
    return view;
  };
  const out = [];
  const items = [];
  for (const { row, concept } of pairs) {
    const view = viewOf(row.tapestryKey);
    // Gone between the walk's read and this one: nothing to judge, and nothing to name.
    if (!view) { out.push({ row, concept, gone: true }); continue; }
    if (view.outcome) { out.push({ row, concept, keptIn: view.keptIn, outcome: view.outcome, findings: [], problem: view.problem }); continue; }
    // Two items, one for each rule, so each finding is matched back by the item it gives (ADR dlist-watchlist/0003
    // Decision 8): never by a node key, since rule 7 reads an item with `node` as its check form.
    const entry = { row, concept, keptIn: view.keptIn, outcome: null, findings: [], problem: null, seven: { concept, json: view.json, record: view.record }, ten: { concept, json: view.json } };
    out.push(entry);
    items.push(entry);
  }
  if (items.length) {
    const seven = await Sch.findingsOf(shared, RULE7, items.map((e) => e.seven));
    const ten = await Sch.findingsOf(shared, RULE10, items.map((e) => e.ten));
    const of = new Map();
    for (const e of items) { of.set(e.seven, e); of.set(e.ten, e); }
    // Rule 7's first, then rule 10's, as tolerate runs them.
    for (const f of [...seven, ...ten]) {
      const e = of.get(f.item);
      if (!e) throw new Error(`${f.rule} gave a finding about an item it wasn't given: ${JSON.stringify(f).slice(0, 200)}`);
      if (e.outcome === 'no-schema') continue;
      if (f.code === 'no-schema') { e.outcome = 'no-schema'; e.problem = f.message; e.findings = []; continue; }
      e.findings.push(Sch.toleratedOf(f));
    }
    for (const e of items) if (e.outcome === null && e.findings.length) e.outcome = 'misfit';
  }
  for (const e of out) { delete e.seven; delete e.ten; }
  return out;
}

/**
 * A chunk's elements, judged against one concept by the call's judge (callJudge) → one entry for each row, in order:
 * { row, keptIn, outcome, findings, problem }, outcome null for one that fits. The judge's judgePairs with the one
 * concept; throws no-schema when rule 7 finds the concept's schema gone or broken.
 */
async function judgeChunk(judge, concept, rows) {
  const out = await judge.judgePairs(rows.map((row) => ({ row, concept })));
  const gone = out.find((e) => e.outcome === 'no-schema');
  if (gone) throw refusal('no-schema', gone.problem, { input: 'concept' });
  return out;
}

/**
 * The walk, from the start or from where the last call stopped (Decision 6; Amendment 1) → { page, judged, misfits,
 * notJudged: { noJson, unreadable }, stopped, next }.
 *
 * `concept` is a concept header's tapestryKey, already checked; `pov` is R.resolvePov's answer; `limit` the page's size;
 * `from` the position the last call answered as `next`, or null to start. It reads up to `bounds.read` elements at a
 * time after the last one handled, and judges them. It stops when the next element it names doesn't fit the page
 * (page-full), when it has handled `bounds.items` elements in this call (item-limit), or when `bounds.ms` milliseconds
 * have passed (time-limit); the last two are looked at between reads, so a call always reads once. A full page doesn't
 * end the call by itself: the walk goes on past elements that fit. `judged`, `misfits` and `notJudged` count from the
 * start up to the end of this page. `next` is null at the end, else { after, judged, misfits, noJson, unreadable }: the
 * last element handled, and the counts so far.
 */
async function walk(read, { concept, pov, limit, from = null }, { bounds = WALK, now = Date.now } = {}) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-misfits' walk: limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
  if (from !== null && !isPosition(from)) throw new Error(`graph list-misfits' walk: from must be a position the walk answered; got ${JSON.stringify(from)}`);
  const started = now();
  let after = from ? from.after : null;
  let judged = from ? from.judged : 0;
  let misfits = from ? from.misfits : 0;
  let noJson = from ? from.noJson : 0;
  let unreadable = from ? from.unreadable : 0;
  let handled = 0;
  const page = [];
  const answer = (stopped) => ({
    page,
    judged,
    misfits,
    notJudged: { noJson, unreadable },
    stopped,
    next: stopped ? { after, judged, misfits, noJson, unreadable } : null,
  });

  const T = types();
  const params = { key: concept, ...R.trustParams(pov) };
  // One judge for the call: the concept's schema read and compiled once, and its fields read once, however many chunks
  // the call reads (ADR graph-operations-first-slice/0091 Decision 1). A change made after its first read waits for the
  // next call (Decision 3).
  const judge = callJudge(read);
  for (let first = true; ; first = false) {
    if (!first) {
      if (handled >= bounds.items) return answer('item-limit');
      if (now() - started >= bounds.ms) return answer('time-limit');
    }
    // The read's size is a checked whole number, so it goes into the text: the driver would send a parameter as a float.
    const size = Math.max(1, Math.min(bounds.read, bounds.items - handled));
    const rows = await read(pageOf(T, { fromConcept: true, direct: false }, size), { ...params, after });
    const judgedRows = rows.length ? await judgeChunk(judge, concept, rows) : [];
    for (const x of judgedRows) {
      const named = !x.gone && x.outcome !== null;
      // The page is full: this element is the next call's first, judged again then.
      if (named && page.length >= limit) return answer('page-full');
      after = x.row.tapestryKey;
      handled++;
      if (x.gone) continue;
      if (x.outcome === 'no-json') noJson++;
      else if (x.outcome === 'unreadable-json') unreadable++;
      else {
        judged++;
        if (x.outcome === 'misfit') misfits++;
      }
      if (named) page.push({ ...R.nodeOf(x.row, pov.own), keptIn: x.keptIn, outcome: x.outcome, findings: x.findings, problem: x.problem });
    }
    if (rows.length < size) return answer(null);
  }
}

module.exports = { RULE7, RULE10, OUTCOMES, KEPT_IN, STOPS, elementSchema, isPosition, walk, callJudge, judgePairs };
