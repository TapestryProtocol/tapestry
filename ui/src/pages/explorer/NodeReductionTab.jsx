import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, SHOW_DETAILS, fill } from '@tapestry/explorerWords';
import { rowsOf } from '@tapestry/explorerReduction';
import FailurePanel from './FailurePanel';
import Mark from './Mark';
import NoNode from './NoNode';
import { Bars, Status } from './Reading';
import { Reasons, Sentence } from './ValidationNodes';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import { FAILED, IN, READING, readAnswer } from './readAll';
import { useTrailLinks } from './useTrail';

/**
 * Advanced, "Node reduction" (node-reduction #1; ADR node-reduction/0001 Decisions 5 to 8): a word's readiness
 * checklist, from one read, graph check-reduction-readiness, sent when the tab opens and again on "Check again". The
 * Explorer only reads, and keeps no verdict.
 *
 * The card: the first row (X270), the heading X273, then one entry for each JSON Schema node, its name a link to its
 * page and its concept's name, over an ordered list of its six rows; X274 when there is none. A row is the word page's
 * mark (Mark.jsx), its label and, unless it passes, its reason in one line. A failing "This node fits it" folds its
 * check's reasons under "Show details", and "It fits its own JSON Schemas" folds each own check that doesn't pass
 * (Amendment 1, point 5), closed at first. rowsOf (src/lib/explorerReduction.js) gives the marks and the words.
 * "Check again" stands under the card, disabled while a read runs. Reading, failure, not found and refusal are as on
 * the other Advanced tabs.
 */

const READINESS = '/api/tapestry/graph/check-reduction-readiness';
const GONE = 'gone';

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);

function useReadiness(nodeKey, onReadStatus) {
  const [read, setRead] = useState({ state: READING, value: null });
  const [run, setRun] = useState(1);
  useEffect(() => {
    let live = true;
    setRead({ state: READING, value: null });
    (async () => {
      const { status, body } = await readAnswer(READINESS, { node: nodeKey, pov: 'everyone' });
      if (!live) return;
      if (status === 401 || status === 403) { onReadStatus(status); return; }
      if (status === 404 && body && body.code === 'unknown-node') { setRead({ state: GONE, value: null }); return; }
      const data = status === 200 && body && body.success === true ? body.data : null;
      if (!data || !data.word || !Array.isArray(data.schemas)) { setRead({ state: FAILED, value: null }); return; }
      setRead({ state: IN, value: data });
    })();
    return () => { live = false; };
  }, [nodeKey, run, onReadStatus]);
  const again = useCallback(() => setRun((n) => n + 1), []);
  return { ...read, again };
}

/** An own check that doesn't pass, in row 3's fold: its JSON Schema node as a link, its concept, and its reasons. */
function OwnCheck({ check }) {
  const { link } = useTrailLinks();
  return (
    <li className="explorer-reduction-own">
      <Link {...link({ node: check.schema.tapestryKey }, { name: check.schema.name })} className="body-small">{named(check.schema.name)}</Link>
      <p className="body-small"><span className="explorer-name">{named(check.concept.name)}</span></p>
      <Reasons check={check} answer={null} />
    </li>
  );
}

function Row({ row, as: Tag = 'li' }) {
  const [open, setOpen] = useState(false);
  // Row 3 folds each own check that doesn't pass; row 4 folds its check when it fails.
  const folded = row.checks ? row.checks.filter((c) => c.outcome !== 'passes') : row.check && row.mark === 'fails' ? [row.check] : [];
  return (
    <Tag className="explorer-reduction-row">
      <Mark mark={row.mark} />
      <span className="body-small explorer-reduction-label">{row.label}</span>
      {row.line && <p className="body-small explorer-reduction-under"><Sentence of={row.line} /></p>}
      {folded.length > 0 && (
        <div className="explorer-details explorer-reduction-under">
          <button type="button" className="explorer-text-control body-small" aria-expanded={open} onClick={() => setOpen(!open)}>
            {SHOW_DETAILS}
          </button>
          {open && (row.checks
            ? <ul className="explorer-card-list explorer-reduction-fold">{folded.map((c) => <OwnCheck key={`${c.concept.tapestryKey} ${c.schema.tapestryKey}`} check={c} />)}</ul>
            : <div className="explorer-reduction-fold"><Reasons check={row.check} answer={null} /></div>)}
        </div>
      )}
    </Tag>
  );
}

function Entry({ entry }) {
  const { link } = useTrailLinks();
  return (
    <li className="explorer-reduction-entry">
      <div className="explorer-reduction-schema">
        <Link {...link({ node: entry.tapestryKey }, { name: entry.name })} className="explorer-mark-link body-small">{named(entry.name)}</Link>
        <p className="body-small"><span className="explorer-name">{named(entry.concept && entry.concept.name)}</span></p>
      </div>
      <ol className="explorer-reduction-rows">
        {entry.rows.map((row) => <Row key={row.id} row={row} />)}
      </ol>
    </li>
  );
}

function Checklist({ answer }) {
  const rows = rowsOf(answer, WORDS);
  return (
    <Card className="explorer-mounted-card explorer-reduction">
      <Row row={rows.word} as="div" />
      <h2 className="h4">{fill(WORDS.X273, { n: rows.schemas.length })}</h2>
      {rows.schemas.length === 0
        ? <p className="body-small">{WORDS.X274}</p>
        : (
          <ul className="explorer-card-list explorer-reduction-entries">
            {rows.schemas.map((e) => <Entry key={`${e.concept.tapestryKey} ${e.tapestryKey}`} entry={e} />)}
          </ul>
        )}
    </Card>
  );
}

export default function NodeReductionTab({ nodeKey, onReadStatus }) {
  const read = useReadiness(nodeKey, onReadStatus);
  if (read.state === GONE) return <NoNode tapestryKey={nodeKey} heading={false} />;
  if (read.state === FAILED) return <FailurePanel title={fill(WORDS.X43, { name: FILLS.thisNode })} onTryAgain={read.again} />;
  return (
    <div className="explorer-reduction-tab">
      {read.state === IN
        ? <Checklist answer={read.value} />
        : (
          <Card className="explorer-mounted-card">
            <Status caption={WORDS.X104[0]} />
            <Bars />
          </Card>
        )}
      <div>
        <Button variant="secondary" disabled={read.state !== IN} onClick={read.again}>{WORDS.X280}</Button>
      </div>
    </div>
  );
}
