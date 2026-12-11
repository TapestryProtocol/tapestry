/**
 * The kind line over a page's title (K1, K3): its first word set apart, the rest as written.
 */
export default function KindLine({ kind }) {
  const [first] = kind.split(' ');
  return (
    <p className="body-small">
      <span className="explorer-kind-word">{first}</span>
      {kind.slice(first.length)}
    </p>
  );
}
