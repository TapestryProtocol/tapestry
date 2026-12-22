import { useId } from 'react';
import { WORDS } from '@tapestry/explorerWords';
import { Button } from './ds/Button';

/**
 * A change form in place (story tapestry-explorer-change #4, AC2 and AC3; ADR tapestry-explorer-change/0004 Decisions
 * 2 and 6; design guide, "The edit form"): a box with a hairline at the top of the card whose control opened it, its
 * title, the failure panel when a change did not happen, the fields, then the filled button (the page's one) and
 * "Cancel" (CH27) after it. Enter in a one-line input presses the filled button, as a form does; Enter in a text area
 * starts a new line. Cancel throws the form's changes away at once, asking nothing (design decision 4), and Esc does
 * not close the form. While a change is sent, every control is disabled and the filled button reads `busyLabel`.
 * The filled button submits on its click and prevents the form's own submit, so a press and Enter (which a browser
 * turns into a click on it) each send once. Nothing here knows what is being changed: each change screen gives its
 * title, fields and words.
 *
 * `submitShown` (default true) is false while the box under a name waits for a choice (story tapestry-explorer-change #5;
 * ADR tapestry-explorer-change/0005 Decision 5): the filled button is not drawn, and the form's submit, Enter included,
 * does nothing, so only "Cancel" stands under the box.
 *
 * `locked` (default false) disables the filled button and "Cancel" while another change of the form goes, such as the
 * offer under a required Description (story tapestry-explorer-change #6; ADR tapestry-explorer-change/0006 Decision 4):
 * the button keeps its label, since it is not sending, and the inputs stay open.
 *
 * `ready` (default true) is false while the form lacks what its change needs, such as a relationship's type and other
 * node (story tapestry-explorer-change #8; ADR tapestry-explorer-change/0008 Decisions 4 and 8): the filled button is
 * drawn, disabled, and the form's submit does nothing.
 *
 * `className` (optional) is added to the form's own, such as explorer-concept-form for the form of a new concept (story
 * tapestry-explorer-change #15; ADR tapestry-explorer-change/0015 Decision 6). The title is an h3 in the body type at
 * weight 600, as the drawings set it (that ADR's owner decision 1).
 *
 * Story tapestry-explorer-change #18 (ADR tapestry-explorer-change/0018 Decisions 7 and 8) adds two, each off by
 * default: `submitOff` disables the filled button alone, and the form's submit, while "Cancel" stays open, such as
 * "Add a property to {concept}" before a name is typed; `titleTag` is the title's element, h4 for a card in a
 * table's row.
 *
 * `titleAs` and `titleClassName` (optional) replace the title's element and class, such as the rename form's h2 in h4;
 * `submitDisabled` (default false) disables the filled button alone, such as "Rename {concept}" while no name differs
 * (story tapestry-explorer-change #11; ADR tapestry-explorer-change/0011 Decision 4).
 * The two pairs name the same thing, `titleTag` and `titleAs`, `submitOff` and `submitDisabled`: each story's ADR
 * names its own, so ChangeForm takes both.
 *
 * `layout` (default 'box') is 'table' for the edit of a word's fields (story tapestry-explorer-change #20; ADR
 * tapestry-explorer-change/0020 Decision 9): a form.explorer-edit-form with no box, so none of the box's classes. Its head
 * .explorer-edit-head holds the title as an h2 in the h4 look and `under`, the sentence under it; then the failure
 * panel, the children (the card's table), and the foot .explorer-edit-foot with the filled button, Cancel, `footEnd` at
 * the right end and `footNote` under the buttons. The behaviour is the box's.
 *
 * `held` (default false) holds the filled button aria-disabled while a change outside the form goes, such as another
 * change of the sets workspace (story concept-sets-workspace #4, review round 1, Blocking 1): it keeps its label and its
 * focus, and neither it nor the form's submit does anything. Cancel and the inputs stay open.
 */
export default function ChangeForm({ title, failure, children, submitLabel, busyLabel, busy, onSubmit, onCancel, submitShown = true, locked = false, ready = true, className = null, submitOff = false, titleTag = 'h3', titleAs = null, titleClassName = 'body explorer-change-title', submitDisabled = false, layout = 'box', under = null, footEnd = null, footNote = null, held = false }) {
  const titleId = useId();
  const off = busy || locked;
  const noSubmit = submitOff || submitDisabled;
  const go = () => { if (!off && !held && submitShown && ready && !noSubmit) onSubmit(); };
  const Title = titleAs || titleTag;
  const submit = (e) => { if (e && e.preventDefault) e.preventDefault(); go(); };
  const buttons = (
    <>
      {submitShown ? <Button type="submit" variant="primary" disabled={off || !ready || noSubmit} aria-disabled={held ? 'true' : undefined} onClick={submit}>{busy ? busyLabel : submitLabel}</Button> : null}
      <button type="button" className="explorer-text-control body-small" disabled={off} onClick={onCancel}>{WORDS.CH27}</button>
    </>
  );
  if (layout === 'table') {
    return (
      <form className={className ? `explorer-edit-form ${className}` : 'explorer-edit-form'} aria-labelledby={titleId} noValidate onSubmit={submit}>
        <div className="explorer-edit-head">
          <h2 id={titleId} className="h4">{title}</h2>
          {under}
        </div>
        {failure}
        {children}
        <div className="explorer-edit-foot">
          <div className="explorer-edit-buttons">
            {buttons}
            {footEnd ? <span className="explorer-edit-foot-end">{footEnd}</span> : null}
          </div>
          {footNote}
        </div>
      </form>
    );
  }
  return (
    <form
      className={className ? `explorer-change-form ${className}` : 'explorer-change-form'}
      aria-labelledby={titleId}
      noValidate
      onSubmit={submit}
    >
      <Title id={titleId} className={titleClassName}>{title}</Title>
      {failure}
      <div className="explorer-change-fields">{children}</div>
      <div className="explorer-change-buttons">{buttons}</div>
    </form>
  );
}
