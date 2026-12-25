import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import DataTable from '../../components/DataTable';
import Breadcrumbs from '../../components/Breadcrumbs';
import AuthorCell from '../../components/AuthorCell';
import useProfiles from '../../hooks/useProfiles';
import { useAuth } from '../../context/AuthContext';
import { hasAdminAccess } from '../../utils/auth';
import { queryRelay } from '../../api/relay';
import { cypher } from '../../api/cypher';
import ImportFromFile from './ImportFromFile';
import WeftFiles, { ExportOutcome, LoadWeft, useWeftExport, useWefts } from './WeftFiles';
import {
  TAPESTRY_KIND, HELD_TAPESTRIES_CYPHER,
  heldTapestries, recordFilters, mergeTapestryRows,
} from './tapestryRows.mjs';
import useTapestryConcept from './useTapestryConcept';

// A tapestry is an element of a `tapestry` concept: a kind-39999 addressable record z-tagged
// to the concept's address. The directory lists two sets (ADR tapestries/0009):
//   - the elements of this instance's own tapestry concept, read from the relay as before
//     (ADR tapestries/0001), at the address the server answers (ADR
//     graph-operations-first-slice/0113 Decision 12). When the concept is not installed there
//     are none, and the page says so. When the graph can't be read, the server's failed answer
//     still gives the kernel rule's address (Amendment 2), and the page lists what the relay
//     holds there, as it did before the graph was asked, and says so;
//   - the tapestries the graph holds under another author's tapestry concept, such as one
//     brought in with `import nostr`. The graph says which; the relay supplies each record.

export default function TapestriesIndex() {
  const navigate = useNavigate();
  const concept = useTapestryConcept();
  const { user } = useAuth();
  const { wefts, refresh: refreshWefts } = useWefts(user?.pubkey); // the .weft files of an instance on firmware v2
  const exporting = useWeftExport(wefts, refreshWefts);
  const isOwner = hasAdminAccess(user); // creating a tapestry is owner-only (tapestries #3)
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [graphFailed, setGraphFailed] = useState(false);
  // The graph couldn't be read, but the failed answer gave an address: list the relay's alone.
  const relayOnly = !!concept.error && !!concept.relayAddress;

  useEffect(() => {
    if (concept.loading) return; // wait for the server's answer on the tapestry concept
    if (concept.error && !concept.relayAddress) { setLoading(false); return; } // said above the table; nothing to list
    let cancelled = false;
    // Not installed: no own concept to scan for, and '' drops no held row as the own.
    const ownConcept = concept.installed ? concept.address : (concept.relayAddress || '');

    async function load() {
      try {
        setLoading(true);
        setError(null);
        // The two reads settle on their own: a failed graph read leaves the own tapestries listed.
        const [own, graph] = await Promise.allSettled([
          ownConcept ? queryRelay({ kinds: [TAPESTRY_KIND], '#z': [ownConcept] }) : Promise.resolve([]),
          // With the graph unreadable the held Tapestries can't be known; the line above says so.
          concept.error ? Promise.resolve([]) : cypher(HELD_TAPESTRIES_CYPHER, { ownConcept }),
        ]);
        if (own.status === 'rejected') throw own.reason;
        const held = graph.status === 'fulfilled' ? heldTapestries(graph.value, ownConcept) : [];
        // Each held tapestry's record, by address. null when the scan failed: then whether
        // the relay has a record is unknown, and the rows are named from the graph.
        let heldEvents = [];
        if (held.length) {
          try {
            heldEvents = (await Promise.all(recordFilters(held).map((f) => queryRelay(f)))).flat();
          } catch {
            heldEvents = null;
          }
        }
        if (cancelled) return;
        setGraphFailed(graph.status === 'rejected');
        setRows(mergeTapestryRows({ ownEvents: own.value, held, heldEvents }));
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [concept.loading, concept.error, concept.installed, concept.address, concept.relayAddress]);

  const authors = useMemo(() => rows.map((r) => r.author), [rows]);
  // The column's text, on the row so the table's filter and sort see it.
  const tableRows = useMemo(
    () => rows.map((r) => ({ ...r, conceptOwner: r.ownConcept ? "This instance's" : "Another author's" })),
    [rows],
  );
  const otherCount = rows.filter((r) => !r.ownConcept).length;
  const profiles = useProfiles(authors);

  // On firmware v2, each tapestry made here as a .weft file, for the owner (ADR fibercode-v2/0004).
  const madeHere = new Map(((wefts && wefts.tapestries) || []).map((t) => [t.uuid, t]));
  const fileColumn = exporting.button && madeHere.size ? [{
    key: 'file',
    label: 'File',
    render: (val, row) => (madeHere.has(row.uuid) ? exporting.button(madeHere.get(row.uuid).weft, 'Export .weft', madeHere.get(row.uuid).key) : null),
  }] : [];

  const columns = [
    { key: 'title', label: 'Title' },
    {
      key: 'description',
      label: 'Description',
      render: (val, row) => {
        // The tapestry's page reads the relay, so it cannot open a tapestry the relay lacks.
        if (row.inRelay === false) {
          return <span className="text-muted">No record in this relay, so its page can't open.</span>;
        }
        return val || <span className="text-muted">—</span>;
      },
    },
    {
      key: 'author',
      label: 'Author',
      render: (val) => <AuthorCell pubkey={val} profiles={profiles} />,
    },
    {
      key: 'conceptOwner',
      label: 'Tapestry concept',
      render: (val, row) => <span title={row.concept || undefined}>{val}</span>,
    },
    ...fileColumn,
  ];

  return (
    <div className="page">
      <Breadcrumbs />
      <div className="page-header-row">
        <h1>🧵 View Tapestries</h1>
        {isOwner && (
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <LoadWeft wefts={wefts} onLoaded={refreshWefts} />
            {user?.classification === 'owner' && <ImportFromFile />}
            <button className="btn btn-primary" onClick={() => navigate('/tapestry/tapestries/new')}>
              + Create New Tapestry
            </button>
          </div>
        )}
      </div>

      {concept.error && !relayOnly && <p className="error">Could not read the tapestry concept: {concept.error}</p>}
      {relayOnly && (
        <p className="text-muted">
          The graph couldn't be read, so this list shows only the Tapestries the relay holds under this instance's tapestry concept.
        </p>
      )}
      {!concept.loading && !concept.error && !concept.installed && (
        <p className="text-muted">The tapestry concept is not installed on this instance, so it has no Tapestries of its own.</p>
      )}
      {loading && (!concept.error || relayOnly) && <p>Loading tapestries…</p>}
      {error && <p className="error">Error: {error}</p>}
      {!loading && !error && (!concept.error || relayOnly) && (
        <>
          <p className="subtitle">
            {rows.length} tapestries
            {otherCount > 0 && `, ${otherCount} under another author's tapestry concept`}
          </p>
          {graphFailed && !relayOnly && (
            <p className="text-muted">
              The graph couldn't be read, so tapestries under another author's tapestry concept aren't listed.
            </p>
          )}
          <ExportOutcome outcome={exporting.outcome} />
          <DataTable
            columns={columns}
            data={tableRows}
            onRowClick={(row) => navigate(`/tapestry/tapestries/${encodeURIComponent(row.uuid)}`)}
            emptyMessage="No tapestries yet."
          />
        </>
      )}
      <WeftFiles wefts={wefts} exporting={exporting} tapestriesAbove />
    </div>
  );
}
