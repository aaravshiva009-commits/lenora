const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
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

const V2 = MessageFlags.IsComponentsV2;

function cv2(text, ephemeral = false) {
  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  c.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));
  return { components: [c], flags: ephemeral ? [MessageFlags.Ephemeral, V2] : V2 };
}

module.exports = {
  name: 'reinvite',
  description: 'Sends a reinvite link to a server owner to fix permissions',
  category: 'Owner',
  ownerOnly: true,
  usage: '[guild_id]',
  slashData: new SlashCommandBuilder()
    .setName('reinvite')
    .setDescription('Sends a reinvite link to a server owner to fix permissions (Owner Only)')
    .addStringOption(opt => opt.setName('guild_id').setDescription('The ID of the server')),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const user = isInteraction ? messageOrInteraction.user : messageOrInteraction.author;

    if (!config.ownerIds.includes(user.id)) {
      if (isInteraction) return messageOrInteraction.reply(cv2(`${config.emojis.error} Owner Only!`, true));
      return;
    }

    const guildId = isInteraction ? argsOrOptions.getString('guild_id') : argsOrOptions[0];

    let targetGuild = messageOrInteraction.guild;
    if (guildId) {
      try { targetGuild = await client.guilds.fetch(guildId); }
      catch { targetGuild = null; }
    }

    if (!targetGuild)
      return messageOrInteraction.reply(
        cv2(`${config.emojis.error} Could not find that server. Please provide a valid Guild ID.`, isInteraction)
      ).catch(() => {});

    try {
      const serverOwner = await targetGuild.fetchOwner();
      const reinviteUrl = 'https://discord.com/oauth2/authorize?client_id=1504018457023348826';
      const guildIcon = targetGuild.iconURL({ dynamic: true, size: 512 }) || client.user.displayAvatarURL();

      // DM container to guild owner
      const dmContainer = new ContainerBuilder();

      dmContainer.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## ${config.emojis.warning || '⚠️'} Re-Invite Required\n` +
              `Hello **${serverOwner.user.username}**,\n\n` +
              `It seems the bot had missing permissions in **${targetGuild.name}**. ` +
              `Please re-invite the bot using the link below to restore full functionality.\n\n` +
              `-# Sorry for the inconvenience! — ${client.user.username}`
            )
          )
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(guildIcon))
      );

      dmContainer.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
      );

      const dmRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel('Rejoin Bot')
          .setStyle(ButtonStyle.Link)
          .setURL(reinviteUrl)
          .setEmoji(config.emojis.invite || '🔗'),
        new ButtonBuilder()
          .setLabel('Support Server')
          .setStyle(ButtonStyle.Link)
          .setURL(config.supportServer)
          .setEmoji(config.emojis.support || '🛠️'),
      );

      dmContainer.addActionRowComponents(dmRow);
      dmContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
      dmContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

      await serverOwner.user.send({ components: [dmContainer], flags: V2 });

      return messageOrInteraction.reply(
        cv2(
          `${config.emojis.success} Successfully sent the reinvite panel to the owner of **${targetGuild.name}** (\`${serverOwner.user.tag}\`).`,
          isInteraction
        )
      ).catch(() => {});

    } catch (err) {
      return messageOrInteraction.reply(
        cv2(
          `${config.emojis.error} Failed to send DM to the owner of **${targetGuild.name}**. They might have their DMs disabled.`,
          isInteraction
        )
      ).catch(() => {});
    }
  },
};
