'use strict';
/**
 * The threads drawn beside a list, as the Tapestry mark draws them: which rows a thread passes over, and the drawing
 * itself as SVG markup (story brain-home #8).
 *
 * A thread passes over a row that belongs to what the thread stands for, and behind a row that does not. Whatever a
 * thread shows is also in the row's own words. While the page does not know where one of the rows belongs, no thread is
 * drawn, since a thread behind a row says that the row does not belong. The lists with `always` differ: there a thread
 * behind a row says nothing, and only one over it does.
 *
 * The two looks draw the same facts. Skin 1: each row is a leaning bar, and a thread goes over or behind it. Skin 2:
 * the rows stay as they are, and a thread is violet beside a row that belongs and pale where it runs past. The shapes
 * are those of deploy/launcher/public/page.js, which is served alone and so keeps its own copy.
 *
 * A picture of a graph has one thread, along its own lines to the node that is chosen (the last section).
 *
 * Pure CJS, zero requires, no DOM: the page measures its rows, and ui/src/skins/Loom.jsx puts the markup in.
 */

const BARS = '1';
const FINE = '2';
const BOTH = Object.freeze([true, true]);
const NEITHER = Object.freeze([false, false]);

/** What a list's rows say: `over`, for each row the threads that pass over it, and `threads`, which of the two run. */
const weave = (over) => (over.some((o) => !Array.isArray(o)) ? { over: over.map(() => []), threads: NEITHER } : { over, threads: BOTH });

// ── The concepts list ─────────────────────────────────────────────────────────────────────────────────────────────
// The first thread is the concept word and what sits under it, the second is outside the concept word. The choices above
// the list are the key: each has the threads of the rows it holds.
const CONCEPT_THREADS = Object.freeze({ all: [0, 1], word: [0], outside: [1], 'no-superset': [] });

/** `choices`: for each row the choice that holds it, or null while its placement is not in (explorerConcepts.choiceOf). */
const conceptThreads = (choices) => weave(choices.map((c) => (c === null ? null : CONCEPT_THREADS[c])));

// ── Home's "Added lately" ─────────────────────────────────────────────────────────────────────────────────────────
/** The first thread passes over what you added, the second over what another key added. `yours` is on the row. */
const threadsByYouOrAnother = (rows) => weave(rows.map((r) => (r.yours ? [0] : [1])));

// ── The other lists of the Explorer (story tapestry-explorer-finish #21) ──────────────────────────────────────────
// Both threads run down every one of these lists. A thread passes over a row only where a word in the row says the fact,
// so a row whose fact is not known, or not in yet, has it underneath, as a row that says no has.
const facts = (first, second) => (rows) => ({ over: rows.map((r) => [first, second].flatMap((says, k) => (says && says(r) === true ? [k] : []))), threads: BOTH, always: true });

/** `marks`: for each row its mark, 'passes', 'fails' or another, or none while it is not in. */
const markThreads = facts((m) => m === 'passes', (m) => m === 'fails');

/** `rows`: a concept's sets as list-sets answers them. Inside another set, and with an element directly in it. */
const setThreads = facts((s) => Array.isArray(s.inside) && s.inside.length > 0, (s) => typeof s.elements === 'number' && s.elements > 0);

/** `rows`: a concept's properties as list-properties answers them. Required, and with a source its values come from. */
const propertyThreads = facts((p) => p.required === true, (p) => Array.isArray(p.valuesFrom) && p.valuesFrom.length > 0);

/** `rows`: relationships as list-concept-relationships answers them. One that no graph lists is along the class thread. */
const relationshipThreads = facts((r) => !(Array.isArray(r.listedBy) && r.listedBy.length), null);

/** `rows`: a tapestry's nodes as describe-tapestry answers them. An entry the graph lacks is in the tapestry's list. */
const tapestryNodeThreads = facts((r) => r._missing === true || r.inBy === 'tapestry-list', (r) => !r._missing && r.inBy === 'concept-graph');

/** `rows`: the JSON Schemas of the graph as auditOf has them. One that matches its property tree, and one that differs. */
const schemaThreads = facts((r) => r.kind === 'match', (r) => r.kind === 'differs');

/** `rows`: the nodes of Node Status as statusOf has them. A word that passes its checks, and one that is reduced. */
const statusThreads = facts((r) => r.validation.mark === 'passes', (r) => r.reduced.is === true);

/** `rows`: the words of Node Reduction as reductionOf has them. Reduced, with Atoms that still match, and ready to be. */
const reductionThreads = facts((r) => r.state.key === 'reduced' && !r.old, (r) => r.state.key === 'ready');

/** `rows`: a concept's core nodes as coreRows has them. A role that holds a node, not "Not set". */
const coreNodeThreads = facts((r) => Boolean(r && r.node), null);

/** `rows`: a word's relationships as list-node-relationships answers them. A word, and a set or superset. */
const wordRelationshipThreads = facts(
  (r) => Boolean(r && r.node && r.node.kind === 'word'),
  (r) => Boolean(r && r.node && (r.node.kind === 'set' || r.node.kind === 'superset')),
);

/** `rows`: a non-word node's relationships, where no column yet carries a fact for a thread to show. */
const nonWordRelationshipThreads = facts(null, null);

/** `rows`: the fields a JSON Schema names as describe-part answers them. Required, and with a property node. */
const schemaFieldThreads = facts((f) => Boolean(f && f.required === true), (f) => Boolean(f && f.property && f.property.tapestryKey));

/** `rows`: reasons in the way of reduction as reductionOf has them. Reasons holding words with no other reason. */
const reductionReasonThreads = facts((r) => Boolean(r && typeof r.only === 'number' && r.only > 0), null);

// ── The drawing ───────────────────────────────────────────────────────────────────────────────────────────────────
// Where the threads run in a lane of `lane` px, from the start of a row: [first, second], how far they sway, and how
// thick they are. `small` is a narrow window, and the key's buttons at any width. Skin 1's are the launch page's list of
// brains. A list whose sheet gives it another lane has the same drawing, narrower.
const RUN = Object.freeze({
  [BARS]: { large: { lane: 62, x: [25.42, 41.82], sway: 3.28, width: 6.97, edge: 2.46 }, small: { lane: 50, x: [20.5, 33.62], sway: 2.05, width: 5.74, edge: 2.46 } },
  [FINE]: { large: { lane: 46, x: [14, 25], sway: 3, width: 2.25, edge: 0 }, small: { lane: 40, x: [11, 22], sway: 3, width: 2.25, edge: 0 } },
});
function runOf(skin, small, lane) {
  const run = RUN[skin][small ? 'small' : 'large'];
  const f = lane ? lane / run.lane : 1;
  // Skin 2's line is as thin as a line gets, so it keeps its thickness.
  return { x: run.x.map((x) => x * f), sway: run.sway * f, width: run.width * (skin === BARS ? f : 1), edge: run.edge * f };
}

const n = (v) => String(Math.round(v * 100) / 100);

/** The line between two rows is half way across the gap; before the first and after the last it is `lead` and `tail` away. */
const edges = (rows, lead, tail) => (i) => (i === 0 ? rows[0].top - lead : i === rows.length ? rows[i - 1].bottom + tail : (rows[i - 1].bottom + rows[i].top) / 2);

/** Each thread goes from one side of its place to the other in every row. */
function path(run, y) {
  const at = (k, i) => run.x[k] + (i % 2 ? run.sway : -run.sway);
  const piece = (k, i) => { const [a, b] = [y(i), y(i + 1)]; const m = (a + b) / 2; return `C${n(at(k, i))} ${n(m)} ${n(at(k, i + 1))} ${n(m)} ${n(at(k, i + 1))} ${n(b)}`; };
  const start = (k, i) => `M${n(at(k, i))} ${n(y(i))}`;
  return { at, start, piece };
}

function bars({ rows, over, threads, tone, slant, small, lane, lead, tail }) {
  const run = runOf(BARS, small, lane);
  const y = edges(rows, lead, tail);
  const { at, start, piece } = path(run, y);
  const stroke = (cls, w, d) => `<path class="${cls}" stroke-width="${n(w)}" d="${d}"/>`;
  const behind = [0, 1].filter((k) => threads[k]).map((k) => stroke(`t${k + 1}`, run.width, start(k, 0) + rows.map((_, i) => piece(k, i)).join('')));
  const slabs = rows.map((r, i) => `<path class="slab ${tone[i]}" d="M${n(slant)} ${n(r.top)}H${n(r.width)}L${n(r.width - slant)} ${n(r.bottom)}H0Z"/>`);
  const front = rows.flatMap((_, i) => {
    const mine = over[i].filter((k) => threads[k]);
    // The bar's own edge round a thread first, for both threads, so that neither covers the other. A thread's
    // piece goes half a pixel past its row at each end, or the edge of the next would show as a line across it.
    return [...mine.map((k) => stroke(`cut ${tone[i]}`, run.width + 2 * run.edge, start(k, i) + piece(k, i))), ...mine.map((k) => stroke(`t${k + 1} on-${tone[i]}`, run.width, `M${n(at(k, i))} ${n(y(i) - 0.5)}V${n(y(i))}${piece(k, i)}V${n(y(i + 1) + 0.5)}`))];
  });
  return [...behind, ...slabs, ...front].join('');
}

function fine({ rows, over, threads, small, lane, key, always }) {
  const run = runOf(FINE, small, lane);
  const inset = key ? -3 : 0; // inside the edge of a button
  const { start, piece } = path(run, edges(rows, inset, inset));
  // A thread with no row on the page is left out of a list, unless the list asks for both. The key keeps it, pale, since
  // there it says "not this one".
  const seen = [0, 1].filter((k) => threads[k] && (key || always || over.some((o) => o.includes(k))));
  // One line for each run of rows that touch, so the round ends of a line stand only where it starts and stops.
  const line = (k, has) => rows.map((_, i) => (has(i) ? (i > 0 && has(i - 1) ? '' : start(k, i)) + piece(k, i) : '')).join('');
  const past = seen.map((k) => `<path class="t0" stroke-width="2" d="${line(k, () => true)}"/>`);
  const mine = seen.map((k) => [k, line(k, (i) => over[i].includes(k))]).filter(([, d]) => d).map(([k, d]) => `<path class="t${k + 1}" stroke-width="${n(run.width)}" d="${d}"/>`);
  return [...past, ...mine].join('');
}

/**
 * The markup of one list's drawing, or '' where there is none: no skin, no rows, or rows and facts that do not match.
 *   skin     the value of data-skin
 *   rows     each row's box, { top, bottom, left, width }, measured from the drawing's own corner
 *   over, threads  from the functions above
 *   tone     skin 1: for each row 'white', 'black' (chosen) or 'off' (cannot be used)
 *   slant    skin 1: how far a bar leans
 *   small    a narrow window
 *   lane     the room the sheet gives the threads, in px
 *   key      the rows are buttons side by side, each drawn as a list of one
 *   always   a thread runs down the list though it passes over none of its rows
 */
function drawing(skin, { rows, over, threads, tone = rows.map(() => 'white'), slant = 0, small = false, lane = 0, key = false, always = false, lead = 5, tail = 9 }) {
  const draw = { [BARS]: bars, [FINE]: fine }[skin];
  if (!draw || rows.length === 0 || over.length !== rows.length || tone.length !== rows.length) return '';
  if (!key) return draw({ rows, over, threads, tone, slant, small, lane, always, lead, tail });
  return rows.map((r, i) => `<g transform="translate(${n(r.left)} 0)">${draw({ rows: [r], over: [over[i]], threads, tone: [tone[i]], slant, small: true, key, lead: 3.5, tail: 3.5 })}</g>`).join('');
}

// ── Along a picture's own lines (ADR tapestry-explorer-finish/0018) ───────────────────────────────────────────────

/**
 * The way to `key` down the picture, as the lines of it from the top: [] where there is none, or more than one. `lines`
 * are every { from, to } of the kind, from what is over to what is under. `drawn` says which the picture draws: one it
 * folds away is a second way beside a drawn one, and alone it is where the way starts.
 */
function wayTo(key, lines, drawn = () => true) {
  const over = new Map();
  for (const l of lines) if (l.from !== l.to) over.set(l.to, [...(over.get(l.to) || []), l]);
  const way = [];
  const seen = new Set();
  for (let at = key; ; at = way[0].from) {
    if (seen.has(at)) return [];
    seen.add(at);
    const up = over.get(at) || [];
    if (new Set(up.map((l) => l.from)).size > 1) return [];
    const line = up.find(drawn);
    if (!line) return way;
    way.unshift(line);
  }
}

const CORNER = 10;
/** The path along a line's points, its corners rounded by CORNER or by half the shorter leg. */
function threadPath(points) {
  const leg = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const pts = points.filter((p, i) => !i || leg(points[i - 1], p) > 0)
    .filter((p, i, all) => !i || i === all.length - 1 || Math.abs((p[0] - all[i - 1][0]) * (all[i + 1][1] - p[1]) - (p[1] - all[i - 1][1]) * (all[i + 1][0] - p[0])) > 0.01);
  const say = (p) => p.map((n) => Math.round(n * 10) / 10).join(' ');
  const towards = (p, q, by) => [0, 1].map((k) => p[k] + ((q[k] - p[k]) * by) / leg(p, q));
  return pts.map((p, i) => {
    if (!i) return `M ${say(p)}`;
    if (i === pts.length - 1) return `L ${say(p)}`;
    const by = Math.min(CORNER, leg(pts[i - 1], p) / 2, leg(p, pts[i + 1]) / 2);
    return `L ${say(towards(p, pts[i - 1], by))} Q ${say(p)} ${say(towards(p, pts[i + 1], by))}`;
  }).join(' ');
}

module.exports = { conceptThreads, threadsByYouOrAnother, markThreads, setThreads, propertyThreads, relationshipThreads, tapestryNodeThreads, schemaThreads, statusThreads, reductionThreads, coreNodeThreads, wordRelationshipThreads, nonWordRelationshipThreads, schemaFieldThreads, reductionReasonThreads, drawing, wayTo, threadPath };
