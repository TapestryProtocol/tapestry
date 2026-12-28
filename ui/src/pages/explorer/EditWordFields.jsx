import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { editInputs, editRows, editSlug, isChooser, loadBearingEdit, problemLine, problemTargets, valueInUse } from '@tapestry/explorerChange';
import { lockSentence } from '@tapestry/explorerSafety';
import { valueOf } from '@tapestry/explorerWord';
import ChangeFailure, { ProblemLines, Runs, boldWords } from './ChangeFailure';
import ChangeForm from './ChangeForm';
import Chooser, { choicesQuery, hasFormat } from './Chooser';
import { Button } from './ds/Button';
import FailurePanel from './FailurePanel';
import { FieldControl } from './FieldInput';
import LockLine from './LockLine';
import { useSourceNames } from './NewElementForm';
import { usePanels } from './PanelsContext';
import Skeleton from './Skeleton';
import { Value } from './WordFields';
import { FAILED, IN, READING, readAll, readAnswer, useReadOne } from './readAll';
import { useToast } from './ToastContext';
import useChange from './useChange';
import { useTrailLinks } from './useTrail';

/**
 * The edit of a word's fields, in place in its Fields card (story tapestry-explorer-change #20; ADR
 * tapestry-explorer-change/0020 Decisions 5 to 9; EditWord.dc.html).
 *
 * It opens from graph describe-section's answer (`answer`), the graph's copy of the section, never the stored Tapestry
 * JSON, and reads describe-concept once for the concept's properties and JSON Schema. The rows are
 * explorerChange.editRows': slug, name, description, then the JSON Schema's fields in its order, each a th with the
 * field name in mono and its caption, and a td with its input, or the value as the card reads it for a row that has
 * none. A field whose values are a concept's elements is a button with the element's name (lookup-nodes reads the
 * names once), "Clear {field}" (CH256) beside it when it is optional and set. A save sends update-node only what changed
 * (explorerChange.editInputs); updated or unchanged, the toast says so and the card reads again (onSaved). Fields that
 * need a change stand under their inputs with "Save anyway" (CH46) in the panel; bad-name stands under Name (CH254);
 * every other answer stands in the panel, and everything typed stays.
 *
 * Firmware safety (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 §§ 3 and 5): CH338 under the name of
 * one of firmware's elements stands in a LockLine, and a save a firmware lock refused shows CH339 in one under CH43,
 * passing on whether it was sent while the page read safety off (useChange's `lock`).
 *
 * The load-bearing edit card (story firmware-safety-switch #4; ADR firmware-safety-switch/0004 § 2a; guide decision 72):
 * a save refused `load-bearing` shows, in the panel's place at the form's top, the card explorerChange.loadBearingEdit
 * words from the refusal's `fields`, the values the form opened with and those the save sent. No role alert and no red.
 * Its title takes focus. "Change the {field} anyway" (CH346, or CH354's second string) sends the last body again with
 * acceptBreaking: true; "Keep editing" (CH347) and Esc close it, keep what was typed, and put focus on the input of the
 * first field the refusal names (Name for the slug, which follows it). Any change to the form closes it too, so the
 * card never stands over a body the form no longer holds (review round 1, finding 1).
 */

const DESCRIBE = '/api/tapestry/graph/describe-concept';
const UPDATE = '/api/tapestry/graph/update-node';
const LOOKUP = '/api/tapestry/graph/lookup-nodes';
const LIST = '/api/tapestry/graph/list-elements';
const LINK = 'tapestry:';

const pick = (d) => (d && typeof d === 'object' ? d : null);
const isLink = (v) => typeof v === 'string' && v.startsWith(LINK);
const short = (k) => `${String(k).slice(0, 8)}…`;

/** The form's value of a field as the graph holds it (Decision 5): text, a number's JSON text, Yes or No, a chooser's own. */
function openingValue(row, v) {
  if (row.input === 'choosers') return Array.isArray(v) ? v : [];
  if (v === undefined || v === null) return '';
  if (row.input === 'yesno') return v === true ? 'yes' : v === false ? 'no' : '';
  if (typeof v === 'string') return v;
  return JSON.stringify(v);
}

/** The names of the section's tapestry: values, read once with lookup-nodes: { state, byKey }. */
function useLinkNames(keys) {
  const asked = keys.join(' ');
  const [names, setNames] = useState(() => ({ state: keys.length ? READING : IN, byKey: new Map() }));
  useEffect(() => {
    const want = asked ? asked.split(' ') : [];
    if (!want.length) return undefined;
    let live = true;
    (async () => {
      const query = new URLSearchParams();
      for (const k of want) query.append('nodes', k);
      query.set('pov', 'everyone');
      const { status, body } = await readAnswer(LOOKUP, query);
      if (!live) return;
      if (status !== 200 || !body || !body.data || !Array.isArray(body.data.nodes)) { setNames({ state: FAILED, byKey: new Map() }); return; }
      const byKey = new Map();
      for (const n of body.data.nodes) if (n && typeof n.tapestryKey === 'string') byKey.set(n.tapestryKey.toLowerCase(), n);
      setNames({ state: IN, byKey });
    })();
    return () => { live = false; };
  }, [asked]);
  return names;
}

/**
 * The names of the elements that the choosers' saved values stand for, where a property's values have a format: each such
 * row's list read once with valuesFor, as its chooser reads it (ADR graph-operations-first-slice/0136 Decision 9) →
 * { <field>: { <value>: name } }, with no name for a value that no element gives now. A list's values are named the same way.
 */
function useValueNames(rows, opening) {
  const [names, setNames] = useState({});
  useEffect(() => {
    let live = true;
    for (const row of rows) {
      const values = new Set([opening[row.field]].flat().filter((v) => typeof v === 'string' && v));
      if (!isChooser(row.input) || !hasFormat(row) || !values.size) continue;
      const found = {};
      readAll(LIST, choicesQuery(row), 'elements', () => live, (page) => { for (const e of page) if (values.has(e.value) && e.name && !Object.hasOwn(found, e.value)) found[e.value] = e.name; })
        .then(() => { if (live) setNames((n) => ({ ...n, [row.field]: found })); });
    }
    return () => { live = false; };
  }, [rows, opening]);
  return names;
}

export default function EditWordFields({ nodeKey, seen, name: pageName, answer, form, concepts, onReadStatus, onCancel, onSaved }) {
  const sectionKey = answer.concept.key;
  const conceptName = answer.concept.name || WORDS.X84;
  const openingName = (answer.node && answer.node.name) || pageName;
  const opening = useMemo(() => (answer.section && typeof answer.section === 'object' ? answer.section : {}), [answer.section]);
  const describe = useReadOne(DESCRIBE, { concept: seen, pov: 'everyone' }, pick, onReadStatus);
  const described = describe.state === IN ? describe.value : null;
  // Firmware's form of an enumerated field names no concept: such a field stands read-only (the story's deviation (a)).
  const readOnly = (Array.isArray(answer.firmwareEnumerated) ? answer.firmwareEnumerated : []).filter((f) => typeof f === 'string');
  const rows = useMemo(() => (described ? editRows({
    properties: described.properties,
    schema: described.schema && described.schema.document,
    sectionKey,
    section: opening,
    readOnly,
  }) : []), [described, opening, sectionKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const initial = useMemo(() => Object.fromEntries(rows.filter((r) => r.input && r.field !== 'name').map((r) => [r.field, openingValue(r, opening[r.field])])), [rows, opening]);
  const linkKeys = useMemo(() => [...new Set(Object.values(opening).flat().filter(isLink).map((v) => v.slice(LINK.length)))], [opening]);
  const names = useLinkNames(linkKeys);
  const valueNames = useValueNames(rows, opening);
  const sources = useSourceNames(rows.filter((r) => isChooser(r.input)).map((r) => r.enumerates.concept));
  const sourceName = (r) => (r && r.enumerates && sources[r.enumerates.concept]) || WORDS.X84;
  const renamable = !!(form && form.renamable);

  const [name, setName] = useState(openingName);
  const [edits, setEdits] = useState({});
  const [chosen, setChosen] = useState({});
  const [answerShown, setAnswerShown] = useState(null);
  const [sent, setSent] = useState(0);
  const [focusOn, setFocusOn] = useState(null);
  const values = { ...initial, ...edits };
  const last = useRef(null);
  const refs = useRef({});
  const lbTitle = useRef(null);
  const baseId = useId();
  const change = useChange(UPDATE);
  const sending = change.sending;
  const toast = useToast();
  const { link } = useTrailLinks();
  const { renamed } = usePanels();
  const idOf = (field) => `${baseId}-${field}`;

  // Focus moves to the first input once the rows stand: Name, or the first field for a name that stays its author's.
  const firstField = renamable ? 'name' : ((rows.find((r) => r.input && r.field !== 'name') || {}).field || null);
  const focused = useRef(false);
  useEffect(() => {
    if (focused.current || !rows.length || !firstField || !refs.current[firstField]) return;
    focused.current = true;
    refs.current[firstField].focus();
  }, [rows, firstField]);
  useEffect(() => {
    if (focusOn && refs.current[focusOn.field]) refs.current[focusOn.field].focus();
  }, [focusOn]);

  const fieldsAnswer = answerShown && answerShown.kind === 'fields' ? answerShown : null;
  const targets = fieldsAnswer ? problemTargets(fieldsAnswer.problems, rows.filter((r) => r.input && r.field !== 'name'), sectionKey) : null;
  const rowOf = (p) => {
    const field = typeof p.field === 'string' && p.field.startsWith(`${sectionKey}.`) ? p.field.slice(sectionKey.length + 1).split('.')[0] : null;
    return rows.find((r) => r.field === field) || null;
  };
  const lineOf = (p) => {
    const row = rowOf(p);
    return { problem: p, line: problemLine(p, { concept: conceptName, entry: row, sectionKey, source: row && isChooser(row.input) ? sourceName(row) : null }) };
  };
  const badName = answerShown && answerShown.kind === 'refused' && answerShown.code === 'bad-name';
  // A load-bearing refusal's card (ADR firmware-safety-switch/0004 § 2a): the old values as the form opened, the new as sent.
  const sentBody = last.current || {};
  const sentFields = sentBody.fields && typeof sentBody.fields === 'object' ? sentBody.fields : {};
  const lb = answerShown ? loadBearingEdit(answerShown, {
    name: openingName,
    opening: { slug: editSlug(opening.slug, openingName, openingName), alias: opening.alias, category: opening.category },
    sent: {
      slug: editSlug(opening.slug, openingName, sentBody.name !== undefined ? sentBody.name : openingName),
      alias: sentFields.alias !== undefined ? sentFields.alias : opening.alias,
      category: sentFields.category !== undefined ? sentFields.category : opening.category,
    },
  }, WORDS) : null;
  const nameLines = ((targets && targets.name) || []).map(lineOf);
  const panelLines = ((targets && targets.panel) || []).map(lineOf);
  const places = (nameLines.length ? 1 : 0) + Object.keys((targets && targets.fields) || {}).length + panelLines.length;

  // Focus moves to the first input with a problem, in the form's order; for bad-name, to Name.
  useEffect(() => {
    if (!sent) return;
    if (lb) { if (lbTitle.current) lbTitle.current.focus(); return; }
    if (badName || nameLines.length) { if (refs.current.name) refs.current.name.focus(); return; }
    if (!targets) return;
    const first = rows.find((r) => targets.fields[r.field]);
    if (first && refs.current[first.field]) refs.current[first.field].focus();
  }, [sent]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send(body) {
    last.current = body;
    const a = await change.send(body);
    if (!a) return;
    if (a.kind === 'done') {
      const d = a.data || {};
      const savedName = (d.node && d.node.name) || (body.name !== undefined ? body.name : openingName);
      if (d.outcome === 'updated') {
        toast.show({ template: WORDS.CH33, name: savedName, change: d.change && d.change.id ? link({ node: d.change.id }, { name: WORDS.CH34 }) : null });
        if (body.name !== undefined) renamed(nodeKey, savedName);
      } else {
        toast.show({ template: WORDS.CH37, name: savedName });
      }
      onSaved({ outcome: d.outcome, name: savedName, cacheOutOfDate: d.cacheOutOfDate === true });
      return;
    }
    if (a.kind === 'gate') { onReadStatus(a.status); return; }
    setAnswerShown(a);
    setSent((n) => n + 1);
  }

  const save = () => send(editInputs({ node: nodeKey, concept: seen, rows, opening, values, openingName, typedName: name, renamable }));
  const saveAnyway = () => { if (last.current) send({ ...last.current, tolerate: true }); };
  const changeAnyway = () => { if (last.current) send({ ...last.current, acceptBreaking: true }); };
  const keepEditing = () => {
    const field = lb && lb.fields[0] === 'slug' ? 'name' : lb && lb.fields[0];
    setAnswerShown(null);
    setFocusOn({ field: refs.current[field] ? field : firstField });
  };
  const retry = () => { if (last.current) send(last.current); };
  // Any change to the form closes the load-bearing card, so the next Save sends what the form holds and asks again
  // (story AC-4; guide decision 72; review round 1, finding 1). Focus stays where the reader typed.
  const closeLoadBearing = () => { if (lb) setAnswerShown(null); };
  const setValue = (field, v, label) => {
    closeLoadBearing();
    setEdits((e) => ({ ...e, [field]: v }));
    if (label !== undefined) setChosen((c) => ({ ...c, [field]: label }));
  };

  // The panel: CH49 for a name in use, CH455 for one that other words' fields still use, CH51 for another author's node, CH43 with its kind's sentence for the rest.
  let failure = null;
  if (lb) {
    failure = (
      <section
        className="explorer-confirm-card explorer-load-bearing-edit"
        aria-labelledby={`${baseId}-lb`}
        onKeyDown={sending ? undefined : (e) => { if (e.key === 'Escape') { e.stopPropagation(); keepEditing(); } }}
      >
        <h3 id={`${baseId}-lb`} ref={lbTitle} tabIndex={-1} className="body explorer-change-title">{lb.title}</h3>
        {lb.sentences.map((line, i) => <p key={i} className="body-small"><Runs of={line} /></p>)}
        <div className="explorer-confirm-actions">
          <Button type="button" disabled={sending} onClick={changeAnyway}>{lb.confirm}</Button>
          <button type="button" className="explorer-text-control body-small" disabled={sending} onClick={keepEditing}>{lb.keep}</button>
        </div>
      </section>
    );
  } else if (answerShown && !badName) {
    const a = answerShown;
    let title = WORDS.CH43;
    let sentence = null;
    if (a.kind === 'refused' && a.code === 'name-in-use') {
      const key = Array.isArray(a.concepts) ? a.concepts[0] : null;
      const held = (concepts || []).find((c) => c && c.tapestryKey === key);
      title = fill(WORDS.CH49[0], { name: openingName });
      sentence = boldWords(fill(WORDS.CH49[1], { concept: (held && held.name) || conceptName, 'new name': name.trim().replace(/\s+/g, ' ') }));
    } else if (a.kind === 'refused' && a.code === 'value-in-use' && sentBody.name !== undefined) {
      const said = valueInUse(a, openingName, WORDS);
      title = said.title;
      sentence = said.sentence;
    } else if (a.kind === 'refused' && a.code === 'not-own-node') {
      sentence = boldWords(fill(WORDS.CH51, { name: openingName, 'public key': short(answer.node && answer.node.author) }));
    } else if (a.lock) {
      sentence = <LockLine sentence={lockSentence(a.lock.code, null, { name: openingName, concept: conceptName }, WORDS)} sentOff={a.lock.sentOff} />;
    }
    failure = (
      <ChangeFailure
        answer={a}
        concept={conceptName}
        name={openingName}
        count={places}
        panelLines={panelLines}
        fieldsWords={[WORDS.CH44[0], WORDS.CH44oneEdit]}
        title={title}
        sentence={sentence}
        onTryAgain={retry}
        onSaveAnyway={saveAnyway}
      />
    );
  }

  const slug = editSlug(opening.slug, openingName, renamable ? name : openingName);
  const caption = (text, id) => <div id={id} className="caption">{text}</div>;
  const required = caption(WORDS.CH16[1]);

  function nameRow() {
    const id = idOf('name');
    if (!renamable) {
      return (
        <tr key="name">
          <th scope="row"><span className="mono explorer-edit-field">name</span>{required}</th>
          <td className="body-small">
            {openingName}
            {form && form.nameLine
              ? <div className="caption">{answer.whose === 'firmware' ? <LockLine sentence={form.nameLine} /> : <Runs of={form.nameLine} />}</div>
              : null}
          </td>
        </tr>
      );
    }
    const linesId = `${id}-problems`;
    const lined = badName || nameLines.length > 0;
    return (
      <tr key="name">
        <th scope="row"><label htmlFor={id} className="mono explorer-edit-field">name</label>{required}</th>
        <td>
          <input
            id={id}
            type="text"
            className={lined ? 'explorer-input explorer-input-invalid' : 'explorer-input'}
            value={name}
            disabled={sending}
            autoComplete="off"
            onChange={(e) => { closeLoadBearing(); setName(e.target.value); }}
            ref={(n) => { refs.current.name = n; }}
            {...(lined ? { 'aria-invalid': 'true', 'aria-describedby': linesId } : {})}
          />
          {badName
            ? <div id={linesId} className="explorer-problems"><p className="explorer-problem body-small">{boldWords(WORDS.CH254)}</p></div>
            : <ProblemLines id={linesId} lines={nameLines} />}
        </td>
      </tr>
    );
  }

  /** Each value of a list's name: as chosen here, else as lookup-nodes read it; one with neither reads its key, cut. */
  function namesOf(list) {
    const out = {};
    for (const v of (Array.isArray(list) ? list : []).filter(isLink)) {
      const key = v.slice(LINK.length);
      const target = names.byKey.get(key.toLowerCase());
      if (names.state === READING) out[v] = fill(WORDS.X145, { '8 characters': key.slice(0, 8) });
      else if (target && target.exists !== false && (target.name || target.workedOutName)) out[v] = target.name || target.workedOutName;
    }
    return out;
  }

  function chooserRow(row) {
    const id = idOf(row.field);
    const fieldId = `${id}-field`;
    const captionId = `${id}-caption`;
    const valueId = `${id}-value`;
    const v = values[row.field];
    const src = sourceName(row);
    let label;
    if (!v) label = fill(WORDS.CH257, { concept: src });
    else if (chosen[row.field] !== undefined) label = chosen[row.field];
    else if (isLink(v)) {
      const key = v.slice(LINK.length);
      const target = names.byKey.get(key.toLowerCase());
      if (names.state === READING) label = fill(WORDS.X145, { '8 characters': key.slice(0, 8) });
      else label = (target && target.exists !== false && (target.name || target.workedOutName)) || short(key);
    } else label = (valueNames[row.field] && Object.hasOwn(valueNames[row.field], v) && valueNames[row.field][v]) || v;
    const lines = ((targets && targets.fields[row.field]) || []).map(lineOf);
    const has = lines.length > 0;
    return (
      <tr key={row.field}>
        <th scope="row"><span id={fieldId} className="mono explorer-edit-field">{row.field}</span>{caption(fill(WORDS.CH255, { concept: src }), captionId)}</th>
        <td>
          <div className="explorer-edit-pair">
            <Chooser
              entry={row}
              conceptName={src}
              value={v}
              valueName={<span id={valueId}>{label}</span>}
              disabled={sending}
              onReadStatus={onReadStatus}
              onChange={(nv, nm) => setValue(row.field, nv, nm)}
              buttonProps={{
                id,
                'aria-labelledby': `${fieldId} ${captionId} ${valueId}`,
                ref: (n) => { refs.current[row.field] = n; },
                ...(has ? { 'aria-invalid': 'true', 'aria-describedby': `${id}-problems` } : {}),
                className: has ? 'explorer-chooser-button explorer-input-invalid body-small' : 'explorer-chooser-button body-small',
              }}
            />
            {v && !row.required ? (
              <button
                type="button"
                className="explorer-text-control body-small"
                disabled={sending}
                onClick={() => { setValue(row.field, '', null); setFocusOn({ field: row.field }); }}
              >
                {fill(WORDS.CH256, { field: row.field })}
              </button>
            ) : null}
          </div>
          <ProblemLines id={`${id}-problems`} lines={lines} />
        </td>
      </tr>
    );
  }

  function fieldRow(row) {
    if (row.field === 'slug') {
      return (
        <tr key="slug">
          <th scope="row"><span className="mono explorer-edit-field">slug</span></th>
          <td className="body-small">{slug} <span className="caption">{WORDS.CH17[1]}</span></td>
        </tr>
      );
    }
    if (row.field === 'name') return nameRow();
    if (row.input === 'chooser') return chooserRow(row);
    if (!row.input) {
      return (
        <tr key={row.field}>
          <th scope="row"><span className="mono explorer-edit-field">{row.field}</span></th>
          <td className="body-small"><Value value={valueOf(opening[row.field])} linksState={names} source={null} link={link} /></td>
        </tr>
      );
    }
    const id = idOf(row.field);
    const labelId = `${id}-label`;
    const yesno = row.input === 'yesno';
    return (
      <tr key={row.field}>
        <th scope="row">
          {yesno
            ? <span id={labelId} className="mono explorer-edit-field">{row.field}</span>
            : <label id={labelId} htmlFor={isChooser(row.input) ? undefined : id} className="mono explorer-edit-field">{row.field}</label>}
          {row.required ? required : null}
          {row.input === 'choosers' ? caption(fill(WORDS.CH503, { concept: sourceName(row) })) : null}
        </th>
        <td>
          <FieldControl
            entry={row}
            id={id}
            labelId={labelId}
            group={yesno ? labelId : null}
            value={values[row.field]}
            {...(row.input === 'choosers' ? { conceptName: sourceName(row), valueName: { ...namesOf(values[row.field]), ...valueNames[row.field], ...chosen[row.field] } } : {})}
            disabled={sending}
            onReadStatus={onReadStatus}
            inputRef={(n) => { refs.current[row.field] = n; }}
            lines={((targets && targets.fields[row.field]) || []).map(lineOf)}
            onChange={(v, label) => setValue(row.field, v, row.input === 'choosers' ? label : undefined)}
          />
        </td>
      </tr>
    );
  }

  let table;
  if (describe.state === FAILED) {
    table = <FailurePanel title={fill(WORDS.X43, { name: FILLS.thisConcept })} onTryAgain={describe.retry} />;
  } else if (!described) {
    table = <Skeleton />;
  } else {
    table = (
      <table className="explorer-field-list explorer-edit-table">
        <tbody>{rows.map(fieldRow)}</tbody>
      </table>
    );
  }

  return (
    <ChangeForm
      layout="table"
      title={fill(WORDS.CH15[1], { name: openingName })}
      under={form && form.sentence ? <p className="body-small explorer-edit-sentence"><Runs of={form.sentence} /></p> : null}
      busy={sending}
      submitLabel={fill(WORDS.CH26[2], { name: openingName })}
      busyLabel={fill(WORDS.CH32[0], { name: openingName })}
      ready={!!described}
      onSubmit={save}
      onCancel={onCancel}
      failure={failure}
    >
      {table}
    </ChangeForm>
  );
}
