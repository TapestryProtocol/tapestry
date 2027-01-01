import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { WORDS, FILLS, fill, parts } from '@tapestry/explorerWords';
import { endLabel, ownPropertyRows, recordOutcome, relationshipOutcome, sentenceFor } from '@tapestry/explorerRelationship';
import { isGraphFailure } from '@tapestry/explorerFailure';
import { Card } from './ds/Card';
import FailurePanel from './FailurePanel';
import GraphFailurePanel from './GraphFailurePanel';
import KindLine from './KindLine';
import NotFound from './NotFound';
import PageColumns from './PageColumns';
import PageLine from './PageLine';
import Parts from './Parts';
import { Bars } from './Reading';
import TypeName from './TypeName';
import { failureOf, readAnswer } from './readAll';
import { useTrailLinks } from './useTrail';

/**
 * /explorer/relationship/{type}/{from}/{to}: a relationship's page (tapestry-explorer-connections #7; ADR
 * tapestry-explorer-connections/0003). Reads `describe-relationship` first, then `find-relationship-record`
 * independently once the page lands, rendering K20, optional RT1-RT12 rule sentence, the Relationship card (plus
 * optional record row), and an optional Values of its own card when the edge carries properties.
 */

const DESCRIBE = '/api/tapestry/graph/describe-relationship';
const RECORD = '/api/tapestry/graph/find-relationship-record';

function EndLink({ node, link }) {
  const label = endLabel(node);
  if (label.text === null) {
    return <Link {...link({ node: node.tapestryKey }, { name: null })} className="explorer-link">{WORDS.X84}</Link>;
  }
  if (label.workedOut) {
    return (
      <>
        <Link {...link({ node: node.tapestryKey }, { name: null })} className="explorer-link">{label.text}</Link>
        {' '}
        <span className="caption explorer-muted">({WORDS.X84})</span>
      </>
    );
  }
  return <Link {...link({ node: node.tapestryKey }, { name: node.name })} className="explorer-link">{label.text}</Link>;
}

function PropValue({ value }) {
  if (!value) return <span className="explorer-not-set">{WORDS.X83}</span>;
  if (value.items) {
    return <ul className="explorer-field-items">{value.items.map((item, i) => <li key={i}><PropValue value={item} /></li>)}</ul>;
  }
  if (value.json !== undefined) return <code className="mono">{value.json}</code>;
  return value.text;
}

export default function RelationshipPage() {
  const { type, from, to } = useParams();
  return <OneRelationship key={`${type}/${from}/${to}`} type={type} from={from} to={to} />;
}

function OneRelationship({ type, from, to }) {
  const { onReadStatus } = useOutletContext();
  const { here, link } = useTrailLinks();
  const [page, setPage] = useState({ outcome: 'reading', data: null });
  const [run, setRun] = useState(1);
  const [rec, setRec] = useState({ outcome: 'idle', record: null });
  const [recRun, setRecRun] = useState(1);

  const retryPage = useCallback(() => {
    setPage({ outcome: 'reading', data: null });
    setRun((n) => n + 1);
  }, []);

  const retryRecord = useCallback(() => {
    setRec({ outcome: 'reading', record: null });
    setRecRun((n) => n + 1);
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const { status, body, error } = await readAnswer(DESCRIBE, { type, from, to, pov: 'everyone' });
      if (!live) return;
      const outcome = relationshipOutcome(status, body);
      if (outcome === 'refused') {
        onReadStatus(status);
        setPage({ outcome: 'refused', data: null, failure: null });
        return;
      }
      const failure = outcome === 'failed' ? failureOf(status, body, error) : null;
      setPage({ outcome, data: outcome === 'in' ? body.data : null, failure });
    })();
    return () => { live = false; };
  }, [type, from, to, run, onReadStatus]);

  useEffect(() => {
    if (page.outcome === 'not-found') {
      here({ key: `rel:${type}:${from}:${to}`, gone: true });
    } else if (page.outcome === 'in') {
      const d = page.data;
      here({ key: d.from.tapestryKey, name: d.from.name, place: d.from.place === undefined ? null : d.from.place });
    }
  }, [here, type, from, to, page]);

  useEffect(() => {
    if (page.outcome !== 'in') return undefined;
    let live = true;
    setRec({ outcome: 'reading', record: null });
    (async () => {
      const { status, body } = await readAnswer(RECORD, { type, from, to, pov: 'everyone' });
      if (!live) return;
      const outcome = recordOutcome(status, body);
      if (outcome === 'refused') {
        onReadStatus(status);
        setRec({ outcome: 'refused', record: null });
        return;
      }
      setRec({ outcome, record: outcome === 'in' ? body.data.record : null });
    })();
    return () => { live = false; };
  }, [page.outcome, type, from, to, recRun, onReadStatus]);

  if (page.outcome === 'refused') return null;

  let earlyBody = null;
  if (page.outcome === 'not-found') {
    earlyBody = <NotFound title={WORDS.X49} />;
  } else if (page.outcome === 'failed') {
    earlyBody = isGraphFailure(page.failure)
      ? <GraphFailurePanel failure={page.failure} onTryAgain={retryPage} />
      : <FailurePanel pageTitle title={fill(WORDS.X43, { name: FILLS.thisRelationship })} onTryAgain={retryPage} />;
  } else if (page.outcome === 'reading') {
    earlyBody = (
      <>
        <span className="explorer-bar explorer-bar-long" aria-hidden="true" />
        <Card className="explorer-mounted-card"><Bars /></Card>
      </>
    );
  }

  if (earlyBody) {
    return (
      <div className="explorer-phone-page" data-explorer-phone="">
        <PageLine />
        <div role="status" className="explorer-status">
          {page.outcome === 'reading' ? <h1 className="body-small">{fill(WORDS.X85[3], { name: FILLS.thisRelationship })}</h1> : null}
        </div>
        {earlyBody}
      </div>
    );
  }

  const data = page.data;
  const sentence = sentenceFor(data, WORDS);
  const propRows = ownPropertyRows(data.properties);
  const showRecordRow = rec.outcome === 'reading' || rec.outcome === 'failed' || (rec.outcome === 'in' && !!rec.record);

  let recordCell = null;
  if (rec.outcome === 'reading') {
    recordCell = <span className="explorer-bar explorer-bar-record" aria-hidden="true" />;
  } else if (rec.outcome === 'in' && rec.record) {
    const recName = typeof rec.record.name === 'string' && rec.record.name !== '' ? rec.record.name : WORDS.X84;
    recordCell = <Link {...link({ node: rec.record.tapestryKey }, { name: rec.record.name })} className="explorer-link">{recName}</Link>;
  } else if (rec.outcome === 'failed') {
    recordCell = <span className="body-small">{WORDS.X40[1]}</span>;
  }

  const head = (
    <div className="explorer-head">
      <h1 className="h2 mono explorer-rel-title"><TypeName type={data.type} /></h1>
      <KindLine kind={WORDS.K20.kind} />
      {sentence && (
        <p className="body-small explorer-sentence">
          <Parts of={parts(WORDS[sentence.id], sentence.fills)} />
        </p>
      )}
    </div>
  );

  return (
    <PageColumns head={head} title={data.type} phone>
      <Card className="explorer-card explorer-mounted-card explorer-rel-card" style={{ border: '0' }}>
        <h2 className="h3 explorer-card-title">{WORDS.X159[0]}</h2>
        <dl className="explorer-rel-dl">
          <div className="explorer-rel-row">
            <dt className="body-small explorer-rel-dt">{WORDS.X159[1]}</dt>
            <dd className="body-small explorer-rel-dd"><code className="mono"><TypeName type={data.type} /></code></dd>
          </div>
          <div className="explorer-rel-row">
            <dt className="body-small explorer-rel-dt">{WORDS.X159[2]}</dt>
            <dd className="body-small explorer-rel-dd"><EndLink node={data.from} link={link} /></dd>
          </div>
          <div className="explorer-rel-row">
            <dt className="body-small explorer-rel-dt">{WORDS.X159[3]}</dt>
            <dd className="body-small explorer-rel-dd"><EndLink node={data.to} link={link} /></dd>
          </div>
          {showRecordRow && (
            <div className="explorer-rel-row">
              <dt className="body-small explorer-rel-dt">{WORDS.X161}</dt>
              <dd className="body-small explorer-rel-dd">{recordCell}</dd>
            </div>
          )}
        </dl>
        {rec.outcome === 'failed' && (
          <FailurePanel strip title={fill(WORDS.X43, { name: FILLS.relationshipRecord })} onTryAgain={retryRecord} />
        )}
      </Card>

      {propRows.length > 0 && (
        <Card className="explorer-card explorer-mounted-card explorer-rel-props" style={{ border: '0' }}>
          <h2 className="h3 explorer-card-title">{WORDS.X160}</h2>
          <table className="explorer-field-list">
            <tbody>
              {propRows.map((row) => (
                <tr key={row.key}>
                  <th scope="row" className="mono">{row.key}</th>
                  <td className="body-small"><PropValue value={row.value} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </PageColumns>
  );
}
