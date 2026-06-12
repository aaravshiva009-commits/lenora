const {
  SlashCommandBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
} = require('discord.js');
const config = require('../../config');

const V2 = MessageFlags.IsComponentsV2;

function cv2(text, ephemeral = false) {
  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  c.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));
  return { components: [c], flags: ephemeral ? [MessageFlags.Ephemeral, V2] : V2 };
}

module.exports = {
  name: 'serverlist',
  aliases: ['slist', 'guilds'],
  description: 'View a list of all servers the bot is in',
  category: 'Owner',
  ownerOnly: true,
  slashData: new SlashCommandBuilder()
    .setName('serverlist')
    .setDescription('View a list of all servers the bot is in (Owner Only)'),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const user = isInteraction ? messageOrInteraction.user : messageOrInteraction.author;

    if (!config.ownerIds.includes(user.id)) {
      if (isInteraction) return messageOrInteraction.reply(cv2(`${config.emojis.error} Owner Only!`, true));
      return;
    }

    const guilds = [...client.guilds.cache.values()].sort((a, b) => b.memberCount - a.memberCount);

    const lines = guilds.slice(0, 50).map((g, i) =>
      `**${i + 1}.** ${g.name}\n> 🆔 \`${g.id}\` · 👥 ${g.memberCount} members`
    ).join('\n\n');

    const suffix = guilds.length > 50 ? `\n\n-# ...and ${guilds.length - 50} more servers.` : '';

    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${config.emojis.admin || '👑'} Server List — ${guilds.length} Total`
      )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent((lines || 'No servers found.') + suffix)
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`)
    );

    return messageOrInteraction.reply({
      components: [container],
      flags: isInteraction ? [MessageFlags.Ephemeral, V2] : V2,
    }).catch(() => {});
  },
};
