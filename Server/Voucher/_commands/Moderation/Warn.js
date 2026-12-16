const { Client, Message, EmbedBuilder, PermissionFlagsBits } = require("discord.js"); const { ChannelType } = require("discord.js");
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');

// Helper function to safely check if member has any role from an array
function hasRole(member, roleArray) {
    return roleArray && Array.isArray(roleArray) && roleArray.some(role => member.roles.cache.has(role));
}

module.exports = {
    Isim: "uyarı",
    Komut: ["warn"],
    Kullanim: "warn <@arven/ID>",
    Aciklama: "Belirlenen üyeyi ceza şeklinde uyarır ve cezalarına işler.",
    Kategori: "yönetim",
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
        if (!roller || (!hasRole(message.member, roller.warnHammer) && !hasRole(message.member, roller.kurucuRolleri) && !message.member.permissions.has(PermissionFlagsBits.Administrator))) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
            } catch (err) { }
        }
        if (!uye) return message.reply(cevaplar.üye).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.author.id === uye.id) return message.reply(cevaplar.kendi).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.member.roles.highest.position <= uye.roles.highest.position) return message.reply(cevaplar.yetkiust).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let sebep = args.splice(1).join(" ");
        if (!sebep) return message.reply(cevaplar.sebep).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let lastWarn = await Punitives.find({ Member: uye.id, Type: "Uyarılma" })
        let checkRoles = [
            ...(roller.Yetkiler || []),
            ...(roller.jailHammer || []),
            ...(roller.üstYönetimRolleri || []),
            ...(roller.yönetimRolleri || []),
            ...(roller.altYönetimRolleri || []),
            ...(roller.kurucuRolleri || [])
        ]
        if (!checkRoles.some(x => uye.roles.cache.has(x)) && !uye.permissions.has(PermissionFlagsBits.Administrator) && lastWarn.length >= 3) {
            if (hasRole(message.member, roller.jailHammer) || hasRole(message.member, roller.üstYönetimRolleri) || hasRole(message.member, roller.altYönetimRolleri) || hasRole(message.member, roller.kurucuRolleri) || hasRole(message.member, roller.yönetimRolleri) || message.member.permissions.has(PermissionFlagsBits.Administrator)) {
                if (Number(ayarlar.jailLimit) && client.fetchJailLimit.get(message.member.id) >= ayarlar.jailLimit) return await uye.addPunitives(6, message.member, sebep, message), message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
                uye.dangerRegistrant()
                return uye.addPunitives(3, message.member, "Gereğinden fazla uyarı cezası bulunmak!" + ` (${sebep})`, message)
            }
        }
        await uye.addPunitives(6, message.member, sebep, message)
        message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)

    }
};


