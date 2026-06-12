const {
  ActionRowBuilder,
  StringSelectMenuBuilder,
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

function getCategories(client) {
  const categories = {};
  for (const [, command] of client.commands) {
    const cat = command.category || 'Misc';
    if (cat.toLowerCase() === 'owner') continue;
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(command);
  }
  return categories;
}

const categoryEmojis = {
  music: config.emojis.cat_music,
  info: config.emojis.cat_info,
  utility: config.emojis.cat_utility,
  misc: config.emojis.cat_misc,
  premium: config.emojis.cat_premium,
};

const categoryDescriptions = {
  music: 'All music playback and control commands',
  info: 'Bot and server information commands',
  utility: 'Utility and moderation commands',
  misc: 'Miscellaneous commands',
  premium: 'Exclusive features for premium servers and users',
};

function buildMainContainer(client, prefix, botAvatar) {
  const categories = getCategories(client);
  const container = new ContainerBuilder();

  // Header section with bot thumbnail
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `## ${config.botName} — Help Menu\n` +
          `${config.emojis.dot} A premium quality music bot with a breathtaking experience.\n` +
          `${config.emojis.dot} Prefix: \`${prefix}\` · Use \`${prefix}help <command>\` for details.\n` +
          `[Invite ${config.botName}](${config.botInvite}) | [Support Server](${config.supportServer})`
        )
      )
      .setThumbnailAccessory(
        new ThumbnailBuilder().setURL(botAvatar)
      )
  );

  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
  );

  // Category overview
  const catLines = Object.entries(categories)
    .map(([cat, cmds]) => {
      const emoji = categoryEmojis[cat.toLowerCase()] || '📦';
      return `${emoji} **${cat}** — ${cmds.length} commands`;
    })
    .join('\n');

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(catLines)
  );

  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small)
  );

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`)
  );

  // Select menu
  const selectOptions = Object.entries(categories).map(([cat, cmds]) => ({
    label: cat,
    description: categoryDescriptions[cat.toLowerCase()] || `${cmds.length} commands`,
    value: cat.toLowerCase(),
    emoji: categoryEmojis[cat.toLowerCase()] || '📦',
  }));

  const selectRow = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('help_category')
      .setPlaceholder(`${config.emojis.drop_folder || '📁'} Select a category...`)
      .addOptions(selectOptions),
  );

  const buttonRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel('Support')
      .setEmoji(config.emojis.support)
      .setStyle(ButtonStyle.Link)
      .setURL(config.supportServer),
    new ButtonBuilder()
      .setLabel('Invite Me')
      .setEmoji(config.emojis.requested)
      .setStyle(ButtonStyle.Link)
      .setURL(config.botInvite),
  );

  container.addActionRowComponents(selectRow);
  container.addActionRowComponents(buttonRow);

  return { container, categories };
}

function buildCategoryContainer(categories, selectedCat, prefix, botAvatar) {
  const cmds = categories[selectedCat];
  const emoji = categoryEmojis[selectedCat.toLowerCase()] || '📦';
  const container = new ContainerBuilder();

  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `## ${emoji} ${selectedCat} Commands`
        )
      )
      .setThumbnailAccessory(
        new ThumbnailBuilder().setURL(botAvatar)
      )
  );

  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
  );

  const cmdLines = cmds
    .map(c =>
      `**\`${prefix}${c.name}${c.usage ? ' ' + c.usage : ''}\`**\n-# ${c.description || 'No description'}`
    )
    .join('\n\n');

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(cmdLines)
  );

  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small)
  );

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `-# ${cmds.length} commands · Use \`${prefix}help <command>\` for details\n` +
      `-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`
    )
  );

  return container;
}

module.exports = {
  name: 'help',
  aliases: ['h', 'commands', 'cmds'],
  description: 'Show all commands and help menu',
  usage: '[command]',
  category: 'Info',
  cooldown: 5,
  slashData: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Show all commands and help menu')
    .addStringOption(opt => opt.setName('command').setDescription('Get help for a specific command')),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const user = isInteraction ? messageOrInteraction.user : messageOrInteraction.author;
    const botAvatar = client.user.displayAvatarURL({ dynamic: true, size: 512 });

    // ─── Guild prefix ─────────────────────────────────────────────────────
    const { Guild } = require('../../database/schemas');
    let guildData = await Guild.findOne({ guildId: messageOrInteraction.guildId }).catch(() => null);
    const prefix = guildData?.prefix || config.prefix;

    // ─── Specific command help ────────────────────────────────────────────
    const commandName = isInteraction ? argsOrOptions.getString('command') : argsOrOptions[0];

    if (commandName) {
      const cmd = client.commands.get(commandName.toLowerCase()) ||
                  client.commands.get(client.aliases.get(commandName.toLowerCase()));

      if (!cmd) {
        const container = new ContainerBuilder();
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `${config.emojis.error} Command \`${commandName}\` not found!`
          )
        );
        return messageOrInteraction.reply({
          components: [container],
          flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
        }).catch(() => {});
      }

      const container = new ContainerBuilder();

      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## 📖 ${cmd.name}\n${cmd.description || 'No description provided.'}`
            )
          )
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatar))
      );

      container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
      );

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `${config.emojis.pen} **Usage:** \`${prefix}${cmd.name}${cmd.usage ? ' ' + cmd.usage : ''}\`\n` +
          `🏷️ **Category:** ${cmd.category || 'Misc'}\n` +
          `${config.emojis.duration} **Cooldown:** ${cmd.cooldown || 3}s` +
          (cmd.aliases?.length ? `\n${config.emojis.shuffle_icon} **Aliases:** ${cmd.aliases.map(a => `\`${a}\``).join(', ')}` : '') +
          `\n\n-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`
        )
      );

      return messageOrInteraction.reply({
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      }).catch(() => {});
    }

    // ─── Main help menu ───────────────────────────────────────────────────
    const { container, categories } = buildMainContainer(client, prefix, botAvatar);

    // Rebuild select menu for collector use
    const selectOptions = Object.entries(categories).map(([cat, cmds]) => ({
      label: cat,
      description: categoryDescriptions[cat.toLowerCase()] || `${cmds.length} commands`,
      value: cat.toLowerCase(),
      emoji: categoryEmojis[cat.toLowerCase()] || '📦',
    }));
    const selectRow = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('help_category')
        .setPlaceholder(`${config.emojis.drop_folder || '📁'} Select a category...`)
        .addOptions(selectOptions),
    );
    const buttonRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Support')
        .setEmoji(config.emojis.support)
        .setStyle(ButtonStyle.Link)
        .setURL(config.supportServer),
      new ButtonBuilder()
        .setLabel('Invite Me')
        .setEmoji(config.emojis.requested)
        .setStyle(ButtonStyle.Link)
        .setURL(config.botInvite),
    );

    const helpMsg = await messageOrInteraction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      fetchReply: true,
    }).catch(() => null);

    if (!helpMsg) return;

    // Collector for category select
    const collector = helpMsg.createMessageComponentCollector({
      filter: (i) => i.user.id === user.id && i.customId === 'help_category',
      time: 60000,
    });

    collector.on('collect', async (interaction) => {
      await interaction.deferUpdate().catch(() => {});

      const selectedCat = Object.keys(categories).find(
        (c) => c.toLowerCase() === interaction.values[0]
      );
      if (!selectedCat) return;

      const catContainer = buildCategoryContainer(categories, selectedCat, prefix, botAvatar);

      // Re-add the select + button rows to the new container
      catContainer.addActionRowComponents(selectRow);
      catContainer.addActionRowComponents(buttonRow);

      await helpMsg.edit({
        components: [catContainer],
        flags: MessageFlags.IsComponentsV2,
      }).catch(() => {});
    });

    collector.on('end', () => {
      // Rebuild container with only the button row (select disabled)
      const endContainer = new ContainerBuilder();
      endContainer.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `-# ⏱️ Help menu expired. Run \`${prefix}help\` again.`
        )
      );
      endContainer.addActionRowComponents(buttonRow);
      helpMsg.edit({
        components: [endContainer],
        flags: MessageFlags.IsComponentsV2,
      }).catch(() => {});
    });
  },
};
