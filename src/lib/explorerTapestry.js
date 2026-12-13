/**
 * Pure Tapestry-as-graph helpers (story tapestry-explorer-search-tapestries #4; ADR
 * tapestry-explorer-search-tapestries/0005 Decision 3): URL builder, `{graph}` phrase formatting (`W5`), `In by`
 * provenance labels (`X173`), missing-node row formatting (`X175`), missing totals (`X176`), client-side node filtering
 * & sorting for `TapestryNodesTable`, and node table column specs.
 *
 * Pure CJS, zero requires. Imported by Node suites and via `@tapestry/explorerTapestry` in ui/vite.config.js.
 */

'use strict';

const IN_BY_INDEX = Object.freeze({
  'tapestry-list': 1,
  'concept-graph': 2,
  'class-thread': 3,
});

/** Build the GET URL for `graph describe-tapestry`. */
function describeTapestryUrl(tapestryKey) {
  const params = new URLSearchParams();
  params.set('tapestry', String(tapestryKey || ''));
  params.set('pov', 'everyone');
  return `/api/tapestry/graph/describe-tapestry?${params.toString()}`;
}

/**
 * Format `{graph}` (`W5`): `"the whole graph"` when no tapestry name/key is active,
 * else `W5[1]` (`"the tapestry {tapestry}"`) filled with the tapestry's display name.
 */
function graphPhrase(tapestryName, WORDS) {
  const w5 = WORDS && Array.isArray(WORDS.W5) ? WORDS.W5 : ['the whole graph', 'the tapestry {tapestry}'];
  if (!tapestryName) return w5[0];
  return String(w5[1]).replace('{tapestry}', String(tapestryName));
}

/** Map backend `inBy` token (`'tapestry-list' | 'concept-graph' | 'class-thread'`) to `X173[1..3]`. */
function inByLabel(inBy, WORDS) {
  const list = WORDS && Array.isArray(WORDS.X173)
    ? WORDS.X173
    : ['In by', "the tapestry's list", "a concept's graph", 'a class thread'];
  const idx = IN_BY_INDEX[inBy];
  return idx ? list[idx] : list[3];
}

/** Format a missing listed entry row via `X175` (`"Not in this graph · {slug}"`). */
function missingLabel(entry, WORDS) {
  const template = (WORDS && WORDS.X175) || 'Not in this graph · {slug}';
  const slug = entry && (entry.slug || entry.uuid) ? (entry.slug || entry.uuid) : '';
  return String(template).replace('{slug}', String(slug));
}

/** Format `X176` (`"{n} listed, {m} in this graph"`). */
function tapestryNodesTotal(heldCount, missingCount, WORDS) {
  const template = (WORDS && WORDS.X176) || '{n} listed, {m} in this graph';
  const m = Number.isFinite(heldCount) ? heldCount : 0;
  const n = m + (Number.isFinite(missingCount) ? missingCount : 0);
  return String(template).replace('{n}', String(n)).replace('{m}', String(m));
}

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function shownNameOf(row) {
  if (!row) return '';
  if (typeof row.name === 'string' && row.name !== '') return row.name;
  if (typeof row.workedOutName === 'string' && row.workedOutName !== '') return row.workedOutName;
  return '';
}

function compareTapestryNodes(a, b, sort, dir, missingTemplate) {
  const sign = dir === 'desc' ? -1 : 1;
  if (sort === 'labels') {
    const la = a._missing ? '' : (Array.isArray(a.labels) ? a.labels.filter((l) => l !== 'TapestryNode').join(' ') : '');
    const lb = b._missing ? '' : (Array.isArray(b.labels) ? b.labels.filter((l) => l !== 'TapestryNode').join(' ') : '');
    const c = byCode(la.toLowerCase(), lb.toLowerCase()) || byCode(la, lb);
    if (c !== 0) return c * sign;
  }
  const grp = (r) => (r._missing ? 3 : (r.name ? 0 : (r.workedOutName ? 1 : 2)));
  const ga = grp(a);
  const gb = grp(b);
  if (ga !== gb) return ga - gb;
  const sa = a._missing ? String(missingTemplate || 'Not in this graph · {slug}').replace('{slug}', a.slug || a.uuid || '') : shownNameOf(a);
  const sb = b._missing ? String(missingTemplate || 'Not in this graph · {slug}').replace('{slug}', b.slug || b.uuid || '') : shownNameOf(b);
  const nameCmp = byCode(sa.toLowerCase(), sb.toLowerCase()) || byCode(sa, sb);
  if (nameCmp !== 0) return nameCmp * (sort === 'labels' ? 1 : sign);
  return byCode(String(a.tapestryKey || a.slug || a.uuid || ''), String(b.tapestryKey || b.slug || b.uuid || '')) * (sort === 'labels' ? 1 : sign);
}

/**
 * Filter and sort held nodes plus missing entries for `TapestryNodesTable`.
 * Missing rows appear only when no label filter is active and their displayed label (`X175`) matches `filter`.
 */
function filterTapestryNodes(heldNodes, missingEntries, { labels = [], filter = '', sort = 'name', dir = 'asc', WORDS } = {}) {
  const held = Array.isArray(heldNodes) ? heldNodes : [];
  const missing = Array.isArray(missingEntries) ? missingEntries : [];
  const labelSet = new Set(Array.isArray(labels) ? labels : []);
  const needle = String(filter || '').trim().toLowerCase();
  const missingTpl = WORDS && WORDS.X175;

  const matchingHeld = held.filter((node) => {
    if (labelSet.size > 0) {
      const nodeLabels = Array.isArray(node.labels) ? node.labels : [];
      if (!nodeLabels.some((l) => labelSet.has(l))) return false;
    }
    if (needle) {
      const shown = shownNameOf(node).toLowerCase();
      if (!shown.includes(needle)) return false;
    }
    return true;
  });

  const matchingMissing = labelSet.size > 0
    ? []
    : missing
      .map((entry, idx) => ({ ...entry, _missing: true, _index: idx }))
      .filter((entry) => {
        if (!needle) return true;
        return missingLabel(entry, WORDS).toLowerCase().includes(needle);
      });

  const combined = [...matchingHeld, ...matchingMissing];
  combined.sort((a, b) => compareTapestryNodes(a, b, sort, dir, missingTpl));

  return {
    rows: combined,
    heldCount: held.length,
    missingCount: missing.length,
    totalCount: held.length + missing.length,
    matchedCount: combined.length,
    hasMissing: missing.length > 0,
  };
}

/** Tapestry picture columns helper: re-exports the five columns of a tapestry Nodes table (`26/8/19/20/16/11`). */
function tapestryPictureCols() {
  return ['name', 'kind', 'labels', 'concepts', 'inBy', 'preview'];
}

module.exports = {
  describeTapestryUrl,
  graphPhrase,
  inByLabel,
  missingLabel,
  tapestryNodesTotal,
  filterTapestryNodes,
  tapestryPictureCols,
};
