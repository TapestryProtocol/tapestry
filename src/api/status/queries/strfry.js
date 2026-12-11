/**
 * Strfry Statistics Query Handler
 * Returns event statistics from the strfry relay
 */

const { exec } = require('child_process');
const { answerFailure } = require('../../../lib/answer-failure');

/**
 * Handler for getting strfry event statistics
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
function handleStrfryStats(req, res) {
    console.log('Getting strfry event statistics...');
    
    // Set the response header to ensure it's always JSON
    res.setHeader('Content-Type', 'application/json');
    
    exec('brainstorm-strfry-stats', (error, stdout) => {
        if (error) {
            return answerFailure(res, error, {
                label: 'strfry stats',
                status: 200,
                body: (reason) => ({
                    success: false,
                    stats: {
                        total: 0,
                        kind3: 0,
                        kind1984: 0,
                        kind10000: 0,
                        error: `Could not read the relay's statistics (${reason}).`
                    },
                    error: `Could not read the relay's statistics (${reason}).`
                })
            });
        }
        
        try {
            // Parse the JSON output from the script
            const stats = JSON.parse(stdout);
            console.log('Strfry stats:', stats);
            
            return res.json({
                success: true,
                stats: {
                    ...stats,
                    error: null
                },
                error: null
            });
        } catch (parseError) {
            console.error('Error parsing strfry stats output:', parseError, 'Output was:', stdout);
            return res.json({
                success: false,
                stats: {
                    total: 0,
                    kind3: 0,
                    kind1984: 0,
                    kind10000: 0,
                    error: `Error parsing strfry stats output: ${parseError.message}`
                },
                error: `Error parsing strfry stats output: ${parseError.message}`
            });
        }
    });
}

module.exports = {
    handleStrfryStats
};
