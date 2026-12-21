import { WORDS, fill } from '@tapestry/explorerWords';

/**
 * A set tag (story concept-sets-workspace #3; ADR concept-sets-workspace/0003 Decision 6; design guide, "A concept's
 * sets workspace (A12.16)"): the set's name, a button that selects that set alone (CH419), then, where the caller gives
 * `onTakeOut`, a × (CH418's visible text) named by `takeOutLabel`. The list's rows draw one for each direct set of an
 * element; the bar of selected sets draws one for each selected set, its × taking the set out of the selection (CH414).
 * The tag is a box 28 px high with a hairline edge; each control's target is 44 px high, reaching 8 px above and below
 * the box, and the × stands after a hairline line (its mark's edge).
 */
export default function SetTag({ name, onSelect, onTakeOut = null, takeOutLabel = null }) {
  return (
    <span className="explorer-set-tag">
      <button type="button" className="explorer-set-tag-name body-small" aria-label={fill(WORDS.CH419, { set: name })} onClick={onSelect}>
        {name}
      </button>
      {onTakeOut ? (
        <button type="button" className="explorer-set-tag-x body-small" aria-label={takeOutLabel} onClick={onTakeOut}>
          <span className="explorer-set-tag-x-mark">{WORDS.CH418[0]}</span>
        </button>
      ) : null}
    </span>
  );
}
