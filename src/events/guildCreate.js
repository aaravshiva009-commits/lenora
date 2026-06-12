const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const config = require('../config');

module.exports = {
  name: 'guildCreate',
  once: false,
  async execute(guild, client) {
    // Attempt to find the inviter via audit logs
    let inviter = null;
    if (guild.members.me.permissions.has(PermissionFlagsBits.ViewAuditLog)) {
      const auditLogs = await guild.fetchAuditLogs({ limit: 1, type: 28 }).catch(() => null); // 28 is BOT_ADD
      const logEntry = auditLogs?.entries.first();
      if (logEntry && logEntry.target.id === client.user.id) {
        inviter = logEntry.executor;
      }
    }

    const embed = new EmbedBuilder()
      .setColor(config.colors.main)
      .setTitle(`✨ Thanks for adding ${config.botName}!`)
      .setThumbnail(client.user.displayAvatarURL())
      .setDescription(
        `Hello! I'm **${config.botName}**, a premium quality music bot designed to provide a breathtaking audio experience on Discord.\n\n` +
        `${config.emojis.dot} **Prefix:** \`${config.prefix}\` (or mention me)\n` +
        `${config.emojis.dot} **Help:** Type \`${config.prefix}help\` to see all commands\n` +
        `${config.emojis.dot} **Slash Commands:** I fully support \`/\` commands!\n\n` +
        `We are thrilled to be part of **${guild.name}**. If you need any help, feel free to join our support server.`
      )
      .addFields(
        { name: '🚀 Quick Start', value: `Join a voice channel and type \`${config.prefix}play <song>\`` }
      )
      .setFooter({ text: `Developed with ❤️ | ${config.botName} v2.0` });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Support Server')
        .setEmoji(config.emojis.support)
        .setStyle(ButtonStyle.Link)
        .setURL(config.supportServer),
      new ButtonBuilder()
        .setLabel('Invite Me')
        .setEmoji(config.emojis.requested)
        .setStyle(ButtonStyle.Link)
        .setURL(config.botInvite)
    );

    // Try to send to system channel, then inviter, then first available channel
    try {
      if (guild.systemChannel) {
        await guild.systemChannel.send({ embeds: [embed], components: [row] });
      } else {
        const channel = guild.channels.cache.find(c => 
          c.type === 0 && // TextChannel
          c.permissionsFor(guild.members.me).has(PermissionFlagsBits.SendMessages)
        );
        if (channel) await channel.send({ embeds: [embed], components: [row] });
      }

      // Always try to DM the owner
      const owner = await guild.fetchOwner().catch(() => null);
      if (owner) {
        await owner.send({ 
          content: `Hello **${owner.user.username}**! Thanks for adding me to **${guild.name}**!`,
          embeds: [embed], 
          components: [row] 
        }).catch(() => {});
      }
    } catch (err) {
      console.error(`[EVT] Failed to send welcome message in ${guild.name}:`, err.message);
    }

    // --- Global Server Join Log ---
    if (config.guildLogChannel) {
      try {
        const logChannel = await client.channels.fetch(config.guildLogChannel).catch(() => null);
        if (logChannel) {
          let inviteLink = 'Could not create invite';
          try {
            const inviteChannel = guild.channels.cache.find(c => c.type === 0 && c.permissionsFor(guild.members.me).has(PermissionFlagsBits.CreateInstantInvite));
            if (inviteChannel) {
              const invite = await inviteChannel.createInvite({ maxAge: 0, maxUses: 0, reason: 'Bot Added to Server Log' });
              inviteLink = `https://discord.gg/${invite.code}`;
            }
          } catch {}

// Import V2 components at the top (handled below)
          const { ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, SectionBuilder, ThumbnailBuilder, MessageFlags } = require('discord.js');
          const V2 = MessageFlags.IsComponentsV2;

          const container = new ContainerBuilder();

          container.addSectionComponents(
            new SectionBuilder()
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `## ${config.emojis.join_party} New Server Joined!\n` +
                  `We have been added to a new server! ${config.emojis.join_stars}\n\n` +
                  `${config.emojis.join_name} **Server Name:** \`${guild.name}\`\n` +
                  `${config.emojis.join_id} **Server ID:** \`${guild.id}\`\n` +
                  `${config.emojis.join_members} **Member Count:** \`${guild.memberCount}\` members\n\n` +
                  `${config.emojis.join_owner} **Owner:** <@${guild.ownerId}> (\`${guild.ownerId}\`)\n\n` +
                  `${config.emojis.join_invite} **Server Invite:** ${inviteLink}`
                )
              )
              .setThumbnailAccessory(new ThumbnailBuilder().setURL(guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL()))
          );

          container.addSeparatorComponents(
            new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small)
          );

          container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`Total Servers: ${client.guilds.cache.size} • <t:${Math.floor(Date.now() / 1000)}:d>`)
          );
          
          await logChannel.send({ components: [container], flags: V2 }).catch(() => {});
        }
      } catch (err) {
        console.error(`[EVT] Failed to send to guildLogChannel:`, err.message);
      }
    }
  },
};
