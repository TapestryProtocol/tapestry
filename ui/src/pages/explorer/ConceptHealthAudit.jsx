import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { WORDS, FILLS, SHOW_DETAILS, fill } from '@tapestry/explorerWords';
import { healthOf } from '@tapestry/explorerConceptHealth';
import { markThreads } from '@tapestry/threads';
import Loom from '../../skins/Loom';
import FailurePanel from './FailurePanel';
import Mark from './Mark';
import { Bars, Status } from './Reading';
import { Sentence } from './ValidationNodes';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import { FAILED, IN, READING, readAnswer } from './readAll';
import { useTrailLinks } from './useTrail';

/**
 * A concept's tab "Health Audit" (story concept-health-audit #1; ADR concept-health-audit/0001 Decisions 4 to 6): whether
 * the concept is put together properly, from one read, graph check-concept, sent when the tab opens and again on "Check
 * again". It names the concept by its tapestryKey. The tab only reads, and keeps no result.
 *
 * The card, in the Node reduction tab's look: the answer with its mark (HA12), its largest text; how many checks aren't
 * built (HA13); then six rows (HA14). A row is a mark, its label and its entries: a concept with more than one JSON Schema
 * node has one for each, under a link to it. An entry draws its sentences, its links, and what it folds under "Show
 * details", closed at first. A check not built has no mark. healthOf (src/lib/explorerConceptHealth.js) gives all of it.
 *
 * While the read runs, no answer and no mark shows. "Check again" is disabled meanwhile. A browser takes focus from a
 * disabled button, so it is given back once the answer is in, unless it is somewhere else by then. A failed read shows the
 * failure panel, with "Try again". A 401 or a 403 goes to the gate.
 */

const CHECK = '/api/tapestry/graph/check-concept';
const CHECKS = ['answer', 'concept', 'coreNodes', 'orphans', 'propertyTree'];

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);

function useHealth(conceptKey, onReadStatus) {
  const [read, setRead] = useState({ state: READING, value: null });
  const [run, setRun] = useState(1);
  useEffect(() => {
    let live = true;
    setRead({ state: READING, value: null });
    (async () => {
      const { status, body } = await readAnswer(CHECK, { concept: conceptKey, pov: 'everyone' });
      if (!live) return;
      if (status === 401 || status === 403) { onReadStatus(status); return; }
      const data = status === 200 && body && body.success === true ? body.data : null;
      setRead(data && CHECKS.every((k) => data[k]) ? { state: IN, value: data } : { state: FAILED, value: null });
    })();
    return () => { live = false; };
  }, [conceptKey, run, onReadStatus]);
  const again = useCallback(() => setRun((n) => n + 1), []);
  return { ...read, again };
}

function Details({ details }) {
  const [open, setOpen] = useState(false);
  const { link } = useTrailLinks();
  return (
    <div className="explorer-details">
      <button type="button" className="explorer-text-control body-small" aria-expanded={open} onClick={() => setOpen(!open)}>{SHOW_DETAILS}</button>
      {open && (
        <ul className="explorer-card-list explorer-reduction-fold explorer-reduction-fields">
          {details.map(({ line, node }, i) => (
            <li key={node || i} className="body-small">
              {node ? <Link {...link({ node }, { name: line.map((p) => p.text).join('') })} className="explorer-link"><Sentence of={line} /></Link> : <Sentence of={line} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Entry({ entry, conceptKey }) {
  const { link, tab, advanced } = useTrailLinks();
  const { schema, lines, links, details } = entry;
  return (
    <div className="explorer-health-entry">
      {schema && <Link {...link({ node: schema.tapestryKey }, { name: schema.name })} className="explorer-link body-small">{named(schema.name)}</Link>}
      {lines.map((line, i) => <p key={i} className="body-small"><Sentence of={line} /></p>)}
      {links.length > 0 && (
        <p className="explorer-health-links body-small">
          {links.map((l) => <Link key={l.words} to={l.tab ? tab(l.tab, conceptKey) : advanced(l.stored, null, 'stored')} className="explorer-link">{l.words}</Link>)}
        </p>
      )}
      {details.length > 0 && <Details details={details} />}
    </div>
  );
}

function Checks({ answer, conceptKey }) {
  const { verdict, more, rows } = healthOf(answer, WORDS);
  return (
    <Card className="explorer-mounted-card explorer-reduction">
      <div className="explorer-reduction-verdict">
        <Mark mark={verdict.mark} />
        <h2 className="h2"><Sentence of={verdict.line} /></h2>
        <p className="body-small"><Sentence of={more} /></p>
      </div>
      <div className="explorer-woven explorer-woven-list">
        <Loom rows=":scope > ol > li" {...markThreads(rows.map((row) => row.mark))} tone={rows.map(() => 'white')} />
        <ol className="explorer-reduction-rows explorer-health-rows">
          {rows.map((row) => (
            <li key={row.id} className="explorer-reduction-row">
              {row.mark && <Mark mark={row.mark} />}
              <h3 className="body-small explorer-reduction-label">{row.label}</h3>
              <div className={row.mark ? 'explorer-reduction-under explorer-health-entries' : 'explorer-health-entries'}>
                {row.entries.map((entry, i) => <Entry key={entry.schema ? entry.schema.tapestryKey : i} entry={entry} conceptKey={conceptKey} />)}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </Card>
  );
}

export default function ConceptHealthAudit() {
  const { concept, onReadStatus } = useOutletContext();
  const read = useHealth(concept.key, onReadStatus);
  const againRef = useRef(null);
  const pressed = useRef(false);
  useEffect(() => {
    if (read.state !== IN || !pressed.current) return;
    pressed.current = false;
    const at = document.activeElement;
    if (againRef.current && (!at || at === document.body)) againRef.current.focus({ preventScroll: true });
  }, [read.state]);
  if (read.state === FAILED) return <FailurePanel title={fill(WORDS.X43, { name: FILLS.thisConcept })} onTryAgain={read.again} />;
  return (
    <div className="explorer-reduction-tab">
      {read.state === IN
        ? <Checks answer={read.value} conceptKey={concept.key} />
        : (
          <Card className="explorer-mounted-card">
            <Status caption={WORDS.X104[0]} />
            <Bars />
          </Card>
        )}
      <div>
        <Button ref={againRef} variant="secondary" disabled={read.state !== IN} onClick={() => { pressed.current = true; read.again(); }}>{WORDS.X280}</Button>
      </div>
    </div>
  );
}
