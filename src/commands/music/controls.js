const {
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
const NodeManager = require('../../utils/NodeManager');

const V2 = MessageFlags.IsComponentsV2;

function cv2(text, ephemeral = false) {
  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  c.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));
  const flags = ephemeral ? [MessageFlags.Ephemeral, V2] : V2;
  return { components: [c], flags };
}

function getPlayer(messageOrInteraction, client) {
  const guildId = messageOrInteraction.guildId;
  const player = client.kazagumo.players.get(guildId);
  if (!player || !player.queue.current) {
    const opts = cv2(`${config.emojis.error} No music is currently playing!`, messageOrInteraction.isChatInputCommand?.());
    messageOrInteraction.reply(opts).catch(() => {});
    return null;
  }
  return player;
}

function checkVC(messageOrInteraction, player) {
  const vc = messageOrInteraction.member?.voice?.channel;
  if (!vc || vc.id !== player.voiceId) {
    const opts = cv2(`${config.emojis.error} You must be in the same voice channel!`, messageOrInteraction.isChatInputCommand?.());
    messageOrInteraction.reply(opts).catch(() => {});
    return false;
  }
  return true;
}

function formatTime(ms) {
  const secs = Math.floor(ms / 1000);
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// ─── Join ─────────────────────────────────────────────────────────────────────
module.exports.join = {
  name: 'join', aliases: ['jnc', 'connect', 'summon'],
  description: 'Join the voice channel', category: 'Music', cooldown: 3,
  slashData: new SlashCommandBuilder().setName('join').setDescription('Join the voice channel'),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const vc = messageOrInteraction.member?.voice?.channel;
    if (!vc) return messageOrInteraction.reply(cv2(`${config.emojis.error} You must be in a voice channel!`, true)).catch(() => {});

    let player = client.kazagumo.players.get(messageOrInteraction.guildId);
    if (player) {
      if (player.voiceId === vc.id)
        return messageOrInteraction.reply(cv2(`${config.emojis.support} I'm already in your voice channel!`, true)).catch(() => {});
      player.setVoiceChannel(vc.id);
    } else {
      if (messageOrInteraction.guild.members.me.voice.channelId) {
        messageOrInteraction.guild.shard.send({ op: 4, d: { guild_id: messageOrInteraction.guildId, channel_id: null, self_mute: false, self_deaf: false } });
        await new Promise(r => setTimeout(r, 500));
      }
      const assignedNodeName = NodeManager.getIdealNode(client, messageOrInteraction.guildId);
      player = await client.kazagumo.createPlayer({
        guildId: messageOrInteraction.guildId,
        textId: messageOrInteraction.channelId,
        voiceId: vc.id,
        deaf: true,
        shardId: assignedNodeName, // route to assigned node
      });
    }

    messageOrInteraction.reply(cv2(`${config.emojis.success} Joined <#${vc.id}>`)).catch(() => {});
    if (vc.setStatus) vc.setStatus(`${config.emojis.status_idle} Waiting for music...`).catch(() => {});
  },
};

// ─── Skip ─────────────────────────────────────────────────────────────────────
module.exports.skip = {
  name: 'skip', aliases: ['s', 'next'],
  description: 'Skip the current song', category: 'Music', cooldown: 2,
  slashData: new SlashCommandBuilder().setName('skip').setDescription('Skip the current song'),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player || !checkVC(messageOrInteraction, player)) return;
    player.skip();
    if (messageOrInteraction.isChatInputCommand?.())
      messageOrInteraction.reply(cv2(`${config.emojis.next} Skipped!`)).catch(() => {});
    else messageOrInteraction.react(config.emojis.next).catch(() => {});
  },
};

// ─── Stop ─────────────────────────────────────────────────────────────────────
module.exports.stop = {
  name: 'stop', aliases: ['dc', 'disconnect', 'leave'],
  description: 'Stop music and disconnect', category: 'Music', cooldown: 3,
  slashData: new SlashCommandBuilder().setName('stop').setDescription('Stop music and disconnect'),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = client.kazagumo.players.get(messageOrInteraction.guildId);
    if (!player || !checkVC(messageOrInteraction, player)) return;

    const panel = client.controlPanels.get(messageOrInteraction.guildId);
    if (panel) {
      const ch = client.channels.cache.get(panel.channelId);
      const msg = await ch?.messages.fetch(panel.messageId).catch(() => null);
      if (msg) await msg.delete().catch(() => {});
      client.controlPanels.delete(messageOrInteraction.guildId);
    }

    player.destroy();
    if (messageOrInteraction.isChatInputCommand?.())
      messageOrInteraction.reply(cv2(`${config.emojis.stop_btn} Stopped and disconnected!`)).catch(() => {});
    else messageOrInteraction.react(config.emojis.stop_btn).catch(() => {});
  },
};

// ─── Pause ────────────────────────────────────────────────────────────────────
module.exports.pause = {
  name: 'pause', aliases: ['pa'],
  description: 'Pause the current song', category: 'Music', cooldown: 2,
  slashData: new SlashCommandBuilder().setName('pause').setDescription('Pause the current song'),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player || !checkVC(messageOrInteraction, player)) return;

    if (player.paused)
      return messageOrInteraction.reply(cv2(`${config.emojis.warning} Music is already paused! Use \`-resume\``, true)).catch(() => {});

    player.pause(true);

    const vcChan = client.channels.cache.get(player.voiceId) || await client.channels.fetch(player.voiceId).catch(() => null);
    if (vcChan?.isVoiceBased() && typeof vcChan.setStatus === 'function')
      vcChan.setStatus(`${config.emojis.status_paused} Streams Paused: ${player.queue.current.title}`.substring(0, 500)).catch(() => {});

    if (messageOrInteraction.isChatInputCommand?.())
      messageOrInteraction.reply(cv2(`${config.emojis.pause_btn} Paused!`)).catch(() => {});
    else messageOrInteraction.react(config.emojis.pause_btn).catch(() => {});
  },
};

// ─── Resume ───────────────────────────────────────────────────────────────────
module.exports.resume = {
  name: 'resume', aliases: ['r', 'res'],
  description: 'Resume the paused song', category: 'Music', cooldown: 2,
  slashData: new SlashCommandBuilder().setName('resume').setDescription('Resume the paused song'),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player || !checkVC(messageOrInteraction, player)) return;

    if (!player.paused)
      return messageOrInteraction.reply(cv2(`${config.emojis.warning} Music is not paused!`, true)).catch(() => {});

    player.pause(false);

    const vcChan = client.channels.cache.get(player.voiceId) || await client.channels.fetch(player.voiceId).catch(() => null);
    if (vcChan?.isVoiceBased() && typeof vcChan.setStatus === 'function')
      vcChan.setStatus(`${config.emojis.status_playing} Streaming: ${player.queue.current.title}`.substring(0, 500)).catch(() => {});

    if (messageOrInteraction.isChatInputCommand?.())
      messageOrInteraction.reply(cv2(`${config.emojis.resume_btn} Resumed!`)).catch(() => {});
    else messageOrInteraction.react(config.emojis.resume_btn).catch(() => {});
  },
};

// ─── Queue ────────────────────────────────────────────────────────────────────
module.exports.queue = {
  name: 'queue', aliases: ['q'],
  description: 'Show the current queue', category: 'Music', cooldown: 5,
  slashData: new SlashCommandBuilder().setName('queue').setDescription('Show the current queue')
    .addIntegerOption(opt => opt.setName('page').setDescription('Page number')),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player) return;

    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const page = (isInteraction ? argsOrOptions.getInteger('page') : parseInt(argsOrOptions[0])) || 1;
    const perPage = 10;
    const start = (page - 1) * perPage;
    const tracks = player.queue.slice(start, start + perPage);
    const totalPages = Math.ceil(player.queue.length / perPage) || 1;

    if (!tracks.length && page > 1)
      return messageOrInteraction.reply(cv2(`${config.emojis.warning} No songs on this page!`, true)).catch(() => {});

    const desc = tracks.map((t, i) =>
      `\`${start + i + 1}.\` [${t.title}](${t.uri})\n-# ${config.emojis.duration} \`${formatTime(t.length)}\` · ${config.emojis.artist} ${t.requester}`
    ).join('\n\n') || 'Queue is empty.';

    const container = new ContainerBuilder();

    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`## ${config.emojis.queue} Music Queue`)
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(player.queue.current.thumbnail || client.user.displayAvatarURL())
        )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `${config.emojis.music} **Now Playing:** [${player.queue.current.title}](${player.queue.current.uri})\n\n` + desc
      )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `-# ${config.emojis.dot} ${player.queue.length} songs · Loop: ${player.loop.toUpperCase()} · Page ${page}/${totalPages}\n` +
        `-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`
      )
    );

    messageOrInteraction.reply({ components: [container], flags: V2 }).catch(() => {});
  },
};

// ─── Now Playing ──────────────────────────────────────────────────────────────
module.exports.nowplaying = {
  name: 'nowplaying', aliases: ['np', 'current'],
  description: 'Show the currently playing song', category: 'Music', cooldown: 5,
  slashData: new SlashCommandBuilder().setName('nowplaying').setDescription('Show the currently playing song'),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player) return;

    const track = player.queue.current;
    const elapsed = player.position;
    const total = track.length;
    const progress = Math.max(0, Math.min(20, Math.floor((elapsed / total) * 20)));
    const bar = '▓'.repeat(progress) + '░'.repeat(20 - progress);

    const container = new ContainerBuilder();

    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${config.emojis.music} Now Playing\n` +
            `**[${track.title}](${track.uri})**\n` +
            `${config.emojis.artist} ${track.author || 'Unknown'}`
          )
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder().setURL(track.thumbnail || client.user.displayAvatarURL())
        )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `${config.emojis.duration} \`${formatTime(elapsed)}\` [${bar}] \`${formatTime(total)}\`\n\n` +
        `${config.emojis.volume} **Volume:** ${player.volume}%\n` +
        `${config.emojis.loop} **Loop:** ${player.loop.toUpperCase()}\n` +
        `${config.emojis.requested} **Requested by:** ${track.requester}\n\n` +
        `-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`
      )
    );

    messageOrInteraction.reply({ components: [container], flags: V2 }).catch(() => {});
  },
};

// ─── Volume ───────────────────────────────────────────────────────────────────
module.exports.volume = {
  name: 'volume', aliases: ['vol', 'v'],
  description: 'Set the volume (0-200)', usage: '<0-200>', category: 'Music', cooldown: 3,
  slashData: new SlashCommandBuilder().setName('volume').setDescription('Set the volume')
    .addIntegerOption(opt => opt.setName('amount').setDescription('Volume amount (0-200)').setRequired(false)),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player || !checkVC(messageOrInteraction, player)) return;

    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const input = isInteraction ? argsOrOptions.getInteger('amount') : parseInt(argsOrOptions[0]);

    if (input === null || isNaN(input))
      return messageOrInteraction.reply(cv2(`${config.emojis.volume} Current volume: **${player.volume}%**`)).catch(() => {});

    const PremiumManager = require('../../utils/PremiumManager');
    const isPremium = await PremiumManager.isGuildPremium(messageOrInteraction.guildId);
    const maxVol = isPremium ? 2000 : 200;

    if (input < 0 || input > maxVol)
      return messageOrInteraction.reply(cv2(
        `${config.emojis.error} Please provide a volume between 0 and ${maxVol}%!` +
        (!isPremium ? `\n${config.emojis.premium} *Premium servers can go up to 2000%!*` : ''), true
      )).catch(() => {});

    player.setVolume(input);
    messageOrInteraction.reply(cv2(`${config.emojis.volume} Volume set to **${input}%**`)).catch(() => {});
  },
};

// ─── Loop ─────────────────────────────────────────────────────────────────────
module.exports.loop = {
  name: 'loop', aliases: ['repeat'],
  description: 'Set loop mode (none/track/queue)', usage: '[none/track/queue]', category: 'Music', cooldown: 3,
  slashData: new SlashCommandBuilder().setName('loop').setDescription('Set loop mode')
    .addStringOption(opt => opt.setName('mode').setDescription('Loop mode')
      .addChoices({ name: 'None', value: 'none' }, { name: 'Track', value: 'track' }, { name: 'Queue', value: 'queue' })),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player || !checkVC(messageOrInteraction, player)) return;

    const modes = ['none', 'track', 'queue'];
    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const mode = isInteraction ? argsOrOptions.getString('mode') : argsOrOptions[0]?.toLowerCase();

    if (!mode) {
      const next = modes[(modes.indexOf(player.loop) + 1) % 3];
      player.setLoop(next);
      return messageOrInteraction.reply(cv2(`${config.emojis.loop} Loop: **${next.toUpperCase()}**`)).catch(() => {});
    }

    if (!modes.includes(mode))
      return messageOrInteraction.reply(cv2(`${config.emojis.error} Valid modes: \`none\`, \`track\`, \`queue\``, true)).catch(() => {});

    player.setLoop(mode);
    messageOrInteraction.reply(cv2(`${config.emojis.loop} Loop: **${mode.toUpperCase()}**`)).catch(() => {});
  },
};

// ─── Shuffle ──────────────────────────────────────────────────────────────────
module.exports.shuffle = {
  name: 'shuffle', aliases: ['mix'],
  description: 'Shuffle the queue', category: 'Music', cooldown: 5,
  slashData: new SlashCommandBuilder().setName('shuffle').setDescription('Shuffle the queue'),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player || !checkVC(messageOrInteraction, player)) return;
    player.queue.shuffle();
    messageOrInteraction.reply(cv2(`${config.emojis.shuffle_icon} Queue has been shuffled!`)).catch(() => {});
  },
};

// ─── Autoplay ─────────────────────────────────────────────────────────────────
module.exports.autoplay = {
  name: 'autoplay', aliases: ['ap'],
  description: 'Toggle autoplay mode', category: 'Music', cooldown: 3,
  slashData: new SlashCommandBuilder().setName('autoplay').setDescription('Toggle autoplay mode'),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player || !checkVC(messageOrInteraction, player)) return;
    const current = player.data.get('autoplay') || false;
    player.data.set('autoplay', !current);
    messageOrInteraction.reply(cv2(`${config.emojis.success} Autoplay is now **${!current ? 'Enabled' : 'Disabled'}**`)).catch(() => {});
  },
};

// ─── Previous ─────────────────────────────────────────────────────────────────
module.exports.previous = {
  name: 'previous', aliases: ['prev', 'back'],
  description: 'Play the previous song', category: 'Music', cooldown: 3,
  slashData: new SlashCommandBuilder().setName('previous').setDescription('Play the previous song'),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player || !checkVC(messageOrInteraction, player)) return;

    const history = player.data.get('history') || [];
    if (!history.length)
      return messageOrInteraction.reply(cv2(`${config.emojis.error} No previous tracks in history!`, true)).catch(() => {});

    const prev = history.pop();
    player.data.set('history', history);
    player.queue.unshift(prev);
    player.skip();

    if (messageOrInteraction.isChatInputCommand?.())
      messageOrInteraction.reply(cv2(`${config.emojis.back} Playing previous track!`)).catch(() => {});
    else messageOrInteraction.react(config.emojis.back).catch(() => {});
  },
};

// ─── Seek ─────────────────────────────────────────────────────────────────────
module.exports.seek = {
  name: 'seek', aliases: ['sk'],
  description: 'Seek to a position in the song (e.g. 1:30)', usage: '<time>', category: 'Music', cooldown: 3,
  slashData: new SlashCommandBuilder().setName('seek').setDescription('Seek to a position in the song')
    .addStringOption(opt => opt.setName('time').setDescription('Position (e.g. 1:30)').setRequired(true)),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player || !checkVC(messageOrInteraction, player)) return;

    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const time = isInteraction ? argsOrOptions.getString('time') : argsOrOptions[0];

    if (!time)
      return messageOrInteraction.reply(cv2(`${config.emojis.error} Usage: \`${config.prefix}seek <time>\` (e.g. \`1:30\`)`, true)).catch(() => {});

    const parts = time.split(':').map(Number);
    let ms = parts.length === 2 ? (parts[0] * 60 + parts[1]) * 1000 : parts[0] * 1000;

    if (isNaN(ms) || ms < 0 || ms > player.queue.current.length)
      return messageOrInteraction.reply(cv2(`${config.emojis.error} Invalid time format or out of bounds!`, true)).catch(() => {});

    player.seek(ms);
    messageOrInteraction.reply(cv2(`${config.emojis.duration} Seeked to \`${formatTime(ms)}\``)).catch(() => {});
  },
};

// ─── Remove ───────────────────────────────────────────────────────────────────
module.exports.remove = {
  name: 'remove', aliases: ['rm'],
  description: 'Remove a song from the queue', usage: '<position>', category: 'Music', cooldown: 3,
  slashData: new SlashCommandBuilder().setName('remove').setDescription('Remove a song from the queue')
    .addIntegerOption(opt => opt.setName('position').setDescription('Queue position').setRequired(true)),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player || !checkVC(messageOrInteraction, player)) return;

    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const pos = isInteraction ? argsOrOptions.getInteger('position') : parseInt(argsOrOptions[0]);

    if (isNaN(pos) || pos < 1 || pos > player.queue.length)
      return messageOrInteraction.reply(cv2(`${config.emojis.error} Invalid position! Queue has **${player.queue.length}** songs.`, true)).catch(() => {});

    const track = player.queue[pos - 1];
    player.queue.remove(pos - 1);
    messageOrInteraction.reply(cv2(`${config.emojis.trash_btn} Removed **${track.title}** from the queue.`)).catch(() => {});
  },
};

// ─── Clear Queue ──────────────────────────────────────────────────────────────
module.exports.clear = {
  name: 'clear', aliases: ['clearqueue', 'cq'],
  description: 'Clear the queue (keeps current song)', category: 'Music', cooldown: 5,
  slashData: new SlashCommandBuilder().setName('clear').setDescription('Clear the queue'),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player || !checkVC(messageOrInteraction, player)) return;
    player.queue.clear();
    messageOrInteraction.reply(cv2(`${config.emojis.trash_btn} Queue cleared!`)).catch(() => {});
  },
};

// ─── Filter ───────────────────────────────────────────────────────────────────
module.exports.filter = {
  name: 'filter', aliases: ['filters', 'f'],
  description: 'Apply audio filters', category: 'Music', cooldown: 3,
  slashData: new SlashCommandBuilder().setName('filter').setDescription('Apply audio filters'),
  async execute(messageOrInteraction, argsOrOptions, client) {
    messageOrInteraction.reply(cv2(`${config.emojis.filter_icon || '🎛️'} Audio filters are available via the music panel's dropdown menu!`, true)).catch(() => {});
  },
};

// ─── Jump ─────────────────────────────────────────────────────────────────────
module.exports.jump = {
  name: 'jump', aliases: ['j'],
  description: 'Jump to a song in the queue', usage: '<position>', category: 'Music', cooldown: 3,
  slashData: new SlashCommandBuilder().setName('jump').setDescription('Jump to a song in the queue')
    .addIntegerOption(opt => opt.setName('position').setDescription('Queue position').setRequired(true)),
  async execute(messageOrInteraction, argsOrOptions, client) {
    const player = getPlayer(messageOrInteraction, client);
    if (!player || !checkVC(messageOrInteraction, player)) return;

    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const pos = isInteraction ? argsOrOptions.getInteger('position') : parseInt(argsOrOptions[0]);

    if (isNaN(pos) || pos < 1 || pos > player.queue.length)
      return messageOrInteraction.reply(cv2(`${config.emojis.error} Invalid position!`, true)).catch(() => {});

    player.skip(pos);
    if (isInteraction)
      messageOrInteraction.reply(cv2(`⏭️ Jumped to song #${pos}!`)).catch(() => {});
    else
      messageOrInteraction.react('⏭️').catch(() => {});
  },
};
