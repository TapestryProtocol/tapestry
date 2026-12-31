import Parts from './Parts';

/**
 * The kind line over a page's title, or under it where the head is a left column (K1, K3, K5, K6): its first word set apart, the rest as written. `kind` is a string,
 * or a list of parts ({ text, bold }) for a kind line that holds a name in bold, as K5 does (ADR
 * tapestry-explorer-read/0005 Decision 7).
 */
export default function KindLine({ kind }) {
  const [head, ...rest] = (Array.isArray(kind) ? kind : [{ text: kind, bold: false }]).filter((p) => p.text !== '');
  const [first] = head.text.split(' ');
  return (
    <p className="body-small explorer-kind-line">
      <span className="explorer-kind-word">{first}</span>
      {head.text.slice(first.length)}
      {rest.length > 0 && <Parts of={rest} />}
    </p>
  );
}
