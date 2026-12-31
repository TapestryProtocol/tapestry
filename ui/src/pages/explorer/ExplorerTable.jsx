import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { WORDS, fill, parts } from '@tapestry/explorerWords';
import {
  FILTER_FROM, GO_TO_FROM, arrange, totalLine, heldView, goToPage, typeCounts,
  toggleType, sizeOf, filtersOn,
} from '@tapestry/explorerTable';
import { Button } from './ds/Button';
import Parts from './Parts';
import ScrollBox from './ScrollBox';
import TypeName from './TypeName';
import useFilterBox from './useFilterBox';
import { GAP, barEnd } from './useSheet';
import Loom from '../../skins/Loom';

/**
 * A table card's filter row, scroll box and foot, as every Explorer table shares them (design guide B4 and the Table
 * card; story tapestry-explorer-read/2, ADR tapestry-explorer-read/0002 Decisions 4 and 6). The rules run in
 * src/lib/explorerTable.js; this piece draws them.
 *
 * The table holds every row in the page, in name order. `view` is the view the address names, and `onView(next)`
 * writes the next view back. The address follows each write late, so the filter box keeps its own text, and every
 * write carries it (openBox in explorerTable.js). A sort whose column still reads keeps the order and the page shown,
 * under X77, until the read ends (heldView). The clamp of an open description is measured before it paints, and again
 * when it changes size: `measure(node)` says whether the clamped text overflows, by its scrollHeight against its
 * clientHeight unless a caller passes its own.
 *
 * A Relationships table's spec carries typeOf and opening, and its view `types` (ADR tapestry-explorer-read/0004
 * Decision 8). A row of type buttons then stands above the table, one a type of the whole table, A to Z, each with its
 * count, and X114 beside them. A press turns a type on or off and goes to page 1. When the chosen types leave no row,
 * X115 takes the table's place and the buttons stay. Its spec's matches(row, text) keeps a row by the name at either
 * end, and a filter that matches nothing reads X81.
 *
 * A table that reads its rows a page at a time passes `paged` (ADR tapestry-explorer-nodes/0001 Decision 7): `rows` is
 * then the page's rows, nothing is arranged here, and the total line, the filter box and the pager follow `paged`.
 * While its next read runs the total line reads X77 for the rows asked for, and "Previous" and "Next" do not respond.
 * Without it the table runs as above.
 *
 * The Elements table's marks (ADR tapestry-explorer-read/0007 Decision 4) add six things, each off by default: a
 * column's `label`, `sortWords` and `sortOff`, a choice's `off`, `choicesNote`, `holdChoice` and `onShown`. A control
 * that cannot be used yet (sortOff, off) stays reachable: it carries aria-disabled and the description its `describedBy`
 * names, and a press does nothing. While `holdChoice` holds, the rows arrange with the choice "all", the total line reads
 * X77, no page is written back, and "Previous" and "Next" do not respond, as for a waiting column; the choice button
 * still shows pressed.
 *
 * Props:
 *   rows         every row, in name order
 *   view, onView the view and how to change it
 *   spec         explorerTable.js's arrange spec: { name(row), choice(row), columns, typeOf?, opening?, matches? }
 *   columns      the columns in order: { key, term, label, numeric, oneLine, control(row), width, cell(row), fold(row), foldLine, sortable,
 *                sortWords, sortOff, describedBy }. control(row) is true where the row's cell holds a button, so the
 *                cell takes the Table card's control padding and a row of one line keeps its 48 px (Table card, rule
 *                4). The first is the name column; its cell is the row's header, and holds the disclosure triangle and
 *                the description. A column with sortable: false shows its term alone, with no sort button and no
 *                aria-sort. `label` is a node the heading shows in place of `term`, which AN3's {column} keeps as plain
 *                text; `sortWords` is [up, down], the order's words in place of X78's;
 *                `sortOff` makes the sort button one that cannot be used yet, described by `describedBy`
 *   choices      the filter choices: { key, template, count, off, describedBy }, count a number, 'pending' or null (not
 *                read). A table whose only choice is "all" passes none, or that one, and shows no choice row (ADR
 *                tapestry-explorer-read/0003 Decision 8). A choice with `off` shows no count and cannot be used yet,
 *                described by `describedBy`
 *   choicesNote  a node that stands after the choice buttons
 *   holdChoice   true while the table cannot apply the view's choice yet
 *   onShown      (rows) => called with the rows on screen when they change
 *   filterLabel  the filter box's visible label
 *   noun         { one, many, thing, things }: the total line's L20 forms, and X73's and X80's nouns
 *   rowKey(row), rowName(row), describe(row)  a row's key, its name as words, and its description or null
 *   strip        what stands between the filter row and the scroll box: the strip of a failed read, or nothing
 *   wide         true for a table whose columns need a full window: it keeps that width and scrolls sideways in its box
 *   measure      (node) => whether a clamped description overflows
 *   address      the address's key, new for each navigation (the router's location.key). The filter box follows the
 *                address when the key or the filter changes. A table whose view lives in the address passes it. Without
 *                it, the box follows each filter it has not seen, and keeps the texts it sent when the address leaves
 *                one and comes back to the box's first text
 *   paged        for a table that reads by page: { total, matched, page, pages, start, end, reading, asked: { a, b } }
 *                (explorerNodes.js's pagedOf)
 *   totalTail    text that follows the total line, except X77
 *   rowEnd       { className, cell(row) }: a last cell of each row, after "Preview", with that class, such as a set's
 *                controls (tapestry-explorer-change #9; ADR tapestry-explorer-change/0009 Decision 3). The head row
 *                then has an empty last heading too
 *   rowAfter     (row, colSpan) => a row of its own under the row, or null, such as a set's card
 *   tableClass   a class the table takes beside its own
 *   filter       the page's own useFilterBox, for a page that draws the filter and the choices itself
 *   folded       true while each row is one bar, for a page in one column (story tapestry-explorer-finish #14; ADR
 *                tapestry-explorer-finish/0009 Decision 3). A cell then shows its column's fold(row) where it has one,
 *                and the table, its rows and its cells name their roles, which a browser drops when it lays them out
 *                another way. A column with foldLine has a line of the bar to itself. The box does not scroll: the page does, and goes back to the head of the list where the
 *                box goes back to its top
 *   onMoved      (heading) => called before the browser paints when a folded list shows another page, order, filter or
 *                choice, with the control of the sorted column. The preview's sheet closes then: its row moved or went
 *
 * A Properties table a writer sees (story tapestry-explorer-change #18; ADR tapestry-explorer-change/0018 Decision 6)
 * adds two, each off by default: a column's `className`, added to its heading and to each of its cells, the name cell
 * included; and the name cell's control padding (explorer-cell-control) where the column's control(row) holds, as a
 * cell's. Its cards come through rowAfter, as a set's do.
 *
 * A page that draws the filter and the choices in its left column (story tapestry-explorer-finish #12; ADR
 * tapestry-explorer-finish/0007 Decision 4) passes `filter`, its own useFilterBox, and draws them with FilterBox and
 * ChoiceList below. The table then draws no filter row, and everything else follows that box as it follows its own.
 *
 * A table that passes `threads` has the drawing of the skins beside its rows and its choices (Loom.jsx; story
 * brain-home #8). It is given the choice that holds each row, or each choice itself, and says which threads pass over.
 *
 * A table that passes `rowThreads` has them too (story tapestry-explorer-finish #21; ADR tapestry-explorer-finish/0013).
 * It is given the rows on screen and says which threads pass over each, and its choices have none. A row that rowAfter
 * opens under another is no row of the drawing.
 */

const overflows = (node) => !!node && node.scrollHeight > node.clientHeight;
const countText = (n) => n.toLocaleString('en-US');

/**
 * A choice's words with its count: the number, a still bar while it reads, or nothing when it could not be read. A
 * choice that cannot be used yet (off) stays reachable, with aria-disabled and its description. A choice with
 * `pressable` can be pressed whatever its count, as the Nodes table's "All" on a graph too large to count
 * (ADR tapestry-explorer-validation/0001 Decision 4). The Nodes table draws its choices in its card's head with this
 * piece, so it is exported. In a stack the words are one piece at the start of the button and the count is at its end.
 */
export function ChoiceButton({ choice, pressed, onPress, stacked = false }) {
  const at = choice.template.indexOf('{n}');
  const before = at < 0 ? choice.template : choice.template.slice(0, at);
  const after = at < 0 ? '' : choice.template.slice(at + 3);
  const { count, off } = choice;
  const words = <Parts of={parts(before)} />;
  const usable = !off && (choice.pressable === true || (typeof count === 'number' && count > 0));
  return (
    <button
      type="button"
      className="explorer-choice body-small"
      aria-pressed={pressed}
      disabled={!usable && !off}
      aria-disabled={off ? true : undefined}
      aria-describedby={off ? choice.describedBy : undefined}
      onClick={usable ? onPress : undefined}
    >
      {stacked ? <span className="explorer-choice-words">{words}</span> : words}
      {typeof count === 'number' && <span className="explorer-choice-count">{countText(count)}</span>}
      {count === 'pending' && <span className="explorer-bar explorer-bar-choice" aria-hidden="true" />}
      {stacked && !after ? null : <Parts of={parts(after)} />}
    </button>
  );
}

/** The filter box and its label, over the view that `box` (useFilterBox) changes. */
export function FilterBox({ label, box }) {
  return (
    <span className="explorer-filter">
      <label htmlFor={box.id} className="body-small">{label}</label>
      <input
        id={box.id}
        ref={box.input}
        className="explorer-input body-small"
        value={box.text}
        onChange={(e) => box.type(e.target.value)}
      />
    </span>
  );
}

/**
 * The choices of a table. With `threads` each has the threads of the rows it holds, drawn by itself; `stacked`, they
 * stand one under the other and a thread runs from one to the next, as it does beside the rows.
 */
export function ChoiceList({ choices, view, box, threads = null, stacked = false }) {
  return (
    <span className={['explorer-choices', stacked && 'explorer-choices-stacked', threads && 'explorer-woven'].filter(Boolean).join(' ')}>
      {threads && <Loom rows=".explorer-choice" {...threads(choices.map((c) => c.key))} tone={choices.map((c) => (view.choice === c.key ? 'black' : c.count > 0 ? 'white' : 'off'))} asKey={!stacked} />}
      {choices.map((c) => (
        <ChoiceButton key={c.key} choice={c} pressed={view.choice === c.key} onPress={() => box.change({ choice: c.key, page: 1 })} stacked={stacked} />
      ))}
    </span>
  );
}

/** The order a sorted column is in, in words: X78's, or the column's sortWords. Null on a column that is not sorted. */
function sortState(column, view) {
  if (view.sort !== column.key) return null;
  if (column.sortWords) return view.dir === 'desc' ? column.sortWords[1] : column.sortWords[0];
  if (column.numeric) return view.dir === 'desc' ? WORDS.X78[4] : WORDS.X78[3];
  return view.dir === 'desc' ? WORDS.X78[2] : WORDS.X78[1];
}

/**
 * A column's heading, which is the control that sorts by it (ADR tapestry-explorer-finish/0009 Decision 5). The arrow
 * points the way the column is sorted, or the way a first press would sort it, and explorer.css says when it shows. The
 * order's words are the button's name (AN3), and stand in view only where an arrow can't say them.
 */
function Heading({ column, view, onSort, inset, folded }) {
  const place = folded ? { role: 'columnheader' } : { style: { width: column.width } };
  const classes = ['caption', column.numeric ? 'explorer-num' : '', inset ? 'explorer-inset' : '', column.className || ''].filter(Boolean).join(' ');
  const words = column.label || column.term;
  if (column.sortable === false) {
    return (
      <th scope="col" className={classes} {...place}>
        <span className="explorer-heading explorer-heading-plain"><span className="explorer-term">{words}</span></span>
      </th>
    );
  }
  const state = sortState(column, view);
  const label = state ? fill(WORDS.AN3[1], { column: column.term, state }) : fill(WORDS.AN3[0], { column: column.term });
  const sorted = state ? (view.dir === 'desc' ? 'descending' : 'ascending') : undefined;
  const off = !!column.sortOff;
  const said = state && !WORDS.X78.includes(state) ? state : null;
  return (
    <th scope="col" className={classes} {...place} aria-sort={sorted}>
      <span className="explorer-heading">
        <button
          type="button"
          className="explorer-text-control explorer-sort"
          aria-label={label}
          aria-disabled={off ? true : undefined}
          aria-describedby={off ? column.describedBy : undefined}
          onClick={off ? undefined : onSort}
        >
          <span className="explorer-term">{words}</span>
          {said && <span className="explorer-sort-words">{said}</span>}
          <svg className={sorted === 'descending' ? 'explorer-sort-arrow explorer-sort-arrow-down' : 'explorer-sort-arrow'} viewBox="0 0 10 8" aria-hidden="true" focusable="false"><path d="M5 0 10 8H0Z" /></svg>
        </button>
      </span>
    </th>
  );
}

/** The name cell: the triangle where the row has a description, the name, and the description while open. */
function NameCell({ row, column, name, description, anyDescribed, measure, role }) {
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(false);
  const [long, setLong] = useState(false);
  const text = useRef(null);
  useLayoutEffect(() => {
    if (!open || full) return undefined;
    const node = text.current;
    setLong(measure(node));
    if (!node || typeof ResizeObserver !== 'function') return undefined;
    const watch = new ResizeObserver(() => setLong(measure(node)));
    watch.observe(node);
    return () => watch.disconnect();
  }, [open, full, description, measure]);
  return (
    <th scope="row" role={role} className={['body-small explorer-name', column.className, column.control && column.control(row) && 'explorer-cell-control'].filter(Boolean).join(' ')}>
      <span className="explorer-name-line">
        {description !== null && (
          <button
            type="button"
            className="explorer-triangle"
            aria-expanded={open}
            aria-label={fill(WORDS.AN2[open ? 1 : 0], { name })}
            onClick={() => { setOpen(!open); setFull(false); }}
          >
            <span className={open ? 'explorer-triangle-shape explorer-triangle-open' : 'explorer-triangle-shape'} aria-hidden="true" />
          </button>
        )}
        {description === null && anyDescribed && <span className="explorer-triangle-space" aria-hidden="true" />}
        <span>{column.cell(row)}</span>
      </span>
      {open && (
        <span className="explorer-description-box">
          <span ref={text} className={full ? 'explorer-description' : 'explorer-description explorer-clamp'}>{description}</span>
          {long && (
            <button type="button" className="explorer-text-control explorer-show-all body-small" aria-expanded={full} onClick={() => setFull(!full)}>
              {full ? WORDS.X70[1] : WORDS.X70[0]}
            </button>
          )}
        </span>
      )}
    </th>
  );
}

/** "Go to page": a whole number from 1, on Enter. Any other entry opens no page. */
function GoToPage({ pages, onPage }) {
  const id = useId();
  const [entry, setEntry] = useState('');
  const onKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const target = e.currentTarget || e.target;
    const page = goToPage(target && typeof target.value === 'string' ? target.value : entry, pages);
    if (page !== null) onPage(page);
  };
  return (
    <span className="explorer-go-to">
      <label htmlFor={id} className="body-small">{WORDS.X76}</label>
      <input
        id={id}
        className="explorer-input body-small"
        inputMode="numeric"
        value={entry}
        onChange={(e) => setEntry(e.target.value)}
        onKeyDown={onKeyDown}
      />
    </span>
  );
}

const sameView = (a, b) => a.filter === b.filter && a.choice === b.choice && a.which === b.which && a.also === b.also && a.size === b.size && a.sort === b.sort && a.dir === b.dir && a.page === b.page;

/** The total line's words, its figures with a comma for thousands. A filtered table with a panel reads HA53 for X74. */
function totalText(line, noun, panel) {
  const values = Object.fromEntries(Object.entries(line.values).map(([k, v]) => [k, countText(v)]));
  if (line.id === 'L20') return line.values.n === 1 ? noun.one : fill(noun.many, values);
  if (line.id === 'X73') return fill(WORDS.X73, { ...values, things: noun.things });
  return fill(panel && line.id === 'X74' ? WORDS.HA53 : WORDS[line.id], values);
}

/** The panel's button, how many filters are on, and "Clear the filters", which stands while a row shows. */
function PanelBar({ panel, id, open, onOpen, on, onClear, openerRef }) {
  return (
    <div className="explorer-filter-row">
      <button ref={openerRef} type="button" className="explorer-text-control body-small" aria-expanded={open} aria-controls={id} onClick={onOpen}>{panel.toggle[open ? 1 : 0]}</button>
      {on > 0 && <span className="body-small">{on === 1 ? panel.filtersOn[1] : fill(panel.filtersOn[0], { n: on })}</span>}
      {onClear && <button type="button" className="explorer-text-control body-small" onClick={onClear}>{panel.clear}</button>}
    </div>
  );
}

export default function ExplorerTable({
  rows, view, onView, spec, columns, choices = null, filterLabel, noun, rowKey, rowName, describe, strip = null, wide = false,
  measure = overflows, address, paged = null, totalTail = '', totalOverride = null, choicesNote = null, holdChoice = false, onShown = null,
  onPreview = null, canPreview = null, selectedKey = null, previewKey = rowKey, rowEnd = null, rowAfter = null, tableClass = null, panel = null, threads = null, rowThreads = null, filter = null, folded = false, onMoved = null, label = null,
}) {
  const [panelOpen, setPanelOpen] = useState(false);
  const panelId = useId();
  const panelOpener = useRef(null);
  const scrollBox = useRef(null);

  const ownBox = useFilterBox({ view, onView, address });
  const box = filter || ownBox;
  const { typing, change, clear } = box;

  // While the sorted column reads, the rows stand in the order and on the page last shown, and `last` follows what is
  // shown, so a filter typed and deleted meanwhile stays on page 1. The total line names the rows the sort will show.
  // A table that reads by page arranges nothing here: its rows are the page, and `paged` says where they stand.
  const column = paged ? null : spec.columns[view.sort];
  const waits = !!(column && column.waiting);
  // A choice the table cannot apply yet is set aside, and the rows arrange as under "all".
  const applied = holdChoice ? { ...view, choice: 'all' } : view;
  const [last, setLast] = useState(applied);
  const shown = waits ? heldView(applied, last) : applied;
  if (!sameView(last, shown)) setLast(shown);
  const target = paged ? { ...paged, rows } : arrange(rows, applied, spec);
  const arranged = waits ? arrange(rows, shown, spec) : target;
  const reading = !!(paged && paged.reading);
  // A paged table's line and its "nothing matched" name the filter of the answer on screen, which a read still to
  // come, or one that failed, has not replaced. Over nothing matched, a read on its way shows X77, unless the rows it
  // asks for run backwards: the filter is again the one that matched nothing (ADR tapestry-explorer-nodes/0001
  // Amendment 2).
  const shownFilter = paged ? paged.filter || '' : view.filter;
  let line;
  if (reading) line = { id: 'X77', values: paged.asked };
  else if (holdChoice) line = target.total && target.matched ? { id: 'X77', values: { a: target.start, b: target.end } } : null;
  else line = totalLine(target, paged ? { ...view, filter: shownFilter } : view);
  const whole = paged ? paged.total : rows.length;
  const anyDescribed = rows.some((row) => describe(row) !== null);
  const typed = typeof spec.typeOf === 'function';
  const types = typed ? typeCounts(rows, spec.typeOf) : [];
  const chosen = typed ? (Array.isArray(view.types) ? view.types : spec.opening(rows)) : [];

  const sortBy = (key) => change(view.sort === key ? { dir: view.dir === 'desc' ? 'asc' : 'desc', page: 1 } : { sort: key, dir: 'asc', page: 1 });
  // A panel's "Clear the filters" goes away once pressed, so focus goes to the panel's button.
  const clearAll = () => {
    box.put('');
    change({ filter: '', choice: 'all', page: 1, ...(spec.which ? { which: spec.which.values[0] } : {}), ...(spec.also ? { also: spec.also.values[0] } : {}) });
    if (panelOpener.current) panelOpener.current.focus();
  };
  const on = panel ? filtersOn(view, spec) : 0;
  const pressType = (t) => onView(toggleType({ ...view, filter: box.text }, t, rows, spec));

  // A page past the end shows the last page, and the address says so. Nothing is written back while the sort waits,
  // while the choice is held, or while the address has not caught up with the box. A table that reads by page writes
  // its own page back.
  useEffect(() => {
    if (!paged && !waits && !holdChoice && !typing && target.page !== view.page) onView({ ...view, page: target.page });
  }, [paged, waits, holdChoice, typing, target.page, view, onView]);

  // The rows on screen go to onShown when they change, read through their keys.
  const onScreen = useRef(arranged.rows);
  onScreen.current = arranged.rows;
  const screenKeys = onShown ? arranged.rows.map(rowKey).join(String.fromCharCode(10)) : '';
  useEffect(() => {
    if (onShown) onShown(onScreen.current);
  }, [screenKeys, onShown]);

  // Another page, order, filter, choice or set of chosen types opens at the top of the box.
  const place = [shown.filter, shown.choice, shown.which, shown.also, shown.size, String(shown.types), shown.sort, shown.dir, arranged.page].join(String.fromCharCode(10));
  useLayoutEffect(() => {
    if (folded && onMoved) onMoved(scrollBox.current && scrollBox.current.querySelector ? scrollBox.current.querySelector('[aria-sort] button') : null);
  }, [place]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const node = scrollBox.current;
    if (!node) return;
    node.scrollTop = 0;
    const frame = folded && node.closest ? node.closest('.explorer') : null;
    const over = frame ? node.getBoundingClientRect().top - barEnd(frame) - GAP : 0;
    if (over < 0) window.scrollBy(0, over);
  }, [place]); // eslint-disable-line react-hooks/exhaustive-deps

  const prevOff = waits || holdChoice || reading || arranged.page <= 1;
  const nextOff = waits || holdChoice || reading || arranged.page >= arranged.pages;

  const isSelected = (row) => !!selectedKey && previewKey(row) === selectedKey;
  const drawn = rowThreads ? rowThreads(arranged.rows) : threads ? threads(arranged.rows.map(spec.choice)) : null;
  const woven = (name) => (drawn ? `${name} explorer-woven` : name);
  const role = (name) => (folded ? name : undefined);

  const choiceButtons = choices && choices.length > 1 && <ChoiceList choices={choices} view={view} box={box} threads={threads} />;
  const filterBox = <FilterBox label={filterLabel} box={box} />;

  return (
    <>
      {typed && (
        <div className="explorer-filter-row">
          <span className="explorer-choices explorer-several">
            {types.map(({ type: t, count }) => (
              <button key={t} type="button" className="explorer-choice body-small" aria-pressed={chosen.includes(t)} onClick={() => pressType(t)}>
                <code className="mono"><TypeName type={t} /></code>
                {' '}
                <span className="explorer-choice-count">{countText(count)}</span>
              </button>
            ))}
          </span>
          <p className="body-small">{WORDS.X114}</p>
        </div>
      )}
      {panel ? (
        <>
          <div className="explorer-filter-row">{choiceButtons}</div>
          {choicesNote}
          <PanelBar
            panel={panel}
            id={panelId}
            open={panelOpen}
            onOpen={() => setPanelOpen(!panelOpen)}
            on={on}
            onClear={on > 0 && arranged.matched > 0 ? clearAll : null}
            openerRef={panelOpener}
          />
          <div id={panelId} className="explorer-table-panel" hidden={!panelOpen}>
            {filterBox}
            {panel.controls(change)}
          </div>
        </>
      ) : filter ? null : (
        <div className="explorer-filter-row">
          {whole >= FILTER_FROM && filterBox}
          <span className="explorer-spacer" />
          {choiceButtons && (
            <>
              {choiceButtons}
              {choicesNote}
            </>
          )}
        </div>
      )}
      {strip}
      {typed && arranged.total === 0 ? (
        <div className="explorer-nothing">
          <p className="body-small">{WORDS.X115}</p>
        </div>
      ) : arranged.matched === 0 ? (
        reading && paged.asked.b >= paged.asked.a ? (
          <div className="explorer-foot">
            <p className="body-small explorer-total">{totalText(line, noun)}</p>
          </div>
        ) : panel ? (
          on > 0 && (
            <div className="explorer-nothing">
              <p className="body-small">{panel.nothing}</p>
              <span>
                <Button variant="secondary" onClick={clearAll}>{panel.clear}</Button>
              </span>
            </div>
          )
        ) : shownFilter ? (
          <div className="explorer-nothing">
            <p className="body-small">{spec.matches ? fill(WORDS.X81, { text: shownFilter }) : fill(WORDS.X80, { thing: noun.thing, text: shownFilter })}</p>
            <span>
              <Button variant="secondary" onClick={clear}>{WORDS.B34}</Button>
            </span>
          </div>
        ) : null
      ) : (
        <>
          <ScrollBox label={label} boxRef={scrollBox} className={woven(folded ? 'explorer-scroll explorer-scroll-folded' : 'explorer-scroll')}>
            {drawn && <Loom rows={rowAfter ? ':scope > table > tbody > tr[data-row]' : ':scope > table > tbody > tr'} moves={rowAfter ? ':scope > table' : null} {...drawn} tone={arranged.rows.map((row) => (isSelected(row) ? 'black' : 'white'))} />}
            <table role={role('table')} className={['explorer-table', folded && 'explorer-table-folded', anyDescribed && 'explorer-table-described', wide && 'explorer-table-wide', tableClass].filter(Boolean).join(' ')}>
              <thead role={role('rowgroup')}>
                <tr role={role('row')}>
                  {columns.map((c, i) => (
                    <Heading key={c.key} column={c} view={view} inset={i === 0 && anyDescribed && !folded} folded={folded} onSort={() => sortBy(c.key)} />
                  ))}
                  {onPreview && <th scope="col" role={role('columnheader')} className="caption explorer-col-preview" />}
                  {rowEnd && <th scope="col" role={role('columnheader')} className="caption explorer-col-controls" />}
                </tr>
              </thead>
              <tbody role={role('rowgroup')}>
                {arranged.rows.map((row) => {
                  const selected = isSelected(row);
                  const tr = (
                    <tr key={rowKey(row)} role={role('row')} data-row={rowAfter && drawn ? '' : undefined} className={selected ? 'explorer-row-selected' : undefined}>
                      <NameCell row={row} column={columns[0]} name={rowName(row)} description={describe(row)} anyDescribed={anyDescribed} measure={measure} role={role('rowheader')} />
                      {columns.slice(1).map((c) => (
                        <td key={c.key} role={role('cell')} className={['body-small', c.numeric && 'explorer-count', (c.oneLine || (folded && c.foldLine)) && 'explorer-one-line', c.control && c.control(row) && 'explorer-cell-control', c.className].filter(Boolean).join(' ')}>{folded && c.fold ? c.fold(row) : c.cell(row)}</td>
                      ))}
                      {onPreview && (
                        <td role={role('cell')} className="body-small explorer-cell-control explorer-cell-preview">
                          {(!canPreview || canPreview(row)) && (
                            <button
                              type="button"
                              className="explorer-text-control body-small"
                              aria-label={fill(WORDS.AN1, { name: rowName(row) })}
                              onClick={(e) => onPreview(row, e ? e.currentTarget : null)}
                            >
                              {WORDS.X69}
                            </button>
                          )}
                        </td>
                      )}
                      {rowEnd && <td role={role('cell')} className={`body-small explorer-cell-control ${rowEnd.className}`}>{rowEnd.cell(row)}</td>}
                    </tr>
                  );
                  if (!rowAfter) return tr;
                  return (
                    <Fragment key={rowKey(row)}>
                      {tr}
                      {rowAfter(row, columns.length + (onPreview ? 1 : 0) + (rowEnd ? 1 : 0))}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </ScrollBox>
          <div className="explorer-foot">
            <p className="body-small explorer-total">{totalOverride || (line ? `${totalText(line, noun, panel)}${line.id === 'X77' ? '' : totalTail}` : null)}</p>
            {whole > sizeOf(view) && (
              <span className="explorer-pager">
                <button
                  type="button"
                  className="explorer-text-control body-small"
                  aria-disabled={prevOff}
                  onClick={prevOff ? undefined : () => change({ page: arranged.page - 1 })}
                >
                  {WORDS.X71[0]}
                </button>
                <button
                  type="button"
                  className="explorer-text-control body-small"
                  aria-disabled={nextOff}
                  onClick={nextOff ? undefined : () => change({ page: arranged.page + 1 })}
                >
                  {WORDS.X71[1]}
                </button>
                {arranged.pages >= GO_TO_FROM && <GoToPage pages={arranged.pages} onPage={(page) => change({ page })} />}
              </span>
            )}
          </div>
        </>
      )}
    </>
  );
}
