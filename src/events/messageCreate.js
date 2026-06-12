const {
  EmbedBuilder,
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
const colors = require('colors');

// Safe reply: falls back to channel.send() if the bot lacks READ_MESSAGE_HISTORY
async function safeReply(message, options) {
  try {
    return await message.reply({ ...options, failIfNotExists: false });
  } catch (err) {
    if (err.code == 160002 || err.code == 50013) {
      return message.channel.send(options).catch(() => {});
    }
    throw err;
  }
}

// Safe reply using Components v2 — falls back to channel.send if no read history perm
async function safeReplyV2(message, options) {
  try {
    return await message.reply({ ...options, failIfNotExists: false });
  } catch (err) {
    if (err.code == 160002 || err.code == 50013) {
      return message.channel.send(options).catch(() => {});
    }
    throw err;
  }
}

module.exports = {
  name: 'messageCreate',
  once: false,

  async execute(message, client) {
    if (message.author.bot) return;
    if (!message.guild) return;

    const { User, Guild } = require('../database/schemas');
    
    // Fetch Guild Data
    let guildData = await Guild.findOne({ guildId: message.guildId });
    if (!guildData) guildData = await Guild.create({ guildId: message.guildId });

    const prefix = guildData.prefix || config.prefix;

    // ─── Bot Mention Reply — Components v2 ───────────────────────────────
    const mentionRegex = new RegExp(`^<@!?${client.user.id}>$`);
    if (mentionRegex.test(message.content.trim())) {
      const botAvatar = client.user.displayAvatarURL({ dynamic: true, size: 512 });

      // ── Container ──
      const container = new ContainerBuilder();

      // Header section: bot name + avatar thumbnail
      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## ${config.botName}\n` +
              `${config.emojis.pen} My prefix is \`${prefix}\`\n` +
              `${config.emojis.warning} Use \`${prefix}help\` to see all commands!`
            )
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder().setURL(botAvatar)
          )
      );

      container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
      );

      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `-# ${config.emojis.footer_icon || '🎵'} Premium Music Bot · Fast · Reliable · Beautiful\n` +
          `-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`
        )
      );

      // Buttons row
      const row = new ActionRowBuilder().addComponents(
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

        new ButtonBuilder()
          .setCustomId('lenora_team')
          .setLabel('Team')
          .setEmoji(config.emojis.cat_owner || '👑')
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId('lenora_dummy_delete')
          .setEmoji(config.emojis.trash_btn)
          .setStyle(ButtonStyle.Danger),
      );

      container.addActionRowComponents(row);

      const reply = await safeReplyV2(message, {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
      });

      // Handle buttons
      const collector = reply.createMessageComponentCollector({ time: 60000 });
      collector.on('collect', async (i) => {
        if (i.customId === 'lenora_dummy_delete') {
          if (i.user.id !== message.author.id) {
            return i.reply({ content: `${config.emojis.error} Only the command user can dismiss this!`, flags: [MessageFlags.Ephemeral] }).catch(() => {});
          }
          await reply.delete().catch(() => {});
          collector.stop();
        } else if (i.customId === 'lenora_team') {
          const devId = config.ownerIds[0] || '123456789012345678';
          let devUser = await client.users.fetch(devId).catch(() => null);
          const devTag = devUser ? `<@${devUser.id}>` : '@Developer';
          const avatarUrl = devUser ? devUser.displayAvatarURL({ dynamic: true, size: 512 }) : null;

          // Team panel in Components v2
          const teamContainer = new ContainerBuilder();
          teamContainer.addSectionComponents(
            new SectionBuilder()
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                  `## ${config.emojis.cat_owner || '👑'} The Team\n` +
                  `${config.emojis.developer || '👨‍💻'} **Developer:** ${devTag}\n` +
                  `${config.emojis.pen || '🎨'} **Designer:** ${devTag}`
                )
              )
              .setThumbnailAccessory(
                new ThumbnailBuilder().setURL(avatarUrl || client.user.displayAvatarURL())
              )
          );
          teamContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
          teamContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

          await i.reply({
            components: [teamContainer],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
          }).catch(() => {});
        }
      });

      return;
    }

    // ─── Prefix Check ─────────────────────────────────────────────────────
    let userNP = await User.findOne({ userId: message.author.id });

    // Auto-clean expired NP
    if (userNP && userNP.noPrefix && userNP.noPrefixUntil && userNP.noPrefixUntil < new Date()) {
      userNP.noPrefix = false;
      userNP.noPrefixUntil = null;
      await userNP.save();
    }

    let isNP = userNP && userNP.noPrefix;
    let usedPrefix = prefix;

    if (!message.content.startsWith(prefix)) {
      if (!isNP) return;
      usedPrefix = ''; // No prefix used, but user has NP status
    }

    const args = message.content.slice(usedPrefix.length).trim().split(/ +/g);
    const commandName = args.shift().toLowerCase();

    if (!commandName) return;

    // ─── Find Command ─────────────────────────────────────────────────────
    const command = client.commands.get(commandName) ||
                    client.commands.get(client.aliases.get(commandName));

    if (!command) return;

    // ─── Cooldown ─────────────────────────────────────────────────────────
    if (!client.cooldowns.has(command.name)) {
      client.cooldowns.set(command.name, new Map());
    }

    const now = Date.now();
    const timestamps = client.cooldowns.get(command.name);
    const cooldown = (command.cooldown || 3) * 1000;

    if (timestamps.has(message.author.id)) {
      const expiry = timestamps.get(message.author.id) + cooldown;
      if (now < expiry) {
        const left = ((expiry - now) / 1000).toFixed(1);
        const embed = new EmbedBuilder()
          .setColor(config.colors.warning)
          .setDescription(`${config.emojis.loading} Please wait **${left}s** before using \`${command.name}\` again.`);
        const m = await safeReply(message, { embeds: [embed] });
        if (m) setTimeout(() => m.delete().catch(() => {}), 3000);
        return;
      }
    }

    timestamps.set(message.author.id, now);
    setTimeout(() => timestamps.delete(message.author.id), cooldown);

    // ─── Permission Checks ────────────────────────────────────────────────
    if (command.ownerOnly && !config.ownerIds.includes(message.author.id)) {
      const embed = new EmbedBuilder()
        .setColor(config.colors.error)
        .setDescription(`${config.emojis.error} This command is restricted to the bot owner only.`);
      return safeReply(message, { embeds: [embed] });
    }

    if (command.userPermissions) {
      const missing = message.channel.permissionsFor(message.member).missing(command.userPermissions);
      if (missing.length) {
        const embed = new EmbedBuilder()
          .setColor(config.colors.error)
          .setDescription(`${config.emojis.error} You need: \`${missing.join(', ')}\``);
        return safeReply(message, { embeds: [embed] });
      }
    }

    if (command.botPermissions) {
      const missing = message.channel.permissionsFor(message.guild.members.me).missing(command.botPermissions);
      if (missing.length) {
        const embed = new EmbedBuilder()
          .setColor(config.colors.error)
          .setDescription(`${config.emojis.error} I need: \`${missing.join(', ')}\``);
        return safeReply(message, { embeds: [embed] });
      }
    }

    // ─── Execute ──────────────────────────────────────────────────────────
    try {
      await command.execute(message, args, client);
    } catch (err) {
      console.error(colors.red(`[CMD] Error in ${command.name}:`), err);
      const embed = new EmbedBuilder()
        .setColor(config.colors.error)
        .setDescription(`${config.emojis.error} An error occurred: \`${err.message}\``);
      safeReply(message, { embeds: [embed] }).catch(() => {});
    }
  },
};
