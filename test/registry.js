'use strict';
/**
 * The gate's suite registry — honest-test-gate #1, ADR honest-test-gate/0001 §3.
 *
 * ONE ordered list. Since test-gate-speed #1 (ADR test-gate-speed/0001) every suite runs in
 * a fresh process of its own, several at a time, so the order is only the order suites
 * start in and are listed in; no suite may rely on another having run. Adding a suite is
 * one line here; the engine (test/helpers/gateRunner.js) derives every summary line and
 * every total from this list, so nothing else needs to agree with it.
 *
 *   { file, skipNote? }  file is resolved against test/; skipNote is the reason printed
 *                        when the whole suite skipped (e.g. no live stack).
 *   { file, expand }     the same, and every *.test.js under test/<expand>/ also runs as a
 *                        suite of its own, right after it (ADR test-gate-speed/0001
 *                        Decision 3). Only operations.test.js has one.
 *   { file, shares: n }  one file run as n suites side by side, <name>/share-<i>-of-<n>, each with every n-th test
 *                        (ADR test-gate-speed/0001 Amendment 6). For a suite too long for one CI part. A test added
 *                        to the file lands in a share by its place; the suite picks its tests with takeShare().
 *
 * Every entry has a file: a function can't be handed to another process. The config smoke
 * check, once a { name, run } entry here, is test/config-loading.test.js.
 *
 * Every test/*.test.js file must be in `suites` or in `excluded` with a reason —
 * test/stack-free-npm-test.test.js G5 fails otherwise, so a suite can never be written
 * and then silently never run.
 */

const suites = [
  // The config smoke check, first as it always was (its two relay keys are set in test/test.js).
  { file: 'config-loading.test.js' },
  { file: 'profile-tags.test.js', skipNote: 'control panel not reachable' },
  { file: 'profile-tags-publish.test.js', skipNote: 'preconditions not met' },
  { file: 'tag-detail.test.js', skipNote: 'control panel not reachable' },
  { file: 'tag-detail-publish.test.js', skipNote: 'preconditions not met' },
  { file: 'tag-detail-write.test.js', skipNote: 'control panel not reachable' },
  { file: 'tag-detail-write-publish.test.js', skipNote: 'preconditions not met' },
  { file: 'tag-index.test.js', skipNote: 'control panel not reachable' },
  { file: 'tag-index-publish.test.js', skipNote: 'preconditions not met' },
  { file: 'authored-tagging.test.js', skipNote: 'control panel not reachable' },
  { file: 'authored-tagging-publish.test.js', skipNote: 'preconditions not met' },
  { file: 'profile-tag-polish.test.js', skipNote: 'control panel not reachable' },
  { file: 'profile-tag-polish-publish.test.js', skipNote: 'preconditions not met' },
  { file: 'search-result-parity.test.js' },
  { file: 'search-results-url.test.js' },
  { file: 'pin-a-tag.test.js', skipNote: 'control panel not reachable' },
  { file: 'pin-a-tag-publish.test.js', skipNote: 'preconditions not met' },
  { file: 'tl-publication-from-pins.test.js', skipNote: 'control panel not reachable' },
  { file: 'tl-publication-from-pins-publish.test.js', skipNote: 'preconditions not met' },
  { file: 'customize-pin-curation-publish.test.js', skipNote: 'preconditions not met' },
  { file: 'most-pinned-tag-index.test.js', skipNote: 'control panel not reachable' },
  { file: 'most-pinned-tag-index-publish.test.js', skipNote: 'preconditions not met' },
  { file: 'tag-detail-curated-view-and-pin-polish.test.js', skipNote: 'control panel not reachable' },
  { file: 'tag-detail-curated-view-and-pin-polish-publish.test.js', skipNote: 'preconditions not met' },
  { file: 'restore-historical-data-and-fix-tl-author-filter.test.js', skipNote: 'control panel not reachable' },
  { file: 'treasure-maps-router-preset.test.js' },
  { file: 'scheduled-search-and-house-scores-refresh.test.js' },
  { file: 'strfry-router-first-boot-config.test.js' },
  { file: 'per-query-neo4j-timeout-safety-net.test.js' },
  { file: 'nip05-checkmark-verification.test.js' },
  { file: 'publish-export-a-concept.test.js' },
  { file: 'community-reference-nostr-relay-stub.test.js' },
  { file: 'nip51-list-export-from-pins.test.js', skipNote: 'control panel not reachable' },
  { file: 'nip51-list-export-from-pins-publish.test.js', skipNote: 'preconditions not met' },
  { file: 'pin-detail-into-tag-pinned-tab.test.js' },
  { file: 'collapse-into-export-concept.test.js' },
  { file: 'login-failure-and-tag-collapse.test.js' },
  { file: 'header-conceptgraph-tag.test.js' },
  { file: 'create-concept-duplicate-check.test.js' },
  { file: 'community-reference-superset-link.test.js' },
  { file: 'graperank-shared-csv-race.test.js' },
  { file: 'community-class-thread-pull.test.js' },
  { file: 'task-queue-bullmq.test.js' },
  { file: 'task-queue-neo4j-resource-class.test.js' },
  { file: 'entrypoint-template-rendering.test.js' },
  { file: 'bullboard-admin-access.test.js' },
  { file: 'admin-tools-dashboard-panel.test.js' },
  { file: 'create-tapestry.test.js' },
  { file: 'reconciliation-incremental-mode.test.js' },
  { file: 'generalized-task-scheduler.test.js' },
  { file: 'reconciliation-rearchitecture.test.js' },
  { file: 'scheduled-tasks-with-arguments.test.js' },
  { file: 'manual-task-retrigger-after-finish.test.js' },
  { file: 'scheduled-task-timeout-propagation.test.js' },
  { file: 'kill-timeout-orphans-by-default.test.js' },
  { file: 'task-queue-semaphore-protection-audit.test.js' },
  { file: 'profile-follows-list.test.js' },
  { file: 'profile-website-link.test.js' },
  { file: 'profile-verified-followers-count.test.js' },
  { file: 'profile-followers-list.test.js' },
  { file: 'profile-verified-reporters-count.test.js' },
  { file: 'verified-reporters-membership-data.test.js' },
  { file: 'verified-reporters-list-page.test.js' },
  { file: 'profile-verified-counts-owner-pov.test.js' },
  { file: 'profile-verified-counts-explainer-and-alarm.test.js' },
  { file: 'search-api-result-type-settings.test.js' },
  { file: 'trusted-list-pin-publish-blockers.test.js' },
  { file: 'nostr-user-tag-hybrid-ea-writer.test.js' },
  { file: 'reputation-info-popup.test.js' },
  { file: 'live-feed-read-path.test.js' },
  { file: 'live-feed-feed-page.test.js' },
  { file: 'note-surfaces-read-path.test.js' },
  { file: 'note-surfaces-ui.test.js' },
  { file: 'event-page-read-path.test.js' },
  { file: 'event-page-ui.test.js' },
  { file: 'verified-reporters-report-columns.test.js' },
  { file: 'profile-identity-details-popover.test.js' },
  { file: 'profile-follows-hops.test.js' },
  { file: 'profile-hops-path.test.js' },
  { file: 'tag-read-union.test.js' },
  { file: 'b-tag-primitive.test.js' },
  { file: 'b-tag-seeds.test.js' },
  { file: 'dual-z-writer.test.js' },
  { file: 'open-ranking-stats.test.js' },
  { file: 'open-ranking-search.test.js' },
  { file: 'open-ranking-rank.test.js' },
  { file: 'open-ranking-followers-muters.test.js' },
  { file: 'verified-muters-read-api.test.js' },
  { file: 'verified-muters-profile-surface.test.js' },
  { file: 'event-tagging-core.test.js' },
  { file: 'event-tagging-spec.test.js' },
  { file: 'global-publish-gate.test.js' },
  { file: 'publish-switch-owner.test.js' },
  { file: 'publish-switch-uploads.test.js' },
  { file: 'event-tagging-firmware-seed.test.js' },
  { file: 'event-tagging-read-api.test.js' },
  { file: 'event-tagging-write-path.test.js' },
  { file: 'event-tagging-read-viewer-stance.test.js' },
  { file: 'event-tag-note-affordance-ui.test.js' },
  { file: 'tag-actions-menu-ui.test.js' },
  { file: 'tagging-raw-event-inspector-ui.test.js' },
  { file: 'note-tagging-raw-events-inspector-ui.test.js' },
  { file: 'note-tagging-raw-events-inspector-http.test.js', skipNote: 'preconditions not met' },
  { file: 'event-tagging-for-tag.test.js' },
  { file: 'unified-tag-index.test.js' },
  { file: 'event-tagging-notes-by-author.test.js' },
  { file: 'unified-tags-directory.test.js' },
  { file: 'profile-authored-notes-ui.test.js' },
  { file: 'notes-replies-toggle.test.js' },
  { file: 'feed-pagination.test.js' },
  { file: 'profile-content-card.test.js' },
  { file: 'tag-applicability.test.js' },
  { file: 'tag-applicability-picker.test.js' },
  { file: 'note-trusted-list.test.js' },
  { file: 'profile-tag-consume-by-a-coordinate.test.js' },
  { file: 'pov-selectable-tag-surfaces.test.js' },
  { file: 'pov-resolution-status.test.js' },
  { file: 'pov-rank-threshold-key.test.js' },
  { file: 'pov-notice-text.test.js' },
  { file: 'pov-state-unification.test.js' },
  { file: 'applicability-republish.test.js' },
  { file: 'harness-lint.test.js' },
  { file: 'protocols-index.test.js' },
  { file: 'harness-stats.test.js' },
  { file: 'session-start.test.js' },
  { file: 'ledger-row-ids.test.js' },
  { file: 'rollup-scanners.test.js' },
  { file: 'stack-free-npm-test.test.js' },
  { file: 'ci-test-job.test.js' },
  { file: 'workflow-hardening.test.js' },
  { file: 'sync-panel-tag-filters.test.js' },
  { file: 'router-stream-tag-filters.test.js' },
  { file: 'deploy-safety-status.test.js', skipNote: 'preconditions not met' },
  { file: 'deploy-safety-sees-installs.test.js' },
  { file: 'safe-to-merge-check.test.js' },
  { file: 'next-task-countdown.test.js' },
  { file: 'close-unauth-write-surface.test.js' },
  { file: 'neo4j-query-public-reads.test.js' },
  { file: 'default-deny-mutations.test.js' },
  { file: 'login-signature-verification.test.js' },
  { file: 'publish-event-signature-verification.test.js' },
  { file: 'users-page-neo4j-endpoint.test.js' },
  { file: 'strfry-wipe-owner-gate.test.js' },
  { file: 'strfry-router-owner-gate.test.js' },
  { file: 'strfry-router-value-hardening.test.js' },
  { file: 'strfry-router-saved-state.test.js' },
  { file: 'router-config-reload-in-place.test.js' },
  { file: 'router-stream-limit-on-connect.test.js' },
  { file: 'negentropy-sync-presets.test.js' },
  { file: 'relationship-primitives.test.js', skipNote: 'preconditions not met' },
  { file: 'relationship-primitives-probe.test.js', skipNote: 'preconditions not met' },
  { file: 'event-less-create-set.test.js', skipNote: 'preconditions not met' },
  { file: 'strfry-write-assertion-bracket.test.js', skipNote: 'preconditions not met' },
  { file: 'move-nodes-between-sets-ui.test.js', skipNote: 'preconditions not met' },
  { file: 'capture-a-goal-and-see-it.test.js', skipNote: 'preconditions not met' },
  { file: 'firmware-concept-elements-sets.test.js', skipNote: 'preconditions not met' },
  { file: 'tapestry-per-concept-detail-views.test.js', skipNote: 'preconditions not met' },
  { file: 'structures-the-brain-can-trust.test.js', skipNote: 'preconditions not met' },
  { file: 'break-a-goal-into-pieces.test.js', skipNote: 'preconditions not met' },
  { file: 'attach-the-world.test.js', skipNote: 'preconditions not met' },
  { file: 'sessions-read-the-brain.test.js', skipNote: 'preconditions not met' },
  { file: 'the-proposal-loop.test.js', skipNote: 'preconditions not met' },
  { file: 'teach-it-what-matters.test.js', skipNote: 'preconditions not met' },
  { file: 'the-brain-survives.test.js', skipNote: 'preconditions not met' },
  { file: 'operational-direction.test.js', skipNote: 'preconditions not met' },
  { file: 'store-the-four-when-a-goal-is-captured-or-updated.test.js', skipNote: 'preconditions not met' },
  { file: 'return-the-four-on-every-read-surface.test.js', skipNote: 'preconditions not met' },
  { file: 'show-the-four-on-the-goal-screens-that-already-exist.test.js', skipNote: 'preconditions not met' },
  { file: 'in-app-badged-ta-avatar.test.js' },
  { file: 'recognizable-published-ta-profile.test.js' },
  { file: 'stamped-composite-avatar.test.js' },
  { file: 'tapestry-key-put-await.test.js' },
  { file: 'offload-guard.test.js' },
  { file: 'add-a-concept-to-a-tapestry.test.js' },
  { file: 'take-a-concept-back-out.test.js' },
  { file: 'brain-first-tapestry-authoring.test.js' },
  { file: 'graph-only-concepts-in-tapestries.test.js' },
  { file: 'tapestries-under-another-concept.test.js' },
  { file: 'tapestries-pages-read-graph.test.js' },
  // firmware-from-file #4: after a real import, the Import from file dialog names each node whose stored Tapestry JSON
  // wasn't rebuilt, and says nothing when every one was (ADR firmware-from-file/0003 Decision 4). Stack-free, rendered in
  // Node. The import's own suites are under test/operations/import/ (file-rebuild-*.test.js).
  { file: 'tapestry-import-file-dialog.test.js' },
  { file: 'b-coverage-audit-and-disposition.test.js' },
  { file: 'adoption-candidates-queue.test.js' },
  { file: 'inverse-queue-publish-candidates.test.js' },
  { file: 'publish-time-default-stamping.test.js' },
  { file: 'trusted-dictionary.test.js' },
  { file: 'dictionary-concepts.test.js' },
  { file: 'dictionary-entry.test.js' },
  { file: 'dictionary-managed-by.test.js' },
  { file: 'dictionary-new-concept.test.js' },
  { file: 'dictionary-gum2.test.js' },
  { file: 'dictionary-wired-create.test.js' },
  { file: 'dictionary-edit-concept.test.js' },
  { file: 'dictionary-resync-concept.test.js' },
  { file: 'dictionary-github-account.test.js' },
  { file: 'dictionary-v4v-song.test.js' },
  { file: 'adoption-twins.test.js' },
  { file: 'adoption-raw-event-view.test.js' },
  { file: 'state-on-concept-page.test.js' },
  { file: 'shared-by-me.test.js' },
  { file: 'retire-offering-vocabulary.test.js' },
  { file: 'site-trust-signals.test.js' },
  { file: 'llms-txt.test.js' },
  { file: 'information-for-agents.test.js' },
  { file: 'live-link-checks.test.js' },
  { file: 'tl-membership-method-selector.test.js' },
  { file: 'tl-weighted-sum-method.test.js' },
  { file: 'tl-certainty-method.test.js' },
  { file: 'tl-treasure-map-panel.test.js' },
  { file: 'tl-treasure-map-optin-publish.test.js' },
  { file: 'neo4j-sizing-override.test.js' },
  { file: 'brains-launcher-repo.test.js' },
  { file: 'brains-roll-script.test.js' },
  { file: 'brains-launcher-service.test.js' },
  { file: 'read-access-doors.test.js' },
  { file: 'score-auto-sync.test.js' },
  { file: 'relay-scan-bounds.test.js' },
  { file: 'profile-lookup-bounds.test.js' },
  { file: 'honest-broadcast-reporting.test.js' },
  { file: 'honest-publish-reporting.test.js' },
  { file: 'honest-publish-reporting-ci-guard.test.js' },
  { file: 'not-yet-shared-filter.test.js', skipNote: 'preconditions not met' },
  { file: 'share-from-shared-by-me.test.js' },
  { file: 'treasure-map-relay-presence.test.js' },
  { file: 'treasure-map-relay-sync.test.js' },
  { file: 'treasure-map-panel-summary.test.js' },
  { file: 'add-node-as-element-restore.test.js' },
  { file: 'concept-count-canonical.test.js' },
  { file: 'summaries-element-count.test.js' },
  { file: 'audit-elements-walk-down.test.js' },
  { file: 'dlist-curation-tl-panel.test.js' },
  { file: 'dlist-curation-header-endpoint.test.js' },
  { file: 'dlist-curation-panel.test.js' },
  { file: 'dlist-curation-map-entries.test.js' },
  { file: 'dlist-curation-merge-preserve.test.js' },
  { file: 'my-curated-dlists-page.test.js' },
  { file: 'my-curated-dlists-headers.test.js' },
  { file: 'my-curated-dlists-items.test.js' },
  { file: 'curated-dlist-update-pointer-switch.test.js' },
  { file: 'curated-dlist-update-read-only-curation.test.js' },
  { file: 'curated-dlist-update-curation-method.test.js' },
  { file: 'curated-dlist-update-update-preview.test.js' },
  { file: 'curated-dlist-update-publish.test.js' },
  { file: 'assistant-setup-state.test.js' },
  { file: 'assistant-publish-relays.test.js' },
  { file: 'one-default-assistant-profile.test.js' },
  { file: 'my-assistant-page.test.js' },
  { file: 'one-writer-assistant-profile.test.js' },
  { file: 'gate-result-record.test.js' },
  { file: 'suite-env-changes.test.js' },
  { file: 'harden-user-data-error-path.test.js' },
  { file: 'harden-compute-endpoint.test.js' },
  { file: 'shared-concepts-row-detail.test.js' },
  { file: 'nip05-ssrf-guard.test.js' },
  { file: 'author-scoped-inspection-roster.test.js' },
  { file: 'author-scoped-inspection-views.test.js' },
  { file: 'setup-status.test.js' },
  { file: 'setup-alert.test.js' },
  { file: 'setup-alert-polish.test.js' },
  { file: 'setup-create-account.test.js' },
  { file: 'setup-open-sign-up.test.js' },
  { file: 'assistant-management-page.test.js' },
  { file: 'assistant-alert.test.js' },
  { file: 'assistant-attention.test.js' },
  { file: 'assistant-identification-tags-page.test.js' },
  { file: 'assistant-taggings-publish.test.js' },
  { file: 'negentropy-sync-input.test.js' },
  { file: 'negentropy-sync-access.test.js' },
  { file: 'auth-path-case.test.js' },
  { file: 'task-routes-owner-admin.test.js' },
  { file: 'auth-head-requests.test.js' },
  // src/app.js builds the whole app and bin/control-panel.js starts it. Stack-free: the real app in a child process,
  // with an in-memory session store.
  { file: 'app-build.test.js' },
  // security-auth-exposure #30 (ADR 0011): the sign-in handshake answers every key alike until a signature is checked.
  // Stack-free: the real app in child processes (test/helpers/builtApp.js), and real sign-ins.
  { file: 'sign-in-handshake.test.js' },
  // security-auth-exposure #30 (ADR 0011): a request from another origin has no session, is no local caller and may send
  // no credentials. Stack-free, as above.
  { file: 'own-origin.test.js' },
  // security-auth-exposure #31 (ADR 0012): who may read a brain, where the setting is found, and what the first start
  // records. Stack-free: child processes with a temp folder each, and the real app for the owner's route.
  { file: 'read-access-policy.test.js' },
  // What a private brain answers, to whom, and what a public one still answers. Stack-free: the real app over HTTP.
  { file: 'read-access-gate.test.js' },
  // Story security-auth-exposure #38: the older pages by their files' names. Stack-free: the real app over HTTP.
  { file: 'older-pages.test.js' },
  // The sign-in page of a private brain and the address it returns to. Stack-free: the real page and providers, rendered
  // in Node with a stand-in server.
  { file: 'sign-in-return.test.js' },
  // The owner's notice on a brain that an upgrade left public. Stack-free: the real component and providers, rendered in
  // Node, over the real app.
  { file: 'read-access-notice.test.js' },
  // security-auth-exposure #33 (ADR 0014): the setting that keeps the session cookie to HTTPS. Stack-free: the real app in
  // child processes, with an in-memory session store.
  { file: 'session-cookie.test.js' },
  // security-auth-exposure #34 (ADR 0015): the owner opens and closes a brain on Settings → Accounts, an admin sees it, and
  // who may ask the route. Stack-free: the real component, notice and providers, rendered in Node, over the real app.
  { file: 'read-access-switch.test.js' },
  // security-auth-exposure #35 (ADR 0016): passkey sign-in. The setting and its address, the file passkeys are kept in, the
  // one-time link and the audit file. Stack-free: no request, no library, a temp folder for each test.
  { file: 'passkey-files.test.js' },
  // The same story over the real app in child processes, with a stand-in device: the routes, the sessions, and the setting off.
  { file: 'passkey-sign-in.test.js' },
  // The host's command, run as a program beside a running app.
  { file: 'passkey-command.test.js' },
  // security-auth-exposure #36 (ADR 0016): the pages for a passkey, rendered in Node over the real app and a stand-in device.
  { file: 'passkey-pages.test.js' },
  // security-auth-exposure #37: signing out loads the page again, and a sign-out that failed says so. The real providers and
  // sign-in page, rendered in Node over the real app.
  { file: 'sign-out.test.js' },
  // security-auth-exposure #8 — the admin-action sweep: one total route table, default-deny (ADR 0005). The structural
  // half (route-walk coverage, AC-6, resolver agreement) and the behavioural half (AC-1/2/3/4/5/7 + the two owner-only
  // parameter rules) through the real middleware and the conf seam. The named half pins class-A members and the two
  // closed reads by name, so it ships only in the same commit as the fix (disclosure).
  { file: 'admin-action-sweep.test.js' },
  { file: 'admin-action-sweep-access.test.js' },
  { file: 'admin-action-sweep-named.test.js' },
  // security-auth-exposure #31 (ADR 0012) — the read-access sweep: every route, static folder and mount, read from the real
  // app and asked over HTTP as five callers, on a private brain and on a public one. A door that answers a stranger on a
  // private brain fails it by name, unless the list of what is open names it with a reason. Stack-free: one child process.
  { file: 'read-access-sweep.test.js' },
  // graph-operations-first-slice #125: the legacy routes that write the concept graph, run code, control services, sign
  // or hold keys are the owner's alone, and an admin's write Cypher is refused (ADR graph-operations-first-slice/0125).
  // Stack-free: the real middleware in front of markers in a child process; queryPost with the driver stubbed.
  { file: 'legacy-routes-owner-only.test.js' },
  // security-auth-exposure #9 — the config reader logs key names, never values (ngit c549202b).
  { file: 'config-secret-logging.test.js' },
  // security-auth-exposure #18: the two task reads that answer process command lines are the owner's side's.
  { file: 'task-process-reads-owner.test.js' },
  // security-auth-exposure #10 — sourcing the config file never puts its contents in a log.
  { file: 'config-source-stderr.test.js' },
  // security-auth-exposure #11 — a config file bash can't parse never reaches a log (ADR 0006).
  { file: 'config-parse-leak.test.js' },
  // security-auth-exposure #13: one helper runs cypher-shell, with the credentials in the child's environment, no
  // shell and a fixed error (ADR 0007). Stack-free: child_process is a stand-in.
  { file: 'one-helper-runs-cypher-shell.test.js' },
  // security-auth-exposure #14: a failure answer is a fixed sentence (ADR 0008). The helper, the scan with its
  // shrink-only list, the runtime walk of the public and signed-in routes, the converted handlers, and the two
  // host-state reads. Stack-free: child_process is a stand-in.
  { file: 'answer-failure.test.js' },
  { file: 'failure-answers-scan.test.js' },
  { file: 'failure-answers-walk.test.js' },
  { file: 'failure-answers-handlers.test.js' },
  { file: 'host-state-reads.test.js' },
  // security-auth-exposure #15: the unused copies of scripts that passed a password are gone and nothing names them.
  { file: 'unused-script-copies-deleted.test.js' },
  // security-auth-exposure #16: no shell script puts a password on a command line (ADR 0009). Stack-free: the scan
  // reads every tracked .sh file; the scripts' own text runs in bash with a stand-in cypher-shell first on PATH.
  { file: 'no-password-on-a-shell-command-line.test.js' },
  // security-auth-exposure #17: the legacy update path is retired, and no doc shows cypher-shell given a password.
  { file: 'legacy-update-path-retired.test.js' },
  // security-auth-exposure #19: the container start's node programs read the Neo4j password from their environment.
  // Stack-free: each program runs against a stand-in neo4j-driver.
  { file: 'entrypoint-password-off-node-command-line.test.js' },
  // security-auth-exposure #22: event sync runs on the Bolt driver (ADR 0010). Stack-free: the driver helper, child_process
  // and the neo4j-driver package's driver() are stand-ins.
  { file: 'event-sync-on-the-driver.test.js' },
  // security-auth-exposure #23: the count routes run on the Bolt driver (ADR 0010 and its amendment). Stack-free: the
  // driver helper and child_process are stand-ins; the engine form runs the old and new queries over one graph.
  { file: 'count-routes-on-the-driver.test.js' },
  // security-auth-exposure #24: the instance status reads run on the Bolt driver (ADR 0010 and its amendment). Stack-free:
  // the driver helper, child_process and the control panels' DOM are stand-ins; the engine form runs the counts.
  { file: 'instance-status-reads-on-the-driver.test.js' },
  // security-auth-exposure #25: the customer GrapeRank scripts run on the Bolt driver (ADR 0010 and its amendment).
  // Stack-free: each script runs in a child with child_process and the driver helper as preloaded stand-ins.
  { file: 'customer-graperank-on-the-driver.test.js' },
  // security-auth-exposure #26: deleting all relationships runs on the Bolt driver (ADR 0010 and its amendments).
  // Stack-free: the script runs in a child with child_process and the driver helper as preloaded stand-ins.
  { file: 'delete-all-relationships-on-the-driver.test.js' },
  // security-auth-exposure #27: the scripts nothing runs are gone, and no caller or living doc names them. Stack-free:
  // it reads the tree with git ls-files.
  { file: 'scripts-nothing-runs-are-gone.test.js' },
  // security-auth-exposure #28: the cypher-shell helper is retired; story 13's scan stays with no exception. Stack-free:
  // it reads the tree with git ls-files and loads three modules.
  { file: 'cypher-shell-helper-retired.test.js' },
  // graph-operations-first-slice #117: the list-misfits measurement container's stop removes only a container its start
  // labelled. Docker-free: a stand-in docker first on PATH.
  { file: 'measure-container-stop.test.js' },
  { file: 'shell-input-hardening.test.js' },
  { file: 'assistant-profile-check.test.js' },
  { file: 'assistant-trusted-content.test.js' },
  { file: 'assistant-shared-categories.test.js' },
  { file: 'assistant-coming-soon.test.js' },
  { file: 'assistant-profile-checklist-page.test.js' },
  { file: 'assistant-stamped-avatar-for-everyone.test.js' },
  { file: 'assistant-outbox-check.test.js' },
  { file: 'assistant-outbox-relays-page.test.js' },
  { file: 'assistant-relay-list-publish.test.js' },
  { file: 'assistant-duty-cards.test.js' },
  { file: 'assistant-duty-menu-check.test.js' },
  { file: 'assistant-duty-menu-page.test.js' },
  { file: 'assistant-duty-menu-publish.test.js' },
  // assistant-self-map #1: the self-Map check and the Your Assistant's Treasure Map page (ADR assistant-self-map/0001).
  { file: 'assistant-self-map-check.test.js' },
  { file: 'assistant-self-map-page.test.js' },
  // assistant-self-map #2: turning the self-Map on and off — the merge, the choice, the press (ADR assistant-self-map/0002).
  { file: 'assistant-self-map-publish.test.js' },
  // assistant-duties-settings #1: the Assistant Duties tab and the offer it sets (ADR assistant-duties-settings/0001).
  { file: 'assistant-duties-settings.test.js' },
  { file: 'my-assistants-page.test.js' },
  { file: 'my-assistants-actions.test.js' },
  { file: 'my-assistants-map.test.js' },
  { file: 'my-assistants-nip05.test.js' },
  { file: 'manage-treasure-map-page.test.js' },
  { file: 'manage-treasure-map-cards.test.js' },
  { file: 'treasure-map-card-rule-edges.test.js' },
  { file: 'treasure-map-star-scopes-ignored.test.js' },
  { file: 'treasure-map-edit-mode.test.js' },
  { file: 'treasure-map-switches.test.js' },
  { file: 'treasure-map-save.test.js' },
  { file: 'treasure-map-needs-attention.test.js' },
  { file: 'treasure-map-card-details.test.js' },
  { file: 'list-headers-author-options.test.js' },
  { file: 'list-headers-disposition-column.test.js' },
  { file: 'list-headers-my-assistant-disposition.test.js', skipNote: 'control panel not reachable (live refusals)' },
  { file: 'list-headers-me-disposition.test.js', skipNote: 'control panel not reachable (live refusals)' },
  { file: 'tagging-edge-contract.test.js' },
  { file: 'tagging-edges-sweep.test.js' },
  { file: 'strfry-scan-strict.test.js' },
  { file: 'tagging-edges-runner.test.js' },
  { file: 'tagging-edges-state-routes.test.js' },
  { file: 'tagging-edges-wiring.test.js' },
  { file: 'tagging-edges-realtime-plan.test.js' },
  { file: 'tagging-edges-realtime-engine.test.js' },
  { file: 'tagging-edges-realtime-routes.test.js' },
  { file: 'tagging-edges-switch-record.test.js' },
  { file: 'tagging-edges-realtime-wrapper.test.js' },
  { file: 'tagging-edges-realtime-lineage.test.js' },
  { file: 'tagging-edges-realtime-resilience.test.js' },
  { file: 'tagging-edges-realtime-property.test.js', skipNote: 'the full fixed campaign is opt-in: set TAGGING_EDGES_PROPERTY=1' },
  { file: 'tagging-edges-realtime-subscription.test.js' },
  { file: 'tagging-edges-live.test.js', skipNote: 'no local Neo4j in the environment (NEO4J_URI / NEO4J_USER / NEO4J_PASSWORD)' },
  { file: 'strfry-count-strict.test.js' },
  { file: 'tagging-edges-drift-route.test.js' },
  // tagging-edges #6: running and stopping the pass — the controller, the worker's job gate, the routes (ADR tagging-edges/0006).
  { file: 'tagging-edges-pass-control.test.js' },
  { file: 'task-queue-job-gate.test.js' },
  { file: 'tagging-edges-pass-routes.test.js' },
  { file: 'tagging-edges-confirm.test.js' },
  { file: 'tagging-edges-confirmation-lib.test.js' },
  { file: 'tagging-edges-overdue.test.js' },
  { file: 'tagging-edges-held-fixture.test.js' },
  { file: 'tagging-pipeline-view.test.js' },
  { file: 'tagging-pipeline-codes.test.js' },
  { file: 'tagging-pipeline-fetch.test.js' },
  { file: 'tagging-pipeline-panel-source.test.js' },
  { file: 'about-this-instance.test.js' },
  { file: 'assistant-scores-route.test.js' },
  { file: 'assistant-scores-page.test.js' },
  { file: 'task-queue-jobid-valid.test.js' },
  // appearance-setting #1: the appearance library, the pre-render script, the design shell's tokens (ADR appearance-setting/0001).
  { file: 'appearance-setting.test.js' },
  // appearance-setting #2: the reading paths, the light scope, Dark unchanged (ADR appearance-setting/0002).
  { file: 'appearance-setting-light.test.js' },
  // appearance-setting #3: the working paths, the whole profile family converted, the /about chip (ADR appearance-setting/0003).
  { file: 'appearance-setting-working.test.js' },
  // appearance-setting #4: the search home's exact path, its rules converted, the badges and stale marker (ADR appearance-setting/0004).
  { file: 'appearance-setting-home.test.js' },
  // openapi-coverage #1: the API document against the routes the server registers, with a shrink-only gap list
  // (test/fixtures/openapi-known-gaps.json), and what the document and BIBLE §11 say about it (ngit 7a13648f).
  { file: 'openapi-coverage.test.js' },
  { file: 'openapi-document.test.js' },
  // graph-operations-foundation #1: the operations module — one declaration per operation, and its route, route-table
  // entry, /docs entry, command and list entry made from it (ADR graph-operations-foundation/0001). Every suite under
  // test/operations/ runs as a suite of its own right after it, so an operation's own suite needs no line here (ADR
  // Decision 12; since test-gate-speed #1, expand, ADR test-gate-speed/0001 Decision 3).
  { file: 'operations.test.js', expand: 'operations' },
  // graph-operations-foundation #5: the concept of neo4j properties in firmware, its two sets and its manifest entry
  // (ADR graph-operations-foundation/0005 Decisions 1 and 2). The story's operation suites live under test/operations/.
  { file: 'neo4j-property-firmware.test.js' },

  // graph-operations-foundation #6: the external CLI in clients/cli/, made from the instance's list of operations, and
  // the agent's skill beside it (ADR graph-operations-foundation/0006). Its instances are loopback children of its own.
  { file: 'external-cli.test.js' },
  // mcp-server #1: the MCP server in clients/mcp/, made from the instance's list of operations (ADR mcp-server/0001).
  // Drives clients/mcp/bin/tapestry-mcp.js over stdio against loopback externalCliServer.js children.
  { file: 'mcp-server.test.js' },
  // mcp-server #3: Streamable HTTP transport and OAuth 2.1 with NIP-07 consent (ADR mcp-server/0003).
  // Drives clients/mcp/bin/tapestry-mcp.js --http over loopback against externalCliServer.js children.
  // Its tests take longer than a CI part should, so it runs in shares (ADR test-gate-speed/0001 Amendment 6).
  { file: 'mcp-server-http.test.js', shares: 4 },
  // Standalone MCP HTTP commit confirmation checks (kept separate from mcp-server-http.test.js).
  { file: 'mcp-server-http-commit-confirmation.test.js' },
  // graph-operations-foundation #8: a firmware install's Pass 3 rebuilds only the nodes with an address, and no rebuild
  // reads the whole graph. Stack-free in every run; its live checks run only against a scratch container (tapestry-scratch…).
  { file: 'pass-3-finishes-in-minutes.test.js' },
  // graph-operations-foundation #10: a schema save lands on the header its caller means, never on another author's
  // same-named one. Stack-free in every run; its live checks run only against a scratch container (tapestry-scratch…).
  { file: 'schema-save-finds-the-right-header.test.js' },
  // graph-operations-first-slice #41: the graph rule concept, made from the rulebook and the rules' code by
  // src/firmware/graph-rules.js, and kept in line by every install (ADR graph-operations-first-slice/0041). Stack-free in
  // every run; graph-rule-firmware's live checks run only against a scratch container (tapestry-scratch…).
  { file: 'graph-rules-builder.test.js' },
  { file: 'graph-rule-firmware.test.js' },
  { file: 'firmware-element-sync.test.js' },
  // graph-operations-first-slice #47: firmware's nodes, and each new concept's JSON schema, hold the keys of the concepts
  // they belong to (ADR graph-operations-first-slice/0047 Decisions 8 to 10). Stack-free in every run: firmware's files,
  // the old create-concept route in a sandbox, Pass 1 in a child, and graph create-concept over a fake graph. The rule
  // word-types-hold-concept-keys and its rules check suites live under test/operations/rules/.
  { file: 'firmware-nodes-hold-their-concepts-keys.test.js' },
  // graph-operations-first-slice #44: the Concepts page and the Dashboard's Concepts tile show a concept with no event,
  // as graph create-concept makes one, and its row offers no Disposition… until it has one. Stack-free in every run;
  // its live checks run only against a scratch container (tapestry-scratch…).
  { file: 'concepts-list-shows-concepts-with-no-event.test.js' },
  { file: 'both-shapes-on-the-older-pages.test.js' },
  // graph-operations-first-slice #46: an element of `word` fits the `word` schema an install leaves, since install no
  // longer writes the wordType pair that compares `word.wordTypes` with itself (Loom P-156). Stack-free in every run:
  // the install's enumeration step and Pass 2 run in a child over a fake graph (test/helpers/saveSchemaChild.js).
  { file: 'word-elements-fit-the-installed-word-schema.test.js' },
  // container-apt-refresh #1: every build of the tapestry image brings its Ubuntu packages up to date once a week
  // (ADR container-apt-refresh/0001). Stack-free in every run: it reads the Dockerfile, compose file, workflows and
  // docs, and runs each deploy script under bash with docker, git and sed stubbed. Its live checks (L1–L4) run the
  // refresh step in throwaway containers only with TAPESTRY_LIVE_DOCKER_CHECKS=1.
  { file: 'container-apt-refresh.test.js' },
  // community-reference #39: a firmware install leaves each header's tags once (ADR community-reference/0035). Stack-free
  // in every run: the prune builder over test/helpers/cypherEngine.js, and install's community references and their edge
  // wiring in a child over the same engine (test/helpers/communityStepChild.js).
  { file: 'community-references-prune-builder.test.js' },
  { file: 'firmware-install-leaves-tags-once.test.js' },
  // test-gate-speed #1: every suite runs in a fresh process of its own, several at a time, and operations' files run as
  // suites of their own (ADR test-gate-speed/0001). Stack-free in every run: it drives the engine in a child over
  // fixture suites in a temp dir (test/helpers/gateFixtures.js).
  { file: 'gate-side-by-side.test.js' },
  { file: 'gate-parts-by-time.test.js' },
  // One suite file run in shares, each a unit of its own (ADR test-gate-speed/0001 Amendment 6).
  { file: 'gate-suite-shares.test.js' },
  // owner-assistant #1 (Loom G5.9.a, ADR owner-assistant/0002): the owner's work stays the SBA's, and customer code
  // never writes or removes the owner's key slot. Stack-free. The backup half is operations/lifecycle/owner-assistant-backup.test.js.
  { file: 'owner-assistant-authoring.test.js' },
  { file: 'owner-assistant-slot-guards.test.js' },
  // owner-assistant #2 (Loom G5.9.b, ADR owner-assistant/0003): the owner's own Tapestry Assistant, its lookup and the
  // ask; and which readers follow it. Stack-free.
  { file: 'owner-assistant-own-key.test.js' },
  { file: 'owner-assistant-own-key-wiring.test.js' },
  // owner-assistant #4 (Loom G5.9.d, ADR owner-assistant/0004): the SBA's own owner-only routes under /api/sba/, signing
  // as the SBA; the route table, guard and document; and its Settings page built from My Assistant's parts. Stack-free;
  // the access suite runs the real registration in a child (test/helpers/sbaRouteChain.js).
  { file: 'owner-assistant-sba-routes.test.js' },
  { file: 'owner-assistant-sba-access.test.js' },
  { file: 'owner-assistant-sba-settings.test.js' },
  // owner-assistant #5 (Loom G5.9.e, ADR owner-assistant/0005): every screen says which assistant it means — the words
  // and the pure rules; the owner's public answer, the session's unreadable-slot flag and the refusal; and the screens,
  // rendered in Node through test/helpers/jsxRender.js. Stack-free.
  { file: 'owner-assistant-which-words.test.js' },
  { file: 'owner-assistant-which-server.test.js' },
  { file: 'owner-assistant-which-screens.test.js' },
  // owner-assistant #3 (Loom G5.9.c, ADR owner-assistant/0006): the owner's scores move to their own Tapestry Assistant —
  // the hand-over route the score run asks, the self-Map step, the signers, the loader; and the surfaces that follow.
  // Stack-free.
  { file: 'owner-assistant-score-handover.test.js' },
  { file: 'owner-assistant-score-surfaces.test.js' },
  // owner-assistant #7 (Loom G5.9.f): the Assistant Alert catches up after an SBA-tab publish before the ask, and after
  // a profile publish; the real providers and editor, rendered in Node through test/helpers/jsxRender.js. Stack-free.
  { file: 'owner-assistant-attention-catch-up.test.js' },
  // owner-assistant #8 (Loom G5.9.h): /setup's done step 1 links to Account Setup's offer for the owner before the ask
  // (or with an unreadable slot), and every other row stays as it is; rendered in Node through test/helpers/jsxRender.js,
  // with a small cascade over ui/src/styles.css for the row's hover and focus. Stack-free.
  { file: 'owner-assistant-setup-ask-link.test.js' },
  { file: 'nip85-status-response.test.js' },
  // tapestry-explorer-read #1 (ADR tapestry-explorer-read/0001): the Explorer's frame, refusal and Concepts table. The
  // gate, words and table helpers as pure modules; the design system's tokens; the shared account menu's new props; the
  // page, rendered in Node through test/helpers/jsxRender.js; and its wiring. The operation graph list-concepts has its
  // own suites under test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-gate.test.js' },
  { file: 'tapestry-explorer-lib.test.js' },
  { file: 'tapestry-explorer-tokens.test.js' },
  { file: 'tapestry-explorer-menu.test.js' },
  { file: 'tapestry-explorer-page.test.js' },
  { file: 'tapestry-explorer-wiring.test.js' },
  // tapestry-explorer-read #2 (ADR tapestry-explorer-read/0002): the rules every Explorer table shares, as a pure
  // module, and the Concepts table in full, rendered in Node through test/helpers/jsxRender.js. The operation's new
  // input placement has its own suite under test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-table-lib.test.js' },
  { file: 'tapestry-explorer-table.test.js' },
  // tapestry-explorer-read #3 (ADR tapestry-explorer-read/0003): one concept's page. Its pure modules (the address, the
  // page's rules and the new words), and the page through its route table, rendered in Node through
  // test/helpers/jsxRender.js with a stand-in router. The reads list-sets and list-tapestries, and the new inputs of
  // list-concepts and list-elements, have their own suites under test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-concept-lib.test.js' },
  { file: 'tapestry-explorer-concept.test.js' },
  // tapestry-explorer-read #5 (ADR tapestry-explorer-read/0005): one word's page. Its pure module (the marks, the
  // reasons and their fills), its words and its address; and the page through its route table, rendered in Node through
  // test/helpers/jsxRender.js with a stand-in router. The reads list-validation-nodes, check-node and list-node-concepts
  // have their own suites under test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-word-lib.test.js' },
  { file: 'tapestry-explorer-word.test.js' },
  // tapestry-explorer-read #8 (ADR tapestry-explorer-read/0008): owner-only firmware reinstall control and Explorer line RL2.
  { file: 'firmware-reinstall-control.test.js' },
  { file: 'tapestry-explorer-rl2.test.js' },
  // tapestry-explorer-read #6 (ADR tapestry-explorer-read/0006): one word's fields at its tier. Its pure module (the tier,
  // the fields' rows, a value's form, the new words), and the tier line and the fields card through the route table,
  // rendered in Node through test/helpers/jsxRender.js with a stand-in router. The read list-node-fields has its own suite
  // under test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-fields-lib.test.js' },
  { file: 'tapestry-explorer-fields.test.js' },
  // tapestry-explorer-read #7 (ADR tapestry-explorer-read/0007): the marks of a concept's Elements table, its filter by
  // mark, its sort and the batched check-elements requests, rendered in Node through test/helpers/jsxRender.js with a
  // stand-in router and a fake graph. Its pure functions are in tapestry-explorer-concept-lib.test.js; the read graph
  // check-elements has its own suite under test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-marks.test.js' },
  // tapestry-explorer-change #4 (ADR tapestry-explorer-change/0004): the rules every change in the Explorer shares
  // (src/lib/explorerChange.js) and the story's words; then making a new element from a concept's Elements tab, rendered in
  // Node through test/helpers/jsxRender.js with a stand-in router and a fake graph. The operations' new problem details
  // are in test/operations/graph/create-element.test.js (CE62 to CE64) and update-node.test.js (UN54). Stack-free.
  { file: 'tapestry-explorer-change-lib.test.js' },
  { file: 'tapestry-explorer-new-element.test.js' },
  // tapestry-explorer-change #5 (ADR tapestry-explorer-change/0005): the name is taken. The box under a new element's
  // Name (lookup-name's matches, CH38 to CH42, "Add this {name} to {concept}" through add-to-concept, the toast CH72),
  // rendered in Node through test/helpers/jsxRender.js with a stand-in router and a fake graph. Its pure rules (nameKey,
  // matchLine, nameBox) are in tapestry-explorer-change-lib.test.js (CL11 to CL15, CW4); the read graph lookup-name has
  // its own suite under test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-name-taken.test.js' },
  // tapestry-explorer-change #6 (ADR tapestry-explorer-change/0006): make a required description optional. The line
  // under a required Description input (CH18, then CH19, CH70 or CH71), update-property { required: false }, the
  // redraw and the toasts CH66 and CH68, and the refusal panel CH69, rendered in Node through test/helpers/jsxRender.js
  // with a stand-in router and a fake graph. Its pure rules (descriptionOffer, authorWords, notRequired,
  // withoutRequired, keepOrder) are in tapestry-explorer-change-lib.test.js (CL16 to CL20, CW5). Stack-free.
  { file: 'tapestry-explorer-description-optional.test.js' },
  // tapestry-explorer-change #7 (ADR tapestry-explorer-change/0007): delete a node. "Delete {name}…" on a word's page,
  // shown by delete-node's own dry run; the confirm card (CH55 to CH60), the blocked panel (CH50, CH137), the delete and
  // dog's Elements tab after it with its toast (CH138 to CH140), and the other refusals, rendered in Node through
  // test/helpers/jsxRender.js with a stand-in router and a fake graph. Its pure rules (deleteAsks, deleteShown,
  // deleteRows, blockedFills, deleteOutcome) are in tapestry-explorer-change-lib.test.js (CL21 to CL26, CW6); the
  // operation's dry run has its own suite, test/operations/graph/delete-node-dry-run.test.js. Stack-free.
  { file: 'tapestry-explorer-delete-node.test.js' },
  // tapestry-explorer-change #20 (ADR tapestry-explorer-change/0020): edit a word's fields on its page. Its pure rules
  // (sectionEdit, shortKey, editRows, editSlug, editFieldsOf, editInputs) and its words in the lib suite; the page
  // ("Edit {name}'s fields", CH250 and CH251 in its place, the form, the chooser, saving and the page shown at once, CH258,
  // "Save anyway", the refusals, "Seen from", the CSS) rendered in Node through test/helpers/jsxRender.js with a stand-in
  // router and a fake graph that keeps the graph's copy and the stored copy apart. The read describe-section, the write
  // path's afterCommit, refreshFromGraph and the refresh after update-node, create-element and add-to-concept have their
  // own suites under test/operations/. Stack-free.
  { file: 'tapestry-explorer-edit-word-lib.test.js' },
  { file: 'tapestry-explorer-edit-word.test.js' },
  // tapestry-explorer-change #8 (ADR tapestry-explorer-change/0008): add and remove a relationship, and move one of its
  // ends, from a word's Relationships tab: who sees the controls, the form of a new relationship and its two choosers,
  // the toasts and the refusals, rendered in Node through test/helpers/jsxRender.js with a stand-in router and a fake
  // graph. Its pure rules are in tapestry-explorer-change-lib.test.js (CL27 to CL37, CW7); the read
  // list-relationship-types has its own suite, test/operations/graph/list-relationship-types.test.js. Stack-free.
  { file: 'tapestry-explorer-relationships-change.test.js' },
  // tapestry-explorer-change #9 (ADR tapestry-explorer-change/0009): make a set, put it under another set, take it out,
  // and delete an empty one, from a concept's Sets tab: who sees the controls, the form of a new set and its set
  // chooser, the card "Where {name} sits", delete, the toasts and the refusals, rendered in Node through
  // test/helpers/jsxRender.js with a stand-in router and a fake graph. Its pure rules are in
  // tapestry-explorer-change-lib.test.js (CL38 to CL44, CW8); the read list-set-links has its own suite,
  // test/operations/graph/list-set-links.test.js. Stack-free.
  { file: 'tapestry-explorer-sets-change.test.js' },
  // concept-sets-workspace #3 (ADR concept-sets-workspace/0003): the Sets tab's Tree view. Its pure rules (the address's
  // view and select, the outline, the counts, the matching, the words CH400 to CH419 and the wiring) are in
  // tapestry-explorer-sets-workspace-lib.test.js (WA, WL, WW, WM); the page, rendered in Node through
  // test/helpers/jsxRender.js with react-virtuoso stubbed, is in tapestry-explorer-sets-workspace.test.js (WP).
  // list-set-links' supersetOf is LK14 of test/operations/graph/list-set-links.test.js. Stack-free.
  { file: 'tapestry-explorer-sets-workspace-lib.test.js' },
  { file: 'tapestry-explorer-sets-workspace.test.js' },
  // concept-sets-workspace #4 (ADR concept-sets-workspace/0004): changes by chooser and menu in that workspace. Its pure
  // rules (which control shows, the choosers' rows, the take-out's plan, card, toasts, refusal panels, hints and lock
  // line, the words CH420 to CH452 and the wiring) are in tapestry-explorer-sets-workspace-changes-lib.test.js (CL, CW,
  // CM); the page, rendered in Node on story 3's harness with a fake graph the changes apply to, is in
  // tapestry-explorer-sets-workspace-changes.test.js (WC). remove-from-concept's sections and the move's refusals naming
  // their concept (Amendment 1) are in test/operations/graph/ (RS, MN), run by operations.test.js. Stack-free.
  { file: 'tapestry-explorer-sets-workspace-changes-lib.test.js' },
  { file: 'tapestry-explorer-sets-workspace-changes.test.js' },
  // concept-sets-workspace #5 (ADR concept-sets-workspace/0005): drag and drop in that workspace. Its pure rules (which
  // row drags, what a drop on each set does, the muted sets, every form of the drag line, {alt} by browser, the words
  // CH432 and CH453) are in tapestry-explorer-sets-workspace-drag-lib.test.js (DL, DW, DM); the page, rendered in Node on
  // story 4's harness and dragged with test/helpers/explorerDrag.js's stand-in for a browser's drag, is in
  // tapestry-explorer-sets-workspace-drag.test.js (WD). Stack-free.
  { file: 'tapestry-explorer-sets-workspace-drag-lib.test.js' },
  { file: 'tapestry-explorer-sets-workspace-drag.test.js' },
  // concept-sets-workspace #6 (a bug, no ADR): a set tag holds a long set name. The height a tag's box takes for one line
  // and more, its width, the ×'s line and the box at a row's right end, reckoned from explorer.css on story 4's harness
  // (WN). Stack-free.
  { file: 'tapestry-explorer-sets-workspace-long-names.test.js' },
  // tapestry-explorer-change #15 (ADR tapestry-explorer-change/0015): make a concept. The form's own rules in
  // src/lib/explorerChange.js (conceptInputs, conceptLine, conceptBox, conceptToast, conceptRefusalPlace, badNameLine, the
  // refused answer's input and holder) and the words CH2 and CH144 to CH158; then "New concept" on the whole graph's
  // Concepts table, the form and its box, landing on the new concept's Elements tab with the toast, the refusals, CH158,
  // and the shared form's looks, rendered in Node through test/helpers/jsxRender.js with a stand-in router and a fake
  // graph. The shared name rules, lookup-name's concept mode and key-in-use's holder have their own suites under
  // test/operations/graph/ (concept-names-preview, lookup-name-concepts, create-concept-holder). Stack-free.
  { file: 'tapestry-explorer-new-concept-lib.test.js' },
  { file: 'tapestry-explorer-new-concept.test.js' },
  // tapestry-explorer-change #18 (ADR tapestry-explorer-change/0018): a concept's properties, add, change and remove one.
  // The page suite renders dog's Properties tab in Node through test/helpers/jsxRender.js with a stand-in router and a
  // fake graph: who sees the controls (CH7, CH195, CH161 to CH165), the form of a new property, a row's change card, the confirm
  // card from remove-property's dry run, the toasts with what a change did to the elements, the refusals, focus, the
  // narrow controls and the looks. Its pure rules (propertiesWriter, propertyRows, theirsLine, addInputs, changeInputs,
  // confirmRows, failsAddress, answerOf's node) are in tapestry-explorer-properties-lib.test.js; the words CH161 to CH195
  // are CW10 in tapestry-explorer-change-lib.test.js; the operation's dry run and the refusals' node have their own suite,
  // test/operations/graph/remove-property-dry-run.test.js. Stack-free.
  { file: 'tapestry-explorer-properties-lib.test.js' },
  { file: 'tapestry-explorer-properties.test.js' },
  // tapestry-explorer-change #16 (ADR tapestry-explorer-change/0016): a property's values from a concept. The page suite
  // renders dog's Properties tab in Node, on story 18's harness: "Choose a concept" and "Stop taking values from
  // {source}" (CH200, CH201), the chooser card, the sends and their toasts (CH204 to CH211), the panel at the top of the
  // card (CH212 to CH218), the change card's lock on a row with a source (CH219, CH310), focus, the narrow order and the
  // looks. Its pure rules (propertyRows' values and source lock, sourceChoices, answerOf's keywords and holds,
  // propertyFailure's choose and stop, propertyToast's four outcomes, inputOf's list rule) are in
  // tapestry-explorer-values-lib.test.js; the words are CW11 and CW12 in tapestry-explorer-change-lib.test.js; the
  // operations' half (update-property's enumerated-field, holdsReference, asSource, forProperty and the refusals' facts)
  // is test/operations/graph/values-from-a-concept.test.js. Stack-free.
  { file: 'tapestry-explorer-values-lib.test.js' },
  { file: 'tapestry-explorer-values.test.js' },
  // tapestry-explorer-change #19 (ADR tapestry-explorer-change/0019): place a word in a concept, and take it out. The
  // pure rules (placeShown, lineStates, addChoices, placeSetChoices, addLine, addToast, takeOutFields, takeOutToast,
  // takeOutRefusal, addRefusal, answerOf's passed fields) and the words CH220 to CH244 are in
  // tapestry-explorer-place-node-lib.test.js (PC1 to PC12, PW1); the card "Concepts {name} is an element of" with "Add
  // {name} to a concept", "Remove {name} from {concept}", the add card, the toasts, the panels and the looks pinned to
  // PlaceInConcept.dc.html are in tapestry-explorer-place-node.test.js (PL1 to PL20), rendered in Node through
  // test/helpers/jsxRender.js with a stand-in router and a fake graph. The server's read fields and refusal fields have
  // their own suite, test/operations/graph/place-a-node.test.js (PN1 to PN7). Stack-free.
  { file: 'tapestry-explorer-place-node-lib.test.js' },
  { file: 'tapestry-explorer-place-node.test.js' },
  // tapestry-explorer-change #11 (ADR tapestry-explorer-change/0011): rename a concept, and delete one, from its page.
  // The pure rules (conceptControls, renameDiff, renameLabel, keyLine, renameBox, renameToast, renameRefusalPlace,
  // conceptDeleteOutcome, conceptDeleteRows, conceptBlockedRows) and the words CH12, CH13, CH124 and CH280 to CH303;
  // then the page: the two controls and who sees which, the rename form and its answers, the confirm card, the blocked
  // panel, the landing on the Concepts page and the refusals, and the looks, rendered in Node through
  // test/helpers/jsxRender.js with a stand-in router and a fake graph. The operations' parts (list-concepts' identity,
  // update-concept's holder) have their own suites under test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-rename-delete-concept-lib.test.js' },
  { file: 'tapestry-explorer-rename-delete-concept.test.js' },
  // tapestry-explorer-change #10 (ADR tapestry-explorer-change/0010): move an element from one set of a concept to
  // another, from a word's card "Concepts {name} is an element of": who sees the controls, the card "Move {name} out of
  // {set}" and its set chooser, moving, the toasts, the refusals, a press while a move is out, and the looks, rendered in
  // Node through test/helpers/jsxRender.js with a stand-in router and a fake graph. Its pure rules are in
  // tapestry-explorer-change-lib.test.js (CL45 to CL47, CW9); the read list-element-moves has its own suite,
  // test/operations/graph/list-element-moves.test.js. Stack-free.
  { file: 'tapestry-explorer-move-element.test.js' },
  // tapestry-explorer-nodes #1 (ADR tapestry-explorer-nodes/0001): the Nodes table. Its pure modules (explorerNodes.js,
  // the labels in a table's view, the new words), and the page through its route table, rendered in Node through
  // test/helpers/jsxRender.js with a stand-in router. The reads list-nodes and list-labels have their own suites under
  // test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-nodes-lib.test.js' },
  { file: 'tapestry-explorer-nodes.test.js' },
  // tapestry-explorer-validation #1 (ADR tapestry-explorer-validation/0001): the Nodes table's marks column and "Check
  // every word". Its pure modules (explorerNodeMarks.js, SPEC and requestOf in explorerNodes.js, the new words), and the
  // page through its route table, rendered in Node through test/helpers/jsxRender.js. The reads list-words and
  // check-nodes, and list-nodes' words input, have their suites under test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-validation-lib.test.js' },
  { file: 'tapestry-explorer-validation.test.js' },
  // tapestry-explorer-nodes #2 (ADR tapestry-explorer-nodes/0002): pages for a node that is not a word (tag node,
  // change entry, person node, placeholder). Its pure module (explorerNonWord.js, new words) and NonWordPage/WordPage
  // rendered in Node through test/helpers/jsxRender.js. Stack-free.
  { file: 'tapestry-explorer-non-word-lib.test.js' },
  { file: 'tapestry-explorer-non-word.test.js' },
  // tapestry-explorer-nodes #3 (ADR tapestry-explorer-nodes/0003): nodes outside every concept (no-superset concept
  // headers and fifth non-word kind 'outside'). New words and pure rules in explorerWords.js / explorerNonWord.js plus
  // ConceptPage, ConceptOverview, NonWordPage, WordRelationships, ConceptsTable, NodesTable rendered in Node via
  // test/helpers/jsxRender.js. Stack-free.
  { file: 'tapestry-explorer-outside-lib.test.js' },
  { file: 'tapestry-explorer-outside.test.js' },
  // tapestry-explorer-nodes #4 (ADR tapestry-explorer-nodes/0004): Advanced, "Neo4j properties". Its pure modules
  // (the new words, advanced in explorerAddress.js and explorerTrail.js, explorerAdvanced.js) and AdvancedPage through
  // explorerRoutes.jsx rendered in Node via test/helpers/jsxRender.js. The read graph describe-properties has its own
  // suite under test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-advanced-lib.test.js' },
  { file: 'tapestry-explorer-advanced.test.js' },
  // node-reduction #1 (ADR node-reduction/0001): Advanced, "Node reduction", a word's readiness checklist. Its words
  // (X270 to X282) and pure module explorerReduction.js, and NodeReductionTab through explorerRoutes.jsx rendered in
  // Node via test/helpers/jsxRender.js. The read graph check-reduction-readiness has its own suite under
  // test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-reduction-lib.test.js' },
  { file: 'tapestry-explorer-node-reduction.test.js' },
  // tapestry-explorer-connections #1 (ADR tapestry-explorer-connections/0001): the route in every address, the trail
  // "Where you are" and "Copy link". Its pure modules (the route's spelling in explorerAddress.js, the trail's rules in
  // explorerTrail.js, the new words), and the Explorer through ExplorerPage and its routes, rendered in Node through
  // test/helpers/jsxRender.js with a stand-in router that keeps a history. The read's new field `place` is tested in
  // test/operations/graph/list-validation-nodes.test.js. Stack-free.
  { file: 'tapestry-explorer-trail-lib.test.js' },
  { file: 'tapestry-explorer-trail.test.js' },
  // tapestry-explorer-connections #2 (ADR tapestry-explorer-connections/0005): a node by its tapestryKey, and Not
  // found. Its pure reader of a node's address (nodeAddressOf in explorerAddress.js), and the link's form in the
  // tapestry skill and the operations catalog. Its rendered tests, NK0 to NK9, are in tapestry-explorer-trail.test.js.
  // Stack-free.
  { file: 'tapestry-explorer-node-address-lib.test.js' },
  // tapestry-explorer-connections #3: "Seen from": the concept a word is seen from. Pure helpers in explorerWord.js
  // and explorerTrail.js plus SeenFromSwitch/WordPage rendered in Node via test/helpers/jsxRender.js. Stack-free.
  { file: 'tapestry-explorer-seen-from-lib.test.js' },
  { file: 'tapestry-explorer-seen-from.test.js' },
  // tapestry-explorer-connections #6: concept parts and tapestry opened as words. Pure helpers in explorerPart.js
  // and WordPartBlock/WordPage rendered in Node via test/helpers/jsxRender.js. Stack-free.
  { file: 'tapestry-explorer-part-lib.test.js' },
  { file: 'tapestry-explorer-part.test.js' },
  // tapestry-explorer-connections #5 (ADR tapestry-explorer-connections/0002): a word's Relationships tab. Its pure
  // modules (explorerWordRelationships.js, extended explorerAddress.js and explorerTrail.js node tabs, the new words),
  // and WordTabs/WordOverview/WordRelationships through explorerRoutes.jsx rendered in Node through
  // test/helpers/jsxRender.js with a stand-in router. The read graph list-node-relationships has its own suite under
  // test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-word-relationships-lib.test.js' },
  { file: 'tapestry-explorer-word-relationships.test.js' },
  // tapestry-explorer-connections #7 (ADR tapestry-explorer-connections/0003): a relationship's page. Its pure modules
  // (explorerRelationship.js, relationship route/trail steps in explorerAddress.js and explorerTrail.js, K19/RS9/RL3
  // word record support in explorerWord.js, and the new words), and RelationshipPage plus links from WordRelationships
  // and RelationshipsTable rendered in Node through test/helpers/jsxRender.js. The reads graph describe-relationship and
  // graph find-relationship-record have their own suites under test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-relationship-lib.test.js' },
  { file: 'tapestry-explorer-relationship.test.js' },
  // tapestry-explorer-connections #4 (ADR tapestry-explorer-connections/0004): links by key in a word. Its pure module
  // (explorerLinks.js, plus verbatim link/caption copy in explorerWords.js), and WordFields links, hints and captions
  // rendered in Node through test/helpers/jsxRender.js. The read graph list-node-links (and extended list-node-fields)
  // have their own suites under test/operations/graph/. Stack-free.
  { file: 'tapestry-explorer-links-lib.test.js' },
  { file: 'tapestry-explorer-links.test.js' },
  // tapestry-explorer-search-tapestries #3 (ADR tapestry-explorer-search-tapestries/0001): the picture of a graph.
  // Its pure module (explorerPicture.js, the new words and address), and the Picture page through its route table,
  // rendered in Node through test/helpers/jsxRender.js. The read graph picture has its own suite under test/operations/graph/.
  { file: 'tapestry-explorer-picture-lib.test.js' },
  { file: 'tapestry-explorer-picture.test.js' },
  // tapestry-explorer-search-tapestries #6 (ADR tapestry-explorer-search-tapestries/0002): one concept's three pictures.
  { file: 'tapestry-explorer-concept-pictures-lib.test.js' },
  { file: 'tapestry-explorer-concept-pictures.test.js' },
  { file: 'concept-graphical-view-lib.test.js' },
  { file: 'concept-graphical-view.test.js' },
  // concept-graphical-view #2 (ADR concept-graphical-view/0002): an element's Atoms on that view. What explorerWordAtoms.js
  // gains, measured on made-up concepts as large as any on staging, and the panel's tab "Atomization", rendered in Node via
  // test/helpers/jsxRender.js. The read graph describe-atoms has its own suite under test/operations/graph/. Stack-free.
  { file: 'concept-atomization-lib.test.js' },
  { file: 'concept-atomization.test.js' },
  // graph-graphical-view #1 (ADR graph-graphical-view/0001): a graph's picture "Graphical View". Its address and pure module
  // explorerIntegrationGraph.js, measured on the saved graph, and PicturePage rendered in Node via
  // test/helpers/jsxRender.js. Stack-free.
  { file: 'graph-graphical-view-lib.test.js' },
  { file: 'graph-graphical-view.test.js' },
  // concept-health-audit #1 (ADR concept-health-audit/0001): a concept's tab "Health Audit". Its words and pure module
  // explorerConceptHealth.js, and ConceptHealthAudit rendered in Node via test/helpers/jsxRender.js. The read graph
  // check-concept has its own suite under test/operations/graph/. Stack-free.
  { file: 'concept-health-audit-lib.test.js' },
  { file: 'concept-health-audit.test.js' },
  // graph-health-audit #1 (ADR graph-health-audit/0001): the whole graph's sub-tab "JSON Schemas and Property Trees". Its
  // words, its pure module explorerJsonSchemas.js and what explorerTable.js gains, and JsonSchemasAudit rendered in Node
  // via test/helpers/jsxRender.js. The read graph check-json-schemas has its own suite under test/operations/graph/.
  { file: 'graph-health-audit-lib.test.js' },
  { file: 'graph-health-audit.test.js' },
  // graph-health-overview #1 and #3 (ADRs graph-health-overview/0001 and 0003): the whole graph's "Overview". Its words, the graph's mark
  // and its pure module explorerGraphHealth.js, and HealthAuditOverview rendered in Node via test/helpers/jsxRender.js.
  { file: 'graph-health-overview-lib.test.js' },
  { file: 'graph-health-overview.test.js' },
  // graph-health-overview #2 (ADR graph-health-overview/0002): the whole graph's sub-tab "Node Status". Its words and pure
  // module explorerNodeStatus.js, and NodeStatus rendered in Node via test/helpers/jsxRender.js. The reads graph
  // list-node-status and graph check-validation have their own suites under test/operations/graph/.
  { file: 'graph-node-status-lib.test.js' },
  { file: 'graph-node-status.test.js' },
  // graph-node-reduction #1 (ADR graph-node-reduction/0001): the whole graph's sub-tab "Node Reduction". Its words and pure
  // module explorerNodeReduction.js, and NodeReduction rendered in Node via test/helpers/jsxRender.js. The read graph
  // check-reduction-states has its own suite under test/operations/graph/.
  { file: 'graph-node-reduction-lib.test.js' },
  { file: 'graph-node-reduction.test.js' },
  // node-reduction-verdict #3 (ADR node-reduction-verdict/0003): a word's tab "Graphical View". Its pure module
  // (explorerWordAtoms.js, the words AT1 to AT11 and the address), and the tab rendered in Node. The read graph
  // describe-atoms has its own suite under test/operations/graph/.
  // node-reduction-verdict #5 (ADR node-reduction-verdict/0004): "Create its Atoms…" on that tab, WA-U15 to WA-U37 and the
  // words AT14 and AT15 of WA-L2.
  { file: 'word-atoms-lib.test.js' },
  { file: 'word-atoms.test.js' },
  // tapestry-explorer-concept-headers-only #1 (ADR tapestry-explorer-concept-headers-only/0001): the picture "Concept
  // headers only". Its pure module (explorerHeadersPicture.js, the new words and address), and the picture through the
  // whole ExplorerPage, rendered in Node. The read graph concept-integration has its own suite under test/operations/graph/.
  { file: 'tapestry-explorer-headers-picture-lib.test.js' },
  { file: 'tapestry-explorer-headers-picture.test.js' },
  // tapestry-explorer-finish #1 (ADR tapestry-explorer-finish/0001): the list panel and the preview panel.
  { file: 'tapestry-explorer-panels-lib.test.js' },
  { file: 'tapestry-explorer-panels.test.js' },
  // tapestry-explorer-search-tapestries #1 (ADR tapestry-explorer-search-tapestries/0003): search and the results page.
  { file: 'tapestry-explorer-search-lib.test.js' },
  { file: 'tapestry-explorer-search.test.js' },
  // tapestry-explorer-search-tapestries #2 (ADR tapestry-explorer-search-tapestries/0004): the graph picker.
  { file: 'tapestry-explorer-graph-picker-lib.test.js' },
  { file: 'tapestry-explorer-graph-picker.test.js' },
  // explorer-trust-lens #1 (ADR explorer-trust-lens/0001): the trust lens on the graph picture. Its pure module, and the
  // lens through GraphPicture, rendered in Node.
  { file: 'explorer-trust-lens-lib.test.js' },
  { file: 'explorer-trust-lens.test.js' },
  // tapestry-explorer-search-tapestries #4 (ADR tapestry-explorer-search-tapestries/0005): a tapestry as the graph in view.
  { file: 'tapestry-explorer-tapestry-lib.test.js' },
  { file: 'tapestry-explorer-tapestry.test.js' },
  // tapestry-explorer-search-tapestries #5 (ADR tapestry-explorer-search-tapestries/0006): the edge of a tapestry.
  { file: 'tapestry-explorer-edge-lib.test.js' },
  { file: 'tapestry-explorer-edge.test.js' },
  // tapestry-explorer-nodes #5 (ADR tapestry-explorer-nodes/0005): Advanced, "Stored JSON".
  { file: 'tapestry-explorer-stored-json-lib.test.js' },
  { file: 'tapestry-explorer-stored-json.test.js' },
  // tapestry-explorer-finish #3 (ADR tapestry-explorer-finish/0002): P15 graph failure page and B34 three-state audit.
  { file: 'tapestry-explorer-three-states-lib.test.js' },
  { file: 'tapestry-explorer-three-states.test.js' },
  // tapestry-explorer-finish #4 (ADR tapestry-explorer-finish/0003): Appearance, narrow window (<1024px / 760px floor), keyboard, and a11y.
  { file: 'tapestry-explorer-appearance-a11y.test.js' },
  // tapestry-explorer-finish #6 (ADR tapestry-explorer-finish/0004): the Explorer and the sign-in page in Linen, skin 2.
  // Stack-free: linen.css parsed, skin.js run with a stand-in for <html>.
  { file: 'tapestry-explorer-linen.test.js' },
  // tapestry-explorer-finish #7 (ADR tapestry-explorer-finish/0005): Kilim stylesheet, skin 1.
  // Stack-free: kilim.css parsed, tokens and contrast checked, Commissioner font verified, and where the sheet is brought in.
  { file: 'tapestry-explorer-kilim.test.js' },
  // tapestry-explorer-read #9 (ADR tapestry-explorer-read/0009): the top bar takes the design shell's look, and its
  // wordmark is the shell's home link. Stack-free: the frame and the shell rendered, the stylesheets parsed.
  { file: 'tapestry-explorer-top-bar.test.js' },
  // tapestry-explorer-finish #12 (ADR tapestry-explorer-finish/0007): the bar's second row, the page as wide as the
  // window, and the left column. Stack-free: the whole Explorer rendered, the stylesheets parsed.
  { file: 'tapestry-explorer-page-frame.test.js' },
  // tapestry-explorer-finish #14 (ADR tapestry-explorer-finish/0009): the concepts page on a phone, folded rows, the
  // preview as a sheet, and the heading that sorts. Stack-free, as the suite above.
  { file: 'tapestry-explorer-concepts-phone.test.js' },
  // tapestry-explorer-finish #18 (ADR tapestry-explorer-finish/0010): a concept and a word in two columns, the tabs in the
  // left column, the facts beside the rest, and the list in the column's place or as a sheet. Stack-free, as above.
  { file: 'tapestry-explorer-concept-columns.test.js' },
  // tapestry-explorer-finish #19 and #20 (ADRs tapestry-explorer-finish/0011 and 0012): the preview stays in view and opening
  // it moves nothing, and what it holds is one block. Stack-free, as above.
  { file: 'tapestry-explorer-preview.test.js' },
  // tapestry-explorer-finish #21 (ADR tapestry-explorer-finish/0013): bars and threads on every list built on the shared
  // table, what each thread says against the words of its row, and the fold in a tab. Stack-free, as the suite above.
  { file: 'tapestry-explorer-list-threads.test.js' },
  // tapestry-explorer-finish #22 and #23 (ADR tapestry-explorer-finish/0014): bars and threads on the nine remaining
  // hand-made lists, folding on Lists 1 to 4, and the seven several-choice controls. Stack-free, as above.
  { file: 'tapestry-explorer-lists-and-choices.test.js' },
  // tapestry-explorer-finish #24: behaviour tests for Findings, Wefts, Health Audit frame, and the Explorer start route.
  // Stack-free, as above.
  { file: 'tapestry-explorer-findings.test.js' },
  { file: 'tapestry-explorer-wefts.test.js' },
  { file: 'tapestry-explorer-health-audit-page.test.js' },
  { file: 'tapestry-explorer-start.test.js' },
  // tapestry-explorer-finish #25 (ADR tapestry-explorer-finish/0015): page insides for Nodes, Health Audit, Findings,
  // and search results. Stack-free, as above.
  { file: 'tapestry-explorer-page-insides.test.js' },
  { file: 'tapestry-explorer-detail-page-insides.test.js' },
  // tapestry-explorer-finish #27 (ADR tapestry-explorer-finish/0017): the Picture page, where the choice, the filter, the
  // legend and the zoom stand, its phone form, and the same order under a concept's and a word's pictures. Stack-free.
  { file: 'tapestry-explorer-picture-page.test.js' },
  // tapestry-explorer-finish #28 (ADR tapestry-explorer-finish/0018): the thread along a picture's own lines to the node that
  // is chosen. Stack-free.
  { file: 'tapestry-explorer-picture-thread.test.js' },
  // firmware-safety-switch #3 (ADR firmware-safety-switch/0003): the switch and firmware's controls in the Explorer. The
  // pure safety module (src/lib/explorerSafety.js), the change helpers' locked input and the words CH320 to CH341 are in
  // tapestry-explorer-firmware-safety-lib.test.js (FL, FB, FW); the shared menu's extraSection and openSignal, the
  // provider and the switch group, rendered in Node, are in tapestry-explorer-firmware-safety-menu.test.js (SM, SG). The
  // page suites above carry the lock line and the follow on a change; S4 of tapestry-explorer-wiring.test.js allows the
  // switch's GET and PUT; the delete answers' firmware fact is L11 of test/operations/graph/firmware-safety-locks.test.js.
  // Stack-free.
  { file: 'tapestry-explorer-firmware-safety-lib.test.js' },
  { file: 'tapestry-explorer-firmware-safety-menu.test.js' },
  // firmware-safety-switch #4 (ADR firmware-safety-switch/0004): the load-bearing confirm and "Restore firmware's version".
  // The new explorerChange helpers and the words CH342 to CH358 are in tapestry-explorer-firmware-restore-lib.test.js (RL,
  // RW); the restore on a word's page, rendered in Node, is in tapestry-explorer-restore-firmware.test.js (RF). The load-
  // bearing cards are new cases of the delete, concept, sets and edit page suites above, the move back of
  // tapestry-explorer-move-element.test.js; the server's side is L12 of test/operations/graph/firmware-safety-locks.test.js
  // and two suites under test/operations/lifecycle/. Stack-free.
  { file: 'tapestry-explorer-firmware-restore-lib.test.js' },
  { file: 'tapestry-explorer-restore-firmware.test.js' },
  // tapestry-explorer-read #10: a pressed choice's count bar shows while its count reads. Stack-free: the stylesheets
  // parsed and their colours resolved in Light and in Dark.
  { file: 'tapestry-explorer-pressed-choice-bar.test.js' },
  // tapestry-explorer-read #11: the graph picker's count bar shows in the row a reader points at. Stack-free: the
  // picker's elements built as its JSX nests them, the stylesheets parsed and run through a small model of the cascade.
  { file: 'tapestry-explorer-picker-pointed-bar.test.js' },
  // dlist-watchlist #5: the automatic adopt — its files (switch, results record, status), its engine over fakes and a
  // fake clock, and its supervisord wrapper in child processes (ADR dlist-watchlist/0005). Stack-free and
  // connection-free. The two lifecycle operations' suites live under test/operations/lifecycle/.
  { file: 'auto-adopt-store.test.js' },
  { file: 'auto-adopt-engine.test.js' },
  { file: 'auto-adopt-wrapper.test.js' },
  // graph-operations-first-slice #121: a strfry import that can't be written to never stops the server. Each case runs in
  // a child process of its own. Stack-free: strfry import is a stand-in, or the real exec with no strfry on PATH.
  { file: 'strfry-import-never-stops-the-server.test.js' },
  // graph-operations-first-slice #122: no write to strfry import stops its process, in the seven other places that write
  // to it. Each case runs in a child process of its own. Stack-free: a stand-in import, or the real exec with no strfry.
  { file: 'strfry-import-writes-never-stop-a-process.test.js' },
  // firmware-safety-switch #2 (ADR firmware-safety-switch/0002): the owner's firmware safety switch — its reader, GET and
  // PUT /api/firmware-safety in child processes with a temp settings file, the route table, the real authMiddleware
  // through test/helpers/accessHarness.js, the general settings routes that never write it, and the docs. The locks,
  // reads, load-bearing few and delete notes are test/operations/graph/firmware-safety-locks.test.js. Stack-free.
  { file: 'firmware-safety-switch.test.js' },
  // Firmware safety locks and installed-firmware record lock on write routes outside the operations list
  // (ADR firmware-safety-switch/0005). Stack-free.
  { file: 'api-routes-firmware-locks.test.js' },
  // Per-call internal install mark and firmware locks on write routes (ADR firmware-safety-switch/0006). Stack-free.
  { file: 'api-routes-firmware-locks-install-and-writes.test.js' },
  // What the zip import, event-update and strfry/publish write, checked against the firmware locks with the whole graph
  // compared before and after (ADR firmware-safety-switch/0006). Stack-free: test/helpers/importLockChild.js.
  { file: 'api-routes-firmware-locks-imports.test.js' },
  // End-to-end POST /api/firmware/install through real route & internal bridge with safety on (ADR firmware-safety-switch/0006).
  // Three suites over the cases of test/helpers/firmwareInstallCases.js, so each stays inside a CI part's time. Stack-free.
  { file: 'firmware-install-e2e.test.js' },
  { file: 'firmware-install-e2e-reinstall.test.js' },
  { file: 'firmware-install-e2e-restore.test.js' },
  // What those three rest on: the in-memory graph an install child runs over (test/helpers/firmwareInstallGraph.js). Stack-free.
  { file: 'firmware-install-graph.test.js' },
  // A set made with no event: its concept's pages, publishing the concept, its own page, and a firmware install over it.
  // Stack-free: the install suites' child process.
  { file: 'sets-with-no-event.test.js' },
  // Multi-node normalize routes and set/link firmware locks (ADR firmware-safety-switch/0006). Stack-free.
  { file: 'api-routes-firmware-locks-multinode.test.js' },
  // UI refusal rendering on ImportPage, DListOverview, and DatabaseSettings (ADR firmware-safety-switch/0006). Stack-free.
  { file: 'firmware-refusal-pages.test.js' },
  // Firmware install graph writes go through graph.writeTransaction and report failures and unconfirmed commits. Stack-free.
  { file: 'firmware-install-direct-writes.test.js' },
  // What the scripts that start a firmware install do when its answer lists failed or unconfirmed steps. Stack-free: a stand-in curl.
  { file: 'firmware-install-callers.test.js' },
  // Dedicated POST /api/neo4j/wipe route: access, firmware safety, single transaction, outcome-unknown, cache invalidation. Stack-free.
  { file: 'neo4j-wipe-route.test.js' },
  // Explorer Set up page: installed-with-error notice, unread-after-install and lost-answer checks, the two installed pieces, packs offered or not, no count of nodes, a waiting step's off button in both looks, and SETUP brain wording. Stack-free.
  { file: 'tapestry-explorer-setup.test.js' },
  // Explorer unreached write answers: unreadable 2xx, uncertain title/sentence, Reload instead of Try again. Stack-free.
  { file: 'tapestry-explorer-unreached.test.js' },
  // Relationship, fork, reconcile, primary-property migration locks, and 410 route closures (ADR firmware-safety-switch/0006). Stack-free.
  { file: 'api-routes-firmware-locks-relationships-and-retirements.test.js' },
  // Brain front page, shared top bar, menu trimming, Advanced switch/page, and Connect page. Stack-free.
  { file: 'brain-home.test.js' },
  // The Neo4j driver turns Nagle's algorithm off, so a long statement doesn't wait 40 ms. Stack-free.
  { file: 'neo4j-driver-no-delay.test.js' },
  { file: 'brain-bar-and-linen.test.js' },
  // The admins of a brain on Connect and Settings: adding a key, the list, removing. Stack-free; the server's own handlers answer.
  { file: 'brain-admins.test.js' },
  // Kilim, skin 1, for the same bar and pages. Stack-free.
  { file: 'brain-pages-kilim.test.js' },
  // Choice of look inside a brain (Linen or Kilim), cookie-carried initial look, and ground-aware bar logo. Stack-free.
  { file: 'brain-look-switch.test.js' },
  // The first visit to a brain: the line in the page its owner is served, who gets it, and the limit on the setup read. Stack-free.
  { file: 'brain-first-visit.test.js' },
  // Story brain-home #8: the threads beside the concepts list and Home's "Added lately".
  { file: 'brain-threads.test.js' },
  // Story brain-home #9: blocked storage, no-op cache writes, single-flight Look again, and starting poll limit/cleanup.
  { file: 'brain-pages-quiet-faults.test.js' },
  // Stories brain-home #10 and #11: the Tapestry mark and the title in the browser's tab, for everyone on a brain. Starts the real app.
  { file: 'brain-tab-icon.test.js' },
  // Stories brain-home #12 and #13: the older pages a brain keeps, for its owner and admins, and how the older profile pages
  // write a profile. Starts the real app.
  { file: 'brain-older-pages.test.js' },
  // Where an operation's time went: timing.js and the Server-Timing header. Stack-free.
  { file: 'operation-timing.test.js' },
];

// Suite files that had never been registered in the runner as of 2026-09-12. Listed so
// they are visible rather than silent; their disposition (register or retire) belongs
// to the event-tagging reconciliation (OPEN.md row 38).
const NOT_RUN = 'not run as of 2026-09-12; disposition pending the event-tagging reconciliation (OPEN.md row 38)';
const excluded = [
  { file: 'generalized-tag-pinning.test.js', reason: NOT_RUN },
  { file: 'pinned-notes-display.test.js', reason: NOT_RUN },
  { file: 'signer-guard-rollout.test.js', reason: NOT_RUN },
  { file: 'tag-a-note-modal.test.js', reason: NOT_RUN },
];

module.exports = { suites, excluded };
