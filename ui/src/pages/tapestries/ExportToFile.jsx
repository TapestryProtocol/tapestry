import { useState } from 'react';
import { useOnV2 } from '../explorer/useSetup';
import { exportFileUrl, fileNameFrom, reportGroups, countRows } from './exportFile.mjs';

/**
 * Export to file (story firmware-from-file #1; ADR firmware-from-file/0001 Decision 8). The button asks the server for
 * the tapestry's file once; a dialog previews its counts and every report, read from the file itself; Save file writes
 * that same document to disk, and Cancel discards it. A refusal shows its message, with nothing to save. The page shows
 * it to the owner and admins only; the route refuses anyone else. buttonClassName lets the Explorer's TEMPORARY file
 * controls (owner request 2026-12-15; explorer/TemporaryFileControls.jsx) give the button its own look.
 * Deprecated on firmware v2: a tapestry's file is to be its .weft (WeftFiles.jsx; ADR fibercode-v2/0002).
 */
export default function ExportToFile({ uuid, buttonClassName = 'btn btn-secondary' }) {
  const v2 = useOnV2();
  const [state, setState] = useState(null); // null | { loading } | { error } | { text, doc, name }

  const start = async () => {
    setState({ loading: true });
    try {
      const resp = await fetch(exportFileUrl(uuid));
      const text = await resp.text();
      let body = null;
      try { body = JSON.parse(text); } catch { body = null; }
      if (!resp.ok || !body || body.success === false || body.format !== 'tapestry-graph-file') {
        setState({ error: (body && body.error) || `The export failed (${resp.status}).` });
        return;
      }
      setState({ text, doc: body, name: fileNameFrom(resp.headers.get('Content-Disposition')) });
    } catch (e) {
      setState({ error: `The export failed: ${e.message}` });
    }
  };

  const close = () => setState(null);

  const save = () => {
    const blob = new Blob([state.text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = state.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    close();
  };

  const doc = state && state.doc;
  const groups = doc ? reportGroups(doc.reports) : [];

  return (
    <>
      <button type="button" className={buttonClassName} title={v2 ? 'Deprecated: the .weft file takes its place. Export .weft is on the Tapestries page, for each tapestry loaded from one.' : undefined} onClick={start} disabled={!!(state && state.loading)}>
        {state && state.loading ? 'Exporting…' : `Export to file${v2 ? ' (deprecated)' : ''}`}
      </button>
      {state && !state.loading && (
        <div className="tsm-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div className="tsm-dialog" role="dialog" aria-label="Export to file" onMouseDown={(e) => e.stopPropagation()}>
            <div className="tsm-head">
              <h3 className="tsm-title">Export to file</h3>
              <button type="button" className="tsm-close" onClick={close} aria-label="Close">×</button>
            </div>
            <div className="tsm-body" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
              {state.error && <p className="tsm-status tsm-error" role="alert">⚠️ {state.error}</p>}
              {doc && (
                <>
                  <p>
                    <strong>{state.name}</strong> holds {doc.counts.nodes} nodes and {doc.counts.relationships} relationships.
                    It names no instance: this instance&apos;s key and node keys are placeholders.
                  </p>
                  <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
                    <table className="data-table">
                      <thead><tr><th>Label</th><th>Nodes</th></tr></thead>
                      <tbody>{countRows(doc.counts.nodesByLabel).map(([k, n]) => <tr key={k}><td>{k}</td><td>{n}</td></tr>)}</tbody>
                    </table>
                    <table className="data-table">
                      <thead><tr><th>Type</th><th>Relationships</th></tr></thead>
                      <tbody>{countRows(doc.counts.relationshipsByType).map(([k, n]) => <tr key={k}><td>{k}</td><td>{n}</td></tr>)}</tbody>
                    </table>
                  </div>
                  {groups.length === 0 && <p>Nothing was left out.</p>}
                  {groups.map((g) => (
                    <div key={g.report}>
                      <h4>{g.label} ({g.items.length})</h4>
                      <ul>{g.items.map((t, i) => <li key={i}>{t}</li>)}</ul>
                    </div>
                  ))}
                </>
              )}
            </div>
            <div className="tsm-actions" style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', padding: '0.75rem 1rem' }}>
              {doc && <button type="button" className="btn btn-primary" onClick={save}>Save file</button>}
              <button type="button" className="btn btn-secondary" onClick={close}>{doc ? 'Cancel' : 'Close'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
