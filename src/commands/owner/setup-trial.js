const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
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

const V2 = MessageFlags.IsComponentsV2;

module.exports = {
  name: 'setup-trial',
  description: 'Deploy the 7-day No-Prefix trial claim panel',
  category: 'Owner',
  ownerOnly: true,
  slashData: new SlashCommandBuilder()
    .setName('setup-trial')
    .setDescription('Deploy the 7-day No-Prefix trial claim panel'),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.() || false;
    const botAvatar = client.user.displayAvatarURL({ dynamic: true, size: 512 });

    const container = new ContainerBuilder();

    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${config.emojis.premium} Claim Your No-Prefix Trial\n` +
            `Experience **${config.botName}** seamlessly — no prefix required!\n\n` +
            `${config.emojis.dot} **Duration:** \`7 Days of Free Access\`\n` +
            `${config.emojis.dot} **Limit:** \`One-time claim per user\`\n\n` +
            `*Click the button below to instantly activate your trial.*\n\n` +
            `-# Unlock the future of music control!`
          )
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatar))
    );

    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('nop_trial_7d')
        .setLabel('Activate 7-Day Trial')
        .setEmoji(config.emojis.premium)
        .setStyle(ButtonStyle.Primary),
    );

    container.addActionRowComponents(row);
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

    if (isInteraction) {
      await messageOrInteraction.reply({ components: [container], flags: V2 });
    } else {
      await messageOrInteraction.channel.send({ components: [container], flags: V2 });
    }
  },
};
