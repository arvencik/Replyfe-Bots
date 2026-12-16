const {
    Client, Message, MessageFlags, PermissionFlagsBits,
    ButtonBuilder, ButtonStyle, ActionRowBuilder,
    UserSelectMenuBuilder,
    ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder,
    SeparatorBuilder, SeparatorSpacingSize
} = require("discord.js");
const moment = require('moment');
require('moment-timezone');

const emojiler = require('../../../../Global/Settings/_emojis.json');
const {
    AREA_META, getLeadershipConfig, isConfigured, findMemberAreas,
    emojiId, applyEmoji, membersList
} = require('../../../../Global/Functions/LeadershipPanel.Helper');

function buildAreaPanelComponents(guild, areaKey, meta, roleIds) {
    const uyeIcon = guild.emojiGöster(emojiler.uye);
    const tacIcon = guild.emojiGöster(emojiler.tac);

    const responsibleMembers = membersList(guild, roleIds.responsibleRoleId);
    const supervisorMembers = meta.hasSupervisor ? membersList(guild, roleIds.supervisorRoleId) : [];

    const lines = [`## ${tacIcon} ${meta.panelTitle}`, ""];

    if (meta.hasSupervisor) {
        lines.push(`**${meta.supervisorListLabel}:**`);
        lines.push(supervisorMembers.length ? supervisorMembers.map(m => `${uyeIcon} ${m}`).join("\n") : "`Kimse yok`");
        lines.push("");
    }

    lines.push(`**${meta.responsibleListLabel}:**`);
    lines.push(responsibleMembers.length ? responsibleMembers.map(m => `${uyeIcon} ${m}`).join("\n") : "`Kimse yok`");

    const section = new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join("\n")))
        .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/embed/avatars/0.png" } }));

    const container = new ContainerBuilder().addSectionComponents(section);
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

    const responsibleWord = meta.responsibleButtonWord;
    const addRow = new ActionRowBuilder().addComponents(
        applyEmoji(new ButtonBuilder().setCustomId(`lyp:responsible:add:${areaKey}`).setLabel(`${responsibleWord} Ekle`).setStyle(ButtonStyle.Success), guild, emojiler.Onay)
    );
    const removeRow = new ActionRowBuilder().addComponents(
        applyEmoji(new ButtonBuilder().setCustomId(`lyp:responsible:remove:${areaKey}`).setLabel(`${responsibleWord} Çıkar`).setStyle(ButtonStyle.Danger), guild, emojiler.Iptal)
    );

    if (meta.hasSupervisor) {
        addRow.addComponents(
            applyEmoji(new ButtonBuilder().setCustomId(`lyp:supervisor:add:${areaKey}`).setLabel("Denetleyici Ekle").setStyle(ButtonStyle.Success), guild, emojiler.Onay)
        );
        removeRow.addComponents(
            applyEmoji(new ButtonBuilder().setCustomId(`lyp:supervisor:remove:${areaKey}`).setLabel("Denetleyici Çıkar").setStyle(ButtonStyle.Danger), guild, emojiler.Iptal)
        );
    }

    container.addActionRowComponents(addRow, removeRow);
    return container;
}

function buildAreaPickerComponents(guild, areas) {
    const tacIcon = guild.emojiGöster(emojiler.tac);
    const container = new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## ${tacIcon} YÖNETİM ALANI SEÇ\n\nBirden fazla Lider rolüne sahipsiniz. Yönetmek istediğiniz alanı seçin.`)
    );
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

    const rows = [];
    for (let i = 0; i < areas.length; i += 5) {
        const chunk = areas.slice(i, i + 5);
        rows.push(new ActionRowBuilder().addComponents(
            chunk.map(areaKey => new ButtonBuilder().setCustomId(`lyp:pick:${areaKey}`).setLabel(AREA_META[areaKey].panelTitle.replace(" YÖNETİM PANELİ", "")).setStyle(ButtonStyle.Primary))
        ));
    }
    container.addActionRowComponents(...rows);
    return container;
}

function buildSelectComponents(guild, areaKey, meta, tier, action) {
    const tierWord = tier === "responsible" ? meta.responsibleButtonWord : "Denetleyici";
    const actionWord = action === "add" ? "eklemek" : "çıkarmak";
    const content = `## ${guild.emojiGöster(emojiler.tac)} ${meta.panelTitle}\n\n${tierWord} olarak ${actionWord} istediğiniz kullanıcıyı seçin.`;

    const container = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(content));
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

    const selectRow = new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder()
            .setCustomId(`lyp:select:${tier}:${action}:${areaKey}`)
            .setPlaceholder(`${tierWord} olarak ${actionWord} istediğiniz kullanıcıyı seçin.`)
            .setMinValues(1)
            .setMaxValues(1)
    );
    const backRow = new ActionRowBuilder().addComponents(
        applyEmoji(new ButtonBuilder().setCustomId(`lyp:back:${areaKey}`).setLabel("Geri").setStyle(ButtonStyle.Secondary), guild, emojiler.geri)
    );

    container.addActionRowComponents(selectRow, backRow);
    return container;
}

async function sendLeadershipLog(guild, logKanalId, meta, action, targetMember, leaderMember) {
    try {
        if (!logKanalId) return;
        const logChannel = guild.channels.cache.get(logKanalId);
        if (!logChannel) return;

        const tarih = moment(Date.now()).tz("Europe/Istanbul").format("M/D/YYYY HH:mm");
        const actionLabel = action === "add" ? "Sorumluluk / Denetleyicilik Verilen" : "Sorumluluk / Denetleyicilik Çıkarılan";
        const leaderLabel = action === "add" ? "Veren Lider" : "Çıkaran Lider";

        const content = [
            `**Alan :** ${meta.logAreaName}`,
            `**${actionLabel} :** ${targetMember}`,
            `**${leaderLabel} :** ${leaderMember}`
        ].join("\n");

        const container = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(content));
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${tarih}`));

        await logChannel.send({ components: [container], flags: MessageFlags.IsComponentsV2 });
    } catch (err) {
        console.error("[LYP LOG ERROR]", err?.message || err);
    }
}

module.exports = {
    Isim: "liderlikyonetimpaneli",
    Komut: ["lyp"],
    Kullanim: "lyp",
    Aciklama: "Sahip olduğunuz Lider rolüne ait yönetim panelini açar.",
    Kategori: "Yönetim",
    Extend: true,
    Everyone: true,

    onLoad: function (client) { },

    /**
     * @param {Client} client
     * @param {Message} message
     */
    onRequest: async function (client, message, args) {
        const guild = message.guild;
        const config = await getLeadershipConfig(guild.id);

        if (!isConfigured(config.liderlikRoller)) {
            return message.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} LYP sistemi bu sunucuda yapılandırılmamış. Bot sahibi \`.lypy\` ile kurulumu tamamlamalı.` })
                .then(x => setTimeout(() => x.delete().catch(() => { }), 10000));
        }

        const areas = findMemberAreas(message.member, config.liderlikRoller);
        if (areas.length === 0) {
            return message.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Bu komutu kullanabilmek için yapılandırılmış bir **Lider** rolüne sahip olmalısınız.` })
                .then(x => setTimeout(() => x.delete().catch(() => { }), 8000));
        }

        let currentArea = areas.length === 1 ? areas[0] : null;
        const initialComponents = currentArea
            ? [buildAreaPanelComponents(guild, currentArea, AREA_META[currentArea], config.liderlikRoller[currentArea])]
            : [buildAreaPickerComponents(guild, areas)];

        const panelMsg = await message.reply({ components: initialComponents, flags: MessageFlags.IsComponentsV2 });
        const collector = panelMsg.createMessageComponentCollector({ time: 600000 });

        collector.on("collect", async (interaction) => {
            try {
                if (interaction.user.id !== message.author.id) {
                    return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Bu paneli sadece açan kişi kullanabilir.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                }

                // Her interaction'da config ve üyelik taze şekilde tekrar okunur (customId manipülasyonuna karşı savunma).
                const freshConfig = await getLeadershipConfig(guild.id);
                const freshMember = await guild.members.fetch(message.author.id).catch(() => null);
                if (!freshMember) {
                    return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Üyelik bilgisi doğrulanamadı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                }
                const freshAreas = findMemberAreas(freshMember, freshConfig.liderlikRoller);

                const parts = interaction.customId.split(":");

                // lyp:pick:<area> → alan seçim panelinden alan paneline geç
                if (parts[1] === "pick") {
                    const area = parts[2];
                    if (!freshAreas.includes(area)) {
                        return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Bu alanı yönetme yetkiniz bulunmuyor.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                    currentArea = area;
                    await interaction.update({ components: [buildAreaPanelComponents(guild, area, AREA_META[area], freshConfig.liderlikRoller[area])] });
                    return;
                }

                // lyp:back:<area> → seçim ekranından alan paneline dön
                if (parts[1] === "back") {
                    const area = parts[2];
                    if (!freshAreas.includes(area)) {
                        return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Bu alanı yönetme yetkiniz artık bulunmuyor.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                    await interaction.update({ components: [buildAreaPanelComponents(guild, area, AREA_META[area], freshConfig.liderlikRoller[area])] });
                    return;
                }

                // lyp:<tier>:<action>:<area> → butona basınca seçim ekranına geç
                if (interaction.isButton()) {
                    const [, tier, action, area] = parts;
                    if (!["responsible", "supervisor"].includes(tier) || !["add", "remove"].includes(action)) {
                        return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Geçersiz işlem.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                    if (!freshAreas.includes(area)) {
                        return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Bu alanı yönetme yetkiniz bulunmuyor.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                    const meta = AREA_META[area];
                    if (tier === "supervisor" && !meta.hasSupervisor) {
                        return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Bu alanda Denetleyici rolü bulunmuyor.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                    await interaction.update({ components: [buildSelectComponents(guild, area, meta, tier, action)] });
                    return;
                }

                // lyp:select:<tier>:<action>:<area> → UserSelectMenu seçimi yapıldı
                if (interaction.isUserSelectMenu()) {
                    const [, , tier, action, area] = parts;
                    if (!["responsible", "supervisor"].includes(tier) || !["add", "remove"].includes(action)) {
                        return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Geçersiz işlem.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                    if (!freshAreas.includes(area)) {
                        return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Bu alanı yönetme yetkiniz bulunmuyor.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }
                    const meta = AREA_META[area];
                    if (tier === "supervisor" && !meta.hasSupervisor) {
                        return interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Bu alanda Denetleyici rolü bulunmuyor.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                    }

                    const roleIds = freshConfig.liderlikRoller[area];
                    const roleId = tier === "responsible" ? roleIds.responsibleRoleId : roleIds.supervisorRoleId;
                    const roleName = tier === "responsible" ? meta.responsibleRoleName : meta.supervisorRoleName;
                    if (!roleId) {
                        await interaction.deferUpdate().catch(() => { });
                        await interaction.followUp({ content: `${guild.emojiGöster(emojiler.Iptal)} Config hatası: bu alan için rol ID'si ayarlanmamış. Bot sahibi \`.lypy\` ile tamamlamalı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }
                    const role = guild.roles.cache.get(roleId);
                    if (!role) {
                        await interaction.deferUpdate().catch(() => { });
                        await interaction.followUp({ content: `${guild.emojiGöster(emojiler.Iptal)} Config hatası: \`${roleName}\` rolü sunucuda bulunamadı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }

                    const targetMember = interaction.members?.first() || (await guild.members.fetch(interaction.values[0]).catch(() => null));
                    if (!targetMember) {
                        await interaction.deferUpdate().catch(() => { });
                        await interaction.followUp({ content: `${guild.emojiGöster(emojiler.Iptal)} Seçilen kullanıcı sunucuda bulunamadı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }
                    if (targetMember.user.bot) {
                        await interaction.deferUpdate().catch(() => { });
                        await interaction.followUp({ content: `${guild.emojiGöster(emojiler.Iptal)} Bot kullanıcılarını seçemezsiniz.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }

                    const botMember = guild.members.me;
                    if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles) || botMember.roles.highest.position <= role.position) {
                        await interaction.deferUpdate().catch(() => { });
                        await interaction.followUp({ content: `${guild.emojiGöster(emojiler.Iptal)} Botun \`${roleName}\` rolünü yönetecek yetkisi/rol konumu yetersiz.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }

                    const hasRole = targetMember.roles.cache.has(roleId);
                    if (action === "add" && hasRole) {
                        await interaction.deferUpdate().catch(() => { });
                        await interaction.followUp({ content: `${guild.emojiGöster(emojiler.info)} ${targetMember} zaten **${roleName}**.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }
                    if (action === "remove" && !hasRole) {
                        await interaction.deferUpdate().catch(() => { });
                        await interaction.followUp({ content: `${guild.emojiGöster(emojiler.info)} ${targetMember} zaten **${roleName}** değil.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }

                    await interaction.deferUpdate().catch(() => { });
                    try {
                        if (action === "add") await targetMember.roles.add(roleId, `Liderlik Yönetim Paneli — ${freshMember.user.tag} tarafından`);
                        else await targetMember.roles.remove(roleId, `Liderlik Yönetim Paneli — ${freshMember.user.tag} tarafından`);
                    } catch (err) {
                        console.error("[LYP ROLE ERROR]", err?.message || err);
                        await interaction.followUp({ content: `${guild.emojiGöster(emojiler.Iptal)} Rol işlemi sırasında bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                        return;
                    }

                    await interaction.followUp({
                        content: `${guild.emojiGöster(emojiler.Onay)} ${targetMember} **${roleName}** olarak ${action === "add" ? "eklendi" : "çıkarıldı"}.`,
                        flags: MessageFlags.Ephemeral
                    }).catch(() => { });

                    await panelMsg.edit({ components: [buildAreaPanelComponents(guild, area, meta, roleIds)] }).catch(() => { });

                    await sendLeadershipLog(guild, freshConfig.liderlikLogKanali, meta, action, targetMember, freshMember);
                    return;
                }
            } catch (err) {
                console.error("[LYP PANEL ERROR]", err?.message || err);
                interaction.reply({ content: `${guild.emojiGöster(emojiler.Iptal)} Beklenmedik bir hata oluştu.`, flags: MessageFlags.Ephemeral }).catch(() => { });
            }
        });

        collector.on("end", () => {
            const expiredContainer = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${guild.emojiGöster(emojiler.tac)} LYP\n\n${guild.emojiGöster(emojiler.Iptal)} Panel süresi doldu. Yeniden açmak için \`.lyp\` komutunu tekrar kullanın.`));
            panelMsg.edit({ components: [expiredContainer] }).catch(() => { });
        });
    }
};
