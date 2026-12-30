import PageLine from './PageLine';

/**
 * A page in two columns (ADR tapestry-explorer-finish/0007 Decision 4): at the left where the page is and what it says of
 * itself (`head`), with the filter of its table (`field`) and what else changes the table (`controls`); beside it the
 * content. In a window of 1300 px or less the column goes over the content, `controls` at its right, and at 860 px or
 * less it is one column in this same order.
 */
export default function PageColumns({ head, field = null, controls = null, children }) {
  return (
    <div className="explorer-columns">
      <div className={controls ? 'explorer-side explorer-side-controlled' : 'explorer-side'}>
        <div className="explorer-side-head">
          <PageLine />
          {head}
          {field}
        </div>
        {controls ? <div className="explorer-side-controls">{controls}</div> : null}
      </div>
      <div className="explorer-columns-main">{children}</div>
    </div>
  );
}
