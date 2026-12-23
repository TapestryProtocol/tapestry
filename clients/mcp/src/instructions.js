/**
 * MCP server instructions generated at startup from `clients/cli/skill/SKILL.md` (ADR mcp-server/0001).
 * Never hand-copies the operations list: parses `## The operations, by job` from the skill and maps
 * each offered operation to its MCP tool name.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHANGE_LINK_LABEL, toolNameFor } from './mapping.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_SKILL_PATH = path.resolve(HERE, '../../cli/skill/SKILL.md');

/** Read the CLI skill markdown from disk. */
export function loadSkillMarkdown(skillPath = DEFAULT_SKILL_PATH) {
  return fs.readFileSync(skillPath, 'utf8');
}

export const ANSWERING_HEADING = '## Answering';
export const JOBS_HEADING = '## The operations, by job';

/** The lines of one `## ` section of the skill, without its heading; null when the skill has no such heading. */
function sectionLines(skillMarkdown, heading) {
  const lines = skillMarkdown.split('\n');
  const at = lines.findIndex((l) => l.trim() === heading);
  if (at < 0) return null;
  const out = [];
  for (const line of lines.slice(at + 1)) {
    if (line.startsWith('## ')) break;
    out.push(line);
  }
  return out;
}

/**
 * The two sections of `clients/cli/skill/SKILL.md` the instructions are made from. Throws, naming the heading, when
 * either is missing, so a renamed heading stops the server at start rather than leaving the instructions without it.
 */
export function readSkillSections(skillMarkdown) {
  const text = String(skillMarkdown || '');
  const answering = sectionLines(text, ANSWERING_HEADING);
  if (!answering) throw new Error(`clients/cli/skill/SKILL.md has no "${ANSWERING_HEADING}" section; the MCP server takes its answering rules from it.`);
  const jobs = sectionLines(text, JOBS_HEADING);
  if (!jobs) throw new Error(`clients/cli/skill/SKILL.md has no "${JOBS_HEADING}" section; the MCP server takes its jobs table from it.`);
  return { answering: answering.filter((l) => l.startsWith('- ')), jobs: parseJobsTable(text) };
}

/** What to do with the links beside the writes' answers; sent only when a write is offered. */
const CHANGE_LINK_RULE = `- A write's answer can come with "${CHANGE_LINK_LABEL}" and a link to it in the Explorer. After a set of changes, show the person only the last of these links, once, at the end: it opens the whole set made in one go.`;

/** Name each `group operation` the skill shows in backticks as its MCP tool. */
function asToolNames(line) {
  return line.replace(/`([a-z]+) ([a-z][a-z0-9-]*)`/g, (m, group, name) => `\`${toolNameFor(group, name)}\``);
}

/**
 * Parse `## The operations, by job` markdown table from `skillMarkdown`.
 * Returns `[{ job, ops: [{ group, name }] }]`.
 */
export function parseJobsTable(skillMarkdown) {
  const start = skillMarkdown.indexOf(JOBS_HEADING);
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
 * @param {{ skillMarkdown: string, offeredToolNames?: Set<string>|null, offersWrites?: boolean, writesNote?: string }} opts
 * @returns {string}
 */
export function buildInstructions({ skillMarkdown, offeredToolNames = null, offersWrites = false, writesNote = 'Writes are disabled (reads only).' }) {
  const { answering, jobs: rows } = readSkillSections(skillMarkdown);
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
    ...answering.map(asToolNames),
  ];

  if (offersWrites) sections.push(CHANGE_LINK_RULE);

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

/** The line of the instructions that says which writes are on (ADR mcp-server/0002). */
export function formatWritesNote(phase, offeredWriteTools) {
  if (phase === 'off') return 'Writes are disabled (TAPESTRY_MCP_WRITES=off; reads only).';
  if (offeredWriteTools && offeredWriteTools.length > 0) {
    return `Writes enabled (${phase}): ${offeredWriteTools.map((t) => `\`${t}\``).join(', ')}. All other writes, deletes, lifecycle and owner-only operations remain disabled.`;
  }
  return `Writes configured (${phase}), but none of this phase's writes are listed by this instance (reads only).`;
}
