/**
 * The rules every Explorer table shares (design guide B4; story tapestry-explorer-read/2, ADR
 * tapestry-explorer-read/0002 Decisions 4 and 5): the view a table shows, read from the address and written back to it;
 * the rows a view keeps, in its order and on its page; the total line under it; and "Go to page".
 *
 * A view is { filter, choice, sort, dir, page }. A table's spec names its choices and its sorts, the first of each its
 * default, and how to read a row: its name, its choice, and each sortable column's value and kind. Every table's first
 * choice is `all`, which keeps every row: arrange and totalLine read it by that name. A table with every
 * row in the browser arranges them here; a later table that pages on the server keeps the same view and total line.
 *
 * A Relationships table (ADR tapestry-explorer-read/0004 Decision 8) adds two things to its spec. `typeOf(row)` and
 * `opening(rows)` give it a set of chosen types: its view gains `types`, null for the opening set or the list chosen,
 * and arrange keeps the rows of the chosen types before the filter box. `matches(row, text)` lets its filter box keep a
 * row by the name at either end. A spec with neither reads, writes and arranges its view as before.
 *
 * The Nodes table (ADR tapestry-explorer-nodes/0001 Decision 7) adds `labels` to its spec, the labels it may press: its
 * view gains `labels`, the address's `label` values in that list, once each, in its order. A spec without `labels`
 * reads and writes its view as before.
 *
 * The table of JSON Schemas (ADR graph-health-audit/0001 Decision 5 and Amendment 1) adds three. `sizes`, the rows a page
 * may hold, gives the view a `size`. `which`, { values, keeps(row, value) }, is a second filter beside the choice and gives
 * the view a `which`, the first of its values keeping every row. `keeps(row, choice)` lets a row fit more than one choice.
 * A spec with none of them reads, writes and arranges its view as before.
 *
 * The table of Node Reduction (ADR graph-node-reduction/0001 Decision 6) adds `also`, a third filter that works as `which` does,
 * with a part `also` of the view and the address. A spec without it reads, writes and arranges its view as before.
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerTable` alias in ui/vite.config.js.
 */

'use strict';

// Rows on a page; the filter box stands over a table of more rows than FILTER_FROM - 1; "Go to page" over more pages
// than GO_TO_FROM - 1.
const PAGE_SIZE = 25;
const FILTER_FROM = 11;
const GO_TO_FROM = 41;

const PAGE = /^[1-9][0-9]*$/;

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byWords = (a, b) => byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b);
const missing = (v) => v === null || v === undefined;

// The chosen types an address names, for a spec with typeOf: null with no type parameter, the nonempty values once
// each by code point otherwise, so one empty type parameter means none chosen.
function readTypes(params) {
  const all = params.getAll('type');
  if (!all.length) return null;
  return [...new Set(all.filter((t) => t !== ''))].sort(byCode);
}

// The view an address names. A part it cannot read opens at its default: no filter, the first choice, the first sort,
// A to Z, page 1, the opening types, and no label. `params` is a URLSearchParams; `spec` is
// { choices, sorts, typeOf?, labels?, which?, also?, sizes? }.
function readView(params, spec) {
  const get = (k) => {
    const v = params.get(k);
    return typeof v === 'string' ? v : '';
  };
  const choice = get('choice');
  const sort = get('sort');
  const page = get('page');
  const view = {
    filter: get('filter'),
    choice: spec.choices.includes(choice) ? choice : spec.choices[0],
    sort: spec.sorts.includes(sort) ? sort : spec.sorts[0],
    dir: get('dir') === 'desc' ? 'desc' : 'asc',
    page: PAGE.test(page) ? Number(page) : 1,
  };
  if (spec.which) view.which = spec.which.values.includes(get('which')) ? get('which') : spec.which.values[0];
  if (spec.also) view.also = spec.also.values.includes(get('also')) ? get('also') : spec.also.values[0];
  if (spec.sizes) view.size = spec.sizes.find((n) => String(n) === get('size')) || spec.sizes[0];
  if (spec.typeOf) view.types = readTypes(params);
  if (Array.isArray(spec.labels)) {
    const asked = params.getAll('label');
    view.labels = spec.labels.filter((l) => asked.includes(l));
  }
  return view;
}

// The address of a view: each part away from its default, in the order filter, choice, which, also, type, label, sort, dir,
// size, page.
// The chosen types stand as one type parameter each, or one empty type for none chosen, and not at all for the opening
// set. The pressed labels stand as one label parameter each.
function viewParams(view, spec) {
  const out = new URLSearchParams();
  if (view.filter) out.set('filter', view.filter);
  if (view.choice !== spec.choices[0]) out.set('choice', view.choice);
  if (spec.which && view.which !== spec.which.values[0]) out.set('which', view.which);
  if (spec.also && view.also !== spec.also.values[0]) out.set('also', view.also);
  if (spec.typeOf && Array.isArray(view.types)) {
    if (view.types.length) for (const t of view.types) out.append('type', t);
    else out.append('type', '');
  }
  if (Array.isArray(spec.labels) && Array.isArray(view.labels)) for (const l of view.labels) out.append('label', l);
  if (view.sort !== spec.sorts[0]) out.set('sort', view.sort);
  if (view.dir === 'desc') out.set('dir', 'desc');
  if (spec.sizes && view.size !== spec.sizes[0]) out.set('size', String(view.size));
  if (view.page > 1) out.set('page', String(view.page));
  return out;
}

// An address with a view written in: every part outside the view kept, then the view's parts (viewParams).
const VIEW_KEYS = ['filter', 'choice', 'sort', 'dir', 'page'];
function withView(params, view, spec) {
  const out = new URLSearchParams(params);
  for (const k of VIEW_KEYS) out.delete(k);
  if (spec.which) out.delete('which');
  if (spec.also) out.delete('also');
  if (spec.sizes) out.delete('size');
  if (spec.typeOf) out.delete('type');
  if (Array.isArray(spec.labels)) out.delete('label');
  for (const [k, v] of viewParams(view, spec)) out.append(k, v);
  return out;
}

// The rows a page of the view holds.
const sizeOf = (view) => view.size || PAGE_SIZE;

// How many filters a view of `spec` has on: the filter box, the choice, `which` and `also` count one each.
function filtersOn(view, spec) {
  return [view.filter !== '', view.choice !== 'all', !!spec.which && view.which !== spec.which.values[0], !!spec.also && view.also !== spec.also.values[0]].filter(Boolean).length;
}

// Two values of a column: numbers by size; text without case, then as written.
function compare(kind, a, b) {
  if (kind === 'number') return a - b;
  return byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b);
}

/**
 * The rows a view shows. A row matches the filter when its name, lowercased, holds the filter, lowercased; a row with
 * no name matches only an empty filter. A spec with matches(row, text) decides instead, given the filter lowercased.
 * The choice "all" keeps every row; another keeps the rows whose choice it is, or those spec.keeps(row, choice) says. A spec with typeOf keeps the rows of
 * the chosen types first, view.types or the opening set, and counts its total over them.
 * The sorted column orders the rows, A to Z or Low to high, or the reverse; a row with no value in it comes last either
 * way, and ties keep the order the rows came in, which is name order. The page is clamped to the pages there are.
 * `spec` is { name(row), choice(row), columns: { [sort]: { kind, value(row), waiting } }, typeOf?, opening?, matches?,
 * keeps?, which?, also? }.
 * Returns { rows, total, matched, page, pages, start, end, waiting }: start and end count from 1, 0 and 0 with no row.
 * A spec with typeOf also gives `whole`, the number of rows given.
 */
function arrange(rows, view, spec) {
  const text = view.filter.toLowerCase();
  const chosen = spec.typeOf ? new Set(chosenTypes(view, rows, spec)) : null;
  const pool = chosen ? rows.filter((row) => chosen.has(spec.typeOf(row))) : rows;
  const kept = pool.filter((row) => {
    if (text) {
      if (spec.matches) {
        if (!spec.matches(row, text)) return false;
      } else {
        const name = spec.name(row);
        if (typeof name !== 'string' || !name.toLowerCase().includes(text)) return false;
      }
    }
    if (spec.which && view.which !== spec.which.values[0] && !spec.which.keeps(row, view.which)) return false;
    if (spec.also && view.also !== spec.also.values[0] && !spec.also.keeps(row, view.also)) return false;
    if (view.choice === 'all') return true;
    return spec.keeps ? spec.keeps(row, view.choice) : spec.choice(row) === view.choice;
  });
  const column = spec.columns[view.sort];
  const sign = view.dir === 'desc' ? -1 : 1;
  const sorted = kept
    .map((row, at) => ({ row, at, value: column.value(row) }))
    .sort((a, b) => {
      if (missing(a.value) || missing(b.value)) return (missing(a.value) - missing(b.value)) || a.at - b.at;
      return sign * compare(column.kind, a.value, b.value) || a.at - b.at;
    })
    .map((x) => x.row);
  const size = sizeOf(view);
  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const page = Math.min(Math.max(1, view.page), pages);
  const start = sorted.length ? (page - 1) * size + 1 : 0;
  const end = Math.min(page * size, sorted.length);
  const out = {
    rows: sorted.slice(start ? start - 1 : 0, end),
    total: pool.length,
    matched: sorted.length,
    page,
    pages,
    start,
    end,
    waiting: column.waiting === true,
  };
  if (spec.typeOf) out.whole = rows.length;
  return out;
}

// The types a view keeps: the list it chose, or the spec's opening set when it chose none.
function chosenTypes(view, rows, spec) {
  return Array.isArray(view.types) ? view.types : spec.opening(rows);
}
// Whether two lists of types hold the same types, whatever their order.
function sameTypes(a, b) {
  if (a.length !== b.length) return false;
  const x = [...a].sort(byCode);
  const y = [...b].sort(byCode);
  return x.every((t, i) => t === y[i]);
}

// One { type, count } for each type the rows hold, counted over every row, A to Z without case, then as written.
function typeCounts(rows, typeOf) {
  const counts = new Map();
  for (const row of rows) {
    const t = typeOf(row);
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  return [...counts.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => byWords(String(a.type), String(b.type)));
}

// The view after a press of a type's button: the type turned on or off, the types by code point, on page 1. A set
// equal to the opening set is null, so the address carries no type.
function toggleType(view, type, rows, spec) {
  const now = chosenTypes(view, rows, spec);
  const next = (now.includes(type) ? now.filter((t) => t !== type) : [...now, type]).sort(byCode);
  return { ...view, types: sameTypes(next, spec.opening(rows)) ? null : next, page: 1 };
}

// The view once the rows show: each chosen type the rows do not hold dropped, and a set equal to the opening set null.
// The same view comes back when nothing changes.
function settleTypes(view, rows, spec) {
  if (!Array.isArray(view.types)) return view;
  const held = new Set(rows.map((row) => spec.typeOf(row)));
  const kept = view.types.filter((t) => held.has(t));
  if (sameTypes(kept, spec.opening(rows))) return { ...view, types: null };
  return kept.length === view.types.length ? view : { ...view, types: kept };
}

/**
 * The total line under a table, as the words file's id and its values, or null where none stands (no row, or no row
 * matches). While the sorted column waits on its read: X77. With a filter, a choice, `which` or `also` (whose first value is `all`): X73 on one page, X74 over more.
 * Otherwise: L20 on one page, X75 on a last page of one row, X72 on any other page. L20's values say n; the page picks
 * its form, and fills X73's {things}.
 */
function totalLine(arranged, view) {
  const { total, matched, start, end } = arranged;
  if (!total || !matched) return null;
  if (arranged.waiting) return { id: 'X77', values: { a: start, b: end } };
  if (view.filter || view.choice !== 'all' || (view.which && view.which !== 'all') || (view.also && view.also !== 'all')) {
    return matched <= sizeOf(view)
      ? { id: 'X73', values: { m: matched, n: total } }
      : { id: 'X74', values: { a: start, b: end, m: matched, n: total } };
  }
  if (total <= sizeOf(view)) return { id: 'L20', values: { n: total } };
  if (start === end) return { id: 'X75', values: { n: total } };
  return { id: 'X72', values: { a: start, b: end, n: total } };
}

// The view a table shows while its sorted column reads (ADR tapestry-explorer-read/0002 Decision 4): the order and
// the page of `last`, the view it showed on its last render, so the rows already shown stay. A filter or a choice
// changed since applies at once, on the page the view names. The table keeps `last` as what it shows while it waits,
// so a filter typed and then deleted stays on the page the view names.
function heldView(view, last) {
  const same = view.filter === last.filter && view.choice === last.choice;
  return { ...view, sort: last.sort, dir: last.dir, page: same ? last.page : view.page };
}

/**
 * The filter box's own text (review rounds 1 and 2 of tapestry-explorer-read #2). The box writes the address on each
 * keystroke, and the router applies each write in a transition: the address follows late, and may skip a write in
 * between. So the box keeps its text, and the texts it sent that the address has not shown. `boxFollows` takes the
 * address each time it moves. A text the box sent keeps the box as it is, and the writes before it are in. The last
 * text it sent means every write is in. A text it never sent is a change from outside, such as Back or an address
 * opened by hand, and replaces the box's text.
 *
 * `key` is the address's own key, which the router makes new for every navigation. A render before the router applies
 * a write shows the key and the filter the box last saw, so it keeps every text sent, even when that filter is also the
 * box's last text. A new key showing that text ends the list. A new filter under the same key is a move too: the page
 * opens under the key "default", and an entry the router did not make reads "default" as well. Without a key, the box
 * follows each filter that differs from the one it last saw.
 */
function openBox(filter, key) {
  return { text: filter, seen: filter, sent: [], key };
}
function typeInBox(box, text) {
  return { ...box, text, sent: [...box.sent, text] };
}
function boxFollows(box, filter, key) {
  if (filter === box.seen && (key === undefined || key === box.key)) return box;
  const last = box.sent.length - 1;
  const at = last >= 0 && box.sent[last] === filter ? last : box.sent.indexOf(filter);
  if (at < 0) return openBox(filter, key);
  return { ...box, seen: filter, key, sent: box.sent.slice(at + 1) };
}

// The page "Go to page" opens: a whole number from 1, past the last page the last page. null for anything else.
function goToPage(entry, pages) {
  const text = String(entry).trim();
  if (!/^[0-9]+$/.test(text)) return null;
  const n = Number(text);
  return n >= 1 ? Math.min(n, pages) : null;
}

module.exports = {
  PAGE_SIZE, FILTER_FROM, GO_TO_FROM, readView, viewParams, withView, arrange, totalLine, heldView, goToPage,
  sizeOf, filtersOn, openBox, typeInBox, boxFollows, typeCounts, toggleType, settleTypes,
};
