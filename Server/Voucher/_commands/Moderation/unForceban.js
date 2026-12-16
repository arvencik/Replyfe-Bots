const { Client, Message, EmbedBuilder, PermissionFlagsBits } = require("discord.js"); const { ChannelType } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Forcebans = require('../../../../Global/Databases/Schemas/Punitives.Forcebans');
const { genEmbed } = require('../../../../Global/Init/Embed');
const GUARD_SETTINGS = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
const sendLog = require('../../../../Global/Functions/Logger.Helper');
const ms = require('ms');
const getLimit = new Map();

function getGuardWindow(guardSettings, actionKey, fallback = "5m") {
    return guardSettings?.actionLimits?.[actionKey]?.time || fallback;
}
module.exports = {
    Isim: "kalkmazban-kaldır",
    Komut: ["arvenban-kaldır", "unforceban", "kalkmazbankaldır"],
    Kullanim: "kalkmazban-kaldır <@arven/ID>",
    Aciklama: "Belirlenen üyeyi sunucudan uzaklaştırır.",
    Kategori: "kurucu",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {

    },

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */

    onRequest: async function (client, message, args) {
        const botOwners = (global.sistem && global.sistem.OWNERS) || [];
        if (!botOwners.includes(message.member.id) && (!ayarlar.staff || !ayarlar.staff.includes(message.member.id))) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (ayarlar.banLimit && getLimit.get(message.member.id) >= ayarlar.banLimit) return message.reply({ content: cevaplar.bokyolu, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 7500));
        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
            } catch (err) { }
            if (!uye) {
                try {
                    uye = await client.getUser(args[0]);
                } catch (err) { }
            }
        }
        if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.author.id === uye.id) return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        await Punitives.findOne({ Member: uye.id, Type: "Kalkmaz Yasaklama", Active: true }).exec(async (err, res) => {
            if (res) {
                if (res.Staff !== message.author.id && !botOwners.includes(message.member.id) && !(ayarlar.staff && ayarlar.staff.includes(message.member.id))) return message.channel.send({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Bu ceza ${res.Staff ? message.guild.members.cache.get(res.Staff) ? `${message.guild.members.cache.get(res.Staff)} (\`${res.Staff}\`)` : `${res.Staff}` : `${res.Staff}`} Tarafından cezalandırılmış. **Bu Cezayı Açman Münkün Değil!**`).setFooter({ text: "yaptırım yapılan cezada yaptırımı yapan yetkili işlem uygulayabilir." })], allowedMentions: { parse: [] } }).then(x => {
                    message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                    setTimeout(() => {
                        x.delete()
                    }, 7500);
                });
            }
            if (res) await Punitives.updateOne({ No: res.No }, { $set: { "Active": false, Expried: Date.now(), Remover: message.member.id } }, { upsert: true })
            // Ayrıca aktif Underworld cezası varsa onu da kapat
            const underworldCezasi = await Punitives.findOne({ Member: uye.id, Type: "Underworld", Active: true });
            if (underworldCezasi) {
                underworldCezasi.Active = false;
                underworldCezasi.Expried = Date.now();
                underworldCezasi.Remover = message.member.id;
                await underworldCezasi.save();
            }
            await message.guild.members.unban(uye.id).catch(err => { });
            let unForcebanEmbed = new genEmbed().setDescription(`${uye} uyesinin sunucudaki ${res ? `\`#${res.No}\` ceza numaralı kalkmaz yasaklaması` : "kalkmaz yasaklaması"}, <t:${String(Date.now()).slice(0, 10)}:R> ${message.author} tarafından kaldırıldı.`);
            await Forcebans.deleteOne({ _id: uye.id })
            sendLog({ guildID: message.guild.id, channelName: "forceban-log", content: { embeds: [unForcebanEmbed] }, type: "embed" }).catch(() => { });
            await message.channel.send({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye} üyesinin ${res ? `(\`#${res.No}\`) ceza numaralı` : "sunucudaki"} kalkmaz yasaklaması kaldırıldı!`, allowedMentions: { parse: [] } });
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
        })
        if (ayarlar.banLimit && Number(ayarlar.banLimit)) {
            if (!message.member.permissions.has(PermissionFlagsBits.Administrator) && (!ayarlar.staff || !ayarlar.staff.includes(message.member.id)) && (!roller.kurucuRolleri || !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)))) {
                let guardSettings = await GUARD_SETTINGS.findOne({ guildID: message.guild.id });
                getLimit.set(`${message.member.id}`, (Number(getLimit.get(`${message.member.id}`) || 0)) + 1)
                const window = getGuardWindow(guardSettings, "ban", "5m");
                setTimeout(() => {
                    getLimit.set(`${message.member.id}`, (Number(getLimit.get(`${message.member.id}`) || 0)) - 1)
                }, ms(window))
            }
        }
    }
};

