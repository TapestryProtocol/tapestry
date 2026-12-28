/**
 * Pure Explorer search helpers (story tapestry-explorer-search-tapestries #1; ADR
 * tapestry-explorer-search-tapestries/0003 Decision 2): key-paste detection, URL building, no-route result links,
 * kind-line parts, word-start passage highlighting, and keyboard mark movement.
 *
 * Pure CJS, zero requires. Imported by Node suites and via `@tapestry/explorerSearch` in ui/vite.config.js.
 */

'use strict';

const MIN_CHARS = 2;
const PANEL_LIMIT = 8;
const PAGE_SIZE = 25;

const UUID_RE = /^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$/;
// Firmware v2's keys: a warp node's number, all of which are 99000 to 99999, or a weft's name and a number.
const NUMBER_RE = /^(?:99[0-9]{3}|[a-z][a-z0-9-]{0,62}#[1-9][0-9]{0,15})$/;

/**
 * Parse a pasted tapestryKey or `tapestry:<uuid>`. Returns it lowercased, or null. `v2` takes firmware v2's keys too; on
 * v1 no node has one, so a number is text to search for.
 */
function parseKeyInput(raw, { v2 = false } = {}) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = trimmed.toLowerCase().startsWith('tapestry:') ? trimmed.slice('tapestry:'.length) : trimmed;
  if (v2 && NUMBER_RE.test(candidate)) return candidate;
  return UUID_RE.test(candidate) ? candidate.toLowerCase() : null;
}

/** Build the GET URL for `graph search-explorer`, optionally scoped to one `tapestry`. */
function searchUrl(q, { limit = PAGE_SIZE, offset = 0, tapestry } = {}) {
  const params = new URLSearchParams();
  params.set('q', String(q || '').trim());
  if (typeof tapestry === 'string' && tapestry !== '') params.set('tapestry', tapestry);
  params.set('limit', String(limit));
  params.set('offset', String(offset));
  params.set('pov', 'everyone');
  return `/api/tapestry/graph/search-explorer?${params.toString()}`;
}

// A weft node's key stands in an address with its # written %23: a bare # would begin a fragment.
const inAddress = (key) => String(key).replace(/#/g, '%23');

/** Destination href for a search result row (always with no route: B25 / B13 rule f). */
function resultHref(item) {
  if (!item || !item.tapestryKey) return '/explorer/concepts';
  return item.kind === 'concept' ? `/explorer/concept/${inAddress(item.tapestryKey)}` : `/explorer/node/${inAddress(item.tapestryKey)}`;
}

function splitBold(template, values) {
  return String(template || '').split('**').map((seg, i) => {
    let text = seg;
    for (const [k, v] of Object.entries(values || {})) {
      text = text.split(`{${k}}`).join(String(v === undefined || v === null ? '' : v));
    }
    return { text, bold: i % 2 === 1 };
  }).filter((p) => p.text !== '');
}

/** Build kind line parts `[{ text, bold }]` for a search result row (`K3`, `K4`, `K5`, `K6`). */
function resultKindParts(item, WORDS) {
  if (!item || !WORDS) return [];
  if (item.kind === 'concept') {
    return item.hasSuperset === false
      ? [{ text: WORDS.K4, bold: false }]
      : [{ text: WORDS.K3.kind, bold: false }];
  }
  const concepts = Array.isArray(item.concepts) ? item.concepts : [];
  if (concepts.length === 1) {
    const label = concepts[0].name || WORDS.X84;
    return splitBold(WORDS.K5, { concept: label });
  }
  return splitBold(WORDS.K6, { n: concepts.length });
}

let wordSegmenter = null;
function getSegmenter() {
  if (!wordSegmenter && typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    wordSegmenter = new Intl.Segmenter('en', { granularity: 'word' });
  }
  return wordSegmenter;
}

function segmentWords(text) {
  const seg = getSegmenter();
  if (seg) {
    const out = [];
    for (const s of seg.segment(text)) {
      if (s.isWordLike) out.push({ segment: s.segment, index: s.index });
    }
    return out;
  }
  const out = [];
  const re = /[\p{L}\p{N}]+/gu;
  let m;
  while ((m = re.exec(text)) !== null) out.push({ segment: m[0], index: m.index });
  return out;
}

/**
 * Split `passage` into `[{ text, hit }]` where word-start prefixes matching any term in `terms`
 * are marked `hit: true`. Never highlights letters in the middle of a word.
 */
function highlightPassage(passage, terms) {
  const src = String(passage === undefined || passage === null ? '' : passage);
  if (!src) return [];
  const cleanTerms = (Array.isArray(terms) ? terms : [])
    .map((t) => String(t || '').trim().toLowerCase())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (!cleanTerms.length) return [{ text: src, hit: false }];

  const runs = [];
  let cursor = 0;
  for (const w of segmentWords(src)) {
    const lower = w.segment.toLowerCase();
    const match = cleanTerms.find((t) => lower.startsWith(t));
    if (!match) continue;
    if (w.index > cursor) runs.push({ text: src.slice(cursor, w.index), hit: false });
    const hitEnd = w.index + match.length;
    runs.push({ text: src.slice(w.index, hitEnd), hit: true });
    cursor = hitEnd;
  }
  if (cursor < src.length) runs.push({ text: src.slice(cursor), hit: false });
  return runs;
}

/** Cycle the marked result index on `ArrowDown` or `ArrowUp` (`-1` means none marked). */
function moveMark(current, count, key) {
  if (!Number.isInteger(count) || count <= 0) return -1;
  if (key === 'ArrowDown') return current < 0 || current >= count - 1 ? 0 : current + 1;
  if (key === 'ArrowUp') return current <= 0 ? count - 1 : current - 1;
  return current;
}

module.exports = {
  MIN_CHARS,
  PANEL_LIMIT,
  PAGE_SIZE,
  parseKeyInput,
  searchUrl,
  resultHref,
  resultKindParts,
  highlightPassage,
  moveMark,
};
