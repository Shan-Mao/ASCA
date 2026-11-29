// Compatibility entry for existing integrations; all shared gameplay lives in game-core.js.
if (typeof module === 'object' && module.exports) module.exports = require('./game-core.js');
