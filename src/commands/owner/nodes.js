const {
  SlashCommandBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ActionRowBuilder,
  StringSelectMenuBuilder,
} = require('discord.js');
const config = require('../../config');
const NodeManager = require('../../utils/NodeManager');

const V2 = MessageFlags.IsComponentsV2;

function makeContainer(text, row) {
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  if (row) {
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
    container.addActionRowComponents(row);
  }
  container.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Lavalink Control`));
  return container;
}

function getStateLabel(state) {
  if (state === 1) return 'Connected';
  if (state === 0) return 'Connecting';
  if (state === 2) return 'Disconnecting';
  return 'Disconnected';
}

async function measureLatency(node) {
  if (node.state !== 1) return null;
  const startedAt = Date.now();
  try {
    await node.rest.stats();
    return Date.now() - startedAt;
  } catch {
    return null;
  }
}

module.exports = {
  name: 'nodes',
  aliases: ['node', 'lavalinknodes'],
  description: 'Show Lavalink node latency and choose the active music node',
  category: 'Owner',
  ownerOnly: true,
  slashData: new SlashCommandBuilder()
    .setName('nodes')
    .setDescription('Show Lavalink node latency and choose the active music node'),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const user = isInteraction ? messageOrInteraction.user : messageOrInteraction.author;

    if (!config.ownerIds.includes(user.id)) {
      if (isInteraction) {
        return messageOrInteraction.reply({
          components: [makeContainer(`${config.emojis.error} Owner Only!`)],
          flags: [MessageFlags.Ephemeral, V2],
        });
      }
      return;
    }

    if (isInteraction) await messageOrInteraction.deferReply({ flags: MessageFlags.Ephemeral });

    const nodes = Array.from(client.kazagumo.shoukaku.nodes.values())
      .sort((a, b) => a.name.localeCompare(b.name));

    if (!nodes.length) {
      const container = makeContainer(`${config.emojis.error} No Lavalink nodes are registered.`);
      if (isInteraction) return messageOrInteraction.editReply({ components: [container], flags: V2 });
      return messageOrInteraction.reply({ components: [container], flags: V2 }).catch(() => {});
    }

    const measuredNodes = await Promise.all(nodes.map(async (node) => ({
      node,
      latency: await measureLatency(node),
    })));

    const selectedNode = NodeManager.getSelectedNode();
    const lines = measuredNodes.map(({ node, latency }, index) => {
      const statusEmoji = node.state === 1 ? (config.emojis.success || '✅') : (config.emojis.error || '❌');
      const active = selectedNode === node.name ? `${config.emojis.premium || '⭐'} ` : '';
      const latencyText = latency === null ? '`N/A`' : `\`${latency}ms\``;
      const players = node.stats?.players ?? 0;
      const playing = node.stats?.playingPlayers ?? 0;

      return `${active}${statusEmoji} **${index + 1}. ${node.name}**\n-# ${config.emojis.ping || '🌐'} ${latencyText} · ${getStateLabel(node.state)} · Players: \`${playing}/${players}\` · Penalty: \`${node.penalties ?? 0}\``;
    });

    const connectedNodes = measuredNodes.filter(({ node }) => node.state === 1);
    const selectRow = connectedNodes.length
      ? new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`nodes_select_${user.id}`)
          .setPlaceholder('Choose the Lavalink node for new songs')
          .addOptions(connectedNodes.slice(0, 25).map(({ node, latency }) => ({
            label: node.name,
            value: node.name,
            description: `Latency: ${latency === null ? 'N/A' : `${latency}ms`} · Players: ${node.stats?.playingPlayers ?? 0}/${node.stats?.players ?? 0}`,
            emoji: selectedNode === node.name ? (config.emojis.premium || '⭐') : (config.emojis.ping || '🌐'),
          })))
      )
      : null;

    const container = makeContainer(
      `## ${config.emojis.developer || '👑'} Lavalink Nodes\n` +
      `${config.emojis.music || '🎵'} Select a connected node below. New players will use the selected node.\n\n` +
      lines.join('\n\n'),
      selectRow
    );

    const reply = isInteraction
      ? await messageOrInteraction.editReply({ components: [container], flags: V2 })
      : await messageOrInteraction.reply({ components: [container], flags: V2 }).catch(() => null);

    if (!reply || !selectRow) return;

    const collector = reply.createMessageComponentCollector({
      filter: interaction => interaction.customId === `nodes_select_${user.id}` && interaction.user.id === user.id,
      time: 120000,
      max: 1,
    });

    collector.on('collect', async (interaction) => {
      const nodeName = interaction.values[0];
      const ok = NodeManager.setSelectedNode(client, nodeName);
      const chosenNode = client.kazagumo.shoukaku.nodes.get(nodeName);

      const response = makeContainer(
        ok
          ? `${config.emojis.success} Selected **${nodeName}** as the Lavalink node for new music players.\n-# ${config.emojis.ping || '🌐'} Current latency: \`${chosenNode?.stats ? 'online' : 'available'}\` · Existing players must be stopped/recreated to move nodes.`
          : `${config.emojis.error} Node **${nodeName}** is no longer connected. Run \`${config.prefix}nodes\` again.`
      );

      await interaction.update({ components: [response], flags: V2 }).catch(() => {});
    });
  },
};
