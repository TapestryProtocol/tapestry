# Demo: a refused write, and a finding

On the `tapestry-fiber` stand-up only. It must be running and seeded (README.md).

## With buttons

Sign in as the owner, then open http://127.0.0.1:17778/explorer/findings. The panel "Try a bad write" shows there for the owner alone, because `docker-compose.fiber.yml` sets `FIBER_DEMO=on`. Without that setting, on firmware v1, or with `CHECK_WIRE` not `enforce`, there is no panel.

| Button | What it sends | What you see |
|---|---|---|
| Make a relay a concept | The set "free relays" goes under the superset of concepts | Refused: R5 and R7, on the relay "dcosl brainstorm world" |
| Make a link type an intension too | The relationship type "has element" goes into the concept "intension" | Refused: R4, on "has element" |
| Delete a link type still in use | Makes a link type and one link, then deletes the type. It takes both out again afterwards | Refused: R2, on the link type `FIBER_DEMO_LINK` |
| Break it behind the check wire | Raw Cypher, which nothing checks, adds a half-made concept | Saved. Findings turns red: R5, R6 and R7 |
| Repair demo damage | Deletes the node marked `fiberDemo`, with its links | Findings is tight again |

## With curl

**Sign-in.** None is needed when curl runs inside the container. The app treats a request from its own loopback address as the local operator's, as it does on every instance. From outside, through port 17778, the same requests need a session: see the end.

Paste this first. It only shortens the commands below.

```bash
fiber() { docker exec -i tapestry-fiber curl -s "$@"; echo; }
API=http://127.0.0.1:7778/api
JSON='Content-Type: application/json'
```

**(a) A refused write.** It puts the set "free relays" under the superset of concepts. The answer is a 409, and nothing is saved.

```bash
fiber -w '\nHTTP %{http_code}' -X POST $API/tapestry/graph/link-set -H "$JSON" \
  -d '{"set":"brainstorm#100049","parent":"99008"}'
```

**(b) A bad change by a route nothing checks.** Raw Cypher adds a half-made concept.

```bash
fiber -X POST $API/neo4j/query -H "$JSON" -d @- <<'EOF'
{"cypher":"MATCH (s:TapestryNode {tapestryKey: '99008'}), (e:TapestryNode {tapestryKey: 'brainstorm#100054'}) MERGE (d:TapestryNode:ListHeader:ConceptHeader {fiberDemo: 'break-behind-the-check-wire'}) FOREACH (_ IN CASE WHEN NOT d:TapestryNode OR d.tapestryKey IS NULL OR d.tapestryKey = '{}' THEN [1] ELSE [] END | SET d:TapestryNode, d.tapestryKey = CASE WHEN d.tapestryKey IS NULL OR d.tapestryKey = '{}' THEN randomUUID() ELSE d.tapestryKey END) SET d.name = 'demo: half-made concept', d.tapestryValue = 'demo: half-made concept', d.uuid = 'fiber-demo:half-made', d.kind = 39998, d.created_at = 1 MERGE (s)-[:HAS_ELEMENT]->(d) MERGE (d)-[:HAS_ELEMENT]->(e) RETURN d.name AS made"}
EOF
```

**(c) The findings.** `tight` is now false, and `brokenEnds` names R5, R6 and R7.

```bash
fiber $API/tapestry/rules/check-wire
```

**(d) The repair.** It deletes the marked node and its links, and nothing else. Run (c) again: `tight` is true.

```bash
fiber -X POST $API/neo4j/query -H "$JSON" -d @- <<'EOF'
{"cypher":"MATCH (d:TapestryNode {fiberDemo: 'break-behind-the-check-wire'}) DETACH DELETE d RETURN count(*) AS removed"}
EOF
```

## Why not R6 or an undeclared link type through the main path

The app's older checks stop those first, with their own refusals (`reserved-type`, `undeclared-type`), so they never reach the check wire:

```bash
fiber -X POST $API/tapestry/graph/add-relationship -H "$JSON" \
  -d '{"from":"brainstorm#100054","to":"99004","type":"HAS_ELEMENT"}'
```

## From outside the container

Use `curl` with `http://127.0.0.1:17778/api` and the session cookie of a signed-in browser: developer tools, Application, Cookies, `connect.sid`. Add `-H 'Cookie: connect.sid=<value>'`. An admin's session is enough for (a) and (c). Raw Cypher that writes, (b) and (d), takes the owner's. The cookie signs in whoever holds it, so don't share it or save it in a file.

## Checking the demo

`node test/fiber/demo.e2e.js` presses every button, runs this page's curl commands, and takes the screenshots `5` to `8` in `screens/`.
