// This file auto-registers all named exports from controls.js as individual command files
// by acting as individual command entry points

const controls = require('./controls');

// Re-export every named export as a standalone command module
// The CommandHandler in handlers/CommandHandler.js will pick these up
module.exports = controls.skip;
