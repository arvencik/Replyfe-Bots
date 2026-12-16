const { Client, Message, AttachmentBuilder } = require("discord.js");
const Marriage = require('../../../../Global/Databases/Schemas/Others/Marriage');
const { drawMarriageCard } = require('./Helpers/CoupleClanCanvas');

module.exports = {
    Isim: "evlilikkarti",
    Komut: ["evlilikkartı", "evlilik-kart", "marriagecard"],
    Kullanim: "evlilikkartı [@arven]",
    Aciklama: "Evlilik bilgilerini görsel bir kart olarak gösterir.",
    Kategori: "fun",
    Extend: true,

    onLoad: function (client) { },

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String>} args
    */
    onRequest: async function (client, message, args) {
        let target = message.mentions.members.first() || message.guild.members.cache.get(args[0]) || message.member;

        const marriage = await Marriage.findOne({
            $or: [{ userID: target.id }, { partnerID: target.id }],
            guildID: message.guild.id
        }).lean();

        if (!marriage) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} ${target.displayName} evli değil!` }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));

        const partnerId = marriage.userID === target.id ? marriage.partnerID : marriage.userID;
        const partner = await message.guild.members.fetch(partnerId).catch(() => null);
        if (!partner) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Eş sunucuda bulunamadı!` }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));

        try {
            const buffer = await drawMarriageCard({
                guild: message.guild,
                memberA: target,
                memberB: partner,
                marriedAt: marriage.marriedAt,
                loveLevel: marriage.loveLevel,
                ringItemName: marriage.ringItemName,
            });
            await message.reply({ files: [new AttachmentBuilder(buffer, { name: "evlilik-karti.png" })], allowedMentions: { parse: [] } });
        } catch (err) {
            console.error('[EVLILIK_KART] Hata:', err?.message || err);
            message.reply(`${cevaplar.prefix} Kart oluşturulurken bir hata oluştu.`).catch(() => { });
        }
    }
};
