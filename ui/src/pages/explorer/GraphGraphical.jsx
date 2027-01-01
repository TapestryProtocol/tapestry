import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FILLS, WORDS, fill } from '@tapestry/explorerWords';
import { conceptPreview, countWords, foldHubs, linePreview, ownPreview } from '@tapestry/explorerHeadersPicture';
import {
  INTEGRATION_WORDS as OWN,
  buildIntegrationGraph,
  integrationLinePoints,
  layoutIntegrationGraph,
} from '@tapestry/explorerIntegrationGraph';
import GraphFailurePanel from './GraphFailurePanel';
import PictureCard from './PictureCard';
import { ThreadSample } from './PictureThread';
import WholePicture from './WholePicture';
import { FAILED, IN, READING } from './readAll';
import useIntegrationRead from './useIntegrationRead';
import './explorer-graphical.css';

/**
 * A graph's picture "Graphical View" (story graph-graphical-view #1; ADR graph-graphical-view/0001 Decision 5): its concept
 * headers, with vertical integrations running down and horizontal ones left to right. It reads what "Concept headers only"
 * reads, folds what that picture folds, and opens the same previews in the wide panel. src/lib/explorerIntegrationGraph.js decides what
 * stands where, and WholePicture draws it and holds a reader's drags and what is selected. Nothing is written.
 *
 * The arrangement is worked out once, when the answer comes, and takes about half a second for 92 concepts. Hiding a kind
 * of line and drawing the folded ones change only which lines show.
 */
const KINDS = WORDS.X251;
const wayOf = (l) => `${l.type} ${l.from} ${l.to}`;

/** The words over the strip of concepts with no line of their own, as "Concept headers only" says them. */
function captionsOf({ strip }, folds) {
  if (!strip) return [];
  if (!folds.drawn.length && !folds.counts.length) return [{ ...strip, text: WORDS.X261 }];
  const said = strip.n === 1 ? WORDS.X259[1] : fill(WORDS.X259[0], { n: strip.n.toLocaleString('en-US') });
  return [{ ...strip, text: said }, ...(folds.counts.length ? [{ ...strip, y: strip.y + 34, text: WORDS.X260, small: true }] : [])];
}

function KindSample() {
  return <svg aria-hidden="true" width="34" height="10" viewBox="0 0 34 10"><path className="explorer-whole-stroke" d="M 2 5 L 25 5" /><path className="explorer-whole-head" d="M 33 5 L 25 1 L 25 9 Z" /></svg>;
}

export default function GraphGraphical({ scope, graphKey, graphName, tablePath, onReadStatus, onGraphFailure }) {
  const { read, graphFail } = useIntegrationRead({ graphKey, onReadStatus, onGraphFailure });
  const [hidden, setHidden] = useState([]);
  const [everyLine, setEveryLine] = useState(false);

  // What is drawn: null until the answer is in, and for a graph with no concept.
  const data = read.state === IN && read.value && read.value.concepts.length ? read.value : null;
  const made = useMemo(() => {
    if (!data) return null;
    const concepts = data.concepts.map((c) => ({ ...c, name: c.name || WORDS.X84 }));
    const names = new Map(concepts.map((c) => [c.tapestryKey, c.name]));
    const nameOf = (key) => names.get(key) || WORDS.X84;
    const folds = foldHubs(concepts, data.lines);
    const graph = buildIntegrationGraph({ concepts, lines: data.lines, folds });
    const layout = layoutIntegrationGraph(graph);
    return { concepts, nameOf, folds, graph, layout: { ...layout, captions: captionsOf(layout, folds) } };
  }, [data]);

  const graph = useMemo(() => made && {
    ...made.graph,
    edges: made.graph.edges.filter((e) => !hidden.includes(e.type)).map((e) => (everyLine && e.folded.length ? { ...e, folded: [] } : e)),
  }, [made, hidden, everyLine]);

  const words = useMemo(() => {
    if (!made) return null;
    const counted = new Map(made.graph.nodes.map((n) => [n.key, made.folds.counts
      .filter((c) => c.concept === n.key).map((c) => countWords(c, made.nameOf, WORDS, fill).words).join(', ')]));
    return {
      label: (n) => n.name,
      note: (n) => counted.get(n.key),
      name: (n) => [n.name, counted.get(n.key)].filter(Boolean).join(', '),
      line: (e) => OWN.kinds[e.type],
    };
  }, [made]);

  // The wide panel, with a concept's Tapestry JSON, as a concept's own "Graphical View" asks for. A line has no JSON.
  const previewOf = useCallback((n) => ({ ...conceptPreview(n.key, made.concepts, made.folds, made.nameOf, WORDS, fill), wide: true, json: true }), [made]);
  const previewOfLine = useCallback((e) => ({
    ...(e.from === e.to
      ? ownPreview(made.folds.own.find((o) => o.type === e.type && o.concept === e.from), made.nameOf, WORDS, fill)
      : linePreview(data.lines.find((l) => wayOf(l) === wayOf(e)), made.nameOf, WORDS, fill)),
    wide: true,
  }), [made, data]);

  if (graphFail && !onGraphFailure) return <GraphFailurePanel failure={graphFail} onTryAgain={read.retry} />;

  let state = 'ready';
  if (read.state === READING) state = 'reading';
  else if (read.state === FAILED) state = 'failed';
  else if (!made) state = 'empty';

  const tableName = WORDS.X172[0];
  const openTable = fill(WORDS.X45[1], { table: tableName });
  const toggle = (type) => setHidden((now) => (now.includes(type) ? now.filter((t) => t !== type) : [...now, type]));

  return (
    <PictureCard
      className="explorer-graph-picture explorer-whole"
      state={state}
      readingCaption={fill(WORDS.X189, { name: graphName })}
      failedText={WORDS.X262}
      openTableLabel={openTable}
      tablePath={tablePath}
      onTryAgain={read.retry}
      emptyTitle={scope === 'tapestry' ? WORDS.X190 : WORDS.L16.title}
      emptyBody={scope === 'tapestry' ? null : fill(WORDS.L16.body, { graph: FILLS.graph })}
    >
      {state === 'ready' && (
        <WholePicture
          title={fill(WORDS.L8, { name: graphName })}
          graph={graph}
          layout={made.layout}
          linePoints={integrationLinePoints}
          words={words}
          previewOf={previewOf}
          previewOfLine={previewOfLine}
          outlined
          threadType="SUBSUMES"
          legend={(
            <>
              <div role="group" aria-label={OWN.key} className="explorer-whole-kinds explorer-several">
                {KINDS.map((type) => (
                  <button key={type} type="button" className="explorer-choice body-small" data-type={type} aria-pressed={!hidden.includes(type)} onClick={() => toggle(type)}>
                    <KindSample />
                    {OWN.kinds[type]}
                  </button>
                ))}
                {made.folds.counts.length > 0 && (
                  <button type="button" className="explorer-choice body-small" aria-pressed={everyLine} onClick={() => setEveryLine((now) => !now)}>{OWN.drawFolded}</button>
                )}
              </div>
              <p className="explorer-picture-legend-item body-small"><ThreadSample />{WORDS.X305}</p>
            </>
          )}
        >
          <p className="body-small">{OWN.help}</p>
          <p className="body-small">
            {fill(WORDS.X263, { table: tableName })}
            {' '}
            <Link to={tablePath} className="explorer-picture-table-link">{openTable}</Link>
          </p>
        </WholePicture>
      )}
    </PictureCard>
  );
}
