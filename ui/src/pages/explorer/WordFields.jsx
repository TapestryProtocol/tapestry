import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill, parts } from '@tapestry/explorerWords';
import { fieldsOf, sentenceOf, tierOf } from '@tapestry/explorerWord';
import { namesLine } from '@tapestry/explorerConcept';
import {
  accessibleName,
  captionForValue,
  enumeratedSource,
  keysInFields,
  linksOutcome,
  namedElement,
  parseTextLinks,
  parseValueLink,
} from '@tapestry/explorerLinks';
import { isOutsideTapestry } from '@tapestry/explorerTapestry';
import { canChange, sectionEdit } from '@tapestry/explorerChange';
import { sectionOffersSwitch } from '@tapestry/explorerSafety';
import { announceFloatingOpen, onOtherFloatingOpen } from '@tapestry/explorerFloating';
import { Card } from './ds/Card';
import { Runs } from './ChangeFailure';
import EditWordFields from './EditWordFields';
import FailurePanel from './FailurePanel';
import { useFirmwareSafety } from './FirmwareSafetyContext';
import { useGraph } from './GraphContext';
import LockLine from './LockLine';
import Parts from './Parts';
import { Status } from './Reading';
import { Sentence } from './ValidationNodes';
import { FAILED, IN, READING, readAnswer, useReadOne } from './readAll';
import { useTrailLinks } from './useTrail';

/**
 * A word's tier line, its card "Fields" and X128 under it (tapestry-explorer-read #6; ADR tapestry-explorer-read/0006
 * Decision 6; design guide, Tier line, Field list and B12 Field values and links by key, ADR
 * tapestry-explorer-connections/0004). X128 is a link to the word's Advanced (ADR tapestry-explorer-nodes/0004
 * Decision 8).
 *
 * Editing the fields (tapestry-explorer-change #20; ADR tapestry-explorer-change/0020 Decisions 4, 7 and 9): for the
 * owner and an admin the card's head holds "Fields" and, once graph describe-section answers fields yes for the concept
 * seen from, "Edit {name}'s fields" (CH3) at its right end; in its place CH250 or CH337 says why the section can't be
 * changed here. Pressed, the card holds the edit (EditWordFields) in place of its rows while that concept stays the one
 * seen from. After a save the page reads again quietly, and CH258 stands under the head when the answer says the
 * stored Tapestry JSON could not be built again. No other reader sends the read or sees a control.
 *
 * Firmware safety (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 §§ 3 and 4): sectionEdit takes the
 * Explorer's `locked`, and CH337 stands in a LockLine. A change of the switch reads describe-section again with the
 * page (WordPage), and the card follows its answer. The edit keeps the answer it opened with, so a change of the switch
 * never closes it or changes what was typed (decision 54); its save meets the server's lock.
 */

const FIELDS = '/api/tapestry/graph/list-node-fields';
const LINKS = '/api/tapestry/graph/list-node-links';
const SECTION = '/api/tapestry/graph/describe-section';
const SKELETON_ROWS = [0, 1, 2];

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);

function SkeletonRows() {
  return SKELETON_ROWS.map((n) => (
    <div key={n} className="explorer-skeleton-row" aria-hidden="true">
      <span className="explorer-bar explorer-bar-field" />
      <span className="explorer-bar explorer-bar-field-end" />
    </div>
  ));
}

function Caption({ cap }) {
  if (!cap) return null;
  if (cap.id === 'X144') return <div className="caption explorer-field-caption">{WORDS.X144}</div>;
  return (
    <div className="caption explorer-field-caption">
      <Parts of={parts(WORDS[cap.id], { concept: cap.concept })} />
    </div>
  );
}

function TextLink({ seg, linksState, link }) {
  const [open, setOpen] = useState(false);
  const floatId = `link-hint:${seg.key}`;
  useEffect(() => onOtherFloatingOpen(floatId, () => setOpen(false)), [floatId]);
  useEffect(() => {
    if (open) announceFloatingOpen(floatId);
  }, [open, floatId]);
  const target = linksState.byKey.get(seg.key);
  const targetName = target && target.exists ? (target.name || target.workedOutName || `${seg.key.slice(0, 8)}…`) : null;

  if (linksState.state === IN && (!target || !target.exists)) {
    return <span>{seg.words !== null ? seg.words : `${seg.key.slice(0, 8)}…`}</span>;
  }

  let visible;
  let hintText;
  if (seg.words !== null) {
    visible = seg.words;
    if (linksState.state === FAILED) hintText = WORDS.X41;
    else if (linksState.state !== IN) hintText = fill(WORDS.X145, { '8 characters': seg.key.slice(0, 8) });
    else hintText = targetName;
  } else {
    if (linksState.state === FAILED) visible = WORDS.X41;
    else if (linksState.state !== IN) visible = fill(WORDS.X145, { '8 characters': seg.key.slice(0, 8) });
    else visible = targetName;
    hintText = null;
  }

  const an = seg.words !== null && linksState.state === IN && targetName ? accessibleName(seg.words, targetName, WORDS) : null;
  const openHint = () => { if (hintText) setOpen(true); };
  const closeHint = () => setOpen(false);
  const onKeyDown = (e) => { if (e && e.key === 'Escape') setOpen(false); };

  return (
    <span className="explorer-text-link-wrap">
      <Link
        {...link({ node: seg.key }, { name: target && target.name ? target.name : null })}
        className="explorer-link"
        aria-label={an || undefined}
        onMouseEnter={openHint}
        onMouseLeave={closeHint}
        onFocus={openHint}
        onBlur={closeHint}
        onKeyDown={onKeyDown}
      >
        {visible}
      </Link>
      {open && hintText && <span role="tooltip" className="caption explorer-link-hint">{hintText}</span>}
    </span>
  );
}

function StringValue({ text, linksState, source, nameOf = null, link, tapestryEdge = null }) {
  // A readable value (ADR graph-operations-first-slice/0136) that names an element reads as a tapestry: value does.
  const element = nameOf && nameOf(text);
  if (element) {
    const outside = tapestryEdge && isOutsideTapestry(tapestryEdge.heldNodeKeys, element.tapestryKey);
    return (
      <div>
        <div>
          <Link {...link({ node: element.tapestryKey }, element.name ? { name: element.name } : {})} className="explorer-link">
            {element.name || text}
          </Link>
        </div>
        {outside && <div className="caption explorer-field-caption">{fill(WORDS.X241, { tapestry: tapestryEdge.tapestryName })}</div>}
      </div>
    );
  }
  const whole = parseValueLink(text);
  if (whole) {
    const target = linksState.byKey.get(whole.key);
    const cap = captionForValue({ isLink: true, target, linkState: linksState.state, source });
    const outsideLabel = tapestryEdge && isOutsideTapestry(tapestryEdge.heldNodeKeys, whole.key)
      ? fill(WORDS.X241, { tapestry: tapestryEdge.tapestryName })
      : null;
    if (linksState.state === IN && (!target || !target.exists)) {
      return (
        <div>
          <div className="mono">{whole.key.slice(0, 8)}…</div>
          {outsideLabel && <div className="caption explorer-field-caption">{outsideLabel}</div>}
          <Caption cap={cap} />
        </div>
      );
    }
    let label;
    let isMono = false;
    if (linksState.state === FAILED) {
      label = WORDS.X41;
    } else if (linksState.state !== IN) {
      label = fill(WORDS.X145, { '8 characters': whole.key.slice(0, 8) });
    } else if (target && (target.name || target.workedOutName)) {
      label = target.name || target.workedOutName;
    } else {
      label = `${whole.key.slice(0, 8)}…`;
      isMono = true;
    }
    const navTarget = { node: whole.key };
    const linkOpts = target && target.name ? { name: target.name } : {};
    return (
      <div>
        <div>
          <Link {...link(navTarget, linkOpts)} className={isMono ? 'explorer-link mono' : 'explorer-link'}>
            {label}
          </Link>
        </div>
        {outsideLabel && <div className="caption explorer-field-caption">{outsideLabel}</div>}
        <Caption cap={cap} />
      </div>
    );
  }

  const segs = parseTextLinks(text);
  if (segs.some((s) => s.type === 'link')) {
    const hasMissing = linksState.state === IN && segs.some((s) => s.type === 'link' && (!linksState.byKey.get(s.key) || !linksState.byKey.get(s.key).exists));
    const hasOutside = tapestryEdge && segs.some((s) => s.type === 'link' && isOutsideTapestry(tapestryEdge.heldNodeKeys, s.key));
    const outsideLabel = hasOutside ? fill(WORDS.X241, { tapestry: tapestryEdge.tapestryName }) : null;
    return (
      <div>
        <div>
          {segs.map((seg, i) => (seg.type === 'text' ? seg.text : <TextLink key={i} seg={seg} linksState={linksState} link={link} />))}
        </div>
        {outsideLabel && <div className="caption explorer-field-caption">{outsideLabel}</div>}
        {hasMissing && <Caption cap={{ id: 'X144' }} />}
      </div>
    );
  }

  if (source) {
    const cap = captionForValue({ isLink: false, target: null, linkState: linksState.state, source });
    return (
      <div>
        <div>{text}</div>
        <Caption cap={cap} />
      </div>
    );
  }
  return text;
}

export function Value({ value, linksState, source, nameOf = null, link, tapestryEdge }) {
  if (!value) return <span className="explorer-not-set">{WORDS.X83}</span>;
  if (value.items) {
    return (
      <ul className="explorer-field-items">
        {value.items.map((item, i) => (
          <li key={i}><Value value={item} linksState={linksState} source={source} nameOf={nameOf} link={link} tapestryEdge={tapestryEdge} /></li>
        ))}
      </ul>
    );
  }
  if (value.json !== undefined) return <code className="mono">{value.json}</code>;
  return <StringValue text={value.text} linksState={linksState} source={source} nameOf={nameOf} link={link} tapestryEdge={tapestryEdge} />;
}

function Row({ row, linksState, enumerated, seen, link, tapestryEdge }) {
  if (row.field !== undefined) {
    const source = enumeratedSource(enumerated, seen, row.field);
    const nameOf = (text) => namedElement(enumerated, seen, row.field, text);
    return (
      <tr>
        <th scope="row" className="mono">{row.field}</th>
        <td className="body-small"><Value value={row.value} linksState={linksState} source={source} nameOf={nameOf} link={link} tapestryEdge={tapestryEdge} /></td>
      </tr>
    );
  }
  let value = row.value;
  if (row.names !== undefined) {
    const line = namesLine(row.names, WORDS);
    value = line === null ? null : { text: line };
  }
  return (
    <tr>
      <th scope="row" className="body-small explorer-name">{WORDS[row.words][row.form]}</th>
      <td className="body-small"><Value value={value} linksState={linksState} source={null} link={link} tapestryEdge={tapestryEdge} /></td>
    </tr>
  );
}

function Rows({ fields, conceptName, linksState, enumerated, seen, link, tapestryEdge }) {
  return (
    <>
      {fields.rows.length > 0 && (
        <table className="explorer-field-list">
          <tbody>
            {fields.rows.map((row) => (
              <Row
                key={row.field !== undefined ? `field ${row.field}` : `${row.words} ${row.form}`}
                row={row}
                linksState={linksState}
                enumerated={enumerated}
                seen={seen}
                link={link}
                tapestryEdge={tapestryEdge}
              />
            ))}
          </tbody>
        </table>
      )}
      {fields.pending && <SkeletonRows />}
      {fields.noSection && !fields.pending && (
        <p className="body-small explorer-field-note">
          <Sentence of={sentenceOf({ id: 'X129', fills: { 'concept key': fields.noSection, concept: conceptName }, mono: ['concept key'] }, WORDS)} />
        </p>
      )}
      {fields.none && <p className="body-small explorer-field-note"><Sentence of={sentenceOf({ id: 'X247', fills: { concept: conceptName } }, WORDS)} /></p>}
    </>
  );
}

const sectionAnswer = (data) => (data && typeof data.fields === 'string' && data.concept && typeof data.concept.tapestryKey === 'string' ? data : null);
const fieldsAnswer = (data) => (Array.isArray(data.concepts) && Array.isArray(data.schemas) && data.sections && typeof data.sections === 'object' ? data : null);

export default function WordFields({ nodeKey, data, seen, check, onReadStatus, role = null, version = 0, refreshWord = null }) {
  const { link, advanced } = useTrailLinks();
  const { graphKey, tapestryName, heldNodeKeys } = useGraph();
  const tapestryEdge = useMemo(
    () => (graphKey && heldNodeKeys ? { tapestryName: tapestryName || graphKey.slice(0, 8), heldNodeKeys } : null),
    [graphKey, tapestryName, heldNodeKeys],
  );
  const read = useReadOne(FIELDS, { node: nodeKey, pov: 'everyone' }, fieldsAnswer, onReadStatus, { again: version });
  // describe-section, for the owner and an admin alone (ADR 0020 Decision 4); its answer counts for the concept seen from.
  const may = canChange('owner-and-admins', role) && typeof seen === 'string' && seen !== '';
  const sectionRead = useReadOne(may ? SECTION : null, { node: nodeKey, concept: seen || '' }, sectionAnswer, onReadStatus, { again: version });
  const section = may && sectionRead.state === IN && sectionRead.value.concept.tapestryKey === seen ? sectionRead.value : null;
  const { locked } = useFirmwareSafety();
  const edit = sectionEdit(section, WORDS, locked);
  const tier = tierOf(data.validationNodes, seen, check && { answer: check.state === IN ? check.value : null, failed: check.state === FAILED });
  const concept = data.concepts.find((c) => c.tapestryKey === seen);
  const conceptName = named(concept && concept.name);
  const wordName = named(data.node && data.node.name);
  const fields = read.state === IN ? fieldsOf(read.value, seen, tier.id, data.validationNodes) : null;
  const linkKeys = useMemo(() => (fields ? keysInFields(fields) : []), [fields]);
  const hasLinks = linkKeys.length > 0;
  const linkAsk = linkKeys.join(' ');

  // The edit is open for the concept it was opened from, with the answer it opened with; "Seen from" changed closes it,
  // asking nothing (Decision 9).
  const [open, setOpen] = useState(null);
  const isOpen = !!open && open.seen === seen && may;
  useEffect(() => { if (open && open.seen !== seen) setOpen(null); }, [open, seen]);
  // A change of firmware safety never closes the edit, nor anything in it (decision 54; ADR firmware-safety-switch/0003
  // § 4): it keeps the answer it holds where a new one would close something, no edit or a name that could change and
  // can't. Otherwise it takes the new answer in place, as one of firmware's elements does once safety goes off (story
  // AC-5), and what was typed stays.
  const follows = isOpen && edit.control && section !== open.answer && (edit.form.renamable || !open.form.renamable);
  useEffect(() => {
    if (follows) setOpen((o) => (o ? { ...o, answer: section, form: edit.form } : o));
  }, [follows, section, locked]); // eslint-disable-line react-hooks/exhaustive-deps
  // CH258 after a save whose stored Tapestry JSON could not be built: its form, and the name it was saved as.
  const [unbuilt, setUnbuilt] = useState(null);
  const unbuiltId = useId();
  const controlRef = useRef(null);
  const [focusBack, setFocusBack] = useState(0);
  useEffect(() => { if (focusBack && controlRef.current) controlRef.current.focus(); }, [focusBack]);
  const close = useCallback(() => { setOpen(null); setFocusBack((n) => n + 1); }, []);
  const saved = useCallback((outcome) => {
    setUnbuilt(outcome.cacheOutOfDate ? { form: outcome.outcome === 'unchanged' ? 1 : 0, name: outcome.name } : null);
    setOpen(null);
    setFocusBack((n) => n + 1);
    if (refreshWord) refreshWord();
  }, [refreshWord]);

  const [linksState, setLinksState] = useState({ state: 'idle', byKey: new Map() });
  const [linksRun, setLinksRun] = useState(1);
  const retryLinks = useCallback(() => {
    setLinksState({ state: READING, byKey: new Map() });
    setLinksRun((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!hasLinks) {
      setLinksState({ state: 'idle', byKey: new Map() });
      return undefined;
    }
    let live = true;
    setLinksState({ state: READING, byKey: new Map() });
    (async () => {
      const { status, body } = await readAnswer(LINKS, { node: nodeKey, pov: 'everyone' });
      if (!live) return;
      const outcome = linksOutcome(status, body);
      if (outcome === 'refused') {
        onReadStatus(status);
        setLinksState({ state: 'refused', byKey: new Map() });
        return;
      }
      if (outcome === 'failed') {
        setLinksState({ state: FAILED, byKey: new Map() });
        return;
      }
      const byKey = new Map();
      for (const t of body.data.targets) {
        if (t && typeof t.tapestryKey === 'string') byKey.set(t.tapestryKey.toLowerCase(), t);
      }
      setLinksState({ state: IN, byKey });
    })();
    return () => { live = false; };
  }, [hasLinks, linkAsk, nodeKey, linksRun, onReadStatus]);

  let body;
  if (fields) {
    body = (
      <Rows
        fields={fields}
        conceptName={conceptName}
        linksState={linksState}
        enumerated={read.state === IN ? read.value.enumerated : null}
        seen={seen}
        link={link}
        tapestryEdge={tapestryEdge}
      />
    );
  } else if (read.state === FAILED) {
    body = <FailurePanel title={fill(WORDS.X43, { name: FILLS.wordFields })} onTryAgain={read.retry} />;
  } else {
    body = <SkeletonRows />;
  }

  const title = <h2 className="h4">{WORDS.L1}</h2>;
  let head = title;
  if (may) {
    head = (
      <div className="explorer-fields-head">
        {title}
        {edit.control ? (
          <button
            type="button"
            ref={controlRef}
            className="explorer-text-control body-small"
            aria-describedby={unbuilt ? unbuiltId : undefined}
            onClick={() => setOpen({ seen, answer: section, form: edit.form })}
          >
            {fill(WORDS.CH3, { name: wordName })}
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <p role="status" className="caption explorer-tier-line"><Parts of={parts(WORDS[tier.id], { concept: conceptName })} /></p>
      <Card className="explorer-fields">
        {isOpen ? (
          <EditWordFields
            nodeKey={nodeKey}
            seen={seen}
            name={wordName}
            answer={open.answer}
            form={open.form}
            concepts={data.concepts}
            onReadStatus={onReadStatus}
            onCancel={close}
            onSaved={saved}
          />
        ) : (
          <>
            {head}
            <Status caption={read.state === READING ? fill(WORDS.X85[3], { name: FILLS.wordFields }) : null} />
            {edit.why ? (
              <p className="body-small explorer-fields-why">
                {sectionOffersSwitch(section) ? <LockLine sentence={edit.why} /> : <Runs of={edit.why} />}
              </p>
            ) : null}
            {unbuilt && edit.control ? <p id={unbuiltId} className="body-small explorer-fields-why">{fill(WORDS.CH258[unbuilt.form], { name: unbuilt.name })}</p> : null}
            {linksState.state === FAILED && (
              <FailurePanel strip title={fill(WORDS.X43, { name: FILLS.linkNames })} onTryAgain={retryLinks} />
            )}
            {body}
          </>
        )}
      </Card>
      {fields && fields.advanced && <p className="body-small"><Link to={advanced(nodeKey)}>{WORDS.X128}</Link></p>}
    </>
  );
}
