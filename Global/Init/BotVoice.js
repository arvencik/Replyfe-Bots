// Bot ses kanalı ayarını takip eder: ayar değişirse veya bot kanaldan çıkarılırsa
// botu ayarlı kanala taşır. Yeniden başlatmaya gerek kalmaz.
const INTERVAL = 15 * 1000;

function izle(client) {
    if (client._sesIzleyici) return;
    client._sesIzleyici = setInterval(() => {
        try {
            if (!client._isReady || client._isConnecting) return;
            const kanalId = global.ayarlar?.botSesKanalı;
            const guild = client.guilds.cache.get(global.sistem?.SERVER?.ID);
            if (!kanalId || !guild) return;
            if (guild.members.me?.voice?.channelId === kanalId) return;

            const kanal = guild.channels.cache.get(kanalId);
            if (!kanal || !kanal.isVoiceBased()) return;

            // voiceStateUpdate'teki yeniden bağlanma ile çakışmasın
            if (Date.now() - (client._lastReconnect || 0) < 10000) return;
            client._lastReconnect = Date.now();
            Promise.resolve(client._connectToVoice(kanal)).catch(() => { });
        } catch (_) { }
    }, INTERVAL);
}

module.exports = { izle };
