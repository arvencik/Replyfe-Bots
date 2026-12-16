const Discord = require("discord.js");
const { Client, Message } = Discord;
const util = require("util")
const Game = require('../../../../Global/Plugins/Economy/_games/RPS')

module.exports = {
    Isim: "taşkağıtmakas",
    Komut: ["taskağıtmakas", "tkm"],
    Kullanim: "taşkağıtmakas <@arven/ID> <Miktar>",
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

        // Rakip kontrolü
        if (!args[0]) {
            return message.reply(`${cevaplar.prefix} Lütfen bir rakip belirtin. (Örn: \`${sistem.botSettings.Prefixs[0]}tkm @arven 1000\`)`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        let opponent = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
        if (!opponent) {
            return message.reply(`${cevaplar.prefix} Geçerli bir kullanıcı belirtin.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        if (opponent.id === message.author.id) {
            return message.reply(`${cevaplar.prefix} Kendinizle oynayamazsınız.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        if (opponent.user.bot) {
            return message.reply(`${cevaplar.prefix} Botlarla oynayamazsınız.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        // Bahis miktarını kontrol et
        if (!args[1]) {
            return message.reply(`${cevaplar.prefix} Lütfen bahis miktarını belirtin. (Örn: \`${sistem.botSettings.Prefixs[0]}tkm @arven 1000\`)`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        let betAmount = Number(args[1]);
        if (isNaN(betAmount) || betAmount <= 0) {
            return message.reply(`${cevaplar.prefix} Geçerli bir bahis miktarı girin.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        if (betAmount < 100) {
            return message.reply(`${cevaplar.prefix} Minimum bahis miktarı 100 ${ayarlar.serverName} Parasıdır.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        // Her iki oyuncunun da bakiyesini kontrol et
        let challengerBalance = await client.Economy.viewBalance(message.author.id, 1);
        let opponentBalance = await client.Economy.viewBalance(opponent.id, 1);

        if (!challengerBalance || challengerBalance < betAmount) {
            return message.reply(`${cevaplar.prefix} Yeterli ${ayarlar.serverName} Paranız bulunmuyor.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        if (!opponentBalance || opponentBalance < betAmount) {
            return message.reply(`${cevaplar.prefix} Rakibinizin yeterli ${ayarlar.serverName} Parası bulunmuyor.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        const ödül = betAmount * 2; // Toplam ödül (her iki bahis)

        try {
            // RPS oyununu başlat
            await Game({
                client: client,
                message: message,
                opponent: opponent,
                bahis: betAmount,
                ödül: ödül,
                embed: {
                    title: "Taş Kağıt Makas",
                    color: "#FFD700",
                    footer: "©️ Oyun Sistemi",
                    timestamp: true
                },
                buttons: {
                    rock: "Taş",
                    paper: "Kağıt",
                    scissors: "Makas",
                    accept: "Kabul Et",
                    deny: "Reddet"
                },
                acceptMessage: `<@{{challenger}}> size **{{bahis}}** ${ayarlar.serverName} Parası bahisli bir Taş Kağıt Makas oyunu teklif etti!\n\nKazanan **{{ödül}}** ${ayarlar.serverName} Parası kazanacak!`,
                winMessage: "Tebrikler <@{{winner}}>! Oyunu kazandınız!",
                drawMessage: "Berabere! Her iki oyuncuya da bahisleri iade edildi.",
                cancelMessage: "<@{{opponent}}> oyunu reddetti.",
                endMessage: "<@{{opponent}}> zamanında cevap vermedi.",
                timeEndMessage: "Her iki oyuncu da zamanında seçim yapmadı.",
                time: 60000
            });
        } catch (error) {
            console.error("[Taş Kağıt Makas] Oyun hatası:", error);
            message.reply(`${cevaplar.prefix} Oyun sırasında bir hata oluştu.`).then(x => {
                setTimeout(() => x.delete().catch(() => { }), 10000);
            });
        }
    }
};