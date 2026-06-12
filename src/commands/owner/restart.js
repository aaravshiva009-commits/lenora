const { SlashCommandBuilder } = require('discord.js');
const config = require('../../config');

module.exports = {
  name: 'restart',
  description: 'Gracefully restarts the bot (Owner Only)',
  category: 'Owner',
  ownerOnly: true,
  slashData: new SlashCommandBuilder()
    .setName('restart')
    .setDescription('Gracefully restarts the bot (Owner Only)'),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const user = isInteraction ? messageOrInteraction.user : messageOrInteraction.author;

    if (!config.ownerIds.includes(user.id)) {
      const msg = `${config.emojis.error} Owner Only!`;
      if (isInteraction) return messageOrInteraction.reply({ content: msg, ephemeral: true });
      return;
    }

    try {
      await messageOrInteraction.reply(`${config.emojis.success} Restarting the bot...`).catch(() => {});
      
      // Destroy the client gracefully
      client.destroy();
      
      // Exit the process (Requires a process manager like PM2 or Nodemon to restart)
      process.exit(0);
    } catch (err) {
      console.error(err);
    }
  },
};
