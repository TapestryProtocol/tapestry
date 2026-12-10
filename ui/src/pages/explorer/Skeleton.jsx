/**
 * The skeleton, hand-built from tokens (tapestry-explorer-read #1, ADR tapestry-explorer-read/0001, States as the page
 * shows them): five still rows, hidden from assistive technology. Its caption stands over it in the table card's status
 * region, which assistive technology announces.
 */
const ROWS = [0, 1, 2, 3, 4];

export default function Skeleton() {
  return (
    <div className="explorer-skeleton">
      <div className="explorer-skeleton-rows" aria-hidden="true">
        {ROWS.map((n) => (
          <div key={n} className="explorer-skeleton-row">
            <span className="explorer-bar explorer-bar-name" />
          </div>
        ))}
      </div>
    </div>
  );
}
