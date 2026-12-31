import { useEffect, useRef, useState } from 'react';
import { conceptControls, conceptDeleteRows, renameToast } from '@tapestry/explorerChange';
import { WORDS, fill } from '@tapestry/explorerWords';
import { boldWords } from './ChangeFailure';
import ConceptBlocked from './ConceptBlocked';
import ConfirmDelete, { DeleteControl } from './ConfirmDelete';
import { useFirmwareSafety } from './FirmwareSafetyContext';
import KindLine from './KindLine';
import PageColumns from './PageColumns';
import RenameConceptForm from './RenameConceptForm';
import { useToast } from './ToastContext';
import useDeleteConcept from './useDeleteConcept';
import { useTrailLinks } from './useTrail';

/**
 * A concept's head with its two changes (story tapestry-explorer-change #11; ADR tapestry-explorer-change/0011
 * Decisions 2, 3, 6 and 8): K3's kind line, then the title row, the name and, at its end, "Rename {concept}" (CH12)
 * and "Delete {concept}…" (CH13) as conceptControls shows them from the page read's facts, then K3's sentence. The head
 * and `tabs` are the page's left column. The rename form or the confirm card stands at the top of its content, over
 * `children`, never both: opening one closes the other and drops what it held (ADR tapestry-explorer-finish/0010
 * Decision 2).
 *
 * Renamed, the page patches its row and reads again (onRenamed); the head shows the toast (renameToast, or CH286 when
 * nothing changed) and returns focus to "Rename {concept}". The confirm card is ConfirmDelete over useDeleteConcept,
 * with conceptDeleteRows' rows, ConceptBlocked's reasons, and CH300 to CH302 for the refusals delete-concept words.
 *
 * Firmware's concept (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 §§ 3 and 6): the row's firmware
 * fact counts only while the safety context reads `locked`, so the controls follow a change of the switch in place, with
 * no second read. The confirm card's CH341 takes its second form, for a concept. The rename form, opened with safety off,
 * stays open with what was typed when safety comes back on (ADR § 4, decision 54), so its gate is conceptControls with
 * `locked: false`; its save then meets the lock. The confirm card follows its control, unless it shows a lock refusal or
 * its delete is out: that card stays until Esc, and focus then goes to the title (ADR § 4 as Amendment 2 reads it).
 */

const REFUSED = { 'shared-part': 'CH300', 'no-superset': 'CH301', 'too-many-relationships': 'CH302' };

export default function ConceptHead({ row, conceptKey, role, onReadStatus, onRenamed, tabs, children }) {
  const name = typeof row.name === 'string' && row.name !== '' ? row.name : WORDS.X84;
  const { locked } = useFirmwareSafety();
  const controls = conceptControls(role, row, locked);
  // Decision 54 (ADR firmware-safety-switch/0003 § 4): the gate for a rename form that is already open.
  const formStays = conceptControls(role, row, false).rename;
  const [formOpen, setFormOpen] = useState(false);
  // Raised to move focus to "Rename {concept}" once the render that draws it has run.
  const [focusRename, setFocusRename] = useState(0);
  const renameRef = useRef(null);
  // A form kept open while safety came back on has no "Rename {concept}" to return to: focus goes to the title instead.
  // So does a confirm card kept for its lock refusal, with no "Delete {concept}…" (Amendment 2, item 4).
  const titleRef = useRef(null);
  const titleTakesFocus = (formStays && !controls.rename) || (conceptControls(role, row, false).delete && !controls.delete);
  const { show } = useToast();
  const { link } = useTrailLinks();
  const card = useDeleteConcept({ conceptKey, name, shown: controls.delete, onReadStatus, pageTitleRef: titleRef });

  useEffect(() => {
    if (!focusRename) return;
    if (renameRef.current) renameRef.current.focus();
    else if (titleRef.current) titleRef.current.focus();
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

  const head = (
    <div className="explorer-head">
      <div className="explorer-title-row">
        <h1 className="h2" ref={titleRef} tabIndex={titleTakesFocus ? -1 : undefined}>{name}</h1>
        <KindLine kind={WORDS.K3.kind} />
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
      {typeof row.retired === 'string' ? <p className="body-small explorer-sentence">{fill(WORDS.CH504, { weft: row.retired })}</p> : null}
    </div>
  );

  return (
    <PageColumns head={head} controls={tabs} title={name} phone>
      {formOpen && formStays ? (
        <RenameConceptForm concept={row} onReadStatus={onReadStatus} onRenamed={renamed} onCancel={closeForm} />
      ) : null}
      {card.open ? (
        <ConfirmDelete
          name={name}
          phase={card.phase}
          outcome={o}
          dryRun={card.dryRun}
          heldConcept={name}
          titleRef={card.titleRef}
          placeRef={card.placeRef}
          onDelete={card.confirm}
          onKeep={card.keep}
          onTryAgain={card.retry}
          listRows={conceptDeleteRows}
          blockedLines={blocked}
          refusedSentence={refused}
          firmwareWords={WORDS.CH341[1]}
        />
      ) : null}
      {children}
    </PageColumns>
  );
}
