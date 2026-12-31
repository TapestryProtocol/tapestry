import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { countWords, namesLine, underLines, byName } from '@tapestry/explorerConcept';
import { Card } from './ds/Card';
import FailurePanel from './FailurePanel';
import Parts from './Parts';
import Split from './Split';
import { useTrailLinks } from './useTrail';
import { Bars, Status } from './Reading';
import { FAILED, IN, useReadAll, useReadOne } from './readAll';

/**
 * A concept's "Overview" (tapestry-explorer-read #3; ADR tapestry-explorer-read/0003 Decisions 6 and 10): the rows
 * "Names" and "Description" from the page read, the three counts, and the cards "Under which concepts" and "Tapestries
 * that list this concept". Its three reads start side by side once the page read has answered, and each "Try again"
 * repeats its own read alone.
 *
 * "{n} sets", "{n} properties" and "{n} elements" link to their tabs (ADR tapestry-explorer-read/0004 Decision 4).
 * Under "Under which concepts" each bold name of another concept opens its Overview, and so does each bold "word" of
 * X97, through the placement answer's `word` (the story's Q3; review round 1). The set names there and the
 * tapestry names stand as plain text until queue story 12. Each of those two cards keeps its status region right after
 * its title in every state (review round 2); while the card reads, the region holds the caption X85 over three still
 * bars (design guide, Mounted card). The description clamps at six lines with "Show all" (X70),
 * measured before it paints, as the table's descriptions are. The quiet link "Open the concept header as a word" (X99)
 * stands last, after the cards, and opens the concept header's word page (ADR tapestry-explorer-read/0005 Decision 6;
 * design guide B6).
 *
 * The first two cards are the page's facts and stand beside the rest, or under it where there is no room (Split.jsx; ADR
 * tapestry-explorer-finish/0010 Decision 5).
 */

const LIST = '/api/tapestry/graph/list-concepts';
const TAPESTRIES = '/api/tapestry/graph/list-tapestries';
const COUNTED = ['sets', 'properties', 'elements'];
const LINKED = { sets: 'sets', properties: 'properties', elements: 'elements' };

const overflows = (node) => !!node && node.scrollHeight > node.clientHeight;
const rowOf = (data) => (Array.isArray(data.concepts) && data.concepts[0] ? data.concepts[0] : null);

function Description({ text }) {
  const [full, setFull] = useState(false);
  const [long, setLong] = useState(false);
  const box = useRef(null);
  useLayoutEffect(() => {
    if (full) return undefined;
    const node = box.current;
    setLong(overflows(node));
    if (!node || typeof ResizeObserver !== 'function') return undefined;
    const watch = new ResizeObserver(() => setLong(overflows(node)));
    watch.observe(node);
    return () => watch.disconnect();
  }, [full, text]);
  return (
    <>
      <span ref={box} className={full ? 'explorer-description' : 'explorer-description explorer-clamp-six'}>{text}</span>
      {(long || full) && (
        <button type="button" className="explorer-text-control explorer-show-all body-small" aria-expanded={full} onClick={() => setFull(!full)}>
          {full ? WORDS.X70[1] : WORDS.X70[0]}
        </button>
      )}
    </>
  );
}

function Counts({ conceptKey, read }) {
  const { tab } = useTrailLinks();
  if (read.state === IN) {
    return (
      <ul className="explorer-counts">
        {COUNTED.map((k) => {
          const words = countWords(k, read.value[k], WORDS);
          return (
            <li key={k} className="body-small">
              {LINKED[k] ? <Link to={tab(LINKED[k], conceptKey)} className="explorer-link">{words}</Link> : words}
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <ul className="explorer-counts">
      {COUNTED.map((k) => (
        <li key={k} className="body-small">
          {read.state === FAILED ? <span>{WORDS.X40[0]}</span> : <span className="explorer-bar explorer-bar-count" aria-hidden="true" />}
        </li>
      ))}
    </ul>
  );
}

function NoSupersetOverview({ concept }) {
  const { link } = useTrailLinks();
  const names = namesLine(concept.names, WORDS) || concept.name;
  const description = typeof concept.description === 'string' && concept.description !== '' ? concept.description : null;
  const facts = (
    <Card className="explorer-mounted-card">
      <dl className="explorer-facts">
        <div className="explorer-fact">
          <dt className="caption">{WORDS.X93[0]}</dt>
          <dd className="body-small">{names || WORDS.X83}</dd>
        </div>
        <div className="explorer-fact">
          <dt className="caption">{WORDS.X93[2]}</dt>
          <dd className="body-small explorer-description-box">
            {description ? <Description text={description} /> : WORDS.X83}
          </dd>
        </div>
      </dl>
      <ul className="explorer-counts">
        {COUNTED.map((k) => (
          <li key={k} className="body-small">{countWords(k, 0, WORDS)}</li>
        ))}
      </ul>
    </Card>
  );
  return (
    <Split className="explorer-overview" facts={facts}>
      <p>
        <Link {...link({ node: concept.key }, { name: concept.name })} className="explorer-text-control body-small">{WORDS.X242}</Link>
      </p>
    </Split>
  );
}

export default function ConceptOverview() {
  const { concept, onReadStatus, onCounts } = useOutletContext();
  if (concept && concept.hasSuperset === false) return <NoSupersetOverview concept={concept} />;
  return <FullConceptOverview concept={concept} onReadStatus={onReadStatus} onCounts={onCounts} />;
}

function FullConceptOverview({ concept, onReadStatus, onCounts }) {
  const { link } = useTrailLinks();
  const key = concept.key;
  const counts = useReadOne(LIST, { concept: key, counts: 'true', pov: 'everyone' }, (data) => {
    const row = rowOf(data);
    return row && row.counts ? row.counts : null;
  }, onReadStatus);
  // The tabs of the three things counted here show the same numbers, with no read of their own.
  useEffect(() => {
    if (counts.state !== IN) return;
    const { elements, sets, properties } = counts.value;
    onCounts({ elements, sets, properties });
  }, [counts.state, counts.value, onCounts]);
  const placement = useReadOne(LIST, { concept: key, placement: 'true', pov: 'everyone' }, (data) => {
    const row = rowOf(data);
    return row && row.placement ? { placement: row.placement, word: typeof data.word === 'string' ? data.word : null } : null;
  }, onReadStatus);
  const tapestries = useReadAll(TAPESTRIES, { lists: key, pov: 'everyone', limit: '200' }, 'tapestries', onReadStatus);

  const names = namesLine(concept.names, WORDS);
  const description = typeof concept.description === 'string' && concept.description !== '' ? concept.description : null;

  let under;
  if (placement.state === IN) {
    under = underLines(placement.value.placement, concept.name, WORDS, placement.value.word).map((line, i) => <p key={i} className="body-small"><Parts of={line} /></p>);
  } else if (placement.state === FAILED) {
    under = <FailurePanel title={fill(WORDS.X43, { name: FILLS.under })} onTryAgain={placement.retry} />;
  } else {
    under = <Bars />;
  }

  let lists;
  if (tapestries.state === IN && tapestries.rows.length) {
    lists = (
      <ul className="explorer-card-list">
        {byName(tapestries.rows).map((t) => (
          <li key={t.tapestryKey} className="body-small">
            <Link {...link({ node: t.tapestryKey }, { name: t.name })} className="explorer-link">{t.name || WORDS.X84}</Link>
          </li>
        ))}
      </ul>
    );
  } else if (tapestries.state === IN) {
    lists = <p className="body-small">{WORDS.X98[1]}</p>;
  } else if (tapestries.state === FAILED) {
    lists = <FailurePanel title={fill(WORDS.X43, { name: FILLS.tapestries })} onTryAgain={tapestries.retry} />;
  } else {
    lists = <Bars />;
  }

  const reading = (read) => read.state !== IN && read.state !== FAILED;

  const facts = (
    <>
      <Card className="explorer-mounted-card">
        {(names || description) && (
          <dl className="explorer-facts">
            {names && (
              <div className="explorer-fact">
                <dt className="caption">{WORDS.X93[0]}</dt>
                <dd className="body-small">{names}</dd>
              </div>
            )}
            {description && (
              <div className="explorer-fact">
                <dt className="caption">{WORDS.X93[2]}</dt>
                <dd className="body-small explorer-description-box"><Description text={description} /></dd>
              </div>
            )}
          </dl>
        )}
        {counts.state === FAILED && <FailurePanel strip title={fill(WORDS.X43, { name: FILLS.counts })} onTryAgain={counts.retry} />}
        <Counts conceptKey={key} read={counts} />
      </Card>
      <Card className="explorer-mounted-card">
        <h2 className="h4">{WORDS.X95}</h2>
        <Status caption={reading(placement) ? fill(WORDS.X85[3], { name: FILLS.under }) : null} />
        {under}
      </Card>
    </>
  );

  return (
    <Split className="explorer-overview" facts={facts}>
      <Card className="explorer-mounted-card">
        <h2 className="h4">{WORDS.X98[0]}</h2>
        <Status caption={reading(tapestries) ? fill(WORDS.X85[3], { name: FILLS.tapestries }) : null} />
        {lists}
      </Card>
      <p>
        <Link {...link({ node: key }, { name: concept.name })} className="explorer-text-control body-small">{WORDS.X99}</Link>
      </p>
    </Split>
  );
}
