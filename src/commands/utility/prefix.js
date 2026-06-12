const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
} = require('discord.js');
const config = require('../../config');
const { Guild } = require('../../database/schemas');

const V2 = MessageFlags.IsComponentsV2;

function cv2(text, ephemeral = false) {
  const c = new ContainerBuilder();
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
  c.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));
  return { components: [c], flags: ephemeral ? [MessageFlags.Ephemeral, V2] : V2 };
}

module.exports = {
  name: 'prefix',
  aliases: ['setprefix', 'changeprefix'],
  description: 'Change the bot prefix for this server',
  usage: '<new prefix>',
  category: 'Utility',
  cooldown: 5,
  slashData: new SlashCommandBuilder()
    .setName('prefix')
    .setDescription('Change the bot prefix for this server')
    .addStringOption(opt =>
      opt.setName('new_prefix').setDescription('The new prefix (max 5 chars)').setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const member = messageOrInteraction.member;
    const guildId = messageOrInteraction.guildId;
    const authorId = isInteraction ? messageOrInteraction.user.id : messageOrInteraction.author.id;

    if (!member.permissions.has(PermissionFlagsBits.ManageGuild) && !config.ownerIds.includes(authorId))
      return messageOrInteraction.reply(
        cv2(`${config.emojis.error} You need \`Manage Server\` permission to change the prefix.`, true)
      ).catch(() => {});

    const newPrefix = isInteraction ? argsOrOptions.getString('new_prefix') : argsOrOptions[0];

    if (!newPrefix)
      return messageOrInteraction.reply(cv2(`${config.emojis.error} Please provide a new prefix!`, true)).catch(() => {});

    if (newPrefix.length > 5)
      return messageOrInteraction.reply(cv2(`${config.emojis.error} Prefix cannot be longer than 5 characters.`, true)).catch(() => {});

    let guildData = await Guild.findOne({ guildId });
    if (!guildData) guildData = await Guild.create({ guildId });

    guildData.prefix = newPrefix;
    await guildData.save();

    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${config.emojis.success} Prefix Updated\n` +
        `The prefix for this server has been set to: \`${newPrefix}\``
      )
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small)
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `-# You can always mention me to see the current prefix.\n` +
        `-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`
      )
    );

    messageOrInteraction.reply({ components: [container], flags: V2 }).catch(() => {});
  },
};
