/**
 * Her gece 00:00'da otomatik sunucu snapshot'ı alır.
 */
const { guildBackup } = require('../../../../Global/Init/Guild.Backup');

let schedulerStarted = false;

function msUntilMidnight() {
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    return midnight.getTime() - now.getTime();
}

module.exports = async function (client) {
    if (schedulerStarted) return;
    schedulerStarted = true;

    const runNightlyBackup = async () => {
        try {
            await guildBackup.guildChannels();
            await guildBackup.guildRoles();
            await guildBackup.takeSnapshot('auto');
            client.logger.log('[NIGHTLY] Gece 00:00 otomatik yedek başarıyla alındı.', 'backup');
        } catch (err) {
            client.logger.log(`[NIGHTLY] Otomatik yedek hatası: ${err.message}`, 'error');
        }
    };

    // İlk çalışma: bir sonraki gece yarısına kadar bekle
    const msToMidnight = msUntilMidnight();
    client.logger.log(`[NIGHTLY] Otomatik yedek zamanlanıyor. İlk çalışma: ${Math.round(msToMidnight / 60000)} dakika sonra (00:00).`, 'load');

    setTimeout(() => {
        runNightlyBackup();
        // Sonraki çalışmalar: her 24 saatte bir
        setInterval(runNightlyBackup, 24 * 60 * 60 * 1000);
    }, msToMidnight);
};

module.exports.config = {
    Event: 'clientReady',
};
