# Story 33: The session cookie can be kept to HTTPS

**Status:** Done
**Created:** 2026-12-26
**Type:** Feature
**Epic:** `security-auth-exposure`
**Book:** `engineering-team/audits/private-by-default/book.md`
**Depends on:** story 31, whose gate has a session instance of its own.

## Background

An instance is often served over HTTPS by a proxy, which passes each request on to the app over plain HTTP. The
operator of such an instance wants its session cookie marked `Secure`, so that a browser sends it over HTTPS only.
Some instances are used over plain HTTP, on a home network or from a checkout, and sign-in has to keep working there.
So the operator says which kind it is, with one setting.

## User-facing description

As the operator of an instance served over HTTPS, I want one setting that keeps its session cookie to HTTPS, so that a
sign-in made there is only ever sent there.

## Acceptance criteria

- [x] **AC-1 Off changes nothing.** Given `TAPESTRY_SECURE_COOKIE` is unset, empty or `off`, then the session cookie is
      what it was before this story. `USE_HTTPS=true` still marks it `Secure`.
- [x] **AC-2 On, the cookie is for HTTPS and this host.** Given the setting is `on`, when a sign-in arrives over HTTPS
      through the proxy, then its cookie is `Secure`, `HttpOnly` and `SameSite=Lax`, with `Path=/` and no `Domain`, and
      the sign-in holds. The same is true of a server that ends TLS itself, whatever a proxy's header says.
- [x] **AC-3 A sign-in over plain HTTP is told why.** Given the setting is `on`, when any step of a sign-in did
      not arrive over HTTPS, then the answer is `400` with the code `https-required` and a sentence that says why, and
      the sign-in pages show that sentence. It is the same for every key, and for a caller who is already signed
      in, who stays signed in. No challenge is issued or spent and no cookie is set. A session made before the setting
      was turned on is ended and counts as signed out, and a new sign-in works. If it can't be ended it still counts as
      signed out, and the log line that says so holds no session id. A session that can't be read is a failed read, and
      is not ended.
- [x] **AC-4 A local caller goes on as before.** Given the setting is `on`, then a direct-local caller reads and writes
      without a session, as ADR 0001 allows. The setting doesn't change who counts as one.
- [x] **AC-5 The caller's address is unchanged.** With the setting on or off, the address the app sees is that of the
      socket's other end.
- [x] **AC-6 A wrong value stops the start.** Given any other value, then the server doesn't start. One line names the
      setting and doesn't print the value. On a normal start, one line says whether the setting is on.
- [x] **AC-7 One set of options.** The app's session and the gate's are built by the same function.
- [x] **AC-8 The client knows both names.** The command-line client keeps a session cookie named `connect.sid` or
      `__Host-connect.sid`, under the name the server sent, and takes the second if both arrive. The server still sends
      `connect.sid`.

## Concepts touched

None in the concept graph. This is how the app keeps a session.

## Out of scope

- Renaming the cookie to the host-only name. Installed clients find the cookie by name, so the client learns the new
  one first (ADR 0014, Decision 8).
- Turning the setting on for hosted brains: story `brains-launcher` #10.
- The proxy's and nginx's own settings.

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/security-auth-exposure/0014-the-session-cookie-can-be-kept-to-https.md`
- Test plan: `engineering-team/stories/security-auth-exposure/33-the-session-cookie-can-be-kept-to-https.test-plan.md`
- Review: `engineering-team/reviews/security-auth-exposure/33-the-session-cookie-can-be-kept-to-https.md`
