/**
 * Words drawn with their marks (moved unchanged from ChangeFailure.jsx, which still exports both, so ChangeFailure can
 * draw a LockLine without the two files importing each other: story firmware-safety-switch #3, review round 1; ADR
 * firmware-safety-switch/0003 § 5).
 */

/**
 * Runs of words ({ text, bold, mono }, explorerChange.fillRuns), each bold run in strong and each mono run in code: a
 * relationship's type stands in mono wherever its words name it (story tapestry-explorer-change #8; ADR
 * tapestry-explorer-change/0008 Decision 9).
 */
export function Runs({ of }) {
  return (of || []).map((r, i) => {
    const t = r.mono ? <code className="mono">{r.text}</code> : r.text;
    return r.bold ? <strong key={i}>{t}</strong> : <span key={i}>{t}</span>;
  });
}

/** A string's words with its bold marks as strong, nothing filled: a line built by rule may hold any text. */
export const boldWords = (s) => String(s).split('**').map((text, i) => (i % 2 === 1 ? <strong key={i}>{text}</strong> : <span key={i}>{text}</span>));
