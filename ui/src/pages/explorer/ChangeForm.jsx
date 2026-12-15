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
 */
export default function ChangeForm({ title, failure, children, submitLabel, busyLabel, busy, onSubmit, onCancel, submitShown = true }) {
  const titleId = useId();
  return (
    <form
      className="explorer-change-form"
      aria-labelledby={titleId}
      noValidate
      onSubmit={(e) => { if (e && e.preventDefault) e.preventDefault(); if (!busy && submitShown) onSubmit(); }}
    >
      <h3 id={titleId} className="h4 explorer-change-title">{title}</h3>
      {failure}
      <div className="explorer-change-fields">{children}</div>
      <div className="explorer-change-buttons">
        {submitShown ? <Button type="submit" variant="primary" disabled={busy} onClick={(e) => { if (e && e.preventDefault) e.preventDefault(); if (!busy) onSubmit(); }}>{busy ? busyLabel : submitLabel}</Button> : null}
        <button type="button" className="explorer-text-control body-small" disabled={busy} onClick={onCancel}>{WORDS.CH27}</button>
      </div>
    </form>
  );
}
