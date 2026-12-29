import { useCallback, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useOutletContext } from 'react-router-dom';
import { conceptPath, nodePath, setsPath } from '@tapestry/explorerAddress';
import { canChange } from '@tapestry/explorerChange';
import { GRAPHICAL_WORDS as OWN, buildConceptGraph, layoutConceptGraph } from '@tapestry/explorerConceptGraph';
import { layoutShownAtoms, showWordAtoms } from '@tapestry/explorerWordAtoms';
import { WORDS, fill } from '@tapestry/explorerWords';
import { atomNote, atomRole, nameOf, previewOfAtom, previewOfAtomLine, proposedKinds, spokenName } from './AtomParts';
import ConceptAtomization from './ConceptAtomization';
import { usePanels } from './PanelsContext';
import PictureCard from './PictureCard';
import WholePicture, { WholeKey } from './WholePicture';
import { Button } from './ds/Button';
import { FAILED, IN, READING, useReadAll, useReadOne } from './readAll';
import { useTrailLinks } from './useTrail';
import useWorkspaceReads from './useWorkspaceReads';
import './explorer-graphical.css';

/**
 * A concept's tab "Graphical View" (story concept-graphical-view #1; ADR concept-graphical-view/0001): the concept drawn
 * whole. The header stands in the middle, its superset below with the sets and the elements under it, its JSON Schema node
 * at the left with the property tree beyond it. src/lib/explorerConceptGraph.js decides what stands where.
 *
 * It reads what the other tabs read, from everyone's point of view: the core nodes, the sets, their links, the elements
 * with their sets, the property nodes, and the superset's ENUMERATES. The core nodes, sets and properties come first and
 * draw together. The elements join when their last page is in. A failure of the elements, or of what the superset supplies,
 * leaves the rest drawn and says so.
 *
 * WholePicture draws it and holds a reader's drags and what is selected.
 *
 * An element's panel has the tab "Atomization" (story concept-graphical-view #2; ADR concept-graphical-view/0002). Its button
 * shows the element's Atoms in the concept's picture, or hides them, one element's at a time. They are drawn at the left of
 * the sets, and nothing of the concept moves. The view holds which element's are shown, so they stay while the reader goes on
 * to other nodes, and fills the tab through a portal, since the panel stands outside the page. ConceptAtomization reads them,
 * and can create them: that is the one thing written from here.
 */

const CORE = '/api/tapestry/graph/list-core-nodes';
const PROPERTIES = '/api/tapestry/graph/list-properties';
const NODE_RELS = '/api/tapestry/graph/list-node-relationships';

const count = (n) => Number(n).toLocaleString('en-US');
const some = (pair, n) => (n === 1 ? pair[1] : fill(pair[0], { n: count(n) }));
const pickOut = (data) => (data && data.out && Array.isArray(data.out.relationships) ? data.out : null);

function roleOf(kind, proposed) {
  if (kind === 'header') return WORDS.X183[0];
  if (kind === 'superset') return WORDS.X183[1];
  if (kind === 'schema' || kind === 'empty') return WORDS.X183[5];
  if (kind === 'property') return WORDS.X183[3];
  if (kind === 'set') return WORDS.X183[4];
  if (kind === 'concept') return OWN.headerElement;
  return atomRole(kind, proposed) || OWN.kinds[kind];
}

/** What the preview panel opens for a node: the kinds it already has, in the wide panel, with the node's Tapestry JSON. An
 *  element that is a word has its Atoms too: list-elements gives a `kind` to one that is none. */
function previewOf(n, concept, graph) {
  if (n.kind === 'atom' || n.kind === 'value') return { ...previewOfAtom(n), wide: true };
  const base = { key: n.key, name: nameOf(n), wide: true, json: true };
  if ((n.kind === 'element' || n.kind === 'concept') && !(n.row && n.row.kind)) base.atoms = true;
  if (n.kind === 'header' || n.kind === 'concept') return { kind: 'concept', ...base };
  if (n.kind === 'property' && !n.other) return { kind: 'property', ...base, conceptKey: concept.key, row: n.row };
  if ((n.kind === 'set' || n.kind === 'superset') && !n.other && n.row) {
    const inside = graph.edges.filter((e) => e.type === 'IS_A_SUPERSET_OF' && e.from === n.key).length;
    const cut = graph.kids.get(n.key) && graph.kids.get(n.key).more ? graph.nodes.find((x) => x.key === graph.kids.get(n.key).more).sets : 0;
    return { kind: 'set', ...base, conceptKey: concept.key, row: { ...n.row, setsInside: inside + cut } };
  }
  if (n.kind === 'element') return { kind: 'word', ...base, fromConceptKey: concept.key, fromConceptName: concept.name, row: n.row };
  return { kind: 'word', ...base, roleCaption: roleOf(n.kind) };
}

export default function ConceptGraphical() {
  const { concept } = useOutletContext();
  return <WholeConcept key={concept.key} />;
}

function WholeConcept() {
  const { concept, role, onReadStatus } = useOutletContext();
  const { search } = useLocation();
  const { tab } = useTrailLinks();
  const conceptName = concept.name || WORDS.X84;

  const core = useReadAll(CORE, { concept: concept.key, pov: 'everyone' }, 'coreNodes', onReadStatus);
  const properties = useReadAll(PROPERTIES, { concept: concept.key, pov: 'everyone', limit: '200' }, 'properties', onReadStatus);
  const { sets, elements, links } = useWorkspaceReads(concept.key, onReadStatus);
  const superset = core.state === IN ? core.rows.find((n) => n.role === 'superset') : null;
  const supplies = useReadOne(superset ? NODE_RELS : null, { node: superset ? superset.tapestryKey : '', types: 'ENUMERATES', limit: '200', pov: 'everyone' }, pickOut, onReadStatus);

  const needed = [core, properties, sets];
  const ready = needed.every((r) => r.state === IN) && links.state !== READING;
  const failed = needed.some((r) => r.state === FAILED);
  const elementRows = elements.state === IN ? elements.rows : null;
  const supplied = supplies.state === IN ? supplies.value : null;

  // The element whose Atoms are shown, { key, name }, graph describe-atoms' answer for it, and whether they are being made.
  const [shown, setShown] = useState(null);
  const [answer, setAnswer] = useState(null);
  const [busy, setBusy] = useState(false);
  const toggle = useRef(null);
  const { preview, tabSlot } = usePanels();
  const element = preview && preview.atoms ? preview : null;
  const isShown = !!shown && !!element && shown.key === element.key;
  const onToggle = () => {
    setShown(isShown ? null : { key: element.key, name: element.name });
    setAnswer(null);
  };

  const whole = useMemo(() => (ready ? buildConceptGraph({
    conceptKey: concept.key,
    conceptName: concept.name,
    coreNodes: core.rows,
    sets: sets.rows,
    links: links.rows,
    elements: elementRows,
    properties: properties.rows,
    supplies: supplied && supplied.relationships,
    suppliesTotal: supplied ? supplied.matched : 0,
  }) : null), [ready, concept.key, concept.name, core.rows, sets.rows, links.rows, elementRows, properties.rows, supplied]);
  const base = useMemo(() => (whole ? layoutConceptGraph(whole) : null), [whole]);
  const graph = useMemo(() => (whole && shown && answer ? showWordAtoms(whole, { word: shown, concept, answer, properties: properties.rows }) : whole), [whole, shown, concept, answer, properties.rows]);
  const layout = useMemo(() => (graph === whole ? base : layoutShownAtoms(graph, base)), [graph, whole, base]);

  const previewOfNode = useCallback((n) => previewOf(n, concept, graph), [concept, graph]);
  const previewOfLine = useCallback((e) => (e.tree === 'atoms'
    ? { ...previewOfAtomLine(e, graph, previewOfNode), wide: true }
    : { kind: 'relationship', name: e.type, relationship: { type: e.type, from: e.from, to: e.to }, wide: true }), [graph, previewOfNode]);

  const words = useMemo(() => {
    const names = new Map((graph ? graph.nodes : []).map((n) => [n.key, nameOf(n)]));
    return {
      note: atomNote,
      label: nameOf,
      name: (n) => spokenName(n, roleOf(n.kind, n.proposed)),
      more: (n) => {
        const said = n.links
          ? some(OWN.moreLinks, n.links)
          : [n.sets ? some(OWN.moreSets, n.sets) : null, n.elements ? some(OWN.moreElements, n.elements) : null].filter(Boolean).join(', ');
        const to = n.links
          ? nodePath(n.holder, concept.key, 'relationships')
          : setsPath(concept.key, { select: graph.supersets.includes(n.holder) ? [] : [n.holder] }, search);
        return { text: said, to, name: fill(OWN.moreIn, { more: said, name: names.get(n.holder) || conceptName }) };
      },
    };
  }, [graph, concept.key, conceptName, search]);

  const tableName = WORDS.X177[5];
  const tablePath = tab('relationships', concept.key) || conceptPath(concept.key, 'relationships');
  const totals = graph ? graph.totals : null;
  const proposed = graph ? proposedKinds(graph) : null;
  const title = fill(WORDS.L8, { name: conceptName });
  const again = () => needed.filter((r) => r.state === FAILED).forEach((r) => r.retry());

  return (
    <div className="explorer-whole">
      <PictureCard
        title={title}
        state={failed ? 'failed' : graph ? 'ready' : 'reading'}
        readingCaption={fill(WORDS.X189, { name: conceptName })}
        failedText={fill(WORDS.X45[0], { table: tableName })}
        openTableLabel={fill(WORDS.X45[1], { table: tableName })}
        tablePath={tablePath}
        onTryAgain={again}
        foot={graph && !failed ? (
          <div className="explorer-picture-foot">
            <p className="body-small">{OWN.help}</p>
            <WholeKey graph={graph} roleOf={(kind) => roleOf(kind, proposed.has(kind))} />
            <p className="body-small">
              {OWN.lines}
              {' '}
              <Link to={tablePath} className="explorer-picture-table-link">{fill(WORDS.X45[1], { table: tableName })}</Link>
            </p>
          </div>
        ) : null}
      >
        {graph && !failed && (
          <WholePicture
            title={title}
            graph={graph}
            layout={layout}
            words={words}
            previewOf={previewOfNode}
            previewOfLine={previewOfLine}
            reveal={shown ? { key: shown.key, rects: answer ? layout.reveal : null } : null}
            status={(
              <p role="status" className="body-small explorer-whole-count">
                {elements.state === READING ? OWN.readingElements : null}
                {elements.state === IN && totals.drawnElements < totals.elements ? fill(OWN.drawn, { m: count(totals.drawnElements), n: count(totals.elements) }) : null}
              </p>
            )}
            note={(elements.state === FAILED || supplies.state === FAILED) && (
              <div role="alert" className="explorer-whole-note body-small">
                <span>{elements.state === FAILED ? OWN.elementsFailed : OWN.suppliesFailed}</span>
                <Button variant="secondary" onClick={elements.state === FAILED ? elements.retry : supplies.retry}>{WORDS.X33}</Button>
              </div>
            )}
          />
        )}
      </PictureCard>
      {element && tabSlot && createPortal(
        <div><Button ref={toggle} type="button" variant="secondary" disabled={busy} onClick={onToggle}>{isShown ? OWN.hideAtoms : OWN.showAtoms}</Button></div>,
        tabSlot,
      )}
      {shown && (
        <ConceptAtomization
          key={shown.key}
          word={shown}
          concept={concept}
          may={canChange('owner-and-admins', role)}
          slot={isShown ? tabSlot : null}
          toggle={toggle}
          onAnswer={setAnswer}
          onBusy={setBusy}
          onReadStatus={onReadStatus}
        />
      )}
    </div>
  );
}
