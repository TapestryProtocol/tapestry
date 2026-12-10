/**
 * The refusal, hand-built from tokens (tapestry-explorer-read #1, ADR tapestry-explorer-read/0001 Decision 4). It stands
 * alone in the main area: the page's one heading, then its lines, then "Sign in" where the reader is signed out. The
 * page also draws X29 with it, the look of the refusal for a reader who is signed out.
 */
export default function Refusal({ title, lines, children }) {
  return (
    <section className="explorer-refusal">
      <h1 className="h2">{title}</h1>
      {lines.map((line) => <p key={line} className="body-small">{line}</p>)}
      {children}
    </section>
  );
}
