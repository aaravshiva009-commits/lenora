const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  SectionBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const config = require('../config');
const { User } = require('../database/schemas');
const ms = require('ms');

const V2 = MessageFlags.IsComponentsV2;

function makeC(text) {
  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  c.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));
  return c;
}

function cv2(text, ephemeral = true) {
  return { components: [makeC(text)], flags: ephemeral ? [MessageFlags.Ephemeral, V2] : V2 };
}

async function handleNopInteraction(client, interaction) {
  // ─── Trial Claim Logic ────────────────────────────────────────────────────
  if (interaction.customId === 'nop_trial_7d') {
    await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

    let user = await User.findOne({ userId: interaction.user.id });
    if (!user) user = await User.create({ userId: interaction.user.id });

    if (user.hasClaimedTrial) {
      return interaction.editReply({
        components: [makeC(`${config.emojis.error} You have already claimed your 7-day trial!`)],
        flags: [MessageFlags.Ephemeral, V2],
      });
    }

    user.noPrefix = true;
    user.noPrefixUntil = new Date(Date.now() + ms('7d'));
    user.hasClaimedTrial = true;
    await user.save();

    return interaction.editReply({
      components: [makeC(`${config.emojis.success} **Trial Activated!** You now have **No-Prefix** access for 7 days. Enjoy!`)],
      flags: [MessageFlags.Ephemeral, V2],
    });
  }

  await interaction.deferUpdate();

  if (!config.ownerIds.includes(interaction.user.id)) {
    return interaction.followUp(cv2(`${config.emojis.error} Owner Only!`)).catch(() => {});
  }

  const [action, targetId] = interaction.customId.split('_').slice(1);
  if (!targetId) return;

  const durations = {
    '1d': ms('1d'),
    '7d': ms('7d'),
    '30d': ms('30d'),
    '90d': ms('90d'),
    '1y': ms('365d'),
    'perm': Infinity,
  };

  let user = await User.findOne({ userId: targetId });
  if (!user) user = await User.create({ userId: targetId });

  if (action === 'revoke') {
    user.noPrefix = false;
    user.noPrefixUntil = null;
    await user.save();

    return interaction.editReply({
      components: [makeC(`${config.emojis.success} Revoked No-Prefix for <@${targetId}>.`)],
      flags: V2,
    });
  }

  if (action === 'close') {
    return interaction.message.delete().catch(() => {});
  }

  if (durations[action]) {
    user.noPrefix = true;
    user.noPrefixUntil = action === 'perm' ? null : new Date(Date.now() + durations[action]);
    await user.save();

    const timeStr = action === 'perm' ? 'Permanent' : action;

    // DM the user
    const targetUser = await client.users.fetch(targetId).catch(() => null);
    if (targetUser) {
      const botAvatar = client.user.displayAvatarURL({ dynamic: true, size: 512 });
      const dmContainer = new ContainerBuilder();

      dmContainer.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## ✨ No-Prefix Granted!\n` +
              `You have been granted **No-Prefix** access for **${config.botName}**!\n\n` +
              `${config.emojis.dot} **Duration:** \`${timeStr}\`\n` +
              `${config.emojis.dot} **What is this?** You can now use bot commands without typing the prefix \`${config.prefix}\`!\n\n` +
              `-# Enjoy your seamless experience with ${config.botName}!`
            )
          )
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatar))
      );
      dmContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
      dmContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

      await targetUser.send({ components: [dmContainer], flags: V2 }).catch(() => {});
    }

    return interaction.editReply({
      components: [makeC(`${config.emojis.success} Granted No-Prefix to <@${targetId}> for **${timeStr}**.`)],
      flags: V2,
    });
  }

  return false;
}

module.exports = { handleNopInteraction };
