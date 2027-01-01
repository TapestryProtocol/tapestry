import { useCallback, useMemo } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { setsPath } from '@tapestry/explorerAddress';
import { canChange } from '@tapestry/explorerChange';
import { GRAPHICAL_WORDS as OWN } from '@tapestry/explorerConceptGraph';
import { WORDS, fill } from '@tapestry/explorerWords';
import { buildWordAtoms, layoutWordAtoms, nodeKeyOf } from '@tapestry/explorerWordAtoms';
import { ATOMS_API, AtomLines, CreateFromPicture, atomNote, atomRole, nameOf, pickAtoms, previewOfAtom, previewOfAtomLine, proposedKinds, spokenName, useClosesWhenMade } from './AtomParts';
import { useCreateAtoms } from './CreateAtoms';
import PictureCard from './PictureCard';
import WholePicture, { WholeKey } from './WholePicture';
import { FAILED, IN, useReadAll, useReadOne } from './readAll';
import { useTrailLinks } from './useTrail';
import './explorer-graphical.css';

/**
 * A word's tab "Graphical View" (story node-reduction-verdict #3; ADR node-reduction-verdict/0003 Decision 5): the word's
 * Atoms, made or proposed, beside the property tree of the one concept it is seen from. src/lib/explorerWordAtoms.js
 * decides what stands where and what the lines over it say. AtomParts.jsx has what is said of an Atom here and on a concept's
 * view, where one of its elements can show its Atoms too (ADR concept-graphical-view/0002).
 *
 * Three reads, from everyone's point of view: graph describe-atoms, which holds every concept of the word, and the
 * concept's core nodes and properties. "Seen from" sends the last two again. The first goes again when the word is read
 * again, as after an edit, with the picture kept until the answer comes.
 *
 * It changes one thing (story node-reduction-verdict #5; ADR node-reduction-verdict/0004 Decision 2): the owner or an admin
 * can create the Atoms of a word that can be reduced and has none, with "Node reduction"'s button and card
 * (CreateAtoms.jsx). They are made for all of the word's concepts, so the card says so when there are several (AT14). The
 * card is held here, above the one concept drawn, so choosing another keeps it. The word read again closes it, since its
 * counts were the word's before (Amendment 1). Once they are made the whole word is read again, for the head's
 * "Delete {name}…" too, and a preview of an Atom or a value that was still proposed closes.
 */

const CORE = '/api/tapestry/graph/list-core-nodes';
const PROPERTIES = '/api/tapestry/graph/list-properties';

const ROLES = {
  header: WORDS.X183[0], superset: WORDS.X183[1], schema: WORDS.X183[5], empty: WORDS.X183[5], primary: OWN.kinds.primary,
  property: WORDS.X183[3], set: WORDS.X183[4], element: WORDS.X169[0],
};
const roleOf = (kind, proposed) => atomRole(kind, proposed) || ROLES[kind];

export default function WordGraphical() {
  const { nodeKey, data, seen, version, role, refreshWord, onReadStatus } = useOutletContext();
  const atoms = useReadOne(ATOMS_API, { node: nodeKey, pov: 'everyone' }, pickAtoms, onReadStatus, { again: version });
  const making = useCreateAtoms({ nodeKey, name: nameOf(data.node), known: atoms.value ? atoms.value.concepts : [], onReadStatus, again: refreshWord, answer: atoms.value, reading: version });
  useClosesWhenMade(making);
  const concept = data.concepts.find((c) => c.tapestryKey === seen);
  if (!concept) return null;
  return <SeenFrom key={seen} concept={{ key: seen, name: concept.name }} word={{ key: nodeKey, name: data.node.name }} atoms={atoms} making={making} may={canChange('owner-and-admins', role)} onReadStatus={onReadStatus} />;
}

function SeenFrom({ concept, word, atoms, making, may, onReadStatus }) {
  const { nodeTab } = useTrailLinks();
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
    if (n.kind === 'atom' || n.kind === 'value') return previewOfAtom(n);
    const base = { key: nodeKeyOf(n), name: nameOf(n) };
    if (n.kind === 'header') return { kind: 'concept', ...base };
    if (n.kind === 'property') return { kind: 'property', ...base, conceptKey, row: n.row };
    if (n.word) return { kind: 'word', ...base, fromConceptKey: conceptKey, fromConceptName: conceptName };
    return { kind: 'word', ...base, roleCaption: roleOf(n.kind) };
  }, [conceptKey, conceptName]);
  const previewOfLine = useCallback((e) => previewOfAtomLine(e, graph, previewOf), [graph, previewOf]);

  const words = useMemo(() => ({
    note: atomNote,
    label: nameOf,
    name: (n) => spokenName(n, roleOf(n.kind, n.proposed)),
    // More sets on the way than the view draws.
    more: (n) => {
      const said = n.sets === 1 ? OWN.moreSets[1] : fill(OWN.moreSets[0], { n: n.sets });
      const holder = graph.nodes.find((x) => x.key === n.holder);
      return { text: said, to: setsPath(conceptKey, { select: graph.supersets.includes(n.holder) ? [] : [n.holder] }, ''), name: fill(OWN.moreIn, { more: said, name: nameOf(holder) }) };
    },
  }), [graph, conceptKey]);

  const name = wordName || WORDS.X84;
  const title = fill(WORDS.L8, { name });
  const tableName = WORDS.X126[1];
  const tablePath = nodeTab('relationships', wordKey, conceptKey);
  const proposed = graph ? proposedKinds(graph) : null;

  return (
    <div className="explorer-whole">
      <PictureCard
        title={title}
        titleRef={making.headingRef}
        state={failed ? 'failed' : ready ? 'ready' : 'reading'}
        readingCaption={fill(WORDS.X189, { name })}
        failedText={fill(WORDS.X45[0], { table: tableName })}
        openTableLabel={fill(WORDS.X45[1], { table: tableName })}
        tablePath={tablePath}
        onTryAgain={() => reads.filter((r) => r.state === FAILED).forEach((r) => r.retry())}
      >
        {ready && (
          <>
            <AtomLines answer={answer} word={word} concept={concept} look="explorer-whole-lines-said" />
            <div className="explorer-whole-create">
              <CreateFromPicture making={making} answer={answer} word={word} concept={concept} may={may} />
            </div>
            <WholePicture
              title={title}
              graph={graph}
              layout={layout}
              words={words}
              previewOf={previewOf}
              previewOfLine={previewOfLine}
              legend={<WholeKey graph={graph} roleOf={(kind) => roleOf(kind, proposed.has(kind))} />}
            >
              <p className="body-small">{OWN.help}</p>
              <p className="body-small">
                {OWN.lines}
                {' '}
                <Link to={tablePath} className="explorer-picture-table-link">{fill(WORDS.X45[1], { table: tableName })}</Link>
              </p>
            </WholePicture>
          </>
        )}
      </PictureCard>
    </div>
  );
}
