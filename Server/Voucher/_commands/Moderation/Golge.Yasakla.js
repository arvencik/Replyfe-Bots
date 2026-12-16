const { Client, Message, PermissionFlagsBits } = require("discord.js");
const Shadowban = require('../../../../Global/Databases/Schemas/Others/Shadowban');

function hasRole(member, roleArray) {
    return roleArray && Array.isArray(roleArray) && roleArray.some(role => member.roles.cache.has(role));
}

module.exports = {
    Isim: "shadowban",
    Komut: ["shadowban", "gölgeyasakla", "golgeyasakla"],
    Kullanim: "shadowban <@arven/ID> <sebep>",
    Aciklama: "Belirlenen üyeyi gölge yasaklar: mesajları sadece kendisine görünür, diğer üyelere hiç ulaşmaz.",
    Kategori: "yönetim",
    Extend: true,

    onLoad: function (client) { },

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String>} args
    */
    onRequest: async function (client, message, args) {
        if (!roller || (!hasRole(message.member, roller.Yetkiler) && !hasRole(message.member, roller.kurucuRolleri) && !message.member.permissions.has(PermissionFlagsBits.Administrator))) {
            return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try { uye = await message.guild.members.fetch(args[0]).catch(() => null); } catch (err) { }
        }
        if (!uye) return message.reply(cevaplar.üye).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        if (message.author.id === uye.id) return message.reply(cevaplar.kendi).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        if (message.member.roles.highest.position <= uye.roles.highest.position) return message.reply(cevaplar.yetkiust).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));

        const sebep = args.slice(1).join(" ") || "Sebep belirtilmedi.";

        await Shadowban.updateOne(
            { _id: uye.id },
            { $set: { guildID: message.guild.id, staffID: message.member.id, reason: sebep, date: new Date() } },
            { upsert: true }
        );

        message.reply(`${message.guild.emojiGöster(emojiler.Onay)} ${uye} isimli üye gölge yasaklandı. Mesajları artık sadece kendisine görünecek. (Sebep: \`${sebep}\`)\n> Not: Guard sürecinde bellek önbelleği kullanıldığı için etkinin başlaması **en fazla 60 saniye** sürebilir.`).catch(() => { });
    }
};
