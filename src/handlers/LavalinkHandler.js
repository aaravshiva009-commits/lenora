const { EmbedBuilder } = require('discord.js');
const config = require('../config');
const colors = require('colors');
const { createMusicPanel, updateMusicPanel } = require('../utils/MusicPanel');

module.exports = (client) => {

  // ─── VC Status Helper (force-updates with retry) ────────────────────────────
  /**
   * Force-sets the voice channel status for the player.
   * Retries up to `maxRetries` times with a delay between attempts
   * to handle slow VC connections / rate limits.
   * @param {string} voiceId  - Voice channel ID
   * @param {string} text     - Status text (max 500 chars, empty string clears it)
   * @param {number} maxRetries
   */
  async function setVcStatus(voiceId, text, maxRetries = 3) {
    const statusText = text.substring(0, 500);
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        // Always fetch fresh to avoid stale cache
        const channel = client.channels.cache.get(voiceId)
          || await client.channels.fetch(voiceId).catch(() => null);
        if (!channel || !channel.isVoiceBased()) return;
        if (typeof channel.setStatus !== 'function') return; // Stage/category channels
        await channel.setStatus(statusText);
        console.log(colors.cyan(`[VC STATUS] ✅ Set (attempt ${attempt}): "${statusText || '(cleared)'}"`));
        return; // success
      } catch (err) {
        if (err.code === 50013) {
          console.warn('[VC STATUS] ⛔ Missing "Set Voice Channel Status" permission.');
          return; // Permission errors won't fix themselves — stop retrying
        }
        if (attempt < maxRetries) {
          console.warn(colors.yellow(`[VC STATUS] ⚠️ Attempt ${attempt} failed (${err.message}). Retrying in 1.5s...`));
          await new Promise(r => setTimeout(r, 1500));
        } else {
          console.error(colors.red(`[VC STATUS] ❌ All ${maxRetries} attempts failed: ${err.message}`));
        }
      }
    }
  }

  // ─── playerStart: bot starts playing a track ────────────────────────────────
  client.kazagumo.on('playerStart', async (player, track) => {
    if (!player.data.has('history')) player.data.set('history', []);
    // Reset the stuck counter every time a new track begins
    player.data.set('stuckCount', 0);

    // Force-update VC status → "Streaming: <title>"
    await setVcStatus(
      player.voiceId,
      `${config.emojis.status_playing} Streaming: ${track.title}`
    );

    await createMusicPanel(client, player, track);
  });

  // ─── playerPause: user paused playback ──────────────────────────────────────
  client.kazagumo.on('playerPause', async (player) => {
    const title = player.queue?.current?.title || 'a song';
    await setVcStatus(
      player.voiceId,
      `${config.emojis.status_paused} Paused: ${title}`
    );
  });

  // ─── playerResume: user resumed playback ────────────────────────────────────
  client.kazagumo.on('playerResume', async (player) => {
    const title = player.queue?.current?.title || 'a song';
    await setVcStatus(
      player.voiceId,
      `${config.emojis.status_playing} Streaming: ${title}`
    );
  });

  client.kazagumo.on('playerEmpty', async (player) => {
    // Autoplay logic with multi-stage fallback
    if (player.data.get('autoplay')) {
      const lastTrack = player.data.get('lastTrack');
      if (lastTrack) {
        let nextTrack = null;

        // Stage 1: Try YouTube "Radio Mix" based on last track ID
        if (lastTrack.identifier) {
          try {
            const mixUrl = `https://www.youtube.com/watch?v=${lastTrack.identifier}&list=RD${lastTrack.identifier}`;
            const res = await client.kazagumo.search(mixUrl, { requester: client.user });
            if (res?.tracks?.length > 1) {
              nextTrack = res.tracks.find(t => t.identifier !== lastTrack.identifier) || res.tracks[1];
            }
          } catch { /* continue to next stage */ }
        }

        // Stage 2: Fallback — search YouTube for "artist - title radio"
        if (!nextTrack && lastTrack.author && lastTrack.title) {
          try {
            const radioQuery = `${lastTrack.author} ${lastTrack.title} radio`;
            const res = await client.kazagumo.search(radioQuery, { requester: client.user, engine: 'youtube' });
            if (res?.tracks?.length > 0) {
              nextTrack = res.tracks.find(t => t.identifier !== lastTrack.identifier) || res.tracks[0];
            }
          } catch { /* continue to next stage */ }
        }

        // Stage 3: Last resort — search by title only
        if (!nextTrack && lastTrack.title) {
          try {
            const res = await client.kazagumo.search(lastTrack.title, { requester: client.user, engine: 'youtube' });
            if (res?.tracks?.length > 0) {
              nextTrack = res.tracks.find(t => t.identifier !== lastTrack.identifier) || res.tracks[0];
            }
          } catch { /* give up */ }
        }

        if (nextTrack) {
          player.queue.add(nextTrack);
          player.play();

          const channel = client.channels.cache.get(player.textId);
          if (channel) {
            channel.send({
              embeds: [new EmbedBuilder().setColor(config.colors.info).setDescription(`${config.emojis.premium} **Autoplay:** Added **[${nextTrack.title}](${nextTrack.uri})**`)]
            }).catch(() => {});
          }
          return;
        }
      }
    }

    // Force-update VC status → "Idle / Waiting"
    await setVcStatus(
      player.voiceId,
      `${config.emojis.status_idle} Waiting for music...`
    );

    const PremiumManager = require('../utils/PremiumManager');
    const guildData = await PremiumManager.getGuildData(player.guildId);
    
    if (guildData.stayInVC) return; // Don't leave if 24/7 is on

    const channel = client.channels.cache.get(player.textId);
    if (channel) {
      channel.send({
        embeds: [new EmbedBuilder()
          .setColor(config.colors.warning)
          .setDescription(`${config.emojis.warning} **Queue is empty!** I will leave the voice channel in **30 seconds** unless more music is added.`)
        ]
      });
    }
    setTimeout(() => {
      const p = client.kazagumo.players.get(player.guildId);
      if (p && !p.queue.current) p.destroy();
    }, 30000);
  });

  client.kazagumo.on('playerEnd', async (player, track) => {
    // Add to history
    const history = player.data.get('history') || [];
    if (track) {
      history.push(track);
      if (history.length > 20) history.shift();
      player.data.set('history', history);
      player.data.set('lastTrack', track); // For autoplay
    }

    // Cleanup panel when player ends/stops
    const panel = client.controlPanels.get(player.guildId);
    if (panel) {
      const ch = client.channels.cache.get(panel.channelId);
      ch?.messages.fetch(panel.messageId).then(m => m.delete().catch(() => {})).catch(() => {});
      client.controlPanels.delete(player.guildId);
    }

    if (!player.queue.length) {
      const { PlayerSession } = require('../database/schemas');
      await PlayerSession.findOneAndDelete({ guildId: player.guildId }).catch(() => {});
    }
  });

  client.kazagumo.on('playerDestroy', async (player) => {
    // Clear VC status entirely when the bot leaves
    await setVcStatus(player.voiceId, '');

    const channel = client.channels.cache.get(player.textId);
    if (channel) {
      channel.send({
        embeds: [new EmbedBuilder()
          .setColor(config.colors.error)
          .setDescription(`${config.emojis.error} **Disconnected:** The music player has been stopped and I have left the voice channel.`)
        ]
      }).catch(() => {});
    }

    // Cleanup panel & session
    const panel = client.controlPanels.get(player.guildId);
    if (panel) {
      client.controlPanels.delete(player.guildId);
    }

    const { PlayerSession } = require('../database/schemas');
    await PlayerSession.findOneAndDelete({ guildId: player.guildId }).catch(() => {});
  });

  client.kazagumo.on('playerCreate', (player) => {
    const channel = client.channels.cache.get(player.textId);
    if (channel && !player.isRestoring) {
      channel.send({
        embeds: [new EmbedBuilder()
          .setColor(config.colors.success)
          .setDescription(`${config.emojis.success} **Joined:** Successfully connected to the voice channel! Ready to play music.`)
        ]
      }).catch(() => {});
    }
  });

  // ─── Periodic Session Persistence ──────────────────────────────────────
  setInterval(async () => {
    if (!client.kazagumo) return;
    const { PlayerSession } = require('../database/schemas');
    for (const player of client.kazagumo.players.values()) {
      if (player && player.queue?.current && !player.paused) {
        await PlayerSession.findOneAndUpdate(
          { guildId: player.guildId },
          {
            voiceId: player.voiceId,
            textId: player.textId,
            volume: player.volume,
            loop: player.loop,
            position: player.position,
            current: player.queue.current,
            queue: [...player.queue],
            updatedAt: new Date(),
          },
          { upsert: true }
        ).catch(() => {});
      }
    }
  }, 5000);

  // ─── Automatic Session Recovery on Startup ─────────────────────────────
  client.kazagumo.shoukaku.on('ready', (name) => {
    const node = client.kazagumo.shoukaku.nodes.get(name);
    console.log(colors.cyan(`[Lavalink] 🟢 Node "${name}" is ready! Version: ${node.version}`));

    if (!client.sessionsRestored) {
      client.sessionsRestored = true;
      setTimeout(async () => {
        const { PlayerSession } = require('../database/schemas');
        const sessions = await PlayerSession.find({});
        if (sessions.length > 0) {
          console.log(colors.cyan(`[Recovery] Found ${sessions.length} saved player sessions to restore.`));
        }

        for (const session of sessions) {
          try {
            const guild = client.guilds.cache.get(session.guildId) || await client.guilds.fetch(session.guildId).catch(() => null);
            if (!guild) {
              await PlayerSession.findOneAndDelete({ guildId: session.guildId });
              continue;
            }

            const voiceChannel = guild.channels.cache.get(session.voiceId) || await guild.channels.fetch(session.voiceId).catch(() => null);
            const textChannel = guild.channels.cache.get(session.textId) || await guild.channels.fetch(session.textId).catch(() => null);

            if (!voiceChannel || !textChannel) {
              await PlayerSession.findOneAndDelete({ guildId: session.guildId });
              continue;
            }

            // Send apology recovery message in Components v2 format
            const { ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
            const c = new ContainerBuilder();
            c.addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `## 🔄 System Restart & Recovery\n` +
                `${config.emojis.warning} Apologies for the brief interruption! The bot just restarted for a system update.\n` +
                `Resuming your playback of **[${session.current.title}](${session.current.uri || ''})** exactly where it stopped...`
              )
            );
            c.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
            c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Recovery`));

            textChannel.send({ components: [c], flags: MessageFlags.IsComponentsV2 }).catch(() => {});

            // Recreate Kazagumo player
            const player = await client.kazagumo.createPlayer({
              guildId: session.guildId,
              voiceId: session.voiceId,
              textId: session.textId,
              deaf: true,
            });

            player.isRestoring = true; // prevent duplicate join message
            player.setVolume(session.volume || 100);
            player.setLoop(session.loop || 'none');

            // Play current track
            const res = await client.kazagumo.search(session.current.uri || session.current.title, { requester: client.user });
            const trackToPlay = res.tracks[0];

            if (trackToPlay) {
              player.queue.add(trackToPlay);
              // Restore remaining queue tracks
              if (Array.isArray(session.queue)) {
                for (const qTrack of session.queue) {
                  const qRes = await client.kazagumo.search(qTrack.uri || qTrack.title, { requester: client.user });
                  if (qRes.tracks[0]) player.queue.add(qRes.tracks[0]);
                }
              }

              await player.play();
              if (session.position > 1000) {
                await player.seek(session.position);
              }
            }

            await PlayerSession.findOneAndDelete({ guildId: session.guildId });
            await new Promise(r => setTimeout(r, 1000));
          } catch (err) {
            console.error(`[Recovery] Failed to restore session for guild ${session.guildId}:`, err.message);
            await PlayerSession.findOneAndDelete({ guildId: session.guildId }).catch(() => {});
          }
        }
      }, 3000);
    }
  });

  // ─── Fallback search: find a working alternative for a failed track ──────────
  // Used by both playerStuck and playerException when recovery fails.
  // Searches YouTube for "title artist" and inserts the result as the next track.
  async function tryFallbackSearch(player, track, channel) {
    const title  = track?.title  || '';
    const author = track?.author || '';
    if (!title) return false; // nothing to search for

    const queries = [
      `${title} ${author}`.trim(),   // "Song Name Artist"
      title,                          // Just the title as last resort
    ];

    for (const query of queries) {
      try {
        console.log(colors.cyan(`[Lavalink] 🔍 Searching fallback for: "${query}"`));
        const res = await client.kazagumo.search(query, {
          requester: client.user,
          engine: 'youtube',
        });
        const alt = res?.tracks?.find(t => t.identifier !== track?.identifier) || res?.tracks?.[0];
        if (alt) {
          // Insert the alternative as the very next track (position 0 in queue)
          player.queue.unshift(alt);
          console.log(colors.green(`[Lavalink] ✅ Fallback found: "${alt.title}". Playing instead.`));
          if (channel) {
            channel.send({
              embeds: [new EmbedBuilder()
                .setColor(config.colors.info)
                .setDescription(
                  `${config.emojis.warning} **Couldn't stream** the original. ` +
                  `Playing alternative: **[${alt.title}](${alt.uri})**`
                )
              ]
            }).catch(() => {});
          }
          return true;
        }
      } catch { /* try next query */ }
    }
    return false; // all queries failed
  }

  // ─── playerStuck: track froze / no audio frames ─────────────────────────────
  // 1st/2nd stuck → seek 3s forward (recovers network hiccups)
  // 3rd stuck      → search for a working alternative, skip only if none found
  client.kazagumo.on('playerStuck', async (player, track) => {
    const stuckCount = (player.data.get('stuckCount') || 0) + 1;
    player.data.set('stuckCount', stuckCount);

    console.warn(colors.yellow(
      `[Lavalink] ⚠️ Player stuck (x${stuckCount}) in guild ${player.guildId} on "${track?.title}"`
    ));

    const channel = client.channels.cache.get(player.textId);

    // ── Attempt 1 & 2: seek 3s forward past the stuck point ─────────────────
    if (stuckCount < 3) {
      try {
        const seekTo = (player.position || 0) + 3000;
        const duration = track?.length || track?.duration || Infinity;
        if (seekTo < duration - 2000) {
          await player.seek(seekTo);
          console.log(colors.cyan(`[Lavalink] 🔄 Seeked to ${seekTo}ms to recover.`));
          return;
        }
      } catch (err) {
        console.warn(colors.yellow(`[Lavalink] ⚠️ Seek failed: ${err.message}`));
      }
    }

    // ── Attempt 3+: search for a working alternative ─────────────────────────
    player.data.set('stuckCount', 0);
    const recovered = await tryFallbackSearch(player, track, channel);
    if (recovered) {
      try { await player.skip(); } catch { player.play().catch(() => {}); }
      return;
    }

    // ── All recovery failed → skip ────────────────────────────────────────────
    if (channel) {
      channel.send({
        embeds: [new EmbedBuilder()
          .setColor(config.colors.warning)
          .setDescription(
            `${config.emojis.warning} **Skipped:** **${track?.title || 'this track'}** kept freezing and no alternative was found.`
          )
        ]
      }).catch(() => {});
    }
    try { await player.skip(); } catch { player.play().catch(() => {}); }
  });

  // ─── playerException: Lavalink could not load the track at all ───────────────
  // Happens when a song is age-restricted, geo-blocked, removed, or the node
  // simply can't reach it. Seeking is useless here — stream never started.
  // Instead: search YouTube for a working alternative and play that.
  client.kazagumo.on('playerException', async (player, track, error) => {
    console.error(colors.red(
      `[Lavalink] ❌ Exception in guild ${player.guildId} on "${track?.title}": ` +
      `${error?.message || error?.severity || JSON.stringify(error)}`
    ));

    const channel = client.channels.cache.get(player.textId);

    // ── Try to find & play a working alternative ──────────────────────────────
    const recovered = await tryFallbackSearch(player, track, channel);
    if (recovered) {
      try { await player.skip(); } catch { player.play().catch(() => {}); }
      return;
    }

    // ── No alternative found → skip and notify ────────────────────────────────
    if (channel) {
      channel.send({
        embeds: [new EmbedBuilder()
          .setColor(config.colors.error)
          .setDescription(
            `${config.emojis.error} **Couldn't play:** **${track?.title || 'that track'}** failed to load ` +
            `(age-restricted, geo-blocked, or unavailable) and no alternative was found. Skipping...`
          )
        ]
      }).catch(() => {});
    }
    try { await player.skip(); } catch { player.play().catch(() => {}); }
  });

  client.kazagumo.shoukaku.on('error', (name, error) => console.error(colors.red(`[Lavalink] 🔴 Node "${name}" error: ${error}`)));
  client.kazagumo.shoukaku.on('close', (name, code, reason) => console.warn(colors.yellow(`[Lavalink] 🟠 Node "${name}" closed. Code: ${code}, Reason: ${reason}`)));
  client.kazagumo.shoukaku.on('disconnect', (name, players, moved) => {
    console.warn(colors.red(`[Lavalink] 🔴 Node "${name}" disconnected. Affected players: ${players?.length ?? 0}`));
  });
};
