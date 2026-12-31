/**
 * What stands over the rows of a tab in a concept's or a word's page (ADR tapestry-explorer-finish/0010 Decision 4): the
 * tab's name as a heading and its line at the left, and at the right of the same row `children`, the button that makes a
 * new one. `headRef` is for a table that sends focus here once the row or the control that had it has gone, and `slot`
 * gives the element a view under the head puts its button in.
 */
export default function TabHead({ title, lead, headRef = null, slot = null, children = null }) {
  return (
    <div className="explorer-tab-head" ref={headRef} tabIndex={headRef ? -1 : undefined}>
      <div className="explorer-tab-head-words">
        <h2 className="h4">{title}</h2>
        <p className="explorer-lead body-small">{lead}</p>
      </div>
      {slot ? <div ref={slot} className="explorer-tab-head-slot" /> : null}
      {children}
    </div>
  );
}
