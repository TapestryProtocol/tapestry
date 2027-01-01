import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { namesLine } from '@tapestry/explorerConcept';
import {
  cutAddress,
  cutPubkey,
  formatChangeRows,
  nonWordMeta,
  previewTagValue,
  relationshipQuery,
  valueText,
  whoLabel,
} from '@tapestry/explorerNonWord';
import { nonWordRelationshipThreads } from '@tapestry/threads';
import Loom from '../../skins/Loom';
import FailurePanel from './FailurePanel';
import { FoldedNamed } from './FoldedCell';
import KindLine from './KindLine';
import { usePanels } from './PanelsContext';
import { Status } from './Reading';
import ScrollBox from './ScrollBox';
import { Card } from './ds/Card';
import { IN, READING, FAILED, readAnswer } from './readAll';
import { useTrailLinks } from './useTrail';

/**
 * A node that is not a word (tag node, change entry, person node, placeholder):
 * head, Overview field cards, and Relationships tab (tapestry-explorer-nodes #2; ADR tapestry-explorer-nodes/0002;
 * design guide P10, B20). An Atom, and a tapestry value whose key is a UUID, have the head and, from WordRelationships.jsx,
 * every relationship; the graph holds nothing else for them (story node-reduction-verdict #2; ADR
 * node-reduction-verdict/0002 Decision 8).
 */

const LOOKUP = '/api/tapestry/graph/lookup-nodes';
const RELS = '/api/tapestry/graph/list-relationships';
const PAGE = 25;

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);
const countText = (n) => Number(n || 0).toLocaleString('en-US');

/**
 * A non-word node's head as its page and its Advanced both draw it (ADR tapestry-explorer-nodes/0004 Decision 3):
 * { meta, kind, title, caption }. The title is its own name, else its worked-out name, a tapestry value's its value, else
 * X84; the caption X84 stands under a worked-out name, and under the title X84 but for a node outside every concept and an
 * Atom.
 */
export function nonWordHeadOf(data) {
  const meta = nonWordMeta(data, WORDS);
  const ownName = data.node && typeof data.node.name === 'string' && data.node.name !== '' ? data.node.name : null;
  const worked = typeof data.workedOutName === 'string' && data.workedOutName !== '' ? data.workedOutName : null;
  return {
    meta,
    kind: WORDS[meta.kindId],
    title: ownName || worked || valueText({ ...data.node, kind: data.kind }) || WORDS.X84,
    caption: !ownName && !!(worked || !['outside', 'atom', 'tapestry-value'].includes(data.kind)),
  };
}

export function NonWordHead({ data, column = false }) {
  const { meta, kind, title, caption } = nonWordHeadOf(data);
  return (
    <div className="explorer-head">
      {column ? null : <KindLine kind={kind} />}
      <h1 className="h2">{title}</h1>
      {column ? <KindLine kind={kind} /> : null}
      {caption && <p className="caption">{WORDS.X84}</p>}
      {meta.sentenceIds.map((id) => (
        <p key={id} className="body-small explorer-sentence">
          {fill(WORDS[id], { name: meta.ownerName })}
        </p>
      ))}
    </div>
  );
}

function TagOverview({ data }) {
  const { link } = useTrailLinks();
  const [expanded, setExpanded] = useState(false);
  const tag = data.tag || {};
  const preview = previewTagValue(tag.value);
  const shownVal = preview.text === null ? WORDS.X83 : (expanded ? String(tag.value) : preview.text);
  const owner = tag.belongsTo;

  return (
    <FieldsCard>
      <tbody>
        <tr>
          <th scope="row" className="body-small">{WORDS.X162[0]}</th>
          <td className="body-small">{tag.type || WORDS.X83}</td>
        </tr>
        <tr>
          <th scope="row" className="body-small">{WORDS.X162[1]}</th>
          <td className={preview.text === null ? 'body-small' : 'mono'}>
            <span>{shownVal}</span>
            {preview.truncated && (
              <>
                {' '}
                <button
                  type="button"
                  className="explorer-text-control body-small"
                  onClick={() => setExpanded((x) => !x)}
                >
                  {expanded ? WORDS.X70[1] : WORDS.X70[0]}
                </button>
              </>
            )}
          </td>
        </tr>
        <tr>
          <th scope="row" className="body-small">{WORDS.X162[2]}</th>
          <td className="body-small">
            {owner && owner.tapestryKey
              ? <Link {...link({ node: owner.tapestryKey }, { name: owner.name })} className="explorer-link">{named(owner.name)}</Link>
              : WORDS.X83}
          </td>
        </tr>
      </tbody>
    </FieldsCard>
  );
}

function FieldsCard({ children, top = null }) {
  const id = useId();
  return (
    <>
      {top}
      <Card className="explorer-fields explorer-mounted-card" aria-labelledby={id}>
        <h2 id={id} className="h4">{WORDS.L1}</h2>
        <div className="explorer-scroll">
          <table className="explorer-field-list explorer-nonword-fields">
            {children}
          </table>
        </div>
      </Card>
    </>
  );
}

function ChangeOverview({ data, onReadStatus }) {
  const { link } = useTrailLinks();
  const ch = data.change || {};
  const keys = useMemo(() => (Array.isArray(ch.keys) ? ch.keys : []), [ch.keys]);
  const [lookup, setLookup] = useState({ state: keys.length ? READING : IN, byKey: new Map() });
  const [run, setRun] = useState(1);

  useEffect(() => {
    if (!keys.length) {
      setLookup({ state: IN, byKey: new Map() });
      return undefined;
    }
    let live = true;
    setLookup({ state: READING, byKey: new Map() });
    (async () => {
      const qs = new URLSearchParams();
      for (const k of keys) qs.append('nodes', k);
      qs.set('pov', 'everyone');
      const { status, body } = await readAnswer(LOOKUP, qs);
      if (!live) return;
      if (status === 401 || status === 403) {
        onReadStatus(status);
        setLookup({ state: FAILED, byKey: new Map() });
        return;
      }
      if (status !== 200 || !body || body.success !== true || !body.data || !Array.isArray(body.data.nodes)) {
        setLookup({ state: FAILED, byKey: new Map() });
        return;
      }
      const byKey = new Map();
      for (const n of body.data.nodes) byKey.set(n.tapestryKey, n);
      setLookup({ state: IN, byKey });
    })();
    return () => { live = false; };
  }, [keys, run, onReadStatus]);

  const retryLookup = useCallback(() => setRun((n) => n + 1), []);
  const rows = formatChangeRows(ch.changes);
  const failureBanner = lookup.state === FAILED
    ? <FailurePanel title={fill(WORDS.X43, { name: FILLS.touchedNodes })} onTryAgain={retryLookup} />
    : null;

  return (
    <FieldsCard top={failureBanner}>
      <tbody>
        <tr>
          <th scope="row" className="body-small">{WORDS.X163[0]}</th>
          <td className="body-small">{ch.date || ch.at || WORDS.X83}</td>
        </tr>
        <tr>
          <th scope="row" className="body-small">{WORDS.X163[1]}</th>
          <td className="body-small">{whoLabel(ch.byRole, WORDS)}</td>
        </tr>
        <tr>
          <th scope="row" className="body-small">{WORDS.X163[2]}</th>
          <td className="body-small">{ch.operation || WORDS.X83}</td>
        </tr>
        <tr>
          <th scope="row" className="body-small">{WORDS.X163[3]}</th>
          <td className="body-small explorer-change-touched">
            {keys.length === 0 ? WORDS.X83 : keys.map((k) => {
              const target = lookup.byKey.get(k);
              if (lookup.state === IN && (!target || !target.exists)) {
                return (
                  <div key={k}>
                    <span className="mono">{`${k.slice(0, 8)}…`}</span>
                    {' '}
                    <span>{WORDS.X165}</span>
                  </div>
                );
              }
              let label;
              if (lookup.state === READING) label = fill(WORDS.X145, { '8 characters': k.slice(0, 8) });
              else if (lookup.state === FAILED) label = WORDS.X41;
              else label = target.name || target.workedOutName || `${k.slice(0, 8)}…`;
              return (
                <div key={k}>
                  <Link {...link({ node: k }, { name: target && (target.name || target.workedOutName) })} className="explorer-link">
                    {label}
                  </Link>
                </div>
              );
            })}
          </td>
        </tr>
        <tr>
          <th scope="row" className="body-small">{WORDS.X163[4]}</th>
          <td className="body-small">
            {rows.length === 0 ? WORDS.X83 : (
              <ScrollBox label={WORDS.X163[4]} className="explorer-scroll explorer-change-scroll">
                <table className="explorer-change-table">
                  <thead>
                    <tr>
                      <th className="body-small">Action</th>
                      <th className="body-small">Field</th>
                      <th className="body-small">Before</th>
                      <th className="body-small">After</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={`${r.action}-${r.target}-${i}`}>
                        <td className="mono">{r.action}</td>
                        <td className="mono">{r.target || r.extra || WORDS.X83}</td>
                        <td className="body-small">{r.before}</td>
                        <td className="body-small">{r.after}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollBox>
            )}
          </td>
        </tr>
      </tbody>
    </FieldsCard>
  );
}

function PersonOverview({ data }) {
  const cut = cutPubkey(data.person && data.person.pubkeyPrefix);
  return (
    <FieldsCard>
      <tbody>
        <tr>
          <th scope="row" className="body-small">{WORDS.X166}</th>
          <td className="body-small">
            <div className="mono">{cut || WORDS.X83}</div>
            <div>{WORDS.NW7}</div>
          </td>
        </tr>
      </tbody>
    </FieldsCard>
  );
}

function PlaceholderSentence({ header, link }) {
  const segs = WORDS.NW6.split('{name}');
  const name = header && header.name ? header.name : WORDS.X84;
  return (
    <>
      {segs[0]}
      {header && header.tapestryKey
        ? <Link {...link({ concept: header.tapestryKey }, { name: header.name })} className="explorer-link">{name}</Link>
        : name}
      {segs.slice(1).join('{name}')}
    </>
  );
}

function PlaceholderOverview({ data }) {
  const { link } = useTrailLinks();
  const ph = data.placeholder || {};
  const stood = cutAddress(ph.address);
  return (
    <FieldsCard>
      <tbody>
        <tr>
          <th scope="row" className="body-small">{WORDS.X167[0]}</th>
          <td className={stood ? 'mono' : 'body-small'}>{stood || WORDS.X83}</td>
        </tr>
        <tr>
          <th scope="row" className="body-small">{WORDS.X167[1]}</th>
          <td className="body-small">
            <PlaceholderSentence header={ph.header} link={link} />
          </td>
        </tr>
      </tbody>
    </FieldsCard>
  );
}

function OutsideOverview({ data }) {
  const info = data.outside || {};
  const isHeader = info.isHeader === true;
  const ownName = data.node && typeof data.node.name === 'string' && data.node.name !== '' ? data.node.name : null;
  const nameVal = isHeader ? (namesLine(info.names, WORDS) || ownName || WORDS.X83) : (ownName || WORDS.X83);
  const descVal = typeof info.description === 'string' && info.description !== '' ? info.description : WORDS.X83;
  return (
    <FieldsCard>
      <tbody>
        <tr>
          <th scope="row" className="body-small">{isHeader ? WORDS.X93[0] : WORDS.X127[0]}</th>
          <td className="body-small">{nameVal}</td>
        </tr>
        <tr>
          <th scope="row" className="body-small">{isHeader ? WORDS.X93[2] : WORDS.X127[1]}</th>
          <td className="body-small">{descVal}</td>
        </tr>
      </tbody>
    </FieldsCard>
  );
}

export function NonWordOverview() {
  const { nonWord, onReadStatus } = useOutletContext();
  if (nonWord.kind === 'tag-node') return <TagOverview data={nonWord} />;
  if (nonWord.kind === 'change-entry') return <ChangeOverview data={nonWord} onReadStatus={onReadStatus} />;
  if (nonWord.kind === 'person-node') return <PersonOverview data={nonWord} />;
  if (nonWord.kind === 'placeholder') return <PlaceholderOverview data={nonWord} />;
  if (nonWord.kind === 'outside') return <OutsideOverview data={nonWord} />;
  return null;
}

export function NonWordRelationships() {
  const { nonWord, nodeKey, onReadStatus } = useOutletContext();
  const { link } = useTrailLinks();
  const { folded } = usePanels();
  const q = relationshipQuery(nonWord.kind);
  const [cursors, setCursors] = useState([null]);
  const [pageIdx, setPageIdx] = useState(0);
  const [state, setState] = useState({ mode: READING, data: null });
  const [run, setRun] = useState(1);

  const cursor = cursors[pageIdx] || null;
  useEffect(() => {
    if (!q) return undefined;
    let live = true;
    setState((prev) => ({ mode: READING, data: prev.data }));
    (async () => {
      const qs = { node: nodeKey, type: q.type, direction: q.direction, pov: 'everyone', limit: PAGE };
      if (cursor) qs.cursor = cursor;
      const { status, body } = await readAnswer(RELS, qs);
      if (!live) return;
      if (status === 401 || status === 403) {
        onReadStatus(status);
        setState((prev) => ({ mode: FAILED, data: prev.data }));
        return;
      }
      const data = status >= 200 && status < 300 && body && body.success === true ? body.data : null;
      if (!data || !Array.isArray(data.relationships)) {
        setState((prev) => ({ mode: FAILED, data: prev.data }));
        return;
      }
      setState({ mode: IN, data });
    })();
    return () => { live = false; };
  }, [nodeKey, q && q.type, q && q.direction, cursor, run, onReadStatus]);

  const retry = useCallback(() => setRun((n) => n + 1), []);

  if (!q) return null;

  const data = state.data;
  const reading = state.mode === READING;
  const failed = state.mode === FAILED;
  const rows = data && Array.isArray(data.relationships) ? data.relationships : [];
  const total = data && typeof data.kept === 'number' ? data.kept : 0;
  const fromIdx = pageIdx * PAGE + 1;
  const toIdx = pageIdx * PAGE + rows.length;

  const onNext = () => {
    if (!data || !data.cursor || reading) return;
    const nextIdx = pageIdx + 1;
    setCursors((prev) => {
      const next = prev.slice(0, nextIdx);
      next.push(data.cursor);
      return next;
    });
    setPageIdx(nextIdx);
  };
  const onPrev = () => {
    if (pageIdx <= 0 || reading) return;
    setPageIdx(pageIdx - 1);
  };

  if (!data && failed) {
    return <FailurePanel title={fill(WORDS.X43, { name: FILLS.nodeRelationships })} onTryAgain={retry} />;
  }

  return (
    <Card className="explorer-table-card explorer-mounted-card">
      {!data && reading && (
        <Status caption={fill(WORDS.X85[3], { name: FILLS.nodeRelationships })} />
      )}
      {data && failed && (
        <FailurePanel strip title={WORDS.X35} onTryAgain={retry} />
      )}
      {data && rows.length === 0 && (
        <div className="explorer-nothing">
          <p className="body-small">{WORDS.X83}</p>
        </div>
      )}
      {rows.length > 0 && (() => {
        const drawn = nonWordRelationshipThreads(rows);
        const role = (name) => (folded ? name : undefined);
        return (
          <>
            <ScrollBox className={folded ? 'explorer-scroll explorer-scroll-folded explorer-woven' : 'explorer-scroll explorer-woven'}>
              <Loom rows=":scope > table > tbody > tr" {...drawn} tone={rows.map(() => 'white')} />
              <table role={role('table')} className={['explorer-table', folded && 'explorer-table-folded explorer-table-unsorted'].filter(Boolean).join(' ')}>
                <thead role={role('rowgroup')}>
                  <tr role={role('row')}>
                    <th scope="col" role={role('columnheader')} className="body-small" style={folded ? undefined : { width: '30%' }}>{WORDS.X138[2]}</th>
                    <th scope="col" role={role('columnheader')} className="body-small" style={folded ? undefined : { width: '50%' }}>{WORDS.X138[3]}</th>
                    <th scope="col" role={role('columnheader')} className="body-small" style={folded ? undefined : { width: '20%' }}>{WORDS.X138[4]}</th>
                  </tr>
                </thead>
                <tbody role={role('rowgroup')}>
                  {rows.map((row, idx) => {
                    const other = row.node;
                    const otherLabel = other
                      ? (other.name || (other.tapestryKey ? `${other.tapestryKey.slice(0, 8)}…` : WORDS.X84))
                      : WORDS.X84;
                    const otherNode = other && other.tapestryKey
                      ? <Link {...link({ node: other.tapestryKey }, { name: other.name })} className="explorer-link">{otherLabel}</Link>
                      : otherLabel;
                    return (
                      <tr key={`${row.type}-${row.from}-${row.to}-${idx}`} role={role('row')}>
                        <th scope="row" role={role('rowheader')} className={folded ? 'body-small explorer-name' : 'body-small'}>
                          <Link {...link({ relationship: { type: row.type, from: row.from, to: row.to } })} className="explorer-link mono">
                            {row.type}
                          </Link>
                        </th>
                        <td role={role('cell')} className={folded ? 'body-small explorer-one-line' : 'body-small'}>
                          {folded ? <FoldedNamed term={WORDS.X138[3]}>{otherNode}</FoldedNamed> : otherNode}
                        </td>
                        <td role={role('cell')} className={folded ? 'body-small explorer-one-line' : 'body-small'}>
                          {folded ? <FoldedNamed term={WORDS.X138[4]}>{row.direction}</FoldedNamed> : row.direction}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </ScrollBox>
            <div className="explorer-foot">
              <p className="body-small explorer-total">
                {reading
                  ? fill(WORDS.X77, { a: countText(fromIdx), b: countText(Math.max(fromIdx, toIdx)) })
                  : (total === 1 && fromIdx === 1
                    ? fill(WORDS.X75, { n: '1' })
                    : fill(WORDS.X72, { a: countText(fromIdx), b: countText(toIdx), n: countText(total) }))}
              </p>
              {(pageIdx > 0 || (data && data.cursor)) && (
                <span className="explorer-pager">
                  <button
                    type="button"
                    className="explorer-text-control body-small"
                    disabled={reading || pageIdx <= 0}
                    onClick={onPrev}
                  >
                    {WORDS.X71[0]}
                  </button>
                  <button
                    type="button"
                    className="explorer-text-control body-small"
                    disabled={reading || !data.cursor}
                    onClick={onNext}
                  >
                    {WORDS.X71[1]}
                  </button>
                </span>
              )}
            </div>
          </>
        );
      })()}
    </Card>
  );
}
