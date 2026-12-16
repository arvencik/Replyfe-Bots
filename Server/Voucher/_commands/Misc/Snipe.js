const { Client, Message, MessageFlags, PermissionFlagsBits, ChannelType, SeparatorSpacingSize, ActionRowBuilder, StringSelectMenuBuilder } = require("discord.js");
const { ContainerBuilder, SectionBuilder, ThumbnailBuilder, TextDisplayBuilder, SeparatorBuilder } = require("@discordjs/builders");
const Snipe = require('../../../../Global/Databases/Schemas/Others/Channels.Snipe')
const moment = require('moment');
require("moment-duration-format");
require("moment-timezone");

module.exports = {
    Isim: "snipe",
    Komut: ["snipe"],
    Kullanim: "snipe",
    Aciklama: "Kanalda silinen son mesajları (geçmişe dönük 10 adet) listeler.",
    Kategori: "yönetim",
    Extend: true,

    onLoad: function (client) {
        client.on("messageDelete", async message => {
            if (message.channel.type === ChannelType.DM || !message.guild || !message.author || message.author.bot) return;
            await new Snipe({
                kanalID: message.channel.id,
                yazar: message.author?.id,
                yazilmaTarihi: message.createdTimestamp,
                silinmeTarihi: Date.now(),
                dosya: (message.attachments && message.attachments.size > 0) ? true : false,
                icerik: message.content || "",
                image: (message.attachments && message.attachments.first()) ? message.attachments.first().proxyURL : null
            }).save();
        });
    },

    onRequest: async function (client, message, args) {
        let roller = global.roller || {};
        let emojiler = global.emojiler || {};
        let cevaplar = global.cevaplar || {};

        const isYetkili = message.member.permissions.has(PermissionFlagsBits.Administrator) ||
            (roller.kurucuRolleri && roller.kurucuRolleri.some(x => message.member.roles.cache.has(x))) ||
            (roller.üstYönetimRolleri && roller.üstYönetimRolleri.some(x => message.member.roles.cache.has(x))) ||
            (roller.yönetimRolleri && roller.yönetimRolleri.some(x => message.member.roles.cache.has(x))) ||
            (roller.altYönetimRolleri && roller.altYönetimRolleri.some(x => message.member.roles.cache.has(x))) ||
            (roller.Yetkiler && roller.Yetkiler.some(x => message.member.roles.cache.has(x)));

        if (!isYetkili) {
            return message.reply({ content: cevaplar.noyt || "Yeterli yetkiniz bulunmuyor.", allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        const snipes = await Snipe.find({ kanalID: message.channel.id }).sort({ silinmeTarihi: -1 }).limit(10);
        if (!snipes || snipes.length === 0) {
            const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
            return message.react(iptalEmoji?.id || "❌").catch(() => { });
        }

        const buildSnipeUI = async (data) => {
            const user = data.yazar ? await client.users.fetch(data.yazar).catch(() => null) : null;
            const yazarMention = user ? `<@${user.id}>` : `\`Bilinmeyen Kullanıcı (${data.yazar})\``;
            const avatar = user ? user.displayAvatarURL({ size: 512 }) : "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png";

            let description = `${message.guild.emojiGöster(emojiler.miniicon)} **Yazan Kişi:** ${yazarMention}\n`;
            description += `${message.guild.emojiGöster(emojiler.miniicon)} **Yazılma:** <t:${Math.floor(data.yazilmaTarihi / 1000)}:R>\n`;
            description += `${message.guild.emojiGöster(emojiler.miniicon)} **Silinme:** <t:${Math.floor(data.silinmeTarihi / 1000)}:R>`;

            let contentDisplay = description;
            if (data.icerik) {
                const cleanContent = String(data.icerik).replace(/@/g, '@\u200b');
                contentDisplay += `\n${message.guild.emojiGöster(emojiler.miniicon)} Mesaj İçeriği: **${cleanContent.slice(0, 1500)}${cleanContent.length > 1500 ? "..." : ""}**`;
            }

            const container = new ContainerBuilder()
                .addSectionComponents(new SectionBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(contentDisplay))
                    .setThumbnailAccessory(t => t.setURL(avatar))
                );

            if (data.image) {
                container.addSectionComponents(new SectionBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**Mesaj Eki:**`))
                    .setThumbnailAccessory(t => t.setURL(data.image))
                );
            }
            return container;
        };
        const generateActionRow = async () => {
            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId("snipe_select")
                .setPlaceholder("Silinen mesajları görmek için tıkla!");
            for (let i = 0; i < snipes.length; i++) {
                const s = snipes[i];
                const user = s.yazar ? (client.users.cache.get(s.yazar) || await client.users.fetch(s.yazar).catch(() => null)) : null;
                const tag = user?.username || "Bilinmeyen";
                const time = moment(s.silinmeTarihi).locale("tr").format("HH:mm:ss");

                selectMenu.addOptions({
                    label: `${i + 1}. ${tag.substring(0, 25)} | ${s.icerik ? String(s.icerik).substring(0, 50) : "Ek/Dosya"}`,
                    description: `Saat: ${time}`,
                    value: s._id.toString()
                });
            }
            return new ActionRowBuilder().addComponents(selectMenu);
        };

        const initialContainer = await buildSnipeUI(snipes[0]);
        const initialRow = await generateActionRow();

        // Add menu to container
        initialContainer.addActionRowComponents(initialRow);

        const x = await message.reply({
            components: [initialContainer],
            allowedMentions: { parse: [] },
            flags: 32768
        }).catch(async (err) => {
            console.error('[Snipe Multi Build Error]', err);
            return message.reply({ content: "Gelişmiş Snipe yüklenirken bir hata oluştu.", allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        });

        const filter = (i) => i.user.id === message.author.id;
        const collector = x.createMessageComponentCollector({ filter, time: 15000 });

        collector.on("collect", async (i) => {
            if (i.customId === "snipe_select") {
                const selectedId = i.values[0];
                const selectedData = snipes.find(s => s._id.toString() === selectedId);
                if (selectedData) {
                    const newContainer = await buildSnipeUI(selectedData);
                    const newRow = await generateActionRow();
                    newContainer.addActionRowComponents(newRow);
                    await i.update({
                        components: [newContainer],
                        allowedMentions: { parse: [] }
                    });
                }
            }
        });

        collector.on("end", () => {
            x.delete().catch(() => { });
        });
    }
}
