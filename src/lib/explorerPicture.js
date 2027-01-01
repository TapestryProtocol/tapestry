/**
 * Pure geometry, orthogonal gutter routing, filtering, Fit all plot layout, and zoom rules for the Explorer's graph
 * picture (story tapestry-explorer-search-tapestries/3; ADR tapestry-explorer-search-tapestries/0001 Decisions 2 and 3).
 *
 * Pure CJS, zero requires, zero imports. Imported by the browser through the `@tapestry/explorerPicture` alias in
 * ui/vite.config.js, and loaded directly by Node test suites.
 */

'use strict';

const CARD_W = 312;
const CARD_H = 72;
const PAIR_GAP = 96;
const PAIR_H = 240;
const BASE_COL_GUTTER = 96;
const COL_LANE_STEP = 16;
const BASE_ROW_GUTTER = 96;
const ROW_LANE_FIRST = 36;
const ROW_LANE_STEP = 40;
const WHOLE_GRAPH_COLS = 5;
const LABEL_CHAR_W = 8;
const LABEL_H = 16;
const TARGET_H = 44;
const DASHED_TARGET_W = 44;
const OWN_BTN_W = 144;
const OWN_BTN_TOP = 98;

const FIT_MARK_W = 56;
const FIT_HEADER_H = 16;
const FIT_GAP_H = 8;
const FIT_SUPERSET_H = 12;
const FIT_COL_PITCH = 80;
const FIT_ROW_PITCH = 60;
const FIT_NAME_BAND_H = 24;

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const DEFAULT_ZOOM_INDEX = 2;
const OPENING_TYPES = ['IS_THE_CONCEPT_FOR', 'IS_A_SUPERSET_OF'];

const ELLIPSIS = '\u2026';
const MAX_CARD_NAME = 70;
const ARROW_LEN = 8;
const ARROW_HALF = 4;
const SEG_PAD = 4;
const TARGET_STEP = 48;

function cutCardName(name) {
  if (typeof name !== 'string' || name.length === 0) return '';
  if (name.length > MAX_CARD_NAME) return `${name.slice(0, MAX_CARD_NAME - 1)}${ELLIPSIS}`;
  return name;
}

function shownNodeName(node, WORDS) {
  if (node && typeof node.name === 'string' && node.name.trim() !== '') {
    return cutCardName(node.name);
  }
  return WORDS.X84;
}

function matchesPictureFilter(pair, filterText) {
  const query = typeof filterText === 'string' ? filterText.trim().toLowerCase() : '';
  if (query === '') return true;
  const conceptName = pair && pair.concept && typeof pair.concept.name === 'string'
    ? pair.concept.name.toLowerCase()
    : '';
  return conceptName.includes(query);
}

function legendLines(x182) {
  const text = String(x182 || '');
  const splitAt = text.indexOf('. ');
  if (splitAt === -1) return [text];
  return [text.slice(0, splitAt + 1), text.slice(splitAt + 2)];
}

function ownConceptText(count, WORDS, fill) {
  if (typeof count !== 'number' || count <= 0) return null;
  if (count === 1) return WORDS.X184[1];
  return fill(WORDS.X184[0], { n: count.toLocaleString('en-US') });
}

function ownConceptLabel(count, conceptName, WORDS, fill) {
  const words = ownConceptText(count, WORDS, fill);
  if (words === null) return null;
  return fill(WORDS.L24, { words, concept: conceptName });
}

function nameFromMap(nodesByKey, key, WORDS) {
  const entry = nodesByKey && key ? nodesByKey[key] : null;
  if (entry && typeof entry.name === 'string' && entry.name.trim() !== '') return entry.name;
  return WORDS.X84;
}

function lineAccessibleName(edge, nodesByKey, WORDS, fill) {
  if (!edge) return '';
  if (edge.kind === 'dashed') {
    const concepts = Array.isArray(edge.concepts) ? edge.concepts : [];
    return fill(WORDS.L10, {
      a: nameFromMap(nodesByKey, concepts[0], WORDS),
      b: nameFromMap(nodesByKey, concepts[1], WORDS),
    });
  }
  if (edge.type === 'IS_THE_CONCEPT_FOR') {
    return fill(WORDS.RT5, {
      superset: nameFromMap(nodesByKey, edge.to, WORDS),
      concept: nameFromMap(nodesByKey, edge.from, WORDS),
    }).replace(/\*\*/g, '');
  }
  if (edge.type === 'IS_A_SUPERSET_OF') {
    return fill(WORDS.RT3, {
      'set B': nameFromMap(nodesByKey, edge.to, WORDS),
      'set A': nameFromMap(nodesByKey, edge.from, WORDS),
    });
  }
  if (edge.type === 'HAS_ELEMENT') {
    return fill(WORDS.RT4, {
      node: nameFromMap(nodesByKey, edge.to, WORDS),
      set: nameFromMap(nodesByKey, edge.from, WORDS),
    });
  }
  return '';
}

function unorderedPairKey(a, b) {
  return a < b ? `${a}\0${b}` : `${b}\0${a}`;
}

function visibleEdges({
  pairs = [],
  relationships = [],
  joins = [],
  pressedTypes = OPENING_TYPES,
  selectedConcept = null,
  way = [],
  scope = 'whole',
} = {}) {
  const pressed = new Set(pressedTypes || []);
  const pairByKey = new Map();
  for (const pair of pairs) {
    if (pair && pair.concept && pair.concept.tapestryKey) {
      pairByKey.set(pair.concept.tapestryKey, pair);
    }
  }

  const internal = [];
  const solid = [];
  for (const rel of relationships || []) {
    if (!rel || !pressed.has(rel.type)) continue;
    if (!pairByKey.has(rel.fromConcept) || !pairByKey.has(rel.toConcept)) continue;
    if (rel.type === 'IS_THE_CONCEPT_FOR') {
      const pair = pairByKey.get(rel.fromConcept);
      if (pair && pair.superset && rel.fromConcept === rel.toConcept) {
        internal.push(rel);
      }
      continue;
    }
    if (scope !== 'tapestry') {
      if (!way.includes(rel) && (selectedConcept === null || (rel.fromConcept !== selectedConcept && rel.toConcept !== selectedConcept))) {
        continue;
      }
    }
    solid.push(rel);
  }

  const drawnSolidPairs = new Set();
  for (const rel of solid) {
    if (rel.fromConcept !== rel.toConcept) {
      drawnSolidPairs.add(unorderedPairKey(rel.fromConcept, rel.toConcept));
    }
  }

  const dashed = [];
  for (const join of joins || []) {
    if (!join || !Array.isArray(join.concepts) || join.concepts.length !== 2) continue;
    const [a, b] = join.concepts;
    if (!a || !b || a === b) continue;
    if (!pairByKey.has(a) || !pairByKey.has(b)) continue;
    if (scope !== 'tapestry') {
      if (selectedConcept === null || (a !== selectedConcept && b !== selectedConcept)) continue;
    }
    if (drawnSolidPairs.has(unorderedPairKey(a, b))) continue;
    dashed.push(join);
  }

  return { internal, solid, dashed };
}

function arrowHeadPath(x1, y1, x2, y2) {
  if (x1 === x2) {
    if (y2 >= y1) {
      return `M ${x2} ${y2} L ${x2 - ARROW_HALF} ${y2 - ARROW_LEN} L ${x2 + ARROW_HALF} ${y2 - ARROW_LEN} Z`;
    }
    return `M ${x2} ${y2} L ${x2 - ARROW_HALF} ${y2 + ARROW_LEN} L ${x2 + ARROW_HALF} ${y2 + ARROW_LEN} Z`;
  }
  if (x2 >= x1) {
    return `M ${x2} ${y2} L ${x2 - ARROW_LEN} ${y2 - ARROW_HALF} L ${x2 - ARROW_LEN} ${y2 + ARROW_HALF} Z`;
  }
  return `M ${x2} ${y2} L ${x2 + ARROW_LEN} ${y2 - ARROW_HALF} L ${x2 + ARROW_LEN} ${y2 + ARROW_HALF} Z`;
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function buildSegments(points, kind, accessibleName) {
  const segments = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    if (x1 === x2 && y1 === y2) continue;
    segments.push({ x1, y1, x2, y2 });
  }
  return segments.map((seg, idx) => {
    const isLast = idx === segments.length - 1;
    const minX = Math.min(seg.x1, seg.x2);
    const maxX = Math.max(seg.x1, seg.x2);
    const minY = Math.min(seg.y1, seg.y2);
    const maxY = Math.max(seg.y1, seg.y2);
    const horiz = seg.y1 === seg.y2;
    const box = horiz
      ? { x: minX, y: seg.y1 - SEG_PAD, width: Math.max(1, maxX - minX), height: SEG_PAD * 2 }
      : { x: seg.x1 - SEG_PAD, y: minY, width: SEG_PAD * 2, height: Math.max(1, maxY - minY) };
    const lx1 = seg.x1 - box.x;
    const ly1 = seg.y1 - box.y;
    const lx2 = seg.x2 - box.x;
    const ly2 = seg.y2 - box.y;
    let sx2 = lx2;
    let sy2 = ly2;
    let arrowPath = null;
    if (kind === 'solid' && isLast) {
      arrowPath = arrowHeadPath(lx1, ly1, lx2, ly2);
      const trim = Math.min(ARROW_LEN - 2, horiz ? Math.abs(lx2 - lx1) : Math.abs(ly2 - ly1));
      if (horiz) sx2 = lx2 > lx1 ? lx2 - trim : lx2 + trim;
      else sy2 = ly2 > ly1 ? ly2 - trim : ly2 + trim;
    }
    return {
      x1: seg.x1,
      y1: seg.y1,
      x2: seg.x2,
      y2: seg.y2,
      box,
      path: `M ${lx1} ${ly1} L ${sx2} ${sy2}`,
      arrowPath,
      ariaLabel: isLast ? accessibleName : null,
      ariaHidden: !isLast,
    };
  });
}

function simplifyPoints(rawPoints) {
  const clean = [];
  for (const pt of rawPoints) {
    if (clean.length === 0) {
      clean.push(pt);
      continue;
    }
    const prev = clean[clean.length - 1];
    if (prev[0] === pt[0] && prev[1] === pt[1]) continue;
    if (clean.length >= 2) {
      const prev2 = clean[clean.length - 2];
      const sameX = prev2[0] === prev[0] && prev[0] === pt[0];
      const sameY = prev2[1] === prev[1] && prev[1] === pt[1];
      if (sameX || sameY) {
        clean[clean.length - 1] = pt;
        continue;
      }
    }
    clean.push(pt);
  }
  return clean;
}

function segmentLength(seg) {
  return Math.abs(seg.x2 - seg.x1) + Math.abs(seg.y2 - seg.y1);
}

function chooseColumnGutterForPair(cA, cB, cols) {
  if (cA < cB) return cB - 1;
  if (cA > cB) return cB;
  if (cA < cols - 1) return cA;
  if (cols > 1) return cA - 1;
  return 0;
}

function colGutterWidth(laneCount) {
  return Math.max(BASE_COL_GUTTER, (laneCount + 1) * COL_LANE_STEP);
}

function colLaneOffset(laneIndex, laneCount, gutterWidth) {
  const span = Math.max(0, laneCount - 1) * COL_LANE_STEP;
  const start = Math.floor((gutterWidth - span) / 2);
  return start + laneIndex * COL_LANE_STEP;
}

function rowGutterHeight(laneCount, allowZero) {
  if (allowZero && laneCount === 0) return 0;
  if (laneCount <= 2) return BASE_ROW_GUTTER;
  return BASE_ROW_GUTTER + (laneCount - 2) * ROW_LANE_STEP;
}

function rowLaneOffset(laneIndex) {
  return ROW_LANE_FIRST + laneIndex * ROW_LANE_STEP;
}

function placeSolidLabelAndTarget(line, text, cards, labels, ownButtons, targets) {
  const labelW = text.length * LABEL_CHAR_W;
  const targetH = TARGET_H;
  const targetTopOffset = Math.floor((targetH - LABEL_H) / 2);
  const blockers = [...cards, ...ownButtons, ...targets];

  // Collect horizontal segments in row gutters (longest first), then vertical segments as fallback.
  const horizSegs = line.segments
    .filter((s) => s.y1 === s.y2)
    .sort((a, b) => segmentLength(b) - segmentLength(a));
  const vertSegs = line.segments
    .filter((s) => s.x1 === s.x2)
    .sort((a, b) => segmentLength(b) - segmentLength(a));

  const tryRect = (lx, ly, requireNoCards) => {
    const labelRect = { x: lx, y: ly, width: labelW, height: LABEL_H };
    const targetRect = { x: lx, y: ly - targetTopOffset, width: labelW, height: targetH };
    if (targets.some((t) => rectsOverlap(targetRect, t))) return null;
    if (labels.some((l) => rectsOverlap(labelRect, l))) return null;
    if (requireNoCards && (cards.some((c) => rectsOverlap(labelRect, c)) || ownButtons.some((o) => rectsOverlap(targetRect, o)))) {
      return null;
    }
    return { labelRect, targetRect };
  };

  for (const requireNoCards of [true, false]) {
    for (const seg of horizSegs) {
      const minX = Math.min(seg.x1, seg.x2);
      const maxX = Math.max(seg.x1, seg.x2);
      const midX = Math.round((minX + maxX) / 2 - labelW / 2);
      const baseY = seg.y1 - 28;
      const offsets = [0];
      const maxSteps = Math.max(1, Math.ceil((maxX - minX) / TARGET_STEP) + 2);
      const dirStart = seg.x1 <= seg.x2 ? -1 : 1;
      for (let step = 1; step <= maxSteps; step++) {
        offsets.push(dirStart * step * TARGET_STEP);
      }
      for (let step = 1; step <= maxSteps; step++) {
        offsets.push(-dirStart * step * TARGET_STEP);
      }
      for (const dx of offsets) {
        const lx = Math.max(0, midX + dx);
        const placed = tryRect(lx, baseY, requireNoCards);
        if (placed) return placed;
      }
    }

    for (const seg of vertSegs) {
      const minY = Math.min(seg.y1, seg.y2);
      const maxY = Math.max(seg.y1, seg.y2);
      const midY = Math.round((minY + maxY) / 2 - LABEL_H / 2);
      const baseX = seg.x1 + 12;
      const offsets = [0];
      const maxSteps = Math.max(1, Math.ceil((maxY - minY) / TARGET_STEP) + 1);
      const dirStart = seg.y1 <= seg.y2 ? -1 : 1;
      for (let step = 1; step <= maxSteps; step++) offsets.push(dirStart * step * TARGET_STEP);
      for (let step = 1; step <= maxSteps; step++) offsets.push(-dirStart * step * TARGET_STEP);
      for (const dy of offsets) {
        const ly = Math.max(0, midY + dy);
        const placed = tryRect(baseX, ly, requireNoCards);
        if (placed) return placed;
      }
    }
  }

  // Guaranteed non-overlapping fallback along main segment.
  const main = horizSegs[0] || vertSegs[0] || line.segments[0];
  let lx = Math.max(0, Math.round((main.x1 + main.x2) / 2 - labelW / 2));
  const ly = Math.max(targetTopOffset, main.y1 === main.y2 ? main.y1 - 28 : Math.round((main.y1 + main.y2) / 2 - LABEL_H / 2));
  while (blockers.some((b) => rectsOverlap({ x: lx, y: ly - targetTopOffset, width: labelW, height: targetH }, b))) {
    lx += TARGET_STEP;
  }
  return {
    labelRect: { x: lx, y: ly, width: labelW, height: LABEL_H },
    targetRect: { x: lx, y: ly - targetTopOffset, width: labelW, height: targetH },
  };
}

function placeDashedTarget(line, cards, labels, ownButtons, targets) {
  const halfW = DASHED_TARGET_W / 2;
  const halfH = TARGET_H / 2;

  // Order segments by length descending (main segment first).
  const orderedSegs = line.segments
    .map((seg, index) => ({ seg, len: segmentLength(seg), index }))
    .sort((a, b) => b.len - a.len || a.index - b.index)
    .map((item) => item.seg);

  const candidatesFor = (seg) => {
    const horiz = seg.y1 === seg.y2;
    const len = segmentLength(seg);
    const midX = (seg.x1 + seg.x2) / 2;
    const midY = (seg.y1 + seg.y2) / 2;
    const list = [{ cx: Math.round(midX), cy: Math.round(midY) }];
    const steps = Math.max(1, Math.floor((len / 2) / TARGET_STEP));
    const dir = horiz ? (seg.x1 <= seg.x2 ? -1 : 1) : (seg.y1 <= seg.y2 ? -1 : 1);
    for (let s = 1; s <= steps; s++) {
      const delta = dir * s * TARGET_STEP;
      list.push({
        cx: Math.round(horiz ? midX + delta : midX),
        cy: Math.round(horiz ? midY : midY + delta),
      });
    }
    for (let s = 1; s <= steps; s++) {
      const delta = -dir * s * TARGET_STEP;
      list.push({
        cx: Math.round(horiz ? midX + delta : midX),
        cy: Math.round(horiz ? midY : midY + delta),
      });
    }
    return list;
  };

  const fits = (rect, checkCards) => {
    if (rect.x < 0 || rect.y < 0) return false;
    if (targets.some((t) => rectsOverlap(rect, t))) return false;
    if (labels.some((l) => rectsOverlap(rect, l))) return false;
    if (ownButtons.some((o) => rectsOverlap(rect, o))) return false;
    if (checkCards && cards.some((c) => rectsOverlap(rect, c))) return false;
    return true;
  };

  for (const checkCards of [true, false]) {
    for (const seg of orderedSegs) {
      for (const pt of candidatesFor(seg)) {
        const rect = { x: pt.cx - halfW, y: pt.cy - halfH, width: DASHED_TARGET_W, height: TARGET_H };
        if (fits(rect, checkCards)) return rect;
      }
    }
  }

  // Last-resort guaranteed non-overlapping placement along the main segment direction.
  const main = orderedSegs[0];
  let cx = Math.round((main.x1 + main.x2) / 2);
  let cy = Math.round((main.y1 + main.y2) / 2);
  const horiz = main.y1 === main.y2;
  for (let s = 1; s <= 100; s++) {
    const rect = {
      x: Math.max(0, (horiz ? cx + s * TARGET_STEP : cx) - halfW),
      y: Math.max(0, (horiz ? cy : cy + s * TARGET_STEP) - halfH),
      width: DASHED_TARGET_W,
      height: TARGET_H,
    };
    if (!targets.some((t) => rectsOverlap(rect, t))) return rect;
  }
  return { x: Math.max(0, cx - halfW), y: Math.max(0, cy - halfH), width: DASHED_TARGET_W, height: TARGET_H };
}

function layoutGraphPicture({
  pairs = [],
  relationships = [],
  joins = [],
  pressedTypes = OPENING_TYPES,
  selectedConcept = null,
  way = [],
  filterText = '',
  cols = WHOLE_GRAPH_COLS,
  scope = 'whole',
  WORDS,
  fill,
} = {}) {
  const colCount = Math.max(1, Number(cols) || WHOLE_GRAPH_COLS);
  const n = pairs.length;
  if (n === 0) {
    return {
      width: 0,
      height: 0,
      cols: colCount,
      rows: 0,
      colXs: [],
      rowYs: [],
      colGutters: [],
      rowGutters: [],
      cards: [],
      lines: [],
      labels: [],
      ownButtons: [],
      targets: [],
    };
  }

  const rows = Math.ceil(n / colCount);
  const posByConcept = new Map();
  const nodesByKey = {};
  for (let i = 0; i < n; i++) {
    const pair = pairs[i];
    const row = Math.floor(i / colCount);
    const col = i % colCount;
    const cKey = pair.concept.tapestryKey;
    posByConcept.set(cKey, { index: i, row, col, pair });
    nodesByKey[cKey] = pair.concept;
    if (pair.superset && pair.superset.tapestryKey) {
      nodesByKey[pair.superset.tapestryKey] = pair.superset;
    }
  }

  const edges = visibleEdges({ pairs, relationships, joins, pressedTypes, selectedConcept, way, scope });

  // Pass 1: plan which column gutters and row gutters each inter-pair (and same-pair HAS_ELEMENT) edge uses.
  const colGutterSlots = Math.max(1, colCount - 1);
  const colLaneCounts = Array.from({ length: colGutterSlots }, () => 0);
  // Row gutters 0..rows-2 sit between rows; index rows-1 is an outer bottom gutter used only when needed.
  const rowLaneCounts = Array.from({ length: rows }, () => 0);

  const allocColLane = (g) => {
    const lane = colLaneCounts[g];
    colLaneCounts[g] += 1;
    return { gutter: g, lane };
  };
  const allocRowLane = (r) => {
    const lane = rowLaneCounts[r];
    rowLaneCounts[r] += 1;
    return { gutter: r, lane };
  };

  const solidPlans = edges.solid.map((rel, idx) => {
    const a = posByConcept.get(rel.fromConcept);
    const b = posByConcept.get(rel.toConcept);
    const id = `solid-${idx}-${rel.type}-${rel.from}-${rel.to}`;
    if (rel.type === 'IS_A_SUPERSET_OF') {
      if (a.row === b.row) {
        return { kind: 'superset-same-row', id, rel, a, b, rowLane: allocRowLane(a.row) };
      }
      const g = chooseColumnGutterForPair(a.col, b.col, colCount);
      return {
        kind: 'superset-cross-row',
        id,
        rel,
        a,
        b,
        rowLaneA: allocRowLane(a.row),
        colLane: allocColLane(g),
        rowLaneB: allocRowLane(b.row),
      };
    }
    // HAS_ELEMENT (including same-pair fromConcept === toConcept)
    const g = chooseColumnGutterForPair(a.col, b.col, colCount);
    return {
      kind: 'has-element',
      id,
      rel,
      a,
      b,
      rowLaneA: allocRowLane(a.row),
      colLane: allocColLane(g),
    };
  });

  const dashedPlans = edges.dashed.map((join, idx) => {
    const rawA = posByConcept.get(join.concepts[0]);
    const rawB = posByConcept.get(join.concepts[1]);
    const ordered = rawA.index <= rawB.index ? [join.concepts[0], join.concepts[1]] : [join.concepts[1], join.concepts[0]];
    const [kA, kB] = ordered;
    const a = posByConcept.get(kA);
    const b = posByConcept.get(kB);
    const id = `dashed-${idx}-${kA}-${kB}`;
    if (a.row === b.row && Math.abs(a.col - b.col) === 1) {
      return { kind: 'dashed-adjacent', id, join, concepts: ordered, a, b };
    }
    if (a.row === b.row) {
      const gA = a.col < b.col ? a.col : a.col - 1;
      const gB = a.col < b.col ? b.col - 1 : b.col;
      return {
        kind: 'dashed-same-row-far',
        id,
        join,
        concepts: ordered,
        a,
        b,
        colLaneA: allocColLane(gA),
        rowLane: allocRowLane(a.row),
        colLaneB: allocColLane(gB),
      };
    }
    if (Math.abs(a.col - b.col) <= 1) {
      const g = a.col < b.col
        ? a.col
        : a.col > b.col
          ? b.col
          : (a.col < colCount - 1 ? a.col : (colCount > 1 ? a.col - 1 : 0));
      return {
        kind: 'dashed-diff-row-near',
        id,
        join,
        concepts: ordered,
        a,
        b,
        colLane: allocColLane(g),
      };
    }
    const gA = a.col < b.col ? a.col : a.col - 1;
    const gB = a.col < b.col ? b.col - 1 : b.col;
    const rMid = Math.min(a.row, b.row);
    return {
      kind: 'dashed-diff-row-far',
      id,
      join,
      concepts: ordered,
      a,
      b,
      colLaneA: allocColLane(gA),
      rowLane: allocRowLane(rMid),
      colLaneB: allocColLane(gB),
    };
  });

  // Pass 2: compute column and row gutter sizes and grid coordinates.
  const colGutters = [];
  for (let g = 0; g < colCount - 1; g++) {
    colGutters.push(colGutterWidth(colLaneCounts[g]));
  }
  const outerRightColGutter = colCount === 1 && colLaneCounts[0] > 0 ? colGutterWidth(colLaneCounts[0]) : 0;

  const colXs = [0];
  for (let c = 1; c < colCount; c++) {
    colXs.push(colXs[c - 1] + CARD_W + colGutters[c - 1]);
  }
  const width = colXs[colCount - 1] + CARD_W + outerRightColGutter;

  const rowGutters = [];
  for (let r = 0; r < rows - 1; r++) {
    rowGutters.push(rowGutterHeight(rowLaneCounts[r], false));
  }
  const bottomRowGutter = rowGutterHeight(rowLaneCounts[rows - 1], true);

  const rowYs = [0];
  for (let r = 1; r < rows; r++) {
    rowYs.push(rowYs[r - 1] + PAIR_H + rowGutters[r - 1]);
  }
  const height = rowYs[rows - 1] + PAIR_H + bottomRowGutter;

  const colLaneX = ({ gutter, lane }) => {
    const gutterStart = colXs[gutter] + CARD_W;
    const gutterW = colCount === 1 ? outerRightColGutter : colGutters[gutter];
    return gutterStart + colLaneOffset(lane, colLaneCounts[gutter], gutterW);
  };
  const rowLaneY = ({ gutter, lane }) => {
    const gutterTop = rowYs[gutter] + PAIR_H;
    return gutterTop + rowLaneOffset(lane);
  };

  // Pass 3: build node cards and own-concept buttons.
  const cards = [];
  const ownButtons = [];
  for (let i = 0; i < n; i++) {
    const pair = pairs[i];
    const row = Math.floor(i / colCount);
    const col = i % colCount;
    const x = colXs[col];
    const y = rowYs[row];
    const cKey = pair.concept.tapestryKey;
    const muted = !matchesPictureFilter(pair, filterText);
    const selected = selectedConcept !== null && selectedConcept === cKey;

    cards.push({
      key: cKey,
      conceptKey: cKey,
      role: 'header',
      roleCaption: WORDS.X183[0],
      name: pair.concept.name || '',
      shownName: shownNodeName(pair.concept, WORDS),
      x,
      y,
      width: CARD_W,
      height: CARD_H,
      muted,
      selected,
    });

    if (pair.superset) {
      cards.push({
        key: pair.superset.tapestryKey,
        conceptKey: cKey,
        role: 'superset',
        roleCaption: WORDS.X183[1],
        name: pair.superset.name || '',
        shownName: shownNodeName(pair.superset, WORDS),
        x,
        y: y + CARD_H + PAIR_GAP,
        width: CARD_W,
        height: CARD_H,
        muted,
        selected,
      });
    }

    const ownCount = Array.isArray(pair.ownProperties) ? pair.ownProperties.length : 0;
    if (ownCount > 0) {
      const conceptLabelName = pair.concept.name && pair.concept.name.trim() !== '' ? pair.concept.name : WORDS.X84;
      ownButtons.push({
        conceptKey: cKey,
        conceptName: conceptLabelName,
        count: ownCount,
        text: ownConceptText(ownCount, WORDS, fill),
        accessibleName: ownConceptLabel(ownCount, conceptLabelName, WORDS, fill),
        x,
        y: y + OWN_BTN_TOP,
        width: OWN_BTN_W,
        height: TARGET_H,
      });
    }
  }

  // Pass 4: build lines, labels, and non-overlapping targets.
  const lines = [];
  const labels = [];
  const targets = [];

  // 4a. Internal IS_THE_CONCEPT_FOR lines
  for (const rel of edges.internal) {
    const pos = posByConcept.get(rel.fromConcept);
    const colX = colXs[pos.col];
    const rowY = rowYs[pos.row];
    const id = `internal-${rel.from}-${rel.to}`;
    const accessibleName = lineAccessibleName({ kind: 'solid', ...rel }, nodesByKey, WORDS, fill);
    const points = [[colX + CARD_W / 2, rowY + CARD_H], [colX + CARD_W / 2, rowY + CARD_H + PAIR_GAP - 1]];
    const segments = buildSegments(points, 'solid', accessibleName);
    lines.push({
      id,
      kind: 'solid',
      type: rel.type,
      from: rel.from,
      to: rel.to,
      fromConcept: rel.fromConcept,
      toConcept: rel.toConcept,
      accessibleName,
      points,
      segments,
    });
    const labelW = rel.type.length * LABEL_CHAR_W;
    labels.push({
      lineId: id,
      text: rel.type,
      x: colX + 168,
      y: rowY + 112,
      width: labelW,
      height: LABEL_H,
    });
    targets.push({
      lineId: id,
      kind: 'solid',
      accessibleName,
      x: colX + 168,
      y: rowY + OWN_BTN_TOP,
      width: labelW,
      height: TARGET_H,
    });
  }

  // 4b. Inter-pair (and same-pair HAS_ELEMENT) solid lines
  for (const plan of solidPlans) {
    const { id, rel, a, b } = plan;
    const accessibleName = lineAccessibleName({ kind: 'solid', ...rel }, nodesByKey, WORDS, fill);
    let rawPoints;

    if (plan.kind === 'superset-same-row') {
      const xA = a.col < b.col ? colXs[a.col] + 208 : colXs[a.col] + 104;
      const xB = a.col < b.col ? colXs[b.col] + 104 : colXs[b.col] + 208;
      const yA = rowYs[a.row] + PAIR_H;
      const yBEnd = rowYs[b.row] + PAIR_H + 1;
      const yLane = rowLaneY(plan.rowLane);
      rawPoints = [[xA, yA], [xA, yLane], [xB, yLane], [xB, yBEnd]];
    } else if (plan.kind === 'superset-cross-row') {
      const sameColRight = a.col === b.col && (a.col < colCount - 1 || colCount === 1);
      const xA = a.col < b.col || sameColRight ? colXs[a.col] + 208 : colXs[a.col] + 104;
      const xB = a.col < b.col ? colXs[b.col] + 104 : (sameColRight ? colXs[b.col] + 208 : colXs[b.col] + 208);
      const yA = rowYs[a.row] + PAIR_H;
      const yBEnd = rowYs[b.row] + PAIR_H + 1;
      const yLaneA = rowLaneY(plan.rowLaneA);
      const xLaneG = colLaneX(plan.colLane);
      const yLaneB = rowLaneY(plan.rowLaneB);
      rawPoints = [
        [xA, yA],
        [xA, yLaneA],
        [xLaneG, yLaneA],
        [xLaneG, yLaneB],
        [xB, yLaneB],
        [xB, yBEnd],
      ];
    } else {
      // HAS_ELEMENT: superset bottom third -> row gutter A -> col gutter adjacent to B -> header B side (1 px short)
      const enterRight = a.col > b.col || (a.col === b.col && (b.col < colCount - 1 || colCount === 1));
      const xA = a.col < b.col || (a.col === b.col && enterRight) ? colXs[a.col] + 208 : colXs[a.col] + 104;
      const yA = rowYs[a.row] + PAIR_H;
      const yLaneA = rowLaneY(plan.rowLaneA);
      const xLaneG = colLaneX(plan.colLane);
      const yB = rowYs[b.row] + CARD_H / 2;
      const xBEnd = enterRight ? colXs[b.col] + CARD_W + 1 : colXs[b.col] - 1;
      rawPoints = [
        [xA, yA],
        [xA, yLaneA],
        [xLaneG, yLaneA],
        [xLaneG, yB],
        [xBEnd, yB],
      ];
    }

    const points = simplifyPoints(rawPoints);
    const segments = buildSegments(points, 'solid', accessibleName);
    const line = {
      id,
      kind: 'solid',
      type: rel.type,
      from: rel.from,
      to: rel.to,
      fromConcept: rel.fromConcept,
      toConcept: rel.toConcept,
      accessibleName,
      points,
      segments,
    };
    lines.push(line);

    const { labelRect, targetRect } = placeSolidLabelAndTarget(line, rel.type, cards, labels, ownButtons, targets);
    labels.push({ lineId: id, text: rel.type, ...labelRect });
    targets.push({ lineId: id, kind: 'solid', accessibleName, ...targetRect });
  }

  // 4c. Dashed join lines
  for (const plan of dashedPlans) {
    const { id, join, concepts, a, b } = plan;
    const accessibleName = lineAccessibleName({ kind: 'dashed', concepts }, nodesByKey, WORDS, fill);
    const yA = rowYs[a.row] + CARD_H / 2;
    const yB = rowYs[b.row] + CARD_H / 2;
    let rawPoints;

    if (plan.kind === 'dashed-adjacent') {
      const xA = a.col < b.col ? colXs[a.col] + CARD_W : colXs[a.col];
      const xB = a.col < b.col ? colXs[b.col] : colXs[b.col] + CARD_W;
      rawPoints = [[xA, yA], [xB, yB]];
    } else if (plan.kind === 'dashed-same-row-far') {
      const xA = a.col < b.col ? colXs[a.col] + CARD_W : colXs[a.col];
      const xB = a.col < b.col ? colXs[b.col] : colXs[b.col] + CARD_W;
      const xLaneA = colLaneX(plan.colLaneA);
      const yLane = rowLaneY(plan.rowLane);
      const xLaneB = colLaneX(plan.colLaneB);
      rawPoints = [[xA, yA], [xLaneA, yA], [xLaneA, yLane], [xLaneB, yLane], [xLaneB, yB], [xB, yB]];
    } else if (plan.kind === 'dashed-diff-row-near') {
      const xLane = colLaneX(plan.colLane);
      const aUseRight = a.col < b.col || (a.col === b.col && (a.col < colCount - 1 || colCount === 1));
      const bUseRight = b.col < a.col || (a.col === b.col && (b.col < colCount - 1 || colCount === 1));
      const xA = aUseRight ? colXs[a.col] + CARD_W : colXs[a.col];
      const xB = bUseRight ? colXs[b.col] + CARD_W : colXs[b.col];
      rawPoints = [[xA, yA], [xLane, yA], [xLane, yB], [xB, yB]];
    } else {
      const xA = a.col < b.col ? colXs[a.col] + CARD_W : colXs[a.col];
      const xB = a.col < b.col ? colXs[b.col] : colXs[b.col] + CARD_W;
      const xLaneA = colLaneX(plan.colLaneA);
      const yLane = rowLaneY(plan.rowLane);
      const xLaneB = colLaneX(plan.colLaneB);
      rawPoints = [[xA, yA], [xLaneA, yA], [xLaneA, yLane], [xLaneB, yLane], [xLaneB, yB], [xB, yB]];
    }

    const points = simplifyPoints(rawPoints);
    const segments = buildSegments(points, 'dashed', accessibleName);
    const line = {
      id,
      kind: 'dashed',
      type: null,
      concepts,
      items: join.items || [],
      accessibleName,
      points,
      segments,
    };
    lines.push(line);

    const targetRect = placeDashedTarget(line, cards, labels, ownButtons, targets);
    targets.push({ lineId: id, kind: 'dashed', accessibleName, ...targetRect });
  }

  return {
    width,
    height,
    cols: colCount,
    rows,
    colXs,
    rowYs,
    colGutters,
    rowGutters,
    cards,
    lines,
    labels,
    ownButtons,
    targets,
  };
}

function layoutFitAll({ pairs = [], selectedConcept = null, filterText = '' } = {}) {
  const n = pairs.length;
  if (n === 0) {
    return {
      cols: 0,
      rows: 0,
      plotWidth: 0,
      plotHeight: 0,
      hostHeight: 0,
      marks: [],
      selectedBand: null,
    };
  }
  const cols = Math.ceil(Math.sqrt(2 * n));
  const rows = Math.ceil(n / cols);
  const plotWidth = (cols - 1) * FIT_COL_PITCH + FIT_MARK_W;
  const hasAnySuperset = pairs.some((p) => Boolean(p && p.superset));
  const lastRowMarkH = hasAnySuperset ? FIT_HEADER_H + FIT_GAP_H + FIT_SUPERSET_H : FIT_HEADER_H;
  const plotHeight = (rows - 1) * FIT_ROW_PITCH + lastRowMarkH;
  const hostHeight = plotHeight + FIT_NAME_BAND_H;
  const trimmedFilter = typeof filterText === 'string' ? filterText.trim() : '';

  const marks = [];
  let selectedBand = null;

  for (let i = 0; i < n; i++) {
    const pair = pairs[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * FIT_COL_PITCH;
    const y = row * FIT_ROW_PITCH;
    const cKey = pair.concept.tapestryKey;
    const hasSuperset = Boolean(pair.superset);
    let look = 'default';
    if (selectedConcept !== null && cKey === selectedConcept) {
      look = 'selected';
    } else if (trimmedFilter !== '' && matchesPictureFilter(pair, trimmedFilter)) {
      look = 'matched';
    }

    const mark = {
      conceptKey: cKey,
      name: pair.concept.name || '',
      x,
      y,
      look,
      header: { x, y, width: FIT_MARK_W, height: FIT_HEADER_H },
      superset: hasSuperset
        ? { x, y: y + FIT_HEADER_H + FIT_GAP_H, width: FIT_MARK_W, height: FIT_SUPERSET_H }
        : null,
    };
    marks.push(mark);

    if (look === 'selected') {
      selectedBand = {
        x,
        y: y + (hasSuperset ? FIT_HEADER_H + FIT_GAP_H + FIT_SUPERSET_H : FIT_HEADER_H + 4),
        height: FIT_NAME_BAND_H,
        name: pair.concept.name || '',
      };
    }
  }

  return {
    cols,
    rows,
    plotWidth,
    plotHeight,
    hostHeight,
    marks,
    selectedBand,
  };
}

function stepZoom(zoomIndex, delta) {
  const step = delta > 0 ? 1 : delta < 0 ? -1 : 0;
  return Math.max(0, Math.min(ZOOM_STEPS.length - 1, zoomIndex + step));
}

const TREE_ROW_PITCH = 120;
const TREE_INDENT = 204;
const TREE_TRUNK_OFFSET = 156;
const TREE_ENTRY_W = 48;
const TREE_TRUNK_LABEL_DX = 12;

function plainLabelText(text) {
  return String(text || '').replace(/\*\*/g, '');
}

function compareCardsByName(a, b) {
  const cmp = a.name.toLowerCase().localeCompare(b.name.toLowerCase());
  if (cmp !== 0) return cmp;
  if (a.name < b.name) return -1;
  if (a.name > b.name) return 1;
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
}

function makeConceptCard({ key, name, roleCaption, x, y, selectedKey }) {
  return {
    key,
    conceptKey: key,
    name: name || '',
    shownName: name || '',
    roleCaption,
    x,
    y,
    width: CARD_W,
    height: CARD_H,
    selected: selectedKey === key,
    muted: false,
  };
}

/**
 * Lay out the fixed Main picture for a single concept from list-core-nodes (story
 * tapestry-explorer-search-tapestries/6; ADR 0002 Decision 3).
 */
function layoutMainPicture({ coreNodes = [], conceptName = '', selectedKey = null, WORDS, fill }) {
  const byRole = (role) => (coreNodes || []).find((n) => n && n.role === role) || null;
  const schema = byRole('jsonSchema');
  const header = byRole('conceptHeader');
  const superset = byRole('superset');

  const labelConcept = conceptName || (header && header.name) || WORDS.X84;
  const headerX = schema ? 504 : 0;
  const cards = [];
  if (schema) {
    cards.push(makeConceptCard({
      key: schema.tapestryKey,
      name: schema.name || WORDS.X84,
      roleCaption: WORDS.X183[5],
      x: 0,
      y: 0,
      selectedKey,
    }));
  }
  if (header) {
    cards.push(makeConceptCard({
      key: header.tapestryKey,
      name: header.name || WORDS.X84,
      roleCaption: WORDS.X183[0],
      x: headerX,
      y: 0,
      selectedKey,
    }));
  }
  if (superset) {
    cards.push(makeConceptCard({
      key: superset.tapestryKey,
      name: superset.name || WORDS.X84,
      roleCaption: WORDS.X183[1],
      x: headerX,
      y: 168,
      selectedKey,
    }));
  }
  cards.sort(compareCardsByName);

  const lines = [];
  const labels = [];
  const targets = [];

  if (schema && header) {
    const type = 'IS_THE_JSON_SCHEMA_FOR';
    const accessibleName = plainLabelText(fill(WORDS.RT6, { node: schema.name || WORDS.X84, concept: labelConcept }));
    const points = [[CARD_W, 36], [headerX - 1, 36]];
    const id = 'line-schema';
    lines.push({
      id,
      kind: 'solid',
      type,
      accessibleName,
      points,
      segments: buildSegments(points, 'solid', accessibleName),
    });
    const labelW = type.length * LABEL_CHAR_W;
    labels.push({
      lineId: id,
      text: type,
      x: Math.round((CARD_W + headerX - labelW) / 2),
      y: 36 - LABEL_H - 4,
      width: labelW,
      height: LABEL_H,
    });
    targets.push({
      lineId: id,
      kind: 'solid',
      accessibleName,
      x: CARD_W,
      y: 36 - Math.floor(TARGET_H / 2),
      width: headerX - CARD_W,
      height: TARGET_H,
    });
  }

  if (header && superset) {
    const type = 'IS_THE_CONCEPT_FOR';
    const accessibleName = plainLabelText(fill(WORDS.RT5, { superset: superset.name || WORDS.X84, concept: labelConcept }));
    const x = headerX + TREE_TRUNK_OFFSET;
    const points = [[x, CARD_H], [x, 167]];
    const id = 'line-concept';
    lines.push({
      id,
      kind: 'solid',
      type,
      accessibleName,
      points,
      segments: buildSegments(points, 'solid', accessibleName),
    });
    const labelW = type.length * LABEL_CHAR_W;
    labels.push({
      lineId: id,
      text: type,
      x: x + TREE_TRUNK_LABEL_DX,
      y: 120 - Math.floor(LABEL_H / 2),
      width: labelW,
      height: LABEL_H,
    });
    targets.push({
      lineId: id,
      kind: 'solid',
      accessibleName,
      x: x - Math.floor(TARGET_H / 2),
      y: CARD_H,
      width: TARGET_H,
      height: 168 - CARD_H,
    });
  }

  const width = Math.max(schema ? 816 : CARD_W, ...labels.map((lb) => lb.x + lb.width));
  const height = superset ? 240 : CARD_H;
  return { width, height, cards, lines, labels, targets, ownButtons: [] };
}

/**
 * Shared cycle-safe DFS tree layout for Property tree and Set tree (ADR 0002 Decision 3). An edge is of relType unless
 * it names a type of its own; a trunk's label names each type of the edges that join it.
 */
function layoutTreePicture({ nodes = [], edges = [], relType, direction = 'down', selectedKey = null, WORDS }) {
  const nodeByKey = new Map();
  for (const n of nodes) {
    if (n && n.key && !nodeByKey.has(n.key)) nodeByKey.set(n.key, n);
  }
  const seenEdges = new Set();
  const cleanEdges = [];
  const edgesByParent = new Map();
  const hasIncoming = new Set();
  for (const e of edges) {
    if (!e || !nodeByKey.has(e.parentKey) || !nodeByKey.has(e.childKey)) continue;
    const pairKey = `${e.parentKey}->${e.childKey}`;
    if (seenEdges.has(pairKey)) continue;
    seenEdges.add(pairKey);
    cleanEdges.push(e);
    if (!edgesByParent.has(e.parentKey)) edgesByParent.set(e.parentKey, []);
    edgesByParent.get(e.parentKey).push(e);
    if (e.parentKey !== e.childKey) hasIncoming.add(e.childKey);
  }

  const roots = nodes.filter((n) => n && n.isRoot);
  for (const n of nodes) {
    if (n && !hasIncoming.has(n.key) && !roots.some((r) => r.key === n.key)) roots.push(n);
  }
  if (roots.length === 0 && nodes.length > 0) roots.push(nodes[0]);

  const placed = new Map();
  let nextRow = 0;
  function visit(k, depth, primaryParentKey) {
    if (placed.has(k) || !nodeByKey.has(k)) return;
    const node = nodeByKey.get(k);
    const row = nextRow++;
    placed.set(k, { node, x: depth * TREE_INDENT, y: row * TREE_ROW_PITCH, depth, row, primaryParentKey });
    for (const e of edgesByParent.get(k) || []) {
      visit(e.childKey, depth + 1, k);
    }
  }
  for (const r of roots) visit(r.key, 0, null);
  for (const n of nodes) if (n) visit(n.key, 0, null);

  const cards = [...placed.values()].map(({ node, x, y }) => makeConceptCard({
    key: node.key,
    name: node.name || WORDS.X84,
    roleCaption: node.roleCaption,
    x,
    y,
    selectedKey,
  })).sort(compareCardsByName);

  const typeOf = (e) => e.type || relType;
  const primaryChildrenByParent = new Map();
  const trunkTypes = new Map();
  for (const e of cleanEdges) {
    const c = placed.get(e.childKey);
    if (c && c.primaryParentKey === e.parentKey) {
      if (!primaryChildrenByParent.has(e.parentKey)) primaryChildrenByParent.set(e.parentKey, []);
      primaryChildrenByParent.get(e.parentKey).push(c);
      trunkTypes.set(e.parentKey, [...new Set([...(trunkTypes.get(e.parentKey) || []), typeOf(e)])]);
    }
  }

  const lines = [];
  const labels = [];
  const targets = [];

  for (const [parentKey, kids] of primaryChildrenByParent.entries()) {
    const p = placed.get(parentKey);
    const x = p.x + TREE_TRUNK_OFFSET;
    const yTop = p.y + CARD_H;
    const maxChildY = Math.max(...kids.map((k) => k.y));
    const yBottom = maxChildY + CARD_H / 2;
    const pts = direction === 'up' ? [[x, yBottom], [x, yTop]] : [[x, yTop], [x, yBottom]];
    const trunkSegs = buildSegments(pts, direction === 'up' ? 'solid' : 'dashed', null).map((seg) => ({
      ...seg,
      ariaHidden: true,
      ariaLabel: null,
    }));
    const id = `trunk-${parentKey}`;
    const text = trunkTypes.get(parentKey).join(', ');
    lines.push({
      id,
      kind: 'solid',
      type: trunkTypes.get(parentKey)[0],
      accessibleName: null,
      points: pts,
      segments: trunkSegs,
    });
    labels.push({
      lineId: id,
      text,
      x: x + TREE_TRUNK_LABEL_DX,
      y: yTop + 12,
      width: text.length * LABEL_CHAR_W,
      height: LABEL_H,
    });
  }

  const maxCardRight = Math.max(CARD_W, ...cards.map((c) => c.x + CARD_W));
  let maxGutterX = 0;
  let secondaryIdx = 0;

  cleanEdges.forEach((e, idx) => {
    const p = placed.get(e.parentKey);
    const c = placed.get(e.childKey);
    if (!p || !c) return;
    const id = `edge-${idx}`;
    if (c.primaryParentKey === e.parentKey) {
      const y = c.y + CARD_H / 2;
      const pts = [[p.x + TREE_TRUNK_OFFSET, y], [c.x - 1, y]];
      const segs = buildSegments(pts, direction === 'down' ? 'solid' : 'dashed', e.accessibleName);
      lines.push({ id, kind: 'solid', type: typeOf(e), accessibleName: e.accessibleName, points: pts, segments: segs });
      targets.push({
        lineId: id,
        kind: 'solid',
        accessibleName: e.accessibleName,
        x: p.x + TREE_TRUNK_OFFSET,
        y: y - Math.floor(TARGET_H / 2),
        width: TREE_ENTRY_W,
        height: TARGET_H,
      });
    } else {
      const gutterX = maxCardRight + 36 + secondaryIdx * 28;
      secondaryIdx += 1;
      maxGutterX = Math.max(maxGutterX, gutterX + 48);
      const yp = p.y + CARD_H / 2;
      const yc = c.y + CARD_H / 2;
      const raw = direction === 'up'
        ? [[c.x + CARD_W, yc], [gutterX, yc], [gutterX, yp], [p.x + CARD_W + 1, yp]]
        : [[p.x + CARD_W, yp], [gutterX, yp], [gutterX, yc], [c.x + CARD_W + 1, yc]];
      const pts = simplifyPoints(raw);
      const segs = buildSegments(pts, 'solid', e.accessibleName);
      lines.push({ id, kind: 'solid', type: typeOf(e), accessibleName: e.accessibleName, points: pts, segments: segs });
      const minY = Math.min(yp, yc);
      targets.push({
        lineId: id,
        kind: 'solid',
        accessibleName: e.accessibleName,
        x: gutterX - Math.floor(TARGET_H / 2),
        y: minY,
        width: TARGET_H,
        height: Math.max(TARGET_H, Math.abs(yc - yp)),
      });
    }
  });

  const width = Math.max(maxCardRight, maxGutterX, ...labels.map((lb) => lb.x + lb.width));
  const height = nextRow > 0 ? (nextRow - 1) * TREE_ROW_PITCH + CARD_H : CARD_H;
  return { width, height, cards, lines, labels, targets, ownButtons: [] };
}

/**
 * The nodes a row of list-properties hangs under, each { tapestryKey, name } once: its parents, and for a primary property
 * also what its IS_THE_PRIMARY_PROPERTY_FOR runs to, but the concept's `header` (ADR graph-operations-first-slice/0139).
 */
function above(row, header) {
  const list = (x) => (Array.isArray(x) ? x.filter((n) => n && n.tapestryKey) : []);
  const over = list(row.parents);
  if (row.primary === true) for (const n of list(row.primaryFor)) if (n.tapestryKey !== header && !over.some((x) => x.tapestryKey === n.tapestryKey)) over.push(n);
  return over;
}

/**
 * Build the Property tree picture from list-properties (ADR 0002 Decision 3). A primary property that hangs under its JSON
 * Schema node by IS_THE_PRIMARY_PROPERTY_FOR alone has a line of that name; with both links there, the one line is
 * IS_A_PROPERTY_OF, as the property tree graph's own JSON says (ADR graph-operations-first-slice/0139 Decision 2).
 */
function buildPropertyTree({ properties = [], conceptKey = null, selectedKey = null, WORDS, fill }) {
  const list = properties || [];
  if (list.length === 0) return { emptyKind: 'none', layout: null };
  if (list.length === 1 && list[0].primary) return { emptyKind: 'single-primary', layout: null };

  const nodeMap = new Map();
  const edges = [];
  for (const prop of list) {
    if (!prop || !prop.tapestryKey) continue;
    nodeMap.set(prop.tapestryKey, {
      key: prop.tapestryKey,
      name: prop.name || WORDS.X84,
      roleCaption: WORDS.X183[3],
      isRoot: Boolean(prop.primary && above(prop, conceptKey).length === 0),
    });
  }
  for (const prop of list) {
    if (!prop || !prop.tapestryKey) continue;
    for (const parent of above(prop, conceptKey)) {
      if (!nodeMap.has(parent.tapestryKey)) {
        nodeMap.set(parent.tapestryKey, {
          key: parent.tapestryKey,
          name: parent.name || WORDS.X84,
          roleCaption: prop.primary ? WORDS.X183[2] : WORDS.X183[3],
          isRoot: Boolean(prop.primary),
        });
      }
      edges.push({
        parentKey: parent.tapestryKey,
        childKey: prop.tapestryKey,
        type: Array.isArray(prop.parents) && prop.parents.some((x) => x && x.tapestryKey === parent.tapestryKey) ? 'IS_A_PROPERTY_OF' : 'IS_THE_PRIMARY_PROPERTY_FOR',
        accessibleName: plainLabelText(fill(WORDS.RT12, {
          property: prop.name || WORDS.X84,
          parent: parent.name || WORDS.X84,
        })),
      });
    }
  }

  return {
    emptyKind: null,
    layout: layoutTreePicture({
      nodes: [...nodeMap.values()],
      edges,
      relType: 'IS_A_PROPERTY_OF',
      direction: 'up',
      selectedKey,
      WORDS,
    }),
  };
}

/**
 * Build the Set tree picture from list-sets (ADR 0002 Decision 3).
 */
function buildSetTree({ sets = [], selectedKey = null, WORDS, fill }) {
  const list = sets || [];
  if (list.length === 0) return { emptyKind: 'none', layout: null };

  const ownKeys = new Set(list.filter((s) => s && s.tapestryKey).map((s) => s.tapestryKey));
  const nodes = list
    .filter((s) => s && s.tapestryKey)
    .map((s) => ({
      key: s.tapestryKey,
      name: s.name || WORDS.X84,
      roleCaption: s.superset ? WORDS.X183[1] : WORDS.X183[4],
      isRoot: Boolean(s.superset),
    }));

  const edges = [];
  for (const set of list) {
    if (!set || !set.tapestryKey) continue;
    for (const parent of set.inside || []) {
      if (!parent || !ownKeys.has(parent.tapestryKey)) continue;
      edges.push({
        parentKey: parent.tapestryKey,
        childKey: set.tapestryKey,
        accessibleName: plainLabelText(fill(WORDS.RT3, {
          'set B': set.name || WORDS.X84,
          'set A': parent.name || WORDS.X84,
        })),
      });
    }
  }

  return {
    emptyKind: null,
    layout: layoutTreePicture({
      nodes,
      edges,
      relType: 'IS_A_SUPERSET_OF',
      direction: 'down',
      selectedKey,
      WORDS,
    }),
  };
}

module.exports = {
  above,
  CARD_W,
  CARD_H,
  PAIR_GAP,
  PAIR_H,
  BASE_COL_GUTTER,
  COL_LANE_STEP,
  BASE_ROW_GUTTER,
  ROW_LANE_FIRST,
  ROW_LANE_STEP,
  WHOLE_GRAPH_COLS,
  LABEL_CHAR_W,
  LABEL_H,
  TARGET_H,
  DASHED_TARGET_W,
  OWN_BTN_W,
  OWN_BTN_TOP,
  FIT_MARK_W,
  FIT_HEADER_H,
  FIT_GAP_H,
  FIT_SUPERSET_H,
  FIT_COL_PITCH,
  FIT_ROW_PITCH,
  FIT_NAME_BAND_H,
  ZOOM_STEPS,
  DEFAULT_ZOOM_INDEX,
  OPENING_TYPES,
  cutCardName,
  shownNodeName,
  matchesPictureFilter,
  legendLines,
  ownConceptText,
  ownConceptLabel,
  lineAccessibleName,
  visibleEdges,
  arrowHeadPath,
  layoutGraphPicture,
  layoutMainPicture,
  layoutTreePicture,
  buildPropertyTree,
  buildSetTree,
  layoutFitAll,
  stepZoom,
};
