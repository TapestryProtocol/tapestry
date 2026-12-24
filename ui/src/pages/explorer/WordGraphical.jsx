import { Fragment, useCallback, useMemo } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ADVANCED_TABS, setsPath } from '@tapestry/explorerAddress';
import { GRAPHICAL_WORDS as OWN } from '@tapestry/explorerConceptGraph';
import { WORDS, fill, parts } from '@tapestry/explorerWords';
import { atomLines, buildWordAtoms, layoutWordAtoms, nodeKeyOf } from '@tapestry/explorerWordAtoms';
import Parts from './Parts';
import PictureCard from './PictureCard';
import WholePicture, { WholeKey } from './WholePicture';
import { FAILED, IN, useReadAll, useReadOne } from './readAll';
import { useTrailLinks } from './useTrail';
import './explorer-graphical.css';

/**
 * A word's tab "Graphical View" (story node-reduction-verdict #3; ADR node-reduction-verdict/0003 Decision 5): the word's
 * Atoms, made or proposed, beside the property tree of the one concept it is seen from. src/lib/explorerWordAtoms.js
 * decides what stands where and what the lines over it say.
 *
 * Three reads, from everyone's point of view: graph describe-atoms, which holds every concept of the word, and the
 * concept's core nodes and properties. "Seen from" sends the last two again. The first goes again when the word is read
 * again, as after an edit, with the picture kept until the answer comes. Nothing is written.
 */

const ATOMS = '/api/tapestry/graph/describe-atoms';
const CORE = '/api/tapestry/graph/list-core-nodes';
const PROPERTIES = '/api/tapestry/graph/list-properties';
const REDUCTION = ADVANCED_TABS[2];
// The reasons graph describe-atoms gives, in the order of AT7's words.
const WHY = ['not-filled', 'rebuilt', 'list', 'no-value', 'no-atom', 'no-property'];
const CUT = 80;

const pickOut = (data) => (data && Array.isArray(data.concepts) ? data : null);
const nameOf = (n) => n.name || WORDS.X84;
/** A value's text where it stands for a name: its start. The preview panel and the tooltip hold all of it. */
const cut = (text) => (text.length > CUT ? `${text.slice(0, CUT).trimEnd()}…` : text);

const ROLES = {
  header: WORDS.X183[0], superset: WORDS.X183[1], schema: WORDS.X183[5], empty: WORDS.X183[5], primary: OWN.kinds.primary,
  property: WORDS.X183[3], set: WORDS.X183[4], element: WORDS.X169[0], place: WORDS.AT7[4],
};
const roleOf = (kind, proposed) => {
  if (kind === 'atom') return proposed ? WORDS.AT10[0] : WORDS.X169[6];
  if (kind === 'value') return proposed ? WORDS.AT10[1] : WORDS.X169[7];
  return ROLES[kind];
};

export default function WordGraphical() {
  const { nodeKey, data, seen, version, onReadStatus } = useOutletContext();
  const atoms = useReadOne(ATOMS, { node: nodeKey, pov: 'everyone' }, pickOut, onReadStatus, { again: version });
  const concept = data.concepts.find((c) => c.tapestryKey === seen);
  if (!concept) return null;
  return <SeenFrom key={seen} concept={{ key: seen, name: concept.name }} word={{ key: nodeKey, name: data.node.name }} atoms={atoms} onReadStatus={onReadStatus} />;
}

function SeenFrom({ concept, word, atoms, onReadStatus }) {
  const { nodeTab, advanced } = useTrailLinks();
  const { key: conceptKey, name: conceptName } = concept;
  const { key: wordKey, name: wordName } = word;
  const core = useReadAll(CORE, { concept: conceptKey, pov: 'everyone' }, 'coreNodes', onReadStatus);
  const properties = useReadAll(PROPERTIES, { concept: conceptKey, pov: 'everyone', limit: '200' }, 'properties', onReadStatus);
  const reads = [atoms, core, properties];
  const failed = reads.some((r) => r.state === FAILED);
  const ready = reads.every((r) => r.state === IN);
  const answer = atoms.value;

  const graph = useMemo(() => (ready ? buildWordAtoms({
    word: { key: wordKey, name: wordName },
    concept: { key: conceptKey, name: conceptName },
    answer,
    coreNodes: core.rows,
    properties: properties.rows,
  }) : null), [ready, wordKey, wordName, conceptKey, conceptName, answer, core.rows, properties.rows]);
  const layout = useMemo(() => (graph ? layoutWordAtoms(graph) : null), [graph]);

  const previewOf = useCallback((n) => {
    const key = nodeKeyOf(n);
    const role = roleOf(n.kind, n.proposed);
    if (n.kind === 'atom' || n.kind === 'value') {
      return { kind: `word-${n.kind}`, key, name: n.kind === 'value' ? cut(n.value) : nameOf(n), roleCaption: role, field: n.path || null, value: n.value, opens: key !== null };
    }
    const base = { key, name: nameOf(n) };
    if (n.kind === 'header') return { kind: 'concept', ...base };
    if (n.kind === 'property') return { kind: 'property', ...base, conceptKey, row: n.row };
    if (n.word) return { kind: 'word', ...base, fromConceptKey: conceptKey, fromConceptName: conceptName };
    return { kind: 'word', ...base, roleCaption: role };
  }, [conceptKey, conceptName]);
  // A line the graph doesn't hold yet, and one to a value whose key is its text, have no page to read: the Atom says it all.
  const previewOfLine = useCallback((e) => {
    const [from, to] = [e.from, e.to].map((k) => graph.nodes.find((n) => n.key === k));
    const [a, b] = [nodeKeyOf(from), nodeKeyOf(to)];
    if (e.proposed || a === null || b === null) return previewOf(from.kind === 'atom' ? from : to);
    return { kind: 'relationship', name: e.type, relationship: { type: e.type, from: a, to: b } };
  }, [graph, previewOf]);

  const words = useMemo(() => {
    const note = (n) => (n.kind === 'place' ? WORDS.AT7[WHY.indexOf(n.why)] : n.differs ? WORDS.AT8 : null);
    return {
      note,
      label: nameOf,
      name: (n) => fill(OWN.named, { name: n.kind === 'value' ? cut(n.value) : nameOf(n), role: [note(n), roleOf(n.kind, n.proposed)].filter(Boolean).join(', ') }),
      // More sets on the way than the view draws.
      more: (n) => {
        const said = n.sets === 1 ? OWN.moreSets[1] : fill(OWN.moreSets[0], { n: n.sets });
        const holder = graph.nodes.find((x) => x.key === n.holder);
        return { text: said, to: setsPath(conceptKey, { select: graph.supersets.includes(n.holder) ? [] : [n.holder] }, ''), name: fill(OWN.moreIn, { more: said, name: nameOf(holder) }) };
      },
    };
  }, [graph, conceptKey]);

  const name = wordName || WORDS.X84;
  const title = fill(WORDS.L8, { name });
  const tableName = WORDS.X126[1];
  const tablePath = nodeTab('relationships', wordKey, conceptKey);
  const lines = graph ? atomLines(answer, conceptKey, WORDS) : [];
  const link = lines.map((l) => l.reduction).lastIndexOf(true);
  const drawnKeys = graph ? new Set(graph.nodes.filter((n) => n.proposed).map((n) => n.kind)) : null;

  return (
    <div className="explorer-whole">
      <PictureCard
        title={title}
        state={failed ? 'failed' : ready ? 'ready' : 'reading'}
        readingCaption={fill(WORDS.X189, { name })}
        failedText={fill(WORDS.X45[0], { table: tableName })}
        openTableLabel={fill(WORDS.X45[1], { table: tableName })}
        tablePath={tablePath}
        onTryAgain={() => reads.filter((r) => r.state === FAILED).forEach((r) => r.retry())}
        foot={ready ? (
          <div className="explorer-picture-foot">
            <p className="body-small">{OWN.help}</p>
            <WholeKey graph={graph} roleOf={(kind) => roleOf(kind, drawnKeys.has(kind))} />
            <p className="body-small">
              {OWN.lines}
              {' '}
              <Link to={tablePath} className="explorer-picture-table-link">{fill(WORDS.X45[1], { table: tableName })}</Link>
            </p>
          </div>
        ) : null}
      >
        {ready && (
          <>
            {lines.length > 0 && (
              <p className="body-small explorer-whole-lines-said">
                {lines.map((l, i) => (
                  <Fragment key={l.text}>
                    {i ? ' ' : null}
                    <Parts of={parts(l.text, l.values)} />
                    {i === link ? <>{' '}<Link to={advanced(wordKey, conceptKey, REDUCTION)} className="explorer-picture-table-link">{WORDS.X198[2]}</Link></> : null}
                  </Fragment>
                ))}
              </p>
            )}
            <WholePicture title={title} graph={graph} layout={layout} words={words} previewOf={previewOf} previewOfLine={previewOfLine} />
          </>
        )}
      </PictureCard>
    </div>
  );
}
