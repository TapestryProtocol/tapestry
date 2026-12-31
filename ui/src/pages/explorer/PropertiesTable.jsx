import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { WORDS, FILLS, fill, parts, within } from '@tapestry/explorerWords';
import { above } from '@tapestry/explorerPicture';
import { byName, moreWords, typeCell, requiredWords, valuesFromParts, propertyNotes } from '@tapestry/explorerConcept';
import { authorWords, failsAddress, propertiesWriter, propertyFailure, propertyRows, propertyToast, theirsLine } from '@tapestry/explorerChange';
import { propertyThreads } from '@tapestry/threads';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import ChangeFailure, { Runs, boldWords } from './ChangeFailure';
import ChangePropertyCard, { valuesOf } from './ChangePropertyCard';
import ConceptChooserCard from './ConceptChooserCard';
import ConfirmPropertyDelete from './ConfirmPropertyDelete';
import ExplorerTable from './ExplorerTable';
import FailurePanel from './FailurePanel';
import { useFirmwareSafety } from './FirmwareSafetyContext';
import { FoldedNamed } from './FoldedCell';
import LockLine from './LockLine';
import MoreList from './MoreList';
import NewPropertyForm from './NewPropertyForm';
import Parts from './Parts';
import TabHead from './TabHead';
import { useTrailLinks } from './useTrail';
import { buildTableListSnapshot, usePanels } from './PanelsContext';
import Skeleton from './Skeleton';
import { FAILED, IN } from './readAll';
import { useToast } from './ToastContext';
import useProperties from './useProperties';
import useTableView from './useTableView';
import useChange from './useChange';

/**
 * A concept's "Properties" tab (tapestry-explorer-read #4; ADR tapestry-explorer-read/0004 Decisions 5, 6 and 10; design
 * guide B9): every property node under the concept's primary property, to any depth, the primary property included,
 * under the caption CP5. The read follows its cursor to the end; the table shows once every page is in, and then runs
 * story 2's rules through ExplorerTable, with no filter choice but "all".
 *
 * "Field name" reads the node's name, with its description under the triangle. "JSON type" reads X117's plain word,
 * then the stored word in mono; a stored word outside X117 reads in mono alone, and none leaves the cell empty.
 * "Required" reads X118's "Yes" or "No", or nothing when the read could not tell. "Parent property" names the parents
 * as story 3's cells name a list (X82). "Takes its values from" links each source's concept to its Overview, names a
 * set with no concept as plain text, or reads "No concept". Each column sorts by the words its cells read. Under the
 * table stand the notes X120 and X119, which stand with no row too, where no table and no total line stand. While it
 * reads, X85 over still skeleton rows; a failed read shows X43 with "Try again", which repeats that read alone.
 *
 * The owner and an admin change the properties here (story tapestry-explorer-change #18; ADR tapestry-explorer-change/0018
 * Decisions 4 to 11; Properties.dc.html). useProperties reads the facts and the concept's author beside the list, and
 * explorerChange.propertiesWriter says what the card shows: on the instance's own concept (controls), "Add a property"
 * (CH7) at the right end of the card's head, CH164 under the caption for another author's rows, and on each row
 * propertyRows lets change, "Change {property}" (CH195) and "Delete {property}…" (CH161), in a sixth column and, under
 * 1024 px, under the field name; the primary property reads CH165 under its name. Firmware's concept reads CH335 and
 * another author's CH163, with no control. Any other reader, and a writer while the facts read, sees the table as before.
 *
 * Firmware safety (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 §§ 3 and 6): the concept's firmware
 * fact counts only while the safety context reads `locked`. Then CH335 stands under the caption in a LockLine, followed
 * by CH330 for the owner or CH331 for an admin; with safety off the writer's controls show, as on the instance's own.
 * A form opened with safety off (the add form, a change card, the values chooser) stays open with what was typed when
 * safety comes back on (ADR § 4, decision 54), so its gate is the writer computed with `locked: false`; its save then
 * meets the lock. The confirm card follows its control, as a word's does.
 *
 * One thing opens at a time: the form of a new property (NewPropertyForm) above the table, or a row's change card
 * (ChangePropertyCard) or confirm card (ConfirmPropertyDelete) in a row of its own under the property's row. Opening
 * one closes the other, asking nothing. A change's answer closes it, shows the toast (explorerChange.propertyToast,
 * with CH188 to the Elements tab's failing elements), reads the list and the facts again, and puts focus back: on
 * CH7 after the form, on the shown copy of the row's control after a card, on the card's head after a delete.
 *
 * The first thread is over a property that is required, the second over one that takes its values from a concept (story
 * tapestry-explorer-finish #21; ADR tapestry-explorer-finish/0013).
 *
 * Where a property's values come from (story tapestry-explorer-change #16; ADR tapestry-explorer-change/0016 Decisions 6
 * to 9; Properties.dc.html states 14 to 17). On a row propertyRows gives `values`, the "Takes its values from" cell
 * holds its value, then one text control: "Choose a concept" (CH200), which opens ConceptChooserCard under the row as
 * the row's other cards open, or "Stop taking values from {source}" (CH201). A choice sends enumerate, a stop
 * unenumerate, at once; while it goes the control reads CH204 or CH205, aria-disabled, and the row's presses do nothing,
 * until the reads after the answer land. The toast is propertyToast's, with CH209 to the Elements tab when elements
 * hold a value the link does not allow; focus then returns to the row's values control. A refusal stands at the top of
 * the card (.explorer-properties-failure), titled by propertyFailure, until the next send or until a form or card opens.
 */

const VIEW = { choices: ['all'], sorts: ['name', 'type', 'required', 'parent', 'values'] };
const NOUN = { one: WORDS.W6[1], many: WORDS.X94[1], thing: FILLS.propertyThing, things: FILLS.propertyThings };

const nameOf = (row) => (typeof row.name === 'string' && row.name !== '' ? row.name : null);
const describe = (row) => (typeof row.description === 'string' && row.description !== '' ? row.description : null);
// A cell that reads no words has no value to sort by, so it comes last either way (story 2's rule).
const orNone = (s) => (s === '' ? null : s);

/** "JSON type": X117's words with the stored word in mono, or the stored word alone in mono, or nothing. */
function TypeWords({ type }) {
  const cell = typeCell(type, WORDS);
  if (cell.stored === null) return null;
  const at = cell.text.lastIndexOf(cell.stored);
  return (
    <>
      {cell.text.slice(0, at)}
      <code className="mono">{cell.stored}</code>
      {cell.text.slice(at + cell.stored.length)}
    </>
  );
}

/** "Takes its values from": each concept a link to its Overview, a set with no concept as plain text, or "No concept". */
function ValuesFrom({ row }) {
  const { link } = useTrailLinks();
  return valuesFromParts(row.valuesFrom, WORDS).parts.map((p, i) => (
    <span key={i}>
      {i > 0 ? ', ' : null}
      {p.key ? <Link {...link({ concept: p.key }, { table: 'properties', name: p.text })} className="explorer-link">{p.text}</Link> : p.text}
    </span>
  ));
}

const byPath = (a, b) => {
  const x = a.path.join(String.fromCharCode(0));
  const y = b.path.join(String.fromCharCode(0));
  return x < y ? -1 : x > y ? 1 : 0;
};
// The values control has one copy, in its cell (ADR 0016 Decision 6).
const COPIES = ['col', 'under', 'cell'];
const ENUMERATE = '/api/tapestry/graph/enumerate';
const UNENUMERATE = '/api/tapestry/graph/unenumerate';

export default function PropertiesTable() {
  const { concept, onReadStatus, role, onCounts } = useOutletContext();
  const { link, tab } = useTrailLinks();
  const toast = useToast();
  const { saveSnapshot, openPreview, dropSheet, selectedPreviewKey, folded } = usePanels();
  const name = concept.name || WORDS.X84;
  const { read, facts, author, reread } = useProperties(concept, role, onReadStatus);
  useEffect(() => { if (read.state === IN) onCounts({ properties: read.rows.length }); }, [read.state, read.rows.length, onCounts]);
  const rows = useMemo(() => byName(read.rows), [read.rows]);
  // A primary property hangs under its JSON Schema node by either of two links.
  const parentsOf = (row) => above(row, concept.key);
  const parentNames = (row) => parentsOf(row).map((p) => p.name);
  const { locked } = useFirmwareSafety();
  const writer = facts && author ? propertiesWriter({ role, authorAs: author.as, firmware: facts.firmware === true, locked }) : 'none';
  const controls = writer === 'controls';
  // Decision 54 (ADR firmware-safety-switch/0003 § 4): the gate for a form that is already open.
  const formsStay = !!(facts && author) && propertiesWriter({ role, authorAs: author.as, firmware: facts.firmware === true, locked: false }) === 'controls';
  const models = useMemo(() => (controls ? propertyRows(read.rows, facts) : {}), [controls, read.rows, facts]);
  // The add form's "where it goes" (CH171) is the open form's, so it takes the form's gate (decision 54).
  const groups = useMemo(() => (formsStay ? facts.properties.filter((p) => p.type === 'object' && Array.isArray(p.path)).sort(byPath).map((p) => ({ property: p.property, name: p.name })) : []), [formsStay, facts]);
  // A choice or a stop on its way (ADR 0016 Decision 8): { key, kind: 'choose' | 'stop', source, rowsAt }, held until the
  // reads after its answer land (rowsAt, the rows drawn when the answer came); and the refusal at the top of the card.
  const enumerate = useChange(ENUMERATE);
  const unenumerate = useChange(UNENUMERATE);
  const [going, setGoing] = useState(null);
  const [failure, setFailure] = useState(null);
  const lastSend = useRef(null);
  const rowsNow = useRef(read.rows);
  rowsNow.current = read.rows;

  // What stands open: { kind: 'add' }, { kind: 'change', key, name, model, values } or { kind: 'delete', key, name }; and
  // where focus goes once the control it names is drawn again: { kind: 'add' | 'head' | 'change' | 'delete', key }.
  const [open, setOpen] = useState(null);
  // What stands open now, for an answer that lands after the reader opened something else (review 1, non-blocking 2).
  const openNow = useRef(open);
  openNow.current = open;
  // Held in a ref, so focusing renders nothing more and the focused control is the one on screen.
  const focusTo = useRef(null);
  const setFocusTo = (target) => { focusTo.current = target; };
  const head = useRef(null);
  const addControl = useRef(null);
  const ctl = useRef(new Map());
  const ctlRef = (kind, key, copy) => (node) => {
    const k = [kind, key, copy].join(String.fromCharCode(0));
    if (node) ctl.current.set(k, node); else ctl.current.delete(k);
  };
  // Focus goes to the copy of a row's control the window shows, the one with an offsetParent (Decision 6).
  useEffect(() => {
    const to = focusTo.current;
    if (!to) return;
    let node = null;
    if (to.kind === 'add') node = addControl.current;
    else if (to.kind === 'head') node = head.current;
    else node = COPIES.map((c) => ctl.current.get([to.kind, to.key, c].join(String.fromCharCode(0)))).find((n) => n && n.offsetParent) || null;
    // A form kept open while safety came back on (decision 54) closes with no control drawn to return to: the card's
    // head takes focus, as ConceptHead's title does. The target is used up either way, so no control drawn later takes it.
    if (!node) node = head.current;
    focusTo.current = null;
    if (node) node.focus();
  });
  const isOpen = (kind, key) => !!open && open.kind === kind && open.key === key;
  const isGoing = (key) => !!going && going.key === key;
  const press = (kind, row) => {
    const key = row.tapestryKey;
    if (isGoing(key)) return;
    if (isOpen(kind, key)) { setOpen(null); setFocusTo({ kind, key }); return; }
    const model = models[key];
    setFocusTo(null);
    setFailure(null);
    if (kind === 'change') setOpen({ kind, key, name: nameOf(row), model, values: valuesOf(model.current), source: valuesFromParts(row.valuesFrom, WORDS).text });
    else setOpen({ kind, key, name: nameOf(row) });
  };
  const closeTo = (target) => { setOpen(null); setFocusTo(target); };
  const onValues = (next) => setOpen((o) => (o && o.kind === 'change' ? { ...o, values: typeof next === 'function' ? next(o.values) : next } : o));
  // A change's answer: the toast, the reads again (none for a Save with nothing changed), and focus back. `from` is
  // the card that sent it; when the reader has since opened another, that one stays open and focus stays where it is.
  const finish = (outcome, data, property, target, from) => {
    const t = propertyToast(outcome === 'nothing' ? 'unchanged' : outcome, data, { property, concept: name }, WORDS);
    toast.show({
      template: t.template,
      name: t.name,
      values: t.values,
      tick: t.tick,
      change: t.change ? link({ node: t.change.id }, { name: WORDS.CH34 }) : null,
      more: t.fails ? { text: fill(WORDS.CH188, { concept: name }), to: failsAddress(tab('elements', concept.key)) } : null,
    });
    const now = openNow.current;
    if (now && now.kind === from.kind && now.key === from.key) closeTo(target);
    if (outcome !== 'nothing') reread();
  };

  // A choice or a stop (ADR 0016 Decisions 8 and 9): sent at once; the toast or the panel at the top of the card; the
  // reads again after every answer and after a refusal the same press would meet again; focus back on the row's values
  // control once the control it should be is drawn.
  const holdUntilReread = () => { setGoing((g) => (g ? { ...g, rowsAt: rowsNow.current } : g)); reread(); };
  const sendValues = async (call) => {
    const { key, kind, property, source, inputs } = call;
    lastSend.current = call;
    setFailure(null);
    setGoing({ key, kind, source, rowsAt: null });
    setFocusTo({ kind: 'values', key });
    const a = await (kind === 'choose' ? enumerate : unenumerate).send(inputs);
    if (!a) { setGoing(null); return; }
    if (a.kind === 'done') {
      const d = a.data || {};
      const t = propertyToast(d.outcome, d, { property, concept: name, source }, WORDS);
      toast.show({
        template: t.template,
        name: t.name,
        values: t.values,
        tick: t.tick,
        change: t.change ? link({ node: t.change.id }, { name: WORDS.CH34 }) : null,
        more: t.elementsLink ? { text: fill(WORDS.CH209, { concept: name }), to: tab('elements', concept.key) } : null,
      });
      holdUntilReread();
      return;
    }
    if (a.kind === 'gate') { setGoing(null); onReadStatus(a.status); return; }
    const f = propertyFailure(a, kind, { property, concept: name, source }, WORDS);
    setFailure({ ...f, answer: a });
    if (f.reread) holdUntilReread();
    else { setGoing(null); setFocusTo({ kind: 'values', key }); }
  };
  useEffect(() => {
    if (going && going.rowsAt && read.rows !== going.rowsAt) {
      setFocusTo({ kind: 'values', key: going.key });
      setGoing(null);
    }
  }, [read.rows, going]);
  const choose = (row, choice) => {
    const key = row.tapestryKey;
    setOpen(null);
    sendValues({ key, kind: 'choose', property: nameOf(row) || WORDS.X84, source: choice.name || WORDS.X84, inputs: { property: key, source: choice.tapestryKey } });
  };
  const stop = (row) => {
    const key = row.tapestryKey;
    if (isGoing(key)) return;
    setOpen(null);
    sendValues({ key, kind: 'stop', property: nameOf(row) || WORDS.X84, source: valuesFromParts(row.valuesFrom, WORDS).text, inputs: { property: key } });
  };

  /** A row's values control (ADR 0016 Decision 6): CH200 or CH201, or CH204 or CH205 while its change goes. */
  const valuesControl = (row) => {
    const key = row.tapestryKey;
    const m = models[key];
    const property = nameOf(row) || WORDS.X84;
    const ref = ctlRef('values', key, 'cell');
    if (isGoing(key)) {
      return (
        <button ref={ref} type="button" className="explorer-text-control body-small" aria-disabled="true" onClick={() => {}}>
          {fill(going.kind === 'choose' ? WORDS.CH204 : WORDS.CH205, { source: going.source })}
        </button>
      );
    }
    if (m.values === 'stop') {
      const source = valuesFromParts(row.valuesFrom, WORDS).text;
      return (
        <button ref={ref} type="button" className="explorer-text-control body-small" aria-label={fill(WORDS.CH201[1], { source, property, concept: name })} onClick={() => stop(row)}>
          {fill(WORDS.CH201[0], { source })}
        </button>
      );
    }
    const on = isOpen('values', key);
    return (
      <button
        ref={ref}
        type="button"
        className={on ? 'explorer-text-control body-small explorer-control-open' : 'explorer-text-control body-small'}
        aria-expanded={on}
        aria-label={fill(WORDS.CH200[1], { property, concept: name })}
        onClick={() => press('values', row)}
      >
        {WORDS.CH200[0]}
      </button>
    );
  };

  /** A row's controls, one copy: "Change {property}" and, but on a marked field, "Delete {property}…". */
  const rowControls = (row, copy) => {
    const m = models[row.tapestryKey];
    const property = nameOf(row) || WORDS.X84;
    const control = (kind, words) => {
      const on = isOpen(kind, row.tapestryKey);
      return (
        <button
          key={kind}
          ref={ctlRef(kind, row.tapestryKey, copy)}
          type="button"
          className={on ? 'explorer-text-control body-small explorer-control-open' : 'explorer-text-control body-small'}
          aria-expanded={on}
          aria-label={fill(words[1], { property, concept: name })}
          onClick={() => press(kind, row)}
        >
          {fill(words[0], { property })}
        </button>
      );
    };
    return [m.change ? control('change', WORDS.CH195) : null, m.remove ? control('delete', WORDS.CH161) : null];
  };
  const hasControls = (row) => !!(models[row.tapestryKey] && models[row.tapestryKey].change);
  const stacked = (row) => hasControls(row) || !!(models[row.tapestryKey] && models[row.tapestryKey].primary);
  const shows = read.state === IN && rows.length > 0;
  const { view, onView, address } = useTableView(VIEW, shows);
  // The status region stands in the card from its first render and takes X85 a render later, so a screen reader hears it.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);
  const propertiesOf = within(WORDS.X85[3], 'name', FILLS.propertiesOf);

  const spec = useMemo(() => ({
    name: nameOf,
    choice: () => 'all',
    columns: {
      name: { kind: 'text', value: nameOf },
      type: { kind: 'text', value: (row) => orNone(typeCell(row.type, WORDS).text) },
      required: { kind: 'text', value: (row) => orNone(requiredWords(row.required, WORDS)) },
      parent: { kind: 'text', value: (row) => orNone(moreWords(parentNames(row), WORDS)) },
      values: { kind: 'text', value: (row) => valuesFromParts(row.valuesFrom, WORDS).text },
    },
  }), []);
  const columns = useMemo(() => {
    const keepList = () => saveSnapshot(buildTableListSnapshot({
      table: 'properties',
      conceptKey: concept.key,
      conceptName: name,
      rows,
      view,
      spec,
      mapRow: (r) => ({ rowKey: r.tapestryKey, name: nameOf(r) || WORDS.X84, lines: [nameOf(r) || WORDS.X84], target: { node: r.tapestryKey } }),
    }));
    const nameLink = (row, className) => (
      <Link {...link({ node: row.tapestryKey }, { table: 'properties', name: nameOf(row) })} onClick={keepList} className={className}>
        {nameOf(row) || <span className="caption">{WORDS.X84}</span>}
      </Link>
    );
    const parentCell = (row) => <MoreList items={parentsOf(row).map((p) => ({ name: p.name, linkProps: p.tapestryKey ? link({ node: p.tapestryKey }, { table: 'properties', name: p.name }) : null }))} />;
    // In a bar each cell starts with its heading's words, but for the type, and a cell with nothing to read has no line.
    const named = (at, reads, cell, foldLine = true) => ({
      cell,
      fold: (row) => (reads(row) ? <FoldedNamed term={WORDS.X116[at]}>{cell(row)}</FoldedNamed> : null),
      foldLine,
    });
    const phase1 = [
      { key: 'name', term: WORDS.X116[0], width: '24%', cell: (row) => nameLink(row, 'explorer-link') },
      { key: 'type', term: WORDS.X116[1], width: '18%', cell: (row) => <TypeWords type={row.type} /> },
      { key: 'required', term: WORDS.X116[2], width: '12%', ...named(2, (row) => requiredWords(row.required, WORDS), (row) => requiredWords(row.required, WORDS), false) },
      {
        key: 'parent',
        term: WORDS.X116[3],
        width: '23%',
        control: (row) => parentNames(row).length > 2,
        ...named(3, (row) => parentNames(row).length, parentCell),
      },
      { key: 'values', term: WORDS.X116[4], width: '23%', ...named(4, () => true, (row) => <ValuesFrom row={row} />) },
    ];
    if (!controls) return phase1;
    // A writer's table: the widths in CSS, each column its class, and a sixth column of the row's controls (Decision 6).
    const own = phase1.map(({ width, ...c }) => ({ ...c, className: `explorer-prop-col-${c.key}` }));
    own[0] = {
      ...own[0],
      control: stacked,
      cell: (row) => (stacked(row) ? (
        <span className="explorer-property-stack">
          {nameLink(row, 'explorer-link explorer-property-text')}
          {models[row.tapestryKey].primary
            ? <span className="caption explorer-property-cap">{WORDS.CH165}</span>
            : <span className="explorer-property-under">{rowControls(row, 'under')}</span>}
        </span>
      ) : nameLink(row, 'explorer-link')),
    };
    const hasValues = (row) => !!(models[row.tapestryKey] && models[row.tapestryKey].values);
    own[4] = {
      ...own[4],
      control: hasValues,
      cell: (row) => (hasValues(row) ? (
        <span className="explorer-property-stack">
          <span className="explorer-property-text"><ValuesFrom row={row} /></span>
          {valuesControl(row)}
        </span>
      ) : <ValuesFrom row={row} />),
      fold: (row) => (hasValues(row) ? (
        <span className="explorer-property-fold">
          <span>{phase1[4].fold(row)}</span>
          {valuesControl(row)}
        </span>
      ) : phase1[4].fold(row)),
    };
    own.push({
      key: 'controls',
      term: '',
      sortable: false,
      className: 'explorer-property-controls-col',
      control: hasControls,
      cell: (row) => (hasControls(row) ? <span className="explorer-property-controls">{rowControls(row, 'col')}</span> : null),
    });
    return own;
  }, [link, saveSnapshot, concept.key, name, rows, view, spec, controls, models, open, going]); // eslint-disable-line react-hooks/exhaustive-deps

  // A confirm card closes when its control goes, as a word's does, so it never comes back holding an old dry run (story
  // firmware-safety-switch #3, review round 1; ADR firmware-safety-switch/0003 § 4). Amendment 2 (review round 2): one
  // that shows a lock refusal stays until Esc; one whose delete is out when its control goes is held, and stays until
  // its answer and then, with any panel the answer brings, until Esc. Any other closes, and moves no focus (item 3).
  const deleteKept = !!open && open.kind === 'delete' && (open.phase === 'deleting' || (open.phase === 'failed' && (open.lock || open.held)));
  useEffect(() => {
    if (!open || open.kind !== 'delete') return;
    // The control is back: a delete still out is no longer held, so an answer met while the control is drawn follows
    // item 3 (review round 3, finding 18); it is held again if the control goes again. A panel a held delete's answer
    // brought stays held until Esc (item 2; review round 4, nit 20). So a card is kept for one send (item 5): a new
    // card is a new `open`, and a retry sent with the control drawn reads 'deleting' here and drops the mark (review
    // round 5, findings 23 and 24).
    if (controls) {
      if (open.held && open.phase === 'deleting') setOpen((o) => (o && o.kind === 'delete' && o.key === open.key ? { ...o, held: false } : o));
      return;
    }
    if (open.phase === 'deleting' && !open.held) setOpen((o) => (o && o.kind === 'delete' && o.key === open.key ? { ...o, held: true } : o));
    else if (!deleteKept) setOpen(null);
  }, [controls, open, deleteKept]);
  // A row's card, in a row of its own under the property's row (Decision 6), its one cell spanning every column.
  const rowAfter = open && open.kind !== 'add' && (open.kind === 'delete' ? controls || deleteKept : formsStay) ? (row, colSpan) => {
    if (row.tapestryKey !== open.key) return null;
    return (
      <tr key={`${open.kind}:${open.key}:card`} className="explorer-row-card">
        <td colSpan={colSpan} className="explorer-row-under">{rowCard()}</td>
      </tr>
    );
  } : null;
  const rowCard = () => {
    const conceptOf = { key: concept.key, name };
    const property = open.name || WORDS.X84;
    if (open.kind === 'values') {
      const row = rows.find((r) => r.tapestryKey === open.key);
      return (
        <ConceptChooserCard
          key={`values:${open.key}`}
          property={property}
          onChoose={(choice) => { if (row) choose(row, choice); }}
          onClose={() => closeTo({ kind: 'values', key: open.key })}
          onReadStatus={onReadStatus}
        />
      );
    }
    if (open.kind === 'change') {
      return (
        <ChangePropertyCard
          key={`change:${open.key}`}
          property={property}
          source={open.source}
          concept={conceptOf}
          model={open.model}
          values={open.values}
          onValues={onValues}
          onDone={(outcome, data) => finish(outcome, data, property, { kind: 'change', key: open.key }, { kind: 'change', key: open.key })}
          onCancel={() => closeTo({ kind: 'change', key: open.key })}
          onReadStatus={onReadStatus}
          onReread={reread}
        />
      );
    }
    return (
      <ConfirmPropertyDelete
        key={`delete:${open.key}`}
        property={property}
        propertyKey={open.key}
        concept={conceptOf}
        onDone={(outcome, data) => finish(outcome, data, property, { kind: 'head' }, { kind: 'delete', key: open.key })}
        onKeep={() => closeTo({ kind: 'delete', key: open.key })}
        onReadStatus={onReadStatus}
        onReread={reread}
        onPhase={(phase, lock) => setOpen((o) => (o && o.kind === 'delete' && o.key === open.key && (o.phase !== phase || o.lock !== lock) ? { ...o, phase, lock } : o))}
      />
    );
  };

  // The line under the caption: firmware's concept (CH335, in a LockLine), another author's (CH163), or another author's
  // rows (CH164).
  const lines = [];
  if (writer === 'not-own') lines.push(fill(WORDS.CH163, { author: authorWords(author, WORDS), concept: name }));
  if (controls) { const theirs = theirsLine(read.rows, WORDS); if (theirs) lines.push(theirs); }
  const addOpen = formsStay && !!open && open.kind === 'add';

  let body = null;
  let notes = [];
  if (read.state === FAILED) {
    body = <FailurePanel title={parts(within(WORDS.X43, 'name', FILLS.propertiesOf), { concept: name })} onTryAgain={read.retry} />;
  } else if (read.state !== IN) {
    body = <Skeleton />;
  } else {
    notes = propertyNotes(rows, read.data && read.data.schemaFields, name, WORDS);
    if (rows.length) {
      body = (
        <ExplorerTable
          label={WORDS.X177[3]}
          rows={rows}
          view={view}
          onView={onView}
          spec={spec}
          columns={columns}
          rowThreads={propertyThreads}
          tableClass={controls ? 'explorer-table-properties' : null}
          folded={folded}
          onMoved={dropSheet}
          filterLabel={WORDS.X79[4]}
          noun={NOUN}
          rowKey={(row) => row.tapestryKey}
          rowName={(row) => nameOf(row) || WORDS.X84}
          describe={describe}
          address={address}
          selectedKey={selectedPreviewKey}
          previewKey={(row) => `node:${row.tapestryKey}`}
          onPreview={(row, opener) => openPreview({ kind: 'property', key: row.tapestryKey, name: nameOf(row) || WORDS.X84, conceptKey: concept.key, row }, opener)}
          rowAfter={rowAfter}
        />
      );
    }
  }

  return (
    <Card className="explorer-table-card">
      <TabHead headRef={head} title={WORDS.X177[3]} lead={<Parts of={parts(WORDS.CP5, { concept: name })} />}>
        {controls && !addOpen ? <Button ref={addControl} variant="primary" onClick={() => { setFocusTo(null); setFailure(null); setOpen({ kind: 'add' }); }}>{WORDS.CH7}</Button> : null}
      </TabHead>
      {writer === 'firmware' ? <p className="body-small explorer-properties-note"><LockLine sentence={fill(WORDS.CH335, { concept: name })} /></p> : null}
      {lines.map((l, i) => <p key={i} className="body-small explorer-properties-note">{boldWords(l)}</p>)}
      {failure ? (
        <div className="explorer-properties-failure">
          <ChangeFailure
            answer={failure.answer}
            concept={name}
            title={failure.title}
            sentence={failure.sentence === null ? null : Array.isArray(failure.sentence) ? <Runs of={failure.sentence} /> : boldWords(failure.sentence)}
            onTryAgain={() => { if (lastSend.current) sendValues(lastSend.current); }}
          />
        </div>
      ) : null}
      {addOpen ? (
        <NewPropertyForm
          concept={{ key: concept.key, name }}
          groups={groups}
          onDone={(outcome, data, typed) => finish(outcome, data, (data && data.property && data.property.field) || typed, { kind: 'add' }, { kind: 'add' })}
          onClose={() => closeTo({ kind: 'add' })}
          onReadStatus={onReadStatus}
          onReread={reread}
        />
      ) : null}
      <p role="status" className="explorer-status body-small">
        {captionOn && read.state !== IN && read.state !== FAILED ? <Parts of={parts(propertiesOf, { concept: name })} /> : null}
      </p>
      {body}
      {notes.length > 0 && (
        <div className="explorer-notes">
          {notes.map((note, i) => <p key={i} className="body-small"><Parts of={note} /></p>)}
        </div>
      )}
    </Card>
  );
}
