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
const { User } = require('../../database/schemas');

const V2 = MessageFlags.IsComponentsV2;

function cv2(text, ephemeral = false) {
  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  c.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));
  return { components: [c], flags: ephemeral ? [MessageFlags.Ephemeral, V2] : V2 };
}

module.exports = {
  name: 'nop',
  description: 'Manage No-Prefix status for users',
  category: 'Owner',
  ownerOnly: true,
  slashData: new SlashCommandBuilder()
    .setName('nop')
    .setDescription('Manage No-Prefix status (Owner Only)')
    .addSubcommand(sub =>
      sub.setName('add').setDescription('Open interactive panel for a user')
        .addUserOption(opt => opt.setName('user').setDescription('The user to manage').setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName('list').setDescription('List all NP users')
    ),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const user = isInteraction ? messageOrInteraction.user : messageOrInteraction.author;

    if (!config.ownerIds.includes(user.id)) {
      if (isInteraction) return messageOrInteraction.reply(cv2(`${config.emojis.error} Owner Only!`, true));
      return;
    }

    const sub = isInteraction ? argsOrOptions.getSubcommand() : argsOrOptions[0]?.toLowerCase();

    // ─── Add ──────────────────────────────────────────────────────────────────
    if (sub === 'add') {
      let target;
      if (isInteraction) {
        target = argsOrOptions.getUser('user');
      } else {
        target = messageOrInteraction.mentions.users.first() ||
          await client.users.fetch(argsOrOptions[1]).catch(() => null);
      }

      if (!target)
        return messageOrInteraction.reply(
          cv2(`${config.emojis.error} Please mention a user or provide their ID.`, isInteraction)
        ).catch(() => {});

      const targetAvatar = target.displayAvatarURL({ dynamic: true, size: 512 });

      const container = new ContainerBuilder();

      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## ${config.emojis.admin || '🛡️'} No-Prefix Management\n` +
              `Assign No-Prefix access to **${target.tag}**.\n\n` +
              `${config.emojis.dot} **User:** ${target.tag} (\`${target.id}\`)\n` +
              `-# Select a duration using the buttons below.`
            )
          )
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(targetAvatar))
      );

      container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
      );

      const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`nop_1d_${target.id}`).setLabel('1 Day').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`nop_7d_${target.id}`).setLabel('7 Days').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`nop_30d_${target.id}`).setLabel('30 Days').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`nop_90d_${target.id}`).setLabel('90 Days').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`nop_1y_${target.id}`).setLabel('1 Year').setStyle(ButtonStyle.Secondary),
      );

      const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`nop_perm_${target.id}`).setLabel('Permanent').setStyle(ButtonStyle.Success).setEmoji(config.emojis.permanent),
        new ButtonBuilder().setCustomId(`nop_revoke_${target.id}`).setLabel('Revoke').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId(`nop_close_${target.id}`).setLabel('Close').setStyle(ButtonStyle.Secondary),
      );

      container.addActionRowComponents(row1);
      container.addActionRowComponents(row2);

      container.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

      return messageOrInteraction.reply({ components: [container], flags: V2 }).catch(() => {});
    }

    // ─── List ─────────────────────────────────────────────────────────────────
    if (sub === 'list') {
      const users = await User.find({ noPrefix: true });

      if (!users.length)
        return messageOrInteraction.reply(
          cv2('No users have No-Prefix status.', isInteraction)
        ).catch(() => {});

      const list = users.map(u => {
        const time = u.noPrefixUntil
          ? `<t:${Math.floor(u.noPrefixUntil.getTime() / 1000)}:R>`
          : '`Permanent`';
        return `> <@${u.userId}> · Expires: ${time}`;
      }).join('\n');

      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `## ${config.emojis.premium} No-Prefix Users\n${list}`
        )
      );
      container.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

      return messageOrInteraction.reply({ components: [container], flags: V2 }).catch(() => {});
    }

    // ─── Default usage ────────────────────────────────────────────────────────
    if (!isInteraction) {
      const container = new ContainerBuilder();
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `## ${config.emojis.admin || '🛡️'} NP Admin Panel\n` +
          `\`${config.prefix}nop add <@user>\` — Open interactive panel\n` +
          `\`${config.prefix}nop list\` — List all NP users`
        )
      );
      container.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));
      messageOrInteraction.reply({ components: [container], flags: V2 }).catch(() => {});
    }
  },
};
