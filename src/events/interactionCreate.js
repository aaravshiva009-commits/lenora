const {
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
} = require('discord.js');
const config = require('../config');
const { updateMusicPanel } = require('../utils/MusicPanel');

const V2 = MessageFlags.IsComponentsV2;
function cv2(text, ephemeral = true) {
  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  c.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));
  return { components: [c], flags: ephemeral ? [MessageFlags.Ephemeral, V2] : V2 };
}

module.exports = {
  name: 'interactionCreate',
  once: false,

  async execute(interaction, client) {
    // Slash Commands
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;

      // Owner Only
      if (command.ownerOnly && !config.ownerIds.includes(interaction.user.id)) {
        return interaction.reply(cv2(`${config.emojis.error} This command is restricted to the bot owner only.`)).catch(() => {});
      }

      // Permissions
      if (command.userPermissions && !interaction.member.permissions.has(command.userPermissions)) {
        return interaction.reply(cv2(`${config.emojis.error} You need: \`${command.userPermissions.join(', ')}\``)).catch(() => {});
      }

      try {
        await command.execute(interaction, interaction.options, client);
      } catch (err) {
        console.error(err);
        interaction.reply(cv2(`${config.emojis.error} An error occurred while executing this command.`)).catch(() => {});
      }
      return;
    }

    // Handle Premium Giver and Modals
    if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()) {
      if (interaction.customId?.startsWith('pgive_') || interaction.customId?.startsWith('modal_pgive_')) {
        const { handlePremiumGiverInteraction } = require('../utils/premiumGiverHelper');
        return handlePremiumGiverInteraction(client, interaction);
      }
    }

    if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;
    if (!interaction.customId.startsWith('lenora_') && !interaction.customId.startsWith('premium_') && !interaction.customId.startsWith('nop_')) return;

    const player = client.kazagumo.players.get(interaction.guildId);

    // No-Prefix Interaction Handling
    if (interaction.customId.startsWith('nop_')) {
      const { handleNopInteraction } = require('../utils/nopHelper');
      return handleNopInteraction(client, interaction);
    }

    // Premium Buttons Handling
    if (interaction.customId.startsWith('premium_')) {
      const PremiumManager = require('../utils/PremiumManager');
      const action = interaction.customId.replace('premium_', '');
      
      if (action === 'activate') {
        const res = await PremiumManager.assignPremium(interaction.user.id, interaction.guildId);
        if (res.success) {
          return interaction.reply(cv2('✅ **Premium Activated!** Enjoy all the premium features in this server.')).catch(() => {});
        } else {
          return interaction.reply(cv2(`❌ ${res.message}`)).catch(() => {});
        }
      }

      if (action === 'deactivate') {
        const res = await PremiumManager.removePremium(interaction.guildId);
        if (res.success) {
          return interaction.reply(cv2('✅ **Premium Deactivated.** Your premium slot has been refunded.')).catch(() => {});
        } else {
          return interaction.reply(cv2(`❌ ${res.message}`)).catch(() => {});
        }
      }
    }

    if (!player && interaction.customId.startsWith('lenora_')) return interaction.reply(cv2('❌ No music is playing!')).catch(() => {});

    // Check VC
    const vc = interaction.member.voice.channel;
    if (!vc || vc.id !== player.voiceId) {
      return interaction.reply(cv2('❌ You must be in the same voice channel!')).catch(() => {});
    }

    try {
      await interaction.deferUpdate();
    } catch (err) {
      if (err.code == 10062) return; // Interaction expired — silently ignore
      throw err;
    }

    const id = interaction.customId.replace('lenora_', '');

    switch (id) {
      case 'pause': {
        const newState = !player.paused;
        player.pause(newState);
        
        // Update VC Status
        const channel = client.channels.cache.get(player.voiceId);
        if (channel && channel.setStatus) {
          if (newState) channel.setStatus(`${config.emojis.status_paused} Streams Paused: ${player.queue.current.title}`).catch(() => {});
          else channel.setStatus(`${config.emojis.status_playing} Streaming: ${player.queue.current.title}`).catch(() => {});
        }
        break;
      }

      case 'skip':
        player.skip();
        break;

      case 'stop':
        player.destroy();
        return; // Panel is deleted in playerEnd event

      case 'shuffle':
        player.queue.shuffle();
        break;

      case 'loop': {
        const modes = ['none', 'track', 'queue'];
        const current = modes.indexOf(player.loop);
        player.setLoop(modes[(current + 1) % 3]);
        break;
      }

      case 'loop_queue': {
        const next = player.loop === 'queue' ? 'none' : 'queue';
        player.setLoop(next);
        break;
      }

      case 'voldown': {
        const newVol = Math.max(0, player.volume - 10);
        player.setVolume(newVol);
        break;
      }

      case 'volup': {
        const newVol = Math.min(200, player.volume + 10);
        player.setVolume(newVol);
        break;
      }

      case 'nowplaying': {
        // Just refresh the panel (it happens anyway at the end of execute)
        break;
      }

      case 'prev': {
        const history = player.data.get('history') || [];
        if (history.length) {
          const prev = history.pop();
          player.queue.unshift(prev);
          player.skip();
        }
        break;
      }

      case 'queue_toggle': {
        const q = player.queue.slice(0, 10).map((t, i) => `\`${i + 1}.\` [${t.title}](${t.uri})`).join('\n') || 'Empty';
        const qContainer = new ContainerBuilder();
        qContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`## 📋 Current Queue\n${q}`));
        qContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
        qContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));
        return interaction.followUp({
          components: [qContainer],
          flags: [MessageFlags.Ephemeral, V2],
        }).catch(() => {});
      }

      case 'filter': {
        const filter = interaction.values[0];
        
        // Reset filters first
        if (player.shoukaku) player.shoukaku.clearFilters();

        switch (filter) {
          case 'bassboost':
            if (player.shoukaku) player.shoukaku.setFilters({
              equalizer: [
                { band: 0, gain: 0.1 }, { band: 1, gain: 0.1 }, { band: 2, gain: 0.05 },
                { band: 3, gain: 0.05 }, { band: 4, gain: 0.05 }, { band: 5, gain: -0.05 },
                { band: 6, gain: -0.05 }, { band: 7, gain: 0.08 }, { band: 8, gain: 0.08 },
                { band: 9, gain: 0.1 }, { band: 10, gain: 0.1 }, { band: 11, gain: 0.12 },
                { band: 12, gain: 0.12 }, { band: 13, gain: 0.15 }, { band: 14, gain: 0.15 }
              ]
            });
            break;
          case '8d':
            if (player.shoukaku) player.shoukaku.setFilters({ rotation: { rotationHz: 0.2 } });
            break;
          case 'nightcore':
            if (player.shoukaku) player.shoukaku.setFilters({ timescale: { speed: 1.29, pitch: 1.29, rate: 1.0 } });
            break;
          case 'vaporwave':
            if (player.shoukaku) player.shoukaku.setFilters({ timescale: { speed: 0.85, pitch: 0.8, rate: 1.0 } });
            break;
        }
        break;
      }
    }

    // Update the panel after the action
    await updateMusicPanel(client, player, player.queue.current);
  },
};
