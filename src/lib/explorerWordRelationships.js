/**
 * Pure state, address, formatting, and neighbor-kind helpers for a word's Relationships tab
 * (tapestry-explorer-connections #5; ADR tapestry-explorer-connections/0002 Decision 3).
 *
 * Pure CommonJS, zero requires and zero imports. Exposed to `ui/` via `@tapestry/explorerWordRelationships`.
 */

'use strict';

const PAGE_SIZE = 25;
const GO_TO_FROM = 41;
const PAGE_RE = /^[1-9][0-9]*$/;
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

const NEIGHBOR_KINDS = Object.freeze([
  'concept-header',
  'superset',
  'json-schema',
  'primary-property',
  'set-of-properties',
  'property-tree-graph',
  'concept-graph',
  'core-nodes-graph',
  'set',
  'property',
  'tapestry',
  'atom',
  'tapestry-value',
  'word',
  'placeholder',
  'person-node',
  'outside',
  'tag-node',
]);

const ROLE_LABELS = {
  'concept-header': 'concept header',
  superset: 'superset',
  'json-schema': 'JSON Schema',
  'primary-property': 'primary property',
  'set-of-properties': 'set of properties',
  'property-tree-graph': 'property tree graph',
  'concept-graph': 'concept graph',
  'core-nodes-graph': 'core nodes graph',
  set: 'set',
  property: 'property',
  tapestry: 'tapestry',
};

const fillTpl = (template, values = {}) => String(template).replace(/\{([^{}]+)\}/g, (_, k) => String(values[k] ?? ''));
const countText = (n) => Number(n || 0).toLocaleString('en-US');

/**
 * Display label for `"Its kind"` (Q1), sourced from WORDS.X183 / WORDS.X169 and B31 core terms.
 */
function kindLabel(kind, WORDS) {
  if (kind === 'word') return WORDS.X169[0];
  if (kind === 'tag-node') return WORDS.X169[1];
  if (kind === 'person-node') return WORDS.X169[3];
  if (kind === 'placeholder') return WORDS.X169[4];
  if (kind === 'outside') return WORDS.X169[5];
  if (kind === 'atom') return WORDS.X169[6];
  if (kind === 'tapestry-value') return WORDS.X169[7];
  if (kind === 'concept-header') return WORDS.X183[0];
  if (kind === 'superset') return WORDS.X183[1];
  if (kind === 'json-schema') return WORDS.X183[2];
  if (kind === 'property') return WORDS.X183[3];
  if (kind === 'set') return WORDS.X183[4];
  return ROLE_LABELS[kind] || WORDS.X169[5];
}

function readRelTypes(params) {
  const all = params.getAll('type');
  if (!all.length) return null;
  return [...new Set(all.filter((t) => t !== ''))].sort(byCode);
}

/**
 * Parse `{ types, outPage, inPage }` from `URLSearchParams`.
 * `types: null` means every type on (no `type` param); `types: []` means none chosen (empty `type=`).
 */
function readRelView(params) {
  const outRaw = params.get('outPage') || '';
  const inRaw = params.get('inPage') || '';
  return {
    types: readRelTypes(params),
    outPage: PAGE_RE.test(outRaw) ? Number(outRaw) : 1,
    inPage: PAGE_RE.test(inRaw) ? Number(inRaw) : 1,
  };
}

/**
 * Write `{ types, outPage, inPage }` back to a copy of `params`, preserving unrelated keys (`from`, `route`, etc.).
 */
function withRelView(params, view) {
  const next = new URLSearchParams(params);
  next.delete('type');
  next.delete('outPage');
  next.delete('inPage');
  if (Array.isArray(view.types)) {
    if (view.types.length) {
      for (const t of [...new Set(view.types)].sort(byCode)) next.append('type', t);
    } else {
      next.append('type', '');
    }
  }
  if (view.outPage > 1) next.set('outPage', String(view.outPage));
  if (view.inPage > 1) next.set('inPage', String(view.inPage));
  return next;
}

/**
 * Toggle a single type button across both tables and reset both table pages to 1.
 */
function toggleRelType(view, type, allTypes) {
  const universe = [...new Set(allTypes || [])].sort(byCode);
  const current = view.types === null ? universe : view.types;
  const set = new Set(current);
  if (set.has(type)) set.delete(type);
  else if (universe.includes(type)) set.add(type);
  const nextList = [...set].sort(byCode);
  const types = universe.length > 0 && nextList.length === universe.length ? null : nextList;
  return { types, outPage: 1, inPage: 1 };
}

/**
 * Settle URL state against the server answer: prune absent types, collapse to `null` when all are on,
 * and align `outPage`/`inPage` with clamped server offsets.
 */
function settleRelView(view, answer) {
  const universe = (answer && Array.isArray(answer.types) ? answer.types.map((t) => t.type) : []).sort(byCode);
  let types = view.types;
  if (Array.isArray(types)) {
    const filtered = [...new Set(types.filter((t) => universe.includes(t)))].sort(byCode);
    types = universe.length > 0 && filtered.length === universe.length ? null : filtered;
  }
  const pageFrom = (bucket, fallback) => {
    if (!bucket || typeof bucket.offset !== 'number') return fallback;
    return Math.floor(bucket.offset / PAGE_SIZE) + 1;
  };
  return {
    types,
    outPage: pageFrom(answer && answer.out, view.outPage),
    inPage: pageFrom(answer && answer.in, view.inPage),
  };
}

/**
 * Build the `URLSearchParams` query for `GET /api/tapestry/graph/list-node-relationships`.
 * Omits `types` when `view.types` is `null` or `[]` (so cold-loading `?type=` still loads totals and tag metadata).
 */
function requestOf(nodeKey, view) {
  const q = new URLSearchParams();
  q.set('node', nodeKey);
  q.set('pov', 'everyone');
  q.set('limit', String(PAGE_SIZE));
  if (view.outPage > 1) q.set('outOffset', String((view.outPage - 1) * PAGE_SIZE));
  if (view.inPage > 1) q.set('inOffset', String((view.inPage - 1) * PAGE_SIZE));
  if (Array.isArray(view.types) && view.types.length > 0) {
    for (const t of [...new Set(view.types)].sort(byCode)) q.append('types', t);
  }
  return q;
}

/**
 * Compute per-direction card rendering state (`empty-direction` L21, `no-chosen-types` X115, or `rows` + totals/pager).
 */
function tableState(direction, bucket, view, reading, asked, WORDS) {
  const dirIndex = direction === 'in' ? 1 : 0;
  const total = bucket && typeof bucket.total === 'number' ? bucket.total : 0;
  if (total === 0) {
    return {
      mode: 'empty-direction',
      message: WORDS.L21[dirIndex],
      page: 1,
      pages: 0,
      start: 0,
      end: 0,
      totalLine: null,
      showGoTo: false,
    };
  }
  const allOff = Array.isArray(view && view.types) && view.types.length === 0;
  const matched = bucket && typeof bucket.matched === 'number' ? bucket.matched : 0;
  if (allOff || matched === 0) {
    return {
      mode: 'no-chosen-types',
      message: WORDS.X115,
      page: 1,
      pages: 0,
      start: 0,
      end: 0,
      totalLine: null,
      showGoTo: false,
    };
  }
  const pages = Math.max(1, Math.ceil(matched / PAGE_SIZE));
  const offset = bucket && typeof bucket.offset === 'number' ? bucket.offset : 0;
  const page = Math.floor(offset / PAGE_SIZE) + 1;
  const rows = Array.isArray(bucket && bucket.relationships) ? bucket.relationships : [];
  const start = offset + 1;
  const end = offset + rows.length;
  const askedPageRaw = direction === 'in' ? asked && asked.inPage : asked && asked.outPage;
  const askedPage = Math.max(1, Math.min(pages, PAGE_RE.test(String(askedPageRaw || '')) ? Number(askedPageRaw) : page));

  let totalLine;
  if (reading) {
    const a = (askedPage - 1) * PAGE_SIZE + 1;
    const b = Math.min(askedPage * PAGE_SIZE, matched);
    totalLine = fillTpl(WORDS.X77, { a: countText(a), b: countText(b) });
  } else if (pages === 1) {
    totalLine = matched === 1 ? WORDS.L20[5] : fillTpl(WORDS.L20[4], { n: countText(matched) });
  } else if (start === matched) {
    totalLine = fillTpl(WORDS.X75, { n: countText(matched) });
  } else {
    totalLine = fillTpl(WORDS.X72, { a: countText(start), b: countText(end), n: countText(matched) });
  }

  return {
    mode: 'rows',
    message: null,
    page,
    pages,
    start,
    end,
    totalLine,
    showGoTo: pages >= GO_TO_FROM,
  };
}

/**
 * Footer paragraphs under the tables (`X139`, plus `X140` when `hasAuthor` is true).
 */
function tagFooterLines(tagCount, hasAuthor, WORDS) {
  const n = Math.max(0, Number(tagCount) || 0);
  const tagLine = n === 1
    ? WORDS.X139[1]
    : fillTpl(WORDS.X139[0], { n: countText(n) });
  return hasAuthor ? [tagLine, WORDS.X140] : [tagLine];
}

/**
 * Shown name descriptor for a neighbor node (`{ text, workedOut }`). A value node shows its value (ADR
 * node-reduction-verdict/0002 Decision 8).
 */
function neighborName(node) {
  if (node && typeof node.name === 'string' && node.name !== '') return { text: node.name, workedOut: false };
  if (node && typeof node.workedOutName === 'string' && node.workedOutName !== '') return { text: node.workedOutName, workedOut: true };
  return { text: node && node.kind === 'tapestry-value' ? node.tapestryKey : null, workedOut: false };
}

module.exports = {
  PAGE_SIZE,
  GO_TO_FROM,
  NEIGHBOR_KINDS,
  kindLabel,
  readRelView,
  withRelView,
  toggleRelType,
  settleRelView,
  requestOf,
  tableState,
  tagFooterLines,
  neighborName,
};
