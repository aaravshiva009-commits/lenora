require('dotenv').config();

module.exports = {
  token: process.env.TOKEN,
  prefix: process.env.PREFIX || '-',
  botName: process.env.BOT_NAME || 'Lenora',
  supportServer: process.env.SUPPORT_SERVER || 'https://discord.gg/yourinvite',
  botInvite: process.env.BOT_INVITE || 'https://discord.com/oauth2/authorize?client_id=YOUR_ID&permissions=8&scope=bot',
  embedColor: 0x2B2D31,
  ownerIds: (process.env.OWNER_IDS || '').split(',').map(id => id.trim()),
  guildLogChannel: process.env.GUILD_LOG_CHANNEL || null,

  spotify: {
    clientId: process.env.SPOTIFY_CLIENT_ID,
    clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
  },

  emojis: {
    // Icons
    youtube: '<:youtube:1504047322957353031>',
    spotify: '<:spotify:1504048408712216576>',
    music: '<:music:1504047699870224486>',
    artist: '<:artist:1504048740812587029>',
    duration: '<:duration:1504049809516920962>',
    requested: '<:Members:1513082837656539221>',
    volume: '<:vol_up:1504338244341600448>',
    loop: '<:loop_queue:1504338217548251276>',
    queue: '📋',
    search: '<a:dot:1504317704981577838>',
    premium: '<:premium:1504315920179396739>',
    setup: '<a:settings:1504316363550888046>',
    pen: '<a:Arrow:1513084534340452443>',
    alert: '<a:rexz_warning:1504113269508673817>',

    // Status
    success: '<a:tick:1504111894712029375>',
    error: '<a:rd_wrong_imp:1504112348632322139>',
    warning: '<a:rexz_warning:1504113269508673817>',
    loading: '<a:loading:1504112744113373316>',
    dot: '<a:dot:1504113794283212811>',

    // Buttons
    back: '<:back:1504338209352716379>',
    next: '<:skip:1504338237378793512>',
    pause_btn: '<:pause:1504338225563697273>',
    resume_btn: '<:play:1504338228701040731>',
    stop_btn: '<:stop:1504338239480270889>',
    shuffle_btn: '<:shuffle:1504338234837176410>',
    loop_btn: '<:loop_queue:1504338217548251276>',
    autoplay_btn: '〰️',
    edit_icon: '<:info:1504338215644037220>',
    loop_icon: '<:loop_queue:1504338217548251276>',
    shuffle_icon: '<:shuffle:1504338234837176410>',
    filter_icon: '<:filter:1504338210971713600>',
    trash_btn: '<:trash:1504360927741349937>',
    ping: '<:globe:1504362298976899203>',
    uptime: '⏰',
    memory: '💾',
    invite: '<:invite:1504360418548912128>',
    support: '<:support:1504358137166041181>',
    developer: '<a:developer_bot:1504357521807376424>',
    admin: '<a:admin:1504357196522061865>',
    permanent: '♾️',
    vol_up: '<:vol_up:1504338244341600448>',
    vol_down: '<:vol_down:1504338241711509544>',
    np_icon: '👁️',

    // Voice Status Emojis
    status_playing: '<:music:1504047699870224486>',
    status_paused: '<:pause:1504338225563697273>',
    status_idle: '<:idle:1504359995628584970>',

    // Category Icons
    cat_music: '<:music:1504047699870224486>',
    cat_info: '<:info:1504359290587316367>',
    cat_utility: '<:utility:1504359596016402553>',
    cat_misc: '📦',
    cat_premium: '<:premium:1504315920179396739>',
    cat_owner: '<a:developer_bot:1504357521807376424>',

    // Dropdown Placeholders
    drop_folder: '📁',
    drop_filter: '🎛️',

    // Audio Filter Emojis
    filter_reset: '🚫',
    filter_bass: '🔊',
    filter_8d: '🎧',
    filter_nightcore: '🌙',
    filter_vaporwave: '☁️',

    // Footer Icon
    footer_icon: '<:music:1504047699870224486>',
    footer_branding: '<a:developer_bot:1504357521807376424>',

    // Join Log Emojis
    join_party: '<a:giveaway:1513081200447848598>',
    join_stars: '<a:Star:1513081602287075360>',
    join_name: '<a:Dil_Hashtag:1513082055171244114>',
    join_id: '<:id:1513082527169122334>',
    join_members: '<:Members:1513082837656539221>',
    join_owner: '<a:Owner:1513083133866541097>',
    join_invite: '<:greenlink:1513083604979417262>',
  },

  colors: {
    main: 0x2B2D31,
    success: 0x2B2D31,
    error: 0x2B2D31,
    warning: 0x2B2D31,
    info: 0x2B2D31,
  },

  nodes: [
    {
      name: 'LENORA_1',
      url: `${process.env.LAVALINK_HOST || 'localhost'}:${process.env.LAVALINK_PORT || '2333'}`,
      auth: process.env.LAVALINK_PASSWORD || 'youshallnotpass',
      secure: process.env.LAVALINK_SECURE === 'true',
    },
    {
      name: 'LENORA_2',
      url: `${process.env.LAVALINK_2_HOST || 'lava.link'}:${process.env.LAVALINK_2_PORT || '80'}`,
      auth: process.env.LAVALINK_2_PASSWORD || 'youshallnotpass',
      secure: process.env.LAVALINK_2_SECURE === 'true',
    },
    {
      name: 'LENORA_3',
      url: `${process.env.LAVALINK_3_HOST || 'lavalink.oops.wtf'}:${process.env.LAVALINK_3_PORT || '443'}`,
      auth: process.env.LAVALINK_3_PASSWORD || 'www.freelavalink.tube',
      secure: process.env.LAVALINK_3_SECURE === 'true',
    },
    {
      name: 'LENORA_4',
      url: `${process.env.LAVALINK_4_HOST || 'lavalink.lexnet.cc'}:${process.env.LAVALINK_4_PORT || '443'}`,
      auth: process.env.LAVALINK_4_PASSWORD || 'lexnet',
      secure: process.env.LAVALINK_4_SECURE === 'true',
    },
    {
      name: 'LENORA_5',
      url: `${process.env.LAVALINK_5_HOST || 'lavalink.djlorenz.it'}:${process.env.LAVALINK_5_PORT || '2333'}`,
      auth: process.env.LAVALINK_5_PASSWORD || 'youshallnotpass',
      secure: process.env.LAVALINK_5_SECURE === 'true',
    },
    {
      name: 'LENORA_6',
      url: `${process.env.LAVALINK_6_HOST || 'lavalink.kato.best'}:${process.env.LAVALINK_6_PORT || '443'}`,
      auth: process.env.LAVALINK_6_PASSWORD || 'kato',
      secure: process.env.LAVALINK_6_SECURE === 'true',
    },
    {
      name: 'LENORA_7',
      url: `${process.env.LAVALINK_7_HOST || 'lavalink.buses.dev'}:${process.env.LAVALINK_7_PORT || '443'}`,
      auth: process.env.LAVALINK_7_PASSWORD || 'youshallnotpass',
      secure: process.env.LAVALINK_7_SECURE === 'true',
    },
    {
      name: 'LENORA_8',
      url: `${process.env.LAVALINK_8_HOST || 'lavalink.sbyte.dev'}:${process.env.LAVALINK_8_PORT || '443'}`,
      auth: process.env.LAVALINK_8_PASSWORD || 'sbyte',
      secure: process.env.LAVALINK_8_SECURE === 'true',
    },
    {
      name: 'LENORA_9',
      url: `${process.env.LAVALINK_9_HOST || 'lavalink.exerra.xyz'}:${process.env.LAVALINK_9_PORT || '443'}`,
      auth: process.env.LAVALINK_9_PASSWORD || 'youshallnotpass',
      secure: process.env.LAVALINK_9_SECURE === 'true',
    },
    {
      name: 'LENORA_10',
      url: `${process.env.LAVALINK_10_HOST || 'lavalink.paras.me'}:${process.env.LAVALINK_10_PORT || '443'}`,
      auth: process.env.LAVALINK_10_PASSWORD || 'paras',
      secure: process.env.LAVALINK_10_SECURE === 'true',
    },
  ],
};
