const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, MessageFlags, ModalBuilder, TextInputBuilder, TextInputStyle } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Coins = require('../../../../Global/Databases/Schemas/Client.Users');
const { ensureLoaded, tickDoviz, recordTrade } = require('../../../../Global/Functions/DovizMarket.Helper');
let zaman = new Map();
let bugDeneme = new Map()
module.exports = {
    Isim: "bozdur",
    Komut: ["döviz", "doviz", "çevir", "cevir"],
    Kullanim: "doviz <Altın/Para>",
    Aciklama: "",
    Kategori: "eco",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: async function (client) {
        await ensureLoaded(client);

        var CronJob = require('cron').CronJob
        let dovizCheck = new CronJob('0 0 * * *', async function () {
            await tickDoviz(client, { announce: true });
            console.log("Doviz Güncellendi!")
        }, null, true, 'Europe/Istanbul')
        dovizCheck.start()
    },

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String|Number>} args
    * @returns {Promise<void>}
    */

    onRequest: async function (client, message, args) {
        if (bugDeneme.get(message.member.id)) return message.reply({ content: `Şuanda aktif bir "Doviz" panelizin açık! ${cevaplar.prefix}` }).then(x => {
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
            setTimeout(() => {
                x.delete().catch(err => { })
            }, 5000);
        });
        bugDeneme.set(message.member.id, true)
        let uye = message.guild.members.cache.get(message.member.id);
        let embed = new genEmbed().setAuthor({ name: uye.user.tag, iconURL: uye.user.avatarURL({}) })
        let para = await client.Economy.viewBalance(uye.id, 1)
        let altın = await client.Economy.viewBalance(uye.id, 0)
        let Altıncık = Number(client.dovizAltın)
        let goldEmoji = message.guild.emojiGöster(emojiler.Görev.Altın);
        let paraEmoji = message.guild.emojiGöster(emojiler.Görev.Para);
        const MALIYE_LIMIT = 50000000000; // 50 Milyar Limit

        const formatNumber = global.formatNumberComma;
        const createCooldownReply = (interaction, panelMessage) => {
            panelMessage.delete().catch(err => { })
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { })
            return interaction.reply({ content: `${cevaplar.prefix} Doviz işlemleri sadece **15 Saniye** aralığla yapılabilir. **Lütfen Daha Sonra Tekrar Deneyin!**`, flags: MessageFlags.Ephemeral })
        };

        const setCooldown = () => {
            zaman.set(message.author.id, (zaman.get(message.author.id) || 1));
            bugDeneme.delete(message.member.id)
            setTimeout(() => {
                zaman.delete(message.author.id)
            }, 1000 * 15)
        };

        const parseAmountInput = (value, maxAmount) => {
            if (!value) return null;

            const normalized = value.toString().trim().toLowerCase();
            if (["hepsi", "max", "all", "tamamı", "tamami"].includes(normalized)) {
                return maxAmount;
            }

            const amount = Number(normalized.replace(/[^\d]/g, ""));
            if (!Number.isFinite(amount) || amount <= 0) return null;
            return amount;
        };

        // Emoji helper fonksiyonu - v14 uyumlu (obje formatında)
        const getEmojiForButton = (emoji) => {
            if (!emoji) return null;
            if (typeof emoji === 'string') {
                // String formatındaysa ID'yi çıkar (<:name:id> veya <a:name:id>)
                const match = emoji.match(/:(\d+)>/);
                if (match) return { id: match[1] };
                // Direkt ID string'i ise
                if (/^\d+$/.test(emoji)) return { id: emoji };
                return null;
            }
            if (typeof emoji === 'object' && emoji.id) {
                return { id: emoji.id };
            }
            return null;
        };

        const goldEmojiData = getEmojiForButton(goldEmoji);
        const paraEmojiData = getEmojiForButton(paraEmoji);

        let goldButton = new ButtonBuilder()
            .setCustomId("goldToPara")
            .setLabel(altın < 1 ? "Yetersiz Altın" : "Altını Paraya Çevir")
            .setDisabled(altın < 1 ? true : false)
            .setStyle(altın < 1 ? ButtonStyle.Danger : ButtonStyle.Secondary);
        if (goldEmojiData) {
            goldButton.setEmoji(goldEmojiData);
        }

        let paraButton = new ButtonBuilder()
            .setCustomId("paraToGold")
            .setLabel(para < Altıncık ? "Yetersiz Para" : "Parayı Altına Çevir")
            .setDisabled(para < Altıncık ? true : false)
            .setStyle(para < Altıncık ? ButtonStyle.Danger : ButtonStyle.Secondary);
        if (paraEmojiData) {
            paraButton.setEmoji(paraEmojiData);
        }

        let Row = new ActionRowBuilder().addComponents(goldButton, paraButton)

        message.reply({
            components: [Row], embeds: [new genEmbed().setAuthor({ name: uye.user.tag, iconURL: uye.user.avatarURL({}) }).setDescription(`**Merhaba!** __${ayarlar.serverName}__ Doviz işlemleri menüsüne hoş geldiniz.
**${ayarlar.serverName} Doviz**'de gün içerisinde artan ve çıkan altın arttırımlarını buradan dönüştürebilir veya da işlemde bulunabilirsiniz. :currency_exchange:
Şuan ki duruma göre 1 Altın, **${client.dovizAltın} ${ayarlar.serverName} Parasına** eş değer olarak kabul edildi!

Aşağıdaki butonlardan birine basıp çevirmek istediğiniz miktarı yazabilirsiniz. İsterseniz miktar alanına **hepsi** yazarak tüm bakiyenizi de kullanabilirsiniz.

${client.eskiDovizAltın < client.dovizAltın ? `**Altının** değeri: 
**${client.eskiDovizAltın} ${ayarlar.serverName}** Parasından
💹 
**${client.dovizAltın} ${ayarlar.serverName}** Parasına Yükselmiş!
`: `
**Altının** değeri: 
**${client.eskiDovizAltın} ${ayarlar.serverName}** Parasından 
📉 
**${client.dovizAltın} ${ayarlar.serverName}** Parasına Düşmüş!`}
`)]
        }).then(async (msg) => {
            const filter = i => i.user.id == message.member.id
            const collector = msg.createMessageComponentCollector({ filter, errors: ["time"], max: 1, time: 30000 })

            collector.on('collect', async i => {
                if (zaman.get(message.author.id) >= 1) return createCooldownReply(i, msg)

                const isGoldToPara = i.customId === "goldToPara";
                const modalCustomId = `doviz_${i.customId}_${message.id}`;
                const modal = new ModalBuilder()
                    .setCustomId(modalCustomId)
                    .setTitle(isGoldToPara ? "Altını Paraya Çevir" : "Parayı Altına Çevir")
                    .addComponents(
                        new ActionRowBuilder().addComponents(
                            new TextInputBuilder()
                                .setCustomId("amountInput")
                                .setLabel(isGoldToPara ? "Kaç altın çevrilsin?" : `Kaç ${ayarlar.serverName} parası çevrilsin?`)
                                .setPlaceholder(isGoldToPara ? "Örn: 15 veya hepsi" : `Örn: ${Altıncık} veya hepsi`)
                                .setStyle(TextInputStyle.Short)
                                .setRequired(true)
                        )
                    );

                await i.showModal(modal);

                const modalInt = await i.awaitModalSubmit({
                    filter: interaction => interaction.user.id === message.member.id && interaction.customId === modalCustomId,
                    time: 30000
                }).catch(() => null);

                if (!modalInt) return;

                const rawAmount = modalInt.fields.getTextInputValue("amountInput");

                if (isGoldToPara) {
                    const amountGold = parseAmountInput(rawAmount, altın);

                    if (!amountGold) {
                        return modalInt.reply({ content: `${cevaplar.prefix} Lütfen geçerli bir altın miktarı girin.`, flags: MessageFlags.Ephemeral });
                    }

                    if (amountGold > altın) {
                        return modalInt.reply({ content: `${cevaplar.prefix} Üzerinde **${formatNumber(altın)} Altın** bulunuyor. Daha yüksek bir miktar çeviremezsin.`, flags: MessageFlags.Ephemeral });
                    }

                    const earnedPara = Math.floor(amountGold * Altıncık);
                    if (earnedPara > MALIYE_LIMIT) {
                        msg.delete().catch(err => { })
                        return modalInt.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Dostum maliyeye takıldın, bu işlemi tek seferde yapamazsın.`, flags: MessageFlags.Ephemeral });
                    }

                    await client.Economy.updateBalance(uye.id, Number(amountGold), "remove", 0)
                    await client.Economy.updateBalance(uye.id, Number(earnedPara), "add", 1)
                    await Coins.updateOne({ _id: uye.id }, { $push: { "Transfers": { Uye: uye.id, Tutar: earnedPara, Tarih: Date.now(), Islem: `Para (Doviz) [${amountGold} Altın]` } } }, { upsert: true })
                    await recordTrade('sell', amountGold)
                    await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                    msg.delete().catch(err => { })
                    await modalInt.reply({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla \`${formatNumber(amountGold)} Altın => ${formatNumber(earnedPara)} ${ayarlar.serverName} Parası\` olarak doviz kuru tarafıyla dönüştürüldü.`)] })
                    return setCooldown();
                }

                const amountPara = parseAmountInput(rawAmount, para);

                if (!amountPara) {
                    return modalInt.reply({ content: `${cevaplar.prefix} Lütfen geçerli bir para miktarı girin.`, flags: MessageFlags.Ephemeral });
                }

                if (amountPara > para) {
                    return modalInt.reply({ content: `${cevaplar.prefix} Üzerinde **${formatNumber(para)} ${ayarlar.serverName} Parası** bulunuyor. Daha yüksek bir miktar çeviremezsin.`, flags: MessageFlags.Ephemeral });
                }

                const earnedGold = Math.floor(amountPara / Altıncık);
                if (earnedGold < 1) {
                    return modalInt.reply({ content: `${cevaplar.prefix} En az **${formatNumber(Altıncık)} ${ayarlar.serverName} Parası** girmen gerekiyor.`, flags: MessageFlags.Ephemeral });
                }

                if (earnedGold > MALIYE_LIMIT) {
                    msg.delete().catch(err => { })
                    return modalInt.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Dostum maliyeye takıldın, bu işlemi tek seferde yapamazsın.`, flags: MessageFlags.Ephemeral });
                }

                const spentPara = earnedGold * Altıncık;
                const remainingPara = amountPara - spentPara;

                await client.Economy.updateBalance(uye.id, Number(spentPara), "remove", 1)
                await client.Economy.updateBalance(uye.id, Number(earnedGold), "add", 0)
                await Coins.updateOne({ _id: uye.id }, { $push: { "Transfers": { Uye: uye.id, Tutar: earnedGold, Tarih: Date.now(), Islem: `Altın (Doviz) [${spentPara} ${ayarlar.serverName} Parası]` } } }, { upsert: true })
                await recordTrade('buy', earnedGold)
                await message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                msg.delete().catch(err => { })
                await modalInt.reply({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla \`${formatNumber(spentPara)} ${ayarlar.serverName} Parası => ${formatNumber(earnedGold)} Altın\` olarak doviz kuru tarafıyla dönüştürüldü.${remainingPara > 0 ? ` Girdiğin tutarın **${formatNumber(remainingPara)} ${ayarlar.serverName} Parası** çevrilemediği için bakiyende bırakıldı.` : ""}`)] })
                return setCooldown();
            })
            collector.on("end", i => {
                msg.delete().catch(err => { })
                bugDeneme.delete(message.member.id)
            })

        })
    }
};