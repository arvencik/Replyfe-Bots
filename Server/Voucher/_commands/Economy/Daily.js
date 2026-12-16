const { Client, Message, EmbedBuilder } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Coins = require('../../../../Global/Databases/Schemas/Client.Users');

module.exports = {
    Isim: "günlük",
    Komut: ["günlükcoin", "maaş", "daily"],
    Kullanim: "günlük",
    Aciklama: "24 Saatte bir belirli bir coin ödülü alırsınız.",
    Kategori: "eco",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {

    },

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String|Number>} args
    * @returns {Promise<void>}
    */

    onRequest: async function (client, message, args) {
        let embed = new genEmbed()
        let uye = message.guild.members.cache.get(message.member.id);
        let Hesap = await Coins.findById({ _id: uye.id })
        if (Hesap && Hesap.Daily) {
            let yeniGün = Hesap.Daily + (1 * 24 * 60 * 60 * 1000);
            if (Date.now() < yeniGün) {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Tekrardan günlük ödül alabilmen için **${kalanzaman(yeniGün)}** beklemen gerekiyor.`, allowedMentions: { parse: [] } }).then(x => {
                    setTimeout(() => { x.delete() }, 7500)
                })
            }
        }
        // Streak hesapla
        let streak = (Hesap && Hesap.DailyStreak) ? Hesap.DailyStreak : 0;
        const lastDaily = Hesap ? Hesap.Daily : null;
        if (lastDaily) {
            const saatFark = (Date.now() - lastDaily) / (1000 * 60 * 60);
            if (saatFark <= 48) {
                streak += 1;
            } else {
                streak = 1;
            }
        } else {
            streak = 1;
        }

        // Streak çarpanı
        let carpan = 1;
        if (streak >= 30) carpan = 5;
        else if (streak >= 14) carpan = 3;
        else if (streak >= 7) carpan = 2;
        else if (streak >= 3) carpan = 1.5;
        else if (streak >= 2) carpan = 1.2;

        let Günlük = Math.random();
        Günlük = Günlük * (5000 - 100);
        Günlük = Math.floor(Günlük) + 100;
        Günlük = Math.floor(Günlük * carpan);

        await Coins.updateOne({ _id: uye.id }, { $set: { "Daily": Date.now(), "DailyStreak": streak }, $inc: { "Coin": Günlük } }, { upsert: true })
        await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
        const streakText = streak > 1 ? `\n🔥 Günlük seri: **${streak} gün** (x${carpan} çarpan)` : ``;
        const nextStreakInfo = streak < 2 ? ` (2. günde x1.2)` : streak < 3 ? ` (3. günde x1.5)` : streak < 7 ? ` (7. günde x2)` : streak < 14 ? ` (14. günde x3)` : streak < 30 ? ` (30. günde x5)` : ` (${appEmoji("sariYildiz") || "🌟"} Maksimum!)`;
        await message.reply({
            content: `**Başarıyla günlük ödül aldınız!**
Alınan günlük ödülünüz: \`${global.formatNumberComma(Günlük)} ${ayarlar.serverName} Parası\`${carpan > 1 ? ` *(x${carpan} streak bonusu)*` : ``}${streakText}
Yarın tekrardan gelirsen daha güzel ödüllerle seni karşılayacağım${nextStreakInfo} ${message.guild.emojiGöster(emojiler.Onay)}`, allowedMentions: { parse: [] }
        })
            .then(mesaj => {
                setTimeout(() => {
                    mesaj.delete()
                }, 12500);
            })
    }
};