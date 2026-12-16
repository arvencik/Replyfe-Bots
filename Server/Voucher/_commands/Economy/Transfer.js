const { Client, Message, EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, MessageFlags } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Coins = require('../../../../Global/Databases/Schemas/Client.Users');

const ONAY_ESIK = 10000;
module.exports = {
    Isim: "transfer",
    Komut: ["coingönder", "cointransfer"],
    Kullanim: "transfer <Altın/Para> <@arven/ID> <Miktar>",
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
        if (!args[0]) return message.reply(`${cevaplar.prefix} Lütfen hangi birimden göndereceğini belirt. (Örn: \`${sistem.botSettings.Prefixs[0]}transfer <Altın/Para> <@arven/ID> <Miktar>\` )`).then(x => {
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
            setTimeout(() => {
                x.delete()
            }, 7500);
        });
        if (args[0] == "Para" || args[0] == "para") {
            Coin = await client.Economy.viewBalance(uye.id, 1)
            let Gönderilen = message.mentions.members.first() || message.guild.members.cache.get(args[1])
            if (!Gönderilen) return message.reply(`${cevaplar.prefix} Göndermek istediğiniz bi üyeyi belirtin.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            let Miktar = Number(args[2]);
            if (isNaN(Miktar)) return message.reply(`${cevaplar.prefix} Göndermek istediğiniz miktarı rakam olarak girin.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            Miktar = Miktar.toFixed(0);
            if (Miktar <= 0) return message.reply(`${cevaplar.prefix} Gönderilen rakam birden küçük veya sıfır olamaz.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            if (Coin < Miktar) return message.reply(`${cevaplar.prefix} Yeteri kadar ${ayarlar.serverName} Paranız bulunmuyor.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            async function paraTransferYap() {
                await client.Economy.updateBalance(uye.id, Miktar, "remove", 1)
                await client.Economy.updateBalance(Gönderilen.id, Miktar, "add", 1)
                await Coins.updateOne({ _id: uye.id }, { $push: { "Transfers": { Uye: Gönderilen.id, Tutar: Miktar, Tarih: Date.now(), Islem: "Gönderilen Para" } } }, { upsert: true })
                await Coins.updateOne({ _id: Gönderilen.id }, { $push: { "Transfers": { Uye: uye.id, Tutar: Miktar, Tarih: Date.now(), Islem: "Gelen Para" } } }, { upsert: true })
                await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
                await message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${Gönderilen} üyesine başarıyla \`${Miktar.replace(/(\d)(?=(\d\d\d)+(?!\d))/g, "$1,")}\` ${ayarlar.serverName} Parası gönderdin.`)] })
            }
            if (Number(Miktar) >= ONAY_ESIK) {
                const onayRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId("transfer_onayla").setLabel("Onayla").setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId("transfer_iptal").setLabel("İptal").setStyle(ButtonStyle.Danger),
                );
                const onayMsg = await message.reply({ content: `⚠️ ${Gönderilen} üyesine **\`${Miktar.replace(/(\d)(?=(\d\d\d)+(?!\d))/g, "$1,")}\`** ${ayarlar.serverName} Parası göndermek istediğinize emin misiniz?`, components: [onayRow], allowedMentions: { parse: [] } });
                const onayFilter = (i) => i.user.id === message.author.id && (i.customId === "transfer_onayla" || i.customId === "transfer_iptal");
                const onayCollector = onayMsg.createMessageComponentCollector({ filter: onayFilter, time: 30000, max: 1 });
                onayCollector.on('collect', async (i) => {
                    if (i.customId === "transfer_iptal") {
                        await i.update({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Transfer iptal edildi.`, components: [] });
                        setTimeout(() => onayMsg.delete().catch(() => { }), 5000);
                        return;
                    }
                    await i.deferUpdate().catch(() => { });
                    await paraTransferYap();
                    await onayMsg.edit({ content: `${message.guild.emojiGöster(emojiler.Onay)} Transfer tamamlandı.`, components: [] }).catch(() => { });
                    setTimeout(() => onayMsg.delete().catch(() => { }), 7500);
                });
                onayCollector.on('end', (collected) => {
                    if (collected.size === 0) onayMsg.edit({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Süre doldu, transfer iptal edildi.`, components: [] }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000)).catch(() => { });
                });
            } else {
                await paraTransferYap();
            }
            return;
        } else if (args[0] == "Altın" || args[0] == "altın") {
            Coin = await client.Economy.viewBalance(uye.id, 0)
            let Gönderilen = message.mentions.members.first() || message.guild.members.cache.get(args[1])
            if (!Gönderilen) return message.reply(`${cevaplar.prefix} Göndermek istediğiniz bi üyeyi belirtin.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            let Miktar = Number(args[2]);
            if (isNaN(Miktar)) return message.reply(`${cevaplar.prefix} Göndermek istediğiniz miktarı rakam olarak girin.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            Miktar = Miktar.toFixed(0);
            if (Miktar <= 0) return message.reply(`${cevaplar.prefix} Gönderilen rakam birden küçük veya sıfır olamaz.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            if (Coin < Miktar) return message.reply(`${cevaplar.prefix} Yeteri kadar Altınınız bulunmuyor.`).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 7500);
            });
            async function altinTransferYap() {
                await client.Economy.updateBalance(uye.id, Miktar, "remove", 0)
                await client.Economy.updateBalance(Gönderilen.id, Miktar, "add", 0)
                await Coins.updateOne({ _id: uye.id }, { $push: { "Transfers": { Uye: Gönderilen.id, Tutar: Miktar, Tarih: Date.now(), Islem: "Gönderilen Altın" } } }, { upsert: true })
                await Coins.updateOne({ _id: Gönderilen.id }, { $push: { "Transfers": { Uye: uye.id, Tutar: Miktar, Tarih: Date.now(), Islem: "Gelen Altın" } } }, { upsert: true })
                await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
                await message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${Gönderilen} üyesine başarıyla \`${Miktar}\` ${message.guild.emojiGöster(emojiler.Görev.golds)} gönderdin.`)] })
            }
            if (Number(Miktar) >= ONAY_ESIK) {
                const onayRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId("transfer_onayla").setLabel("Onayla").setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId("transfer_iptal").setLabel("İptal").setStyle(ButtonStyle.Danger),
                );
                const onayMsg = await message.reply({ content: `${appEmoji("unlam") || "⚠️"} ${Gönderilen} üyesine **\`${Miktar}\`** Altın göndermek istediğinize emin misiniz?`, components: [onayRow], allowedMentions: { parse: [] } });
                const onayFilter = (i) => i.user.id === message.author.id && (i.customId === "transfer_onayla" || i.customId === "transfer_iptal");
                const onayCollector = onayMsg.createMessageComponentCollector({ filter: onayFilter, time: 30000, max: 1 });
                onayCollector.on('collect', async (i) => {
                    if (i.customId === "transfer_iptal") {
                        await i.update({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Transfer iptal edildi.`, components: [] });
                        setTimeout(() => onayMsg.delete().catch(() => { }), 5000);
                        return;
                    }
                    await i.deferUpdate().catch(() => { });
                    await altinTransferYap();
                    await onayMsg.edit({ content: `${message.guild.emojiGöster(emojiler.Onay)} Transfer tamamlandı.`, components: [] }).catch(() => { });
                    setTimeout(() => onayMsg.delete().catch(() => { }), 7500);
                });
                onayCollector.on('end', (collected) => {
                    if (collected.size === 0) onayMsg.edit({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Süre doldu, transfer iptal edildi.`, components: [] }).then(x => setTimeout(() => x.delete().catch(() => { }), 5000)).catch(() => { });
                });
            } else {
                await altinTransferYap();
            }
            return;

        }
        return message.reply(`${cevaplar.prefix} Lütfen hangi birimden göndereceğini belirt. (Örn: \`${sistem.botSettings.Prefixs[0]}transfer <Altın/Para> <@arven/ID> <Miktar>\` )`).then(x => {
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
            setTimeout(() => {
                x.delete()
            }, 7500);
        });
    }
};