const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  premiumSlots: { type: Number, default: 0 },
  assignedGuilds: { type: [String], default: [] },
  isDeveloper: { type: Boolean, default: false },
  
  // No Prefix system
  noPrefix: { type: Boolean, default: false },
  noPrefixUntil: { type: Date, default: null },
  hasClaimedTrial: { type: Boolean, default: false }
});

const GuildSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true },
  isPremium: { type: Boolean, default: false },
  premiumBy: { type: String, default: null }, // userId who assigned premium
  
  // Custom Branding (Premium only)
  customName: { type: String, default: null },
  customPfp: { type: String, default: null },
  customBanner: { type: String, default: null },
  
  stayInVC: { type: Boolean, default: false }, // 24/7 mode
  prefix: { type: String, default: null }
});

const PlayerSessionSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true },
  voiceId: { type: String, required: true },
  textId: { type: String, required: true },
  volume: { type: Number, default: 100 },
  loop: { type: String, default: 'none' },
  position: { type: Number, default: 0 },
  current: { type: Object, default: null },
  queue: { type: Array, default: [] },
  updatedAt: { type: Date, default: Date.now }
});

const NodeSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  url: { type: String, required: true },
  auth: { type: String, required: true },
  secure: { type: Boolean, default: false }
});

module.exports = {
  User: mongoose.model('User', UserSchema),
  Guild: mongoose.model('Guild', GuildSchema),
  PlayerSession: mongoose.model('PlayerSession', PlayerSessionSchema),
  Node: mongoose.model('Node', NodeSchema)
};
