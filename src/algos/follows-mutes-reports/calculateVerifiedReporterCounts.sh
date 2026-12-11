#!/bin/bash

source /etc/brainstorm.conf # BRAINSTORM_LOG_DIR
# cypher-shell reads the user and password from its environment, so neither goes on its command line.
export NEO4J_USERNAME="$NEO4J_USER"
export NEO4J_PASSWORD
[ -f /etc/graperank.conf ] && source /etc/graperank.conf
CUTOFF=${VERIFIED_REPORTERS_INFLUENCE_CUTOFF:-0.05}

touch ${BRAINSTORM_LOG_DIR}/calculateVerifiedReporterCounts.log
chown brainstorm:brainstorm ${BRAINSTORM_LOG_DIR}/calculateVerifiedReporterCounts.log

echo "$(date): Starting calculateVerifiedReporterCounts (cutoff=${CUTOFF})"
echo "$(date): Starting calculateVerifiedReporterCounts (cutoff=${CUTOFF})" >> ${BRAINSTORM_LOG_DIR}/calculateVerifiedReporterCounts.log

CYPHER1="
MATCH (n:NostrUser)<-[f:REPORTS]-(m:NostrUser)
WHERE m.influence > ${CUTOFF}
WITH n, count(f) AS verifiedReporterCount
SET n.verifiedReporterCount = verifiedReporterCount
RETURN COUNT(n) AS numUsersUpdated"

# set verifiedReporterCount to 0 for users with no reports
CYPHER2="
MATCH (n:NostrUser)
OPTIONAL MATCH (n)<-[f:REPORTS]-(m:NostrUser)
WHERE m.influence > ${CUTOFF}
WITH n, count(f) as verifiedReporterCount
WHERE verifiedReporterCount = 0
SET n.verifiedReporterCount = 0
RETURN count(n) AS numUsersUpdated
"

cypherResults=$(cypher-shell -a "$NEO4J_URI" "$CYPHER1")
numUsersUpdated="${cypherResults:16}"

echo "$(date): numUsersUpdated: $numUsersUpdated (with nonzero verifiedReporterCount)"
echo "$(date): numUsersUpdated: $numUsersUpdated (with nonzero verifiedReporterCount)" >> ${BRAINSTORM_LOG_DIR}/calculateVerifiedReporterCounts.log

cypherResults=$(cypher-shell -a "$NEO4J_URI" "$CYPHER2")
numUsersUpdated="${cypherResults:16}"

echo "$(date): numUsersUpdated: $numUsersUpdated (with zero verifiedReporterCount)"
echo "$(date): numUsersUpdated: $numUsersUpdated (with zero verifiedReporterCount)" >> ${BRAINSTORM_LOG_DIR}/calculateVerifiedReporterCounts.log

echo "$(date): Finished calculateVerifiedReporterCounts"
echo "$(date): Finished calculateVerifiedReporterCounts" >> ${BRAINSTORM_LOG_DIR}/calculateVerifiedReporterCounts.log