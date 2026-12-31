/**
 * Pure rules for the Explorer's left list panel and right preview panel (story tapestry-explorer-finish/1; ADR
 * tapestry-explorer-finish/0001; design guide B13, B14, B23, B34).
 *
 * Pure CommonJS with zero imports. Exposed to `ui/` via `@tapestry/explorerPanels` in ui/vite.config.js.
 */

'use strict';

const LIST_PAGE_SIZE = 25;
const LIST_PANEL_W = 256;
const PREVIEW_PANEL_W = 320;
const MIN_WORK_W = 640;
const FRAME_PAD_X = 64;
const OVER_AT = 1300;
const ONE_AT = 860;

const TABLE_TAB_MAP = {
  concepts: 'concepts',
  nodes: 'nodes',
  elements: 'elements',
  sets: 'sets',
  properties: 'properties',
  core: 'core',
  relationships: 'relationships',
};

const GRAPH_TABLES = new Set(['concepts', 'nodes']);

function byCode(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Whether `page` is itself a table page, search results page, or Advanced tab, where the list panel and toggle never show.
 */
function isTablePage(page) {
  if (!page || !page.kind) return true;
  if (page.kind === 'concepts' || page.kind === 'nodes' || page.kind === 'picture' || page.kind === 'health-audit' || page.kind === 'search') return true;
  if (page.tab === 'advanced') return true;
  if (page.kind === 'concept' && page.tab && page.tab !== 'overview') return true;
  return false;
}

/**
 * Extract the source table context from `page.route` (last `{ table }` step and its nearest preceding `{ concept }`
 * or `{ node }` step), or return null if the current page is ineligible or carries no table step.
 */
function listSourceOf(page, navState) {
  if (isTablePage(page)) return null;
  const route = Array.isArray(page && page.route) ? page.route : [];
  for (let i = route.length - 1; i >= 0; i--) {
    const step = route[i];
    if (step && step.table && TABLE_TAB_MAP[step.table]) {
      let conceptKey = null;
      let nodeKey = null;
      for (let j = i - 1; j >= 0; j--) {
        if (route[j] && route[j].concept) { conceptKey = route[j].concept; break; }
        if (route[j] && route[j].node) { nodeKey = route[j].node; break; }
      }
      return {
        table: step.table,
        conceptKey,
        nodeKey,
        route: route.slice(0, i + 1),
      };
    }
  }
  if (navState && navState.listContext && navState.listContext.table && TABLE_TAB_MAP[navState.listContext.table]) {
    return navState.listContext;
  }
  return null;
}

function canShowList(page, navState) {
  return Boolean(listSourceOf(page, navState));
}

function listHeadText({ conceptName = '', tableLabel, choiceLabel = null, WORDS, fill }) {
  if (conceptName && choiceLabel) {
    return fill(WORDS.X191, { concept: conceptName, table: tableLabel, choice: choiceLabel });
  }
  return [conceptName, tableLabel, choiceLabel].filter(Boolean).join(' · ');
}

function listRegionLabel({ conceptName = '', tableLabel, WORDS, fill }) {
  return fill(WORDS.L13, {
    table: tableLabel,
    concept: conceptName || WORDS.X8,
  });
}

function rowSearchText(row) {
  if (!row) return '';
  if (typeof row.searchText === 'string') return row.searchText;
  if (Array.isArray(row.lines) && row.lines.length) return row.lines.join(' ');
  return String(row.name || '');
}

function sliceListRows(rows, filterText = '', requestedPage = 1) {
  const all = Array.isArray(rows) ? rows : [];
  const q = String(filterText || '').trim().toLowerCase();
  const filtered = q ? all.filter((r) => rowSearchText(r).toLowerCase().includes(q)) : all;
  const matched = filtered.length;
  const pages = Math.max(1, Math.ceil(matched / LIST_PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(requestedPage) || 1), pages);
  const start = (page - 1) * LIST_PAGE_SIZE;
  return {
    rows: filtered.slice(start, start + LIST_PAGE_SIZE),
    total: all.length,
    matched,
    page,
    pages,
    emptyFilter: Boolean(q && matched === 0 && all.length > 0),
  };
}

function isCurrentListRow(row, page) {
  if (!row || !page || !row.target) return false;
  if (page.kind === 'concept' && row.target.concept) return row.target.concept === page.key;
  if (page.kind === 'node' && row.target.node) return row.target.node === page.key;
  if (page.kind === 'relationship' && row.target.relationship) {
    const r = row.target.relationship;
    return r.type === page.type && r.from === page.from && r.to === page.to;
  }
  return false;
}

function writeRouteSteps(steps) {
  return (steps || []).map((s) => {
    if (s.cut) return '~';
    if (s.table) return s.table;
    if (s.relationship) return `r-${s.relationship.type}-${s.relationship.from}-${s.relationship.to}`;
    if (s.concept) return `c-${s.concept}`;
    return s.node;
  }).join('.');
}

// A weft node's key stands in an address with its # written %23: a bare # would begin a fragment.
const inAddress = (key) => String(key).replace(/#/g, '%23');

function listRowAddress(row, source, currentPage) {
  const target = (row && row.target) || {};
  const route = Array.isArray(source && source.route) ? source.route : [];
  const tab = currentPage && currentPage.tab === 'relationships' ? 'relationships' : null;
  let path = '/explorer/concepts';
  const params = new URLSearchParams();

  if (target.concept) {
    path = `/explorer/concept/${inAddress(target.concept)}`;
  } else if (target.relationship) {
    const r = target.relationship;
    path = `/explorer/relationship/${r.type}/${inAddress(r.from)}/${inAddress(r.to)}`;
  } else if (target.node) {
    path = `/explorer/node/${inAddress(target.node)}${tab === 'relationships' ? '/relationships' : ''}`;
    const fromKey = target.from || ((source && (source.table === 'elements' || source.table === 'relationships')) ? source.conceptKey : null);
    if (fromKey) params.set('from', fromKey);
  }

  const singleConceptsRoute = target.concept && route.length === 1 && route[0].table === 'concepts';
  if (route.length > 0 && !singleConceptsRoute) {
    params.set('route', writeRouteSteps(route));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

function panelLayoutMode({ windowWidth = 1280, listOpen = false, previewOpen = false } = {}) {
  const needed = (listOpen ? LIST_PANEL_W : 0) + (previewOpen ? PREVIEW_PANEL_W : 0);
  const available = (Number(windowWidth) || 1280) - FRAME_PAD_X - needed;
  const floating = needed > 0 && available < MIN_WORK_W;
  return {
    floating,
    listFloat: Boolean(listOpen && floating),
    previewFloat: Boolean(previewOpen && floating),
  };
}

/**
 * How a page with a left column stands (ADR tapestry-explorer-finish/0007 Decision 4): the column 'beside' the content,
 * 'over' it, or all in 'one' column. It goes by the window alone. A panel that docks narrows the content and moves nothing
 * else (ADR tapestry-explorer-finish/0011 Decision 2).
 */
function pageArrangement({ windowWidth = 1280 } = {}) {
  const width = Number(windowWidth) || 1280;
  if (width <= ONE_AT) return 'one';
  return width <= OVER_AT ? 'over' : 'beside';
}

/**
 * Where a docked preview stands in the window (ADR tapestry-explorer-finish/0011 Decision 1). `start` is where the page's
 * content begins, from the top of the window, less than 0 once it has scrolled past; `bar` is the lower edge of the bar
 * that stays, `gap` the room under it, `foot` the room at the lower edge and `height` the window's height. `top` is where
 * the panel stops as the page moves, and `room` the most it can be high from where it stands now.
 */
function dockedPreview({ start, bar, gap, foot, height }) {
  const top = bar + gap;
  return { top, room: Math.max(0, height - foot - Math.max(top, start)) };
}

/**
 * Where a row of tabs `width` wide, which holds `content`, scrolls to: the tab that starts at `left` and is `tab` wide
 * stands in its middle, and neither end leaves a gap (ADR tapestry-explorer-finish/0009 Decision 2).
 */
function tabScroll({ width, content, left, tab }) {
  return Math.round(Math.max(0, Math.min(left - (width - tab) / 2, content - width)));
}

/**
 * How far the window scrolls so that a row and the sheet under it are in view together (ADR
 * tapestry-explorer-finish/0009 Decision 4). `top` is the row's upper edge and `bottom` the sheet's lower edge, from the
 * top of the window; `bar` is the height of the bar that stays there, and `gap` the least room at either end. A row and
 * a sheet that don't fit together keep the row, under the bar.
 */
function sheetScroll({ top, bottom, bar, height, gap }) {
  const most = top - bar - gap;
  return Math.round(most < 0 ? most : Math.min(most, Math.max(0, bottom + gap - height)));
}

function previewRowKey(target) {
  if (!target || !target.kind) return null;
  if (target.kind === 'concept') return `concept:${target.key}`;
  if (target.kind === 'relationship') {
    const r = target.relationship || {};
    return `rel:${r.type || target.type}:${r.from || target.from}:${r.to || target.to}`;
  }
  if (target.kind === 'dashed-join') return `join:${target.id}`;
  if (target.kind === 'own-properties') return `own:${target.conceptKey}`;
  if (target.key) return `node:${target.key}`;
  return null;
}

function previewSummaryKind(target) {
  if (!target || !target.kind) return null;
  if (target.kind === 'concept' && target.hasSuperset === false) return 'concept-no-superset';
  return target.kind;
}

/**
 * A set's row for its preview: the row as graph list-sets answers it, with `setsInside`, how many of the concept's sets
 * (`rows`, every page of that read) sit directly inside it. The read gives each set the sets that hold it, not a count.
 */
function setPreviewRow(row, rows) {
  const holds = (r) => Array.isArray(r.inside) && r.inside.some((s) => s && s.tapestryKey === row.tapestryKey);
  return { ...row, setsInside: rows.filter(holds).length };
}

/**
 * The bars of a preview, from the top concept down to the thing itself: `names`, and `choices`, for each bar what
 * threads.conceptThreads takes. Null where the page holds no such line: a kind that has none, a concept whose placement
 * isn't in, and a word of several concepts or of none. `placement` is the concept's, and `choice` the choice that holds
 * it (explorerConcepts.choiceOf). Where a word's concept sits is not known here, so its bars have null for a choice, and
 * no thread.
 */
function previewBars(target, kind, { name, placement = null, choice = null, noName }) {
  const said = (s) => (s && typeof s.name === 'string' && s.name !== '' ? s.name : noName);
  if (kind === 'concept' || kind === 'headers-concept') {
    if (!placement || !Array.isArray(placement.chain)) return null;
    const names = [...placement.chain.map(said).reverse(), name];
    return { names, choices: names.map(() => choice) };
  }
  if (kind !== 'word') return null;
  const listed = (target.row && Array.isArray(target.row.concepts) && target.row.concepts) || [];
  const of = target.fromConceptKey ? { name: target.fromConceptName } : listed.length === 1 ? listed[0] : null;
  return of ? { names: [said(of), name], choices: [null, null] } : null;
}

function cutValue300(text) {
  if (typeof text !== 'string') return '';
  if (text.length <= 300) return text;
  return `${text.slice(0, 300)}…`;
}

function cutPubkey8(pubkey) {
  if (typeof pubkey !== 'string' || !pubkey) return '';
  return `${pubkey.slice(0, 8)}…`;
}

module.exports = {
  LIST_PAGE_SIZE,
  LIST_PANEL_W,
  PREVIEW_PANEL_W,
  MIN_WORK_W,
  FRAME_PAD_X,
  GRAPH_TABLES,
  byCode,
  isTablePage,
  listSourceOf,
  canShowList,
  listHeadText,
  listRegionLabel,
  sliceListRows,
  isCurrentListRow,
  listRowAddress,
  panelLayoutMode,
  pageArrangement,
  dockedPreview,
  tabScroll,
  sheetScroll,
  previewRowKey,
  previewSummaryKind,
  setPreviewRow,
  previewBars,
  cutValue300,
  cutPubkey8,
};
