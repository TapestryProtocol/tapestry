import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { conceptsPath } from '@tapestry/explorerAddress';
import { WORDS, FILLS, fill, parts } from '@tapestry/explorerWords';
import { byName, cellCheck, markRank, typeCell, requiredWords } from '@tapestry/explorerConcept';
import { opensNothing, valueText } from '@tapestry/explorerNonWord';
import { fieldsTotalText, needsPartRead, schemaSummaryText, sliceTwelve } from '@tapestry/explorerPart';
import { markThreads, schemaFieldThreads } from '@tapestry/threads';
import Loom from '../../skins/Loom';
import { Card } from './ds/Card';
import ExplorerTable from './ExplorerTable';
import FailurePanel from './FailurePanel';
import { FoldedNamed } from './FoldedCell';
import MarkCell from './MarkCell';
import MoreList from './MoreList';
import { usePanels } from './PanelsContext';
import Parts from './Parts';
import { Bars, Status } from './Reading';
import ScrollBox from './ScrollBox';
import Skeleton from './Skeleton';
import { FAILED, IN, READING, useReadAll, useReadOne } from './readAll';
import useMarks, { CHECKING } from './useMarks';
import { useTrailLinks } from './useTrail';

/**
 * The block above the tier line on a concept part's or tapestry's word page (P8 / B17; ADR
 * tapestry-explorer-connections/0007 Decision 3).
 *
 * The first thread is over an element that reads "Passes", the second over one that reads "Fails" (story
 * tapestry-explorer-finish #21; ADR tapestry-explorer-finish/0013).
 */

const PART = '/api/tapestry/graph/describe-part';
const ELEMENTS = '/api/tapestry/graph/list-elements';
const NOUN = { one: WORDS.W6[2], many: WORDS.X94[2], thing: FILLS.elementThing, things: FILLS.elementThings };

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);
const nameOf = (row) => row.name || valueText(row);
const countText = (n) => Number(n || 0).toLocaleString('en-US');
const plainText = (list) => list.map((p) => p.text).join('');

function NodeLinksList({ list, link, emptyText, capped = false }) {
  const { shown, more } = capped ? sliceTwelve(list) : { shown: Array.isArray(list) ? list : [], more: 0 };
  if (!shown.length) return <dd className="body-small">{emptyText || WORDS.X83}</dd>;
  return (
    <dd className="body-small explorer-part-list">
      {shown.map((item, i) => (
        <span key={item.tapestryKey || i}>
          {item.tapestryKey
            ? <Link {...link({ node: item.tapestryKey }, { name: item.name })} className="explorer-link">{named(item.name)}</Link>
            : named(item.name)}
        </span>
      ))}
      {more > 0 && <span>{fill(WORDS.X82, { n: countText(more) })}</span>}
    </dd>
  );
}

function SetElementsTable({ setKey, concept, onReadStatus }) {
  const { link } = useTrailLinks();
  const { folded } = usePanels();
  const conceptKey = concept && concept.tapestryKey;
  const conceptName = named(concept && concept.name);
  const read = useReadAll(ELEMENTS, { set: setKey, direct: 'true', sets: 'true', pov: 'everyone', limit: '200' }, 'elements', onReadStatus);
  const rows = useMemo(() => byName(read.rows), [read.rows]);
  // A value node shows its value, opens nothing and is never checked, as on the Elements tab (ADR
  // node-reduction-verdict/0002 Decision 8).
  const keys = useMemo(() => rows.filter((r) => valueText(r) === null).map((r) => r.tapestryKey), [rows]);
  const marks = useMarks(conceptKey, keys, onReadStatus);
  const [view, setView] = useState({ choice: 'all', sort: 'name', dir: 'asc', filter: '', types: [], page: 1 });

  const markOfKey = useMemo(() => {
    const out = new Map();
    if (!conceptKey) return out;
    for (const [k, entry] of marks.marks) {
      const check = entry && entry.element === true ? cellCheck(entry.checks, conceptKey) : null;
      if (check) out.set(k, check.outcome);
    }
    return out;
  }, [marks.marks, conceptKey]);

  const setItems = (row) => (Array.isArray(row.sets) ? row.sets : []).map((s) => ({
    name: s.name,
    linkProps: s.tapestryKey ? link({ node: s.tapestryKey }, { name: s.name }) : null,
  }));

  const checking = marks.state === CHECKING && keys.length > 0;
  const spec = useMemo(() => ({
    name: nameOf,
    choice: () => 'all',
    columns: {
      name: { kind: 'text', value: nameOf },
      sets: { kind: 'text', value: (r) => setItems(r).map((s) => s.name || WORDS.X84).join(', ') },
      marks: { kind: 'number', value: (r) => (checking ? null : markRank(markOfKey.get(r.tapestryKey))), waiting: checking },
    },
  }), [checking, markOfKey]);

  const columns = useMemo(() => [
    {
      key: 'name',
      term: WORDS.X102[0],
      width: '35%',
      cell: (row) => (opensNothing(row) ? nameOf(row) : (
        <Link {...link({ node: row.tapestryKey, ...(conceptKey ? { from: conceptKey } : {}) }, { name: nameOf(row) })} className="explorer-link">
          {nameOf(row) || <span className="caption">{WORDS.X84}</span>}
        </Link>
      )),
    },
    {
      key: 'sets',
      term: WORDS.X102[1],
      width: '25%',
      control: (row) => setItems(row).length > 2,
      cell: (row) => <MoreList items={setItems(row)} />,
      fold: (row) => <FoldedNamed term={WORDS.X102[1]}><MoreList items={setItems(row)} /></FoldedNamed>,
      foldLine: true,
    },
    {
      key: 'marks',
      term: plainText(parts(WORDS.X102[2], { concept: conceptName })),
      label: <Parts of={parts(WORDS.X102[2], { concept: conceptName })} />,
      width: '40%',
      foldLine: true,
      cell: (row) => (
        <MarkCell
          entry={marks.marks.get(row.tapestryKey) || null}
          answered={valueText(row) !== null || marks.marks.has(row.tapestryKey)}
          checking={checking}
          conceptKey={conceptKey}
        />
      ),
    },
  ], [conceptKey, conceptName, link, marks.marks, marks.state]);

  let body;
  if (read.state === FAILED) {
    body = <FailurePanel title={fill(WORDS.X43, { name: FILLS.elementThings })} onTryAgain={read.retry} />;
  } else if (read.state !== IN) {
    body = <Skeleton />;
  } else if (!rows.length) {
    body = <div className="explorer-nothing"><p className="body-small">{WORDS.X109}</p></div>;
  } else {
    body = (
      <ExplorerTable
        rows={rows}
        view={view}
        onView={setView}
        spec={spec}
        columns={columns}
        rowThreads={(shown) => markThreads(shown.map((r) => markOfKey.get(r.tapestryKey)))}
        folded={folded}
        filterLabel={WORDS.X79[2]}
        noun={NOUN}
        rowKey={(r) => r.tapestryKey}
        rowName={(r) => nameOf(r) || WORDS.X84}
        describe={() => null}
        address={setKey}
      />
    );
  }

  return (
    <Card className="explorer-table-card">
      <p className="explorer-table-head h4">{WORDS.X147[2]}</p>
      <Status caption={read.state === READING ? fill(WORDS.X85[3], { name: FILLS.elementThings }) : null} />
      {body}
    </Card>
  );
}

function SetBlock({ setKey, concept, data, onReadStatus }) {
  const { link } = useTrailLinks();
  const conceptName = named(concept && concept.name);
  const conceptKey = concept && concept.tapestryKey;
  const set = data.set || {};
  return (
    <>
      <Card className="explorer-mounted-card">
        <h2 className="h4">
          {conceptKey
            ? <Parts of={parts(WORDS.X146, { concept: conceptName }).map((p) => (p.bold ? { ...p, key: conceptKey } : p))} />
            : <Parts of={parts(WORDS.X146, { concept: conceptName })} />}
        </h2>
        <dl className="explorer-facts">
          <div className="explorer-fact">
            <dt className="caption">{WORDS.X147[0]}</dt>
            <NodeLinksList list={set.parents} link={link} emptyText={WORDS.X148} />
          </div>
          <div className="explorer-fact">
            <dt className="caption">{WORDS.X147[1]}</dt>
            <NodeLinksList list={set.children} link={link} emptyText={WORDS.X148} capped />
          </div>
        </dl>
      </Card>
      <SetElementsTable setKey={setKey} concept={concept} onReadStatus={onReadStatus} />
      {set.indirectCount > 0 && (
        <p className="body-small">{fill(WORDS.X149, { n: countText(set.indirectCount) })}</p>
      )}
    </>
  );
}

function PropertyBlock({ concept, data }) {
  const { link } = useTrailLinks();
  const conceptName = named(concept && concept.name);
  const conceptKey = concept && concept.tapestryKey;
  const prop = data.property || {};
  const tc = typeCell(prop.type, WORDS);
  const reqWords = requiredWords(prop.required, WORDS);
  const enums = Array.isArray(prop.enumerates) ? prop.enumerates : [];

  return (
    <Card className="explorer-mounted-card">
      <h2 className="h4">
        {conceptKey
          ? <Parts of={parts(WORDS.X146, { concept: conceptName }).map((p) => (p.bold ? { ...p, key: conceptKey } : p))} />
          : <Parts of={parts(WORDS.X146, { concept: conceptName })} />}
      </h2>
      <dl className="explorer-facts">
        <div className="explorer-fact">
          <dt className="caption">{WORDS.X150[0]}</dt>
          <dd className="mono">{prop.fieldName || WORDS.X83}</dd>
        </div>
        <div className="explorer-fact">
          <dt className="caption">{WORDS.X150[1]}</dt>
          <dd className="body-small">
            {tc.stored ? (
              <>
                {tc.text.slice(0, tc.text.lastIndexOf(tc.stored))}
                <code className="mono">{tc.stored}</code>
                {tc.text.slice(tc.text.lastIndexOf(tc.stored) + tc.stored.length)}
              </>
            ) : WORDS.X83}
          </dd>
        </div>
        <div className="explorer-fact">
          <dt className="caption">{WORDS.X150[2]}</dt>
          <dd className="body-small">{reqWords || WORDS.X83}</dd>
        </div>
        <div className="explorer-fact">
          <dt className="caption">{WORDS.X150[3]}</dt>
          <dd className="body-small">{prop.title || WORDS.X83}</dd>
        </div>
        <div className="explorer-fact">
          <dt className="caption">{WORDS.X150[4]}</dt>
          <dd className="body-small">{prop.description || WORDS.X83}</dd>
        </div>
        <div className="explorer-fact">
          <dt className="caption">{WORDS.X150[5]}</dt>
          <NodeLinksList list={prop.parents} link={link} emptyText={WORDS.X83} />
        </div>
        <div className="explorer-fact">
          <dt className="caption">{WORDS.X150[6]}</dt>
          <dd className="body-small explorer-part-values">
            {enums.length === 0 ? WORDS.X152 : enums.map((en, i) => {
              const src = en.concept || en.start;
              const srcName = named(src && src.name);
              const { shown, more } = sliceTwelve(en.elements);
              const restCount = Math.max(0, (en.totalElements || 0) - shown.length, more);
              return (
                <div key={`${en.start && en.start.tapestryKey}-${i}`} className="explorer-part-values">
                  {en.concept && (
                    <div>
                      <Link {...link({ concept: en.concept.tapestryKey }, { name: srcName })} className="explorer-link">{srcName}</Link>
                    </div>
                  )}
                  <p className="body-small">
                    <Parts of={parts(WORDS.RT1, { property: prop.fieldName || WORDS.X84, concept: srcName })} />
                  </p>
                  {en.concept && (
                    <div>
                      <Link {...link({ concept: en.concept.tapestryKey, tab: 'elements' }, { name: srcName })} className="explorer-link">{WORDS.X151}</Link>
                    </div>
                  )}
                  {shown.length > 0 && (
                    <p className="body-small">
                      {shown.map((el, j) => (
                        <span key={el.tapestryKey || j}>
                          {j > 0 ? ', ' : null}
                          <Link {...link({ node: el.tapestryKey, ...(en.concept ? { from: en.concept.tapestryKey } : {}) }, { name: el.name })} className="explorer-link">
                            {named(el.name)}
                          </Link>
                        </span>
                      ))}
                      {restCount > 0 ? ` ${fill(WORDS.X82, { n: countText(restCount) })}` : null}
                    </p>
                  )}
                  {en.relationship && (
                    <div>
                      <Link {...link({ relationship: en.relationship })} className="explorer-link">
                        <code className="mono">{en.relationship.type}</code>
                        {en.start ? ` from ${named(en.start.name)}` : null}
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}
          </dd>
        </div>
      </dl>
    </Card>
  );
}

function SchemaBlock({ concept, data }) {
  const { link } = useTrailLinks();
  const { folded } = usePanels();
  const conceptName = named(concept && concept.name);
  const conceptKey = concept && concept.tapestryKey;
  const schema = data.schema || {};
  const summary = schemaSummaryText(schema.summary, WORDS);
  const fields = Array.isArray(schema.fields) ? schema.fields : [];
  const enumerations = Array.isArray(schema.enumerations) ? schema.enumerations : [];

  return (
    <>
      <Card className="explorer-mounted-card">
        <h2 className="h4">
          {conceptKey
            ? <Parts of={parts(WORDS.X146, { concept: conceptName }).map((p) => (p.bold ? { ...p, key: conceptKey } : p))} />
            : <Parts of={parts(WORDS.X146, { concept: conceptName })} />}
        </h2>
        <dl className="explorer-facts">
          <div className="explorer-fact">
            <dt className="caption">{WORDS.X153[0]}</dt>
            <dd className="body-small">
              {conceptKey
                ? <Link {...link({ concept: conceptKey }, { name: conceptName })} className="explorer-link">{conceptName}</Link>
                : conceptName}
            </dd>
          </div>
        </dl>
        {summary && <p className="body-small">{summary}</p>}
        {conceptKey && (
          <p>
            <Link {...link({ concept: conceptKey, tab: 'elements' }, { name: conceptName })} className="explorer-link body-small">
              {fill(WORDS.X153[1], { n: countText(schema.elementsCount) })}
            </Link>
          </p>
        )}
        {enumerations.map((en, idx) => {
          const bName = named(en.sourceConcept && en.sourceConcept.name);
          const vals = Array.isArray(en.fixedValues) ? en.fixedValues : [];
          return (
            <div key={idx} className="explorer-part-values">
              <p className="body-small">
                <Parts of={parts(WORDS.RT2, { B: bName, A: conceptName })} />
              </p>
              <div className="explorer-enum-compare">
                <div>
                  <p className="body-small">{fill(WORDS.X155[0], { n: countText(vals.length) })}</p>
                  <p className="explorer-square-tags">
                    {vals.map((v) => <code key={v} className="explorer-square-tag mono">{v}</code>)}
                  </p>
                </div>
                <div>
                  <p className="body-small">
                    <Parts of={parts(WORDS.X155[1], { B: bName, m: countText(en.elementsCount) })} />
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </Card>
      <Card className="explorer-table-card">
        <p className="explorer-table-head h4">{WORDS.X153[2]}</p>
        {(() => {
          const drawn = schemaFieldThreads(fields);
          const role = (name) => (folded ? name : undefined);
          return (
        <ScrollBox label={WORDS.X153[2]} className={folded ? 'explorer-scroll explorer-scroll-folded explorer-woven' : 'explorer-scroll explorer-woven'}>
          <Loom rows=":scope > table > tbody > tr" {...drawn} tone={fields.map(() => 'white')} />
          <table role={role('table')} className={['explorer-table', folded && 'explorer-table-folded explorer-table-unsorted'].filter(Boolean).join(' ')}>
            <thead role={role('rowgroup')}>
              <tr role={role('row')}>
                {WORDS.X154.map((term) => <th key={term} scope="col" role={role('columnheader')} className="caption">{term}</th>)}
              </tr>
            </thead>
            <tbody role={role('rowgroup')}>
              {fields.map((f) => {
                const tc = typeCell(f.type, WORDS);
                const typeNode = tc.stored ? (
                  <>
                    {tc.text.slice(0, tc.text.lastIndexOf(tc.stored))}
                    <code className="mono">{tc.stored}</code>
                    {tc.text.slice(tc.text.lastIndexOf(tc.stored) + tc.stored.length)}
                  </>
                ) : WORDS.X83;
                const reqNode = requiredWords(f.required, WORDS) || WORDS.X83;
                const propNode = f.property && f.property.tapestryKey
                  ? <Link {...link({ node: f.property.tapestryKey, ...(conceptKey ? { from: conceptKey } : {}) }, { name: f.property.name })} className="explorer-link">{WORDS.X118[0]}</Link>
                  : WORDS.X118[1];
                return (
                  <tr key={f.name} role={role('row')}>
                    <th scope="row" role={role('rowheader')} className={folded ? 'mono explorer-name' : 'mono'}>{f.name}</th>
                    <td role={role('cell')} className={folded ? 'body-small explorer-one-line' : 'body-small'}>
                      {folded ? <FoldedNamed term={WORDS.X154[1]}>{typeNode}</FoldedNamed> : typeNode}
                    </td>
                    <td role={role('cell')} className={folded ? 'body-small explorer-one-line' : 'body-small'}>
                      {folded ? <FoldedNamed term={WORDS.X154[2]}>{reqNode}</FoldedNamed> : reqNode}
                    </td>
                    <td role={role('cell')} className={folded ? 'body-small explorer-one-line' : 'body-small'}>
                      {folded ? <FoldedNamed term={WORDS.X154[3]}>{propNode}</FoldedNamed> : propNode}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ScrollBox>
          );
        })()}
        <div className="explorer-foot">
          <p className="body-small explorer-total">{fieldsTotalText(fields.length, WORDS)}</p>
        </div>
      </Card>
    </>
  );
}

const GRAPH_SENT = { propertyTreeGraph: 'RT9', conceptGraph: 'RT10', coreNodesGraph: 'RT11' };

function GraphBlock({ role, nodeName, concept, data }) {
  const conceptName = named(concept && concept.name);
  const conceptKey = concept && concept.tapestryKey;
  const g = data.graph || {};
  const sentId = GRAPH_SENT[role];
  return (
    <Card className="explorer-mounted-card">
      <h2 className="h4">
        {conceptKey
          ? <Parts of={parts(WORDS.X146, { concept: conceptName }).map((p) => (p.bold ? { ...p, key: conceptKey } : p))} />
          : <Parts of={parts(WORDS.X146, { concept: conceptName })} />}
      </h2>
      {sentId && <p className="body-small"><Parts of={parts(WORDS[sentId], { node: named(nodeName), concept: conceptName })} /></p>}
      <p className="body-small">{fill(WORDS.X156, { n: countText(g.nodes), m: countText(g.relationships) })}</p>
    </Card>
  );
}

function FetchedPartBlock({ nodeKey, role, concept, nodeName, onReadStatus }) {
  const partRead = useReadOne(PART, { node: nodeKey, pov: 'everyone' }, (ans) => ans, onReadStatus);
  if (partRead.state === READING) {
    return (
      <Card className="explorer-mounted-card">
        <Status caption={fill(WORDS.X85[3], { name: FILLS.thisPart })} />
        <Bars />
      </Card>
    );
  }
  if (partRead.state === FAILED) {
    return <FailurePanel title={fill(WORDS.X43, { name: FILLS.thisPart })} onTryAgain={partRead.retry} />;
  }
  const ans = partRead.value;
  if (!ans) return null;
  if (role === 'superset' || role === 'set') return <SetBlock setKey={nodeKey} concept={concept} data={ans} onReadStatus={onReadStatus} />;
  if (role === 'primaryProperty' || role === 'property') return <PropertyBlock concept={concept} data={ans} />;
  if (role === 'jsonSchema') return <SchemaBlock concept={concept} data={ans} />;
  if (role === 'conceptGraph' || role === 'coreNodesGraph' || role === 'propertyTreeGraph') {
    return <GraphBlock role={role} nodeName={nodeName} concept={concept} data={ans} />;
  }
  return null;
}

export default function WordPartBlock({ nodeKey, data, onReadStatus }) {
  const { link } = useTrailLinks();
  const place = data && data.place;
  const role = place && place.as;
  const concept = place && place.concept;

  if (data && data.tapestry === true) {
    const nodeName = data.node && data.node.name;
    return (
      <p>
        <Link
          to={conceptsPath(nodeKey)}
          state={nodeName ? { names: { [nodeKey]: nodeName } } : undefined}
          className="explorer-text-control body-small"
        >
          {WORDS.X157}
        </Link>
      </p>
    );
  }
  if (role === 'conceptHeader' && concept && concept.tapestryKey) {
    const cname = named(concept.name);
    return (
      <p>
        <Link {...link({ concept: concept.tapestryKey }, { name: cname })} className="explorer-text-control body-small">
          <span><Parts of={parts(WORDS.X158, { concept: cname })} /></span>
        </Link>
      </p>
    );
  }
  if (role === 'properties' && concept) {
    const cname = named(concept.name);
    return (
      <Card className="explorer-mounted-card">
        <h2 className="h4">
          {concept.tapestryKey
            ? <Parts of={parts(WORDS.X146, { concept: cname }).map((p) => (p.bold ? { ...p, key: concept.tapestryKey } : p))} />
            : <Parts of={parts(WORDS.X146, { concept: cname })} />}
        </h2>
      </Card>
    );
  }
  if (!needsPartRead(role)) return null;
  return <FetchedPartBlock nodeKey={nodeKey} role={role} concept={concept} nodeName={data.node && data.node.name} onReadStatus={onReadStatus} />;
}
