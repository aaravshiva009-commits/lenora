const {
  SlashCommandBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  SectionBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const config = require('../../config');
const os = require('os');

module.exports.botinfo = {
  name: 'botinfo',
  aliases: ['info', 'bi', 'about'],
  description: 'Show information about the bot',
  category: 'Info',
  cooldown: 10,
  slashData: new SlashCommandBuilder()
    .setName('botinfo')
    .setDescription('Show information about the bot'),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const uptime = process.uptime();
    const hours = Math.floor(uptime / 3600);
    const minutes = Math.floor((uptime % 3600) / 60);
    const seconds = Math.floor(uptime % 60);
    const memUsed = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2);
    const botAvatar = client.user.displayAvatarURL({ dynamic: true, size: 512 });

    const container = new ContainerBuilder();

    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${config.botName} — Bot Info\n` +
            `-# ${config.botName} Music v2.0 · Powered by Lavalink`
          )
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatar))
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `${config.emojis.artist} **Bot Name:** ${client.user.tag}\n` +
        `${config.emojis.dot} **Bot ID:** \`${client.user.id}\`\n` +
        `${config.emojis.queue} **Commands:** \`${client.commands.size}\`\n` +
        `${config.emojis.dot} **Servers:** \`${client.guilds.cache.size}\`\n` +
        `${config.emojis.requested} **Users:** \`${client.users.cache.size}\``
      )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `${config.emojis.ping} **Ping:** \`${client.ws.ping}ms\`\n` +
        `${config.emojis.uptime} **Uptime:** \`${hours}h ${minutes}m ${seconds}s\`\n` +
        `${config.emojis.memory} **Memory:** \`${memUsed} MB\`\n` +
        `${config.emojis.support} **Node.js:** \`${process.version}\`\n\n` +
        `-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`
      )
    );

    messageOrInteraction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};

module.exports.invite = {
  name: 'invite',
  description: 'Get the bot invite link',
  category: 'Info',
  cooldown: 5,
  slashData: new SlashCommandBuilder()
    .setName('invite')
    .setDescription('Get the bot invite link'),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const botAvatar = client.user.displayAvatarURL({ dynamic: true, size: 512 });

    const container = new ContainerBuilder();

    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${config.emojis.invite} Invite ${config.botName}\n` +
            `[**Click here to invite me**](${config.botInvite})\n` +
            `[**Support Server**](${config.supportServer})`
          )
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatar))
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`)
    );

    messageOrInteraction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};
