const Discord = require("discord.js");
const { Client, Message } = Discord;
const util = require("util")
const Game = require('../../../../Global/Plugins/Economy/_games/Fight')
module.exports = {
    Isim: "düello",
    Komut: ["vs", "duello", "kapış"],
    Kullanim: "düello <@arven/ID> <Miktar>",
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
            return message.reply({ content: `${cevaplar.prefix} Lütfen bir rakip belirtin. (Örn: \`${sistem.botSettings.Prefixs[0]}düello @arven 1000\`)`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        let opponent = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
        if (!opponent) {
            return message.reply({ content: `${cevaplar.prefix} Geçerli bir kullanıcı belirtin.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        if (opponent.id === message.author.id) {
            return message.reply({ content: `${cevaplar.prefix} Kendinizle düello yapamazsınız.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        if (opponent.user.bot) {
            return message.reply({ content: `${cevaplar.prefix} Botlarla düello yapamazsınız.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        // Bahis miktarını kontrol et
        if (!args[1]) {
            return message.reply({ content: `${cevaplar.prefix} Lütfen bahis miktarını belirtin. (Örn: \`${sistem.botSettings.Prefixs[0]}düello @arven 1000\`)`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        let betAmount = Number(args[1]);
        if (isNaN(betAmount) || betAmount <= 0) {
            return message.reply({ content: `${cevaplar.prefix} Geçerli bir bahis miktarı girin.`, allowedMentions: { parse: [] } }).then(x => {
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

        // Her iki oyuncunun da bakiyesini kontrol et
        let challengerBalance = await client.Economy.viewBalance(message.author.id, 1);
        let opponentBalance = await client.Economy.viewBalance(opponent.id, 1);

        if (!challengerBalance || challengerBalance < betAmount) {
            return message.reply({ content: `${cevaplar.prefix} Yeterli ${ayarlar.serverName} Paranız bulunmuyor.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        if (!opponentBalance || opponentBalance < betAmount) {
            return message.reply({ content: `${cevaplar.prefix} Rakibinizin yeterli ${ayarlar.serverName} Parası bulunmuyor.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
                setTimeout(() => x.delete().catch(() => { }), 7500);
            });
        }

        // Her iki oyuncudan da bahisi düş
        await client.Economy.updateBalance(message.author.id, betAmount, "remove", 1);
        await client.Economy.updateBalance(opponent.id, betAmount, "remove", 1);

        const ödül = betAmount * 2; // Toplam ödül (her iki bahis)

        try {
            // Fight oyununu başlat
            await Game({
                message: message,
                opponent: opponent,
                bahis: betAmount,
                ödül: ödül,
                embed: {
                    title: "Düello",
                    color: "#FF0000",
                    footer: "©️ Oyun Sistemi",
                    timestamp: true
                },
                buttons: {
                    hit: "Vur",
                    heal: "İyileş",
                    cancel: "Çekil",
                    accept: "Kabul Et",
                    deny: "Reddet"
                },
                acceptMessage: `<@{{challenger}}> size **{{bahis}}** ${ayarlar.serverName} Parası bahisli bir düello teklif etti!\n\nKazanan **{{ödül}}** ${ayarlar.serverName} Parası kazanacak!`,
                winMessage: "Tebrikler <@{{winner}}>! Düelloyu kazandınız!",
                cancelMessage: "<@{{opponent}}> düelloyu reddetti.",
                endMessage: "<@{{opponent}}> zamanında cevap vermedi.",
                othersMessage: "Sadece {{author}} bu butonları kullanabilir!"
            });
        } catch (error) {
            console.error("[Düello] Oyun hatası:", error);
            // Hata durumunda bahisleri geri ver
            await client.Economy.updateBalance(message.author.id, betAmount, "add", 1);
            await client.Economy.updateBalance(opponent.id, betAmount, "add", 1);
            message.reply({ content: `${cevaplar.prefix} Oyun sırasında bir hata oluştu. Bahis miktarlarınız hesabınıza iade edildi.`, allowedMentions: { parse: [] } }).then(x => {
                setTimeout(() => x.delete().catch(() => { }), 10000);
            });
        }
    }
};