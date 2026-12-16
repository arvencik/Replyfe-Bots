const { AuditLogEvent } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require('../../../../Global/Init/Embed');
const sendLog = require('../../../../Global/Functions/Logger.Helper');
let _staffs
const Upstaffs = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs')
const Tasks = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Tasks')
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const sistem = require('../../../../Global/Settings/_system.json');
module.exports = async (member, role) => {
    var reload = require('require-reload')(require);
    _staffs = reload('../../../../Global/Plugins/Staff/Sources/_settings.js');
    const entry = await member.guild.fetchAuditLogs({ type: AuditLogEvent.MemberRoleUpdate }).then(audit => audit.entries.first());
    if (!entry || !entry.executor || entry.executor.bot || entry.createdTimestamp < (Date.now() - 5000)) {
        return;
    }
    let yapan = member.guild.members.cache.get(entry.executor.id)
    if (!yapan) {
        return;
    }
    let Database = await GUILD_SETTINGS.findOne({ guildID: member.guild.id })
    roller = Database.Ayarlar
    ayarlar = Database.Ayarlar
    if (_staffs.staffs.some(x => role.id == x.rol) && roller.altilkyetki != role.id && roller.başlangıçYetki != role.id) {
        // Staff veya bot owner kontrolü
        const botOwners = [...(sistem.OWNERS || [])].filter(Boolean);
        const isBotOwner = botOwners.includes(entry.executor.id);
        const isStaff = ayarlar.staff && ayarlar.staff.includes(entry.executor.id);

        // Eğer staff veya bot owner ise, işleme izin ver (hiçbir şey yapma)
        if (isBotOwner || isStaff) {
            // Normal işlem devam edebilir, burada return etme
            // else bloğuna geçecek ve normal işlem yapılacak
        } else {
            // Staff veya bot owner değilse, rolü geri çek ve mesaj gönder
            let guild = member.guild
            if (!guild) return;
            await member.roles.remove(role.id, "Sağ-tık yetki verildiğinden dolayı çekildi.").catch(err => { })
            let added = guild.members.cache.get(entry.executor.id)
            if (added) added.send({
                content: `Yetki vermek istediğin ${member} isimli üyeye Sağ-tık ile yetki veremezsin.
Almak istediğin **@${role.name}** rolü sadece komut üzerinden verilmeye ve alınmaya açıktır.
Lütfen websitesi veya komut üzerinden tekrardan verebilir veya da alabilirsiniz. ${guild.emojiGöster(emojiler.Iptal)}`
            }).catch(err => { })
            return; // İşlemi durdur
        }
    } else {
        let görevGetir = await Tasks.findOne({ roleID: role.id }) || await Tasks.findOne({ roleID: role.id })
        let KullaniciData = await Users.findOne({ _id: member.id })
        let yetkiliBilgisi = await Upstaffs.findOne({ _id: member.id })
        if (görevGetir && !yetkiliBilgisi) {
            // Herkes normal yetkili olarak işaretlenir (puanla yükselme için)
            await Upstaffs.updateOne({ _id: member.id }, { $set: { "staffNo": 1, "staffExNo": 0, "Point": 0, "ToplamPuan": 0, "Baslama": Date.now(), "Yönetim": false, "Responsibilitys": {}, "Mission": { Tagged: 0, Register: 0, Invite: 0, Staff: 0, Sorumluluk: 0, CompletedSorumluluk: false, completedMission: 0, CompletedStaff: false, CompletedInvite: false, CompletedAllVoice: false, CompletedPublicVoice: false, CompletedTagged: false, CompletedRegister: false } } }, { upsert: true });
            await Users.updateOne({ _id: member.id }, { $set: { "Staff": true, "StaffGiveAdmin": entry.executor.id } }, { upsert: true })
            await Users.updateOne({ _id: member.id }, {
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
            await Upstaffs.updateOne({ _id: member.id }, { $set: { "Rolde": Date.now() } }, { upsert: true })
            await Users.updateOne({ _id: member.id }, {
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
            await member.roles.remove(role.id, "Verilmek istenilen rol yasaklı roller içinde barındırdığından dolayı kaldırıldı.").catch(err => { })
            return;
        }
        await Users.updateOne({ _id: member.id }, { $push: { "Roles": { rol: role.id, mod: entry.executor.id, tarih: Date.now(), state: "Ekleme" } } }, { upsert: true })
        let rolVerEmbed = new genEmbed().setDescription(`${yapan} (${yapan.id}) tarafından ${member} (${member.id}) kullanıcısına <@&${role.id}> (${role.name}) rolü verildi.`);
        sendLog({ guildID: member.guild.id, channelName: "rol-ver-log", content: { embeds: [rolVerEmbed] }, type: "embed" }).catch(() => {});
    }
}

module.exports.config = {
    Event: "guildMemberRoleAdd"
}