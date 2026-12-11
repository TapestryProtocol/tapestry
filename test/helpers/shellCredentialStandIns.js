'use strict';
/**
 * Stand-in programs for story security-auth-exposure #16 (test/no-password-on-a-shell-command-line.test.js).
 *
 * install(dir) writes three small bash programs into dir/bin and returns their folder, to go first on PATH:
 *   cypher-shell  records its arguments and the NEO4J_USERNAME, NEO4J_PASSWORD, NEO4J_URI and NEO4J_ADDRESS of its
 *                 environment (each with whether it is set at all), prints nothing and exits 0;
 *   timeout       records its arguments, drops a leading duration and runs the rest;
 *   sudo          records its arguments, clears every NEO4J_ name from the environment, as the real one does by
 *                 default, and runs the rest.
 * Each call writes one file to $CSI_RECORD_DIR named <site>-<program>-<pid>, where <site> is $CSI_SITE: NUL-separated
 * fields, read back by readRecords(). Nothing here reads stdin.
 */

const fs = require('fs');
const path = require('path');

const RECORD = (program) => `rec="$CSI_RECORD_DIR/\${CSI_SITE:-none}-${program}-$$"
{
  printf 'program\\0%s\\0' '${program}'
  printf 'site\\0%s\\0' "\${CSI_SITE:-none}"
  for v in NEO4J_USERNAME NEO4J_PASSWORD NEO4J_URI NEO4J_ADDRESS; do
    if val=$(printenv "$v"); then printf '%s\\0%s\\0' "$v" "$val"; else printf '%s\\0%s\\0' "$v" '<unset>'; fi
  done
  printf 'args\\0'
  for a in "$@"; do printf '%s\\0' "$a"; done
} > "$rec"
`;

const PROGRAMS = {
  'cypher-shell': `#!/bin/bash
${RECORD('cypher-shell')}exit 0
`,
  timeout: `#!/bin/bash
${RECORD('timeout')}while [ "$#" -gt 0 ]; do
  case "$1" in
    -s|-k|--signal|--kill-after) shift 2 ;;
    -*) shift ;;
    *) break ;;
  esac
done
case "$1" in
  *[0-9]|*[0-9][smhd]) shift ;;
esac
exec "$@"
`,
  sudo: `#!/bin/bash
${RECORD('sudo')}for v in $(compgen -e); do
  case "$v" in NEO4J_*) unset "$v" ;; esac
done
exec "$@"
`,
};

/** Write the stand-ins into dir/bin; returns the bin folder. */
function install(dir) {
  const bin = path.join(dir, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  for (const [name, text] of Object.entries(PROGRAMS)) fs.writeFileSync(path.join(bin, name), text, { mode: 0o755 });
  return bin;
}

/**
 * The records in a folder, each { program, site, env: { NEO4J_USERNAME, … }, args }, ordered by site, then cypher-shell
 * after its wrappers. An unset name reads as undefined.
 */
function readRecords(recordDir) {
  if (!fs.existsSync(recordDir)) return [];
  const order = { sudo: 0, timeout: 1, 'cypher-shell': 2 };
  return fs.readdirSync(recordDir).map((f) => {
    const parts = fs.readFileSync(path.join(recordDir, f), 'utf8').split('\0');
    parts.pop();
    const rec = { env: {}, args: [] };
    let i = 0;
    while (i < parts.length) {
      const key = parts[i];
      if (key === 'args') { rec.args = parts.slice(i + 1); break; }
      const value = parts[i + 1];
      if (key === 'program') rec.program = value;
      else if (key === 'site') rec.site = value;
      else rec.env[key] = value === '<unset>' ? undefined : value;
      i += 2;
    }
    return rec;
  }).sort((a, b) => (Number(a.site) - Number(b.site)) || (order[a.program] - order[b.program]));
}

module.exports = { install, readRecords, PROGRAMS };
