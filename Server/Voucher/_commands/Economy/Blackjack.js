const Discord = require("discord.js");
const { Client, Message } = Discord;
const util = require("util")
const Game = require('../../../../Global/Plugins/Economy/_games/Blackjack/index')
const Beklet = new Set();
module.exports = {
    Isim: "bj",
    Komut: ["blackjack", "bj21"],
    Kullanim: "blackjack <100-500000-all>",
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
    * @param {Array<String>} args 
    */

    onRequest: async function (client, message, args) {
        let uye = message.guild.members.cache.get(message.member.id);
        if (!uye) return;

        if (Beklet.has(message.author.id)) {
            return message.reply({ content: `${cevaplar.prefix} Zaten bir blackjack oyunu oynuyorsunuz. Lütfen bekleyin.`, allowedMentions: { parse: [] } }).then(x => {
                setTimeout(() => x.delete().catch(() => {}), 5000);
            });
        }

        // Bet miktarını kontrol et
        if (!args[0]) {
            return message.reply({ content: `${cevaplar.prefix} Lütfen bahis miktarını belirtin. (Örn: \`${sistem.botSettings.Prefixs[0]}bj 1000\` veya \`${sistem.botSettings.Prefixs[0]}bj all\`)`, allowedMentions: { parse: [] } }).then(x => {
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
        await client.Economy.updateBalance(uye.id, betAmount, "remove", 1, 'blackjack');

        Beklet.add(message.author.id);
        try {
            // Blackjack oyununu başlat
            const gameResult = await Game(message, {
                bahis: betAmount,
                buttons: true,
                doubledown: true,
                insurance: true,
                split: true,
                resultEmbed: true,
                normalEmbed: true,
                transition: "edit",
                emojis: {
                    clubs: "♣️",
                    spades: "♠️",
                    hearts: "♥️",
                    diamonds: "♦️"
                }
            });

            // Oyun sonucuna göre ödül ver
            if (gameResult && gameResult.result) {
                let winAmount = 0;
                let resultType = gameResult.result;

                // Kazanç hesaplama
                if (resultType === "WIN" || resultType === "BLACKJACK" || resultType === "DOUBLE WIN") {
                    if (resultType === "BLACKJACK") {
                        winAmount = Math.floor(betAmount * 2.5); // Blackjack 2.5x
                    } else if (resultType === "DOUBLE WIN") {
                        winAmount = Math.floor(betAmount * 4); // Double down kazanç 4x
                    } else {
                        winAmount = Math.floor(betAmount * 2); // Normal kazanç 2x
                    }
                    await client.Economy.updateBalance(uye.id, winAmount, "add", 1, 'blackjack');
                } else if (resultType === "SPLIT WIN-WIN" || resultType === "SPLIT BLACKJACK-BLACKJACK" ||
                    resultType === "SPLIT DOUBLE WIN-DOUBLE WIN") {
                    winAmount = Math.floor(betAmount * 4); // Split kazanç 4x
                    await client.Economy.updateBalance(uye.id, winAmount, "add", 1, 'blackjack');
                } else if (resultType === "SPLIT WIN-LOSE" || resultType === "SPLIT LOSE-WIN" ||
                    resultType === "SPLIT WIN-TIE" || resultType === "SPLIT TIE-WIN") {
                    winAmount = Math.floor(betAmount * 2); // Split yarı kazanç 2x
                    await client.Economy.updateBalance(uye.id, winAmount, "add", 1, 'blackjack');
                } else if (resultType === "TIE" || resultType === "DOUBLE TIE" ||
                    resultType === "SPLIT TIE-TIE" || resultType === "SPLIT TIE-LOSE" ||
                    resultType === "SPLIT LOSE-TIE") {
                    // Berabere - bahis geri verilir
                    await client.Economy.updateBalance(uye.id, betAmount, "add", 1, 'blackjack');
                } else if (resultType === "INSURANCE PAYOUT") {
                    // Sigorta ödemesi - bahis geri verilir
                    await client.Economy.updateBalance(uye.id, betAmount, "add", 1, 'blackjack');
                } else if (resultType === "INSURANCE WIN") {
                    winAmount = Math.floor(betAmount * 1.5); // Sigorta kazanç 1.5x
                    await client.Economy.updateBalance(uye.id, winAmount, "add", 1, 'blackjack');
                } else if (resultType === "CANCEL" || resultType === "TIMEOUT") {
                    // İptal veya zaman aşımı - bahis geri verilir
                    await client.Economy.updateBalance(uye.id, betAmount, "add", 1, 'blackjack');
                }
                // Diğer durumlarda (LOSE, SPLIT LOSE-LOSE, vb.) bahis zaten düşülmüş durumda
            }
        } catch (error) {
            console.error("[Blackjack] Oyun hatası:", error);
            await client.Economy.updateBalance(uye.id, betAmount, "add", 1, 'blackjack');
            message.reply({ content: `${cevaplar.prefix} Oyun sırasında bir hata oluştu. Bahis miktarınız hesabınıza iade edildi.`, allowedMentions: { parse: [] } }).then(x => {
                setTimeout(() => x.delete().catch(() => { }), 10000);
            });
        } finally {
            Beklet.delete(message.author.id);
        }
    }
};