/**
 * Import from file's pure parts (story firmware-from-file #2; ADR firmware-from-file/0002 Decision 10): the route, the
 * request, and the preview's groups of reports, what won't connect first; and, for a newer version of a tapestry
 * already here (story firmware-from-file #3), the nodes it would change, as lines. ImportFromFile.jsx renders them;
 * node can test them.
 */
import { describeReport as describeExportReport, countRows } from './exportFile.mjs';

export { countRows };

export const IMPORT_FILE_ROUTE = '/api/tapestry/import/file';

export function importFileUrl({ dryRun = false } = {}) {
  return dryRun ? `${IMPORT_FILE_ROUTE}?dryRun=true` : IMPORT_FILE_ROUTE;
}

/** POST the file's bytes as application/octet-stream → { ok, status, body }. */
export async function sendFile(bytes, { dryRun = false } = {}) {
  const resp = await fetch(importFileUrl({ dryRun }), {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: new Blob([bytes], { type: 'application/octet-stream' }),
  });
  let body = null;
  try { body = await resp.json(); } catch { body = null; }
  return { ok: resp.ok && !!body && body.success === true, status: resp.status, body };
}

/** The kinds of report, in the order the preview shows them: what won't connect first, as export's dialog does. */
export const REPORT_GROUPS = Object.freeze([
  { report: 'link-not-restored', label: 'Links the file left out that this instance cannot connect' },
  { report: 'unresolved-key-link', label: 'Links to nodes not in the file (they name nothing here)' },
  { report: 'link-restored', label: 'Links the file left out, restored here' },
  { report: 'already-here-reused', label: 'Nodes by another author already here (linked to, not copied)' },
  { report: 'other-author', label: 'Nodes by another author (imported, with their author)' },
  { report: 'encoded-key', label: 'Encoded keys naming the exporting instance (not rewritten)' },
  { report: 'no-longer-in-file', label: 'Nodes of this tapestry here that the file no longer holds (kept; delete them yourself if they should go)' },
]);

const who = (name, address) => name || address || 'a node';

/** One report as a line of text. */
export function describeReport(r) {
  switch (r.report) {
    case 'link-not-restored':
    case 'link-restored': {
      const node = who(r.name, r.node);
      const other = who(r.otherName, r.other);
      const line = r.direction === 'in' ? `${other} ${r.type} ${node}` : `${node} ${r.type} ${other}`;
      return r.report === 'link-not-restored' && r.reason ? `${line} (${r.reason})` : line;
    }
    case 'already-here-reused':
    case 'no-longer-in-file': return `${who(r.name, r.node)}${r.key ? ` (${r.key})` : ''}`;
    default: return describeExportReport(r);
  }
}

/** The reports, grouped by kind in REPORT_GROUPS' order (any other kind last): [{ report, label, items: [text] }]. */
export function reportGroups(reports) {
  const list = Array.isArray(reports) ? reports : [];
  const known = REPORT_GROUPS.map((g) => g.report);
  const groups = REPORT_GROUPS.map((g) => ({ ...g, items: list.filter((r) => r.report === g.report).map(describeReport) }));
  const others = [...new Set(list.map((r) => r.report).filter((k) => !known.includes(k)))]
    .map((k) => ({ report: k, label: k, items: list.filter((r) => r.report === k).map(describeReport) }));
  return [...groups, ...others].filter((g) => g.items.length > 0);
}

/** The nodes the import would change (story firmware-from-file #3), one line each: its name, key and what changes. */
export function changedLines(changed) {
  return (Array.isArray(changed) ? changed : []).map((c) => `${who(c.name, c.address)}${c.key ? ` (${c.key})` : ''}${Array.isArray(c.what) && c.what.length ? `: ${c.what.join(', ')}` : ''}`);
}
