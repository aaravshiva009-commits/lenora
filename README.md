# 🎵 Lenora Music Bot v2.0

A premium, feature-rich Discord music bot with an interactive control panel, built with Discord.js v14 and Lavalink (Kazagumo).

---

## ✨ Features

- 🎵 Play music from **YouTube, Spotify, SoundCloud** and more
- 🚀 Powered by **Lavalink** for high-quality, stable audio
- 🎛️ **Interactive music control panel** with buttons (Pause, Skip, Stop, Loop, Shuffle, Volume)
- 📋 Queue management with pagination
- 🔀 Shuffle, Loop (None/Track/Queue)
- 📝 Prefix-based commands only
- 💬 **Mention reply** — tag the bot to see prefix + help shortcut
- 📖 **Help menu with category select dropdown**
- ♾️ Auto-reconnect and error handling
- ⏱️ Cooldown system
- 🔒 Permission checks

---

## 📦 Setup

### 1. Clone & Install

```bash
git clone <your-repo>
cd lenora-bot
npm install
```

### 2. Configure .env

```bash
cp .env.example .env
```

Edit `.env` and fill in:

```env
TOKEN=your_discord_bot_token
PREFIX=-
BOT_NAME=Lenora
LAVALINK_HOST=localhost
LAVALINK_PORT=2333
LAVALINK_PASSWORD=youshallnotpass
LAVALINK_SECURE=false
SUPPORT_SERVER=https://discord.gg/yourinvite
BOT_INVITE=https://discord.com/oauth2/authorize?client_id=YOUR_ID&permissions=8&scope=bot
SPOTIFY_CLIENT_ID=your_spotify_client_id
SPOTIFY_CLIENT_SECRET=your_spotify_client_secret
OWNER_IDS=your_discord_user_id
```

### 3. Get Spotify Credentials

1. Go to https://developer.spotify.com/dashboard
2. Create a new app
3. Copy Client ID and Client Secret

### 4. Enable Discord Bot Intents

Go to https://discord.com/developers/applications → Your App → Bot:
- ✅ Server Members Intent
- ✅ Message Content Intent
- ✅ Presence Intent

### 5. Start the Bot

```bash
npm start
# or for development:
npm run dev
```

---

## 🎮 Commands

### 🎵 Music
| Command | Aliases | Description |
|---------|---------|-------------|
| `-play <song>` | `-p` | Play a song or playlist |
| `-skip` | `-s`, `-next` | Skip current song |
| `-stop` | `-dc`, `-leave` | Stop and disconnect |
| `-pause` | `-pa` | Pause playback |
| `-resume` | `-r`, `-res` | Resume playback |
| `-queue` | `-q` | Show the queue |
| `-nowplaying` | `-np` | Show current song |
| `-volume <0-200>` | `-vol` | Set volume |
| `-loop [none/track/queue]` | `-repeat` | Set loop mode |
| `-shuffle` | `-mix` | Shuffle the queue |
| `-seek <time>` | — | Seek to time (e.g. `1:30`) |
| `-remove <pos>` | `-rm` | Remove song from queue |
| `-clear` | `-cq` | Clear the queue |
| `-jump <pos>` | `-j` | Jump to queue position |

### ℹ️ Info
| Command | Aliases | Description |
|---------|---------|-------------|
| `-help [command]` | `-h`, `-cmds` | Show help menu |
| `-ping` | `-latency` | Check bot latency |
| `-botinfo` | `-info`, `-about` | Bot information |
| `-invite` | — | Get invite link |

---

## 📁 Project Structure

```
lenora-bot/
├── src/
│   ├── index.js              # Entry point
│   ├── config.js             # Configuration
│   ├── commands/
│   │   ├── music/            # Music commands
│   │   └── info/             # Info commands
│   ├── events/
│   │   ├── ready.js          # Bot ready event
│   │   └── messageCreate.js  # Message handler + mention reply
│   ├── handlers/
│   │   ├── CommandHandler.js # Loads all commands
│   │   ├── EventHandler.js   # Loads all events
│   │   └── LavalinkHandler.js # Music events + button interactions
│   └── utils/
│       └── MusicPanel.js     # Creates/updates the control panel
├── .env.example
├── package.json
└── README.md
```

---

## 🧩 Requirements

- Node.js v18+
- Lavalink Server (v3 or v4)
- Discord Bot Token
- Spotify API credentials (optional, for Spotify support)

---

## 🛠️ Tech Stack

- **Discord.js** v14
- **Shoukaku** — Lavalink wrapper (v4 support)
- **Kazagumo** — Music manager (v4 support)
- **kazagumo-spotify** — Spotify support

---

## 💡 Tips

- The control panel auto-updates when you pause/resume via buttons
- The panel deletes itself when the queue ends
- Mention the bot (`@Lenora`) to quickly see the prefix
- Use `-help <command>` for detailed help on any command
