'use strict';
const { checkSlug } = require('./slug');
const { checkCaps } = require('./caps');
const { keepPublicAtUpgradeList } = require('./config');
const { validateChoices, firmwareOf } = require('./render');
const { Refusal } = require('./refusal');

const DAY_MS = 24 * 60 * 60 * 1000;
const UNKNOWN_OWNER = 'someone no longer on the list';
const READ_ACCESS_SOURCES = new Set(['unreadable', 'owner', 'environment', 'conf', 'first-start', 'default']);

/**
 * The launcher's rules: who may do what, in what order, and what state a brain is in. It knows brains through
 * `backend` and never what a container is (see backends/compose.js). Everything that touches the backend goes through
 * the queue, one at a time.
 */
function createBrains({ registry, backend, queue, getConfig, freeDiskGb, now = Date.now, log = console.log }) {
  /** slug -> what is happening to it now. A slug in here has work queued or running. */
  const work = new Map();
  const jobs = new Set();

  const iso = (ms) => new Date(ms).toISOString();
  const urlOf = (slug) => `https://${slug}.${getConfig().baseDomain}`;
  const errorText = (err) => String(err && err.message ? err.message : err);

  function schedule(slug, phase, job) {
    if (work.has(slug)) throw new Refusal(409, 'busy', `${slug} is busy. Wait for it to finish.`);
    work.set(slug, phase);
    const done = queue.enqueue(slug, async () => {
      try {
        await job((p) => work.set(slug, p));
      } catch (err) {
        log(`[launcher] ${slug}: ${errorText(err)}`);
      } finally {
        work.delete(slug);
      }
    });
    jobs.add(done);
    done.finally(() => jobs.delete(done));
    return done;
  }

  function owned(owner, slug) {
    const record = registry.find(slug);
    if (!record) throw new Refusal(404, 'not-found', `There is no brain named ${slug}.`);
    if (record.ownerPubkey !== owner) throw new Refusal(403, 'not-owner', 'Only the owner of this brain can do that.');
    return record;
  }

  /** What counts toward the caps. A stopped brain with work under way is on its way back, so it counts too. */
  function occupying(exceptSlug) {
    return registry.live()
      .filter((r) => r.slug !== exceptSlug)
      .map((r) => (r.status === 'stopped' && work.has(r.slug) ? { ...r, status: 'creating' } : r));
  }

  function refuseOverCaps(owner, others, disk) {
    const over = checkCaps({ brains: others, owner, config: getConfig(), freeDiskGb: disk });
    if (over) throw new Refusal(409, over.code, over.message);
  }

  function fail(slug, err) {
    registry.transition(slug, 'failed', { lastError: errorText(err) });
  }

  /**
   * Starts a brain through `start`, then records the build its image came from and, when its container changed, since
   * when. compose makes a new container only when the image or the brain's settings changed, so an unchanged id means
   * the brain was not restarted. An id that cannot be read counts as a change, since nothing says otherwise.
   */
  async function startAndRecord(slug, imageTag, readAccess, start) {
    const before = await backend.containerId(slug);
    await start();
    const [after, build] = await Promise.all([backend.containerId(slug), backend.imageBuild(imageTag)]);
    const changed = before === null || after === null || before !== after;
    registry.patch(slug, {
      build,
      startedReadAccess: readAccess,
      writtenChoices: null,
      ...(changed ? { updatedAt: iso(now()) } : {}),
    });
    return changed;
  }

  const buildName = (build) => (build ? build.slice(0, 9) : 'an unlabelled build');

  async function syncReadAccess(slug, say = () => {}) {
    let ans = null;
    try {
      ans = await backend.readReadAccess(slug);
    } catch {
      ans = null;
    }
    const valid = ans && ans.ok === true
      && (ans.mode === 'private' || ans.mode === 'public')
      && READ_ACCESS_SOURCES.has(ans.source);
    if (!valid) return 'unanswered';
    const r = registry.find(slug);
    if (!r || !r.choices) return 'answered';
    if (ans.source === 'owner') {
      const changed = r.choices.readAccess !== ans.mode
        || r.choices.leftPublicByUpgrade !== null
        || r.choices.closedByUpgrade !== null;
      if (changed) {
        const nextChoices = { ...r.choices, readAccess: ans.mode, leftPublicByUpgrade: null, closedByUpgrade: null };
        registry.patch(slug, { choices: nextChoices, writtenChoices: r.writtenChoices ?? r.choices });
        log(`[launcher] ${slug}: recorded owner's read access as ${ans.mode}`);
        say(`${slug}: recorded the owner's choice, ${ans.mode} (the record said ${r.choices.readAccess})`);
      }
    } else if (ans.mode !== r.choices.readAccess) {
      say(`${slug}: brain reports ${ans.mode} (${ans.source}), keeping record (${r.choices.readAccess})`);
    }
    return 'answered';
  }

  /**
   * The only way the launcher deletes a brain's data. A brain that starts over with empty data starts private, and its
   * owner opens it again from inside, so the record is private, with no upgrade mark, before anything is deleted. A
   * deletion that stops halfway then leaves no record that would open an empty brain. The other choices stay.
   */
  async function purgeAsPrivate(slug) {
    const r = registry.find(slug);
    if (r?.choices) {
      registry.patch(slug, {
        choices: { ...r.choices, readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: null },
        writtenChoices: r.writtenChoices ?? r.choices,
      });
    }
    await backend.purge(slug);
  }

  /**
   * The only path to `backend.create`. The question comes before the purge, which has the last word on read access. The
   * brain's data is empty here, so this is also the only place that gives a brain its firmware from the config.
   */
  async function runCreate(slug, ownerPubkey, imageTag, setPhase, { purgeFirst = false, askBeforePurge = false } = {}) {
    try {
      const { choices: initialChoices } = registry.find(slug);
      validateChoices(initialChoices);
      if (purgeFirst) {
        if (askBeforePurge) await syncReadAccess(slug);
        setPhase('deleting the old data');
        await purgeAsPrivate(slug);
      }
      registry.patch(slug, {
        choices: { ...registry.find(slug).choices, firmware: getConfig().newBrainFirmware ?? 'v1' },
      });
      const { choices } = registry.find(slug);
      validateChoices(choices);
      setPhase('starting');
      await startAndRecord(slug, imageTag, choices.readAccess, () => backend.create({ slug, ownerPubkey, imageTag, choices, onPhase: setPhase }));
      registry.transition(slug, 'running', { everRunning: true, lastError: null });
    } catch (err) {
      fail(slug, err);
      throw err;
    }
  }

  async function runRestore(slug, imageTag, setPhase) {
    try {
      const r = registry.find(slug);
      validateChoices(r.choices);
      await startAndRecord(
        slug,
        imageTag,
        r.choices.readAccess,
        () => backend.restore({
          slug,
          imageTag,
          choices: r.choices,
          expectedChoices: r.writtenChoices ?? r.choices,
          onPhase: setPhase,
        }),
      );
      return true;
    } catch (err) {
      fail(slug, err);
      throw err;
    }
  }

  const choicesView = (r) => ({
    readAccess: r.choices?.readAccess ?? null,
    leftPublicByUpgrade: r.choices?.leftPublicByUpgrade ?? null,
    closedByUpgrade: r.choices?.closedByUpgrade ?? null,
    closedByUpgradeDone: Boolean(r.choices?.closedByUpgrade && r.startedReadAccess === 'private'),
  });

  function sayUpgradeMarks(say) {
    const live = registry.live();
    const leftOpen = [];
    const closedDone = [];
    const stillOpenUpdate = [];
    const stillOpenRetry = [];
    const notRunning = [];
    for (const r of live) {
      if (r.choices?.leftPublicByUpgrade) {
        leftOpen.push(r.slug);
      } else if (r.choices?.closedByUpgrade) {
        if (r.startedReadAccess === 'private') closedDone.push(r.slug);
        else if (r.status === 'running') stillOpenUpdate.push(r.slug);
        else if (r.status === 'failed') stillOpenRetry.push(r.slug);
        else notRunning.push(r.slug);
      }
    }
    if (leftOpen.length) say(`left public by upgrade: ${leftOpen.join(', ')}`);
    if (closedDone.length) say(`closed by upgrade: ${closedDone.join(', ')}`);
    if (stillOpenUpdate.length) say(`marked private, still open until its next update: ${stillOpenUpdate.join(', ')}`);
    if (stillOpenRetry.length) say(`marked private, not confirmed closed until it is started again with Retry: ${stillOpenRetry.join(', ')}`);
    if (notRunning.length) say(`marked private, not running: ${notRunning.join(', ')}`);
  }

  return {
    /** Resolves when no work is left. */
    async idle() {
      while (jobs.size > 0) await Promise.allSettled([...jobs]);
    },

    /**
     * Settles every live record that predates the choices object, synchronously before the launcher listens or accepts
     * commands. Records that already hold choices are untouched. Invalid keepPublicAtUpgrade entries stop startup before
     * any record is marked, and a registry write error propagates so startup stops.
     */
    adoptOldRecords() {
      const live = registry.live();
      const toMark = live.filter((r) => !r.choices);
      if (toMark.length === 0) return;

      const keepList = keepPublicAtUpgradeList(getConfig(), log);
      const liveBySlug = new Map(live.map((r) => [r.slug, r]));
      for (const name of keepList) {
        if (!liveBySlug.has(name)) {
          throw new Error(`keepPublicAtUpgrade: unknown brain ${JSON.stringify(name)}; names must match the first column of cli.js list exactly`);
        }
      }
      const keepSet = new Set(keepList);
      for (const name of keepSet) {
        if (liveBySlug.get(name).choices) {
          log(`[launcher] ${JSON.stringify(name)} in keepPublicAtUpgrade is already marked; left unchanged`);
        }
      }
      const day = iso(now()).slice(0, 10);
      let closedCount = 0;
      let keptPublicCount = 0;
      for (const r of toMark) {
        let publishLocalOnly = 'true';
        try {
          const raw = backend.readPublishLocalOnly(r.slug);
          if (raw !== null && raw !== undefined) {
            const cleaned = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
            if (/[\r\n]/.test(cleaned)) {
              log(`[launcher] ${r.slug}: publishLocalOnly in .env is not a single line; defaulting to true`);
              publishLocalOnly = 'true';
            } else {
              publishLocalOnly = cleaned;
            }
          }
        } catch (err) {
          log(`[launcher] ${r.slug}: could not read .env (${errorText(err)}); defaulting publishLocalOnly to true`);
        }
        const keepOpen = keepSet.has(r.slug);
        const choices = keepOpen
          ? { readAccess: 'public', leftPublicByUpgrade: day, closedByUpgrade: null, publishLocalOnly, firmware: 'v1' }
          : { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: day, publishLocalOnly, firmware: 'v1' };
        registry.patch(r.slug, { choices });
        if (keepOpen) {
          keptPublicCount++;
          log(`[launcher] marked ${JSON.stringify(r.slug)} as public (leftPublicByUpgrade ${day})`);
        } else {
          closedCount++;
          log(`[launcher] marked ${JSON.stringify(r.slug)} as private (closedByUpgrade ${day})`);
        }
      }
      log(`[launcher] marking done: ${closedCount} private, ${keptPublicCount} kept public`);
    },

    list() {
      const { allowlist } = getConfig();
      return registry.live().map((r) => ({
        slug: r.slug,
        ownerPubkey: r.ownerPubkey,
        ownerLabel: allowlist.find((a) => a.pubkey === r.ownerPubkey)?.label ?? UNKNOWN_OWNER,
        status: r.status,
        createdAt: r.createdAt,
        reapAfter: r.reapAfter,
        build: r.build ?? null,
        updatedAt: r.updatedAt ?? null,
        url: urlOf(r.slug),
        phase: work.get(r.slug) ?? null,
        queued: queue.isWaiting(r.slug),
        firmware: firmwareOf(r.choices),
        ...choicesView(r),
      }));
    },

    detail(owner, slug) {
      const r = owned(owner, slug);
      return {
        slug,
        status: r.status,
        imageTag: r.imageTag,
        build: r.build ?? null,
        updatedAt: r.updatedAt ?? null,
        lastError: r.lastError,
        createdAt: r.createdAt,
        reapAfter: r.reapAfter,
        url: urlOf(slug),
        logTail: backend.readLog(slug),
        neo4jPassword: backend.readPassword(slug),
        ...choicesView(r),
      };
    },

    /** Status words only: what the page polls without asking for a signature. */
    publicStatus(slug) {
      const r = registry.find(slug);
      if (!r) return null;
      return { slug, status: r.status, phase: work.get(slug) ?? null, queued: queue.isWaiting(slug) };
    },

    askAllowed(domain) {
      const suffix = `.${getConfig().baseDomain}`;
      if (typeof domain !== 'string' || !domain.endsWith(suffix)) return false;
      const slug = domain.slice(0, -suffix.length);
      if (slug.includes('.')) return false;
      return registry.find(slug)?.status === 'running';
    },

    /** New brain, or retry when the signer owns a failed one under this name. */
    async create(owner, slug, { publishOutside = false } = {}) {
      const bad = checkSlug(slug);
      if (bad) throw new Refusal(400, bad.code, bad.message);
      const disk = await freeDiskGb();

      const existing = registry.find(slug);
      const retrying = existing && existing.status === 'failed' && existing.ownerPubkey === owner;
      if (existing && !retrying) {
        throw new Refusal(409, 'slug-taken', `The name ${slug} is taken. A name stays taken until its data is deleted.`);
      }
      if (work.has(slug)) throw new Refusal(409, 'busy', `${slug} is busy. Wait for it to finish.`);
      refuseOverCaps(owner, occupying(slug), disk);

      const { imageTag } = getConfig();
      if (retrying) {
        const { everRunning } = existing;
        registry.transition(slug, 'creating', { lastError: null, imageTag });
        schedule(slug, 'starting', async (setPhase) => {
          if (everRunning) {
            await runRestore(slug, imageTag, setPhase);
            registry.transition(slug, 'running', { lastError: null });
          } else {
            await runCreate(slug, owner, imageTag, setPhase, { purgeFirst: true, askBeforePurge: true });
          }
        });
      } else {
        const publishLocalOnly = publishOutside === true ? 'false' : 'true';
        const choices = {
          readAccess: 'private',
          leftPublicByUpgrade: null,
          closedByUpgrade: null,
          publishLocalOnly,
          firmware: 'v1', // until runCreate sets it
        };
        registry.add({
          slug, ownerPubkey: owner, status: 'creating', imageTag, createdAt: iso(now()),
          destroyedAt: null, reapAfter: null, lastError: null, everRunning: false, choices,
        });
        schedule(slug, 'starting', (setPhase) => runCreate(slug, owner, imageTag, setPhase));
      }
      return { slug, status: 'creating' };
    },

    async destroy(owner, slug) {
      const r = owned(owner, slug);
      if (work.has(slug)) throw new Refusal(409, 'busy', `${slug} is busy. Wait for it to finish.`);
      if (r.status !== 'running' && r.status !== 'failed') {
        throw new Refusal(409, 'wrong-state', `${slug} is ${r.status}, so it cannot be destroyed now.`);
      }
      // A brain that has run holds real data, so it gets the grace period even if it has since failed.
      const noGrace = r.status === 'failed' && !r.everRunning;
      schedule(slug, 'destroying', async () => {
        try {
          await syncReadAccess(slug);
          if (noGrace) {
            await purgeAsPrivate(slug);
            registry.transition(slug, 'destroyed', { destroyedAt: iso(now()) });
          } else {
            await backend.destroy(slug);
            registry.transition(slug, 'stopped', {
              destroyedAt: iso(now()),
              reapAfter: iso(now() + getConfig().graceDays * DAY_MS),
            });
          }
        } catch (err) {
          registry.patch(slug, { lastError: errorText(err) });
          throw err;
        }
      });
      return { slug, status: r.status, phase: 'destroying' };
    },

    async restore(owner, slug) {
      const r = owned(owner, slug);
      if (r.status !== 'stopped') throw new Refusal(409, 'wrong-state', `${slug} is ${r.status}, so there is nothing to restore.`);
      if (Date.parse(r.reapAfter) <= now()) throw new Refusal(409, 'grace-over', `The grace period for ${slug} is over.`);
      refuseOverCaps(owner, occupying(slug), await freeDiskGb());
      schedule(slug, 'restoring', async (setPhase) => {
        await runRestore(slug, r.imageTag, setPhase);
        registry.transition(slug, 'running', { destroyedAt: null, reapAfter: null, lastError: null });
      });
      return { slug, status: r.status, phase: 'restoring' };
    },

    /** From stopped: delete the kept data now and create the brain again under the same name. */
    async startFresh(owner, slug) {
      const r = owned(owner, slug);
      if (r.status !== 'stopped') throw new Refusal(409, 'wrong-state', 'Only a stopped brain can start fresh. Destroy it first.');
      if (work.has(slug)) throw new Refusal(409, 'busy', `${slug} is busy. Wait for it to finish.`);
      refuseOverCaps(owner, occupying(slug), await freeDiskGb());
      const { imageTag } = getConfig();
      registry.transition(slug, 'creating', {
        imageTag, createdAt: iso(now()), destroyedAt: null, reapAfter: null, lastError: null, everRunning: false,
      });
      schedule(slug, 'deleting the old data', (setPhase) => runCreate(slug, owner, imageTag, setPhase, { purgeFirst: true }));
      return { slug, status: 'creating' };
    },

    /** Deletes the data of brains past their grace period. Returns the slugs it deleted. */
    async reap() {
      const reaped = [];
      const due = registry.live().filter((r) => r.status === 'stopped' && Date.parse(r.reapAfter) <= now());
      await Promise.all(due.map((r) => schedule(r.slug, 'deleting', async () => {
        await purgeAsPrivate(r.slug);
        registry.transition(r.slug, 'destroyed');
        reaped.push(r.slug);
      })));
      return reaped;
    },

    /**
     * Pulls the image once, then starts each running brain on it in turn, stopping at the first that does not come back.
     * A brain already on the pulled image is not restarted: compose leaves its container alone. Says which is which.
     */
    async roll(imageTag, say = () => {}) {
      let build;
      try {
        say(`pulling ${imageTag}`);
        build = await queue.enqueue('roll', async () => {
          await backend.pullImages(imageTag);
          return backend.imageBuild(imageTag);
        });
      } catch (err) {
        say(`the pull failed: ${errorText(err)}`);
        sayUpgradeMarks(say);
        return { ok: false, error: errorText(err) };
      }
      const rolled = [];
      const unchanged = [];
      const unanswered = [];
      for (const { slug } of registry.live().filter((r) => r.status === 'running')) {
        const outcome = await queue.enqueue(slug, async () => {
          const r = registry.find(slug);
          if (r?.status !== 'running' || work.has(slug)) return 'skipped';
          work.set(slug, 'updating');
          try {
            say(`updating ${slug}`);
            if ((await syncReadAccess(slug, say)) === 'unanswered') unanswered.push(slug);
            const cur = registry.find(slug);
            const changed = await startAndRecord(
              slug,
              imageTag,
              cur.choices.readAccess,
              () => backend.restore({
                slug,
                imageTag,
                choices: cur.choices,
                expectedChoices: cur.writtenChoices ?? cur.choices,
                onPhase: (p) => work.set(slug, p),
                onReplaced: (vars) => say(`${slug}: replaced ${vars.join(', ')} in .env from the record`),
              }),
            );
            registry.patch(slug, { imageTag, lastError: null });
            say(changed ? `${slug}: restarted on ${buildName(build)}` : `${slug}: already on ${buildName(build)}, not restarted`);
            return changed ? 'rolled' : 'unchanged';
          } catch (err) {
            fail(slug, err);
            say(`${slug} did not come back: ${errorText(err)}`);
            return 'failed';
          } finally {
            work.delete(slug);
          }
        });
        if (outcome === 'failed') {
          if (unanswered.length) say(`read access unanswered: ${unanswered.join(', ')}`);
          sayUpgradeMarks(say);
          return { ok: false, failed: slug, rolled, unchanged, build };
        }
        if (outcome === 'rolled') rolled.push(slug);
        if (outcome === 'unchanged') unchanged.push(slug);
      }
      say(`done: ${rolled.length} restarted, ${unchanged.length} not restarted`);
      if (unanswered.length) say(`read access unanswered: ${unanswered.join(', ')}`);
      sayUpgradeMarks(say);
      return { ok: true, rolled, unchanged, build };
    },

    /**
     * Runs when the launcher starts, and by hand: puts the world back in line with the registry. A brain with work under
     * way is left to that work.
     */
    async reconcile() {
      for (const r of registry.live()) {
        if (r.status === 'creating' && !work.has(r.slug)) {
          registry.transition(r.slug, 'failed', { lastError: 'The launcher restarted while this brain was being created.' });
        }
      }
      for (const { slug } of registry.live().filter((b) => b.status === 'running' && !work.has(b.slug))) {
        await queue.enqueue(slug, async () => {
          const r = registry.find(slug);
          if (r?.status !== 'running' || work.has(slug)) return;
          try {
            await backend.ensureUp({
              slug,
              imageTag: r.imageTag,
              choices: r.choices,
              expectedChoices: r.writtenChoices ?? r.choices,
            });
            if (r.writtenChoices) registry.patch(slug, { writtenChoices: null });
          } catch (err) {
            log(`[launcher] reconcile ${slug}: ${errorText(err)}`);
            fail(slug, err);
          }
        });
      }
    },
  };
}

module.exports = { createBrains };
