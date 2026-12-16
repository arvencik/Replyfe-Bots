const CronJob = require('cron').CronJob;
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { turkiyeSaati, turkiyeTarihi, setKadinSohbetDurumu } = require('../../../../Global/Functions/KadinSohbet.Helper');

module.exports = async () => {
    let KadinSohbetZamanlayici = new CronJob('0 * * * * *', async function () {
        try {
            const guild = client.guilds.cache.get(sistem.SERVER.ID);
            if (!guild) return;

            const data = await GUILDS_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
            if (!data) return;
            const _set = data.Ayarlar || {};

            if (!_set.kadinSohbetOtomatikSistem) return;
            const araliklar = Array.isArray(_set.kadinSohbetZamanAraliklari) ? _set.kadinSohbetZamanAraliklari : [];
            if (!araliklar.length) return;

            const suankiSaat = turkiyeSaati();
            const bugun = turkiyeTarihi();
            let degisti = false;

            for (const aralik of araliklar) {
                if (aralik.baslangic === suankiSaat && aralik.sonAcilisTarih !== bugun) {
                    aralik.sonAcilisTarih = bugun;
                    degisti = true;
                    await setKadinSohbetDurumu(guild, _set, true).catch(() => {});
                }
                if (aralik.bitis === suankiSaat && aralik.sonKapanisTarih !== bugun) {
                    aralik.sonKapanisTarih = bugun;
                    degisti = true;
                    await setKadinSohbetDurumu(guild, _set, false).catch(() => {});
                }
            }

            if (degisti) {
                await GUILDS_SETTINGS.updateOne(
                    { guildID: sistem.SERVER.ID },
                    { $set: { "Ayarlar.kadinSohbetZamanAraliklari": araliklar } },
                    { upsert: true }
                );
            }
        } catch (err) {
            client.logger.log(`[Kadın Sohbet Zamanlayıcı] Hata: ${err.message}`, "error");
        }
    }, null, true, 'Europe/Istanbul');

    KadinSohbetZamanlayici.start();
};
module.exports.config = {
    Event: "clientReady"
};
