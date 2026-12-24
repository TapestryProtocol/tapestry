import { WORDS } from '@tapestry/explorerWords';

/**
 * A mark, hand-built from tokens (tapestry-explorer-read #5; ADR tapestry-explorer-read/0005 Decision 7; design guide,
 * The three marks): a pill 24 px high with a 10 px shape before its word (W3). "Passes" is a tint pill with a filled
 * circle, "Fails" a solid pill with a filled diamond, "Could not be checked" a hollow pill with a ring, so the three
 * differ without color. The shape is hidden from assistive technology, so the word alone names the mark. A mark is no
 * control. `words` stands in place of W3's where a table says what passes or fails, as in "Present" and "Differs" (HA30;
 * ADR graph-health-audit/0001 Decision 6).
 */

const WORD_OF = { passes: 0, fails: 1, unchecked: 2 };

function Shape({ mark }) {
  if (mark === 'fails') return <path d="M5 0 L10 5 L5 10 L0 5 Z" />;
  if (mark === 'unchecked') return <circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="2" />;
  return <circle cx="5" cy="5" r="5" />;
}

export default function Mark({ mark, words = WORDS.W3[WORD_OF[mark]] }) {
  return (
    <span className={`caption explorer-mark explorer-mark-${mark}`}>
      <svg aria-hidden="true" className="explorer-mark-shape" viewBox="0 0 10 10" fill="currentColor">
        <Shape mark={mark} />
      </svg>
      {words}
    </span>
  );
}
