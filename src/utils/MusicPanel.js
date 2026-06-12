const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  AttachmentBuilder,
  ContainerBuilder,
  MediaGalleryBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  SectionBuilder,
  ThumbnailBuilder,
  MessageFlags,
} = require('discord.js');
const config = require('../config');

/**
 * Build the music control panel using Discord Components v2
 */
async function buildMusicPanel(player, track, client) {
  const PremiumManager = require('./PremiumManager');
  const guildData = await PremiumManager.getGuildData(player.guildId);

  const isPaused = player.paused;

  // ─── Card Generation (High Quality Image Card) ────────────────────────
  const { generateCard } = require('./CardGenerator');
  const nextTrack = player.queue[0] || null;
  const cardBuffer = await generateCard(track, player.position, track.length, nextTrack, guildData);
  const attachment = new AttachmentBuilder(cardBuffer, { name: 'card.png' });

  // ─── Build Loop state labels ──────────────────────────────────────────
  const loopLabel =
    player.loop === 'track' ? '🔂 Track' :
    player.loop === 'queue' ? '🔁 Queue' : '➡️ Off';

  const volPct = player.volume;

  // ─── Components v2 Container ──────────────────────────────────────────
  const container = new ContainerBuilder();

  // Premium Branded Header (If server has custom name or PFP configured)
  if (guildData && guildData.isPremium && (guildData.customName || guildData.customPfp)) {
    const guild = client.guilds.cache.get(player.guildId);
    const customPfp = guildData.customPfp || client.user.displayAvatarURL();
    const customName = guildData.customName || guild?.members.me?.nickname || client.user.username;
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`## ✨ ${customName} Premium Audio`)
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(customPfp))
    );
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
  }

  // Media Gallery (Full-width high-quality music card)
  const gallery = new MediaGalleryBuilder()
    .addItems({
      description: `${track.title} by ${track.author || 'Unknown Artist'}`,
      media: { url: 'attachment://card.png' },
    });

  container.addMediaGalleryComponents(gallery);

  // Separator
  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
  );

  // Clean Track Title & Metadata (Progress bar is inside the image)
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `### [${track.title}](${track.uri})\n` +
      `-# ${config.emojis.volume || '🔊'} Volume: **${volPct}%** · Loop: **${loopLabel}** · Queue: **${player.queue.length}** songs · Requested by **${track.requester?.username || track.requester || 'Unknown'}**\n` +
      `-# ${config.emojis.footer_branding || '🛡️'} ${guildData.isPremium && guildData.customName ? guildData.customName : config.botName} · Priority Development`
    )
  );

  // Separator
  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
  );

  // ─── Row 1: Primary Controls ──────────────────────────────────────────
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('lenora_prev')
      .setEmoji(config.emojis.back)
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('lenora_pause')
      .setEmoji(isPaused ? config.emojis.resume_btn : config.emojis.pause_btn)
      .setStyle(isPaused ? ButtonStyle.Success : ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId('lenora_skip')
      .setEmoji(config.emojis.next)
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('lenora_stop')
      .setEmoji(config.emojis.stop_btn)
      .setStyle(ButtonStyle.Danger),

    new ButtonBuilder()
      .setCustomId('lenora_loop')
      .setEmoji(config.emojis.loop_btn)
      .setStyle(player.loop === 'track' ? ButtonStyle.Primary : ButtonStyle.Secondary),
  );

  // ─── Row 2: Secondary Controls ────────────────────────────────────────
  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('lenora_voldown')
      .setEmoji(config.emojis.vol_down)
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('lenora_volup')
      .setEmoji(config.emojis.vol_up)
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('lenora_nowplaying')
      .setEmoji(config.emojis.np_icon)
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('lenora_shuffle')
      .setEmoji(config.emojis.shuffle_icon)
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('lenora_loop_queue')
      .setEmoji(config.emojis.loop_icon)
      .setStyle(player.loop === 'queue' ? ButtonStyle.Primary : ButtonStyle.Secondary),
  );

  // ─── Row 3: Filter Select ─────────────────────────────────────────────
  const row3 = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('lenora_filter')
      .setPlaceholder(`${config.emojis.drop_filter || '🎛️'} Select an Audio Filter...`)
      .addOptions([
        { label: 'Reset Filters', value: 'none', emoji: config.emojis.filter_reset || '🚫', description: 'Disable all active audio effects' },
        { label: 'Bass Boost', value: 'bassboost', emoji: config.emojis.filter_bass || '🔊', description: 'Deep, rich low-frequency amplification' },
        { label: '8D Audio', value: '8d', emoji: config.emojis.filter_8d || '🎧', description: 'Immersive 360-degree spatial audio panning' },
        { label: 'Nightcore', value: 'nightcore', emoji: config.emojis.filter_nightcore || '🌙', description: 'Upbeat tempo & increased vocal pitch' },
        { label: 'Vaporwave', value: 'vaporwave', emoji: config.emojis.filter_vaporwave || '☁️', description: 'Slowed aesthetic retro synthwave vibe' },
      ]),
  );

  // Add action rows to container
  container.addActionRowComponents(row1);
  container.addActionRowComponents(row2);
  container.addActionRowComponents(row3);

  return { components: [container], attachment, flags: MessageFlags.IsComponentsV2 };
}

/**
 * Create a new music control panel message
 */
async function createMusicPanel(client, player, track) {
  const channel = client.channels.cache.get(player.textId);
  if (!channel) return;

  // Delete old panel if exists
  const old = client.controlPanels.get(player.guildId);
  if (old) {
    const ch = client.channels.cache.get(old.channelId);
    const msg = await ch?.messages.fetch(old.messageId).catch(() => null);
    if (msg) await msg.delete().catch(() => {});
    client.controlPanels.delete(player.guildId);
  }

  const { components, attachment, flags } = await buildMusicPanel(player, track, client);

  try {
    const msg = await channel.send({ components, files: [attachment], flags });
    client.controlPanels.set(player.guildId, {
      messageId: msg.id,
      channelId: channel.id,
    });
  } catch (err) {
    console.error('[MusicPanel] Failed to send panel:', err.message);
  }
}

/**
 * Update existing music control panel
 */
async function updateMusicPanel(client, player, track) {
  const panel = client.controlPanels.get(player.guildId);
  if (!panel) return createMusicPanel(client, player, track);

  try {
    const channel = client.channels.cache.get(panel.channelId);
    const msg = await channel?.messages.fetch(panel.messageId).catch(() => null);

    if (!msg) {
      return createMusicPanel(client, player, track);
    }

    const { components, attachment, flags } = await buildMusicPanel(player, track, client);
    await msg.edit({ components, files: [attachment], flags });
  } catch (err) {
    if (err.code === 10008 || err.code === 10015) {
      return createMusicPanel(client, player, track);
    }
    console.error('[MusicPanel] Update Error:', err.message);
    await createMusicPanel(client, player, track).catch(() => {});
  }
}

module.exports = { createMusicPanel, updateMusicPanel, buildMusicPanel };
