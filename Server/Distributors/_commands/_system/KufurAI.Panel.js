const { Client, Message, MessageFlags, ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } = require("discord.js");
const { trainNew, removeTrained, getStats, debugCheck, setThreshold } = require('../../../../Global/Functions/ProfanityAI');
const TrainingData = require('../../../../Global/Databases/Schemas/Guards/AI.Training.Data');

module.exports = {
    Isim: "küfürpanel",
    Komut: ["küfürpanel", "kufurpanel", "wordfilterpanel"],
    Kullanim: "küfürpanel",
    Aciklama: "Küfür/kelime filtresini butonlarla yönetmeyi sağlayan panel.",
    Kategori: "yönetim",
    Extend: false,

    onLoad: function (client) { },

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String>} args
    */
    onRequest: async function (client, message, args) {
        if (!message.member.permissions.has(0x8n)) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu kullanmak için **Yönetici** yetkisine sahip olmalısınız.`, flags: MessageFlags.Ephemeral });
        }

        const buildContent = async () => {
            const s = getStats();
            const dbSayisi = await TrainingData.countDocuments({});
            const kufurKatkisi = await TrainingData.countDocuments({ label: 'profane' });
            const temizKatkisi = await TrainingData.countDocuments({ label: 'clean' });
            return `## ${message.guild.emojiGöster(emojiler.staff)} Küfür/Kelime Filtresi Paneli

**Durum:** ${s.ready ? `Hazır ${message.guild.emojiGöster(emojiler.Onay)}` : `Isınıyor ${message.guild.emojiGöster(emojiler.Iptal)}`}
**Sözlük Boyutu:** \`${s.vocabSize}\` özellik
**Küfür Eşiği:** \`%${(s.threshold * 100).toFixed(0)}\`
**Staff Katkısı:** \`${kufurKatkisi}\` küfür örneği, \`${temizKatkisi}\` temiz örnek (Toplam DB: \`${dbSayisi}\`)

Aşağıdaki butonlarla küfür/temiz örnek ekleyebilir, metin test edebilir, eşiği ayarlayabilir veya kayıtlı örnekleri silebilirsiniz.`;
        };

        const rows = () => [
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("kufur_ekle").setLabel("➕ Küfür Ekle").setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId("kufur_temiz").setLabel("✅ Temiz Ekle").setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId("kufur_kontrol").setLabel("🔍 Kontrol Et").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId("kufur_esik").setLabel("🎚️ Eşik Ayarla").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId("kufur_kapat").setLabel("Kapat").setStyle(ButtonStyle.Danger),
            ),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("kufur_liste_yenile").setLabel("📋 Son Örnekleri Sil (Menü)").setStyle(ButtonStyle.Secondary),
            ),
        ];

        const render = async () => {
            const section = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(await buildContent()))
                .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png" } }));
            return [
                new ContainerBuilder()
                    .addSectionComponents(section)
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addActionRowComponents(rows()[0])
                    .addActionRowComponents(rows()[1]),
            ];
        };

        const msg = await message.reply({ components: await render(), flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });

        const panelIds = ['kufur_ekle', 'kufur_temiz', 'kufur_kontrol', 'kufur_esik', 'kufur_kapat', 'kufur_liste_yenile', 'kufur_liste_select'];
        const filter = (i) => i.user.id === message.member.id && panelIds.includes(i.customId);
        const collector = msg.createMessageComponentCollector({ filter, time: 180000 });
        collector.on('end', () => msg.delete().catch(() => { }));

        collector.on('collect', async (i) => {
            if (i.customId === 'kufur_kapat') {
                await i.deferUpdate().catch(() => { });
                collector.stop();
                return msg.delete().catch(() => { });
            }

            if (i.customId === 'kufur_liste_yenile') {
                await i.deferUpdate().catch(() => { });
                const rowsDb = await TrainingData.find({}).sort({ addedAt: -1 }).limit(25).lean();
                if (!rowsDb.length) return;
                const select = new StringSelectMenuBuilder()
                    .setCustomId('kufur_liste_select')
                    .setPlaceholder('Silmek istediğin örnekleri seç...')
                    .setMinValues(1)
                    .setMaxValues(Math.min(rowsDb.length, 25))
                    .addOptions(rowsDb.map(r => ({
                        label: `${r.label === 'profane' ? '🔴' : '🟢'} ${String(r.text).slice(0, 90)}`,
                        value: String(r._id),
                    })));
                const selectRow = new ActionRowBuilder().addComponents(select);
                const content = await render();
                content[0].addActionRowComponents(selectRow);
                return msg.edit({ components: content, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
            }

            if (i.customId === 'kufur_liste_select') {
                await i.deferUpdate().catch(() => { });
                await TrainingData.deleteMany({ _id: { $in: i.values } });
                return msg.edit({ components: await render(), flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
            }

            if (['kufur_ekle', 'kufur_temiz', 'kufur_kontrol', 'kufur_esik'].includes(i.customId)) {
                const { ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
                let modal, modalId;

                if (i.customId === 'kufur_ekle') {
                    modalId = 'kufur_ekle_submit';
                    modal = new ModalBuilder().setCustomId(modalId).setTitle('Küfür Örneği Ekle').addComponents(
                        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('metin').setLabel('Küfürlü Metin').setStyle(TextInputStyle.Paragraph).setRequired(true))
                    );
                } else if (i.customId === 'kufur_temiz') {
                    modalId = 'kufur_temiz_submit';
                    modal = new ModalBuilder().setCustomId(modalId).setTitle('Temiz Örnek Ekle').addComponents(
                        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('metin').setLabel('Temiz Metin').setStyle(TextInputStyle.Paragraph).setRequired(true))
                    );
                } else if (i.customId === 'kufur_kontrol') {
                    modalId = 'kufur_kontrol_submit';
                    modal = new ModalBuilder().setCustomId(modalId).setTitle('Metni Test Et').addComponents(
                        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('metin').setLabel('Test Edilecek Metin').setStyle(TextInputStyle.Paragraph).setRequired(true))
                    );
                } else if (i.customId === 'kufur_esik') {
                    const s = getStats();
                    modalId = 'kufur_esik_submit';
                    modal = new ModalBuilder().setCustomId(modalId).setTitle('Küfür Eşiği Ayarla').addComponents(
                        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('deger').setLabel('Eşik (0.50 - 0.99)').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(s.threshold)))
                    );
                }

                await i.showModal(modal).catch(() => { });
                const submitted = await i.awaitModalSubmit({ time: 60000, filter: m => m.user.id === message.member.id && m.customId === modalId }).catch(() => null);
                if (!submitted) return;
                await submitted.deferUpdate().catch(() => { });

                const iptal = message.guild.emojiGöster(emojiler.Iptal) || '';
                const onay = message.guild.emojiGöster(emojiler.Onay) || '';

                if (submitted.customId === 'kufur_ekle_submit') {
                    const metin = submitted.fields.getTextInputValue('metin').trim();
                    await trainNew(metin, 'profane', message.author.id, message.guild.id);
                    await submitted.followUp({ content: `${onay} Küfür örneği eklendi: \`${metin}\``, flags: MessageFlags.Ephemeral }).catch(() => { });
                } else if (submitted.customId === 'kufur_temiz_submit') {
                    const metin = submitted.fields.getTextInputValue('metin').trim();
                    await trainNew(metin, 'clean', message.author.id, message.guild.id);
                    await submitted.followUp({ content: `${onay} Temiz örnek eklendi: \`${metin}\``, flags: MessageFlags.Ephemeral }).catch(() => { });
                } else if (submitted.customId === 'kufur_kontrol_submit') {
                    const metin = submitted.fields.getTextInputValue('metin').trim();
                    const sonuc = await debugCheck(metin);
                    await submitted.followUp({
                        content: `**Sonuç:** ${sonuc.isProfane ? `🔴 KÜFÜR` : `🟢 TEMİZ`} — Güven: \`%${(sonuc.confidence * 100).toFixed(1)}\` (Eşik: \`%${(sonuc.threshold * 100).toFixed(0)}\`)`,
                        flags: MessageFlags.Ephemeral
                    }).catch(() => { });
                } else if (submitted.customId === 'kufur_esik_submit') {
                    const deger = parseFloat(submitted.fields.getTextInputValue('deger'));
                    if (isNaN(deger) || deger < 0.5 || deger > 0.99) {
                        return submitted.followUp({ content: `${iptal} Geçersiz eşik. 0.50 ile 0.99 arasında olmalı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                    setThreshold(deger);
                    await submitted.followUp({ content: `${onay} Küfür eşiği \`%${(deger * 100).toFixed(0)}\` olarak ayarlandı. (Not: Bu değişiklik bot yeniden başlatılana kadar geçerlidir.)`, flags: MessageFlags.Ephemeral }).catch(() => { });
                }

                return msg.edit({ components: await render(), flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
            }
        });
    }
};
