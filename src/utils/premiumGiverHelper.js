const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  SectionBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const config = require('../config');
const PremiumManager = require('./PremiumManager');
const { User, Guild } = require('../database/schemas');
const ms = require('ms');

const V2 = MessageFlags.IsComponentsV2;

function cv2(text, ephemeral = true) {
  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  c.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));
  return { components: [c], flags: ephemeral ? [MessageFlags.Ephemeral, V2] : V2 };
}

async function handlePremiumGiverInteraction(client, interaction) {
  if (!config.ownerIds.includes(interaction.user.id)) {
    return interaction.reply(cv2(`${config.emojis.error} Owner Only!`)).catch(() => {});
  }

  // --- Button Handlers (Open Modals) ---
  if (interaction.isButton()) {
    if (interaction.customId === 'pgive_server') {
      const modal = new ModalBuilder()
        .setCustomId('modal_pgive_server')
        .setTitle('Give Server Premium');

      modal.addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('guild_id')
            .setLabel('Guild ID')
            .setPlaceholder('Enter Discord Server ID')
            .setRequired(true)
            .setStyle(TextInputStyle.Short)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('duration')
            .setLabel('Duration (e.g. 1mo, 1y, permanent)')
            .setPlaceholder('7d, 1mo, 1y, permanent')
            .setRequired(true)
            .setStyle(TextInputStyle.Short)
        )
      );

      return interaction.showModal(modal);
    }

    if (interaction.customId === 'pgive_user') {
      const modal = new ModalBuilder()
        .setCustomId('modal_pgive_user')
        .setTitle('Give User Premium Slots');

      modal.addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('user_id')
            .setLabel('User ID')
            .setPlaceholder('Enter User ID')
            .setRequired(true)
            .setStyle(TextInputStyle.Short)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('slots')
            .setLabel('Number of Slots')
            .setPlaceholder('1, 5, 10...')
            .setRequired(true)
            .setStyle(TextInputStyle.Short)
        )
      );

      return interaction.showModal(modal);
    }
  }

  // --- Modal Submissions ---
  if (interaction.isModalSubmit()) {
    if (interaction.customId === 'modal_pgive_server') {
      const guildId = interaction.fields.getTextInputValue('guild_id');
      const duration = interaction.fields.getTextInputValue('duration');

      const guild = await PremiumManager.getGuildData(guildId);
      guild.isPremium = true;
      await guild.save();

      // DM the server owner
      const targetGuild = await client.guilds.fetch(guildId).catch(() => null);
      if (targetGuild) {
        const owner = await targetGuild.fetchOwner().catch(() => null);
        if (owner) {
          const botAvatar = client.user.displayAvatarURL({ dynamic: true, size: 512 });

          const dmContainer = new ContainerBuilder();
          dmContainer.addSectionComponents(
            new SectionBuilder()
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `## ${config.emojis.premium} Premium Activated!\n` +
                  `Congratulations! **Premium Status** has been manually activated for your server: **${targetGuild.name}**.\n\n` +
                  `${config.emojis.dot} **Benefits:** Custom branding, 2000% volume, and priority playback.\n` +
                  `${config.emojis.dot} **Setup:** Use \`${config.prefix}setup\` to customize the bot's identity!\n\n` +
                  `-# Thank you for using ${config.botName}!`
                )
              )
              .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatar))
          );
          dmContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
          dmContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

          await owner.send({ components: [dmContainer], flags: V2 }).catch(() => {});
        }
      }

      return interaction.reply(
        cv2(`${config.emojis.success} **Success!** Premium granted to server \`${guildId}\` for \`${duration}\`.`)
      ).catch(() => {});
    }

    if (interaction.customId === 'modal_pgive_user') {
      const userId = interaction.fields.getTextInputValue('user_id');
      const slots = parseInt(interaction.fields.getTextInputValue('slots'));

      if (isNaN(slots))
        return interaction.reply(cv2(`${config.emojis.error} Invalid number of slots!`)).catch(() => {});

      const user = await PremiumManager.getUserData(userId);
      user.premiumSlots += slots;
      await user.save();

      // DM the user
      const targetUser = await client.users.fetch(userId).catch(() => null);
      if (targetUser) {
        const botAvatar = client.user.displayAvatarURL({ dynamic: true, size: 512 });

        const dmContainer = new ContainerBuilder();

        dmContainer.addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `## ${config.emojis.premium} Congratulations!\n` +
                `You have been granted **${slots}** premium slot${slots !== 1 ? 's' : ''} for **${config.botName}**!\n\n` +
                `${config.emojis.dot} **What now?** Use \`${config.prefix}premium\` in any server to activate it.\n` +
                `${config.emojis.dot} **Benefits:** Custom branding, 2000% volume, and more!\n\n` +
                `-# Thank you for supporting ${config.botName}!`
              )
            )
            .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatar))
        );

        dmContainer.addSeparatorComponents(
          new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small)
        );

        const btnRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setLabel('Support Server')
            .setStyle(ButtonStyle.Link)
            .setURL(config.supportServer)
        );
        dmContainer.addActionRowComponents(btnRow);
        dmContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
        dmContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

        await targetUser.send({ components: [dmContainer], flags: V2 }).catch(() => {});
      }

      return interaction.reply(
        cv2(`${config.emojis.success} **Success!** Added \`${slots}\` premium slot${slots !== 1 ? 's' : ''} to <@${userId}>.`)
      ).catch(() => {});
    }
  }

  return false;
}

module.exports = { handlePremiumGiverInteraction };
