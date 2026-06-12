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
  name: 'announce-update',
  aliases: ['updatebroadcast', 'v2update'],
  description: 'Broadcast the v2.0 UI & audio update to all server owners',
  category: 'Owner',
  ownerOnly: true,
  slashData: new SlashCommandBuilder()
    .setName('announce-update')
    .setDescription('Broadcast the v2.0 update to all server owners (Owner Only)'),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const user = isInteraction ? messageOrInteraction.user : messageOrInteraction.author;

    if (!config.ownerIds.includes(user.id)) {
      if (isInteraction) return messageOrInteraction.reply(cv2(`${config.emojis.error} Owner Only!`, true));
      return;
    }

    if (isInteraction) await messageOrInteraction.deferReply({ flags: [MessageFlags.Ephemeral] });

    const guilds = [...client.guilds.cache.values()];
    const totalGuilds = guilds.length;

    const initialContainer = new ContainerBuilder();
    initialContainer.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${config.emojis.loading} Broadcasting v2.0 Announcement\n` +
        `Preparing to send the new Components v2 update announcement to **${totalGuilds}** server owners...`
      )
    );
    initialContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
    initialContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

    let statusMsg;
    if (isInteraction) {
      await messageOrInteraction.editReply({ components: [initialContainer], flags: V2 });
    } else {
      statusMsg = await messageOrInteraction.reply({ components: [initialContainer], flags: V2 });
    }

    let successCount = 0;
    let failCount = 0;
    const botAvatar = client.user.displayAvatarURL({ dynamic: true, size: 512 });

    for (const guild of guilds) {
      try {
        const owner = await guild.fetchOwner().catch(() => null);
        if (!owner || !owner.user) {
          failCount++;
          continue;
        }

        const updateContainer = new ContainerBuilder();

        updateContainer.addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `## ${config.emojis.premium} Lenora v2.0 Major Update\n` +
                `Hello **${owner.user.username}**! As the owner of **${guild.name}**, we are thrilled to present our biggest upgrade ever.\n\n` +
                `### ✨ What's New in v2.0?\n` +
                `${config.emojis.success} **Next-Gen UI (Components v2):** Fully modern interactive layout with cinematic widescreen music cards and clean metadata.\n` +
                `${config.emojis.music} **Ultra-HD Audio:** Upgraded Lavalink audio engines delivering lag-free, studio-grade sound quality.\n` +
                `${config.emojis.filter_icon || '🎛️'} **Professional Filters:** Advanced audio equalizers, 8D audio, nightcore, and bassboost accessible in one click.\n` +
                `${config.emojis.setup || '⚙️'} **Server Customization:** Custom bot names, profile pictures, and banners to match your server's unique brand.\n\n` +
                `-# Upgrade your listening experience today! Join our support server for questions.`
              )
            )
            .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatar))
        );

        updateContainer.addSeparatorComponents(
          new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
        );

        const btnRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setLabel('Support Server')
            .setEmoji(config.emojis.support)
            .setStyle(ButtonStyle.Link)
            .setURL(config.supportServer),
          new ButtonBuilder()
            .setLabel('Invite Bot')
            .setEmoji(config.emojis.requested)
            .setStyle(ButtonStyle.Link)
            .setURL(config.botInvite)
        );

        updateContainer.addActionRowComponents(btnRow);
        updateContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
        updateContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

        await owner.user.send({ components: [updateContainer], flags: V2 });
        successCount++;
        // Small delay to prevent rate limits
        await new Promise(r => setTimeout(r, 200));
      } catch (err) {
        failCount++;
      }
    }

    const finalContainer = new ContainerBuilder();
    finalContainer.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${config.emojis.success} Announcement Broadcast Complete\n` +
        `Successfully sent v2.0 update notice to **${successCount}** server owners.\n` +
        `Failed / DMs disabled: **${failCount}**`
      )
    );
    finalContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
    finalContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

    if (isInteraction) {
      await messageOrInteraction.editReply({ components: [finalContainer], flags: V2 }).catch(() => {});
    } else if (statusMsg) {
      await statusMsg.edit({ components: [finalContainer], flags: V2 }).catch(() => {});
    }
  },
};
