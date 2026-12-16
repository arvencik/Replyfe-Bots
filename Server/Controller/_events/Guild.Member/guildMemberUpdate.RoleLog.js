const { AuditLogEvent } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require('../../../../Global/Init/Embed');
const sendLog = require('../../../../Global/Functions/Logger.Helper');
let _staffs
const Upstaffs = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs')
const Tasks = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Tasks')
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const sistem = require('../../../../Global/Settings/_system.json');

module.exports = async (oldMember, newMember) => {
    // Rol değişikliği kontrolü
    if (oldMember.roles.cache.size === newMember.roles.cache.size) {
        return; // Rol değişikliği yok
    }

    // Eklenen roller
    const addedRoles = newMember.roles.cache.filter(role => !oldMember.roles.cache.has(role.id));
    // Kaldırılan roller
    const removedRoles = oldMember.roles.cache.filter(role => !newMember.roles.cache.has(role.id));

    if (addedRoles.size === 0 && removedRoles.size === 0) return;

    var reload = require('require-reload')(require);
    _staffs = reload('../../../../Global/Plugins/Staff/Sources/_settings.js');

    const entry = await newMember.guild.fetchAuditLogs({ type: AuditLogEvent.MemberRoleUpdate }).then(audit => audit.entries.first());

    if (!entry || !entry.executor || entry.executor.bot || entry.createdTimestamp < (Date.now() - 5000)) {
        return;
    }

    let Database = await GUILD_SETTINGS.findOne({ guildID: newMember.guild.id })
    if (!Database || !Database.Ayarlar) {
        return;
    }

    roller = Database.Ayarlar
    ayarlar = Database.Ayarlar

    // Eklenen roller için log
    for (const [roleId, role] of addedRoles) {
        if (_staffs.staffs.some(x => role.id == x.rol) && roller.altilkyetki != role.id && roller.başlangıçYetki != role.id) {
            // Staff veya bot owner kontrolü
            const botOwners = [...(sistem.OWNERS || [])].filter(Boolean);
            const isBotOwner = botOwners.includes(entry.executor.id);
            const isStaff = ayarlar.staff && ayarlar.staff.includes(entry.executor.id);

            // Eğer staff veya bot owner değilse, rolü geri çek ve mesaj gönder
            if (!isBotOwner && !isStaff) {
                let guild = newMember.guild
                if (!guild) return;
                await newMember.roles.remove(role.id, "Sağ-tık yetki verildiğinden dolayı çekildi.").catch(err => { })
                let added = guild.members.cache.get(entry.executor.id)
                if (added) added.send({
                    content: `Yetki vermek istediğin ${newMember} isimli üyeye Sağ-tık ile yetki veremezsin.
Almak istediğin **@${role.name}** rolü sadece komut üzerinden verilmeye ve alınmaya açıktır.
Lütfen websitesi veya komut üzerinden tekrardan verebilir veya da alabilirsiniz. ${guild.emojiGöster(emojiler.Iptal)}`
                }).catch(err => { })
                continue;
            }
            // Eğer staff veya bot owner ise, normal işlem devam edecek (continue yok)
        }

        let görevGetir = await Tasks.findOne({ roleID: role.id }) || await Tasks.findOne({ roleID: role.id })
        let KullaniciData = await Users.findOne({ _id: newMember.id })
        let yetkiliBilgisi = await Upstaffs.findOne({ _id: newMember.id })

        if (görevGetir && !yetkiliBilgisi) {
            await Upstaffs.updateOne({ _id: newMember.id }, { $set: { "staffNo": 1, "staffExNo": 0, "Point": 0, "ToplamPuan": 0, "Baslama": Date.now(), "Yönetim": false } }, { upsert: true });
            await Users.updateOne({ _id: newMember.id }, { $set: { "Staff": true, "StaffGiveAdmin": entry.executor.id } }, { upsert: true })
            await Users.updateOne({ _id: newMember.id }, {
                $push: {
                    "StaffLogs": {
                        Date: Date.now(),
                        Process: "BAŞLATILMA",
                        Role: role.id,
                        Author: entry.executor.id
                    }
                }
            }, { upsert: true })
        }

        if (görevGetir && KullaniciData && yetkiliBilgisi && yetkiliBilgisi.Yönetim && KullaniciData.Staff && KullaniciData.StaffGiveAdmin) {
            await Upstaffs.updateOne({ _id: newMember.id }, { $set: { "Rolde": Date.now() } }, { upsert: true })
            await Users.updateOne({ _id: newMember.id }, {
                $push: {
                    "StaffLogs": {
                        Date: Date.now(),
                        Process: "GÜNCELLEME",
                        Role: role.id,
                        Author: entry.executor.id
                    }
                }
            }, { upsert: true })
        }

        if (roller && roller.yasaklıRoller && entry && entry.executor && roller.yasaklıRoller.some(x => role.id == x) && !ayarlar.staff.includes(entry.executor.id)) {
            await newMember.roles.remove(role.id, "Verilmek istenilen rol yasaklı roller içinde barındırdığından dolayı kaldırıldı.").catch(err => { })
            continue;
        }

        await Users.updateOne({ _id: newMember.id }, { $push: { "Roles": { rol: role.id, mod: entry.executor.id, tarih: Date.now(), state: "Ekleme" } } }, { upsert: true })

        const rolVerEmbed = new genEmbed().setDescription(`${newMember} isimli üyeye <t:${String(Date.now()).slice(0, 10)}:R> ${entry.executor} tarafından ${role} adlı rol verildi.`);
        sendLog({ guildID: newMember.guild.id, channelName: "rol-ver-log", content: { embeds: [rolVerEmbed] }, type: "embed" }).catch(() => {});
    }

    // Kaldırılan roller için log
    for (const [roleId, role] of removedRoles) {
        if (_staffs.staffs.some(x => role.id == x.rol) && roller.altilkyetki != role.id && roller.başlangıçYetki != role.id) {
            // Staff veya bot owner kontrolü
            const botOwners = [...(sistem.OWNERS || [])].filter(Boolean);
            const isBotOwner = botOwners.includes(entry.executor.id);
            const isStaff = ayarlar.staff && ayarlar.staff.includes(entry.executor.id);

            // Eğer staff veya bot owner değilse, rolü geri ver ve mesaj gönder
            if (!isBotOwner && !isStaff) {
                let guild = newMember.guild
                if (!guild) return;
                await newMember.roles.add(role.id, "Sağ-tık yetki çekildiğinden dolayı tekrar verildi.").catch(err => { })
                let added = guild.members.cache.get(entry.executor.id)
                if (added) added.send({
                    content: `Yetki vermek istediğin ${newMember} isimli üyeye Sağ-tık ile yetki alamazsın.
Almak istediğin **@${role.name}** rolü sadece komut üzerinden verilmeye ve alınmaya açıktır.
Lütfen websitesi veya komut üzerinden tekrardan verebilir veya da alabilirsiniz. ${guild.emojiGöster(emojiler.Iptal)}`
                }).catch(err => { })
                continue;
            }
            // Eğer staff veya bot owner ise, normal işlem devam edecek (continue yok)
        }

        let görevGetir = await Tasks.findOne({ roleID: role.id }) || await Tasks.findOne({ roleID: role.id })
        let KullaniciData = await Users.findOne({ _id: newMember.id })
        let yetkiliBilgisi = await Upstaffs.findOne({ _id: newMember.id })

        if (görevGetir && yetkiliBilgisi) {
            await Upstaffs.deleteOne({ _id: newMember.id });
            await Users.updateOne({ _id: newMember.id }, { $set: { "Staff": false } }, { upsert: true })
            await Users.updateOne({ _id: newMember.id }, {
                $push: {
                    "StaffLogs": {
                        Date: Date.now(),
                        Process: "ÇEKİLDİ",
                        Role: newMember.roles.hoist ? newMember.roles.hoist.id : roller.başlangıçYetki,
                        Author: entry.executor.id
                    }
                }
            }, { upsert: true })
        }

        await Users.updateOne({ _id: newMember.id }, { $push: { "Roles": { rol: role.id, mod: entry.executor.id, tarih: Date.now(), state: "Kaldırma" } } }, { upsert: true })

        const rolAlEmbed = new genEmbed().setDescription(`${newMember} isimli üyeden <t:${String(Date.now()).slice(0, 10)}:R> ${entry.executor} tarafından ${role} adlı rol geri alındı.`);
        sendLog({ guildID: newMember.guild.id, channelName: "rol-al-log", content: { embeds: [rolAlEmbed] }, type: "embed" }).catch(() => {});
    }
}

module.exports.config = {
    Event: "guildMemberUpdate"
}

