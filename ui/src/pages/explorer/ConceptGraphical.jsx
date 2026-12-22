import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useOutletContext } from 'react-router-dom';
import { conceptPath, nodePath, setsPath } from '@tapestry/explorerAddress';
import { GRAPHICAL_WORDS as OWN, buildConceptGraph, kindsDrawn, layoutConceptGraph } from '@tapestry/explorerConceptGraph';
import { WORDS, fill } from '@tapestry/explorerWords';
import ConceptGraphCanvas from './ConceptGraphCanvas';
import PictureCard from './PictureCard';
import { Button } from './ds/Button';
import { FAILED, IN, READING, useReadAll, useReadOne } from './readAll';
import { usePanels } from './PanelsContext';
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
 * A reader's drags live here, by tapestryKey, until "Put back" or the next visit. Nothing is written.
 */

const CORE = '/api/tapestry/graph/list-core-nodes';
const PROPERTIES = '/api/tapestry/graph/list-properties';
const NODE_RELS = '/api/tapestry/graph/list-node-relationships';
const ZOOM_STEP = 1.25;
const NONE = new Set();
const HOME = new Map();

const count = (n) => Number(n).toLocaleString('en-US');
const some = (pair, n) => (n === 1 ? pair[1] : fill(pair[0], { n: count(n) }));
const pickOut = (data) => (data && data.out && Array.isArray(data.out.relationships) ? data.out : null);
const nameOf = (n) => n.name || WORDS.X84;

function roleOf(kind) {
  if (kind === 'header') return WORDS.X183[0];
  if (kind === 'superset') return WORDS.X183[1];
  if (kind === 'schema' || kind === 'empty') return WORDS.X183[5];
  if (kind === 'property') return WORDS.X183[3];
  if (kind === 'set') return WORDS.X183[4];
  if (kind === 'concept') return OWN.headerElement;
  return OWN.kinds[kind];
}

/** What the preview panel opens for a node: the kinds it already has. */
function previewOf(n, concept, graph) {
  const base = { key: n.key, name: nameOf(n) };
  if (n.kind === 'header' || n.kind === 'concept') return { kind: 'concept', ...base };
  if (n.kind === 'property' && !n.other) return { kind: 'property', ...base, conceptKey: concept.key, row: n.row };
  if ((n.kind === 'set' || n.kind === 'superset') && !n.other && n.row) {
    const inside = graph.edges.filter((e) => e.type === 'IS_A_SUPERSET_OF' && e.from === n.key).length;
    const cut = graph.kids.get(n.key) && graph.kids.get(n.key).more ? graph.nodes.find((x) => x.key === graph.kids.get(n.key).more).sets : 0;
    return { kind: 'set', ...base, conceptKey: concept.key, row: { ...n.row, elementsDirect: n.row.elements, setsInside: inside + cut } };
  }
  if (n.kind === 'element') return { kind: 'word', ...base, fromConceptKey: concept.key, fromConceptName: concept.name, row: n.row };
  return { kind: 'word', ...base, roleCaption: roleOf(n.kind) };
}

function Key({ graph }) {
  const types = [...new Set(graph.edges.map((e) => e.type))];
  return (
    <div className="explorer-whole-key">
      <h3 className="body-small">{OWN.key}</h3>
      <ul>
        {kindsDrawn(graph).map((k) => (
          <li key={k} className="body-small">
            <span aria-hidden="true" className="explorer-whole-sample"><span className="explorer-whole-shape" data-shape-of={k} /></span>
            {roleOf(k)}
          </li>
        ))}
      </ul>
      <h3 className="body-small">{WORDS.L9}</h3>
      <ul>
        {types.map((t) => (
          <li key={t} className="mono" data-type={t}>
            <svg aria-hidden="true" width="28" height="8" viewBox="0 0 28 8"><path className="explorer-whole-stroke" d="M 1 4 L 20 4" /><path className="explorer-whole-head" d="M 27 4 L 20 0.5 L 20 7.5 Z" /></svg>
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ConceptGraphical() {
  const { concept } = useOutletContext();
  return <WholeConcept key={concept.key} />;
}

function WholeConcept() {
  const { concept, onReadStatus } = useOutletContext();
  const { search } = useLocation();
  const { tab } = useTrailLinks();
  const { preview, openPreview, closePreview } = usePanels();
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

  const graph = useMemo(() => (ready ? buildConceptGraph({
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
  const layout = useMemo(() => (graph ? layoutConceptGraph(graph) : null), [graph]);

  const [moved, setMoved] = useState(HOME);
  const places = useMemo(() => {
    if (!layout) return null;
    if (!moved.size) return layout.places;
    const out = new Map(layout.places);
    for (const [k, p] of moved) if (out.has(k)) out.set(k, p);
    return out;
  }, [layout, moved]);
  const onMove = useCallback((key, p) => setMoved((m) => new Map(m).set(key, p)), []);

  // What is selected: a node's key or a line's id. Closing the preview panel ends it.
  const [picked, setPicked] = useState(null);
  const selected = preview ? picked : null;
  const select = useCallback((next, target) => {
    if (selected && next.id === selected.id) { setPicked(null); closePreview(); return; }
    setPicked(next);
    openPreview(target);
  }, [selected, openPreview, closePreview]);
  const onSelectNode = useCallback((key) => {
    const n = graph.nodes.find((x) => x.key === key);
    select({ id: key, node: key }, previewOf(n, concept, graph));
  }, [graph, concept, select]);
  const onSelectLine = useCallback((id) => {
    const e = graph.edges.find((x) => x.id === id);
    select({ id, line: id }, { kind: 'relationship', name: e.type, relationship: { type: e.type, from: e.from, to: e.to } });
  }, [graph, select]);
  const lit = useMemo(() => {
    if (!graph || !selected) return NONE;
    return new Set(graph.edges.filter((e) => (selected.line ? e.id === selected.line : e.from === selected.node || e.to === selected.node)).map((e) => e.id));
  }, [graph, selected]);

  const controls = useRef(null);
  const onControls = useCallback((c) => { controls.current = c; }, []);
  const zoom = (by) => controls.current && controls.current.zoom(by);

  const words = useMemo(() => {
    const names = new Map((graph ? graph.nodes : []).map((n) => [n.key, nameOf(n)]));
    return {
      label: (n) => nameOf(n),
      name: (n) => fill(OWN.named, { name: nameOf(n), role: roleOf(n.kind) }),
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
            <Key graph={graph} />
            <p className="body-small">
              {OWN.lines}
              {' '}
              <Link to={tablePath} className="explorer-picture-table-link">{fill(WORDS.X45[1], { table: tableName })}</Link>
            </p>
          </div>
        ) : null}
      >
        {graph && !failed && (
          <>
            <div className="explorer-whole-bar">
              <div className="explorer-picture-controls">
                <button type="button" className="explorer-text-control body-small" onClick={() => zoom(ZOOM_STEP)}>{WORDS.X180[0]}</button>
                <button type="button" className="explorer-text-control body-small" onClick={() => zoom(1 / ZOOM_STEP)}>{WORDS.X180[1]}</button>
                <button type="button" className="explorer-text-control body-small" onClick={() => controls.current && controls.current.fit()}>{WORDS.X180[2]}</button>
                <button type="button" className="explorer-text-control body-small" disabled={moved.size === 0} onClick={() => setMoved(HOME)}>{OWN.putBack}</button>
              </div>
              <p role="status" className="body-small explorer-whole-count">
                {elements.state === READING ? OWN.readingElements : null}
                {elements.state === IN && totals.drawnElements < totals.elements ? fill(OWN.drawn, { m: count(totals.drawnElements), n: count(totals.elements) }) : null}
              </p>
            </div>
            {(elements.state === FAILED || supplies.state === FAILED) && (
              <div role="alert" className="explorer-whole-note body-small">
                <span>{elements.state === FAILED ? OWN.elementsFailed : OWN.suppliesFailed}</span>
                <Button variant="secondary" onClick={elements.state === FAILED ? elements.retry : supplies.retry}>{WORDS.X33}</Button>
              </div>
            )}
            <ConceptGraphCanvas
              regionLabel={title}
              graph={graph}
              layout={layout}
              places={places}
              words={words}
              selected={selected ? selected.node || null : null}
              lit={lit}
              onControls={onControls}
              onSelectNode={onSelectNode}
              onSelectLine={onSelectLine}
              onMove={onMove}
            />
          </>
        )}
      </PictureCard>
    </div>
  );
}
