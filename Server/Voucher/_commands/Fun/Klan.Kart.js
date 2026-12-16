const { Client, Message, AttachmentBuilder } = require("discord.js");
const Clan = require('../../../../Global/Databases/Schemas/Others/Clan');
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats');
const tm = require('../../../../Global/Plugins/Stats/Time.Manager');
const { drawClanCard } = require('./Helpers/CoupleClanCanvas');

function sumMapDays(mapObj, currentDay, daysLimit) {
    let total = 0;
    if (!mapObj) return 0;
    for (let i = 0; i < daysLimit; i++) {
        const dayData = mapObj[String(currentDay - i)];
        if (dayData && typeof dayData === "object") {
            Object.values(dayData).forEach(v => { total += Number(v) || 0; });
        }
    }
    return total;
}

module.exports = {
    Isim: "klankarti",
    Komut: ["klankartı", "klan-kart", "clancard"],
    Kullanim: "klankartı [klan tag/isim]",
    Aciklama: "Bir klanın bilgilerini görsel bir kart olarak gösterir.",
    Kategori: "fun",
    Extend: true,

    onLoad: function (client) { },

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String>} args
    */
    onRequest: async function (client, message, args) {
        const guildID = message.guild.id;
        let clan;

        if (args[0]) {
            const query = args.join(" ").trim();
            clan = await Clan.findOne({ guildID, $or: [{ tag: query.toUpperCase() }, { name: new RegExp(`^${query}$`, 'i') }] }).lean();
        } else {
            clan = await Clan.findOne({ guildID, members: message.member.id }).lean();
        }

        if (!clan) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Klan bulunamadı!` }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));

        const owner = await message.guild.members.fetch(clan.ownerID).catch(() => null);
        if (!owner) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Klan lideri sunucuda bulunamadı!` }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000));

        const day = await tm.getDay(guildID);
        const statsRows = await Stats.find({ guildID, userID: { $in: clan.members } }).lean();

        const topMembers = statsRows
            .map(row => {
                const msg = sumMapDays(row.allMessage, day, 30);
                const voiceMin = Math.round(sumMapDays(row.allVoice, day, 30) / 60000);
                const member = message.guild.members.cache.get(row.userID);
                return {
                    id: row.userID,
                    name: member ? member.displayName : row.userID,
                    score: msg + voiceMin,
                    valueText: `${msg} msj · ${voiceMin} dk`,
                };
            })
            .filter(x => x.score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 5);

        try {
            const buffer = await drawClanCard({ guild: message.guild, clan, owner, topMembers });
            await message.reply({ files: [new AttachmentBuilder(buffer, { name: "klan-karti.png" })], allowedMentions: { parse: [] } });
        } catch (err) {
            console.error('[KLAN_KART] Hata:', err?.message || err);
            message.reply(`${cevaplar.prefix} Kart oluşturulurken bir hata oluştu.`).catch(() => { });
        }
    }
};
