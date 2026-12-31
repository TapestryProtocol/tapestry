/**
 * An Overview in two parts (ADR tapestry-explorer-finish/0010 Decision 5): `facts`, what the page says of its concept or
 * word, in a column of 280 px beside `children`, or under them where the content has no room for both. While a form is open
 * among the facts their column is as wide as the form needs (explorer.css).
 */
export default function Split({ facts, className = null, children }) {
  return (
    <div className={className ? `explorer-split-room ${className}` : 'explorer-split-room'}>
      <div className="explorer-split">
        <div className="explorer-split-rest">{children}</div>
        <aside className="explorer-split-facts">{facts}</aside>
      </div>
    </div>
  );
}
