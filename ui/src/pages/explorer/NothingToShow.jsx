/**
 * The block for nothing to show, hand-built from tokens (tapestry-explorer-read #1, ADR tapestry-explorer-read/0001,
 * States as the page shows them): a title, then one sentence that says what the Explorer lists in this place.
 */
export default function NothingToShow({ title, body }) {
  return (
    <div className="explorer-nothing">
      <p className="explorer-nothing-title body">{title}</p>
      <p className="body-small">{body}</p>
    </div>
  );
}
