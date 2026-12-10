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
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerTable` alias in ui/vite.config.js.
 */

'use strict';

// Rows on a page; the filter box stands over a table of more rows than FILTER_FROM - 1; "Go to page" over more pages
// than GO_TO_FROM - 1.
const PAGE_SIZE = 25;
const FILTER_FROM = 11;
const GO_TO_FROM = 41;

const PAGE = /^[1-9][0-9]*$/;

// The view an address names. A part it cannot read opens at its default: no filter, the first choice, the first sort,
// A to Z, page 1. `params` is a URLSearchParams; `spec` is { choices, sorts }.
function readView(params, spec) {
  const get = (k) => {
    const v = params.get(k);
    return typeof v === 'string' ? v : '';
  };
  const choice = get('choice');
  const sort = get('sort');
  const page = get('page');
  return {
    filter: get('filter'),
    choice: spec.choices.includes(choice) ? choice : spec.choices[0],
    sort: spec.sorts.includes(sort) ? sort : spec.sorts[0],
    dir: get('dir') === 'desc' ? 'desc' : 'asc',
    page: PAGE.test(page) ? Number(page) : 1,
  };
}

// The address of a view: each part away from its default, in the order filter, choice, sort, dir, page.
function viewParams(view, spec) {
  const out = new URLSearchParams();
  if (view.filter) out.set('filter', view.filter);
  if (view.choice !== spec.choices[0]) out.set('choice', view.choice);
  if (view.sort !== spec.sorts[0]) out.set('sort', view.sort);
  if (view.dir === 'desc') out.set('dir', 'desc');
  if (view.page > 1) out.set('page', String(view.page));
  return out;
}

// An address with a view written in: every part outside the view kept, then the view's parts (viewParams).
const VIEW_KEYS = ['filter', 'choice', 'sort', 'dir', 'page'];
function withView(params, view, spec) {
  const out = new URLSearchParams(params);
  for (const k of VIEW_KEYS) out.delete(k);
  for (const [k, v] of viewParams(view, spec)) out.set(k, v);
  return out;
}

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const missing = (v) => v === null || v === undefined;

// Two values of a column: numbers by size; text without case, then as written.
function compare(kind, a, b) {
  if (kind === 'number') return a - b;
  return byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b);
}

/**
 * The rows a view shows. A row matches the filter when its name, lowercased, holds the filter, lowercased; a row with
 * no name matches only an empty filter. The choice "all" keeps every row; another keeps the rows whose choice it is.
 * The sorted column orders the rows, A to Z or Low to high, or the reverse; a row with no value in it comes last either
 * way, and ties keep the order the rows came in, which is name order. The page is clamped to the pages there are.
 * `spec` is { name(row), choice(row), columns: { [sort]: { kind, value(row), waiting } } }.
 * Returns { rows, total, matched, page, pages, start, end, waiting }: start and end count from 1, 0 and 0 with no row.
 */
function arrange(rows, view, spec) {
  const text = view.filter.toLowerCase();
  const kept = rows.filter((row) => {
    if (text) {
      const name = spec.name(row);
      if (typeof name !== 'string' || !name.toLowerCase().includes(text)) return false;
    }
    return view.choice === 'all' || spec.choice(row) === view.choice;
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
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, view.page), pages);
  const start = sorted.length ? (page - 1) * PAGE_SIZE + 1 : 0;
  const end = Math.min(page * PAGE_SIZE, sorted.length);
  return {
    rows: sorted.slice(start ? start - 1 : 0, end),
    total: rows.length,
    matched: sorted.length,
    page,
    pages,
    start,
    end,
    waiting: column.waiting === true,
  };
}

/**
 * The total line under a table, as the words file's id and its values, or null where none stands (no row, or no row
 * matches). While the sorted column waits on its read: X77. With a filter or a choice: X73 on one page, X74 over more.
 * Otherwise: L20 on one page, X75 on a last page of one row, X72 on any other page. L20's values say n; the page picks
 * its form, and fills X73's {things}.
 */
function totalLine(arranged, view) {
  const { total, matched, start, end } = arranged;
  if (!total || !matched) return null;
  if (arranged.waiting) return { id: 'X77', values: { a: start, b: end } };
  if (view.filter || view.choice !== 'all') {
    return matched <= PAGE_SIZE
      ? { id: 'X73', values: { m: matched, n: total } }
      : { id: 'X74', values: { a: start, b: end, m: matched, n: total } };
  }
  if (total <= PAGE_SIZE) return { id: 'L20', values: { n: total } };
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
  openBox, typeInBox, boxFollows,
};
