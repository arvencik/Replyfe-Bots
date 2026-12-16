const sistem = global.sistem = require('../../../../Global/Settings/_system.json');

const GUARD_LOG_TTL = 7 * 24 * 60 * 60 * 1000; // 7 gün
const CLEANUP_INTERVAL = 6 * 60 * 60 * 1000; // 6 saatte bir

module.exports = async () => {
    async function cleanupGuardLog() {
        try {
            let guild = client.guilds.cache.get(sistem.SERVER.ID);
            if (!guild) return;
            
            let guardLog = guild.kanalBul("guard-log");
            if (!guardLog) return;
            
            let deletedCount = 0;
            let lastId = null;
            const cutoff = Date.now() - GUARD_LOG_TTL;
            
            // Sayfalı fetch ile eski mesajları bul
            while (true) {
                const options = { limit: 100 };
                if (lastId) options.before = lastId;
                
                const messages = await guardLog.messages.fetch(options).catch(() => null);
                if (!messages || messages.size === 0) break;
                
                const oldMessages = messages.filter(m => m.createdTimestamp < cutoff);
                
                if (oldMessages.size > 0) {
                    // 14 günden yeni mesajları bulkDelete ile sil
                    const bulkDeletable = oldMessages.filter(m => Date.now() - m.createdTimestamp < 14 * 24 * 60 * 60 * 1000);
                    if (bulkDeletable.size > 1) {
                        await guardLog.bulkDelete(bulkDeletable).catch(() => {});
                        deletedCount += bulkDeletable.size;
                    } else if (bulkDeletable.size === 1) {
                        await bulkDeletable.first().delete().catch(() => {});
                        deletedCount++;
                    }
                    
                    // 14 günden eski mesajları tek tek sil (bulkDelete limiti)
                    const tooOld = oldMessages.filter(m => Date.now() - m.createdTimestamp >= 14 * 24 * 60 * 60 * 1000);
                    for (let [, msg] of tooOld) {
                        await msg.delete().catch(() => {});
                        deletedCount++;
                        await new Promise(r => setTimeout(r, 500)); // rate limit
                    }
                }
                
                // Tüm mesajlar eski veya daha fazla mesaj yoksa çık
                if (oldMessages.size === 0 || messages.size < 100) break;
                lastId = messages.last().id;
            }
            
            if (deletedCount > 0) {
            }
        } catch (err) {
            console.error(`[GUARD_LOG_CLEANUP] Hata:`, err);
        }
    }
    
    // İlk çalıştırma: 1 dakika sonra (bot tam başlasın)
    setTimeout(() => {
        cleanupGuardLog();
        // Periyodik temizlik
        setInterval(cleanupGuardLog, CLEANUP_INTERVAL);
    }, 60000);
}

module.exports.config = {
    Event: "clientReady"
}
