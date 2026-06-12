const { ShardingManager } = require('discord.js');
const colors = require('colors');
const config = require('./config');
require('dotenv').config();

const manager = new ShardingManager('./src/index.js', {
    token: config.token,
    totalShards: 'auto',
    respawn: true,
});

manager.on('shardCreate', shard => {
    console.log(colors.cyan(`[SHARD] Launched shard ${shard.id}`));
    
    shard.on('ready', () => {
        console.log(colors.green(`[SHARD] Shard ${shard.id} is ready`));
    });
    
    shard.on('disconnect', () => {
        console.warn(colors.yellow(`[SHARD] Shard ${shard.id} disconnected`));
    });
    
    shard.on('reconnecting', () => {
        console.log(colors.yellow(`[SHARD] Shard ${shard.id} is reconnecting`));
    });
});

manager.spawn({ timeout: 60000 }).catch(err => {
    console.error(colors.red(`[SHARD] Failed to spawn shards: ${err.message}`));
});
