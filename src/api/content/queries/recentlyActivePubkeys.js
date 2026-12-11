/**
 * Recently Active Pubkeys Query
 * Returns a list of pubkeys that have been active within the last 24 hours
 * queries strfry for all kind 1 notes from the last 24 hours
 * return the entire list of pubkeys
 */

const { exec } = require('child_process');
const { answerFailure } = require('../../../lib/answer-failure');

/**
 * Handler for getting recently active pubkeys
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */

function handleGetRecentlyActivePubkeys(req, res) {
    try {
        const unixTime24HoursAgo = Math.floor(Date.now() / 1000) - (24 * 60 * 60);
        const getEventsCmd = `strfry scan '{"kinds":[1], "since": ${unixTime24HoursAgo}, "limit": 5000}'`;
        
        exec(getEventsCmd, (error, stdout) => {
            if (error) {
              return answerFailure(res, error, { label: 'recently active pubkeys', status: 200, body: { success: false, message: 'Could not read the recent events.' } });
            }
            
            try {
              // Parse the JSON output from the script
              const events = stdout.trim().split('\n').filter(line => line.trim()).map(line => JSON.parse(line));
              
              if (events.length > 0) {
                // extract list of pubkeys
                const pubkeys = events.map(event => event.pubkey);
                return res.json({
                  success: true,
                  numPubkeys: pubkeys.length,
                  getEventsCmd,
                  pubkeys,
                  source: 'local_strfry'
                });
              } else {
                console.log('No events found via local strfry');
                return res.json({
                  success: false,
                  message: 'No events found'
                });
              }
            } catch (parseError) {
              console.log('Error parsing strfry output:', parseError);
              return res.json({
                success: false,
                message: 'Error parsing strfry output'
              });
            }
          });
    } catch (error) {
        return answerFailure(res, error, { label: 'recently active pubkeys', body: { success: false, error: 'Could not read the recently active pubkeys.' } });
    }
}

module.exports = {
    handleGetRecentlyActivePubkeys
};