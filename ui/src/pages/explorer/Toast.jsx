import { Link } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { Runs } from './ChangeFailure';

/**
 * The toast itself (ADR tapestry-explorer-change/0004 Decision 9; design guide, "The toast"): a hand-drawn tick, the
 * words with "Saved." in bold, then "Open {name}", "See the change" when the operation recorded an entry, and "Close",
 * whose accessible name says what it closes (CH64). Hand-built from tokens; the product's own toast on the map page
 * (.bsd-tm-toast) is its model, with a rectangle, no motion and controls in it. `values` fills the words' other slots,
 * such as {concept} in CH72 (story tapestry-explorer-change #5; ADR tapestry-explorer-change/0005 Decision 6).
 * `closeLabel` replaces "Close"'s accessible name, such as CH67 (story tapestry-explorer-change #6; ADR
 * tapestry-explorer-change/0006 Decision 7). `runs`, when given, are the words as runs, such as CH88 with its type in mono
 * (story tapestry-explorer-change #8; ADR tapestry-explorer-change/0008 Decision 9). `action`, { label, onPress }, is a
 * control that stands before "See the change", such as "Delete {name}…" for a set an unlink left in no set (story
 * tapestry-explorer-change #9; ADR tapestry-explorer-change/0009 Decision 7).
 * `tick` (default true) is false for a toast that draws no tick, such as "Nothing changed." after making a concept that
 * was already made; the toast's `className` is added to its own, so that toast's sentence takes its drawing's basis
 * (story tapestry-explorer-change #15; ADR tapestry-explorer-change/0015 Decision 8 and owner decision 3).
 * `more`, when given, is one more link { text, to, state } drawn before "See the change", such as "Show the elements of
 * {concept} that fail" (story tapestry-explorer-change #18; ADR tapestry-explorer-change/0018 Decision 11).
 */

const bold = (s) => String(s).split('**').map((text, i) => (i % 2 === 1 ? <strong key={i}>{text}</strong> : <span key={i}>{text}</span>));

export default function Toast({ toast, onClose, tick = true }) {
  const { template, name, open, change, values, closeLabel, className, runs, more, action } = toast;
  return (
    <div className={className ? `explorer-toast ${className}` : 'explorer-toast'}>
      {tick ? (
        <svg className="explorer-toast-tick" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
      <p className="explorer-toast-text body-small">{runs ? <Runs of={runs} /> : bold(fill(template, { ...(values || {}), name }))}</p>
      <div className="explorer-toast-actions">
        {open ? <Link {...open} className="explorer-toast-link body-small">{fill(WORDS.CH36, { name })}</Link> : null}
        {more ? <Link to={more.to} state={more.state} className="explorer-toast-link body-small">{more.text}</Link> : null}
        {action ? <button type="button" className="explorer-toast-link body-small" onClick={action.onPress}>{action.label}</button> : null}
        {change ? <Link {...change} className="explorer-toast-link body-small">{WORDS.CH34}</Link> : null}
        <button type="button" className="explorer-toast-link body-small" aria-label={closeLabel || fill(WORDS.CH64[1], { name })} onClick={onClose}>
          {WORDS.CH64[0]}
        </button>
      </div>
    </div>
  );
}
