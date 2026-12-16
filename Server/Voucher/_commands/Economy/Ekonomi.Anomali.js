const { Client, Message, PermissionFlagsBits } = require("discord.js");
const EconomyLog = require('../../../../Global/Databases/Schemas/Others/Economy.Transaction.Log');
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
    Isim: "ekonomianomali",
    Komut: ["ekonomianomali", "ekonomi-anomali", "economyanomaly"],
    Kullanim: ".ekonomianomali",
    Aciklama: "Son 30 günde tespit edilen anormal (olağan eşiğin üzerindeki) ekonomi işlemlerini listeler.",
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

        const flagged = await EconomyLog.find({ flagged: true }).sort({ date: -1 }).limit(15).lean();

        if (!flagged.length) {
            return message.reply({ embeds: [new genEmbed().setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Son 30 günde flaglenmiş bir ekonomi anomalisi bulunmuyor.`)] });
        }

        const lines = flagged.map((tx, i) => {
            const currency = tx.currencyType === 0 ? 'Altın' : 'Jeton';
            return `**${i + 1}.** <@${tx.userID}> — \`+${tx.amount}\` ${currency} (kaynak: \`${tx.source}\`) — <t:${Math.floor(new Date(tx.date).getTime() / 1000)}:R>`;
        }).join("\n");

        message.reply({
            embeds: [new genEmbed()
                .setDescription(`**${message.guild.emojiGöster(emojiler.staff)} Ekonomi Sızıntı/Anomali Raporu** (Son 30 gün, en yeni 15 kayıt)\n\n${lines}`)
                .setFooter(`Eşik: tek işlemde 250.000 ve üzeri "add" işlemleri otomatik flaglenir.`)]
        });
    }
};
