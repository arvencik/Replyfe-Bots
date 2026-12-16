const { Client, Message, PermissionFlagsBits } = require("discord.js");
const EconomyLog = require('../../../../Global/Databases/Schemas/Others/Economy.Transaction.Log');
const { genEmbed } = require("../../../../Global/Init/Embed");

const TRACKED_GAMES = { slots: "🎰 Slot Makinesi", blackjack: "🃏 Blackjack" };

module.exports = {
    Isim: "oyunrtp",
    Komut: ["rtp", "oyunrtp", "gamertp"],
    Kullanim: ".rtp",
    Aciklama: "Slot ve Blackjack oyunlarının gerçek RTP (ödeme) oranını gösterir (son 30 gün).",
    Kategori: "owner",
    Extend: false,

    onLoad: function () { },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const botOwners = [String(message.guild.ownerId), ...((global.sistem?.OWNERS || []).map(String))];
        const isStaff = botOwners.includes(message.member.id) || message.member.permissions.has(PermissionFlagsBits.Administrator);
        if (!isStaff) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));

        const sources = Object.keys(TRACKED_GAMES);
        const agg = await EconomyLog.aggregate([
            { $match: { source: { $in: sources }, currencyType: 1 } },
            { $group: { _id: { source: "$source", process: "$process" }, total: { $sum: "$amount" }, count: { $sum: 1 } } }
        ]).catch(() => []);

        const lines = sources.map(src => {
            const wagered = agg.find(a => a._id.source === src && a._id.process === 'remove')?.total || 0;
            const paid = agg.find(a => a._id.source === src && a._id.process === 'add')?.total || 0;
            const rounds = agg.find(a => a._id.source === src && a._id.process === 'remove')?.count || 0;
            const rtp = wagered > 0 ? ((paid / wagered) * 100).toFixed(1) : "—";
            const flag = wagered > 0 && paid > wagered ? " ⚠️ *Ödeme > Bahis (incelenmeli)*" : "";
            return `**${TRACKED_GAMES[src]}**\n${message.guild.emojiGöster(emojiler.AsagiList)} Toplam Bahis: \`${wagered}\`  ${message.guild.emojiGöster(emojiler.AsagiList)} Toplam Ödeme: \`${paid}\`  ${message.guild.emojiGöster(emojiler.AsagiList)} Tur Sayısı: \`${rounds}\`\n${message.guild.emojiGöster(emojiler.AsagiList)} **RTP: %${rtp}**${flag}`;
        }).join("\n\n");

        message.reply({
            embeds: [new genEmbed()
                .setDescription(`**${message.guild.emojiGöster(emojiler.staff)} Oyun RTP Raporu** (Son 30 gün — kayıtlar 30 günde otomatik silinir)\n\n${lines}`)
                .setFooter(`RTP = Toplam Ödeme / Toplam Bahis. %100'ün üzerinde uzun süre kalması ekonomi sızıntısına işaret edebilir.`)]
        });
    }
};
