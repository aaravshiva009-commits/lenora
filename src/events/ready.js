const colors = require('colors');
const { ActivityType } = require('discord.js');
const config = require('../config');

module.exports = {
  name: 'ready',
  once: true,
  execute(client) {
    console.log(colors.green.bold(`
╔══════════════════════════════════════╗
║         VeLyX Music Bot v2.0         ║
╠══════════════════════════════════════╣
║  ✅ Logged in as: ${client.user.tag.padEnd(17)}║
║  📡 Guilds: ${String(client.guilds.cache.size).padEnd(25)}║
║  👥 Users:  ${String(client.users.cache.size).padEnd(25)}║
║  📦 Commands: ${String(client.commands.size).padEnd(23)}║
╚══════════════════════════════════════╝
    `));

    // Rotating presence
    const activities = [
      { name: `${config.prefix}help | Music`, type: ActivityType.Listening },
      { name: `${client.guilds.cache.size} servers 🎶`, type: ActivityType.Watching },
      { name: `${config.prefix}play <song>`, type: ActivityType.Playing },
    ];

    let i = 0;
    const setActivity = () => {
      const act = activities[i % activities.length];
      client.user.setPresence({
        activities: [act],
        status: 'dnd',
      });
      i++;
    };

    setActivity();
    setInterval(setActivity, 15000);
  },
};
