import { Fragment, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ADVANCED_TABS } from '@tapestry/explorerAddress';
import { GRAPHICAL_WORDS as OWN } from '@tapestry/explorerConceptGraph';
import { WORDS, fill, parts } from '@tapestry/explorerWords';
import { atomLines, nodeKeyOf } from '@tapestry/explorerWordAtoms';
import { CreateAtoms } from './CreateAtoms';
import { usePanels } from './PanelsContext';
import Parts from './Parts';
import { useTrailLinks } from './useTrail';

/**
 * What the two views that draw a word's Atoms say of them: the word's own "Graphical View" (WordGraphical.jsx, ADR
 * node-reduction-verdict/0003 and 0004) and an element's tab "Atomization" on its concept's (ConceptAtomization.jsx, ADR
 * concept-graphical-view/0002). A change here reaches both.
 *
 *   atomRole(kind, proposed)       what an Atom, a value or an empty place is called, null for any other kind
 *   atomNote(node)                 the line under its name: "differs", or why there is no Atom
 *   spokenName(node, role)         a node's name as a screen reader hears it, with its note
 *   previewOfAtom(node)            what the preview panel opens for an Atom or a value
 *   previewOfAtomLine(edge, graph, previewOf)   and for one of their lines
 *   proposedKinds(graph)           the kinds that are drawn as proposed, for the key
 *   useClosesWhenMade(making)      closes a preview of an Atom or a value that was proposed, once they are made
 *   AtomLines                      the lines that say what the picture shows
 *   CreateFromPicture              "Create its Atoms…", for who may make them and a word that can have them
 */

export const ATOMS_API = '/api/tapestry/graph/describe-atoms';
export const pickAtoms = (data) => (data && Array.isArray(data.concepts) ? data : null);

const REDUCTION = ADVANCED_TABS[2];
// The reasons graph describe-atoms gives, in the order of AT7's words.
const WHY = ['not-filled', 'rebuilt', 'list', 'no-value', 'no-atom', 'no-property'];
const CUT = 80;
// What the preview panel holds for an Atom or a value of the picture.
const ATOM_PREVIEWS = ['word-atom', 'word-value'];

export const nameOf = (n) => n.name || WORDS.X84;
/** A value's text where it stands for a name: its start. The preview panel and the tooltip hold all of it. */
const cut = (text) => (text.length > CUT ? `${text.slice(0, CUT).trimEnd()}…` : text);

export function atomRole(kind, proposed) {
  if (kind === 'atom') return proposed ? WORDS.AT10[0] : WORDS.X169[6];
  if (kind === 'value') return proposed ? WORDS.AT10[1] : WORDS.X169[7];
  return kind === 'place' ? WORDS.AT7[4] : null;
}

export function atomNote(n) {
  if (n.kind === 'place') return WORDS.AT7[WHY.indexOf(n.why)];
  return n.differs ? WORDS.AT8 : null;
}

export const spokenName = (n, role) => fill(OWN.named, { name: n.kind === 'value' ? cut(n.value) : nameOf(n), role: [atomNote(n), role].filter(Boolean).join(', ') });

export function previewOfAtom(n) {
  const key = nodeKeyOf(n);
  return { kind: `word-${n.kind}`, key, name: n.kind === 'value' ? cut(n.value) : nameOf(n), roleCaption: atomRole(n.kind, n.proposed), field: n.path || null, value: n.value, opens: key !== null };
}

/** A line the graph doesn't hold yet, and one to a value whose key is its text, have no page to read: the Atom says it all. */
export function previewOfAtomLine(e, graph, previewOf) {
  const [from, to] = [e.from, e.to].map((k) => graph.nodes.find((n) => n.key === k));
  const [a, b] = [nodeKeyOf(from), nodeKeyOf(to)];
  if (e.proposed || a === null || b === null) return previewOf(from.kind === 'atom' ? from : to);
  return { kind: 'relationship', name: e.type, relationship: { type: e.type, from: a, to: b } };
}

export const proposedKinds = (graph) => new Set(graph.nodes.filter((n) => n.proposed).map((n) => n.kind));

/** Until the new answer is drawn, every Atom and value of the picture without a key is one that was proposed. */
export function useClosesWhenMade(making) {
  const { preview, closePreview } = usePanels();
  const stale = making.settling && !!preview && ATOM_PREVIEWS.includes(preview.kind) && preview.key === null;
  useEffect(() => { if (stale) closePreview(); }, [stale, closePreview]);
}

function ToReduction({ word, concept }) {
  const { advanced } = useTrailLinks();
  return <Link to={advanced(word.key, concept.key, REDUCTION)} className="explorer-picture-table-link">{WORDS.X198[2]}</Link>;
}

/** `word` and `concept` are { key, name }, `answer` is graph describe-atoms', and `look` more classes. */
export function AtomLines({ answer, word, concept, look = '' }) {
  const lines = atomLines(answer, concept.key, WORDS);
  if (!lines.length) return null;
  const link = lines.map((l) => l.reduction).lastIndexOf(true);
  return (
    <p className={`body-small ${look}`.trim()}>
      {lines.map((l, i) => (
        <Fragment key={l.text}>
          {i ? ' ' : null}
          <Parts of={parts(l.text, l.values)} />
          {i === link ? <>{' '}<ToReduction word={word} concept={concept} /></> : null}
        </Fragment>
      ))}
    </p>
  );
}

/** `making` is useCreateAtoms', and `may` whether the reader may make them. */
export function CreateFromPicture({ making, answer, word, concept, may }) {
  const name = nameOf(word);
  return (
    <CreateAtoms
      making={making}
      name={name}
      offered={may && answer.state === 'proposed' && answer.reducible === 'passes'}
      covers={answer.concepts.length > 1 ? <Parts of={parts(WORDS.AT14, { concept: nameOf(concept) })} /> : null}
      notReducible={{ sentence: fill(WORDS.AT15, { name }), action: <p className="body-small"><ToReduction word={word} concept={concept} /></p> }}
    />
  );
}
