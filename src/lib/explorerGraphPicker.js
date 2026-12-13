/**
 * The graph picker (B3; story tapestry-explorer-search-tapestries #2; ADR tapestry-explorer-search-tapestries/0004):
 * pure model for kinds of graph, labels, and right-pane view state.
 *
 * Pure CJS with zero requires. Imported by the browser through `@tapestry/explorerGraphPicker`.
 */

'use strict';

const KINDS = Object.freeze([
  Object.freeze({ id: 'whole', index: 0, counted: false }),
  Object.freeze({ id: 'tapestry', index: 1, counted: true, countKey: 'tapestry' }),
  Object.freeze({ id: 'brain', index: 2, counted: true, countKey: 'brain' }),
  Object.freeze({ id: 'conceptGraph', index: 3, counted: true, countKey: 'conceptGraph' }),
  Object.freeze({ id: 'other', index: 4, counted: true, countKey: 'other' }),
]);

const DEFAULT_KIND = 'tapestry';

function graphsUrl() {
  return '/api/tapestry/graph/list-graphs?pov=everyone';
}

function pickerButtonLabel(graphKey, tapestryName, WORDS, fill) {
  if (!graphKey) return WORDS.X8;
  const label = typeof tapestryName === 'string' && tapestryName.length > 0 ? tapestryName : graphKey.slice(0, 8);
  return fill(WORDS.X9, { tapestry: label });
}

function searchBoxLabel(graphKey, tapestryName, WORDS, fill) {
  if (!graphKey) return WORDS.X10;
  const label = typeof tapestryName === 'string' && tapestryName.length > 0 ? tapestryName : graphKey.slice(0, 8);
  return fill(WORDS.X11, { tapestry: label });
}

function countForKind(kind, counts) {
  if (!kind || !kind.counted || !counts) return null;
  const v = counts[kind.countKey];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

function rightPaneModel(kindId, data, graphKey, WORDS, conceptsPathFn) {
  const kind = KINDS.find((k) => k.id === kindId) || KINDS[1];
  const heading = WORDS.X60[kind.index];
  const counts = (data && data.counts) || {};
  const tapestries = Array.isArray(data && data.tapestries) ? data.tapestries : [];

  if (kind.id === 'whole') {
    return {
      kind: 'whole',
      heading,
      items: [{ key: 'whole', name: WORDS.X8, href: conceptsPathFn(null), inView: !graphKey }],
      lines: [],
    };
  }

  if (kind.id === 'tapestry') {
    if (tapestries.length === 0) {
      return { kind: 'tapestry', heading, items: [], lines: [WORDS.X65] };
    }
    return {
      kind: 'tapestry',
      heading,
      items: tapestries.map((t) => ({
        key: t.tapestryKey,
        name: t.name || WORDS.X84,
        unnamed: !t.name,
        rawName: t.name || null,
        href: conceptsPathFn(t.tapestryKey),
        inView: graphKey === t.tapestryKey,
      })),
      lines: [],
    };
  }

  if (kind.id === 'brain') {
    const n = counts.brain || 0;
    return {
      kind: 'brain',
      heading,
      items: [],
      lines: n === 0 ? [WORDS.X61] : [WORDS.X62],
    };
  }

  if (kind.id === 'conceptGraph') {
    return {
      kind: 'conceptGraph',
      heading,
      items: [],
      lines: [WORDS.X62, WORDS.X63],
    };
  }

  // 'other'
  const n = counts.other || 0;
  return {
    kind: 'other',
    heading,
    items: [],
    lines: n === 0 ? [WORDS.X64] : [WORDS.X62, WORDS.X63],
  };
}

module.exports = {
  KINDS,
  DEFAULT_KIND,
  graphsUrl,
  pickerButtonLabel,
  searchBoxLabel,
  countForKind,
  rightPaneModel,
};
