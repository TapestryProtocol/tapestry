import { useEffect, useRef, useState } from 'react';
import { conceptControls, conceptDeleteRows, renameToast } from '@tapestry/explorerChange';
import { WORDS, fill } from '@tapestry/explorerWords';
import { boldWords } from './ChangeFailure';
import ConceptBlocked from './ConceptBlocked';
import ConfirmDelete, { DeleteControl } from './ConfirmDelete';
import KindLine from './KindLine';
import RenameConceptForm from './RenameConceptForm';
import { useToast } from './ToastContext';
import useDeleteConcept from './useDeleteConcept';
import { useTrailLinks } from './useTrail';

/**
 * A concept's head with its two changes (story tapestry-explorer-change #11; ADR tapestry-explorer-change/0011
 * Decisions 2, 3, 6 and 8): K3's kind line, then the title row, the name and, at its end, "Rename {concept}" (CH12)
 * and "Delete {concept}…" (CH13) as conceptControls shows them from the page read's facts, then K3's sentence. Under
 * the head stands the rename form or the confirm card, never both: opening one closes the other and drops what it held.
 *
 * Renamed, the page patches its row and reads again (onRenamed); the head shows the toast (renameToast, or CH286 when
 * nothing changed) and returns focus to "Rename {concept}". The confirm card is ConfirmDelete over useDeleteConcept,
 * with conceptDeleteRows' rows, ConceptBlocked's reasons, and CH300 to CH302 for the refusals delete-concept words.
 */

const REFUSED = { 'shared-part': 'CH300', 'no-superset': 'CH301', 'too-many-relationships': 'CH302' };

export default function ConceptHead({ row, conceptKey, role, onReadStatus, onRenamed }) {
  const name = typeof row.name === 'string' && row.name !== '' ? row.name : WORDS.X84;
  const controls = conceptControls(role, row);
  const [formOpen, setFormOpen] = useState(false);
  // Raised to move focus to "Rename {concept}" once the render that draws it has run.
  const [focusRename, setFocusRename] = useState(0);
  const renameRef = useRef(null);
  const { show } = useToast();
  const { link } = useTrailLinks();
  const card = useDeleteConcept({ conceptKey, name, shown: controls.delete, onReadStatus });

  useEffect(() => {
    if (focusRename && renameRef.current) renameRef.current.focus();
  }, [focusRename]);

  const closeForm = () => { setFormOpen(false); setFocusRename((n) => n + 1); };
  const pressRename = () => {
    if (formOpen) { closeForm(); return; }
    if (card.open) card.closeCard();
    setFormOpen(true);
  };
  const pressDelete = () => {
    if (formOpen) setFormOpen(false);
    card.press();
  };
  const renamed = (data) => {
    setFormOpen(false);
    if (data.outcome === 'updated') {
      const t = renameToast(data, name, WORDS);
      show({ ...t, change: t.change ? link({ node: t.change.id }, { name: WORDS.CH34 }) : null });
      onRenamed(data);
    } else {
      const plural = row.names && row.names.plural ? row.names.plural : '';
      show({ template: WORDS.CH286, name, values: { concept: name, plural }, change: null, closeLabel: fill(WORDS.CH153, { concept: name }), tick: false });
    }
    setFocusRename((n) => n + 1);
  };

  const o = card.outcome;
  const refused = o && o.kind === 'refused' && REFUSED[o.code] ? boldWords(fill(WORDS[REFUSED[o.code]], { concept: name })) : null;
  const blocked = o && o.kind === 'blocked' ? <ConceptBlocked reasons={o.reasons} concept={name} conceptKey={conceptKey} /> : null;

  return (
    <>
      <div className="explorer-head">
        <KindLine kind={WORDS.K3.kind} />
        <div className="explorer-title-row">
          <h1 className="h2">{name}</h1>
          {controls.rename || controls.delete ? (
            <div className="explorer-title-controls">
              {controls.rename ? (
                <button
                  ref={renameRef}
                  type="button"
                  className={formOpen ? 'explorer-text-control body-small explorer-control-open' : 'explorer-text-control body-small'}
                  aria-expanded={formOpen}
                  onClick={pressRename}
                >
                  {fill(WORDS.CH12, { concept: name })}
                </button>
              ) : null}
              {controls.delete ? (
                <DeleteControl name={name} words={fill(WORDS.CH13, { concept: name })} open={card.open} onPress={pressDelete} controlRef={card.controlRef} />
              ) : null}
            </div>
          ) : null}
        </div>
        <p className="body-small explorer-sentence">{WORDS.K3.sentence}</p>
      </div>
      {formOpen && controls.rename ? (
        <RenameConceptForm concept={row} onReadStatus={onReadStatus} onRenamed={renamed} onCancel={closeForm} />
      ) : null}
      {card.open ? (
        <ConfirmDelete
          name={name}
          phase={card.phase}
          outcome={o}
          heldConcept={name}
          titleRef={card.titleRef}
          placeRef={card.placeRef}
          onDelete={card.confirm}
          onKeep={card.keep}
          onTryAgain={card.retry}
          listRows={conceptDeleteRows}
          blockedLines={blocked}
          refusedSentence={refused}
        />
      ) : null}
    </>
  );
}
