/**
 * MCP server instructions generated at startup from `clients/cli/skill/SKILL.md` (ADR mcp-server/0001).
 * Never hand-copies the operations list: parses `## The operations, by job` from the skill and maps
 * each offered operation to its MCP tool name.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toolNameFor } from './mapping.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_SKILL_PATH = path.resolve(HERE, '../../cli/skill/SKILL.md');

/** Read the CLI skill markdown from disk. */
export function loadSkillMarkdown(skillPath = DEFAULT_SKILL_PATH) {
  return fs.readFileSync(skillPath, 'utf8');
}

/**
 * Parse `## The operations, by job` markdown table from `skillMarkdown`.
 * Returns `[{ job, ops: [{ group, name }] }]`.
 */
export function parseJobsTable(skillMarkdown) {
  const heading = '## The operations, by job';
  const start = skillMarkdown.indexOf(heading);
  if (start < 0) return [];
  const lines = skillMarkdown.slice(start).split('\n');
  const rows = [];
  let inTable = false;
  for (const line of lines) {
    if (line.startsWith('| Job |')) { inTable = true; continue; }
    if (!inTable) continue;
    if (!line.startsWith('|')) break;
    if (/^\|\s*-+/.test(line)) continue;
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.length < 2) continue;
    const job = cells[0];
    const ops = [];
    for (const m of cells[1].matchAll(/`([a-z]+)\s+([a-z][a-z0-9-]*)`/g)) {
      ops.push({ group: m[1], name: m[2] });
    }
    rows.push({ job, ops });
  }
  return rows;
}

/**
 * Build MCP server `instructions` from the CLI skill's jobs table and the set of offered tools.
 *
 * @param {{ skillMarkdown: string, offeredToolNames?: Set<string>|null, writesNote?: string }} opts
 * @returns {string}
 */
export function buildInstructions({ skillMarkdown, offeredToolNames = null, writesNote = 'Writes are disabled (reads only).' }) {
  const rows = parseJobsTable(skillMarkdown);
  const tableLines = [];
  for (const { job, ops } of rows) {
    const names = ops
      .map((o) => toolNameFor(o.group, o.name))
      .filter((t) => (offeredToolNames ? offeredToolNames.has(t) : true));
    if (names.length > 0) {
      tableLines.push(`| ${job} | ${names.map((t) => `\`${t}\``).join(', ')} |`);
    }
  }

  const sections = [
    'This MCP server exposes a Tapestry instance\'s graph operations, generated from the instance\'s operations list at run time.',
    writesNote,
    '',
    '## Answering rules',
    '- Operations address nodes by `tapestryKey`, not by name: resolve or search first and keep the keys returned.',
    '- Before answering, follow the links of what you found (`graph_walk` from it) so connected context is not missed.',
    '- Say something is not in the graph only after both a search and a walk found nothing.',
    '- Prefer one call that returns many nodes to many calls that return one.',
    '- A paged read returns one page and a `cursor`; pass `cursor` to retrieve further pages when needed.',
  ];

  if (tableLines.length > 0) {
    sections.push(
      '',
      '## Offered tools, by job',
      '',
      '| Job | Tools |',
      '|---|---|',
      ...tableLines,
    );
  }

  sections.push(
    '',
    'Each tool\'s exact input schema, description and annotations come from `tools/list` on this instance.',
  );

  return sections.join('\n');
}
