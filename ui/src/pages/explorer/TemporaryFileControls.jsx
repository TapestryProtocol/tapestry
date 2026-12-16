import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { canChange } from '@tapestry/explorerChange';
import { conceptsPath } from '@tapestry/explorerAddress';
import { useGraph } from './GraphContext';

/**
 * TEMPORARY (owner request 2026-12-15): remove once the Explorer has a designed export/import.
 *
 * Export to file and Import from file in the Explorer's tapestries area, under the graph's head on the Concepts, Nodes
 * and Picture tabs. They are the old Tapestries pages' own controls (stories firmware-from-file #1 to #3; ADRs
 * firmware-from-file/0001 and 0002), given the Explorer's text-control look: the same operations, the same previews
 * and dry run, the same answers and refusals. Export shows inside a tapestry, to the owner and admins (export file's
 * access); Import shows to the owner only (import file's access), inside a tapestry or on the whole graph. Once an
 * import lands, the tapestry list is read again and the result links to the imported tapestry in the Explorer.
 *
 * The two controls are loaded with import() once the reader may use one: their pure parts are .mjs files, which the
 * Explorer's stack-free page harness (test/helpers/jsxRender.js) can't load, so a static import would break every page
 * suite. Where the load fails, as it does there, nothing shows.
 *
 * Its labels are the old controls' plain literals, kept in those files, not design words: this control is not in the
 * design, and an Explorer file shows no words of its own (test/tapestry-explorer-wiring.test.js S7).
 */
export default function TemporaryFileControls() {
  const { role } = useOutletContext() || {};
  const { graphKey, retry } = useGraph();
  const canExport = !!graphKey && canChange('owner-and-admins', role);
  const canImport = canChange('owner-only', role);
  const [controls, setControls] = useState(null);

  useEffect(() => {
    if (!canExport && !canImport) return undefined;
    let live = true;
    Promise.all([import('../tapestries/ExportToFile'), import('../tapestries/ImportFromFile')])
      .then(([e, i]) => { if (live) setControls({ Export: e.default, Import: i.default }); })
      .catch(() => { /* nothing shows */ });
    return () => { live = false; };
  }, [canExport, canImport]);

  if ((!canExport && !canImport) || !controls) return null;
  const { Export, Import } = controls;

  const resultTo = (result) => (result && result.root && result.root.key ? conceptsPath(result.root.key) : null);

  // The old dialog's surface falls back to a dark navy while its text takes the Explorer's ink, and its primary button
  // reads --accent as a colour where the Explorer holds three HSL numbers: the Explorer's card, border and brand tokens
  // keep both legible in either appearance.
  const look = {
    display: 'flex', gap: '1rem', flexWrap: 'wrap', margin: '0.25rem 0 0.75rem',
    '--bsp-surface': 'hsl(var(--card))', '--bsp-line-1': 'hsl(var(--border))',
    '--accent': 'rgb(var(--brand-primary))', '--accent-hover': 'rgb(var(--brand-primary-hover))',
    // A refusal reads in the Explorer's body ink, as its own failure panel does: the old pale red is 1.9:1 on Light.
    '--bsp-danger': 'var(--text-body)', '--bsp-danger-ink': 'var(--text-body)',
  };
  return (
    <div className="explorer-temporary-file-controls body-small" style={look}>
      {canExport && <Export uuid={graphKey} buttonClassName="explorer-text-control body-small" />}
      {canImport && <Import buttonClassName="explorer-text-control body-small" onImported={() => retry()} resultTo={resultTo} />}
    </div>
  );
}
