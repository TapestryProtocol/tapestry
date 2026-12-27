# Test Plan: Story 34: The owner opens and closes a brain in Settings

**Story:** `engineering-team/stories/security-auth-exposure/34-the-owner-opens-and-closes-a-brain-in-settings.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0015-the-owner-opens-and-closes-a-brain-in-settings.md`
**Date:** 2026-12-27

## Coverage map

Every Node test below is in `test/read-access-switch.test.js` unless the table names another file. The browser tests are in
`tests/brainstorm/read-access-switch.spec.js`.

| Criterion | Test name | Level |
|---|---|---|
| AC-1 | the copy, word for word | unit |
| AC-1 | the record gives every word of the copy, and nothing says that some of it waits for approval | unit |
| AC-1 | it stands on the Accounts tab above Open sign-up: two labelled choices under one name | integration |
| AC-1, AC-2 | W1 | browser |
| AC-2 | the starting line shows to the owner alone, while the source is neither the owner nor unreadable | integration |
| AC-2 | a setting that can't be read is said, and nothing can be chosen | integration |
| AC-2, AC-5 | a save whose answer is lost, and the read after it too, shows neither choice until a read goes well | integration |
| AC-2 | W6 | browser |
| AC-3 | it asks once before each change, and only the answer that agrees sends the save | integration |
| AC-3 | while a save is under way nothing else can be pressed | integration |
| AC-3 | W2, W3 | browser |
| AC-4 | the route table: the owner and admins read it, and the owner alone saves | unit |
| AC-4 | the real app: who reads and who saves, on a private brain and on a public one | integration |
| AC-4 | an admin sees the state, disabled, and can send nothing | integration |
| AC-3, AC-4 | the choice in force stands out when the control is disabled, and the question wears the classes of the app | integration |
| AC-4 | an answer to an open question sends nothing once the person is no longer the owner | unit |
| AC-4 | an admin, a stranger and the general settings routes can't change it (`test/read-access-policy.test.js`, changed: an admin's read is now answered) | integration |
| AC-4 | W4 | browser |
| AC-5 | it shows what the server says after a save, not what was asked for | integration |
| AC-5 | of two reads the later one counts, whichever is answered first | integration |
| AC-5 | a refused or failed save leaves it as it was and says why; a lost answer is checked | integration |
| AC-5 | a save the server refuses for its own reason shows its sentence and the state in force | integration |
| AC-5 | a save whose answer is lost says that it failed only when the server says so | integration |
| AC-5 | a refusal is a refusal, also when the state is already what was asked for | integration |
| AC-5 | the owner who closes the brain stays signed in and stays on the page | integration |
| AC-5 | W5 | browser |
| AC-6 | the notice follows a save of either value, and the control follows a save in the notice | integration |
| AC-6 | a notice's question that is answered after a save says nothing | unit |
| AC-6 | the control and the notice stop listening when they leave the page | unit |
| AC-6 | W7 | browser |
| AC-7 | the docs say where it is, who sees it and who can change it | unit |

## Edge cases

- A save whose answer is lost, with the change made and with no change made, and with the next read lost too.
- A save that fails in Settings, then one that works in the notice.
- A question that is open in Settings while the notice saves the same choice.
- A second press, or Escape, while a save is under way.
- A settings file that breaks while the page is open.

## Test infrastructure

- The helper that shows the page checks two things in every test that uses it: the control says nothing but its copy and
  the server's reason, and no request about the read access may be answered from a cache.
- The Node suite renders the real Accounts tab, notice and providers (`test/helpers/jsxRender.js`) over the real app
  (`test/helpers/builtApp.js`), with real sign-ins. It needs no stack.
- That renderer isn't a browser. Real focus, the keyboard and the layout are the browser tests' work. They mock every route
  and need a server for the built UI.

## How to run

```
node test/read-access-switch.test.js
BRAINSTORM_SERVER_ACCESSIBLE=true BRAINSTORM_BASE_URL=<a server for the built UI> npx playwright test tests/brainstorm/read-access-switch.spec.js
npm test
```

## Verification

The browser tests have passed in Chromium against the built UI. The checks of the look in W2 and W4 came after that run.
