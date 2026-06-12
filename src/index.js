require('dotenv').config();
const { Client, GatewayIntentBits, Partials, Collection } = require('discord.js');
const { Shoukaku, Connectors } = require('shoukaku');
const { Kazagumo, Plugins } = require('kazagumo');
const colors = require('colors');
const config = require('./config');
const CommandHandler = require('./handlers/CommandHandler');
const EventHandler = require('./handlers/EventHandler');


// ─── Create Client ────────────────────────────────────────────────────────────
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Channel, Partials.Message],
  failIfNotExists: false,
});

// ─── Collections ─────────────────────────────────────────────────────────────
client.commands = new Collection();
client.aliases = new Collection();
client.cooldowns = new Collection();
client.controlPanels = new Collection(); // guildId -> { messageId, channelId }

const Spotify = require('kazagumo-spotify');

// ─── Lavalink Setup ──────────────────────────────────────────────────────────
client.kazagumo = new Kazagumo({
  defaultSearchEngine: 'youtube',
  send: (guildId, payload) => {
    const guild = client.guilds.cache.get(guildId);
    if (guild) guild.shard.send(payload);
  },
  plugins: [
    new Spotify({
      clientId: config.spotify.clientId,
      clientSecret: config.spotify.clientSecret,
      playlistPageLimit: 10,
      albumPageLimit: 10,
      searchMarket: 'US',
    }),
  ],
}, new Connectors.DiscordJS(client), config.nodes, {
  moveOnDisconnect: true,
  reconnectTries: 30,           // Don't hammer dead nodes forever
  reconnectInterval: 5000,      // Retry every 5 seconds
  restTimeout: 30000,           // Public nodes can be slow — 30s timeout
  resumeByLibrary: true,        // Auto-resume players after node reconnect
  resumeTimeout: 60,            // Give the node 60s to resume before giving up
});

// ─── Startup Sequence ─────────────────────────────────────────────────────────
(async () => {
  // Parallel load non-dependent systems
  await Promise.all([
    require('./database/connect')(),
    CommandHandler(client),
    EventHandler(client),
    require('./handlers/LavalinkHandler')(client)
  ]);

  // Load dynamic Lavalink nodes from database
  try {
    const { Node } = require('./database/schemas');
    const dynamicNodes = await Node.find();
    if (dynamicNodes.length > 0) {
      console.log(colors.yellow(`[INFO] Found ${dynamicNodes.length} dynamic Lavalink nodes in database. Adding them...`));
      for (const node of dynamicNodes) {
        client.kazagumo.shoukaku.addNode({
          name: node.name,
          url: node.url,
          auth: node.auth,
          secure: node.secure
        });
      }
    }
  } catch (err) {
    console.error(colors.red(`[ERROR] Failed to load dynamic nodes: ${err.message}`));
  }

  // Login
  try {
    await client.login(config.token);
    console.log(colors.green.bold(`\n[${config.botName}] ${config.emojis.success} Bot logged in successfully!\n`));

    // Conditional Slash Command Refresh (Speed Optimization)
    if (process.env.REFRESH_SLASH === 'true') {
      const { REST, Routes } = require('discord.js');
      const rest = new REST({ version: '10' }).setToken(config.token);

      console.log(colors.yellow(`[REST] Refreshing ${client.slashCommandsData.length} slash commands...`));
      await rest.put(Routes.applicationCommands(client.user.id), { body: client.slashCommandsData });
      console.log(colors.green(`[REST] Successfully reloaded all slash commands.`));
    } else {
      console.log(colors.cyan(`[INFO] Skipping slash command refresh. (Set REFRESH_SLASH=true in .env to update)`));
    }
  } catch (err) {
    console.error(colors.red.bold(`[${config.botName}] ${config.emojis.error} Login failed: ${err.message}`));
    process.exit(1);
  }
})();

// ─── Unhandled Errors ────────────────────────────────────────────────────────
process.on('unhandledRejection', (reason) => {
  console.error(colors.red('[ERROR] Unhandled Rejection:'), reason);
});

process.on('uncaughtException', (err) => {
  console.error(colors.red('[ERROR] Uncaught Exception:'), err);
});

module.exports = client;
