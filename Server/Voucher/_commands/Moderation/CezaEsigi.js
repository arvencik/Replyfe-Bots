const { Client, Message, EmbedBuilder } = require("discord.js");
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { GUILD } = require('../../../../Global/Init/Settings');

function textCommandPrefix() {
    const p = global.sistem?.botSettings?.Prefixs;
    const raw = Array.isArray(p) && p[0] != null ? String(p[0]).trim() : ".";
    return raw || ".";
}

module.exports = {
    Isim: "cezaeşiği",
    Komut: ["cezaesigi", "cezaeşiği", "penalesik", "ceza-esigi"],
    Kullanim: "cezaeşiği <üye|yetkili> <sayı>",
    Aciklama: "Normal üye ve yetkili için şüpheli düşme ceza puanı eşiğini ayarlar.",
    Kategori: "yetkili",
    Extend: true,

    onLoad: function (client) {},

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const ownerList = (global.sistem && global.sistem.OWNERS) || sistem.OWNERS || [];
        const botOwners = [
            String(message.guild.ownerId),
            ...ownerList.map((id) => String(id)),
        ].filter(Boolean);
        const yetkiKontrol = botOwners.includes(String(message.author.id));

        if (!yetkiKontrol) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } })
            .then(x => setTimeout(() => x.delete().catch(() => {}), 5000));

        const tip = args[0]?.toLowerCase();
        const sayı = parseInt(args[1]);

        if (!tip || !["üye", "uye", "yetkili"].includes(tip) || isNaN(sayı) || sayı < 1) {
            const pfx = textCommandPrefix();
            const eUye = Number(ayarlar.cezaEsigiUye) || 50;
            const eYet = Number(ayarlar.cezaEsigiYetkili) || 50;
            const yardimEmbed = new EmbedBuilder()
                .setColor("Orange")
                .setTitle(`${message.guild.emojiGöster(emojiler.Stat)} Ceza eşiği ayarı`)
                .setDescription([
                    "**Kullanım** (metin öneki embed’de emoji ile bozulmaz):",
                    `\`${pfx}cezaeşiği üye <sayı>\` — Normal üye için şüpheli / giriş eşiği`,
                    `\`${pfx}cezaeşiği yetkili <sayı>\` — Yetkili için şüpheli ve yetki çekme eşiği`,
                    "",
                    "**Mevcut eşikler:**",
                    `• Normal üye: **${eUye}** puan ve üzeri`,
                    `• Yetkili: **${eYet}** puan ve üzeri`,
                    "",
                    "*Bu değerler `şüpheliden çık`, giriş ve otomatik şüpheli mesajlarında kullanılır.*",
                    "",
                    "**Ceza puan tablosu:**",
                    "• Uyarı: `2`",
                    "• Mute / ses mute: `8`",
                    "• Jail: `18`",
                    "• Underworld: `20`",
                    "• Ban: `30`",
                    "• Kalkmaz ban: `50`",
                ].join("\n"))
                .setFooter({ text: message.guild.name });
            return message.reply({ embeds: [yardimEmbed], allowedMentions: { parse: [] } });
        }

        const field = tip === "yetkili" ? "cezaEsigiYetkili" : "cezaEsigiUye";
        const label = tip === "yetkili" ? "Yetkili" : "Normal Üye";

        await GUILD_SETTINGS.updateOne(
            { guildID: message.guild.id },
            { $set: { [`Ayarlar.${field}`]: sayı } },
            { upsert: true }
        );

        await GUILD.clearCache(message.guild.id);

        const onay = message.guild.emojiGöster(emojiler.Onay);
        const embed = new EmbedBuilder()
            .setColor("Green")
            .setDescription(
                `${onay && onay !== "#EmojiBulunamadı" ? `${onay} ` : ""}**${label}** için ceza eşiği **${sayı}** puan olarak kaydedildi.\n` +
                    `**${sayı}** ve üzeri ceza puanında ${tip === "yetkili" ? "yetkililer için şüpheli / yetki çekme kuralları uygulanır" : "normal üyeler şüpheli olarak işlenir"}.`
            )
            .setFooter({ text: message.guild.name });

        return message.reply({ embeds: [embed], allowedMentions: { parse: [] } });
    }
};
