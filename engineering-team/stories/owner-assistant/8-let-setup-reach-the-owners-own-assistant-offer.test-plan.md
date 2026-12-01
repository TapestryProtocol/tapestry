# Test Plan: Story 8 — Let an owner reach Account Setup's offer of their own Tapestry Assistant from /setup, before the ask

**Story:** `engineering-team/stories/owner-assistant/8-let-setup-reach-the-owners-own-assistant-offer.md`
**ADR:** none (a Bug under Standard; see the story's "Why no ADR"). The owner's states and step 1's SBA sentence are ADR [owner-assistant/0005](../../decisions/owner-assistant/0005-tell-the-two-assistants-apart-by-a-public-field-a-session-flag-and-one-word-rule.md)'s, decisions 2 and 6.
**Date:** 2026-12-01

One new suite, `test/owner-assistant-setup-ask-link.test.js`, registered in `test/registry.js`. It is stack-free and reads from the outside:
- `/setup`, the Create your account page and the Setup Alert are rendered in Node through `test/helpers/jsxRender.js`, as `owner-assistant-which-screens` renders them;
- the setup answer each page gets is the real `summarizeSetup` (`ui/src/utils/setupStatus.js`) of a signed-in answer;
- the hover and focus tests read `ui/src/styles.css` through the appearance suite's CSS reader (`parseCss`). They work out which border, background and outline the rendered row gets.

Two kinds of test:
- **Failing tests (W1, W2, H1)** pin the change. They fail today, because step 1's done row is plain text for every viewer.
- **Guards (D1–D3, U1–U3, H2)** pin what must not change. They pass today and must still pass.

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| AC-1: before the ask, step 1's done row is one link to `/setup/create-account`, with the chevron, and the page it opens offers the ask | W1 | `test/owner-assistant-setup-ask-link.test.js` | render (jsxRender) |
| AC-2: with an unreadable slot, the same link; the page says why the slot can't be read | W2 | same | render |
| AC-3: step 1 still reads done, the progress line and the Setup Alert count it, and no new words | D1, D2, D3 (guards) | same | render |
| AC-4: every other done row stays plain text; not-done and unmarked rows link as today | U1, U2, U3 (guards) | same | render |
| AC-5: the linked row answers hover and focus as a not-done row does, in both themes; plain done rows answer no hover | H1; H2 (guard) | same | render + stylesheet |
| AC-6: the suites that pin `/setup` still pass; the gate fails only the environmental suites; the UI builds | `owner-assistant-which-screens` (I1, P1–P7), `setup-status` (C5, D3, R1, R2), `owner-assistant-score-surfaces`, the appearance suites, the full gate (`npm test`) and the UI build | — | gate |

### What each test does

- **W1.**
  - The owner before the ask, with step 1 done, then with all three done.
  - Step 1's row must be inside an `a` whose `href` is `/setup/create-account`, and that link must hold the whole row: the ✓, the label, the badge and the sentence. The row must carry the chevron (class `bs-setup-step-chevron`).
  - Then the test follows the link: `App.jsx` must route that href to `<SetupCreateAccount />`, and that page, rendered for the same owner, must show the "Get a Tapestry Assistant of my own" button.
- **W2.** The same for an owner whose slot can't be read (`ownKeyUnreadable: true`). The page the link opens must show the unreadable line (§ Words, word for word), and no ask button.
- **D1.** For both states, with one and three steps done, step 1 must keep:
  - a done ✓ marker and the done "Done" badge (each with class `is-done`);
  - "Done: " for screen readers, and never "Not done: ";
  - its label, and the SBA sentence word for word.

  Every test reads a row as done by these marks, not by the row's own class `is-done` (§ Amendment).
- **D2.**
  - With step 1 done: the progress line reads "1 of 3 complete", and the bar's `aria-valuenow` is 1. The Setup Alert, rendered with the same summary away from `/setup`, reads "· 2 steps left".
  - With all three done: "3 of 3 complete" and "You're all set!", and no Alert.
- **D3.** Every line `/setup` draws for both states must be one `/setup` already draws. The allowed lines are:
  - every string in `steps.js`'s step objects and `SETUP_COPY`, and `followDoneText(0…3)`;
  - ✓, ›, and the step numbers;
  - every line `/setup` draws for a customer with the same steps done, which covers the page's own heading and progress line.

  A new word anywhere fails it.
- **U1.** The owner before the ask (and unreadable), all three done: steps 2 and 3 read done, and are plain text, with no link and no chevron.
- **U2.** The owner after the ask, an admin and a customer, with one and three steps done:
  - every done row is plain text, with no link and no chevron;
  - step 1 keeps "This instance holds your Tapestry Assistant."
- **U3.** These rows must still be links to their own pages, with the chevron and the step's number. "Not done: " is read out only when the viewer is signed in.
  - the owner before the ask, steps 2 and 3 not done;
  - a customer with nothing done;
  - the owner whose SBA key is missing, where step 1 isn't done;
  - a signed-out visitor;
  - sign-in still resolving;
  - the owner before the ask, before the setup answer arrives.

  It also checks the Create your account page's own done row, for both states. That page is where the link leads, so its row stays plain text (the story's Out of scope).
- **H1.** It compares step 1's linked row with step 2's not-done row, both rendered for the owner before the ask, in both themes:
  - hovered, the linked row's border colour and background must equal the not-done row's;
  - those must differ from its own when not hovered, so the row answers;
  - focused by keyboard, its `outline` and `outline-offset` must equal the not-done row's.
- **H2.** Four plain done rows, in both themes: steps 2 and 3 for the owner before the ask, step 1 for a customer, and step 1 for the owner after the ask. Hovered, each must keep the border colour and background it has unhovered.

### How H1 and H2 read the stylesheet

They read rules whose selector is one compound selector: a tag, classes, the states (`:hover`, `:focus-visible`, `:focus`), and `:not`, `:is` and `:where` of the same. A rule may be unscoped, or under the light theme's page scope (`:root[data-appearance="light"] body:has(:is(.bsp-page, …))`, appearance-setting #2).
- **The theme.** The dark theme uses the unscoped rules. The light theme adds the scoped ones, with the scope's specificity.
- **The winner.** It is decided by `!important`, then specificity, then source order.
- **The values.** A `border` or `outline` shorthand gives its colour, and `background-color` counts as `background`. The values compared are the declarations as written. A shared token, such as `var(--bsp-accent-tint-4, …)`, therefore resolves alike in both themes.

A rule the reader can't judge fails the test, and the failure names it. Such a rule is one whose last compound names the row's class `.bs-setup-step` behind a combinator, inside `@media` or `@supports`, or with a part the reader doesn't know. That keeps the test from passing on a cascade it didn't see. Today no such rule exists.

## Edge cases

- **The setup answer hasn't arrived.** Every step shows as not done (U3), so step 1 links as it does today.
- **The owner whose SBA key is missing** (`ownerAssistantState` 'missing'). Step 1 isn't done (no key), so it is already a link (U3).
- **A link with the right href but not around the whole row** (a link inside the sentence). W1 requires the link to hold the row, as the owner chose at intake.
- **A link only before the ask.** W2 fails.
- **Every done step 1 linked** (after the ask, a customer). U2 and H2 fail.
- **Every done step linked.** U1, U2 and H2 fail.
- **The row linked, but still carrying its own class `is-done`.** The rule `.bs-setup-step.is-done:hover` (0,3,0) outranks `.bs-setup-step:hover` (0,2,0), so the linked row answers no hover, and H1 fails.
- **The row linked and keeping `is-done`, with that hover rule narrowed to `div` rows instead.** This suite passes, but the appearance suites fail: `appearance-setting` T1 and T4, and `appearance-setting-light` T1, hold every unscoped rule to their baseline (§ Amendment).
- **The linked row drawn with a not-done marker.** D1, W1 and W2 fail.

These were checked as mutants of a throwaway fix on 2026-12-01 (§ Verification), and the fix was reverted.

## Test infrastructure

- **Test framework:** Node's built-in runner through the gate (`npm test`). A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate), with `npm run gate:status`, never the exit code.
- **Concept Graph API:** not used. No live suite.
- **Firmware state:** none.
- **Fixtures:**
  - fixture keys only (`'2b'.repeat(32)` and so on), never a live SBA pubkey;
  - sessions shaped as AuthContext builds them, as in `owner-assistant-which-screens`;
  - the setup answer through the real `summarizeSetup`.

## How to run

```
node test/owner-assistant-setup-ask-link.test.js
```

```
npm test
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-01, on `G5.9.h-setup-links-the-ask` at `f370df06e` (the story commit) plus the new suite:

```
  ✗ W1: … step 1 done: step 1's done row is plain text, not a link (got {"tag":"div","href":null,"chevron":false,"done":true,"label":"Create your account"})
  ✗ W2: … step 1's done row is plain text, not a link (got {"tag":"div","href":null,"chevron":false,"done":true,"label":"Create your account"})
  ✓ D1  ✓ D2  ✓ D3  ✓ U1  ✓ U2  ✓ U3
  ✗ H1: … step 1's done row for the owner before the ask is plain text (got {"tag":"div",…}), so it has no hover or focus of a link to judge
  ✓ H2
  7 passed, 3 failed
```

Mutants of a throwaway fix, each run against this suite and the two appearance suites, and then reverted. The first table is the first run, before the amendment. The second is the run after it, with a row read as done by its marks.

| Fix (first run) | Result |
|---|---|
| Index.jsx links step 1's done row for before-ask and unreadable, with the chevron; the stylesheet unchanged | H1 fails: hovered, the row's border colour stays `var(--bsp-line-2, …)` against the not-done row's `var(--bsp-accent-tint-4, …)` |
| The same, plus `.bs-setup-step.is-done:hover` narrowed to `div.bs-setup-step.is-done:hover` | 10 passed; not then run against the appearance suites |
| Step 1 linked whenever it is done | U2 and H2 fail |
| Every done step linked | U1, U2 and H2 fail |
| Step 1 linked before the ask only | W2 fails |

| Fix (after the amendment) | This suite | `appearance-setting` · `-light` |
|---|---|---|
| The linked row carries `bs-setup-step` without `is-done`, with the chevron; the stylesheet unchanged | 10 passed | 16 · 11 passed |
| The linked row keeps `is-done`; the stylesheet unchanged | H1 fails | pass |
| The linked row keeps `is-done`; the hover rule narrowed to `div` rows | 10 passed | T1, T4 · T1 fail |
| Step 1 linked whenever it is done | U2, H2 fail | pass |
| Every done step linked | U1, U2, H2 fail | pass |
| Step 1 linked before the ask only | W2 fails | pass |
| The linked row drawn with its number for a marker, not a done ✓ | W1, W2, D1 fail | pass |

## Amendment, 2026-12-01 (kicked back from Implementation)

The first run of this plan pinned the fix to a stylesheet change: narrow `.bs-setup-step.is-done:hover` to `div` rows. In Implementation that change failed three regression tests in the appearance book: `appearance-setting` T1 and T4, and `appearance-setting-light` T1. Each holds every unscoped rule in `ui/src/styles.css` to a baseline frozen on 2026-10-31, so any renamed or added unscoped rule fails them. AC-6 needs those suites to pass, and the first run's mutants had not been run against them.

A fix that changes only the page passes every suite. The linked row leaves off its own class `is-done`. In the stylesheet, that class does one thing: `.bs-setup-step.is-done:hover` switches a done card's hover off. Without it, the linked row gets `.bs-setup-step:hover` and `:focus-visible`, as a not-done row does. The done ✓, the done badge and "Done: " still carry `is-done` or say done.

On 2026-12-01 the owner chose the page-only fix over teaching the appearance suites a named exception. So the suite now reads a row as done by its marks: the done ✓, the done "Done" badge and "Done: ". It no longer reads the row's own class. D1 drops its "the row keeps class `is-done`" check; its marks checks stand. Nothing else in the suite changed. Before the implementation it still fails exactly W1, W2 and H1 (7 passed, 3 failed).

**The full gate,** run `20261201T071739Z-94440-affb` (`npm test`, read with `npm run gate:status`): 486/486 suites, 8983 passed, 63 failed, 668 skipped. The failed suites were:
- **The nine environmental suites** a clean tree fails: `router-stream-limit-on-connect` and eight `operations/export/*`.
- **This suite,** with its three failing tests.
- **`retire-offering-vocabulary` V8.** No test filename may carry the retired stem `offer`, and the suite was first named `owner-assistant-setup-offer-link.test.js`. It was renamed `owner-assistant-setup-ask-link.test.js`, and V8 then passed (10 passed).
- **Three timeouts under load:** `operations/graph/update-node-shared` (SN11), `operations/lifecycle/migrate-job` (K3, K4) and `operations/lifecycle/seed-firmware` (SF2). Each failed on its harness's 100-second timeout. Run alone right after, each passed: 13, 6 and 40 passed, 0 failed. This change touches none of them.
