import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { sendFile, reportGroups, countRows, changedLines } from './importFile.mjs';

/**
 * Import from file (story firmware-from-file #2; ADR firmware-from-file/0002 Decision 10). The button opens the file
 * picker; the chosen file's bytes go to the import's dry run, and a dialog previews its counts and reports, what won't
 * connect first, with Import and Cancel. Import sends the same bytes again, for real, and shows what landed. A refusal
 * shows its message, with nothing to import. The page shows it to the owner and admins only; the route refuses anyone
 * else. A newer version of a tapestry already here (story firmware-from-file #3) previews the nodes it would make, change
 * and leave unchanged and the relationships it would add and remove, and lists the nodes it would change first.
 * buttonClassName, onImported and resultTo serve the Explorer's TEMPORARY file controls (owner request 2026-12-15;
 * explorer/TemporaryFileControls.jsx): its button's look, a call once an import lands, and the address the link under
 * the result opens.
 * After a real import, NotRebuilt names each node whose stored Tapestry JSON the import could not bring in line with the
 * graph, failed apart from kept, and says how to repair a failed one (story firmware-from-file #4; ADR
 * firmware-from-file/0003 Decision 4). The nodes it rebuilt are not shown.
 */

function Counts({ counts }) {
  return (
    <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
      <table className="data-table">
        <thead><tr><th>Label</th><th>Nodes</th></tr></thead>
        <tbody>{countRows(counts && counts.nodesByLabel).map(([k, n]) => <tr key={k}><td>{k}</td><td>{n}</td></tr>)}</tbody>
      </table>
      <table className="data-table">
        <thead><tr><th>Type</th><th>Relationships</th></tr></thead>
        <tbody>{countRows(counts && counts.relationshipsByType).map(([k, n]) => <tr key={k}><td>{k}</td><td>{n}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

function Changed({ changed }) {
  const lines = changedLines(changed);
  if (!lines.length) return null;
  return (
    <div>
      <h4>Nodes already here that the file changes ({lines.length})</h4>
      <ul>{lines.map((t, i) => <li key={i}>{t}</li>)}</ul>
    </div>
  );
}

/** How many nodes the import makes, changes and leaves as they are, and the relationships it adds and removes. */
function Summary({ counts }) {
  const c = counts || {};
  return (
    <p>
      Nodes: {c.nodes || 0} to create, {c.changed || 0} to change, {c.unchanged || 0} unchanged.
      {' '}Relationships: {c.relationships || 0} to add, {c.relationshipsRemoved || 0} to remove
      {c.relationshipsChanged ? `, ${c.relationshipsChanged} to update` : ''}.
      {!c.nodes && !c.changed && !c.relationships && !c.relationshipsRemoved && !c.relationshipsChanged && !c.linksRestored ? ' Nothing would change: this instance holds this version already.' : ''}
    </p>
  );
}

/** The nodes whose stored copy the import did not rebuild (cacheNotRebuilt), grouped by outcome; nothing when none. */
function NotRebuilt({ items }) {
  const list = Array.isArray(items) ? items.filter(Boolean) : [];
  const failed = list.filter((x) => x.outcome !== 'kept');
  const kept = list.filter((x) => x.outcome === 'kept');
  const these = (xs) => (xs.length === 1 ? 'this node' : `these ${xs.length} nodes`);
  const names = (xs) => <ul>{xs.map((x) => <li key={x.key}>{x.name || <code>{x.key}</code>}</li>)}</ul>;
  return (
    <>
      {failed.length > 0 && (
        <div className="tsm-status tsm-error" role="alert">
          <p>
            The stored copy of {these(failed)} could not be rebuilt from the graph, so the Explorer may still show values
            from before this import. To repair one, open it in the Explorer and save it once.
          </p>
          {names(failed)}
        </div>
      )}
      {kept.length > 0 && (
        <div className="tsm-status" role="note">
          <p>
            The stored copy of {these(kept)} was kept as it was, because it may hold content found nowhere else on this
            instance. The Explorer shows that stored copy, not the file&apos;s values. Nothing was deleted.
          </p>
          {names(kept)}
        </div>
      )}
    </>
  );
}

function Reports({ reports }) {
  const groups = reportGroups(reports);
  if (!groups.length) return <p>Nothing to report: every link connects.</p>;
  return groups.map((g) => (
    <div key={g.report}>
      <h4>{g.label} ({g.items.length})</h4>
      <ul>{g.items.map((t, i) => <li key={i}>{t}</li>)}</ul>
    </div>
  ));
}

export default function ImportFromFile({ buttonClassName = 'btn btn-secondary', onImported = null, resultTo = null }) {
  const input = useRef(null);
  // null | { busy, name } | { error, name } | { plan, bytes, name } | { result, name }
  const [state, setState] = useState(null);

  const pick = () => { if (input.current) { input.current.value = ''; input.current.click(); } };

  const preview = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setState({ busy: true, name: file.name });
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const r = await sendFile(bytes, { dryRun: true });
      if (!r.ok) { setState({ error: (r.body && r.body.error) || `The preview failed (${r.status}).`, name: file.name }); return; }
      setState({ plan: r.body.data, bytes, name: file.name });
    } catch (err) {
      setState({ error: `The preview failed: ${err.message}`, name: file.name });
    }
  };

  const doImport = async () => {
    const { bytes, name } = state;
    setState({ ...state, busy: true });
    try {
      const r = await sendFile(bytes, { dryRun: false });
      if (!r.ok) { setState({ error: (r.body && r.body.error) || `The import failed (${r.status}).`, name }); return; }
      setState({ result: r.body.data, name });
      if (onImported) onImported(r.body.data);
    } catch (err) {
      setState({ error: `The import failed: ${err.message}`, name });
    }
  };

  const close = () => setState(null);
  const plan = state && state.plan;
  const result = state && state.result;
  const shown = result || plan;

  return (
    <>
      <button type="button" className={buttonClassName} onClick={pick} disabled={!!(state && state.busy)}>
        {state && state.busy && !plan ? 'Reading…' : 'Import from file'}
      </button>
      <input ref={input} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={preview} />
      {state && (state.error || shown) && (
        <div className="tsm-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !state.busy) close(); }}>
          <div className="tsm-dialog" role="dialog" aria-label="Import from file" onMouseDown={(e) => e.stopPropagation()}>
            <div className="tsm-head">
              <h3 className="tsm-title">Import from file</h3>
              <button type="button" className="tsm-close" onClick={close} aria-label="Close" disabled={!!state.busy}>×</button>
            </div>
            <div className="tsm-body" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
              {state.error && <p className="tsm-status tsm-error" role="alert">⚠️ {state.error}</p>}
              {plan && !result && (
                <>
                  <p>
                    <strong>{state.name}</strong>
                    {plan.root && plan.root.name ? <> — the tapestry <strong>{plan.root.name}</strong></> : null}, under this instance&apos;s key: the file&apos;s version replaces this instance&apos;s, and nothing is deleted.
                    {plan.counts.linksRestored ? ` ${plan.counts.linksRestored} links the file left out would be restored.` : ''}
                    {plan.counts.reused ? ` ${plan.counts.reused} nodes by another author already here would be linked to, not copied or changed.` : ''}
                    {' '}Nothing has changed yet.
                  </p>
                  <Summary counts={plan.counts} />
                  <Changed changed={plan.changed} />
                  <Counts counts={plan.counts} />
                  <Reports reports={plan.reports} />
                </>
              )}
              {result && (
                <>
                  <p>
                    Imported <strong>{result.root && result.root.name}</strong>, key <code>{result.root && result.root.key}</code>:
                    {' '}{result.landed ? result.landed.nodes : result.counts.nodes} nodes and {result.landed ? result.landed.relationships : result.counts.relationships} relationships landed
                    {result.counts.linksRestored ? `, and ${result.counts.linksRestored} links were restored` : ''}.
                    {' '}Nothing was signed or sent to any relay.
                  </p>
                  <NotRebuilt items={result.cacheNotRebuilt} />
                  <Summary counts={result.counts} />
                  <Changed changed={result.changed} />
                  <Counts counts={result.landed || result.counts} />
                  <Reports reports={result.reports} />
                  {resultTo && resultTo(result)
                    ? <p><Link to={resultTo(result)}>Open the imported tapestry</Link></p>
                    : <p><Link to="/tapestry/concepts">See the imported concepts on the Concepts page</Link></p>}
                </>
              )}
            </div>
            <div className="tsm-actions" style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', padding: '0.75rem 1rem' }}>
              {plan && !result && <button type="button" className="btn btn-primary" onClick={doImport} disabled={!!state.busy}>{state.busy ? 'Importing…' : 'Import'}</button>}
              <button type="button" className="btn btn-secondary" onClick={close} disabled={!!state.busy}>{plan && !result ? 'Cancel' : 'Close'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
