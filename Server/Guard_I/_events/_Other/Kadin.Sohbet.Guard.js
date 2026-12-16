const { ChannelType } = require("discord.js");
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { KADIN_ROLU, ERKEK_ROLU } = require('../../../../Global/Functions/KadinSohbet.Helper');

// Ayrı process (Guard_I) — kendi ayarlar önbelleği
const settingsCache = new Map();
const CACHE_TIME = 15000;

async function getSettings(guildID) {
    const now = Date.now();
    const cached = settingsCache.get(guildID);
    if (cached && (now - cached.timestamp) < CACHE_TIME) return cached.settings;
    const settings = await GUILDS_SETTINGS.findOne({ guildID });
    settingsCache.set(guildID, { settings, timestamp: now });
    return settings;
}

module.exports = async (message) => {
    if (message.webhookId || !message.author || message.author.bot || !message.guild || message.channel.type === ChannelType.DM) return;
    if (!message.member) return;

    const _findServer = await getSettings(message.guild.id);
    const _set = _findServer ? _findServer.Ayarlar : {};
    if (!_set || !_set.kadinSohbetKanali) return;
    if (message.channel.id !== _set.kadinSohbetKanali) return;

    // Kadın rolü olan üyelerin mesajlarına dokunulmaz
    if (message.member.roles.cache.has(KADIN_ROLU)) return;

    // Erkek rolüne sahip herhangi bir üye — Discord izinlerinden (Administrator dahil) bağımsız olarak mesajı silinir
    if (message.member.roles.cache.has(ERKEK_ROLU)) {
        await message.delete().catch(() => {});
    }
};

module.exports.config = {
    Event: "messageCreate"
};
