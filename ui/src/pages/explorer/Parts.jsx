/**
 * A string's words as parts (src/lib/explorerWords.js's parts), each bold part in strong (ADR
 * tapestry-explorer-read/0002 Decision 7). The choices of a table and the "Sits under" cells draw their words with it.
 */
export default function Parts({ of }) {
  return of.map((p, i) => (p.bold ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>));
}
