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

const V2 = MessageFlags.IsComponentsV2;

module.exports = {
  name: 'ocmd',
  aliases: ['ownerhelp', 'opanel'],
  description: 'Sends the owner command panel in DMs',
  category: 'Owner',
  ownerOnly: true,
  slashData: new SlashCommandBuilder()
    .setName('ocmd')
    .setDescription('Sends the owner command panel in DMs'),

  async execute(messageOrInteraction, argsOrOptions, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand?.();
    const user = isInteraction ? messageOrInteraction.user : messageOrInteraction.author;

    if (!config.ownerIds.includes(user.id)) {
      if (isInteraction) {
        const c = new ContainerBuilder();
        c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`${config.emojis.error} Owner Only!`));
        return messageOrInteraction.reply({ components: [c], flags: [MessageFlags.Ephemeral, V2] });
      }
      return;
    }

    const ownerCommands = [];
    for (const [, command] of client.commands) {
      if ((command.category || 'Misc').toLowerCase() === 'owner') ownerCommands.push(command);
    }

    const botAvatar = client.user?.displayAvatarURL({ dynamic: true, size: 512 });

    // Build DM container
    const dmContainer = new ContainerBuilder();

    dmContainer.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## ${config.emojis.developer || '👑'} Owner Commands Panel\n` +
            `Hello Master <@${user.id}>, here is your private command panel:`
          )
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatar))
    );

    dmContainer.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );

    dmContainer.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        ownerCommands
          .map(c => `**\`${config.prefix}${c.name}${c.usage ? ' ' + c.usage : ''}\`**\n-# ${c.description || 'No description'}`)
          .join('\n\n')
      )
    );

    dmContainer.addSeparatorComponents(
      new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small)
    );

    dmContainer.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`)
    );

    try {
      await user.send({ components: [dmContainer], flags: V2 });

      const ackContainer = new ContainerBuilder();
      ackContainer.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`${config.emojis.success || '✅'} Sent the owner panel to your DMs!`)
      );
      ackContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
      ackContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

      if (isInteraction) {
        await messageOrInteraction.reply({ components: [ackContainer], flags: [MessageFlags.Ephemeral, V2] });
      } else {
        const reply = await messageOrInteraction.reply({ components: [ackContainer], flags: V2 });
        setTimeout(() => reply.delete().catch(() => {}), 5000);
        if (messageOrInteraction.deletable) messageOrInteraction.delete().catch(() => {});
      }
    } catch (err) {
      const failContainer = new ContainerBuilder();
      failContainer.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`${config.emojis.error || '❌'} I couldn't send you a DM. Please check your privacy settings.`)
      );
      failContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(false).setSpacing(SeparatorSpacingSize.Small));
      failContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${config.emojis.footer_branding || '🛡️'} ${config.botName} · Priority Development`));

      if (isInteraction) {
        await messageOrInteraction.reply({ components: [failContainer], flags: [MessageFlags.Ephemeral, V2] });
      } else {
        await messageOrInteraction.reply({ components: [failContainer], flags: V2 });
      }
    }
  },
};
