import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { canChange } from '@tapestry/explorerChange';
import { WORDS, FILLS, SHOW_DETAILS, fill } from '@tapestry/explorerWords';
import { rowsOf } from '@tapestry/explorerReduction';
import { CreateAtoms, useCreateAtoms } from './CreateAtoms';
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
 * Advanced, "Node reduction" (node-reduction #1; ADR node-reduction/0001 Decisions 5 to 8; node-reduction-verdict #1; ADR
 * node-reduction-verdict/0001 Decision 6): whether a word can be reduced, and the checklist behind the answer, from one
 * read, graph check-reduction-readiness, sent when the tab opens and again on "Check again". The Explorer keeps no
 * verdict, and the tab changes one thing: it creates the word's Atoms, when asked twice.
 *
 * The card: the answer (X283), its largest text; the first row (X270); the heading X284 over six rows about the word's
 * own data; the heading X273, then one entry for each JSON Schema node, its name a link to its
 * page and its concept's name, over an ordered list of its six rows; X274 when there is none. A row is the word page's
 * mark (Mark.jsx), its label and, unless it passes, its reason in one line. A failing "This node fits it" folds its
 * check's reasons under "Show details", and "It fits its own JSON Schemas" folds each own check that doesn't pass
 * (Amendment 1, point 5). A row that names fields folds them, one to a line. Every fold is closed at first. rowsOf (src/lib/explorerReduction.js) gives the marks and the words.
 * "Check again" stands under the card, disabled while a read runs. A browser takes focus from a disabled button, so it is
 * given back once the answer is in, unless it is somewhere else by then, without scrolling away from the answer. Reading,
 * failure, not found and refusal are as on the other Advanced tabs.
 *
 * "Its Atoms" (story node-reduction-verdict #2; ADR node-reduction-verdict/0002 Decisions 8 and 9) stands under the
 * answer when the word has Atoms or can be reduced. With some, two results in rows of their own; with none, X297 and, for
 * the owner and an admin, "Create its Atoms…", its card and its refusals (CreateAtoms.jsx, which the word's "Graphical View"
 * uses too: ADR node-reduction-verdict/0004). Once they are made the tab reads again, and focus goes to the heading "Its
 * Atoms" when that is in (Amendment 1).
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
      if (!data || !data.word || !data.reducible || !data.data || !Array.isArray(data.schemas)) { setRead({ state: FAILED, value: null }); return; }
      setRead({ state: IN, value: data });
    })();
    return () => { live = false; };
  }, [nodeKey, run, onReadStatus]);
  const again = useCallback(() => setRun((n) => n + 1), []);
  return { ...read, again };
}

/** "Its Atoms": the two results, or X297 with the button, the card or the panel (CreateAtoms.jsx). */
function Atoms({ atoms, name, may, making }) {
  const { headingRef } = making;
  return (
    <>
      <h2 ref={headingRef} tabIndex={-1} className="h4"><Sentence of={atoms.heading} /></h2>
      {atoms.rows.length > 0
        ? <ol className="explorer-reduction-rows">{atoms.rows.map((row) => <Row key={row.id} row={row} />)}</ol>
        : <p className="body-small">{WORDS.X297}</p>}
      <CreateAtoms making={making} name={name} offered={!atoms.rows.length && may} />
    </>
  );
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

/** What a row folds under "Show details", or null: row 3 each own check that doesn't pass, row 4 its check when it fails, a row that names fields a line for each. */
function foldOf(row) {
  if (row.checks) {
    const checks = row.checks.filter((c) => c.outcome !== 'passes');
    return checks.length ? <ul className="explorer-card-list explorer-reduction-fold">{checks.map((c) => <OwnCheck key={`${c.concept.tapestryKey} ${c.schema.tapestryKey}`} check={c} />)}</ul> : null;
  }
  if (row.check && row.mark === 'fails') return <div className="explorer-reduction-fold"><Reasons check={row.check} answer={null} /></div>;
  if (!row.details || row.details.length === 0) return null;
  return <ul className="explorer-card-list explorer-reduction-fold explorer-reduction-fields">{row.details.map((line, i) => <li key={i} className="body-small"><Sentence of={line} /></li>)}</ul>;
}

function Row({ row, as: Tag = 'li' }) {
  const [open, setOpen] = useState(false);
  const fold = foldOf(row);
  return (
    <Tag className="explorer-reduction-row">
      <Mark mark={row.mark} />
      <span className="body-small explorer-reduction-label">{row.label}</span>
      {row.line && <p className="body-small explorer-reduction-under"><Sentence of={row.line} /></p>}
      {fold && (
        <div className="explorer-details explorer-reduction-under">
          <button type="button" className="explorer-text-control body-small" aria-expanded={open} onClick={() => setOpen(!open)}>
            {SHOW_DETAILS}
          </button>
          {open && fold}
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

function Checklist({ answer, name, may, making }) {
  const rows = rowsOf(answer, WORDS);
  return (
    <Card className="explorer-mounted-card explorer-reduction">
      <div className="explorer-reduction-verdict">
        <Mark mark={rows.verdict.mark} />
        <p className="h2"><Sentence of={rows.verdict.line} /></p>
      </div>
      {rows.atoms && <Atoms atoms={rows.atoms} name={name} may={may} making={making} />}
      <Row row={rows.word} as="div" />
      <h2 className="h4">{WORDS.X284}</h2>
      <ol className="explorer-reduction-rows">
        {rows.data.map((row) => <Row key={row.id} row={row} />)}
      </ol>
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

export default function NodeReductionTab({ nodeKey, title, role = null, onReadStatus }) {
  const read = useReadiness(nodeKey, onReadStatus);
  const known = read.value ? read.value.schemas.map((s) => s.concept) : [];
  const making = useCreateAtoms({ nodeKey, name: title, known, onReadStatus, again: read.again, answer: read.value });
  const sending = !!making.card && making.card.phase === 'sending';
  const againRef = useRef(null);
  const pressed = useRef(false);
  useEffect(() => {
    if (read.state !== IN || !pressed.current) return;
    pressed.current = false;
    const at = document.activeElement;
    if (againRef.current && (!at || at === document.body)) againRef.current.focus({ preventScroll: true });
  }, [read.state]);
  if (read.state === GONE) return <NoNode tapestryKey={nodeKey} heading={false} />;
  if (read.state === FAILED) return <FailurePanel title={fill(WORDS.X43, { name: FILLS.thisNode })} onTryAgain={read.again} />;
  return (
    <div className="explorer-reduction-tab explorer-node-reduction-tab">
      {read.state === IN
        ? <Checklist answer={read.value} name={title} may={canChange('owner-and-admins', role)} making={making} />
        : (
          <Card className="explorer-mounted-card">
            <Status caption={WORDS.X104[0]} />
            <Bars />
          </Card>
        )}
      <div>
        <Button ref={againRef} variant="secondary" disabled={read.state !== IN || sending} onClick={() => { pressed.current = true; making.drop(); read.again(); }}>{WORDS.X280}</Button>
      </div>
    </div>
  );
}
