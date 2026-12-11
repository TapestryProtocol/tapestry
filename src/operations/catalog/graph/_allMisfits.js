'use strict';
/**
 * graph list-misfits with no concept: every concept judged, each node against every concept that reaches it, a chunk
 * at a time, firmware's own nodes counted and listed apart (story graph-operations-first-slice #78; ADR
 * graph-operations-first-slice/0078 Decisions 1 to 5).
 *
 *   walkAll(read, { pov, limit, from }, { bounds, now })  → { page, firmwarePage, counts, firmwareCounts,
 *                                   firmwareProblem, conceptsNotJudged, conceptsNotJudgedMore, stopped, next }
 *   conceptsCountOf()               WG2: the concept headers, and how many have exactly one JSON schema node
 *   isWholePosition(p)              whether `p` is a position walkAll answered as `next`
 *   nodeSchema()                    the schema of one node named: _misfits.js's element, with concepts and conceptsMore
 *   CONCEPT_OUTCOMES                the values a concept's outcome takes in a node's concepts
 *   MAX_CONCEPTS, MAX_NOT_JUDGED    the caps on a node's concepts and on conceptsNotJudged, 50 each; read from this
 *                                   module's exports at each call, so a suite may shrink them
 *
 * Which nodes: _walk.js's WG1, every keyed node some concept's class thread reaches, each once, in tapestryKey order,
 * those the point of view keeps (Decision 2). Which concepts: _walk.js's conceptsOf, as graph search and graph
 * describe-node name a node's concepts (Decision 1). Each concept is sorted once a call, by one judge for the call:
 * one with no JSON schema node is judged against nothing; one whose schema is there and can't be used is named in
 * conceptsNotJudged; the rest are usable. The pairs of usable concepts are judged by the judgePairs of one _misfits.js
 * judge for the call (callJudge), which reads each node's JSON once a chunk and runs both rules; this module judges
 * nothing itself. The sorting keeps its own judge, so a usable concept's schema is read at most twice a call, once to
 * sort it and once to judge its pairs, and its enumerated fields once (ADR graph-operations-first-slice/0091 Decisions 1
 * and 2). Firmware's own nodes, marked as graph describe-node marks them (K.isFirmwareOwn, by the node's address and,
 * for the node of one of firmware's set links, its install record: ADR graph-operations-first-slice/0095), go in their
 * own list with their own counts (Decision 3).
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const R = require('../../reads');
const { WALK } = require('../rules/_rules');
const { types, reachedPageOf, conceptsOf } = require('./_walk');
const W = require('./_misfits');

const CONCEPT_OUTCOMES = Object.freeze(['fits', 'misfit', 'no-schema', 'not-judged']);
const COUNTS = Object.freeze(['judged', 'misfits', 'noJson', 'unreadable']);

/**
 * WG2: the concept headers, and how many have exactly one JSON schema node, its type as _schemas.js reads it (Decision
 * 5). Schema nodes are counted, not links, as schemaOf takes them by key: one node linked twice is one (review 78,
 * finding 12).
 */
function conceptsCountOf() {
  const { rel } = require('../../../lib/installedFirmware');
  return `MATCH (h:TapestryNode)
     WHERE (h:ConceptHeader OR h:ListHeader) AND NOT h:GraphChange
     OPTIONAL MATCH (h)<-[:${rel().SCHEMA}]-(js:JSONSchema)
     WITH h, count(DISTINCT js) AS schemas
     RETURN count(h) AS seen, count(CASE WHEN schemas = 1 THEN 1 END) AS withSchema`;
}

const isCount = (n) => Number.isInteger(n) && n >= 0;
const hasKeys = (p, keys) => !!p && typeof p === 'object' && !Array.isArray(p) && Object.keys(p).sort().join(',') === [...keys].sort().join(',');

/**
 * Whether `p` is a position walkAll answered as `next`: { after, judged, misfits, noJson, unreadable, firmware:
 * { judged, misfits, noJson, unreadable } }, key for key (Decision 2). A single-concept position has no firmware, so
 * this shape check guards the cursor's scope a second time. `after` is any text that isn't empty: it is the last key
 * the walk handled, and WG1 only compares it, so a node whose key isn't a UUID doesn't stop the pass (review 78,
 * finding 10).
 */
function isWholePosition(p) {
  return hasKeys(p, ['after', ...COUNTS, 'firmware'])
    && typeof p.after === 'string' && p.after.length > 0
    && COUNTS.every((c) => isCount(p[c]))
    && hasKeys(p.firmware, COUNTS) && COUNTS.every((c) => isCount(p.firmware[c]));
}

/** One node named: _misfits.js's element, with the concepts that reach it and whether there were more (Decision 5). */
function nodeSchema() {
  const base = W.elementSchema();
  return {
    ...base,
    properties: {
      ...base.properties,
      concepts: {
        type: 'array',
        description: `The concepts whose class threads reach it, by name, then tapestryKey, at most ${module.exports.MAX_CONCEPTS}, each with what was found: fits; misfit; no-schema, a concept with no schema that can be judged against; not-judged, a concept that could have been, for a node whose JSON couldn't be read. Only with no concept named`,
        items: {
          type: 'object',
          required: ['tapestryKey', 'name', 'outcome'],
          properties: {
            tapestryKey: { type: 'string', description: "The concept header's tapestryKey" },
            name: { type: 'string', nullable: true, description: "Its header's name, or null when it has none" },
            outcome: { type: 'string', enum: [...CONCEPT_OUTCOMES], description: 'fits, misfit, no-schema or not-judged' },
          },
        },
      },
      conceptsMore: { type: 'boolean', description: `True when more than ${module.exports.MAX_CONCEPTS} concepts reach it; its findings still name every concept it fails. Only with no concept named` },
    },
  };
}

/**
 * The walk over every concept, from the start or from where the last call stopped (Decisions 1 to 3) → { page,
 * firmwarePage, counts, firmwareCounts, firmwareProblem, conceptsNotJudged, conceptsNotJudgedMore, stopped, next }.
 *
 * `pov` is R.resolvePov's answer; `limit` the size of each list; `from` the position the last call answered as `next`,
 * or null to start. It reads up to `bounds.read` nodes at a time after the last one handled (WG1), names their concepts
 * (conceptsOf), sorts each concept this call hasn't met, and judges the pairs of usable concepts with the call's judge. Each
 * node goes to firmware's list when it is firmware's own, else to the other; the call stops page-full when the next
 * node it names has no room in its own list, item-limit when it has handled `bounds.items` nodes, and time-limit after
 * `bounds.ms`, the last two looked at between reads, as _misfits.js's walk does. `counts` and `firmwareCounts`, each
 * { judged, misfits, notJudged: { noJson, unreadable } }, run from the first page to the end of this one. `next` is
 * null at the end, else the last node handled and both sets of counts (isWholePosition).
 */
async function walkAll(read, { pov, limit, from = null }, { bounds = WALK, now = Date.now } = {}) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-misfits' whole walk: limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
  if (from !== null && !isWholePosition(from)) throw new Error(`graph list-misfits' whole walk: from must be a position the walk answered; got ${JSON.stringify(from)}`);
  const Sch = require('./_schemas');
  const K = require('./_concepts');
  const maxConcepts = module.exports.MAX_CONCEPTS;
  const maxNotJudged = module.exports.MAX_NOT_JUDGED;
  const started = now();

  let after = from ? from.after : null;
  const tally = (p) => Object.fromEntries(COUNTS.map((c) => [c, p ? p[c] : 0]));
  const own = tally(from);
  const fw = tally(from && from.firmware);
  let handled = 0;
  const page = [];
  const firmwarePage = [];

  // Firmware's own nodes, marked as graph describe-node marks one (K.isFirmwareOwn: its address, or for a set link's
  // node its shape and install record, WG1's relationshipLetter, cameFrom and installed; ADR 0095), the sets worked
  // out once a call: with no assistant key or an unreadable firmware folder they are empty, and the first problem is
  // answered (Decision 3).
  const firmwareNodes = K.firmwareNodeAddresses();
  const isFirmwareOwn = (row) => (typeof row.address === 'string' && !!row.address && (K.isFirmware(row.address) || firmwareNodes.addresses.has(row.address)))
    || (firmwareNodes.letterFiles.size > 0 && K.isFirmwareSetLink(row));

  // Each concept sorted once a call, by one judge (Decision 1): 'none' (no JSON schema node), 'broken' (named in
  // conceptsNotJudged) or 'usable'. A check of an empty JSON in its write form: fits null and not waiting is rule 7's
  // can't-judge, in its own words.
  const judge = Sch.judge(read);
  // The pairs' judge, one for the call beside the sorting's (ADR graph-operations-first-slice/0091 Decision 2): a schema
  // changed after the sorting is still seen when the concept's first pair is judged, and unsort below handles it.
  const judging = W.callJudge(read);
  const sortedConcepts = new Map();
  const notJudged = new Map();
  const sortConcept = async (concept, name) => {
    if (sortedConcepts.has(concept)) return sortedConcepts.get(concept);
    const r = await judge.check(concept, {}, { writing: true });
    let kind = 'usable';
    if (!Array.isArray(r.nodes) || !r.nodes.length) kind = 'none';
    else if (r.fits === null && !r.waiting) {
      kind = 'broken';
      notJudged.set(concept, { tapestryKey: concept, name, problem: r.problem });
    }
    sortedConcepts.set(concept, kind);
    return kind;
  };
  // A pair judgePairs answered no-schema, its schema changed since the sorting: the pair isn't judged, and the concept
  // joins conceptsNotJudged when it still has a schema node (Decision 1).
  const unsort = async (concept, name, problem) => {
    if (sortedConcepts.get(concept) !== 'usable') return;
    const s = await Sch.schemaOf(read, concept);
    const nodes = s.schema ? [s.node] : (s.nodes || []);
    if (nodes.length) {
      sortedConcepts.set(concept, 'broken');
      notJudged.set(concept, { tapestryKey: concept, name, problem });
    } else sortedConcepts.set(concept, 'none');
  };

  const countsOf = (c) => ({ judged: c.judged, misfits: c.misfits, notJudged: { noJson: c.noJson, unreadable: c.unreadable } });
  const answer = (stopped) => {
    const listed = [...notJudged.values()].sort((a, b) => (a.tapestryKey < b.tapestryKey ? -1 : a.tapestryKey > b.tapestryKey ? 1 : 0));
    return {
      page,
      firmwarePage,
      counts: countsOf(own),
      firmwareCounts: countsOf(fw),
      firmwareProblem: firmwareNodes.problems.length ? firmwareNodes.problems[0] : null,
      conceptsNotJudged: listed.slice(0, maxNotJudged),
      conceptsNotJudgedMore: listed.length > maxNotJudged,
      stopped,
      next: stopped ? { after, ...tally(own), firmware: tally(fw) } : null,
    };
  };

  const T = types();
  const params = R.trustParams(pov);
  for (let first = true; ; first = false) {
    if (!first) {
      if (handled >= bounds.items) return answer('item-limit');
      if (now() - started >= bounds.ms) return answer('time-limit');
    }
    // The read's size is a checked whole number, so it goes into the text: the driver would send a parameter as a float.
    const size = Math.max(1, Math.min(bounds.read, bounds.items - handled));
    // '' starts the walk: WG1 seeks the key index from $after, which a null would stop (ADR 0078 Measured).
    const rows = await read(reachedPageOf(T, size), { ...params, after: after === null ? '' : after });
    const reaching = rows.length ? await conceptsOf(read, rows.map((r) => r.tapestryKey), T) : new Map();
    for (const list of reaching.values()) for (const c of list) await sortConcept(c.tapestryKey, c.name);

    // The pairs of usable concepts, each node's in its concepts' order, judged together: each node's JSON read once.
    const pairs = [];
    for (const row of rows) for (const c of reaching.get(row.tapestryKey) || []) if (sortedConcepts.get(c.tapestryKey) === 'usable') pairs.push({ row, concept: c.tapestryKey });
    const entries = new Map();
    for (const e of pairs.length ? await judging.judgePairs(pairs) : []) {
      if (!entries.has(e.row.tapestryKey)) entries.set(e.row.tapestryKey, []);
      entries.get(e.row.tapestryKey).push(e);
    }
    for (const list of entries.values()) for (const e of list) if (e.outcome === 'no-schema') await unsort(e.concept, ((reaching.get(e.row.tapestryKey) || []).find((c) => c.tapestryKey === e.concept) || {}).name || null, e.problem);

    for (const row of rows) {
      const folded = fold(row, reaching.get(row.tapestryKey), entries.get(row.tapestryKey) || [], maxConcepts, pov);
      const firmware = isFirmwareOwn(row);
      const list = firmware ? firmwarePage : page;
      // The page is full for this node's list: it is the next call's first, judged again then.
      if (folded.node && list.length >= limit) return answer('page-full');
      after = row.tapestryKey;
      handled++;
      const c = firmware ? fw : own;
      if (folded.count === 'no-json') c.noJson++;
      else if (folded.count === 'unreadable-json') c.unreadable++;
      else if (folded.count === 'judged' || folded.count === 'misfit') {
        c.judged++;
        if (folded.count === 'misfit') c.misfits++;
      }
      if (folded.node) list.push(folded.node);
    }
    if (rows.length < size) return answer(null);
  }
}

/**
 * One node's entries folded into one (Decision 1; Implementation notes, step 5) → { count, node }: count is null for a
 * node passed over (gone, or reached by no concept that can be judged against), else 'judged', 'misfit', 'no-json' or
 * 'unreadable-json'; node is what is named, or null. `concepts` is conceptsOf's list for it (undefined when the node is
 * gone), `entries` judgePairs' answers for its usable pairs, in that list's order.
 */
function fold(row, concepts, entries, maxConcepts, pov) {
  if (!concepts || entries.some((e) => e.gone)) return { count: null, node: null };
  const judged = entries.filter((e) => e.outcome !== 'no-schema');
  if (!judged.length) return { count: null, node: null };
  const byConcept = new Map(judged.map((e) => [e.concept, e]));
  const unreadable = judged.find((e) => e.outcome === 'no-json' || e.outcome === 'unreadable-json');
  const misfit = !unreadable && judged.some((e) => e.outcome === 'misfit');
  const count = unreadable ? unreadable.outcome : misfit ? 'misfit' : 'judged';
  if (count === 'judged') return { count, node: null };
  const outcomeOf = (c) => {
    const e = byConcept.get(c.tapestryKey);
    if (!e) return 'no-schema';
    if (unreadable) return 'not-judged';
    return e.outcome === 'misfit' ? 'misfit' : 'fits';
  };
  return {
    count,
    node: {
      ...R.nodeOf(row, pov.own),
      // The node's, never a concept's: every section sits in the one JSON (ADR 0078 Context 4).
      keptIn: judged[0].keptIn,
      outcome: unreadable ? unreadable.outcome : 'misfit',
      findings: unreadable ? [] : judged.flatMap((e) => e.findings),
      problem: unreadable ? unreadable.problem : null,
      concepts: concepts.slice(0, maxConcepts).map((c) => ({ tapestryKey: c.tapestryKey, name: c.name, outcome: outcomeOf(c) })),
      conceptsMore: concepts.length > maxConcepts,
    },
  };
}

module.exports = { MAX_CONCEPTS: 50, MAX_NOT_JUDGED: 50, CONCEPT_OUTCOMES, conceptsCountOf, isWholePosition, nodeSchema, walkAll };
