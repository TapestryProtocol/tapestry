import { useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, SHOW_DETAILS } from '@tapestry/explorerWords';
import { linesOf, markOf, orderChecks, reasonsOf, sentenceOf } from '@tapestry/explorerWord';
import { markThreads } from '@tapestry/threads';
import Loom from '../../skins/Loom';
import { useTrailLinks } from './useTrail';
import { Card } from './ds/Card';
import FailurePanel from './FailurePanel';
import Mark from './Mark';
import { FAILED, IN } from './readAll';

/**
 * The card "Validation nodes" on a word's page (tapestry-explorer-read #5; ADR tapestry-explorer-read/0005 Decision 7;
 * design guide, Mark row). Its rows come from the page read, one for each JSON Schema node in B11's order; the marks
 * come from the check read, which the page sends and hands in as `check` ({ state, value, retry }), placed by each
 * row's JSON Schema node and its concept (orderChecks).
 *
 * A row: the JSON Schema node's name as a link to its own page, the mark, "seen from here" (X131) on the seen-from
 * concept's row, then the concept's name as semibold plain text, then each reason with its line once under the last
 * reason it serves. RS8 carries "Show details", which shows the check's own words in mono under it. While the marks
 * read, "Checking…" (X104) stands in each mark's place; a row whose check the answer does not hold reads "No mark"
 * (X39). A failed check read shows X36 with "Try again" in the list's place, and a word with no row reads X133.
 */

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);

/** A reason's words, parts as sentenceOf gives them: bold in strong, a slot in mono as code. */
export function Sentence({ of }) {
  return of.map((p, i) => {
    let words = p.mono ? <code className="mono">{p.text}</code> : p.text;
    if (p.bold) words = <strong>{words}</strong>;
    return <span key={i}>{words}</span>;
  });
}

export function Reason({ reason }) {
  const [open, setOpen] = useState(false);
  const details = reason.id === 'RS8' && typeof reason.details === 'string' && reason.details !== '' ? reason.details : null;
  return (
    <>
      <p className="body-small"><span><Sentence of={sentenceOf(reason, WORDS)} /></span></p>
      {details && (
        <div className="explorer-details">
          <button type="button" className="explorer-text-control body-small" aria-expanded={open} onClick={() => setOpen(!open)}>
            {SHOW_DETAILS}
          </button>
          {open && <p><code className="mono">{details}</code></p>}
        </div>
      )}
    </>
  );
}

export function Reasons({ check, answer }) {
  const reasons = reasonsOf(check, answer, WORDS);
  const lines = linesOf(reasons);
  return reasons.map((r, i) => (
    <div key={i} className="explorer-reason">
      <Reason reason={r} />
      {lines[i] && <p className="body-small"><Sentence of={sentenceOf({ id: lines[i], fills: {} }, WORDS)} /></p>}
    </div>
  ));
}

function Row({ node, conceptName, seen, answer, own, mark }) {
  const { link } = useTrailLinks();
  let place;
  if (!answer) place = <span className="body-small">{WORDS.X104[0]}</span>;
  else if (!mark) place = <span className="body-small">{WORDS.X39}</span>;
  else place = <Mark mark={mark} />;
  return (
    <li className="explorer-mark-row">
      <div className="explorer-mark-line">
        <Link {...link({ node: node.tapestryKey }, { name: node.name })} className="explorer-mark-link body-small">{named(node.name)}</Link>
        {place}
        {node.concept === seen && <span className="caption explorer-seen">{WORDS.X131}</span>}
      </div>
      <p className="body-small"><span className="explorer-name">{conceptName}</span></p>
      {mark && <Reasons check={own} answer={answer} />}
    </li>
  );
}

export default function ValidationNodes({ nodes, concepts, seen, check }) {
  let body;
  if (!nodes.length) {
    body = <p className="body-small">{WORDS.X133}</p>;
  } else if (check.state === FAILED) {
    body = <FailurePanel title={WORDS.X36} onTryAgain={check.retry} />;
  } else {
    const answer = check && check.state === IN ? check.value : null;
    const rows = nodes.map((node) => {
      const own = answer ? orderChecks([node], answer.checks)[0] : null;
      return { node, own, mark: own ? markOf(own) : null };
    });
    const drawn = markThreads(rows.map((r) => r.mark));
    body = (
      <div className="explorer-woven explorer-woven-list">
        <Loom rows=":scope > ul > li" {...drawn} tone={rows.map(() => 'white')} />
        <ul className="explorer-card-list explorer-mark-rows">
          {rows.map(({ node, own, mark }) => {
            const concept = concepts.find((c) => c.tapestryKey === node.concept);
            return <Row key={`${node.concept} ${node.tapestryKey}`} node={node} conceptName={named(concept && concept.name)} seen={seen} answer={answer} own={own} mark={mark} />;
          })}
        </ul>
      </div>
    );
  }
  return (
    <Card className="explorer-mounted-card">
      <div className="explorer-card-head">
        <h2 className="h4">{WORDS.X130[0]}</h2>
        <p className="body-small">{WORDS.X130[1]}</p>
      </div>
      {body}
    </Card>
  );
}
