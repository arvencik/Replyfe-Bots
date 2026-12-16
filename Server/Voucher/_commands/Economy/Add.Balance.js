const { Client, Message, EmbedBuilder } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Coins = require('../../../../Global/Databases/Schemas/Client.Users');
module.exports = {
    Isim: "addbalance",
    Komut: ["baladd", "bal-add", "balla", "coinekle"],
    Kullanim: "addbalance <Altın/Para> <@arven/ID> <Miktar>",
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
        let embed = new genEmbed()
        let uye = message.guild.members.cache.get(message.member.id);
        let Coin = 0
        if (!ayarlar.staff.includes(message.member.id)) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (!args[0]) return message.reply({ content: `${cevaplar.prefix} Lütfen hangi birimden göndereceğini belirt. (Örn: \`${sistem.botSettings.Prefixs[0]}addbalance <Altın/Para> <@arven/ID> <Miktar>\` )`, allowedMentions: { parse: [] } }).then(x => {
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
            setTimeout(() => {
                x.delete()
            }, 7500);
        });
        if (args[0] == "Para" || args[0] == "para") {
            Coin = await client.Economy.viewBalance(uye.id, 1)
            let Gönderilen = message.mentions.members.first() || message.guild.members.cache.get(args[1])
            if (!Gönderilen) return message.reply({ content: `${cevaplar.prefix} Göndermek istediğiniz bi üyeyi belirtin.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            let Miktar = Number(args[2]);
            if (isNaN(Miktar)) return message.reply({ content: `${cevaplar.prefix} Göndermek istediğiniz miktarı rakam olarak girin.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            Miktar = Math.floor(Miktar);
            if (Miktar <= 0) return message.reply({ content: `${cevaplar.prefix} Gönderilen rakam birden küçük veya sıfır olamaz.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            await client.Economy.updateBalance(Gönderilen.id, Miktar, "add", 1)
            await Coins.updateOne({ _id: Gönderilen.id }, { $push: { "Transfers": { Uye: uye.id, Tutar: Miktar, Tarih: Date.now(), Islem: "Havadan Gelen Para" } } }, { upsert: true })
            await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
            await message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${Gönderilen} üyesine başarıyla \`${Miktar}\` ${ayarlar.serverName} Parası gönderdin.`)], allowedMentions: { parse: [] } })
            return;
        } else if (args[0] == "Altın" || args[0] == "altın") {
            Coin = await client.Economy.viewBalance(uye.id, 0)
            let Gönderilen = message.mentions.members.first() || message.guild.members.cache.get(args[1])
            if (!Gönderilen) return message.reply({ content: `${cevaplar.prefix} Göndermek istediğiniz bi üyeyi belirtin.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            let Miktar = Number(args[2]);
            if (isNaN(Miktar)) return message.reply({ content: `${cevaplar.prefix} Göndermek istediğiniz miktarı rakam olarak girin.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            Miktar = Math.floor(Miktar);
            if (Miktar <= 0) return message.reply({ content: `${cevaplar.prefix} Gönderilen rakam birden küçük veya sıfır olamaz.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            await client.Economy.updateBalance(Gönderilen.id, Miktar, "add", 0)
            await Coins.updateOne({ _id: Gönderilen.id }, { $push: { "Transfers": { Uye: uye.id, Tutar: Miktar, Tarih: Date.now(), Islem: "Havadan Gelen Altın" } } }, { upsert: true })
            await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
            await message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${Gönderilen} üyesine başarıyla \`${Miktar}\` ${message.guild.emojiGöster(emojiler.Görev.golds)} gönderdin.`)], allowedMentions: { parse: [] } })
            return;

        }
        return message.reply({ content: `${cevaplar.prefix} Lütfen hangi birimden göndereceğini belirt. (Örn: \`${sistem.botSettings.Prefixs[0]}addbalance <Altın/Para> <@arven/ID> <Miktar>\` )`, allowedMentions: { parse: [] } }).then(x => {
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
            setTimeout(() => {
                x.delete()
            }, 7500);
        });
    }
};