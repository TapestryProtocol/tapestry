'use strict';
/**
 * graph search-explorer — Explorer global search with whole-word and word-start prefix matching, D53 non-concept
 * exclusions, Name -> Description -> Field ranking, all matched places, B11 concept placement, and offset/limit
 * paging (story tapestry-explorer-search-tapestries #1; ADR tapestry-explorer-search-tapestries/0003 Decision 1).
 *
 * Read-only: opens no write transaction and writes nothing.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { refusal } = require('../../refusal');
const X = require('./_search');
const { types, conceptsOf, isReachedWord, asCount } = require('./_walk');
const { KEY_PATTERN } = require('./_nodes');
const { isBarePlaceholder } = require('../export/_scope');
const { UNKNOWN_TAPESTRY, readTapestryScope } = require('./_tapestry');
const { placementGraph, conceptOrder, nameOrder } = require('./_conceptParts');
const { INDEX_NAME, indexState } = require('../../../lib/graph-search-index');

const SEARCH_NOT_READY = Object.freeze({
  code: 'search-not-ready',
  status: 409,
  when: `The full-text index ${INDEX_NAME} isn't there or isn't online yet.`,
});

const escapePrefix = (w) => String(w).replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, '\\$&');
const escapePhrase = (w) => `"${String(w).replace(/(["\\])/g, '\\$1')}"`;

function lucenePrefixQuery(terms) {
  return terms.map((w) => `(${escapePrefix(w)}* OR ${escapePhrase(w)})`).join(' OR ');
}

function queryTerms(q) {
  const raw = typeof q === 'string' ? q : '';
  const text = raw.trim();
  const { textProblem } = require('../../../lib/conceptNames');
  const why = textProblem(text);
  if (why) throw refusal(X.BAD_QUERY.code, `The q ${JSON.stringify(raw)} can't be searched for: ${why}.`, { input: 'q' });
  const terms = [...new Set(X.segments(text).map((s) => s.w))];
  if (!terms.length) throw refusal(X.BAD_QUERY.code, `The q ${JSON.stringify(text)} holds no word to search for.`, { input: 'q' });
  return { q: text, terms };
}

function isPlaceholderRow(row) {
  if (isBarePlaceholder({
    labels: row.labels,
    created_at: row.createdAt,
    name: row.rawName !== undefined ? row.rawName : row.name,
    tapestryValue: row.tapestryValue,
    content: row.content,
    tagCount: row.tagCount,
  })) return true;
  if (row.createdAt !== null && row.createdAt !== undefined) return false;
  const labels = Array.isArray(row.labels) ? row.labels : [];
  const addr = row.address;
  return typeof addr === 'string' && addr !== '' && labels.length === 1;
}

let readJsonOnce = null;
function jsonOf(raw) {
  if (raw === null || raw === undefined) return null;
  try {
    if (!readJsonOnce) readJsonOnce = require('./_fields').readJson;
    return readJsonOnce(raw).json;
  } catch {
    return null;
  }
}

/** Extract searchable texts for a node in Name (0) -> Description (1) -> Field (2) order. */
function explorerTextsOf(row) {
  const out = [];
  const put = (place, rank, text) => {
    if (typeof text === 'string' && text.trim()) out.push({ place, rank, text });
  };
  put('Name', 0, row && row.name);
  put('Description', 1, row && row.description);
  const json = jsonOf(row && row.json);
  if (json && typeof json === 'object' && !Array.isArray(json)) {
    for (const [section, body] of Object.entries(json)) {
      if (!body || typeof body !== 'object' || Array.isArray(body)) continue;
      for (const [key, value] of Object.entries(body)) {
        if (section === 'word' && key !== 'description') continue;
        const isDesc = key === 'description' && (section === 'word' || section === 'conceptHeader');
        const place = isDesc ? 'Description' : key;
        const rank = isDesc ? 1 : 2;
        if (typeof value === 'string') put(place, rank, value);
        else if (Array.isArray(value)) { for (const item of value) put(place, rank, item); }
        else if (value && typeof value === 'object') { for (const v2 of Object.values(value)) put(place, rank, v2); }
      }
    }
  }
  return out;
}

/**
 * Evaluate prefix matches across all texts of `row`. Returns null unless EVERY query term in `terms`
 * starts at least one word segment in `row`'s texts.
 */
function evaluateRow(row, terms) {
  const texts = explorerTextsOf(row);
  if (!texts.length) return null;
  const matchedTerms = new Set();
  const seenPlaces = new Set();
  const matchedTexts = [];

  for (const entry of texts) {
    const segs = X.segments(entry.text);
    const hitsHere = [];
    for (const seg of segs) {
      for (const term of terms) {
        if (seg.w.startsWith(term)) {
          hitsHere.push({ term, at: seg.at });
          matchedTerms.add(term);
        }
      }
    }
    if (!hitsHere.length) continue;
    const placeKey = entry.place.toLowerCase();
    const placesSeenKey = entry.rank === 0 ? 'name' : entry.rank === 1 ? 'description' : `field:${placeKey}`;
    if (!seenPlaces.has(placesSeenKey)) {
      seenPlaces.add(placesSeenKey);
      matchedTexts.push({ ...entry, firstAt: hitsHere[0].at, distinct: new Set(hitsHere.map((h) => h.term)).size });
    } else {
      matchedTexts.push({ ...entry, firstAt: hitsHere[0].at, distinct: new Set(hitsHere.map((h) => h.term)).size, duplicatePlace: true });
    }
  }

  if (matchedTerms.size < terms.length) return null;

  // Deduplicated places sorted Name (0) -> Description (1) -> first-seen field order (2)
  const ordered = [];
  const added = new Set();
  for (const r of [0, 1, 2]) {
    for (const m of matchedTexts) {
      if (m.rank !== r || m.duplicatePlace) continue;
      if (!added.has(m.place)) {
        added.add(m.place);
        ordered.push(m.place);
      }
    }
  }
  const topRank = Math.min(...matchedTexts.map((m) => m.rank));

  // Best passage: most distinct matched terms, preferring Description/field over bare Name on ties
  let best = matchedTexts[0];
  for (const cand of matchedTexts.slice(1)) {
    if (cand.distinct > best.distinct || (cand.distinct === best.distinct && best.rank === 0 && cand.rank > 0)) {
      best = cand;
    }
  }
  return {
    places: ordered,
    rank: topRank,
    passage: X.passageOf(best.text, best.firstAt),
  };
}

function nodesStatement() {
  return `CALL db.index.fulltext.queryNodes('${INDEX_NAME}', $lucene) YIELD node AS x, score
     OPTIONAL MATCH (p:TapestryNode)-[:HAS_TAG]->(x)
       WHERE x:NostrEventTag AND x.type IN ['json', 'name', 'description']
     WITH CASE WHEN x:NostrEventTag THEN p ELSE x END AS n, score
     WHERE n IS NOT NULL AND NOT n:NostrEventTag AND NOT n:GraphChange AND NOT n:NostrUser
       AND n.tapestryKey IS NOT NULL AND n.tapestryKey <> '{}'
     WITH n, sum(score) AS score
     ${R.trust('n', ['score'])}
     WITH n, score, counts ORDER BY score DESC, n.tapestryKey LIMIT ${X.BOUND + 1}
     WITH n, score, counts, COUNT { MATCH (n)-[:HAS_TAG]->(:NostrEventTag) } AS tagCount
     OPTIONAL MATCH (n)-[:HAS_TAG]->(j:NostrEventTag {type: 'json'})
     OPTIONAL MATCH (n)-[:HAS_TAG]->(d:NostrEventTag {type: 'description'})
     RETURN ${R.nodeColumns('n')},
            n.name AS rawName,
            n.tapestryValue AS tapestryValue,
            n.content AS content,
            tagCount,
            n:ConceptHeader OR n:ListHeader AS isHeader,
            n.created_at AS createdAt,
            labels(n) AS labels,
            head(collect(j.value)) AS json,
            head(collect(d.value)) AS description,
            score,
            counts`;
}

function notReady(state) {
  if (!state) return `graph search-explorer's index, ${INDEX_NAME}, isn't there yet.`;
  const pct = state.populationPercent === null ? '' : `: ${state.populationPercent}%`;
  return state.state === 'POPULATING'
    ? `graph search-explorer's index, ${INDEX_NAME}, is still filling${pct} (POPULATING).`
    : `graph search-explorer's index, ${INDEX_NAME}, isn't online: ${state.state}${pct}.`;
}

const MATCH = {
  type: 'object',
  required: [...R.NODE.required, 'kind', 'hasSuperset', 'concepts', 'places', 'passage'],
  properties: {
    ...R.NODE.properties,
    kind: { type: 'string', enum: ['concept', 'word'] },
    hasSuperset: { type: 'boolean' },
    concepts: {
      type: 'array',
      items: {
        type: 'object',
        required: ['tapestryKey', 'name'],
        properties: { tapestryKey: { type: 'string' }, name: { type: 'string', nullable: true } },
      },
    },
    places: { type: 'array', items: { type: 'string' } },
    passage: { type: 'string' },
  },
};

module.exports = {
  group: 'graph',
  name: 'search-explorer',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Explorer global search for concepts and words using whole-word and word-start prefix matching, Name -> Description -> Field ranking, and all matched places',
  description: [
    'Searches the whole graph — or a single tapestry when `tapestry` is passed — for concepts (`ConceptHeader`/`ListHeader`) and words whose name, description, or JSON fields hold every query word or word-start prefix, returning normalized query `words` and paged `results`.',
    'Excludes tag nodes, change entries, person nodes, placeholders, and nodes outside every concept (`D53`). Inside a `tapestry`, only nodes the tapestry holds are searched and only the tapestry\'s listed member concept headers keep `kind: \'concept\'` (element-only headers become `kind: \'word\'`). Ranks Name matches first, then Description matches, then field matches. Returns all matched `places`, a passage up to 200 characters, `concepts` ordered by B11 placement specificity, and total count with `offset`/`limit` paging.',
  ].join('\n\n'),
  inputs: {
    q: { schema: { type: 'string', maxLength: X.MAX_Q }, required: true, description: 'Query text to search for (whole word or word-start prefix)' },
    tapestry: { schema: { type: 'string', pattern: KEY_PATTERN }, description: 'Optional tapestry tapestryKey to scope the search to' },
    offset: { schema: { type: 'integer', minimum: 0, default: 0 }, description: 'Zero-based result offset' },
    limit: { schema: { type: 'integer', minimum: 1, maximum: 200, default: 25 }, description: 'Page size (1 to 200, default 25)' },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'Ranked Explorer search results page',
    schema: {
      type: 'object',
      required: ['q', 'words', 'offset', 'limit', 'total', 'complete', 'offloaded', 'pov', 'results'],
      properties: {
        q: { type: 'string' },
        words: { type: 'array', items: { type: 'string' } },
        offset: { type: 'integer', minimum: 0 },
        limit: { type: 'integer', minimum: 1 },
        total: { type: 'integer', minimum: 0 },
        complete: { type: 'boolean' },
        offloaded: { type: 'integer', minimum: 0 },
        pov: R.POV,
        results: { type: 'array', items: MATCH },
      },
    },
  },
  refusals: [X.BAD_QUERY, SEARCH_NOT_READY, UNKNOWN_TAPESTRY, R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const { q, terms } = queryTerms(inputs.q);
    const offset = Number.isInteger(inputs.offset) && inputs.offset >= 0 ? inputs.offset : 0;
    const limit = Number.isInteger(inputs.limit) && inputs.limit >= 1 ? inputs.limit : 25;
    const pov = await R.resolvePov(read, inputs.pov);
    const tapScope = inputs.tapestry ? await readTapestryScope(read, inputs.tapestry, pov) : null;

    const state = await indexState(read);
    if (!state || state.state !== 'ONLINE') throw refusal(SEARCH_NOT_READY.code, notReady(state));

    const T = types();
    const rawRows = await read(nodesStatement(), { lucene: lucenePrefixQuery(terms), ...R.trustParams(pov) });
    const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
    const best = [...rawRows].sort((a, b) => (b.score - a.score) || cmp(a.tapestryKey, b.tapestryKey));
    const complete = best.length <= X.BOUND;

    // Evaluate prefix match & deduplicate by tapestryKey
    const seenKeys = new Set();
    const keptHeaders = [];
    const keptNonHeaders = [];
    for (const row of best.slice(0, X.BOUND)) {
      if (row.counts !== true) continue;
      if (isPlaceholderRow(row)) continue;
      if (tapScope && !tapScope.inByMap.has(row.tapestryKey)) continue;
      if (seenKeys.has(row.tapestryKey)) continue;
      const ev = evaluateRow(row, terms);
      if (!ev) continue;
      seenKeys.add(row.tapestryKey);
      const item = { row, ...ev };
      const isMemberConcept = tapScope ? tapScope.memberHeaderSet.has(row.tapestryKey) : row.isHeader;
      if (isMemberConcept) keptHeaders.push(item);
      else keptNonHeaders.push(item);
    }

    // Check which kept concept headers have a trusted superset
    const headerKeys = keptHeaders.map((m) => m.row.tapestryKey);
    const supersetHeaders = new Set();
    if (headerKeys.length) {
      const sRows = await read(
        `MATCH (h:TapestryNode)-[:${T.INIT}]->(s:Superset)
         WHERE h.tapestryKey IN $headers
         WITH DISTINCT h.tapestryKey AS hKey, s
         ${R.trust('s', ['hKey'])}
         WHERE counts
         RETURN DISTINCT hKey`,
        { headers: headerKeys, ...R.trustParams(pov) },
      );
      for (const r of sRows) if (typeof r.hKey === 'string') supersetHeaders.add(r.hKey);
    }

    // Resolve concepts for non-headers and drop outside-every-concept nodes (D53)
    const nonHeaderKeys = keptNonHeaders.map((m) => m.row.tapestryKey);
    const conceptsByNode = nonHeaderKeys.length ? await conceptsOf(read, nonHeaderKeys, T) : new Map();
    const keptWords = keptNonHeaders.filter((m) => isReachedWord(conceptsByNode, m.row.tapestryKey));
    const needsPlacement = keptWords.some((m) => (conceptsByNode.get(m.row.tapestryKey) || []).length > 1);
    const pg = needsPlacement ? await placementGraph(read) : null;

    const allMatches = [
      ...keptHeaders.map((m) => ({
        ...R.nodeOf(m.row, pov.own),
        kind: 'concept',
        hasSuperset: supersetHeaders.has(m.row.tapestryKey),
        concepts: [],
        places: m.places,
        passage: m.passage,
        _rank: m.rank,
        _score: m.row.score,
      })),
      ...keptWords.map((m) => {
        const list = conceptsByNode.get(m.row.tapestryKey) || [];
        const orderedConcepts = list.length > 1 && pg ? conceptOrder(list, pg) : list;
        return {
          ...R.nodeOf(m.row, pov.own),
          kind: 'word',
          hasSuperset: false,
          concepts: orderedConcepts,
          places: m.places,
          passage: m.passage,
          _rank: m.rank,
          _score: m.row.score,
        };
      }),
    ];

    allMatches.sort((a, b) => (a._rank - b._rank) || (b._score - a._score) || nameOrder(a, b));

    const off = await read("MATCH (t:NostrEventTag {type: 'json'}) WHERE t.value STARTS WITH 'lmdb:' RETURN count(t) AS n", {});
    const page = allMatches.slice(offset, offset + limit).map(({ _rank, _score, ...rest }) => rest);

    return {
      q,
      words: terms,
      offset,
      limit,
      total: allMatches.length,
      complete,
      offloaded: off.length ? asCount(off[0].n) : 0,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      results: page,
    };
  },
  _readers: { nodesStatement, isPlaceholderRow },
};
