const { Client, Message, PermissionFlagsBits } = require("discord.js");
const Shadowban = require('../../../../Global/Databases/Schemas/Others/Shadowban');

function hasRole(member, roleArray) {
    return roleArray && Array.isArray(roleArray) && roleArray.some(role => member.roles.cache.has(role));
}

module.exports = {
    Isim: "unshadowban",
    Komut: ["unshadowban", "gölgeyasakkaldır", "golgeyasakkaldir"],
    Kullanim: "unshadowban <@arven/ID>",
    Aciklama: "Belirlenen üyenin gölge yasağını kaldırır.",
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

        const res = await Shadowban.deleteOne({ _id: uye.id });
        if (res.deletedCount === 0) {
            return message.reply(`${message.guild.emojiGöster(emojiler.Iptal)} ${uye} isimli üye zaten gölge yasaklı değil.`).catch(() => { });
        }

        message.reply(`${message.guild.emojiGöster(emojiler.Onay)} ${uye} isimli üyenin gölge yasağı kaldırıldı.\n> Not: Etkinin sona ermesi **en fazla 60 saniye** sürebilir.`).catch(() => { });
    }
};
