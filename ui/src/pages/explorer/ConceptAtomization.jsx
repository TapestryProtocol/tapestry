import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { ATOMS_API, AtomLines, CreateFromPicture, pickAtoms, useClosesWhenMade } from './AtomParts';
import { useCreateAtoms } from './CreateAtoms';
import FailurePanel from './FailurePanel';
import { Status } from './Reading';
import { FAILED, IN, READING, useReadOne } from './readAll';

/**
 * The Atoms of one element of a concept's "Graphical View", while they are shown (story concept-graphical-view #2; ADR
 * concept-graphical-view/0002 Decisions 3 and 4). The view mounts one, keyed by the element, from "Show atomization" to
 * "Hide atomization", so that the read, and a card or a refusal of "Create its Atoms…", outlive the preview panel.
 *
 * It reads graph describe-atoms, from everyone's point of view, and gives the view the answer to draw (`onAnswer`). While
 * the panel's tab "Atomization" is on this element it fills `slot`, the tab's own element, under the view's button
 * (`toggle`): what the picture shows, in the words of the element's own "Graphical View", then "Create its Atoms…".
 *
 * Making them is the one change the view can make. While they are being made `onBusy` holds the view's button, so that the
 * answer has a place to show. Then the Atoms alone are read again, and the focus goes to the button.
 */
export default function ConceptAtomization({ word, concept, may, slot, toggle, onAnswer, onBusy, onReadStatus }) {
  const atoms = useReadOne(ATOMS_API, { node: word.key, pov: 'everyone' }, pickAtoms, onReadStatus);
  const answer = atoms.value;
  const making = useCreateAtoms({ nodeKey: word.key, name: word.name, known: answer ? answer.concepts : [], onReadStatus, again: atoms.refresh, answer });
  const sending = !!making.card && making.card.phase === 'sending';
  useClosesWhenMade(making);
  useEffect(() => { onAnswer(answer); }, [answer, onAnswer]);
  useEffect(() => { onBusy(sending); }, [sending, onBusy]);
  // The view's button is this tab's heading: where the focus goes once "Create its Atoms…" is gone.
  useEffect(() => { making.headingRef.current = toggle.current; });

  if (!slot) return null;
  return createPortal(
    <>
      <Status caption={atoms.state === READING ? fill(WORDS.X195[0], { name: word.name }) : null} />
      {atoms.state === READING && (
        <div className="explorer-panel-skeleton" aria-hidden="true">
          <span className="explorer-bar explorer-preview-bar-1" />
          <span className="explorer-bar explorer-preview-bar-2" />
          <span className="explorer-bar explorer-preview-bar-3" />
        </div>
      )}
      {atoms.state === FAILED && <FailurePanel title={fill(WORDS.X43, { name: word.name })} onTryAgain={atoms.retry} />}
      {atoms.state === IN && (
        <>
          <AtomLines answer={answer} word={word} concept={concept} />
          <CreateFromPicture making={making} answer={answer} word={word} concept={concept} may={may} />
        </>
      )}
    </>,
    slot,
  );
}
