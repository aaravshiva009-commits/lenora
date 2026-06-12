const {
  SlashCommandBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
} = require('discord.js');
const config = require('../../config');
const PremiumManager = require('../../utils/PremiumManager');

const V2 = MessageFlags.IsComponentsV2;

function cv2(text, ephemeral = false) {
  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  c.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));
  return { components: [c], flags: ephemeral ? [MessageFlags.Ephemeral, V2] : V2 };
}

module.exports = {
  name: '247',
  aliases: ['stay', 'alwayson'],
  description: 'Keep the bot in the voice channel 24/7',
  category: 'Premium',
  cooldown: 5,
  slashData: new SlashCommandBuilder()
    .setName('247')
    .setDescription('Keep the bot in the voice channel 24/7 (Premium Only)'),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const guildId = messageOrInteraction.guildId;
    const author = messageOrInteraction.isChatInputCommand?.()
      ? messageOrInteraction.user
      : messageOrInteraction.author;
    const member = messageOrInteraction.member;

    const guildData = await PremiumManager.getGuildData(guildId);

    if (!guildData.isPremium)
      return messageOrInteraction.reply(
        cv2(`${config.emojis.error} This command is only available for **Premium Servers**!`, true)
      ).catch(() => {});

    if (!member.permissions.has('ManageGuild') && !config.ownerIds.includes(author.id))
      return messageOrInteraction.reply(
        cv2(`${config.emojis.error} You need \`Manage Server\` permission to toggle 24/7 mode.`, true)
      ).catch(() => {});

    guildData.stayInVC = !guildData.stayInVC;
    await guildData.save();

    messageOrInteraction.reply(
      cv2(`${config.emojis.success} **24/7 Mode** has been **${guildData.stayInVC ? 'enabled' : 'disabled'}** for this server.`)
    ).catch(() => {});

    // Apply immediately to current player if exists
    const player = client.kazagumo.players.get(guildId);
    if (player) player.data.set('stayInVC', guildData.stayInVC);
  },
};
