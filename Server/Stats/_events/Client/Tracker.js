const { createStatsARVENTracker } = require('./_runtime/arven.cjs');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

module.exports = async () => {
    if (global._ARVENTrackerStarted || global._arvenTrackerStarted) return;

    const guild = client.guilds.cache.get(global.sistem.SERVER.ID);
    if (!guild) return;

    let dbLogChannelId = null;
    try {
        const guildSettings = await GUILD_SETTINGS.findOne({ guildID: guild.id });
        dbLogChannelId = guildSettings?.Ayarlar?.yetkiSalmaKanalı || null;
    } catch (error) {
        console.error('[ARVEN] yetkiSalmaKanalı okunamadı:', error?.message || error);
    }

    const tracker = createStatsARVENTracker({
        botClient: client,
        logChannelResolver: () => global?.ayarlar?.yetkiSalmaKanalı || dbLogChannelId || process.env.WORTEX_LOG_CHANNEL_ID || process.env.WORTEX_LOG_CHANNEL_ID || null
    });

    if (!tracker.resolveSelfToken()) {
        console.log('[ARVEN] Geçerli bir selfbot token ayarlanmamış, tracker devre dışı.');
        return;
    }

    global._ARVENTrackerStarted = true;
    global._ARVENTracker = tracker;
    global._arvenTrackerStarted = true;
    global._arvenTracker = tracker;

    tracker.init()
        .then(() => {
            console.log('[ARVEN] Tracker Stats eventi ile aktif edildi.');
        })
        .catch((error) => {
            global._ARVENTrackerStarted = false;
            global._ARVENTracker = null;
            global._arvenTrackerStarted = false;
            global._arvenTracker = null;
            try { tracker.self?.destroy(); } catch { }
            if (error?.code === 'TOKEN_INVALID' || error?.code === 'TokenInvalid' || /invalid token/i.test(error?.message || '')) {
                console.log('[ARVEN] Selfbot token geçersiz veya süresi dolmuş, tracker devre dışı.');
                return;
            }
            console.error('[ARVEN] Tracker başlatma hatası:', error?.message || error);
        });
};

module.exports.config = {
    Event: 'clientReady'
};
