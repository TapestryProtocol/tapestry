import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import DataTable from '../../components/DataTable';
import Breadcrumbs from '../../components/Breadcrumbs';
import AuthorCell from '../../components/AuthorCell';
import useProfiles from '../../hooks/useProfiles';
import { useConfig } from '../../context/ConfigContext';
import { useAuth } from '../../context/AuthContext';
import { hasAdminAccess } from '../../utils/auth';
import { queryRelay } from '../../api/relay';
import { cypher } from '../../api/cypher';
import ImportFromFile from './ImportFromFile';
import {
  TAPESTRY_KIND, HELD_TAPESTRIES_CYPHER, tapestryConceptOf,
  heldTapestries, recordFilters, mergeTapestryRows,
} from './tapestryRows.mjs';

// A tapestry is an element of a `tapestry` concept: a kind-39999 addressable record z-tagged
// to `39998:<pubkey>:tapestry`. The directory lists two sets (ADR tapestries/0009):
//   - the elements of this instance's own tapestry concept, read from the relay as before
//     (ADR tapestries/0001);
//   - the tapestries the graph holds under another author's tapestry concept, such as one
//     brought in with `import nostr`. The graph says which; the relay supplies each record.

export default function TapestriesIndex() {
  const navigate = useNavigate();
  const { taPubkey } = useConfig();
  const { user } = useAuth();
  const isOwner = hasAdminAccess(user); // creating a tapestry is owner-only (tapestries #3)
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [graphFailed, setGraphFailed] = useState(false);

  useEffect(() => {
    if (!taPubkey) return; // wait for the runtime-resolved TA pubkey (never hardcode)
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const ownConcept = tapestryConceptOf(taPubkey);
        // The two reads settle on their own: a failed graph read leaves the own tapestries listed.
        const [own, graph] = await Promise.allSettled([
          queryRelay({ kinds: [TAPESTRY_KIND], '#z': [ownConcept] }),
          cypher(HELD_TAPESTRIES_CYPHER, { ownConcept }),
        ]);
        if (own.status === 'rejected') throw own.reason;
        const held = graph.status === 'fulfilled' ? heldTapestries(graph.value, taPubkey) : [];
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
  }, [taPubkey]);

  const authors = useMemo(() => rows.map((r) => r.author), [rows]);
  // The column's text, on the row so the table's filter and sort see it.
  const tableRows = useMemo(
    () => rows.map((r) => ({ ...r, conceptOwner: r.ownConcept ? "This instance's" : "Another author's" })),
    [rows],
  );
  const otherCount = rows.filter((r) => !r.ownConcept).length;
  const profiles = useProfiles(authors);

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
  ];

  return (
    <div className="page">
      <Breadcrumbs />
      <div className="page-header-row">
        <h1>🧵 View Tapestries</h1>
        {isOwner && (
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <ImportFromFile />
            <button className="btn btn-primary" onClick={() => navigate('/tapestry/tapestries/new')}>
              + Create New Tapestry
            </button>
          </div>
        )}
      </div>

      {loading && <p>Loading tapestries…</p>}
      {error && <p className="error">Error: {error}</p>}
      {!loading && !error && (
        <>
          <p className="subtitle">
            {rows.length} tapestries
            {otherCount > 0 && `, ${otherCount} under another author's tapestry concept`}
          </p>
          {graphFailed && (
            <p className="text-muted">
              The graph couldn't be read, so tapestries under another author's tapestry concept aren't listed.
            </p>
          )}
          <DataTable
            columns={columns}
            data={tableRows}
            onRowClick={(row) => navigate(`/tapestry/tapestries/${encodeURIComponent(row.uuid)}`)}
            emptyMessage="No tapestries yet."
          />
        </>
      )}
    </div>
  );
}
