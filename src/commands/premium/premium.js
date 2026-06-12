const {
  ButtonBuilder,
  ActionRowBuilder,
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
const PremiumManager = require('../../utils/PremiumManager');
const { User, Guild } = require('../../database/schemas');

const V2 = MessageFlags.IsComponentsV2;

function cv2(text, ephemeral = false) {
  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  c.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));
  return { components: [c], flags: ephemeral ? [MessageFlags.Ephemeral, V2] : V2 };
}

module.exports = {
  // ─── Premium Overview ────────────────────────────────────────────────────
  premium: {
    name: 'premium',
    aliases: ['prem'],
    description: 'View your premium status and manage slots',
    category: 'Premium',
    cooldown: 5,
    slashData: new SlashCommandBuilder()
      .setName('premium')
      .setDescription('View your premium status and manage slots'),
    async execute(messageOrInteraction, argsOrOptions, client) {
      const author = messageOrInteraction.isChatInputCommand?.()
        ? messageOrInteraction.user
        : messageOrInteraction.author;
      const guildId = messageOrInteraction.guildId;

      const userData = await PremiumManager.getUserData(author.id);
      const guildData = await PremiumManager.getGuildData(guildId);

      const avatarUrl = author.displayAvatarURL({ dynamic: true, size: 512 });
      const available = userData.premiumSlots - userData.assignedGuilds.length;

      const container = new ContainerBuilder();

      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## ${config.emojis.premium} Premium Overview\n` +
              `Welcome to the **Premium Management System** for **${config.botName}**.\n\n` +
              `${config.emojis.dot} **Your Status:** ${userData.premiumSlots > 0 ? '`Premium Active`' : '`Standard User`'}\n` +
              `${config.emojis.dot} **Server Status:** ${guildData.isPremium ? `\`Enabled\` ${config.emojis.success}` : `\`Disabled\` ${config.emojis.error}`}\n` +
              `${config.emojis.dot} **Available Slots:** \`${available}\` / \`${userData.premiumSlots}\``
            )
          )
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl))
      );

      container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
      );

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `**✨ Exclusive Benefits**\n` +
          `> ${config.emojis.dot} **Volume Control:** Unlock up to \`2000%\` loudness.\n` +
          `> ${config.emojis.dot} **Custom Branding:** Set a custom name for the bot.\n` +
          `> ${config.emojis.dot} **Visual Identity:** Custom PFP and Banner support.\n` +
          `> ${config.emojis.dot} **Priority:** Faster playback and premium support.\n\n` +
          `-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`
        )
      );

      container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small)
      );

      const btnRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('premium_activate')
          .setLabel('Activate Premium')
          .setStyle(ButtonStyle.Success)
          .setDisabled(guildData.isPremium || userData.premiumSlots <= userData.assignedGuilds.length),
        new ButtonBuilder()
          .setCustomId('premium_deactivate')
          .setLabel('Deactivate Premium')
          .setStyle(ButtonStyle.Danger)
          .setDisabled(!guildData.isPremium || guildData.premiumBy !== author.id),
      );

      container.addActionRowComponents(btnRow);

      messageOrInteraction.reply({ components: [container], flags: V2 }).catch(() => {});
    },
  },

  // ─── Premium Admin ───────────────────────────────────────────────────────
  padmin: {
    name: 'padmin',
    description: 'Owner only premium administration',
    category: 'Owner',
    ownerOnly: true,
    slashData: new SlashCommandBuilder()
      .setName('padmin')
      .setDescription('Premium Administration (Owner Only)')
      .addSubcommand(sub =>
        sub.setName('add-user').setDescription('Add premium slots to a user')
          .addUserOption(opt => opt.setName('user').setDescription('The user').setRequired(true))
          .addIntegerOption(opt => opt.setName('slots').setDescription('Number of slots').setRequired(true))
      )
      .addSubcommand(sub =>
        sub.setName('remove-user').setDescription('Remove all premium from a user')
          .addUserOption(opt => opt.setName('user').setDescription('The user').setRequired(true))
      )
      .addSubcommand(sub =>
        sub.setName('add-guild').setDescription('Grant premium to a server')
          .addStringOption(opt => opt.setName('guild_id').setDescription('Server ID (optional)'))
      )
      .addSubcommand(sub =>
        sub.setName('remove-guild').setDescription('Revoke premium from a server')
          .addStringOption(opt => opt.setName('guild_id').setDescription('Server ID (optional)'))
      ),
    async execute(messageOrInteraction, argsOrOptions, client) {
      const author = messageOrInteraction.isChatInputCommand?.()
        ? messageOrInteraction.user
        : messageOrInteraction.author;
      if (!config.ownerIds.includes(author.id)) return;

      const isInteraction = messageOrInteraction.isChatInputCommand?.();
      const sub = isInteraction ? argsOrOptions.getSubcommand() : argsOrOptions[0]?.toLowerCase();

      if (sub === 'add-user') {
        const target = isInteraction
          ? argsOrOptions.getUser('user')
          : (messageOrInteraction.mentions.users.first() || await client.users.fetch(argsOrOptions[1]).catch(() => null));
        const slots = isInteraction ? argsOrOptions.getInteger('slots') : (parseInt(argsOrOptions[2]) || 1);
        if (!target) return messageOrInteraction.reply(cv2('❌ Specify a user.', true)).catch(() => {});
        const user = await PremiumManager.getUserData(target.id);
        user.premiumSlots += slots;
        await user.save();
        messageOrInteraction.reply(cv2(`✅ Added \`${slots}\` premium slots to **${target.tag}**. Total: \`${user.premiumSlots}\``)).catch(() => {});
      } else if (sub === 'remove-user') {
        const target = isInteraction
          ? argsOrOptions.getUser('user')
          : (messageOrInteraction.mentions.users.first() || await client.users.fetch(argsOrOptions[1]).catch(() => null));
        if (!target) return messageOrInteraction.reply(cv2('❌ Specify a user.', true)).catch(() => {});
        const user = await PremiumManager.getUserData(target.id);
        user.premiumSlots = 0;
        user.assignedGuilds = [];
        await user.save();
        await Guild.updateMany({ premiumBy: target.id }, { isPremium: false, premiumBy: null });
        messageOrInteraction.reply(cv2(`✅ Removed all premium access from **${target.tag}**.`)).catch(() => {});
      } else if (sub === 'add-guild') {
        const guildId = isInteraction
          ? (argsOrOptions.getString('guild_id') || messageOrInteraction.guildId)
          : (argsOrOptions[1] || messageOrInteraction.guildId);
        const guild = await PremiumManager.getGuildData(guildId);
        guild.isPremium = true;
        await guild.save();
        messageOrInteraction.reply(cv2(`✅ Premium granted to server: **${guildId}**`)).catch(() => {});
      } else if (sub === 'remove-guild') {
        const guildId = isInteraction
          ? (argsOrOptions.getString('guild_id') || messageOrInteraction.guildId)
          : (argsOrOptions[1] || messageOrInteraction.guildId);
        const guild = await Guild.findOne({ guildId });
        if (guild) { guild.isPremium = false; guild.premiumBy = null; await guild.save(); }
        messageOrInteraction.reply(cv2(`✅ Premium revoked from server: **${guildId}**`)).catch(() => {});
      } else if (!isInteraction) {
        const container = new ContainerBuilder();
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## 🛡️ Premium Administration\n` +
            `\`${config.prefix}padmin add-user <@user> <slots>\`\n` +
            `\`${config.prefix}padmin remove-user <@user>\`\n` +
            `\`${config.prefix}padmin add-guild [guildId]\`\n` +
            `\`${config.prefix}padmin remove-guild [guildId]\`\n\n` +
            `-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`
          )
        );
        messageOrInteraction.reply({ components: [container], flags: V2 }).catch(() => {});
      }
    },
  },

  // ─── Premium Setup / Branding ────────────────────────────────────────────
  setup: {
    name: 'setup',
    description: 'Custom branding for premium servers',
    category: 'Premium',
    slashData: new SlashCommandBuilder()
      .setName('setup')
      .setDescription('Custom branding (Premium Only)')
      .addSubcommand(sub =>
        sub.setName('name').setDescription('Set custom bot name')
          .addStringOption(opt => opt.setName('name').setDescription('The new name').setRequired(true))
      )
      .addSubcommand(sub =>
        sub.setName('pfp').setDescription('Set custom bot PFP')
          .addAttachmentOption(opt => opt.setName('attachment').setDescription('The image to use'))
          .addStringOption(opt => opt.setName('url').setDescription('Image URL (fallback)'))
      )
      .addSubcommand(sub =>
        sub.setName('banner').setDescription('Set custom bot banner')
          .addAttachmentOption(opt => opt.setName('attachment').setDescription('The image to use'))
          .addStringOption(opt => opt.setName('url').setDescription('Image URL (fallback)'))
      ),
    async execute(messageOrInteraction, argsOrOptions, client) {
      const guildId = messageOrInteraction.guildId;
      const author = messageOrInteraction.isChatInputCommand?.()
        ? messageOrInteraction.user
        : messageOrInteraction.author;
      const member = messageOrInteraction.member;

      const guildData = await PremiumManager.getGuildData(guildId);
      if (!guildData.isPremium)
        return messageOrInteraction.reply(cv2('❌ This server is not premium!', true)).catch(() => {});

      if (!member.permissions.has('ManageGuild') && !config.ownerIds.includes(author.id))
        return messageOrInteraction.reply(cv2('❌ You need `Manage Server` permission.', true)).catch(() => {});

      const isInteraction = messageOrInteraction.isChatInputCommand?.();
      const sub = isInteraction ? argsOrOptions.getSubcommand() : argsOrOptions[0]?.toLowerCase();

      if (sub === 'name') {
        const name = isInteraction ? argsOrOptions.getString('name') : argsOrOptions.slice(1).join(' ');
        if (!name) return messageOrInteraction.reply(cv2('❌ Provide a name.', true)).catch(() => {});
        guildData.customName = name;
        await guildData.save();

        await PremiumManager.applyRESTNickname(client, guildId, name);

        const player = client.kazagumo?.players.get(guildId);
        if (player && player.queue?.current) {
          const { createMusicPanel } = require('../../utils/MusicPanel');
          createMusicPanel(client, player, player.queue.current);
        }

        messageOrInteraction.reply(cv2(`✅ Bot name set to **${name}** for this server.`)).catch(() => {});
      } else if (sub === 'pfp') {
        const url = isInteraction
          ? (argsOrOptions.getAttachment('attachment')?.url || argsOrOptions.getString('url'))
          : (argsOrOptions[1] || messageOrInteraction.attachments?.first()?.url);
        if (!url) return messageOrInteraction.reply(cv2('❌ Provide an image URL or attach an image.', true)).catch(() => {});
        guildData.customPfp = url;
        await guildData.save();

        const success = await PremiumManager.applyRESTAvatar(client, guildId, url);

        const player = client.kazagumo?.players.get(guildId);
        if (player && player.queue?.current) {
          const { createMusicPanel } = require('../../utils/MusicPanel');
          createMusicPanel(client, player, player.queue.current);
        }

        if (success) {
          messageOrInteraction.reply(cv2('✅ Bot profile picture updated natively for this server.')).catch(() => {});
        } else {
          messageOrInteraction.reply(cv2('⚠️ Saved profile picture, but native update failed. Verify bot permissions or image format.')).catch(() => {});
        }
      } else if (sub === 'banner') {
        const url = isInteraction
          ? (argsOrOptions.getAttachment('attachment')?.url || argsOrOptions.getString('url'))
          : (argsOrOptions[1] || messageOrInteraction.attachments?.first()?.url);
        if (!url) return messageOrInteraction.reply(cv2('❌ Provide an image URL or attach an image.', true)).catch(() => {});
        guildData.customBanner = url;
        await guildData.save();

        const success = await PremiumManager.applyRESTBanner(client, guildId, url);

        const player = client.kazagumo?.players.get(guildId);
        if (player && player.queue?.current) {
          const { createMusicPanel } = require('../../utils/MusicPanel');
          createMusicPanel(client, player, player.queue.current);
        }

        if (success) {
          messageOrInteraction.reply(cv2('✅ Bot banner updated natively for this server.')).catch(() => {});
        } else {
          messageOrInteraction.reply(cv2('⚠️ Saved banner, but native update failed. Verify bot permissions or image format.')).catch(() => {});
        }
      } else if (!isInteraction) {
        const container = new ContainerBuilder();
        container.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${config.emojis.setup || '⚙️'} Premium Customization\n` +
            `Customize your bot instance to match your server's identity.\n\n` +
            `> \`${config.prefix}setup name <name>\` — Set a unique name\n` +
            `> \`${config.prefix}setup pfp <url>\` — Set a custom profile picture\n` +
            `> \`${config.prefix}setup banner <url>\` — Set a custom player banner\n\n` +
            `-# Note: These changes only apply to this server.\n` +
            `-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`
          )
        );
        messageOrInteraction.reply({ components: [container], flags: V2 }).catch(() => {});
      }
    },
  },
};
