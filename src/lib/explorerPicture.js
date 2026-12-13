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
      if (selectedConcept === null || (rel.fromConcept !== selectedConcept && rel.toConcept !== selectedConcept)) {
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

  const edges = visibleEdges({ pairs, relationships, joins, pressedTypes, selectedConcept, scope });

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

module.exports = {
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
  layoutFitAll,
  stepZoom,
};
