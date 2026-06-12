const {
  SlashCommandBuilder,
  MessageFlags,
  ChannelType,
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
  name: 'serverinfo',
  aliases: ['getinvite', 'svinfo', 'sinfo'],
  description: 'Get info and an invite link for a specific server by ID',
  category: 'Owner',
  ownerOnly: true,
  usage: '<guild_id>',
  slashData: new SlashCommandBuilder()
    .setName('serverinfo')
    .setDescription('Get info and an invite link for a specific server (Owner Only)')
    .addStringOption(opt => opt.setName('guild_id').setDescription('The ID of the server').setRequired(true)),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const user = isInteraction ? messageOrInteraction.user : messageOrInteraction.author;

    if (!config.ownerIds.includes(user.id)) {
      if (isInteraction) return messageOrInteraction.reply(cv2(`${config.emojis.error} Owner Only!`, true));
      return;
    }

    const guildId = isInteraction ? argsOrOptions.getString('guild_id') : argsOrOptions[0];

    if (!guildId)
      return messageOrInteraction.reply(
        cv2(`${config.emojis.error} Please provide a server ID! Usage: \`${config.prefix}serverinfo <server_id>\``, isInteraction)
      ).catch(() => {});

    let targetGuild = client.guilds.cache.get(guildId);
    if (!targetGuild) {
      try { targetGuild = await client.guilds.fetch(guildId); }
      catch { targetGuild = null; }
    }

    if (!targetGuild)
      return messageOrInteraction.reply(
        cv2(`${config.emojis.error} I am not in a server with that ID.`, isInteraction)
      ).catch(() => {});

    // Try to create an invite
    let inviteLink = 'Could not create an invite (Missing Permissions).';
    try {
      const channels = targetGuild.channels.cache.filter(c =>
        c.type === ChannelType.GuildText &&
        c.permissionsFor(targetGuild.members.me).has('CreateInstantInvite')
      );
      if (channels.size > 0) {
        const invite = await channels.first().createInvite({ maxAge: 86400, maxUses: 1, reason: 'Owner requested invite' });
        inviteLink = `https://discord.gg/${invite.code}`;
      }
    } catch { /* ignore */ }

    let ownerTag = 'Unknown';
    try {
      const owner = await targetGuild.fetchOwner();
      ownerTag = `${owner.user.tag} (\`${owner.id}\`)`;
    } catch { /* ignore */ }

    const guildIcon = targetGuild.iconURL({ dynamic: true, size: 512 }) || client.user.displayAvatarURL();

    const container = new ContainerBuilder();

    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## Server Info: ${targetGuild.name}\n` +
            `🆔 **ID:** \`${targetGuild.id}\`\n` +
            `👑 **Owner:** ${ownerTag}\n` +
            `👥 **Members:** ${targetGuild.memberCount}`
          )
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(guildIcon))
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `🔗 **Secret Invite:** ${inviteLink}`
      )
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
