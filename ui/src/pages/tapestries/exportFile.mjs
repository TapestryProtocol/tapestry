/**
 * Export to file's pure parts (story firmware-from-file #1; ADR firmware-from-file/0001 Decision 8): the route, the
 * file's name from the answer, and the preview's groups of reports. ExportToFile.jsx renders them; node can test them.
 */

export const EXPORT_FILE_ROUTE = '/api/tapestry/export/file';

export function exportFileUrl(uuid) {
  return `${EXPORT_FILE_ROUTE}?graph=${encodeURIComponent(uuid)}`;
}

/** The file name a Content-Disposition gives, else the fallback. */
export function fileNameFrom(contentDisposition, fallback = 'tapestry.json') {
  const m = /filename="([^"]+)"/i.exec(String(contentDisposition || '')) || /filename=([^;]+)/i.exec(String(contentDisposition || ''));
  const name = m ? m[1].trim() : '';
  return name || fallback;
}

/** The kinds of report, in the order the preview shows them: what breaks once imported first. */
export const REPORT_GROUPS = Object.freeze([
  { report: 'unresolved-key-link', label: 'Links to nodes not in the file (they will name nothing once imported)' },
  { report: 'left-out-link', label: 'Relationships to nodes outside the file (left out)' },
  { report: 'other-author', label: "Nodes by another author (kept, with their author)" },
  { report: 'left-out-property', label: 'Properties left out' },
  { report: 'left-out-label', label: 'Labels left out' },
  { report: 'encoded-key', label: "Encoded keys naming this instance (not rewritten)" },
  { report: 'no-address', label: 'Nodes with no address (left out)' },
  { report: 'not-found', label: 'Listed addresses no node holds' },
  { report: 'graph-not-followed', label: 'Graphs whose lists were not followed' },
]);

const who = (name, address) => name || address || 'a node';

/** One report as a line of text. */
export function describeReport(r) {
  const node = who(r.name, r.node);
  switch (r.report) {
    case 'unresolved-key-link': return `${node} links to ${who(r.targetName, r.target || r.key)}`;
    case 'left-out-link': {
      const other = who(r.otherName, r.other);
      return r.direction === 'in' ? `${other} ${r.type} ${node}` : `${node} ${r.type} ${other}`;
    }
    case 'other-author': return `${node} (by ${r.author || 'another author'})`;
    case 'left-out-property': return `${node}: ${r.property}`;
    case 'left-out-label': return `${node}: ${r.label}`;
    case 'encoded-key': return `${node}: ${r.entity}`;
    case 'not-found': return `${node} lists ${r.address}`;
    default: return r.words ? `${node}: ${r.words}` : node;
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

/** A counts map as rows, by name: [[name, n]]. */
export function countRows(map) {
  return Object.entries(map || {}).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}
