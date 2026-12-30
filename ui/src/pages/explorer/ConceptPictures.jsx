import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { WORDS, fill, parts } from '@tapestry/explorerWords';
import { CONCEPT_PICTURES, conceptPath, conceptPicturePath, pictureViewOf } from '@tapestry/explorerAddress';
import {
  ZOOM_STEPS,
  DEFAULT_ZOOM_INDEX,
  layoutMainPicture,
  buildPropertyTree,
  buildSetTree,
  stepZoom,
} from '@tapestry/explorerPicture';
import { FAILED, READING, useReadAll } from './readAll';
import PictureCard from './PictureCard';
import PictureCanvas from './PictureCanvas';
import PictureFoot from './PictureFoot';
import { usePanels } from './PanelsContext';

const VIEW_SPECS = {
  main: {
    endpoint: '/api/tapestry/graph/list-core-nodes',
    field: 'coreNodes',
    tab: 'core',
    wordIndex: 4,
    choiceIndex: 0,
  },
  'property-tree': {
    endpoint: '/api/tapestry/graph/list-properties',
    field: 'properties',
    tab: 'properties',
    wordIndex: 3,
    choiceIndex: 1,
  },
  'set-tree': {
    endpoint: '/api/tapestry/graph/list-sets',
    field: 'sets',
    tab: 'sets',
    wordIndex: 2,
    choiceIndex: 2,
  },
};

function PictureView({ conceptKey, conceptName, view, onReadStatus }) {
  const spec = VIEW_SPECS[view];
  const { openPreview, closePreview } = usePanels();
  const query = useMemo(() => ({ concept: conceptKey, pov: 'everyone' }), [conceptKey]);
  const read = useReadAll(spec.endpoint, query, spec.field, onReadStatus);

  const [selectedKey, setSelectedKey] = useState(null);
  const [selectedLineId, setSelectedLineId] = useState(null);
  const [zoomIndex, setZoomIndex] = useState(DEFAULT_ZOOM_INDEX);

  const tableName = WORDS.X177[spec.wordIndex];
  const tablePath = conceptPath(conceptKey, spec.tab);
  const title = fill(WORDS.L8, { name: conceptName });

  const built = useMemo(() => {
    if (read.state !== 'in') return { emptyKind: null, layout: null };
    if (view === 'main') {
      const layout = layoutMainPicture({
        coreNodes: read.rows,
        conceptName,
        selectedKey,
        WORDS,
        fill,
      });
      return {
        emptyKind: layout.cards.length === 0 ? 'none' : null,
        layout: layout.cards.length === 0 ? null : layout,
      };
    }
    if (view === 'property-tree') {
      return buildPropertyTree({ properties: read.rows, conceptKey, selectedKey, WORDS, fill });
    }
    return buildSetTree({ sets: read.rows, selectedKey, WORDS, fill });
  }, [read.state, read.rows, view, conceptName, selectedKey]);

  let cardState = 'ready';
  if (read.state === READING) cardState = 'reading';
  else if (read.state === FAILED) cardState = 'failed';
  else if (built.emptyKind) cardState = 'empty';

  const handleZoomStep = (delta) => {
    setZoomIndex((i) => stepZoom(i, delta));
  };

  const emptyNode = built.emptyKind === 'single-primary'
    ? (
      <p className="body">
        {parts(WORDS.X120, { concept: conceptName }).map((seg, i) => (
          seg.bold ? <strong key={i}>{seg.text}</strong> : seg.text
        ))}
      </p>
    )
    : null;

  return (
    <PictureCard
      title={title}
      state={cardState}
      readingCaption={fill(WORDS.X189, { name: conceptName })}
      failedText={fill(WORDS.X45[0], { table: tableName })}
      openTableLabel={fill(WORDS.X45[1], { table: tableName })}
      tablePath={tablePath}
      onTryAgain={read.retry}
      emptyTitle={WORDS.X179[spec.choiceIndex]}
      emptyBody={fill(WORDS.X188, { table: tableName })}
      emptyNode={emptyNode}
      foot={cardState === 'ready' ? (
        <PictureFoot
          showModeControls={false}
          showTypes={false}
          canZoomIn={zoomIndex < ZOOM_STEPS.length - 1}
          canZoomOut={zoomIndex > 0}
          onZoomIn={() => handleZoomStep(1)}
          onZoomOut={() => handleZoomStep(-1)}
          tableName={tableName}
          tablePath={tablePath}
        />
      ) : null}
    >
      {cardState === 'ready' && built.layout && (
        <PictureCanvas
          regionLabel={title}
          layout={built.layout}
          zoom={ZOOM_STEPS[zoomIndex]}
          boundedHeight={false}
          selectedLineId={selectedLineId}
          selectedOwnConcept={null}
          onSelectConcept={(k) => {
            setSelectedLineId(null);
            setSelectedKey((cur) => {
              const next = cur === k ? null : k;
              if (next && built.layout) {
                const card = built.layout.cards.find((c) => c.key === k);
                const cName = (card && card.shownName) || WORDS.X84;
                const kind = view === 'main' && k === conceptKey ? 'concept' : view === 'set-tree' ? 'set' : view === 'property-tree' && card && card.roleCaption !== WORDS.X183[2] ? 'property' : 'word';
                openPreview({ kind, key: k, name: cName, conceptKey, roleCaption: card && card.roleCaption });
              } else {
                closePreview();
              }
              return next;
            });
          }}
          onSelectOwnConcept={() => {}}
          onSelectLine={(id) => {
            setSelectedKey(null);
            setSelectedLineId((cur) => {
              const next = cur === id ? null : id;
              if (next && built.layout) {
                const line = built.layout.lines.find((l) => l.id === id);
                if (line) {
                  openPreview({
                    kind: 'relationship',
                    name: line.type || WORDS.K20.kind,
                    sentence: line.accessibleName,
                    route: false,
                  });
                }
              } else {
                closePreview();
              }
              return next;
            });
          }}
          onZoomStep={handleZoomStep}
        />
      )}
    </PictureCard>
  );
}

/**
 * The concept page's seventh tab ("Pictures", X177): Main, Property tree, and Set tree views
 * (story tapestry-explorer-search-tapestries/6; ADR tapestry-explorer-search-tapestries/0002).
 */
export default function ConceptPictures() {
  const { key: conceptKey } = useParams();
  const location = useLocation();
  const { onReadStatus, concept } = useOutletContext();
  const view = pictureViewOf(location.search);
  const conceptName = concept && concept.name ? concept.name : WORDS.X84;

  // Ensure unmount/reset behavior on view change cleanly re-initializes local state via key.
  useEffect(() => {}, [conceptKey, view]);

  return (
    <div className="explorer-concept-pictures">
      <nav className="explorer-picture-choices" aria-label={WORDS.X177[6]}>
        {CONCEPT_PICTURES.map((v, idx) => (
          <Link
            key={v}
            to={conceptPicturePath(conceptKey, v, location.search)}
            className="explorer-choice body-small"
            aria-current={v === view ? 'page' : undefined}
          >
            {WORDS.X179[idx]}
          </Link>
        ))}
      </nav>
      <PictureView
        key={`${conceptKey}:${view}`}
        conceptKey={conceptKey}
        conceptName={conceptName}
        view={view}
        onReadStatus={onReadStatus}
      />
    </div>
  );
}
