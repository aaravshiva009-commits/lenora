const {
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
const config = require('../../config');

const V2 = MessageFlags.IsComponentsV2;

module.exports = {
  name: 'premium-giver',
  aliases: ['pgiver', 'pgive'],
  description: 'Open the premium management panel',
  category: 'Owner',

  async execute(message, args, client) {
    if (!config.ownerIds.includes(message.author.id)) return;

    const botAvatar = client.user.displayAvatarURL({ dynamic: true, size: 512 });

    const container = new ContainerBuilder();

    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${config.emojis.premium} Premium Management Panel\n` +
            `Welcome to the **Premium Administration Panel**.\n\n` +
            `${config.emojis.dot} **Give Server Premium** — Grant premium directly to a server.\n` +
            `${config.emojis.dot} **Give User Premium** — Add premium slots to a user's account.\n\n` +
            `-# Administrative Actions · Priority Development`
          )
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatar))
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('pgive_server')
        .setLabel('Give Server Premium')
        .setEmoji(config.emojis.premium)
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('pgive_user')
        .setLabel('Give User Premium')
        .setEmoji(config.emojis.artist)
        .setStyle(ButtonStyle.Secondary),
    );

    container.addActionRowComponents(row);
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

    message.reply({ components: [container], flags: V2 });
  },
};
