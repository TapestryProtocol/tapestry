import { useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { WEFTS } from '@tapestry/explorerWords';
import WeftFiles, { LoadWeft, useWeftExport, useWefts } from '../tapestries/WeftFiles';
import FailurePanel from './FailurePanel';
import { useGraph } from './GraphContext';
import GraphHead from './GraphHead';
import PageColumns from './PageColumns';

/** The dialog's own classes read these names, which hold three HSL numbers or nothing in the Explorer. */
const LOOK = {
  '--bsp-surface': 'hsl(var(--card))', '--bsp-line-1': 'hsl(var(--border))', '--bsp-danger': 'var(--text-body)', '--bsp-danger-ink': 'var(--text-body)',
  '--accent': 'rgb(var(--brand-primary))', '--accent-hover': 'rgb(var(--brand-primary-hover))',
};

/**
 * /explorer/wefts: what was made here, the loaded tapestries, the strata and the warp, each with Export .weft (or .warp),
 * and Load .weft (ADR fibercode-v2/0002). It is the Tapestries page's own list and dialog (tapestries/WeftFiles.jsx), in
 * the Explorer's look. The buttons are the owner's alone, as list-wefts says with `mayLoad`; an admin sees the list.
 */
export default function WeftsPage() {
  const { onReadStatus } = useOutletContext();
  const { retry: readGraphs } = useGraph();
  const { wefts, answer, refresh } = useWefts();
  const exporting = useWeftExport(wefts, refresh);
  const status = answer && answer.error ? answer.status : null;
  useEffect(() => { if (status === 401 || status === 403) onReadStatus(status); }, [status, onReadStatus]);
  const onLoaded = () => { refresh(); readGraphs(); }; // a loaded weft can bring a tapestry, which the graph picker lists

  return (
    <div className="explorer-phone-page" data-explorer-phone="">
      <PageColumns head={<GraphHead title={WEFTS.tab} />}>
        <section className="explorer-weft-files" style={LOOK} aria-label={WEFTS.tab}>
          <div role="status">{answer ? null : <p className="body-small">{WEFTS.reading}</p>}</div>
          {answer && answer.error ? <FailurePanel title={WEFTS.failed} detail={answer.error} onTryAgain={refresh} /> : null}
          {answer && answer.data && !wefts ? <p className="body-small">{answer.data.on ? WEFTS.unseeded : WEFTS.off}</p> : null}
          <LoadWeft wefts={wefts} onLoaded={onLoaded} />
          <WeftFiles wefts={wefts} exporting={exporting} />
        </section>
      </PageColumns>
    </div>
  );
}
