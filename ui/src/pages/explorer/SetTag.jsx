import { useId } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import Parts from './Parts';

/**
 * A set tag (story concept-sets-workspace #3; ADR concept-sets-workspace/0003 Decision 6; design guide, "A concept's
 * sets workspace (A12.16)"): the set's name, a button that selects that set alone (CH419), then, where the caller gives
 * `onTakeOut`, a × (CH418's visible text) named by `takeOutLabel`. The list's rows draw one for each direct set of an
 * element; the bar of selected sets draws one for each selected set, its × taking the set out of the selection (CH414).
 * The tag is a box 28 px high with a hairline edge; each control's target is 44 px high, reaching 8 px above and below
 * the box, and the × stands after a hairline line (its mark's edge). A name wider than its row wraps, and the box grows
 * with it (story concept-sets-workspace #6).
 *
 * Story concept-sets-workspace #4 (ADR concept-sets-workspace/0004 Decisions 4 and 8): `hint`, given for a tag whose ×
 * or move a lock or a refusal takes away, is useTagHint's binding with `parts`, CH450's sentences. Its sentences stand
 * in a visually hidden span that the name's aria-describedby names, so a screen reader reads them without the hint
 * opening; pointing at the name or focusing it opens the hint (role tooltip) inside the tag. `off` holds the ×
 * aria-disabled while a change goes; `xRef` is the ×'s ref, for focus after a change.
 */
export default function SetTag({ name, onSelect, onTakeOut = null, takeOutLabel = null, hint = null, off = false, xRef = undefined }) {
  const id = useId();
  const describedBy = hint ? `${id}-hint` : undefined;
  return (
    <span className="explorer-set-tag" ref={hint ? hint.anchorRef : undefined} onMouseLeave={hint ? hint.onMouseLeave : undefined}>
      <button
        type="button"
        className="explorer-set-tag-name body-small"
        aria-label={fill(WORDS.CH419, { set: name })}
        aria-describedby={describedBy}
        onClick={onSelect}
        onMouseEnter={hint ? hint.onMouseEnter : undefined}
        onFocus={hint ? hint.onFocus : undefined}
        onBlur={hint ? hint.onBlur : undefined}
        onKeyDown={hint ? hint.onKeyDown : undefined}
      >
        {name}
      </button>
      {hint ? <span id={describedBy} className="explorer-sr-only">{hint.parts.map((p) => p.text).join('')}</span> : null}
      {onTakeOut ? (
        <button type="button" className="explorer-set-tag-x body-small" aria-label={takeOutLabel} aria-disabled={off || undefined} ref={xRef} onClick={onTakeOut}>
          <span className="explorer-set-tag-x-mark">{WORDS.CH418[0]}</span>
        </button>
      ) : null}
      {hint && hint.open ? (
        <span ref={hint.hintRef} role="tooltip" className="explorer-set-hint body-small">
          <Parts of={hint.parts} />
        </span>
      ) : null}
    </span>
  );
}
