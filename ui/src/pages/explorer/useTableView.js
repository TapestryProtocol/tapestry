import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { readView, withView } from '@tapestry/explorerTable';

/**
 * A concept table's view in its own address (ADR tapestry-explorer-read/0003 Decision 5; ADR tapestry-explorer-read/0002
 * Decision 5): the view the address names, and how to change it. Once the rows show, the address says what the table
 * shows, written with replace, each part of the address outside the view kept. The router applies a write late, so a
 * write is weighed against the last one sent until the address shows it, as the Concepts table weighs its own.
 *
 * `settle(view)`, when given, makes the view the address names into the one the table shows. The Relationships table
 * passes it once its rows show, so a chosen type the table does not hold leaves the address, and a list equal to the
 * opening set leaves it too (ADR tapestry-explorer-read/0004 Decision 8).
 *
 * Returns { view, onView, address }: `address` is the location's key, new for each navigation, for ExplorerTable's
 * filter box.
 */
export default function useTableView(spec, shows, settle = null) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const read = readView(params, spec);
  const view = settle ? settle(read) : read;
  const wanted = withView(params, view, spec).toString();
  const current = params.toString();
  useEffect(() => {
    if (shows && wanted !== current) setParams(new URLSearchParams(wanted), { replace: true });
  }, [shows, wanted, current, setParams]);
  const sent = useRef(null);
  useEffect(() => {
    if (sent.current === current) sent.current = null;
  });
  const onView = useCallback((next) => {
    const s = withView(params, next, spec).toString();
    if (s === (sent.current === null ? current : sent.current)) return;
    sent.current = s;
    setParams(new URLSearchParams(s), { replace: true });
  }, [params, current, setParams, spec]);
  return { view, onView, address: location.key };
}
