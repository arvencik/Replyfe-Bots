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
            // Staff veya bot owner değilse, rolü geri ver ve mesaj gönder
            let guild = member.guild
            if (!guild) return;
            await member.roles.add(role.id, "Sağ-tık yetki çekildiğinden dolayı tekrar verildi.").catch(err => { })
            let added = guild.members.cache.get(entry.executor.id)
            if (added) added.send({
                content: `Yetki vermek istediğin ${member} isimli üyeye Sağ-tık ile yetki alamazsın.
Almak istediğin **@${role.name}** rolü sadece komut üzerinden verilmeye ve alınmaya açıktır.
Lütfen websitesi veya komut üzerinden tekrardan verebilir veya da alabilirsiniz. ${guild.emojiGöster(emojiler.Iptal)}`
            }).catch(err => { })
            return; // İşlemi durdur
        }
    } else {
        let görevGetir = await Tasks.findOne({ roleID: role.id }) || await Tasks.findOne({ roleID: role.id })
        let KullaniciData = await Users.findOne({ _id: member.id })
        let yetkiliBilgisi = await Upstaffs.findOne({ _id: member.id })
        if (görevGetir && yetkiliBilgisi) {
            await Upstaffs.deleteOne({ _id: member.id });
            await Users.updateOne({ _id: member.id }, { $set: { "Staff": false } }, { upsert: true })
            await Users.updateOne({ _id: member.id }, {
                $push: {
                    "StaffLogs": {
                        Date: Date.now(),
                        Process: "ÇEKİLDİ",
                        Role: member.roles.hoist ? member.roles.hoist.id : roller.başlangıçYetki,
                        Author: entry.executor.id
                    }
                }
            }, { upsert: true })
        }
        await Users.updateOne({ _id: member.id }, { $push: { "Roles": { rol: role.id, mod: entry.executor.id, tarih: Date.now(), state: "Kaldırma" } } }, { upsert: true })

        // Yetkiyi bırakınca isim ve yaşını düzelt
        if (KullaniciData && KullaniciData.Name && KullaniciData.Names && KullaniciData.Gender) {
            let kanalcik = member.guild.channels.cache.get(kanallar.chatKanalı);
            if (kanalcik) kanalcik.send({ embeds: [new genEmbed().setColor("#df2f8f").setDescription(`${member} üyesinin yetkisi alındığından dolayı isim ve yaşı düzeltildi.`)] }).catch(err => { });

            if (member && member.manageable) {
                await member.setNickname(`${ayarlar.type ? member.user.username.includes(ayarlar.tag) ? ayarlar.tag + " " : (ayarlar.tagsiz ? ayarlar.tagsiz + " " : (ayarlar.tag || "")) : (!ayarlar.type && ayarlar.Tagsızsistem && ayarlar.tagsiz ? ayarlar.tagsiz + " " : "")}${KullaniciData.Name}`).catch(err => { });
            }
        }

        let rolAlEmbed = new genEmbed().setDescription(`${member} isimli üyeden <t:${String(Date.now()).slice(0, 10)}:R> ${entry.executor} tarafından ${role} adlı rol geri alındı.`);
        sendLog({ guildID: member.guild.id, channelName: "rol-al-log", content: { embeds: [rolAlEmbed] }, type: "embed" }).catch(() => {});
    }
}

module.exports.config = {
    Event: "guildMemberRoleRemove"
}