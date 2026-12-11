#!/bin/bash

# This script adds SetOfNostrUserWotMetricsCards nodes to the neo4j database for a given customer.
# It is called with a command like:
# bash addSetsOfMetricsCards.sh

source /etc/brainstorm.conf # NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD, BRAINSTORM_LOG_DIR
# cypher-shell reads the user and password from its environment, so neither goes on its command line.
export NEO4J_USERNAME="$NEO4J_USER"
export NEO4J_PASSWORD

# Get log directory
LOG_DIR="$BRAINSTORM_LOG_DIR"

# Create log directory if it doesn't exist; chown to brainstorm user
mkdir -p "$LOG_DIR"
chown brainstorm:brainstorm "$LOG_DIR"

# Log file
LOG_FILE="$LOG_DIR/addSetsOfMetricsCards.log"

touch ${LOG_FILE}
chown brainstorm:brainstorm ${LOG_FILE}

CYPHER1="MATCH (n:NostrUser)
WHERE NOT (n) -[:WOT_METRICS_CARDS]-> (:Set:SetOfNostrUserWotMetricsCards)
AND (n.hops < 100 OR n.verifiedMuterCount > 0 OR n.verifiedReporterCount > 0)
LIMIT 100000
MERGE (n) -[:WOT_METRICS_CARDS]-> (s:Set:SetOfNostrUserWotMetricsCards)
SET s.observee_pubkey = n.pubkey
FOREACH (_ IN CASE WHEN NOT s:TapestryNode OR s.tapestryKey IS NULL OR s.tapestryKey = '{}' THEN [1] ELSE [] END |
  SET s:TapestryNode,
      s.tapestryKey = CASE WHEN s.tapestryKey IS NULL OR s.tapestryKey = '{}' THEN randomUUID() ELSE s.tapestryKey END)
RETURN count(s) as numSets"

echo "$(date): Starting addSetsOfMetricsCards"
echo "$(date): Starting addSetsOfMetricsCards" >> ${LOG_FILE}

# Iterate CYPHER1 until numSets is zero or for a maximum of 20 iterations
numSets=1
iterations=1
while [[ "$numSets" -gt 0 ]] && [[ "$iterations" -lt 20 ]]; do
    cypherResults=$(cypher-shell -a "$NEO4J_URI" "$CYPHER1")
    numSets="${cypherResults:8}"
    echo "$(date): numSets = $numSets"
    echo "$(date): numSets = $numSets" >> ${LOG_FILE}
    sleep 1
    ((iterations++))
done

echo "$(date): Finished addSetsOfMetricsCards"
echo "$(date): Finished addSetsOfMetricsCards" >> ${LOG_FILE}
