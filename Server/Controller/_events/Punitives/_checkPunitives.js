const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Settings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const leftRoles = require('../../../../Global/Databases/Schemas/Users.Left.Roles');
const { genEmbed } = require('../../../../Global/Init/Embed');

const forceBans = require('../../../../Global/Databases/Schemas/Punitives.Forcebans');
const Mutes = require('../../../../Global/Databases/Schemas/Punitives.Mutes');
const voiceMutes = require('../../../../Global/Databases/Schemas/Punitives.Vmutes');
const Jails = require('../../../../Global/Databases/Schemas/Punitives.Jails');
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const { VK, DC, STREAM, ETKINLIK } = require('../../../../Global/Databases/Schemas/Punitives.Activitys');

/**
* @param {Client} client 
*/

module.exports = async () => {
    let _findServer = await Settings.findOne({ guildID: sistem.SERVER.ID })
    ayarlar = global.ayarlar = _findServer.Ayarlar
    roller = global.roller = _findServer.Ayarlar
    kanallar = global.kanallar = _findServer.Ayarlar

    // Ayarları her 30 saniyede bir güncelle (her ceza döngüsünde değil)
    setInterval(async () => {
        try {
            _findServer = await Settings.findOne({ guildID: sistem.SERVER.ID })
            if (_findServer) {
                ayarlar = global.ayarlar = _findServer.Ayarlar
                roller = global.roller = _findServer.Ayarlar
                kanallar = global.kanallar = _findServer.Ayarlar
            }
        } catch (e) { }
    }, 30000)

    // Ortak fonksiyon: süresi dolmuş cezaları işle
    async function processExpired(Model, rolField, removeAction) {
        let guild = client.guilds.cache.get(sistem.SERVER.ID)
        if (!guild) return
        // Sadece süresi dolmuş kayıtları çek
        let expired = await Model.find({ Duration: { $lte: Date.now(), $ne: null } })
        for (const ceza of expired) {
            let uye = guild.members.cache.get(ceza._id)
            await Model.deleteOne({ _id: ceza._id })
            if (await Punitives.findOne({ No: ceza.No })) {
                await Punitives.updateOne({ No: ceza.No }, { $set: { "Active": false, Expried: Date.now() } }, { upsert: true })
            }
            if (uye && removeAction) {
                await removeAction(uye, ceza).catch(() => { })
            }
        }
    }

    // Ortak fonksiyon: aktif cezası olup rolü olmayanları düzelt
    async function enforceRole(Model, getRoleId, enforceAction) {
        let guild = client.guilds.cache.get(sistem.SERVER.ID)
        if (!guild) return
        // Süresi dolmamış aktif cezaları çek
        let active = await Model.find({ $or: [{ Duration: { $gt: Date.now() } }, { Duration: null }] })
        for (const ceza of active) {
            let uye = guild.members.cache.get(ceza._id)
            if (uye) {
                await enforceAction(uye, ceza).catch(() => { })
            }
        }
    }

    // Jail - süresi dolmuşları işle (her 3 saniye)
    setInterval(async () => {
        try {
            await processExpired(Jails, 'jailRolü', async (uye, ceza) => {
                let User = await Users.findOne({ _id: ceza._id })
                
                // Eski rolleri kontrol et (jail öncesi roller)
                let oldRolesData = await leftRoles.findOne({ _id: ceza._id });
                
                // yasaklıTag kontrolü: eğer kullanıcı yasaklıTag'lıysa, unjail sonrası yasaklıTag rolünü koru
                if (User && User.YasakliTagOncekiRolleri && roller.yasaklıTagRolü) {
                    await uye.setRoles([roller.yasaklıTagRolü]).catch(() => {});
                    if (uye.manageable) await uye.setNickname("Yasaklı Tag").catch(() => {});
                } else if (oldRolesData && oldRolesData._roles && oldRolesData._roles.length > 0) {
                    // Eski rolleri varsa, onları geri ver (sadece mevcut olanları)
                    let mevcutRoller = oldRolesData._roles.filter(roleId => uye.guild.roles.cache.get(roleId));
                    if (mevcutRoller.length > 0) {
                        await uye.setRoles(mevcutRoller).catch(() => {});
                    } else {
                        // Hiçbir rol mevcut değilse kayıtsıza at
                        if (roller.kayıtsızRolleri) await uye.setRoles(roller.kayıtsızRolleri).catch(() => {});
                    }
                    // Eski roller verisini sil
                    await leftRoles.deleteOne({ _id: ceza._id }).catch(() => {});
                } else if (!ayarlar.taglıalım && User && User.Name && User.Names && User.Gender) {
                    uye.setNickname(`${ayarlar.type ? uye.user.username.includes(ayarlar.tag) ? ayarlar.tag + " " : (ayarlar.tagsiz ? ayarlar.tagsiz + " " : (ayarlar.tag || "")) : (!ayarlar.type && ayarlar.Tagsızsistem && ayarlar.tagsiz ? ayarlar.tagsiz + " " : "")}${User.Name}`)
                    if (User.Gender == "Erkek") uye.setRoles(roller.erkekRolleri)
                    if (User.Gender == "Kadın") uye.setRoles(roller.kadınRolleri)
                    if (User.Gender == "Kayıtsız") uye.setRoles(roller.kayıtsızRolleri)
                    if (uye.user.username.includes(ayarlar.tag)) uye.roles.add(roller.tagRolü).catch(err => { })
                } else {
                    if (roller.kayıtsızRolleri) uye.setRoles(roller.kayıtsızRolleri).catch(err => { })
                    if (uye && uye.manageable && ayarlar.type && ayarlar.isimyas) await uye.setNickname(`${uye.user.username.includes(ayarlar.tag) ? ayarlar.tag : (ayarlar.tagsiz ? ayarlar.tagsiz : (ayarlar.tag || ""))} İsim | Yaş`)
                    if (uye && uye.manageable && !ayarlar.type && ayarlar.isimyas && !ayarlar.Tagsızsistem) await uye.setNickname(`İsim | Yaş`)
                    if (uye && uye.manageable && !ayarlar.type && ayarlar.isimyas && ayarlar.Tagsızsistem) await uye.setNickname(`${ayarlar.tagsiz} İsim | Yaş`)
                    if (uye && uye.manageable && !ayarlar.type && !ayarlar.isimyas && !ayarlar.Tagsızsistem) await uye.setNickname(`Kayıtsız`)
                    if (uye && uye.manageable && !ayarlar.type && !ayarlar.isimyas && ayarlar.Tagsızsistem) await uye.setNickname(`${ayarlar.tagsiz} Kayıtsız`)
                    if (uye && uye.manageable && ayarlar.type && !ayarlar.isimyas) await uye.setNickname(`${uye.user.username.includes(ayarlar.tag) ? ayarlar.tag : (ayarlar.tagsiz ? ayarlar.tagsiz : (ayarlar.tag || ""))} Kayıtsız`)
                }
            })
        } catch (e) { }
    }, 3000)

    // Jail - rolü olmayanları düzelt (her 15 saniye)
    setInterval(async () => {
        try {
            await enforceRole(Jails, 'jailRolü', async (uye) => {
                if (!uye.roles.cache.get(roller.jailRolü)) await uye.setRoles(roller.jailRolü)
            })
        } catch (e) { }
    }, 15000)

    // Mute - süresi dolmuşları işle (her 5 saniye)
    setInterval(async () => {
        try {
            await processExpired(Mutes, 'muteRolü', async (uye) => {
                if (roller.muteRolü) await uye.roles.remove(roller.muteRolü).catch(() => { })
            })
        } catch (e) { }
    }, 5000)

    // Mute - rolü olmayanları düzelt (her 15 saniye)
    setInterval(async () => {
        try {
            await enforceRole(Mutes, 'muteRolü', async (uye) => {
                if (!uye.roles.cache.get(roller.muteRolü)) await uye.roles.add(roller.muteRolü).catch(() => { })
            })
        } catch (e) { }
    }, 15000)

    // Voice Mute - süresi dolmuşları işle (her 7.5 saniye)
    setInterval(async () => {
        try {
            await processExpired(voiceMutes, null, async (uye) => {
                if (uye.voice.channel) await uye.voice.setMute(false).catch(() => { })
            })
        } catch (e) { }
    }, 7500)

    // Voice Mute - aktif olanları uygula (her 15 saniye)
    setInterval(async () => {
        try {
            await enforceRole(voiceMutes, null, async (uye) => {
                if (uye.voice.channel) {
                    if (ayarlar && ayarlar.sorunCozmeKategorisi && uye.voice.channel.parentId == ayarlar.sorunCozmeKategorisi) return;
                    await uye.voice.setMute(true).catch(() => { })
                }
            })
        } catch (e) { }
    }, 15000)

    // VK Ceza (her 30 saniye)
    setInterval(async () => {
        try {
            await processExpired(VK, 'vkCezalıRolü', async (uye) => {
                if (roller.vkCezalıRolü) await uye.roles.remove(roller.vkCezalıRolü).catch(() => { })
            })
            await enforceRole(VK, 'vkCezalıRolü', async (uye) => {
                if (!uye.roles.cache.get(roller.vkCezalıRolü)) await uye.roles.add(roller.vkCezalıRolü).catch(() => { })
            })
        } catch (e) { }
    }, 30000)

    // Stream Ceza (her 25 saniye)
    setInterval(async () => {
        try {
            await processExpired(STREAM, 'streamerCezalıRolü', async (uye) => {
                if (roller.streamerCezalıRolü) await uye.roles.remove(roller.streamerCezalıRolü).catch(() => { })
            })
            await enforceRole(STREAM, 'streamerCezalıRolü', async (uye) => {
                if (!uye.roles.cache.get(roller.streamerCezalıRolü)) await uye.roles.add(roller.streamerCezalıRolü).catch(() => { })
            })
        } catch (e) { }
    }, 25000)

    // DC Ceza (her 45 saniye)
    setInterval(async () => {
        try {
            await processExpired(DC, 'dcCezalıRolü', async (uye) => {
                if (roller.dcCezalıRolü) await uye.roles.remove(roller.dcCezalıRolü).catch(() => { })
            })
            await enforceRole(DC, 'dcCezalıRolü', async (uye) => {
                if (!uye.roles.cache.get(roller.dcCezalıRolü)) await uye.roles.add(roller.dcCezalıRolü).catch(() => { })
            })
        } catch (e) { }
    }, 45000)

    // Etkinlik Ceza (her 60 saniye)
    setInterval(async () => {
        try {
            await processExpired(ETKINLIK, 'etkinlikCezalıRolü', async (uye) => {
                if (roller.etkinlikCezalıRolü) await uye.roles.remove(roller.etkinlikCezalıRolü).catch(() => { })
            })
            await enforceRole(ETKINLIK, 'etkinlikCezalıRolü', async (uye) => {
                if (!uye.roles.cache.get(roller.etkinlikCezalıRolü)) await uye.roles.add(roller.etkinlikCezalıRolü).catch(() => { })
            })
        } catch (e) { }
    }, 60000)
}

module.exports.config = {
    Event: "clientReady"
};

