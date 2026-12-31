import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useOutletContext } from 'react-router-dom';
import { WORDS, FILLS, fill, parts, within } from '@tapestry/explorerWords';
import { byName, moreWords } from '@tapestry/explorerConcept';
import { canChange, loadBearingBlock, setBlockedLines, setChoices, setDeleteRows, setOutcome, setPlaces, strayRows } from '@tapestry/explorerChange';
import { setPreviewRow } from '@tapestry/explorerPanels';
import { LOCK_CODES } from '@tapestry/explorerSafety';
import { setThreads } from '@tapestry/threads';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import ConfirmDelete, { DeleteControl } from './ConfirmDelete';
import ExplorerTable from './ExplorerTable';
import FailurePanel from './FailurePanel';
import { useSafetyFollow } from './FirmwareSafetyContext';
import { FoldedNamed } from './FoldedCell';
import MoreList from './MoreList';
import NewSetForm from './NewSetForm';
import Parts from './Parts';
import SetWhere from './SetWhere';
import failureOf from './relationshipFailure';
import { useToast } from './ToastContext';
import useChange from './useChange';
import useSetLinks from './useSetLinks';
import { useTrailLinks } from './useTrail';
import { buildTableListSnapshot, usePanels } from './PanelsContext';
import Skeleton from './Skeleton';
import { FAILED, IN, useReadAll } from './readAll';
import useTableView from './useTableView';

/**
 * A concept's "Sets" tab (tapestry-explorer-read #3; ADR tapestry-explorer-read/0003 Decisions 6 and 8): every set the
 * concept's thread reaches, once, under the caption CP4. This concept's superset carries the caption "superset" (X183)
 * under its name. "Sits inside" names the sets that hold it directly, or reads "No set" (X148); "Elements directly in
 * it" counts the elements in it directly. The read follows its cursor to the end; the table shows once every page is
 * in, and then runs story 2's rules through ExplorerTable, with no filter choice but "all" and no description. While it
 * reads, X85 over still skeleton rows; a failed read shows X43 with "Try again", which repeats that read alone.
 *
 * For a reader the operations let write (tapestry-explorer-change #9; ADR tapestry-explorer-change/0009 Decisions 2 to
 * 9), the caption line is the head row, with "New set" (CH10) at its right end, which opens the form of a new set
 * (NewSetForm) under it. The tab also reads list-set-links (useSetLinks); once it answers, each row of the concept's own
 * sets (explorerChange.setPlaces) ends, after "Preview", with "Change where {name} sits" (CH110), and with "Delete
 * {name}…" (CH111) where delete-set takes the set. The first opens the card "Where {name} sits" (SetWhere) in a row of
 * its own under the row; the second sends delete-set's dry run and opens the confirm (ConfirmDelete) there. One row card
 * stands at a time. A set an unlink left in no set keeps its row (explorerChange.strayRows) until it is deleted or put in
 * a set again. Each change reads the tab again, keeping what is open; a delete moves focus to the head row.
 *
 * The first thread is over a set that sits inside another, the second over one with an element directly in it (story
 * tapestry-explorer-finish #21; ADR tapestry-explorer-finish/0013).
 *
 * A change of firmware safety (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 § 4) reads
 * list-set-links again and forgets the set links a firmware lock refused (`refusedLinks`), so their take-outs come back
 * when the new read allows them; a peer's refusal stays for the visit. A delete card whose control goes closes, unless
 * its delete is out, it shows a lock refusal, or it shows the panel a delete's answer brought once the control had gone
 * (Amendment 2). A card is kept for one send (item 5).
 */

const LIST = '/api/tapestry/graph/list-sets';
const DELETE = '/api/tapestry/graph/delete-set';
const VIEW = { choices: ['all'], sorts: ['name', 'inside', 'elements'] };
const NOUN = { one: WORDS.W6[0], many: WORDS.X94[0], thing: FILLS.setThing, things: FILLS.setThings };

const nameOf = (row) => (typeof row.name === 'string' && row.name !== '' ? row.name : null);
const holders = (row) => (Array.isArray(row.inside) ? row.inside.map((s) => s.name) : []);
const insideWords = (row) => (holders(row).length ? moreWords(holders(row), WORDS) : WORDS.X148);
const elementsOf = (row) => (typeof row.elements === 'number' ? row.elements : null);
const noDescription = () => null;
const CLOSED = { kind: null, key: null };

export default function SetsTable({ head, slot }) {
  const { concept, onReadStatus, role, onCounts } = useOutletContext();
  const { link } = useTrailLinks();
  const { saveSnapshot, openPreview, dropSheet, selectedPreviewKey, folded } = usePanels();
  const toast = useToast();
  const name = concept.name || WORDS.X84;
  const writes = canChange('owner-and-admins', role);
  const read = useReadAll(LIST, { concept: concept.key, pov: 'everyone', limit: '200' }, 'sets', onReadStatus);
  useEffect(() => { if (read.state === IN) onCounts({ sets: read.rows.length }); }, [read.state, read.rows.length, onCounts]);
  const setLinks = useSetLinks(concept.key, writes, onReadStatus);
  const [strays, setStrays] = useState([]);
  const drawn = useMemo(() => strayRows(read.rows, setLinks.links, strays), [read.rows, setLinks.links, strays]);
  const rows = useMemo(() => byName(drawn.rows), [drawn.rows]);
  const superset = useMemo(() => rows.find((r) => r.superset === true) || null, [rows]);
  const places = useMemo(() => (writes && superset ? setPlaces(drawn.rows, drawn.links, superset.tapestryKey) : null), [writes, superset, drawn]);
  // The sets of atom and tapestry value take no link, so there is no "New set" and no "Put … in another set" there. The
  // page's own read says which concepts those are (atomsOnly), so "New set" never shows while the links read is out.
  const noLink = (key) => !!(drawn.links || []).find((l) => l.tapestryKey === key && l.linkRefused);
  const choices = useMemo(() => setChoices(drawn.rows, places, []), [drawn.rows, places]);
  // A stray the read lists again has gone back in a set, and strayRows draws it from the read; the read before the
  // unlink's re-read still lists it too, so a stray leaves this list only when it is deleted or left again.
  const shows = read.state === IN && rows.length > 0;
  const { view, onView, address } = useTableView(VIEW, shows);
  // The status region stands in the card from its first render and takes X85 a render later, so a screen reader hears it.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);
  const setsOf = within(WORDS.X85[3], 'name', FILLS.setsOf);

  // ── what is open, and where focus goes next ──
  const [formOpen, setFormOpen] = useState(false);
  const [open, setOpen] = useState(CLOSED);
  // Each set's refused links this visit, { parent, code } by the set's key.
  const [refusedLinks, setRefusedLinks] = useState({});
  const newControl = useRef(null);
  const whereControls = useRef(new Map());
  const deleteControls = useRef(new Map());
  const titleRef = useRef(null);
  const placeRef = useRef(null);
  const focusNext = useRef(null);
  const setFocus = (to) => { focusNext.current = to; };
  // The render that draws the target moves focus to it, once.
  useEffect(() => {
    const to = focusNext.current;
    if (!to) return;
    const target = to === 'head' ? head.current
      : to === 'new' ? newControl.current
        : to === 'title' ? titleRef.current
          : to === 'place' ? placeRef.current
            : to.startsWith('where:') ? whereControls.current.get(to.slice(6))
              : to.startsWith('delete:') ? deleteControls.current.get(to.slice(7)) : null;
    if (target && typeof target.focus === 'function') {
      focusNext.current = null;
      target.focus();
    }
  });
  const refresh = useCallback(() => { read.refresh(); setLinks.refresh(); }, [read.refresh, setLinks.refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  useSafetyFollow(() => {
    setLinks.refresh();
    setRefusedLinks((m) => Object.fromEntries(Object.entries(m).map(([k, list]) => [k, list.filter((r) => !LOCK_CODES.includes(r.code))])));
  });

  // ── delete: the dry run, the confirm and the delete (Decision 9) ──
  // A CH111 press clears the toast itself (runDry), so its dry run, which may go later, leaves the toast as it is.
  const dry = useChange(DELETE, { keepToast: true });
  const del = useChange(DELETE);
  const [phase, setPhase] = useState('reading');
  const [outcome, setOutcomeState] = useState(null);
  const [failedDry, setFailedDry] = useState(false);
  const [held, setHeld] = useState(null);
  const run = useRef(0);
  const last = useRef(null);
  // Whether the dry run the card lists named a loadBearing case the card words: the delete then accepts (story
  // firmware-safety-switch #4; ADR firmware-safety-switch/0004 § 1a). A case with no words meets the refusal, CH54
  // with its code (review round 1, finding 4). Every dry run accepts, since it writes nothing.
  const breaking = useRef(false);
  const dryOut = useRef(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const known = useMemo(() => [{ tapestryKey: concept.key, name }], [concept.key, name]);
  const closeCard = () => { run.current += 1; setOpen(CLOSED); setOutcomeState(null); setFailedDry(false); setPhase('reading'); };
  const deleted = (row, o) => {
    closeCard();
    setStrays((s) => s.filter((x) => x.row.tapestryKey !== row.tapestryKey));
    toast.show(o.kind === 'deleted'
      ? { template: WORDS.CH126, name: nameOf(row) || WORDS.X84, change: o.change ? link({ node: o.change.id }, { name: WORDS.CH34 }) : null }
      : { template: WORDS.CH140, name: nameOf(row) || WORDS.X84 });
    refresh();
    setFocus('head');
  };
  const settle = async (row, a, mine, wasDry = false) => {
    if (a === null || mine !== run.current) return;
    const o = setOutcome(a);
    if (o.kind === 'gate') { onReadStatus(o.status); return; }
    if (o.kind === 'deleted' || o.kind === 'gone') { deleted(row, o); return; }
    if (o.kind === 'confirm') {
      breaking.current = !!o.data && loadBearingBlock(o.data.loadBearing, {}, WORDS) !== null;
      setFailedDry(false);
      setOutcomeState(o);
      setPhase('confirm');
      return;
    }
    if (o.kind === 'blocked') { setFailedDry(false); setOutcomeState(o); setPhase('failed'); setFocus('place'); return; }
    const shown = await failureOf(o, known);
    if (mine !== run.current) return;
    setFailedDry(!!wasDry);
    setOutcomeState(shown.answer);
    setHeld(shown.concept);
    setPhase('failed');
    setFocus('place');
    // A delete that may or may not be saved: one more dry run looks, as useConfirmDelete's does.
    if (o.kind === 'unknown' && last.current === 'delete') {
      const look = dry.send({ set: row.tapestryKey, dryRun: true, acceptBreaking: true });
      dryOut.current = look;
      const seen = await look;
      if (dryOut.current === look) dryOut.current = null;
      if (seen === null || mine !== run.current || !mounted.current) return;
      const now = setOutcome(seen);
      if (now.kind === 'gate') onReadStatus(now.status);
      else if (now.kind === 'gone') deleted(row, now);
    }
  };
  // The key of the card kept past its control, else null (ADR firmware-safety-switch/0003 Amendment 2). A card is kept
  // for one send (item 5): a new card, or a new send from it, starts unkept, unless the send goes while the control is
  // gone, when it is kept for that send (review round 5, findings 22 and 23).
  const kept = useRef(null);
  const sendFor = (row) => {
    const place = placeOf(row);
    kept.current = place && place.remove ? null : row.tapestryKey;
  };
  // useChange answers null to a send made while its call is out, so a dry run waits for the one already out (another
  // row's, whose answer is then dropped) before it sends its own, as useConfirmDelete's does. It sends nothing once the
  // tab has gone, and the press takes the toast away as it is pressed, so one shown while it waited stays (story
  // firmware-safety-switch #3, review round 12, findings 35 and 37).
  const runDry = async (row) => {
    run.current += 1;
    const mine = run.current;
    sendFor(row);
    last.current = 'dry';
    breaking.current = false;
    toast.clear();
    setPhase('reading');
    setFailedDry(false);
    setOutcomeState(null);
    while (dryOut.current) await dryOut.current; // eslint-disable-line no-await-in-loop
    if (mine !== run.current || !mounted.current) return;
    const out = dry.send({ set: row.tapestryKey, dryRun: true, acceptBreaking: true });
    dryOut.current = out;
    out.then(() => { if (dryOut.current === out) dryOut.current = null; });
    settle(row, await out, mine, true);
  };
  const confirmDelete = async (row) => {
    if (del.sending) return;
    run.current += 1;
    const mine = run.current;
    sendFor(row);
    last.current = 'delete';
    setFailedDry(false);
    setPhase('sending');
    settle(row, await del.send(breaking.current ? { set: row.tapestryKey, acceptBreaking: true } : { set: row.tapestryKey }), mine, false);
  };
  const keep = (row) => {
    if (phase === 'sending') return;
    closeCard();
    // A card kept past its control (below) puts focus on the head row when the control is not drawn.
    const place = placeOf(row);
    setFocus(place && place.remove ? `delete:${row.tapestryKey}` : 'head');
  };
  const startDelete = (row) => {
    if (open.kind === 'delete' && open.key === row.tapestryKey) { keep(row); return; }
    setOpen({ kind: 'delete', key: row.tapestryKey });
    setFocus('title');
    runDry(row);
  };
  // When its control goes (ADR firmware-safety-switch/0003 Amendment 2), a delete card whose delete is out stays, and
  // the answer decides; one that shows a lock refusal stays; a card kept so stays until it closes. Any other closes, so
  // the control coming back opens no card.
  const removable = open.kind === 'delete' && !!(places && places[open.key] && places[open.key].remove);
  const keeps = phase === 'sending' || (phase === 'failed' && !!outcome && !!outcome.lock);
  useEffect(() => {
    if (open.kind !== 'delete') { kept.current = null; return; }
    if (removable) {
      // The control is back: a delete still out is no longer held, so an answer met while the control is drawn follows
      // item 3. A panel a held delete's answer brought stays kept until Esc (item 2; review round 4, nit 20).
      if (phase === 'sending' && kept.current === open.key) kept.current = null;
      return;
    }
    if (kept.current === open.key) return;
    if (keeps) kept.current = open.key;
    else closeCard();
  }, [open.kind, open.key, removable]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleWhere = (row) => {
    if (open.kind === 'where' && open.key === row.tapestryKey) {
      closeCard();
      setFocus(`where:${row.tapestryKey}`);
      return;
    }
    run.current += 1;
    setOpen({ kind: 'where', key: row.tapestryKey });
  };
  const leftNoSet = (row, parent) => {
    const facts = (drawn.links || []).find((l) => l.tapestryKey === row.tapestryKey) || null;
    setStrays((s) => [...s.filter((x) => x.row.tapestryKey !== row.tapestryKey), { row, link: facts, parent }]);
  };
  const refusedLink = (row, parent, code) => setRefusedLinks((m) => ({ ...m, [row.tapestryKey]: [...(m[row.tapestryKey] || []), { parent, code }] }));

  // ── the new set's form (Decision 5) ──
  const closeForm = () => { setFormOpen(false); setFocus('new'); };
  const made = () => { setFormOpen(false); refresh(); setFocus('new'); };

  const spec = useMemo(() => ({
    name: nameOf,
    choice: () => 'all',
    columns: {
      name: { kind: 'text', value: nameOf },
      inside: { kind: 'text', value: insideWords },
      elements: { kind: 'number', value: elementsOf },
    },
  }), []);
  const columns = useMemo(() => {
    const keepList = () => saveSnapshot(buildTableListSnapshot({
      table: 'sets',
      conceptKey: concept.key,
      conceptName: name,
      rows,
      view,
      spec,
      mapRow: (r) => ({ rowKey: r.tapestryKey, name: nameOf(r) || WORDS.X84, lines: [nameOf(r) || WORDS.X84], target: { node: r.tapestryKey } }),
    }));
    const insideCell = (row) => (Array.isArray(row.inside) && row.inside.length
      ? <MoreList items={row.inside.map((s) => ({ name: s.name, linkProps: s.tapestryKey ? link({ node: s.tapestryKey }, { table: 'sets', name: s.name }) : null }))} />
      : WORDS.X148);
    const elementsCell = (row) => (elementsOf(row) === null ? null : elementsOf(row).toLocaleString('en-US'));
    return [
      {
        key: 'name',
        term: WORDS.X121[0],
        width: '40%',
        cell: (row) => (
          <span className="explorer-set-name">
            <span>
              <Link {...link({ node: row.tapestryKey }, { table: 'sets', name: nameOf(row) })} onClick={keepList} className="explorer-link">
                {nameOf(row) || <span className="caption">{WORDS.X84}</span>}
              </Link>
            </span>
            {row.superset === true && <span className="caption explorer-under-name">{WORDS.X183[1]}</span>}
          </span>
        ),
      },
      {
        key: 'inside',
        term: WORDS.X121[1],
        width: '40%',
        control: (row) => holders(row).length > 2,
        cell: insideCell,
        fold: (row) => <FoldedNamed term={WORDS.X121[1]}>{insideCell(row)}</FoldedNamed>,
        foldLine: true,
      },
      {
        key: 'elements',
        term: WORDS.X121[2],
        numeric: true,
        width: '20%',
        cell: elementsCell,
        fold: (row) => (elementsOf(row) === null ? null : <FoldedNamed term={WORDS.X121[2]}>{elementsCell(row)}</FoldedNamed>),
        foldLine: true,
      },
    ];
  }, [link, saveSnapshot, concept.key, name, rows, view, spec]);

  // ── each row's controls and its card (Decisions 3, 4 and 9) ──
  const placeOf = (row) => (places && places[row.tapestryKey]) || null;
  const rowEnd = writes ? {
    className: 'explorer-set-controls',
    cell: (row) => {
      const place = placeOf(row);
      if (!place || !place.change) return null;
      const k = row.tapestryKey;
      const shown = nameOf(row) || WORDS.X84;
      const whereOpen = open.kind === 'where' && open.key === k;
      return (
        <>
          <button
            type="button"
            ref={(n) => { if (n) whereControls.current.set(k, n); else whereControls.current.delete(k); }}
            className={whereOpen ? 'explorer-text-control body-small explorer-control-open' : 'explorer-text-control body-small'}
            aria-expanded={whereOpen}
            onClick={() => toggleWhere(row)}
          >
            {fill(WORDS.CH110, { name: shown })}
          </button>
          {place.remove ? (
            <>
              {' '}
              <DeleteControl
                name={shown}
                words={WORDS.CH111}
                open={open.kind === 'delete' && open.key === k}
                onPress={() => startDelete(row)}
                controlRef={(n) => { if (n) deleteControls.current.set(k, n); else deleteControls.current.delete(k); }}
              />
            </>
          ) : null}
        </>
      );
    },
  } : null;
  const rowAfter = writes ? (row, colSpan) => {
    const place = placeOf(row);
    if (!place || open.key !== row.tapestryKey) return null;
    const shown = nameOf(row) || WORDS.X84;
    if (open.kind === 'where' && place.change) {
      return (
        <SetWhere
          key={`where-${row.tapestryKey}`}
          row={row}
          name={shown}
          outOf={place.outOf}
          refused={(refusedLinks[row.tapestryKey] || []).map((r) => r.parent)}
          canPut={!noLink(row.tapestryKey)}
          choices={choices}
          childCount={drawn.rows.filter((r) => Array.isArray(r.inside) && r.inside.some((h) => h.tapestryKey === row.tapestryKey)).length}
          concept={concept}
          conceptName={name}
          colSpan={colSpan}
          deleteShown={place.remove}
          onChanged={refresh}
          onLeft={(parent) => leftNoSet(row, parent)}
          onRefusedLink={(parent, code) => refusedLink(row, parent, code)}
          onDelete={() => startDelete(row)}
          onReadStatus={onReadStatus}
        />
      );
    }
    if (open.kind === 'delete' && (place.remove || keeps || kept.current === open.key)) {
      return (
        <tr key={`delete-${row.tapestryKey}`} className="explorer-set-confirm-row">
          <td colSpan={colSpan} className="explorer-row-under">
            <ConfirmDelete
              name={shown}
              phase={phase}
              outcome={outcome}
              dryRun={failedDry}
              heldConcept={held || name}
              titleRef={titleRef}
              placeRef={placeRef}
              titleTag="h3"
              listRows={setDeleteRows}
              blockedLines={outcome && outcome.kind === 'blocked' ? setBlockedLines(outcome.reasons, shown, WORDS) : null}
              onDelete={() => confirmDelete(row)}
              onKeep={() => keep(row)}
              onTryAgain={() => { if (last.current === 'delete') confirmDelete(row); else runDry(row); }}
            />
          </td>
        </tr>
      );
    }
    return null;
  } : null;

  let body;
  if (read.state === FAILED) {
    body = <FailurePanel title={parts(within(WORDS.X43, 'name', FILLS.setsOf), { concept: name })} onTryAgain={read.retry} />;
  } else if (read.state !== IN) {
    body = <Skeleton />;
  } else {
    body = (
      <ExplorerTable
        label={WORDS.X177[2]}
        rows={rows}
        view={view}
        onView={onView}
        spec={spec}
        columns={columns}
        rowThreads={setThreads}
        folded={folded}
        onMoved={dropSheet}
        filterLabel={WORDS.X79[3]}
        noun={NOUN}
        rowKey={(row) => row.tapestryKey}
        rowName={(row) => nameOf(row) || WORDS.X84}
        describe={noDescription}
        address={address}
        selectedKey={selectedPreviewKey}
        previewKey={(row) => `node:${row.tapestryKey}`}
        onPreview={(row, opener) => openPreview({ kind: 'set', key: row.tapestryKey, name: nameOf(row) || WORDS.X84, conceptKey: concept.key, row: setPreviewRow(row, rows) }, opener)}
        rowEnd={rowEnd}
        rowAfter={rowAfter}
        tableClass={writes ? 'explorer-sets-change-table' : null}
      />
    );
  }

  return (
    <Card className="explorer-table-card">
      {writes && slot && !(formOpen || concept.atomsOnly || (superset && noLink(superset.tapestryKey))) ? createPortal(
        <Button variant="primary" aria-expanded={false} ref={newControl} onClick={() => { closeCard(); setFormOpen(true); }}>{WORDS.CH10}</Button>,
        slot,
      ) : null}
      {writes && formOpen && superset ? (
        <NewSetForm
          concept={concept}
          conceptName={name}
          choices={choices}
          superset={{ tapestryKey: superset.tapestryKey, name: nameOf(superset) || WORDS.X84 }}
          onDone={made}
          onCancel={closeForm}
          onReadStatus={onReadStatus}
        />
      ) : null}
      <p role="status" className="explorer-status body-small">
        {captionOn && read.state !== IN && read.state !== FAILED ? <Parts of={parts(setsOf, { concept: name })} /> : null}
      </p>
      {body}
    </Card>
  );
}
