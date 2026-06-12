const { User, Guild } = require('../database/schemas');

module.exports = {
  /**
   * Check if a guild has premium status
   */
  async isGuildPremium(guildId) {
    const guild = await Guild.findOne({ guildId });
    return !!(guild && guild.isPremium);
  },

  /**
   * Get premium data for a guild
   */
  async getGuildData(guildId) {
    let guild = await Guild.findOne({ guildId });
    if (!guild) guild = await Guild.create({ guildId });
    return guild;
  },

  /**
   * Get premium data for a user
   */
  async getUserData(userId) {
    let user = await User.findOne({ userId });
    if (!user) user = await User.create({ userId });
    return user;
  },

  /**
   * Assign a premium slot from a user to a guild
   */
  async assignPremium(userId, guildId) {
    const user = await this.getUserData(userId);
    const guild = await this.getGuildData(guildId);

    if (user.assignedGuilds.includes(guildId)) return { success: false, message: 'This server is already using one of your premium slots.' };
    if (user.assignedGuilds.length >= user.premiumSlots) return { success: false, message: 'You have no more premium slots available.' };
    if (guild.isPremium) return { success: false, message: 'This server already has premium status.' };

    user.assignedGuilds.push(guildId);
    guild.isPremium = true;
    guild.premiumBy = userId;

    await user.save();
    await guild.save();
    return { success: true };
  },

  /**
   * Remove premium from a guild (refund slot to user)
   */
  async removePremium(guildId) {
    const guild = await Guild.findOne({ guildId });
    if (!guild || !guild.isPremium) return { success: false, message: 'This server does not have premium status.' };

    if (guild.premiumBy) {
      const user = await User.findOne({ userId: guild.premiumBy });
      if (user) {
        user.assignedGuilds = user.assignedGuilds.filter(id => id !== guildId);
        await user.save();
      }
    }

    guild.isPremium = false;
    guild.premiumBy = null;
    await guild.save();
    return { success: true };
  },

  /**
   * Update bot server nickname via REST/DJS
   */
  async applyRESTNickname(client, guildId, nickname) {
    try {
      const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
      if (guild && guild.members.me) {
        await guild.members.me.setNickname(nickname).catch(() => {});
        console.log(`✅ Guild nickname updated for server: ${guild.name}`);
        return true;
      }
    } catch (err) {
      console.error(`❌ Failed to set nickname for ${guildId}:`, err.message);
    }
    return false;
  },

  /**
   * Update bot server profile picture via REST Data URI
   */
  async applyRESTAvatar(client, guildId, imageUrl) {
    try {
      const res = await fetch(imageUrl);
      const arrayBuffer = await res.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const base64 = buffer.toString('base64');
      let ext = imageUrl.split(/[#?]/)[0].split('.').pop().toLowerCase();
      if (!['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) ext = 'png';
      const mime = ext === 'jpg' ? 'jpeg' : ext;
      const dataURI = `data:image/${mime};base64,${base64}`;

      await client.rest.patch(`/guilds/${guildId}/members/@me`, {
        body: { avatar: dataURI }
      });
      console.log(`✅ Guild member avatar updated via REST for guild ${guildId}`);
      return true;
    } catch (err) {
      console.error(`❌ Failed to update guild avatar for ${guildId}:`, err.message);
    }
    return false;
  },

  /**
   * Update bot server banner via REST Data URI
   */
  async applyRESTBanner(client, guildId, imageUrl) {
    try {
      const res = await fetch(imageUrl);
      const arrayBuffer = await res.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const base64 = buffer.toString('base64');
      let ext = imageUrl.split(/[#?]/)[0].split('.').pop().toLowerCase();
      if (!['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) ext = 'png';
      const mime = ext === 'jpg' ? 'jpeg' : ext;
      const dataURI = `data:image/${mime};base64,${base64}`;

      await client.rest.patch(`/guilds/${guildId}/members/@me`, {
        body: { banner: dataURI }
      });
      console.log(`✅ Guild member banner updated via REST for guild ${guildId}`);
      return true;
    } catch (err) {
      console.error(`❌ Failed to update guild banner for ${guildId}:`, err.message);
    }
    return false;
  }
};
