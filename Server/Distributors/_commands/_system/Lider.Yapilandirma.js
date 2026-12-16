const {
    Client, Message, MessageFlags,
    ButtonBuilder, ButtonStyle, ActionRowBuilder,
    StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
    RoleSelectMenuBuilder, ChannelSelectMenuBuilder, ChannelType,
    ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder,
    SeparatorBuilder, SeparatorSpacingSize
} = require("discord.js");

const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const emojiler = require('../../../../Global/Settings/_emojis.json');
const {
    AREA_ORDER, AREA_META, EMPTY_ROLLER, getLeadershipConfig, isConfigured, applyEmoji
} = require('../../../../Global/Functions/LeadershipPanel.Helper');

function panelShell(guild, title, description, rows = []) {
    const section = new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${guild.emojiGöster(emojiler.tac)} ${title}\n\n${description}`))
        .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/embed/avatars/0.png" } }));
    const container = new ContainerBuilder().addSectionComponents(section);
    if (rows.length) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
        container.addActionRowComponents(...rows);
    }
    return [container];
}

function shortLabel(areaKey) {
    return AREA_META[areaKey].panelTitle.replace(" YÖNETİM PANELİ", "");
}

function buildMainPanel(guild, config) {
    const configured = isConfigured(config.liderlikRoller);
    const configuredCount = AREA_ORDER.filter(k => config.liderlikRoller[k]?.leaderRoleId).length;

    const desc = [
        configured ? `Bu sunucuda LYP sistemi kısmen/tamamen yapılandırılmış (**${configuredCount}/10** alan).` : "Bu sunucunun LYP sistemi henüz yapılandırılmamış.",
        `Log Kanalı: ${config.liderlikLogKanali ? `<#${config.liderlikLogKanali}>` : "\`Ayarlanmamış\`"}`
    ].join("\n");

    const row1 = new ActionRowBuilder().addComponents(
        applyEmoji(new ButtonBuilder().setCustomId("lypy_start").setLabel(configured ? "Yapılandırmayı Düzenle" : "Yapılandırmayı Başlat").setStyle(ButtonStyle.Success), guild, emojiler.Onay),
        applyEmoji(new ButtonBuilder().setCustomId("lypy_view").setLabel("Mevcut Yapılandırma").setStyle(ButtonStyle.Secondary), guild, emojiler.info)
    );
    const row2 = new ActionRowBuilder().addComponents(
        applyEmoji(new ButtonBuilder().setCustomId("lypy_logchannel").setLabel("Log Kanalı Seç").setStyle(ButtonStyle.Secondary), guild, emojiler.saat),
        applyEmoji(new ButtonBuilder().setCustomId("lypy_reset").setLabel("Yapılandırmayı Sıfırla").setStyle(ButtonStyle.Danger), guild, emojiler.Iptal)
    );

    return panelShell(guild, "LYP YAPILANDIRMA", desc, [row1, row2]);
}

function buildAreaListPanel(guild) {
    const options = AREA_ORDER.map(key => new StringSelectMenuOptionBuilder().setLabel(shortLabel(key)).setValue(key));
    const selectRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder().setCustomId("lypy_area_select").setPlaceholder("Yapılandırılacak alanı seçin...").addOptions(options)
    );
    const backRow = new ActionRowBuilder().addComponents(
        applyEmoji(new ButtonBuilder().setCustomId("lypy_back_main").setLabel("Geri").setStyle(ButtonStyle.Secondary), guild, emojiler.geri)
    );
    return panelShell(guild, "ALAN SEÇ", "Rollerini yapılandırmak istediğiniz alanı seçin.", [selectRow, backRow]);
}

function roleMentionOrEmpty(id) {
    return id ? `<@&${id}>` : "`Ayarlanmamış`";
}

function buildAreaConfigPanel(guild, areaKey, values) {
    const meta = AREA_META[areaKey];
    const lines = [
        `**${meta.leaderRoleName}:** ${roleMentionOrEmpty(values.leaderRoleId)}`,
        `**${meta.responsibleRoleName}:** ${roleMentionOrEmpty(values.responsibleRoleId)}`
    ];
    if (meta.hasSupervisor) lines.push(`**${meta.supervisorRoleName}:** ${roleMentionOrEmpty(values.supervisorRoleId)}`);

    const rows = [];
    rows.push(new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder().setCustomId("lypy_role_leader").setPlaceholder(`${meta.leaderRoleName} rolünü seçin...`).setMinValues(1).setMaxValues(1)
    ));
    rows.push(new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder().setCustomId("lypy_role_responsible").setPlaceholder(`${meta.responsibleRoleName} rolünü seçin...`).setMinValues(1).setMaxValues(1)
    ));
    if (meta.hasSupervisor) {
        rows.push(new ActionRowBuilder().addComponents(
            new RoleSelectMenuBuilder().setCustomId("lypy_role_supervisor").setPlaceholder(`${meta.supervisorRoleName} rolünü seçin...`).setMinValues(1).setMaxValues(1)
        ));
    }
    rows.push(new ActionRowBuilder().addComponents(
        applyEmoji(new ButtonBuilder().setCustomId("lypy_save").setLabel("Kaydet").setStyle(ButtonStyle.Success), guild, emojiler.Onay),
        applyEmoji(new ButtonBuilder().setCustomId("lypy_back_arealist").setLabel("Geri").setStyle(ButtonStyle.Secondary), guild, emojiler.geri)
    ));

    return panelShell(guild, `${meta.panelTitle.replace(" YÖNETİM PANELİ", "")} YAPILANDIRMASI`, lines.join("\n"), rows);
}

function buildViewPanel(guild, config) {
    const lines = AREA_ORDER.map(key => {
        const meta = AREA_META[key];
        const v = config.liderlikRoller[key] || {};
        const parts = [`**${shortLabel(key)}** — Lider: ${roleMentionOrEmpty(v.leaderRoleId)}, ${meta.responsibleRoleName.split(" ").pop()}: ${roleMentionOrEmpty(v.responsibleRoleId)}`];
        if (meta.hasSupervisor) parts[0] += `, Denetleyici: ${roleMentionOrEmpty(v.supervisorRoleId)}`;
        return parts[0];
    });
    lines.push("");
    lines.push(`**Log Kanalı:** ${config.liderlikLogKanali ? `<#${config.liderlikLogKanali}>` : "\`Ayarlanmamış\`"}`);

    const backRow = new ActionRowBuilder().addComponents(
        applyEmoji(new ButtonBuilder().setCustomId("lypy_back_main").setLabel("Geri").setStyle(ButtonStyle.Secondary), guild, emojiler.geri)
    );
    return panelShell(guild, "MEVCUT YAPILANDIRMA", lines.join("\n"), [backRow]);
}

function buildLogChannelPanel(guild) {
    const selectRow = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder().setCustomId("lypy_logchannel_select").setPlaceholder("Log kanalını seçin...").addChannelTypes(ChannelType.GuildText).setMinValues(1).setMaxValues(1)
    );
    const backRow = new ActionRowBuilder().addComponents(
        applyEmoji(new ButtonBuilder().setCustomId("lypy_back_main").setLabel("Geri").setStyle(ButtonStyle.Secondary), guild, emojiler.geri)
    );
    return panelShell(guild, "LOG KANALI SEÇ", "Sorumlu/Denetleyici rol işlemlerinin loglanacağı kanalı seçin.", [selectRow, backRow]);
}

function buildResetConfirmPanel(guild) {
    const row = new ActionRowBuilder().addComponents(
        applyEmoji(new ButtonBuilder().setCustomId("lypy_reset_confirm").setLabel("Onayla").setStyle(ButtonStyle.Danger), guild, emojiler.Onay),
        applyEmoji(new ButtonBuilder().setCustomId("lypy_reset_cancel").setLabel("Vazgeç").setStyle(ButtonStyle.Secondary), guild, emojiler.Iptal)
    );
    return panelShell(guild, "YAPILANDIRMAYI SIFIRLA", "Bu sunucunun LYP yapılandırması (tüm Lider/Sorumlu/Denetleyici rolleri ve log kanalı) silinecek. Emin misiniz?", [row]);
}

function missingFieldsText(meta, values) {
    const missing = [];
    if (!values.leaderRoleId) missing.push(meta.leaderRoleName);
    if (!values.responsibleRoleId) missing.push(meta.responsibleRoleName);
    if (meta.hasSupervisor && !values.supervisorRoleId) missing.push(meta.supervisorRoleName);
    return missing;
}

module.exports = {
    Isim: "liderlikyapilandirma",
    Komut: ["lypy"],
    Kullanim: "lypy",
    Aciklama: "LYP sistemini bu sunucu için yapılandırır (sadece Bot Owner).",
    Kategori: "-",
    Extend: true,

    onLoad: function (client) { },

    /**
     * @param {Client} client
     * @param {Message} message
     */
    onRequest: async function (client, message, args) {
        const guild = message.guild;
        const isOwner = Array.isArray(global.sistem?.OWNERS) && global.sistem.OWNERS.includes(message.author.id);
        if (!isOwner) {
            return message.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Bu komutu sadece bot sahibi kullanabilir.` })
                .then(x => setTimeout(() => x.delete().catch(() => { }), 6000));
        }

        let config = await getLeadershipConfig(guild.id);
        // Aktif düzenlenen alan ve o alana ait geçici (henüz kaydedilmemiş) seçimler
        let wizard = { area: null, values: null };

        const panelMsg = await message.reply({ components: buildMainPanel(guild, config), flags: MessageFlags.IsComponentsV2 });
        const collector = panelMsg.createMessageComponentCollector({ time: 900000 });

        collector.on("collect", async (interaction) => {
            try {
                if (interaction.user.id !== message.author.id || !(Array.isArray(global.sistem?.OWNERS) && global.sistem.OWNERS.includes(interaction.user.id))) {
                    return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Bu paneli sadece bot sahibi kullanabilir.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                }

                const id = interaction.customId;

                if (id === "lypy_back_main") {
                    wizard = { area: null, values: null };
                    config = await getLeadershipConfig(guild.id);
                    return interaction.update({ components: buildMainPanel(guild, config) });
                }

                if (id === "lypy_start") {
                    return interaction.update({ components: buildAreaListPanel(guild) });
                }

                if (id === "lypy_view") {
                    config = await getLeadershipConfig(guild.id);
                    return interaction.update({ components: buildViewPanel(guild, config) });
                }

                if (id === "lypy_logchannel") {
                    return interaction.update({ components: buildLogChannelPanel(guild) });
                }

                if (id === "lypy_logchannel_select" && interaction.isChannelSelectMenu()) {
                    const channelId = interaction.values[0];
                    await GUILD_SETTINGS.updateOne({ guildID: guild.id }, { $set: { "Ayarlar.liderlikLogKanali": channelId } }, { upsert: true });
                    config = await getLeadershipConfig(guild.id);
                    await interaction.update({ components: buildMainPanel(guild, config) });
                    return interaction.followUp({ content: `${guild.emojiGöster(emojiler.Onay)} Log kanalı <#${channelId}> olarak ayarlandı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                }

                if (id === "lypy_reset") {
                    return interaction.update({ components: buildResetConfirmPanel(guild) });
                }

                if (id === "lypy_reset_cancel") {
                    config = await getLeadershipConfig(guild.id);
                    return interaction.update({ components: buildMainPanel(guild, config) });
                }

                if (id === "lypy_reset_confirm") {
                    await GUILD_SETTINGS.updateOne({ guildID: guild.id }, { $set: { "Ayarlar.liderlikRoller": EMPTY_ROLLER(), "Ayarlar.liderlikLogKanali": null } }, { upsert: true });
                    wizard = { area: null, values: null };
                    config = await getLeadershipConfig(guild.id);
                    await interaction.update({ components: buildMainPanel(guild, config) });
                    return interaction.followUp({ content: `${guild.emojiGöster(emojiler.Onay)} LYP yapılandırması sıfırlandı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                }

                if (id === "lypy_area_select" && interaction.isStringSelectMenu()) {
                    const area = interaction.values[0];
                    if (!AREA_META[area]) return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Geçersiz alan.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    config = await getLeadershipConfig(guild.id);
                    wizard = { area, values: { ...config.liderlikRoller[area] } };
                    return interaction.update({ components: buildAreaConfigPanel(guild, area, wizard.values) });
                }

                if (id === "lypy_back_arealist") {
                    wizard = { area: null, values: null };
                    return interaction.update({ components: buildAreaListPanel(guild) });
                }

                if (["lypy_role_leader", "lypy_role_responsible", "lypy_role_supervisor"].includes(id) && interaction.isRoleSelectMenu()) {
                    if (!wizard.area) {
                        return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Oturum süresi doldu, lütfen \`.lypy\` komutunu tekrar başlatın.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                    const field = id === "lypy_role_leader" ? "leaderRoleId" : id === "lypy_role_responsible" ? "responsibleRoleId" : "supervisorRoleId";
                    wizard.values[field] = interaction.values[0];
                    return interaction.update({ components: buildAreaConfigPanel(guild, wizard.area, wizard.values) });
                }

                if (id === "lypy_save") {
                    if (!wizard.area) {
                        return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Oturum süresi doldu, lütfen \`.lypy\` komutunu tekrar başlatın.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                    const meta = AREA_META[wizard.area];
                    const missing = missingFieldsText(meta, wizard.values);
                    if (missing.length) {
                        return interaction.reply({
                            content: `${guild.emojiGöster(emojiler.Iptal)} LYP Yapılandırması Eksik\n\n**Eksik:**\n${missing.map(m => `• ${m}`).join("\n")}`,
                            flags: MessageFlags.Ephemeral
                        }).catch(() => { });
                    }

                    const setPayload = { [`Ayarlar.liderlikRoller.${wizard.area}`]: meta.hasSupervisor
                        ? { leaderRoleId: wizard.values.leaderRoleId, responsibleRoleId: wizard.values.responsibleRoleId, supervisorRoleId: wizard.values.supervisorRoleId }
                        : { leaderRoleId: wizard.values.leaderRoleId, responsibleRoleId: wizard.values.responsibleRoleId } };
                    await GUILD_SETTINGS.updateOne({ guildID: guild.id }, { $set: setPayload }, { upsert: true });

                    const savedArea = wizard.area;
                    wizard = { area: null, values: null };
                    config = await getLeadershipConfig(guild.id);
                    await interaction.update({ components: buildMainPanel(guild, config) });
                    return interaction.followUp({ content: `${guild.emojiGöster(emojiler.Onay)} **${shortLabel(savedArea)}** yapılandırması kaydedildi.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                }
            } catch (err) {
                console.error("[LYPY PANEL ERROR]", err?.message || err);
                interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Beklenmedik bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => { });
            }
        });

        collector.on("end", () => {
            const expired = panelShell(guild, "LYP YAPILANDIRMA", `${guild.emojiGöster(emojiler.Iptal)} Oturum süresi doldu. Yeniden başlatmak için \`.lypy\` komutunu tekrar kullanın.`, []);
            panelMsg.edit({ components: expired }).catch(() => { });
        });
    }
};
