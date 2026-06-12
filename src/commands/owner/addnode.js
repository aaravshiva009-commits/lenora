const { SlashCommandBuilder } = require('discord.js');
const { Node } = require('../../database/schemas');
const config = require('../../config');

module.exports = {
  name: 'addnode',
  description: 'Add a new dynamic Lavalink node (Owner Only)',
  category: 'Owner',
  ownerOnly: true,
  usage: '<name> <url> <auth> <secure:true/false>',
  slashData: new SlashCommandBuilder()
    .setName('addnode')
    .setDescription('Add a new dynamic Lavalink node (Owner Only)')
    .addStringOption(opt => opt.setName('name').setDescription('Node Name').setRequired(true))
    .addStringOption(opt => opt.setName('url').setDescription('Node URL (e.g., localhost:2333)').setRequired(true))
    .addStringOption(opt => opt.setName('auth').setDescription('Node Password').setRequired(true))
    .addBooleanOption(opt => opt.setName('secure').setDescription('Use WSS/HTTPS?').setRequired(true)),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const user = isInteraction ? messageOrInteraction.user : messageOrInteraction.author;

    if (!config.ownerIds.includes(user.id)) {
      const msg = `${config.emojis.error} Owner Only!`;
      if (isInteraction) return messageOrInteraction.reply({ content: msg, ephemeral: true });
      return;
    }

    let name, url, auth, secure;

    if (isInteraction) {
      name = argsOrOptions.getString('name');
      url = argsOrOptions.getString('url');
      auth = argsOrOptions.getString('auth');
      secure = argsOrOptions.getBoolean('secure');
    } else {
      if (argsOrOptions.length < 4) {
        return messageOrInteraction.reply(`Usage: \`${config.prefix}addnode <name> <url> <auth> <secure(true/false)>\``).catch(() => {});
      }
      name = argsOrOptions[0];
      url = argsOrOptions[1];
      auth = argsOrOptions[2];
      secure = argsOrOptions[3].toLowerCase() === 'true';
    }

    try {
      // Save to Database
      const existingNode = await Node.findOne({ name });
      if (existingNode) {
        return messageOrInteraction.reply(`${config.emojis.error} A node with the name \`${name}\` already exists.`).catch(() => {});
      }

      await Node.create({ name, url, auth, secure });

      // Add to Shoukaku
      client.kazagumo.shoukaku.addNode({ name, url, auth, secure });

      return messageOrInteraction.reply(`${config.emojis.success} Successfully added and connected Lavalink Node \`${name}\`!`).catch(() => {});
    } catch (err) {
      console.error(err);
      return messageOrInteraction.reply(`${config.emojis.error} An error occurred while adding the node: ${err.message}`).catch(() => {});
    }
  },
};
