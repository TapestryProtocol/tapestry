import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { CONCEPTS_PATH, SETUP_PATH } from '@tapestry/explorerAddress';
import { SETUP } from '@tapestry/explorerWords';
import { needsSetup, readSetup } from './useSetup';

/** /explorer: the Set up page while a firmware v2 instance's first install isn't done, and otherwise the Concepts table. */
export default function ExplorerStart() {
  const [to, setTo] = useState(null);
  useEffect(() => {
    let live = true;
    readSetup().then(({ data }) => { if (live) setTo(needsSetup(data) ? SETUP_PATH : CONCEPTS_PATH); });
    return () => { live = false; };
  }, []);
  return to ? <Navigate to={to} replace /> : <div className="explorer-phone-page" data-explorer-phone=""><p role="status" className="body-small">{SETUP.reading}</p></div>;
}
