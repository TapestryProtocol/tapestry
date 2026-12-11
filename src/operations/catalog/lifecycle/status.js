'use strict';
/**
 * lifecycle status — the last backup, the firmware version, the migrations applied, and how fresh the cache is
 * (catalog §8; story graph-operations-foundation #1, ADR graph-operations-foundation/0001 Decision 11).
 *
 * Each part has its own reader on `parts`. run() calls them through that object, all at once, and a part whose reader
 * fails answers { known: false, problem } while the rest still answer, so status says what it can when Neo4j is down.
 * It writes nothing and carries no timestamp: asking twice with nothing changed gives the same answer. The backup part
 * reads the backups folder (story graph-operations-foundation #2, ADR 0002 Decision 11). The migrations part reads the
 * graph — whether each migration is applied comes from its own plan, never a record — and its runs from the run files
 * (story graph-operations-foundation #3, ADR 0003 Decision 7).
 *
 * The readers require what they read lazily, so loading this declaration opens nothing (Decision 10).
 */

const PARTS = ['backup', 'firmware', 'migrations', 'cache'];

/** A part's schema: `known`, then its own fields. A part that could not be read has only known: false and problem. */
function part(description, properties) {
  return {
    type: 'object',
    description,
    required: ['known'],
    properties: {
      known: { type: 'boolean', description: 'false when this part could not be read; `problem` then says why' },
      problem: { type: 'string', description: 'Why this part could not be read' },
      ...properties,
    },
  };
}
const count = (description) => ({ type: 'integer', minimum: 0, description });

const RESULT_SCHEMA = {
  type: 'object',
  required: PARTS,
  additionalProperties: false,
  properties: {
    backup: part('The backups of the instance (graph-operations-foundation #2).', {
      last: {
        type: 'object',
        nullable: true,
        description: 'The most recent backup the instance holds, or null while it holds none',
        properties: {
          id: { type: 'string' },
          takenAt: { type: 'string' },
          note: { type: 'string', nullable: true },
          size: count('The sum of its files, in bytes'),
          origin: { type: 'string', enum: ['taken', 'uploaded'] },
          reason: { type: 'string', enum: ['requested', 'before-restore'] },
        },
      },
      count: count('How many backups the instance holds'),
      lastRun: {
        type: 'object',
        nullable: true,
        description: 'The most recent backup or restore run to finish, or null',
        properties: {
          runId: { type: 'string' },
          op: { type: 'string', nullable: true },
          outcome: { type: 'string', enum: ['done', 'failed', 'interrupted'] },
          finishedAt: { type: 'string' },
          backup: { type: 'string', nullable: true },
        },
      },
      interrupted: {
        type: 'object',
        nullable: true,
        description: 'A backup or restore that stopped before it finished, until the next one tidies up after it, or null',
        properties: {
          runId: { type: 'string', nullable: true },
          op: { type: 'string' },
          startedAt: { type: 'string', nullable: true },
          safety: { type: 'string', nullable: true, description: "An interrupted restore's safety backup, the graph as it was before it" },
        },
      },
      note: { type: 'string', description: 'What this part knows, in words' },
    }),
    firmware: part('The firmware installed in the graph, how much of it is there and which install put it there, the version this instance carries, and what lifecycle seed-firmware last installed.', {
      // Story graph-operations-first-slice #96, ADR graph-operations-first-slice/0096 Decisions 6 and 7: the concepts
      // counted are the installed firmware's, from the installed-firmware reader; version stays the carried one.
      version: { type: 'string', nullable: true, description: "The version of the firmware the instance carries (its active manifest's), or null when it carries no firmware files; `installedVersion` says what is installed" },
      basis: { type: 'string', enum: ['list', 'kernel'], description: "What the concepts counted are: 'list', those lifecycle seed-firmware's installed-firmware graph names; 'kernel', the kernel's sixteen, while the graph holds no such list (today's install records none)" },
      // Story graph-operations-first-slice #69, ADR graph-operations-first-slice/0069 Decision 3: a concept is in the graph
      // when a node is at its header's address, labelled NostrEvent or not, so either install counts.
      installed: { type: 'string', enum: ['all', 'some', 'none'], description: "Whether all, some or none of the firmware's concepts are in the graph: a concept is when a node is at its header's address (39998:<assistant>:<slug>), labelled NostrEvent or not, so either install counts, today's install or lifecycle seed-firmware. 'all' with `installedVersion` equal to `version` leaves nothing to install or update; when they differ, lifecycle seed-firmware updates it to `version`. A write also needs each concept's superset, which this doesn't check" },
      conceptsInGraph: count("How many of the installed firmware's concepts have a node at their header's address, from either install"),
      concepts: count("How many concepts the installed firmware has: those its installed-firmware graph names, or the kernel's sixteen (`basis`)"),
      missing: { type: 'array', items: { type: 'string' }, description: "The slugs of the installed firmware's concepts with no node at their header's address, in slug order" },
      // The name stays (ADR graph-operations-first-slice/0069 Amendment 2): it counts the label, not the letters.
      withLetters: count("How many of the concepts in the graph have a header labelled NostrEvent, the label a node gets when an event is imported at its address, as today's install imports each header; a letter that export nostr signs doesn't add that label, and importing that letter does. With no installed-firmware list (`basis` 'kernel') that label is what GET /api/ready and GET /api/firmware/install-status count; with one they count a header labelled TapestryNode too"),
      installedBy: { type: 'string', nullable: true, enum: ['seed-firmware', 'install', null], description: "Which install put the concepts there: 'seed-firmware' when its installed-firmware graph is there (`seeded`), whichever install wrote the headers first, else 'install' (today's install, whose headers it imports as signed events labelled NostrEvent) when any header has that label; null when no concept is in the graph, or neither install's record is" },
      installedVersion: { type: 'string', nullable: true, description: "The version that install recorded: `seeded.version` for seed-firmware; null for today's install, which records no version in the graph (`version` is the one the instance carries, if any), and when nothing is installed" },
      // Story graph-operations-first-slice #37, ADR graph-operations-first-slice/0037 Decision 12.
      seeded: {
        type: 'object',
        nullable: true,
        description: 'What lifecycle seed-firmware last installed, read from its installed-firmware graph; null when it has installed nothing',
        properties: {
          version: { type: 'string', nullable: true, description: 'The firmware installed' },
          at: { type: 'string', nullable: true, description: 'When' },
          by: { type: 'object', nullable: true, description: 'Who: { role, pubkey }' },
          source: { type: 'object', nullable: true, description: "What from: { kind: 'files', digest, files }, files the number of files read" },
          nodes: count('The firmware nodes it installed'),
          relationships: count('The relationships between them it lists'),
          changedSince: count('How many of those nodes have been edited since they were installed'),
        },
      },
      note: { type: 'string', description: 'What this part knows, in words' },
    }),
    migrations: part('The one-time changes to existing data (lifecycle migrate): each one, whether the graph has it, and its last run.', {
      keys: {
        type: 'object',
        description: "The whole graph's tapestryKeys, NostrUser nodes included (the cache part counts only nodes with a uuid or an id)",
        properties: {
          nodes: count('Nodes in the graph'),
          withLabel: count('Nodes with the label TapestryNode'),
          withoutKey: count("Nodes with no tapestryKey ('{}' counts as none)"),
          rule: { type: 'boolean', description: 'Whether the uniqueness rule tapestry_key is in place and online' },
          index: { type: 'boolean', description: 'Whether the index tapestry_node_uuid is in place and online' },
        },
      },
      migrations: {
        type: 'array',
        description: 'Each migration, in the order to run them',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            summary: { type: 'string' },
            applied: { type: 'boolean', description: 'Whether the graph has it now, read from the graph (a restored older graph reads as not applied)' },
            requires: { type: 'array', items: { type: 'string' }, description: 'The migrations it needs applied first' },
            lastRun: {
              type: 'object',
              nullable: true,
              description: 'Its most recent run, or null when it has never run',
              properties: {
                runId: { type: 'string' },
                startedAt: { type: 'string', nullable: true },
                finishedAt: { type: 'string', nullable: true },
                outcome: { type: 'string', enum: ['done', 'failed', 'running', 'interrupted'] },
                by: { type: 'string', nullable: true, description: "Who ran it: a pubkey, or 'local' for the command" },
                backup: { type: 'string', nullable: true, description: 'The backup taken before it' },
                error: { type: 'string', nullable: true },
              },
            },
          },
        },
      },
      note: { type: 'string', description: 'What this part knows, in words' },
    }),
    cache: part("How much of the cache built from the graph (each node's Tapestry JSON, in the LMDB) is there. It counts the nodes with a uuid or an id, as GET /api/tapestry-key/status does.", {
      nodes: count('Nodes with a uuid or an id'),
      withTapestryKey: count('Of those, nodes with a tapestryKey'),
      withoutTapestryKey: count('Of those, nodes with no tapestryKey yet (they cannot be cached)'),
      cached: count('Keyed nodes whose Tapestry JSON is in the LMDB'),
      cachedEmpty: count('Keyed nodes whose LMDB entry is empty'),
      notCached: count('Keyed nodes with no LMDB entry'),
    }),
  },
};

const MISSING_NAMED = 10;
const bareVersion = (v) => String(v || '').replace(/^v/, '');
/**
 * The firmware part's first sentence: whether the firmware is installed, by which install, and whether the version that
 * install recorded is the one the instance carries (ADR graph-operations-first-slice/0069 Decision 4, as review round
 * 1's findings 1 and 3 amend it). The concepts counted are the installed firmware's (ADR graph-operations-first-slice/0096
 * Decision 7): with basis 'kernel' they are the kernel's, and the sentence says so; `carried` is null when the instance
 * carries no firmware files, and nothing is then said of what it carries.
 */
function firmwareSentence({ installed, present, total, missing, carried, installedBy, installedVersion, listed, seeded, assistant, basis }) {
  const kernel = basis === 'kernel';
  const ofWhat = kernel ? `the kernel's ${total} concepts` : `the ${total} concepts lifecycle seed-firmware installed${listed ? ` (firmware ${listed})` : ''}`;
  if (installed === 'none') {
    if (!assistant) return `Firmware is not installed: this instance has no assistant key, so none of the kernel's ${total} concepts has an address here, and nothing can be installed until it has one.`;
    if (!carried) return `Firmware is not installed: none of ${ofWhat} are in the graph, and this instance carries no firmware files.`;
    return `Firmware is not installed: none of ${ofWhat} are in the graph; this instance carries ${carried}, which lifecycle seed-firmware installs.`;
  }
  const carries = carried ? `; this instance carries ${carried}` : '';
  const by = installedBy === 'seed-firmware'
    ? `put there by lifecycle seed-firmware${seeded && seeded.at ? ` at ${seeded.at}` : ''}`
    : installedBy === 'install'
      ? `put there by today's install, which records no version in the graph${carries}`
      : `with neither install's record in the graph (no header labelled NostrEvent, and no installed-firmware graph)${carries}`;
  const named = missing.slice(0, MISSING_NAMED).join(', ');
  const more = missing.length > MISSING_NAMED ? `, and ${missing.length - MISSING_NAMED} more` : '';
  const missingWords = installed === 'some' ? `; missing: ${named}${more}` : '';
  const counted = kernel
    ? `${present} of the kernel's ${total} concepts are in the graph`
    : installed === 'all' ? `all ${total} of its concepts are in the graph` : `${present} of its ${total} concepts are in the graph`;
  // seed-firmware installed another version than the one carried: say both.
  if (installedVersion && carried && bareVersion(installedVersion) !== bareVersion(carried)) {
    return `Firmware ${installedVersion} is installed, and this instance carries ${carried}: ${counted}, ${by}${missingWords}; lifecycle seed-firmware updates it to ${carried}.`;
  }
  const what = installedVersion ? `Firmware ${installedVersion}` : 'Firmware';
  if (installed === 'all') return `${what} is installed: ${counted}, ${by}.`;
  return `${what} is partly installed: ${counted}, ${by}${missingWords}.`;
}

const status = {
  group: 'lifecycle',
  name: 'status',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'The last backup, the firmware version, the migrations applied, and how fresh the cache is',
  description: [
    'Four parts, each saying plainly what it knows. **backup**: the most recent backup the instance holds, how many it holds, the last backup or restore run, and one that was interrupted. **firmware**: the version the instance carries (null when it carries no firmware files); whether all, some or none of the installed firmware\'s concepts are in the graph (those lifecycle seed-firmware\'s installed-firmware graph names, or the kernel\'s sixteen while there is none: `basis`), each counted when a node is at its header\'s address, so either install counts (`installed: \'all\'` with `installedVersion` equal to `version` leaves nothing to install or update, and when they differ lifecycle seed-firmware updates it); how many of those have a header labelled `NostrEvent` (`withLetters`, what `GET /api/ready` counts while no installed-firmware list is in the graph; a letter export nostr signs doesn\'t add the label); which install put them there (`installedBy`) and the version it recorded (`installedVersion`, null for today\'s install, which records none); and what lifecycle seed-firmware last installed (`seeded`: the version, when, by whom, from what, and how many of its nodes were edited since; null when it has installed nothing). **migrations**: the whole graph\'s tapestryKeys and whether the uniqueness rule is in place, then each migration lifecycle migrate can run, whether the graph has it, and its last run — who ran it, when, and the backup taken before it. **cache**: how many nodes have a cached Tapestry JSON, and how many do not.',
    'A part that cannot be read answers `known: false` with its `problem`, and the others still answer. Status changes nothing.',
  ].join('\n\n'),
  inputs: {},
  result: { description: 'The four parts', schema: RESULT_SCHEMA },
  refusals: [],

  parts: {
    async backup() {
      const store = require('./_store');
      const latest = store.latest();
      const last = latest
        ? { id: latest.id, takenAt: latest.takenAt, note: latest.note, size: latest.size, origin: latest.origin, reason: latest.reason }
        : null;
      const lock = store.inspectLock();
      const interrupted = lock && lock.stale
        ? { runId: lock.runId || null, op: lock.op, startedAt: lock.startedAt || null, safety: store.isId(lock.safety) ? lock.safety : null }
        : null;
      const words = [last ? `The most recent backup is ${last.id}, taken ${last.takenAt}.` : 'No backup has been taken yet.'];
      if (interrupted) {
        const safety = interrupted.safety ? ` Its safety backup, the graph as it was, is ${interrupted.safety}.` : '';
        words.push(`A ${interrupted.op} was interrupted (it began ${interrupted.startedAt}); the next backup, restore or upload tidies up after it.${safety}`);
      }
      return { known: true, last, count: store.count(), lastRun: store.lastRun(), interrupted, note: words.join(' ') };
    },
    async firmware() {
      const graph = require('../../graph');
      const read = (cypher, params) => graph.read(cypher, params);
      // The installed firmware's concepts, from the installed-firmware reader loaded through this read: a failed load
      // throws, so the part answers known: false rather than the reader's last snapshot (story
      // graph-operations-first-slice #96, ADR graph-operations-first-slice/0096 Decision 7).
      const { readInstallState } = require('../../../api/firmware');
      const s = await readInstallState({ read });
      const { getOwnerAssistantPubkey } = require('../../../utils/assistantKeys');
      // Each concept counts when a node is at its header's address, labelled NostrEvent or not: the writes' guard's
      // label match (story graph-operations-first-slice #69, ADR graph-operations-first-slice/0069 Decisions 1 to 3).
      const concepts = s.concepts || [];
      const { present: at, withLetters: lettered } = await require('../graph/_concepts').headersAt(read, concepts.map((c) => c.address).filter(Boolean));
      const has = new Set(at);
      const letters = new Set(lettered);
      const present = concepts.filter((c) => c.address && has.has(c.address)).map((c) => c.slug);
      const withLetters = concepts.filter((c) => c.address && letters.has(c.address)).map((c) => c.slug);
      const missing = concepts.filter((c) => !(c.address && has.has(c.address))).map((c) => c.slug);
      const installed = present.length === 0 ? 'none' : missing.length === 0 ? 'all' : 'some';
      // What seed-firmware last installed, from its installed-firmware graph (ADR graph-operations-first-slice/0037
      // Decision 12).
      const ta = getOwnerAssistantPubkey() || null;
      const seeded = await require('./_seed').seeded(read, ta);
      const installedBy = installed === 'none' ? null : seeded ? 'seed-firmware' : withLetters.length ? 'install' : null;
      const installedVersion = installedBy === 'seed-firmware' ? (seeded.version || null) : null;
      const words = [firmwareSentence({ installed, present: present.length, total: s.totalCount, missing, carried: s.carriedVersion, installedBy, installedVersion, listed: s.installedVersion, seeded, assistant: !!ta, basis: s.basis })];
      // Headers with no NostrEvent label, signed or not: export nostr's letter doesn't add the label (ADR
      // graph-operations-first-slice/0069 Amendment 2), so with no installed-firmware list the readers that count it go
      // on counting them missing. With a list they count a TapestryNode too (the owner's ruling of 2026-12-10, ADR
      // graph-operations-first-slice/0096 Decision 4), and there is nothing to say.
      const unlabelled = present.length - withLetters.length;
      if (unlabelled > 0 && s.basis === 'kernel') {
        const one = unlabelled === 1;
        words.push(`${unlabelled} of the concepts in the graph ${one ? 'has' : 'have'} no NostrEvent label, so GET /api/ready, GET /api/firmware/install-status and the Firmware Explorer page count ${one ? 'it' : 'them'} missing, whether or not export nostr has signed ${one ? 'it' : 'them'}, until those readers count the node at each address as status does.`);
      }
      if (!seeded) words.push('Nothing has been installed by lifecycle seed-firmware yet.');
      // The first sentence already says when, if seed-firmware is the install it names (review round 1, finding 5).
      else words.push(`lifecycle seed-firmware installed firmware ${seeded.version}${installedBy === 'seed-firmware' ? '' : ` at ${seeded.at}`}${seeded.by && seeded.by.role ? ` (by the ${seeded.by.role})` : ''}: ${seeded.nodes} nodes, ${seeded.changedSince} of them edited since.`);
      return {
        known: true,
        version: s.carriedVersion,
        installed,
        conceptsInGraph: present.length,
        concepts: s.totalCount,
        missing,
        withLetters: withLetters.length,
        installedBy,
        installedVersion,
        seeded,
        basis: s.basis,
        note: words.join(' '),
      };
    },
    async migrations() {
      const migrations = require('./_migrations');
      const store = require('./_store');
      const system = require('./_system');
      const list = [];
      let keys = null;
      for (const m of migrations.MIGRATIONS) {
        const plan = await m.plan(system);
        if (m.name === 'tapestry-keys') keys = migrations.keyCountsOf(plan);
        list.push({ name: m.name, summary: m.summary, applied: plan.applied, requires: [...m.requires], lastRun: store.lastMigrateRun(m.name) });
      }
      const ran = list.filter((x) => x.lastRun);
      const applied = list.filter((x) => x.applied).map((x) => x.name);
      const ready = list.filter((x) => !x.applied && x.requires.every((r) => applied.includes(r))).map((x) => x.name);
      const waiting = list.filter((x) => !x.applied && !ready.includes(x.name));
      const running = list.filter((x) => x.lastRun && x.lastRun.outcome === 'running').map((x) => x.name);
      const words = [];
      if (!ran.length) words.push('No migration has run yet.');
      if (applied.length) words.push(`Applied: ${applied.join(', ')}.`);
      if (running.length) words.push(`Running now: ${running.join(', ')}.`);
      if (ready.length) words.push(`Can run now: ${ready.join(', ')} (\`tapestry lifecycle migrate --migration <name>\`).`);
      for (const w of waiting) words.push(`${w.name} needs ${w.requires.filter((r) => !applied.includes(r)).join(', ')} first.`);
      const failed = list.filter((x) => x.lastRun && ['failed', 'interrupted'].includes(x.lastRun.outcome));
      for (const f of failed) words.push(`The last run of ${f.name} ${f.lastRun.outcome === 'failed' ? 'failed' : 'was interrupted'}${f.lastRun.error ? `: ${f.lastRun.error}` : '.'}`);
      return { known: true, keys, migrations: list, note: words.join(' ') };
    },
    async cache() {
      const { readTapestryKeyCounts } = require('../../../api/tapestry-key');
      const c = await readTapestryKeyCounts();
      return {
        known: true,
        nodes: c.total,
        withTapestryKey: c.initialized,
        withoutTapestryKey: c.uninitialized,
        cached: c.lmdb.derived,
        cachedEmpty: c.lmdb.empty,
        notCached: c.lmdb.missing,
      };
    },
  },

  async run() {
    const settled = await Promise.allSettled(PARTS.map((p) => status.parts[p]()));
    const answer = {};
    PARTS.forEach((p, i) => {
      const s = settled[i];
      answer[p] = s.status === 'fulfilled'
        ? s.value
        : { known: false, problem: String((s.reason && s.reason.message) || s.reason) };
    });
    return answer;
  },
};

module.exports = status;
