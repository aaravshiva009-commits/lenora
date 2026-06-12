const {
  SlashCommandBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
} = require('discord.js');
const mongoose = require('mongoose');
const config = require('../../config');

module.exports = {
  name: 'ping',
  description: 'View the bot and database latency',
  category: 'Info',
  cooldown: 5,
  slashData: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('View the bot and database latency'),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const start = Date.now();

    // Initial reply to measure RTT
    const loadContainer = new ContainerBuilder();
    loadContainer.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`${config.emojis.loading} Measuring ping...`)
    );

    const reply = await messageOrInteraction.reply({
      components: [loadContainer],
      flags: MessageFlags.IsComponentsV2,
      fetchReply: true,
    });

    const msgPing = Date.now() - start;

    // Database Ping
    const dbStart = Date.now();
    await mongoose.connection.db.admin().ping();
    const dbPing = Date.now() - dbStart;

    const wsPing = client.ws.ping;

    const getStatus = (ms) => ms < 100 ? '🟢' : ms < 200 ? '🟡' : '🔴';

    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${config.emojis.ping} Pong!`
      )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `${getStatus(wsPing)} **WebSocket:** \`${wsPing}ms\`\n` +
        `${getStatus(msgPing)} **Message:** \`${msgPing}ms\`\n` +
        `${getStatus(dbPing)} **Database:** \`${dbPing}ms\``
      )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `-# Requested by **${isInteraction ? messageOrInteraction.user.tag : messageOrInteraction.author.tag}**\n` +
        `-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`
      )
    );

    if (isInteraction) {
      messageOrInteraction.editReply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      });
    } else {
      reply.edit({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      });
    }
  },
};
