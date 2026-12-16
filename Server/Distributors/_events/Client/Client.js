const CronJob = require('cron').CronJob
const { PermissionFlagsBits } = require("discord.js");
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

// Katılma süresine göre verilen kademeli üyelik rolleri (büyükten küçüğe)
const KADEMELER = [
    { gun: 365, anahtar: "birYil" },
    { gun: 270, anahtar: "dokuzAy" },
    { gun: 180, anahtar: "altiAy" },
    { gun: 90, anahtar: "ucAy" },
    { gun: 30, anahtar: "birAy" },
];
const GUN = 1000 * 60 * 60 * 24;

module.exports = async () => {
    let Aylık_systemcik = new CronJob('00 00 00 * * 1', async function() {
        try {
            let Data = await GUILDS_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
            let systemcik = Data?.Ayarlar
            let guild = client.guilds.cache.get(sistem.SERVER.ID)
            if (!systemcik || !guild || !systemcik.aylikUye) return;
            if (!systemcik.birAy || !guild.roles.cache.has(systemcik.birAy)) return await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { [`Ayarlar.aylikUye`]: false } }, { upsert: true }).catch(e => console.log(e));

            const _roller = global.roller || {};
            const kayıtsızRolleri = Array.isArray(_roller.kayıtsızRolleri) ? _roller.kayıtsızRolleri : [];
            const kademeRolleri = KADEMELER.filter(k => systemcik[k.anahtar] && guild.roles.cache.has(systemcik[k.anahtar]));

            const uyeler = guild.members.cache.filter(x => x.user && !x.user.bot && x.joinedAt && Date.now() - x.joinedAt > GUN * 30 && !x.permissions.has(PermissionFlagsBits.Administrator) && !x.roles.cache.has(_roller.jailRolü) && !x.roles.cache.has(_roller.şüpheliRolü) && !x.roles.cache.has(_roller.yasaklıTagRolü) && !kayıtsızRolleri.some(rol => x.roles.cache.has(rol)));
            for (const uye of uyeler.values()) {
                const gecenGun = (Date.now() - uye.joinedAt) / GUN;
                const hedef = kademeRolleri.find(k => gecenGun > k.gun);
                for (const kademe of kademeRolleri) {
                    const rolID = systemcik[kademe.anahtar];
                    if (kademe === hedef && !uye.roles.cache.has(rolID)) await uye.roles.add(rolID).catch(() => { });
                    if (kademe !== hedef && uye.roles.cache.has(rolID)) await uye.roles.remove(rolID).catch(() => { });
                }
            }
        } catch (err) {
            console.error('[AylıkÜye] Kademeli rol güncellemesi başarısız:', err?.message || err);
        }
    }, null, true, 'Europe/Istanbul');
}
module.exports.config = {
    Event: "clientReady"
};
