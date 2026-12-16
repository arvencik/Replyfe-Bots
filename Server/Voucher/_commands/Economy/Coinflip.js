const { Client, Message, EmbedBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, MessageFlags } = require("discord.js");
const moment = require("moment");
const { genEmbed } = require("../../../../Global/Init/Embed");
require("moment-duration-format");
require("moment-timezone");
// ../../Assets/
const Beklet = new Set();
module.exports = {
    Isim: "coinflip",
    Komut: ["cf", "bahis"],
    Kullanim: "coinflip <100-500000-all>",
    Aciklama: "",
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
        let uye = message.guild.members.cache.get(message.member.id);
        if (!uye) return;

        if (Beklet.has(message.author.id)) {
            return message.reply({ content: `${cevaplar.prefix} Zaten bir coinflip oyunu oynuyorsunuz. Lütfen bekleyin.`, allowedMentions: { parse: [] } }).then(x => {
                setTimeout(() => x.delete().catch(() => {}), 5000);
            });
        }

        // Bet miktarını kontrol et
        if (!args[0]) {
            return message.reply({ content: `${cevaplar.prefix} Lütfen bahis miktarını belirtin. (Örn: \`${sistem.botSettings.Prefixs[0]}cf 1000\` veya \`${sistem.botSettings.Prefixs[0]}cf all\`)`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        // Bakiye kontrolü
        let balance = await client.Economy.viewBalance(uye.id, 1);
        if (!balance || balance <= 0) {
            return message.reply({ content: `${cevaplar.prefix} Yeterli ${ayarlar.serverName} Paranız bulunmuyor.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        // Bahis miktarını hesapla
        let betAmount = 0;
        if (args[0].toLowerCase() === "all" || args[0].toLowerCase() === "tümü" || args[0].toLowerCase() === "hepsi") {
            betAmount = balance;
        } else {
            betAmount = Number(args[0]);
            if (isNaN(betAmount) || betAmount <= 0) {
                return message.reply({ content: `${cevaplar.prefix} Geçerli bir bahis miktarı girin. (100-500000 arası veya "all")`, allowedMentions: { parse: [] } }).then(x => {
                    message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                    setTimeout(() => x.delete().catch(() => { }), 7500);
                });
            }
            if (betAmount < 100) {
                return message.reply({ content: `${cevaplar.prefix} Minimum bahis miktarı 100 ${ayarlar.serverName} Parasıdır.`, allowedMentions: { parse: [] } }).then(x => {
                    message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                    setTimeout(() => x.delete().catch(() => { }), 7500);
                });
            }
            if (betAmount > 500000) {
                return message.reply({ content: `${cevaplar.prefix} Maksimum bahis miktarı 500000 ${ayarlar.serverName} Parasıdır.`, allowedMentions: { parse: [] } }).then(x => {
                    message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                    setTimeout(() => x.delete().catch(() => { }), 7500);
                });
            }
        }

        // Bakiye yeterli mi kontrol et
        if (betAmount > balance) {
            return message.reply({ content: `${cevaplar.prefix} Yeterli ${ayarlar.serverName} Paranız bulunmuyor. Bakiyeniz: \`${balance}\``, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        // Bahisi düş
        await client.Economy.updateBalance(uye.id, betAmount, "remove", 1);

        // Buton tabanlı Yazı/Tura seçimi
        const embed = new genEmbed()
            .setDescription(`${message.guild.emojiGöster(emojiler.Icon)} **Coinflip Oyunu**\n\nBahis: \`${global.formatNumberComma(betAmount)}\` ${ayarlar.serverName} Parası\n\nAşağıdan **Yazı** veya **Tura** seçin.`);

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId("cf_yazi").setLabel("Yazı").setStyle(ButtonStyle.Primary).setEmoji(appEmoji("coin") || "🪙"),
            new ButtonBuilder().setCustomId("cf_tura").setLabel("Tura").setStyle(ButtonStyle.Primary).setEmoji(appEmoji("para") || "💰"),
            new ButtonBuilder().setCustomId("cf_iptal").setLabel("İptal").setStyle(ButtonStyle.Danger),
        );

        Beklet.add(message.author.id);
        const msg = await message.channel.send({ embeds: [embed], components: [row], allowedMentions: { parse: [] } });

        const filter = (i) => i.user.id === message.author.id && i.customId.startsWith("cf_");
        const collector = msg.createMessageComponentCollector({ filter, time: 30000, max: 1 });

        collector.on('collect', async (i) => {
            if (i.customId === "cf_iptal") {
                await client.Economy.updateBalance(uye.id, betAmount, "add", 1);
                const cancelEmbed = new genEmbed()
                    .setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} **İptal Edildi**\n\nBahis miktarınız hesabınıza iade edildi.`)
                    .setColor("#FFA500");
                await i.update({ embeds: [cancelEmbed], components: [] });
                setTimeout(() => msg.delete().catch(() => { }), 10000);
                return;
            }

            const userChoiceNormalized = i.customId === "cf_yazi" ? "yazı" : "tura";

            // Rastgele sonuç
            const result = Math.random() < 0.5 ? "yazı" : "tura";
            const won = userChoiceNormalized === result;

            let resultEmbed = new genEmbed();
            if (won) {
                const winAmount = betAmount * 2;
                await client.Economy.updateBalance(uye.id, winAmount, "add", 1);
                resultEmbed
                    .setDescription(`${message.guild.emojiGöster(emojiler.Onay)} **Tebrikler! Kazandınız!** ${appEmoji("KonfetiGif") || "🎉"}\n\n${appEmoji("coin") || "🪙"} Sonuç: **${result.toUpperCase()}**\n👆 Seçiminiz: **${userChoiceNormalized.toUpperCase()}**\n\n${appEmoji("para") || "💰"} Bahis: \`${global.formatNumberComma(betAmount)}\` ${ayarlar.serverName} Parası\n${appEmoji("wortex_Onay") || "✅"} Kazanç: \`${global.formatNumberComma(winAmount)}\` ${ayarlar.serverName} Parası`)
                    .setColor("#00FF00");
                message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(() => { });
            } else {
                resultEmbed
                    .setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} **Kaybettiniz!**\n\n${appEmoji("coin") || "🪙"} Sonuç: **${result.toUpperCase()}**\n👆 Seçiminiz: **${userChoiceNormalized.toUpperCase()}**\n\n${appEmoji("para") || "💸"} Bahis: \`${global.formatNumberComma(betAmount)}\` ${ayarlar.serverName} Parası kaybedildi.`)
                    .setColor("#FF0000");
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(() => { });
            }

            await i.update({ embeds: [resultEmbed], components: [] });
            setTimeout(() => msg.delete().catch(() => { }), 15000);
        });

        collector.on('end', async (collected) => {
            Beklet.delete(message.author.id);
            if (collected.size === 0) {
                await client.Economy.updateBalance(uye.id, betAmount, "add", 1);
                const timeoutEmbed = new genEmbed()
                    .setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} **Zaman Aşımı**\n\n30 saniye içinde seçim yapılmadığı için oyun iptal edildi.\nBahis miktarınız hesabınıza iade edildi.`)
                    .setColor("#FFA500");
                await msg.edit({ embeds: [timeoutEmbed], components: [] }).catch(() => { });
                setTimeout(() => msg.delete().catch(() => { }), 10000);
            }
        });
    }
};

