const {
  SlashCommandBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
} = require('discord.js');
const config = require('../../config');
const { resolveSpotifyURL } = require('../../utils/SpotifyResolver');
const NodeManager = require('../../utils/NodeManager');
const PremiumManager = require('../../utils/PremiumManager');

// ─── Constants ────────────────────────────────────────────────────────────────
const FREE_PLAYLIST_LIMIT = 50;   // Max tracks for non-premium servers

// ─── Helpers ──────────────────────────────────────────────────────────────────
function makeContainer(text) {
  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  c.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));
  return c;
}

const V2 = MessageFlags.IsComponentsV2;

// Safe reply — falls back to channel.send when bot lacks READ_MESSAGE_HISTORY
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

module.exports = {
  name: 'play',
  aliases: ['p'],
  description: 'Play a song or playlist from YouTube, Spotify, SoundCloud',
  usage: '<song name / url>',
  category: 'Music',
  cooldown: 3,
  slashData: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Play a song or playlist')
    .addStringOption(opt =>
      opt.setName('query').setDescription('Song name or URL').setRequired(true)
    ),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.() || false;
    const message = isInteraction ? null : messageOrInteraction;
    const interaction = isInteraction ? messageOrInteraction : null;

    const member = isInteraction ? interaction.member : message.member;
    const voiceChannel = member?.voice?.channel;
    const guildId = isInteraction ? interaction.guildId : message.guildId;
    const channelId = isInteraction ? interaction.channelId : message.channelId;
    const author = isInteraction ? interaction.user : message.author;

    // ─── Voice channel check ──────────────────────────────────────────────
    if (!voiceChannel) {
      const c = makeContainer(`${config.emojis.error} You must be in a voice channel to play music!`);
      if (isInteraction)
        return interaction.reply({ components: [c], flags: [MessageFlags.Ephemeral, V2] });
      return safeReply(message, { components: [c], flags: V2 });
    }

    let query = isInteraction ? argsOrOptions.getString('query') : argsOrOptions.join(' ');

    if (!query) {
      const c = makeContainer(
        `${config.emojis.error} Please provide a song name or URL!\n**Usage:** \`${config.prefix}play <song / url>\``
      );
      if (isInteraction)
        return interaction.reply({ components: [c], flags: [MessageFlags.Ephemeral, V2] });
      return safeReply(message, { components: [c], flags: V2 });
    }

    if (isInteraction) await interaction.deferReply();

    // ─── Node check (deterministic per guild) ────────────────────────────
    const assignedNodeName = NodeManager.getIdealNode(client, guildId);
    if (!assignedNodeName) {
      const c = makeContainer(`${config.emojis.error} The music server (Lavalink) is not connected. Please try again in a moment.`);
      if (isInteraction) return interaction.editReply({ components: [c], flags: V2 });
      return safeReply(message, { components: [c], flags: V2 });
    }

    // ─── Premium check ────────────────────────────────────────────────────
    const isPremium = await PremiumManager.isGuildPremium(guildId);

    // ─── Loading message ──────────────────────────────────────────────────
    const loadContainer = makeContainer(
      `${config.emojis.search} Searching for: **${query}**`
    );
    const loadMsg = isInteraction
      ? null
      : await safeReply(message, { components: [loadContainer], flags: V2 });

    const editLoad = async (text) => {
      const c = makeContainer(text);
      if (isInteraction) return;
      if (loadMsg) await loadMsg.edit({ components: [c] }).catch(() => {});
    };

    try {
      let result = null;

      // ─── Spotify → YouTube ────────────────────────────────────────────
      if (query.includes('spotify.com')) {
        query = query.split('?')[0];
        const spotifyData = await resolveSpotifyURL(query);

        if (!spotifyData || !spotifyData.tracks || spotifyData.tracks.length === 0) {
          result = await client.kazagumo.search(query, { requester: author, engine: 'youtube', nodeName: assignedNodeName });
        } else {
          // ── Apply playlist limit based on premium ──────────────────────
          const totalTracks = spotifyData.tracks.length;
          let tracksToLoad = spotifyData.tracks;
          let trimmedNotice = '';

          if (!isPremium && totalTracks > FREE_PLAYLIST_LIMIT) {
            tracksToLoad = spotifyData.tracks.slice(0, FREE_PLAYLIST_LIMIT);
            trimmedNotice =
              `\n${config.emojis.premium} **Free limit:** Only the first **${FREE_PLAYLIST_LIMIT}** of **${totalTracks}** tracks were added. ` +
              `Get **Premium** to load unlimited playlists!`;
          }

          await editLoad(
            `${config.emojis.loading} Converting **${tracksToLoad.length}** Spotify tracks to YouTube...` +
            (!isPremium && totalTracks > FREE_PLAYLIST_LIMIT
              ? `\n-# ${config.emojis.premium} Free servers are limited to ${FREE_PLAYLIST_LIMIT} tracks per playlist.`
              : '')
          );

          const searchPromises = tracksToLoad.map(async (track) => {
            try {
              const ytResult = await client.kazagumo.search(
                `${track.title} ${track.artist}`,
                { requester: author, engine: 'youtube', nodeName: assignedNodeName }
              );
              return ytResult?.tracks?.length > 0 ? ytResult.tracks[0] : null;
            } catch { return null; }
          });

          const resolvedTracks = (await Promise.all(searchPromises)).filter(t => t !== null);

          if (resolvedTracks.length === 0) {
            if (!isInteraction && loadMsg) loadMsg.delete().catch(() => {});
            const c = makeContainer(`${config.emojis.error} Could not find any matching YouTube tracks.`);
            if (isInteraction) return interaction.editReply({ components: [c] });
            return safeReply(message, { components: [c], flags: V2 });
          }

          result = {
            type: 'PLAYLIST',
            playlistName: spotifyData.name || 'Spotify Selection',
            tracks: resolvedTracks,
            trimmedNotice,       // carry the notice into the success message
          };
        }
      } else {
        // ─── Standard YouTube / URL search ────────────────────────────────
        result = await client.kazagumo.search(query, { requester: author, engine: 'youtube', nodeName: assignedNodeName });
      }

      if (!result || !result.tracks || result.tracks.length === 0) {
        if (!isInteraction && loadMsg) loadMsg.delete().catch(() => {});
        const c = makeContainer(`${config.emojis.error} No results found!`);
        if (isInteraction) return interaction.editReply({ components: [c] });
        return safeReply(message, { components: [c], flags: V2 });
      }

      // ─── Create / get player on assigned node ────────────────────────
      let player = client.kazagumo.players.get(guildId);
      if (!player) {
        if (messageOrInteraction.guild.members.me.voice.channelId) {
          messageOrInteraction.guild.shard.send({
            op: 4, d: { guild_id: guildId, channel_id: null, self_mute: false, self_deaf: false },
          });
          await new Promise(r => setTimeout(r, 500));
        }
        player = await client.kazagumo.createPlayer({
          guildId, textId: channelId, voiceId: voiceChannel.id, deaf: true,
          nodeName: assignedNodeName,
        });
      }

      // ─── Queue tracks (with playlist limit enforcement) ───────────────
      let successText;
      if (result.type === 'PLAYLIST') {
        // ── YouTube playlist: apply free limit if needed ──────────────────
        let tracksToAdd = result.tracks;
        let ytTrimNotice = '';

        if (!isPremium && result.tracks.length > FREE_PLAYLIST_LIMIT) {
          tracksToAdd = result.tracks.slice(0, FREE_PLAYLIST_LIMIT);
          ytTrimNotice =
            `\n${config.emojis.premium} **Free limit:** Only the first **${FREE_PLAYLIST_LIMIT}** of **${result.tracks.length}** tracks were added. ` +
            `Upgrade to **Premium** for unlimited playlist queuing!`;
        }

        for (const track of tracksToAdd) player.queue.add(track);

        successText =
          `${config.emojis.success} Added **${tracksToAdd.length}** tracks from **${result.playlistName || 'Playlist'}** to queue.` +
          (result.trimmedNotice || ytTrimNotice); // Spotify notice || YouTube notice

      } else {
        player.queue.add(result.tracks[0]);
        successText = `${config.emojis.success} Added **${result.tracks[0].title}** to queue.`;
      }

      const successContainer = makeContainer(successText);

      if (isInteraction) {
        await interaction.editReply({ components: [successContainer] });
      } else if (loadMsg) {
        await loadMsg.edit({ components: [successContainer] }).catch(() => {});
      }

      if (!player.playing && !player.paused) player.play();

    } catch (err) {
      console.error('[PLAY ERROR]', err);
      const c = makeContainer(`${config.emojis.error} An error occurred: \`${err.message}\``);
      if (isInteraction) interaction.editReply({ components: [c] }).catch(() => {});
      else if (loadMsg) loadMsg.edit({ components: [c] }).catch(() => {});
    }
  },
};
