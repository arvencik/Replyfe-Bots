const {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, TextDisplayBuilder,
    ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags
} = require("discord.js");
const sistem = require("../../../../Global/Settings/_system.json");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const GuildSettings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

function isOwner(userId) {
    const owners = (global.sistem && global.sistem.OWNERS) || sistem.OWNERS || [];
    return owners.includes(userId);
}

function findEmoji(guild, emojiName, fallback) {
    if (!emojiName) return fallback;
    const found = guild.emojiGöster(emojiName);
    return found ? `${found}` : fallback;
}

function emojis(guild) {
    return {
        onay: findEmoji(guild, global.emojiler?.Onay, "✅"),
        iptal: findEmoji(guild, global.emojiler?.Iptal, "❌"),
        para: findEmoji(guild, global.emojiler?.Görev?.Para, "💰"),
        altin: findEmoji(guild, global.emojiler?.Görev?.golds, "🪙")
    };
}

function buildPanelContainer(guild, boostReward, disabled = false) {
    const E = emojis(guild);
    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## ${E.para} Ekonomi Yönetim Paneli`),
            new TextDisplayBuilder().setContent([
                `Bu panel yalnızca bot sahipleri tarafından kullanılabilir.`,
                '',
                `**Güncel Boost Coin Ödülü:** \`${boostReward.toLocaleString()}\` Coin`,
                disabled ? '\n_Panel süresi doldu, tekrar kullanmak için komutu yeniden çalıştırın._' : ''
            ].join('\n'))
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('pyp_reset').setLabel("Coin'leri Sıfırla").setStyle(ButtonStyle.Danger).setDisabled(disabled),
                new ButtonBuilder().setCustomId('pyp_cap').setLabel("Coin Üst Sınırı Uygula").setStyle(ButtonStyle.Primary).setDisabled(disabled),
                new ButtonBuilder().setCustomId('pyp_altin_reset').setLabel("Altınları Sıfırla").setStyle(ButtonStyle.Danger).setDisabled(disabled),
                new ButtonBuilder().setCustomId('pyp_altin_cap').setLabel("Altın Üst Sınırı Uygula").setStyle(ButtonStyle.Primary).setDisabled(disabled),
                new ButtonBuilder().setCustomId('pyp_boost').setLabel("Boost Ödülünü Ayarla").setStyle(ButtonStyle.Secondary).setDisabled(disabled)
            )
        );
}

async function getBoostReward(guildId) {
    const doc = await GuildSettings.findOne({ guildID: guildId }).catch(() => null);
    return (doc?.Ayarlar?.boostCoinOdulu) ?? 500000;
}

let listenerRegistered = false;

module.exports = {
    Isim: "pyp",
    Komut: ["pyp"],
    Kullanim: ".pyp",
    Aciklama: "Ekonomiyi dengelemek için toplu Coin/Altın sıfırlama, Coin/Altın üst sınırı uygulama ve boost coin ödülü ayarlama paneli. (Sadece Bot Sahipleri)",
    Kategori: "owner",
    Extend: true,

    onLoad: function (client) {
        if (listenerRegistered) return;
        listenerRegistered = true;

        client.on('interactionCreate', async (interaction) => {
            if (!interaction.customId || !interaction.customId.startsWith('pyp_')) return;
            if (!interaction.isButton() && !interaction.isModalSubmit()) return;

            const E = emojis(interaction.guild);

            if (!isOwner(interaction.user.id)) {
                return interaction.reply({ content: `${E.iptal} Bu paneli yalnızca bot sahipleri kullanabilir.`, flags: MessageFlags.Ephemeral }).catch(() => {});
            }

            const cid = interaction.customId;

            try {
                // ---- SIFIRLAMA ----
                if (cid === 'pyp_reset') {
                    const confirmRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('pyp_reset_confirm').setLabel("Evet, Sıfırla").setStyle(ButtonStyle.Danger),
                        new ButtonBuilder().setCustomId('pyp_reset_cancel').setLabel("Vazgeç").setStyle(ButtonStyle.Secondary)
                    );
                    return interaction.reply({
                        content: `${E.iptal} **DİKKAT:** Bu işlem sunucudaki **TÜM ÜYELERİN** Coin bakiyesini **0**'a sıfırlayacak. Altın bakiyeleri etkilenmez. Bu geri alınamaz. Emin misin?`,
                        components: [confirmRow],
                        flags: MessageFlags.Ephemeral
                    }).catch(err => console.error('[Pyp] pyp_reset reply hatası:', err));
                }

                if (cid === 'pyp_reset_confirm') {
                    await interaction.deferUpdate().catch(() => {});
                    const result = await Users.updateMany({}, { $set: { Coin: 0 } });
                    return interaction.editReply({
                        content: `${E.onay} **${result.modifiedCount ?? 0}** kullanıcının Coin bakiyesi sıfırlandı.`,
                        components: []
                    }).catch(() => {});
                }

                if (cid === 'pyp_reset_cancel') {
                    return interaction.update({ content: `${E.iptal} İşlem iptal edildi.`, components: [] }).catch(() => {});
                }

                // ---- ALTIN SIFIRLAMA ----
                if (cid === 'pyp_altin_reset') {
                    const confirmRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('pyp_altin_reset_confirm').setLabel("Evet, Sıfırla").setStyle(ButtonStyle.Danger),
                        new ButtonBuilder().setCustomId('pyp_altin_reset_cancel').setLabel("Vazgeç").setStyle(ButtonStyle.Secondary)
                    );
                    return interaction.reply({
                        content: `${E.iptal} **DİKKAT:** Bu işlem sunucudaki **TÜM ÜYELERİN** Altın bakiyesini **0**'a sıfırlayacak. Coin bakiyeleri etkilenmez. Bu geri alınamaz. Emin misin?`,
                        components: [confirmRow],
                        flags: MessageFlags.Ephemeral
                    }).catch(err => console.error('[Pyp] pyp_altin_reset reply hatası:', err));
                }

                if (cid === 'pyp_altin_reset_confirm') {
                    await interaction.deferUpdate().catch(() => {});
                    const result = await Users.updateMany({}, { $set: { Gold: 0 } });
                    return interaction.editReply({
                        content: `${E.onay} **${result.modifiedCount ?? 0}** kullanıcının Altın bakiyesi sıfırlandı.`,
                        components: []
                    }).catch(() => {});
                }

                if (cid === 'pyp_altin_reset_cancel') {
                    return interaction.update({ content: `${E.iptal} İşlem iptal edildi.`, components: [] }).catch(() => {});
                }

                // ---- COIN ÜST SINIRI (yalnızca girilen değerin üstündekiler o değere çekilir, altındakiler değişmez) ----
                if (cid === 'pyp_cap') {
                    const modal = new ModalBuilder()
                        .setCustomId('pyp_cap_modal')
                        .setTitle("Coin Üst Sınırı Uygula")
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder()
                                    .setCustomId("cap_value")
                                    .setLabel("Üst sınır (bu değerin üstü buna çekilir)")
                                    .setStyle(TextInputStyle.Short)
                                    .setPlaceholder("Örn: 50000")
                                    .setRequired(true)
                            )
                        );
                    return interaction.showModal(modal).catch(err => console.error('[Pyp] pyp_cap showModal hatası:', err));
                }

                if (cid === 'pyp_cap_modal' && interaction.isModalSubmit()) {
                    const raw = interaction.fields.getTextInputValue("cap_value");
                    const value = parseInt(raw.replace(/[^0-9]/g, ""), 10);
                    if (isNaN(value) || value < 0) {
                        return interaction.reply({ content: `${E.iptal} Geçerli bir sayı girin.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                    }

                    // Sayım sorgusundan önce defer et — Mongo yeniden bağlanıyorsa bile 3sn sınırını aşmayız.
                    await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});

                    const aboveCount = await Users.countDocuments({ Coin: { $gt: value } }).catch(() => null);

                    const confirmRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId(`pyp_cap_confirm_${value}`).setLabel(`Evet, ${value.toLocaleString()} Üstünü Çek`).setStyle(ButtonStyle.Danger),
                        new ButtonBuilder().setCustomId('pyp_cap_cancel').setLabel("Vazgeç").setStyle(ButtonStyle.Secondary)
                    );
                    return interaction.editReply({
                        content: [
                            `${E.iptal} **DİKKAT:** Coin bakiyesi **${value.toLocaleString()}**'ın üzerinde olan${aboveCount !== null ? ` **${aboveCount}**` : ''} kullanıcının bakiyesi **${value.toLocaleString()}**'a çekilecek.`,
                            `Bu değerin altında/eşit olan kullanıcıların bakiyesine **dokunulmayacak**.`,
                            '',
                            `Emin misin?`
                        ].join('\n'),
                        components: [confirmRow]
                    }).catch(() => {});
                }

                if (cid.startsWith('pyp_cap_confirm_')) {
                    await interaction.deferUpdate().catch(() => {});
                    const value = parseInt(cid.split('_').pop(), 10);
                    const result = await Users.updateMany({ Coin: { $gt: value } }, { $set: { Coin: value } });
                    return interaction.editReply({
                        content: `${E.onay} **${result.modifiedCount ?? 0}** kullanıcının bakiyesi **${value.toLocaleString()}**'ın üzerindeydi, hepsi **${value.toLocaleString()}**'a çekildi. Bu değerin altındaki kullanıcılar etkilenmedi.`,
                        components: []
                    }).catch(() => {});
                }

                if (cid === 'pyp_cap_cancel') {
                    return interaction.update({ content: `${E.iptal} İşlem iptal edildi.`, components: [] }).catch(() => {});
                }

                // ---- ALTIN ÜST SINIRI (yalnızca girilen değerin üstündekiler o değere çekilir, altındakiler değişmez) ----
                if (cid === 'pyp_altin_cap') {
                    const modal = new ModalBuilder()
                        .setCustomId('pyp_altin_cap_modal')
                        .setTitle("Altın Üst Sınırı Uygula")
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder()
                                    .setCustomId("cap_value")
                                    .setLabel("Üst sınır (bu değerin üstü buna çekilir)")
                                    .setStyle(TextInputStyle.Short)
                                    .setPlaceholder("Örn: 100")
                                    .setRequired(true)
                            )
                        );
                    return interaction.showModal(modal).catch(err => console.error('[Pyp] pyp_altin_cap showModal hatası:', err));
                }

                if (cid === 'pyp_altin_cap_modal' && interaction.isModalSubmit()) {
                    const raw = interaction.fields.getTextInputValue("cap_value");
                    const value = parseInt(raw.replace(/[^0-9]/g, ""), 10);
                    if (isNaN(value) || value < 0) {
                        return interaction.reply({ content: `${E.iptal} Geçerli bir sayı girin.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                    }

                    // Sayım sorgusundan önce defer et — Mongo yeniden bağlanıyorsa bile 3sn sınırını aşmayız.
                    await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});

                    const aboveCount = await Users.countDocuments({ Gold: { $gt: value } }).catch(() => null);

                    const confirmRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId(`pyp_altin_cap_confirm_${value}`).setLabel(`Evet, ${value.toLocaleString()} Üstünü Çek`).setStyle(ButtonStyle.Danger),
                        new ButtonBuilder().setCustomId('pyp_altin_cap_cancel').setLabel("Vazgeç").setStyle(ButtonStyle.Secondary)
                    );
                    return interaction.editReply({
                        content: [
                            `${E.iptal} **DİKKAT:** Altın bakiyesi **${value.toLocaleString()}**'ın üzerinde olan${aboveCount !== null ? ` **${aboveCount}**` : ''} kullanıcının bakiyesi **${value.toLocaleString()}**'a çekilecek.`,
                            `Bu değerin altında/eşit olan kullanıcıların bakiyesine **dokunulmayacak**.`,
                            '',
                            `Emin misin?`
                        ].join('\n'),
                        components: [confirmRow]
                    }).catch(() => {});
                }

                if (cid.startsWith('pyp_altin_cap_confirm_')) {
                    await interaction.deferUpdate().catch(() => {});
                    const value = parseInt(cid.split('_').pop(), 10);
                    const result = await Users.updateMany({ Gold: { $gt: value } }, { $set: { Gold: value } });
                    return interaction.editReply({
                        content: `${E.onay} **${result.modifiedCount ?? 0}** kullanıcının Altın bakiyesi **${value.toLocaleString()}**'ın üzerindeydi, hepsi **${value.toLocaleString()}**'a çekildi. Bu değerin altındaki kullanıcılar etkilenmedi.`,
                        components: []
                    }).catch(() => {});
                }

                if (cid === 'pyp_altin_cap_cancel') {
                    return interaction.update({ content: `${E.iptal} İşlem iptal edildi.`, components: [] }).catch(() => {});
                }

                // ---- BOOST ÖDÜLÜ ----
                if (cid === 'pyp_boost') {
                    // DB'ye gitmeden global cache'ten oku — showModal() 3sn içinde çağrılmalı,
                    // Mongo bağlantısı kesikken bekleyen bir sorgu bu süreyi aşıp "etkileşim başarısız" hatasına yol açabilir.
                    const currentBoostReward = (global.ayarlar && global.ayarlar.boostCoinOdulu) ?? 500000;
                    const modal = new ModalBuilder()
                        .setCustomId('pyp_boost_modal')
                        .setTitle("Boost Coin Ödülünü Ayarla")
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder()
                                    .setCustomId("boost_value")
                                    .setLabel("Boost başına verilecek Coin miktarı")
                                    .setStyle(TextInputStyle.Short)
                                    .setPlaceholder("Örn: 500000")
                                    .setValue(String(currentBoostReward))
                                    .setRequired(true)
                            )
                        );
                    return interaction.showModal(modal).catch(err => console.error('[Pyp] pyp_boost showModal hatası:', err));
                }

                if (cid === 'pyp_boost_modal' && interaction.isModalSubmit()) {
                    const raw = interaction.fields.getTextInputValue("boost_value");
                    const value = parseInt(raw.replace(/[^0-9]/g, ""), 10);
                    if (isNaN(value) || value < 0) {
                        return interaction.reply({ content: `${E.iptal} Geçerli bir sayı girin.`, flags: MessageFlags.Ephemeral }).catch(() => {});
                    }

                    await GuildSettings.findOneAndUpdate(
                        { guildID: interaction.guild.id },
                        { $set: { [`Ayarlar.boostCoinOdulu`]: value } },
                        { upsert: true }
                    );
                    if (global.ayarlar) global.ayarlar.boostCoinOdulu = value;

                    return interaction.reply({
                        content: `${E.onay} Boost coin ödülü **${value.toLocaleString()}** olarak ayarlandı. Sunucuya bundan sonra boost atan üyelere otomatik olarak bu miktar verilecek.`,
                        flags: MessageFlags.Ephemeral
                    }).catch(() => {});
                }
            } catch (err) {
                console.error('[Pyp] Panel işlemi hatası:', err);
                if (interaction.deferred || interaction.replied) {
                    interaction.editReply({ content: `${E.iptal} Bir hata oluştu: \`${err.message}\`` }).catch(() => {});
                } else {
                    interaction.reply({ content: `${E.iptal} Bir hata oluştu: \`${err.message}\``, flags: MessageFlags.Ephemeral }).catch(() => {});
                }
            }
        });
    },

    onRequest: async function (client, message, args) {
        const E = emojis(message.guild);

        if (!isOwner(message.author.id)) {
            return message.reply({ content: `${E.iptal} Bu komutu yalnızca bot sahipleri kullanabilir.` })
                .then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
        }

        const boostReward = await getBoostReward(message.guild.id);

        const panelMsg = await message.reply({
            components: [buildPanelContainer(message.guild, boostReward)],
            flags: MessageFlags.IsComponentsV2
        });

        setTimeout(() => {
            panelMsg.edit({ components: [buildPanelContainer(message.guild, boostReward, true)] }).catch(() => {});
        }, 10 * 60 * 1000);
    }
};
