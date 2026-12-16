const {
    PermissionFlagsBits, MessageFlags, ButtonBuilder, ButtonStyle,
    ActionRowBuilder, StringSelectMenuBuilder, RoleSelectMenuBuilder, UserSelectMenuBuilder,
    ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize,
    SectionBuilder, ThumbnailBuilder
} = require('discord.js');
const TempRole = require('../../../../Global/Databases/Schemas/Global.TempRoles');
const moment = require('moment');

module.exports = {
    Isim: "temprole",
    Komut: ["sürelirol", "temp-role", "rolsüreli"],
    Kullanim: "temprole <@arven/ID | list | toplu>",
    Aciklama: "Belirtilen üyeye menü üzerinden süreli rol verir.",
    Kategori: "kurucu",
    Extend: true,

    onLoad: async function (client) {
        // Bot restart: kaçırılan expired rolleri anında temizle
        try {
            const now = new Date();
            const expiredRoles = await TempRole.find({ expiresAt: { $lte: now } });
            if (expiredRoles.length > 0) {
                const guild = client.guilds.cache.get(sistem.SERVER.ID);
                if (guild) {
                    for (const entry of expiredRoles) {
                        const member = await guild.members.fetch(entry.userID).catch(() => null);
                        if (member) {
                            await member.roles.remove(entry.roleID).catch(() => { });
                        }
                        await TempRole.deleteOne({ _id: entry._id });

                        // Log: süre doldu
                        sendTempRoleLog(guild, {
                            type: 'expired',
                            userID: entry.userID,
                            roleID: entry.roleID,
                            expiresAt: entry.expiresAt
                        });
                    }
                    console.log(`[TEMP-ROLE] Startup cleanup: ${expiredRoles.length} expired role(s) removed.`);
                }
            }
        } catch (err) {
            console.error('[TEMP-ROLE] Startup cleanup error:', err);
        }

        setInterval(async () => {
            const now = new Date();
            const expiredRoles = await TempRole.find({ expiresAt: { $lte: now } });
            if (expiredRoles.length > 0) {
                const guild = client.guilds.cache.get(sistem.SERVER.ID);
                if (!guild) return;

                for (const entry of expiredRoles) {
                    const member = await guild.members.fetch(entry.userID).catch(() => null);
                    if (member) {
                        await member.roles.remove(entry.roleID).catch(() => { });
                    }
                    await TempRole.deleteOne({ _id: entry._id });

                    sendTempRoleLog(guild, {
                        type: 'expired',
                        userID: entry.userID,
                        roleID: entry.roleID,
                        expiresAt: entry.expiresAt
                    });
                }
            }
        }, 1000 * 60);
    },

    onRequest: async function (client, message, args) {
        const g = message.guild;
        const e = (key) => g.emojiGöster(emojiler[key]) || '';
        const eId = (key) => g.emojiGöster(emojiler[key])?.id;

        if (!message.member.permissions.has(PermissionFlagsBits.ManageRoles) && !sistem.OWNERS.includes(message.author.id)) {
            return message.reply({ content: cevaplar.noyt }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        // === .temprole list ===
        if (args[0] === 'list' || args[0] === 'liste') {
            return handleList(client, message, g, e);
        }

        // === .temprole toplu (Bulk) ===
        if (args[0] === 'toplu' || args[0] === 'bulk') {
            return handleBulk(client, message, g, e);
        }

        const target = message.mentions.members.first() || (args[0] ? await g.members.fetch(args[0]).catch(() => null) : null);
        if (!target) return message.reply(`${e('Iptal')} Geçerli bir üye belirtmelisiniz. \`.temprole @arven\` / \`.temprole list\` / \`.temprole toplu\``);

        let selectedRoles = [];
        let selectedDuration = null;
        let selectedExtendIdx = 0;

        const existingRoles = await TempRole.find({ guildID: g.id, userID: target.id });

        const durationOptions = [
            { label: '30 Dakika', description: '30 dakika boyunca rol verilir', value: '30m' },
            { label: '1 Saat', description: '1 saat boyunca rol verilir', value: '1h' },
            { label: '6 Saat', description: '6 saat boyunca rol verilir', value: '6h' },
            { label: '12 Saat', description: '12 saat boyunca rol verilir', value: '12h' },
            { label: '1 Gün', description: '1 gün boyunca rol verilir', value: '1d' },
            { label: '3 Gün', description: '3 gün boyunca rol verilir', value: '3d' },
            { label: '7 Gün (1 Hafta)', description: '1 hafta boyunca rol verilir', value: '1w' },
            { label: '14 Gün (2 Hafta)', description: '2 hafta boyunca rol verilir', value: '2w' },
            { label: '30 Gün (1 Ay)', description: '1 ay boyunca rol verilir', value: '30d' },
            { label: '90 Gün (3 Ay)', description: '3 ay boyunca rol verilir', value: '90d' },
            { label: '180 Gün (6 Ay)', description: '6 ay boyunca rol verilir', value: '180d' },
            { label: '1 Yıl', description: '1 yıl boyunca rol verilir', value: '1y' },
        ];

        const timeUnits = { 'm': 'minutes', 'h': 'hours', 'd': 'days', 'w': 'weeks', 'y': 'years' };
        const timeLabels = { 'm': 'Dakika', 'h': 'Saat', 'd': 'Gün', 'w': 'Hafta', 'y': 'Yıl' };

        function parseDuration(str) {
            const match = str.match(/^(\d+)([mhdwy])$/);
            if (!match) return null;
            const amount = parseInt(match[1]);
            const unitChar = match[2];
            return { amount, unitChar, unit: timeUnits[unitChar], label: `${amount} ${timeLabels[unitChar]}` };
        }

        function buildActiveRolesText() {
            if (existingRoles.length === 0) return '';
            let text = `\n\n${e('AsagiList')} **Mevcut Süreli Roller**\n`;
            for (const entry of existingRoles) {
                const role = g.roles.cache.get(entry.roleID);
                const ts = Math.floor(new Date(entry.expiresAt).getTime() / 1000);
                text += `-# ${e('reply')} ${role ? role.toString() : `\`${entry.roleID}\``} — <t:${ts}:R> bitiyor\n`;
            }
            return text;
        }

        function buildPanel() {
            const roleRow = new ActionRowBuilder().addComponents(
                new RoleSelectMenuBuilder()
                    .setCustomId('tr_role_select')
                    .setPlaceholder('Vermek istediğiniz rolleri seçin...')
                    .setMinValues(1)
                    .setMaxValues(10)
            );

            const durationRow = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('tr_duration_select')
                    .setPlaceholder('Süre seçin...')
                    .setOptions(durationOptions)
            );

            const buttonRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('tr_confirm')
                    .setLabel('Onayla')
                    .setStyle(ButtonStyle.Success)
                    .setDisabled(selectedRoles.length === 0 || !selectedDuration),
                new ButtonBuilder()
                    .setCustomId('tr_cancel')
                    .setLabel('İptal')
                    .setStyle(ButtonStyle.Danger),
                new ButtonBuilder()
                    .setCustomId('tr_remove')
                    .setLabel('Süreli Rol Kaldır')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(existingRoles.length === 0),
                new ButtonBuilder()
                    .setCustomId('tr_extend')
                    .setLabel('Süre Uzat')
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(existingRoles.length === 0)
            );

            const selectedInfo = [];
            if (selectedRoles.length > 0) {
                selectedInfo.push(`${e('AsagiList')} **Seçilen Roller:** ${selectedRoles.map(r => `<@&${r}>`).join(', ')}`);
            }
            if (selectedDuration) {
                const dur = parseDuration(selectedDuration);
                selectedInfo.push(`${e('AsagiList')} **Seçilen Süre:** \`${dur.label}\``);
            }

            const selectionText = selectedInfo.length > 0
                ? `\n\n${selectedInfo.join('\n')}`
                : '';

            const headerSection = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## ${e('Arrow')} Süreli Rol Yönetimi\n` +
                        `${e('Konfeti')} **${target.user.username}** kullanıcısına süreli rol vermek için aşağıdaki menüleri kullanın.\n` +
                        `-# ${e('reply')} Önce rolleri seçin, ardından süreyi belirleyin ve onaylayın.` +
                        buildActiveRolesText() +
                        selectionText
                    )
                )
                .setThumbnailAccessory(
                    new ThumbnailBuilder({ media: { url: target.user.displayAvatarURL({ size: 128 }) } })
                );

            const container = new ContainerBuilder()
                .addSectionComponents(headerSection)
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(roleRow)
                .addActionRowComponents(durationRow)
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `-# ${e('info')} ${ayarlar?.serverName || g.name} • Süreli Rol Sistemi`
                    )
                )
                .addActionRowComponents(buttonRow);

            return container;
        }

        function buildRemovePanel() {
            if (existingRoles.length === 0) return null;

            const options = existingRoles.map((entry, i) => {
                const role = g.roles.cache.get(entry.roleID);
                const ts = Math.floor(new Date(entry.expiresAt).getTime() / 1000);
                return {
                    label: role ? role.name : entry.roleID,
                    description: `Bitiş: ${moment(entry.expiresAt).format('DD/MM/YYYY HH:mm')}`,
                    value: String(i)
                };
            });

            const selectRow = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('tr_remove_select')
                    .setPlaceholder('Kaldırmak istediğiniz rolleri seçin...')
                    .setMinValues(1)
                    .setMaxValues(options.length)
                    .setOptions(options)
            );

            const btnRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('tr_back')
                    .setLabel('Geri Dön')
                    .setStyle(ButtonStyle.Secondary)
            );

            return new ContainerBuilder()
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## ${e('Arrow')} Süreli Rol Kaldır\n` +
                                `${e('Konfeti')} **${target.user.username}** kullanıcısının aktif süreli rollerinden kaldırmak istediklerinizi seçin.`
                            )
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({ media: { url: target.user.displayAvatarURL({ size: 128 }) } })
                        )
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(selectRow)
                .addActionRowComponents(btnRow);
        }

        function buildResultContainer(success, roles, duration) {
            const dur = parseDuration(duration);
            const expiresAt = moment().add(moment.duration(dur.amount, dur.unit)).toDate();
            const ts = Math.floor(expiresAt.getTime() / 1000);

            if (!success) {
                return new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## ${e('Arrow')} Süreli Rol Yönetimi`)
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${e('Iptal')} Rol verilirken bir hata oluştu. Botun yetkisi yetmiyor olabilir.`
                        )
                    );
            }

            return new ContainerBuilder()
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## ${e('Arrow')} Süreli Rol Verildi\n` +
                                `${e('Onay')} **${target.user.username}** kullanıcısına başarıyla süreli rol verildi!\n\n` +
                                `${e('AsagiList')} **Verilen Roller**\n` +
                                roles.map(r => `-# ${e('reply')} <@&${r}>`).join('\n') + `\n\n` +
                                `${e('AsagiList')} **Süre Bilgisi**\n` +
                                `-# ${e('reply')} Süre: \`${dur.label}\`\n` +
                                `-# ${e('reply')} Bitiş: <t:${ts}:F> (<t:${ts}:R>)\n\n` +
                                `-# ${e('reply')} İşlemi yapan: ${message.author}`
                            )
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({ media: { url: target.user.displayAvatarURL({ size: 128 }) } })
                        )
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `-# ${e('info')} ${ayarlar?.serverName || g.name} • Süreli Rol Sistemi`
                    )
                );
        }

        const msg = await message.channel.send({
            components: [buildPanel()],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        }).catch(err => { console.error('[TEMP-ROLE] Send error:', err); return null; });

        if (!msg) return;

        const filter = (i) => i.user.id === message.author.id;
        const collector = msg.createMessageComponentCollector({ filter, time: 120000 });

        collector.on('collect', async (i) => {
            collector.resetTimer();

            if (i.customId === 'tr_role_select') {
                selectedRoles = i.values;
                await i.deferUpdate().catch(() => { });
                msg.edit({
                    components: [buildPanel()],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                }).catch(() => { });
            }

            else if (i.customId === 'tr_duration_select') {
                selectedDuration = i.values[0];
                await i.deferUpdate().catch(() => { });
                msg.edit({
                    components: [buildPanel()],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                }).catch(() => { });
            }

            else if (i.customId === 'tr_confirm') {
                if (selectedRoles.length === 0 || !selectedDuration) return i.deferUpdate().catch(() => { });

                const dur = parseDuration(selectedDuration);
                const expiresAt = moment().add(moment.duration(dur.amount, dur.unit)).toDate();

                const failedRoles = [];
                const successRoles = [];

                for (const roleId of selectedRoles) {
                    const role = g.roles.cache.get(roleId);
                    if (!role) { failedRoles.push(roleId); continue; }
                    if (role.managed) { failedRoles.push(roleId); continue; }
                    if (role.position >= message.member.roles.highest.position && message.author.id !== g.ownerId && !sistem.OWNERS.includes(message.author.id)) {
                        failedRoles.push(roleId);
                        continue;
                    }

                    try {
                        await target.roles.add(role);
                        await TempRole.findOneAndUpdate(
                            { guildID: g.id, userID: target.id, roleID: role.id },
                            { expiresAt, removerID: message.author.id },
                            { upsert: true }
                        );
                        successRoles.push(roleId);
                    } catch {
                        failedRoles.push(roleId);
                    }
                }

                await i.deferUpdate().catch(() => { });
                collector.stop('confirmed');

                msg.edit({
                    components: [buildResultContainer(successRoles.length > 0, successRoles, selectedDuration)],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                }).catch(() => { });

                // Log: rol verildi
                for (const roleId of successRoles) {
                    sendTempRoleLog(g, {
                        type: 'added',
                        userID: target.id,
                        roleID: roleId,
                        duration: selectedDuration,
                        expiresAt,
                        moderator: message.author.id
                    });
                }
            }

            else if (i.customId === 'tr_cancel') {
                await i.deferUpdate().catch(() => { });
                collector.stop('cancelled');
                msg.delete().catch(() => { });
            }

            else if (i.customId === 'tr_extend') {
                if (existingRoles.length === 0) return i.deferUpdate().catch(() => { });
                const extOptions = existingRoles.map((entry, idx) => {
                    const role = g.roles.cache.get(entry.roleID);
                    return {
                        label: role ? role.name : entry.roleID,
                        description: `Bitiş: ${moment(entry.expiresAt).format('DD/MM/YYYY HH:mm')}`,
                        value: String(idx)
                    };
                });
                const extSelectRow = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId('tr_extend_role_select')
                        .setPlaceholder('Süresini uzatmak istediğiniz rolü seçin...')
                        .setOptions(extOptions)
                );
                const extPanel = new ContainerBuilder()
                    .addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `## ${e('Arrow')} Süre Uzatma\n` +
                                    `${e('Konfeti')} **${target.user.username}** kullanıcısının süresini uzatmak istediğiniz rolü seçin.`
                                )
                            )
                            .setThumbnailAccessory(
                                new ThumbnailBuilder({ media: { url: target.user.displayAvatarURL({ size: 128 }) } })
                            )
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addActionRowComponents(extSelectRow)
                    .addActionRowComponents(new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('tr_back').setLabel('Geri Dön').setStyle(ButtonStyle.Secondary)
                    ));
                await i.deferUpdate().catch(() => { });
                msg.edit({ components: [extPanel], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => { });
            }

            else if (i.customId === 'tr_extend_role_select') {
                const extIdx = parseInt(i.values[0]);
                const extEntry = existingRoles[extIdx];
                if (!extEntry) return i.deferUpdate().catch(() => { });

                const extDurRow = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId('tr_extend_duration_select')
                        .setPlaceholder('Eklenecek süreyi seçin...')
                        .setOptions(durationOptions)
                );
                // Store selected extend index temporarily
                selectedExtendIdx = extIdx;
                const role = g.roles.cache.get(extEntry.roleID);
                const ts = Math.floor(new Date(extEntry.expiresAt).getTime() / 1000);
                const extDurPanel = new ContainerBuilder()
                    .addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `## ${e('Arrow')} Süre Uzatma\n` +
                                    `${e('Konfeti')} **${target.user.username}** — ${role ? role.toString() : `\`${extEntry.roleID}\``}\n` +
                                    `-# ${e('reply')} Mevcut bitiş: <t:${ts}:F> (<t:${ts}:R>)\n\n` +
                                    `Eklemek istediğiniz süreyi seçin:`
                                )
                            )
                            .setThumbnailAccessory(
                                new ThumbnailBuilder({ media: { url: target.user.displayAvatarURL({ size: 128 }) } })
                            )
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addActionRowComponents(extDurRow)
                    .addActionRowComponents(new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('tr_back').setLabel('Geri Dön').setStyle(ButtonStyle.Secondary)
                    ));
                await i.deferUpdate().catch(() => { });
                msg.edit({ components: [extDurPanel], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => { });
            }

            else if (i.customId === 'tr_extend_duration_select') {
                const extDurVal = i.values[0];
                const dur = parseDuration(extDurVal);
                const extEntry = existingRoles[selectedExtendIdx];
                if (!extEntry || !dur) return i.deferUpdate().catch(() => { });

                const oldExpires = new Date(extEntry.expiresAt);
                const newExpires = moment(oldExpires).add(moment.duration(dur.amount, dur.unit)).toDate();

                await TempRole.findOneAndUpdate(
                    { _id: extEntry._id },
                    { expiresAt: newExpires }
                );
                extEntry.expiresAt = newExpires;

                const role = g.roles.cache.get(extEntry.roleID);
                const oldTs = Math.floor(oldExpires.getTime() / 1000);
                const newTs = Math.floor(newExpires.getTime() / 1000);

                const extResult = new ContainerBuilder()
                    .addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `## ${e('Arrow')} Süre Uzatıldı\n` +
                                    `${e('Onay')} **${target.user.username}** kullanıcısının süreli rolü uzatıldı!\n\n` +
                                    `${e('AsagiList')} **Rol:** ${role ? role.toString() : `\`${extEntry.roleID}\``}\n` +
                                    `-# ${e('reply')} Eski bitiş: <t:${oldTs}:F>\n` +
                                    `-# ${e('reply')} Yeni bitiş: <t:${newTs}:F> (<t:${newTs}:R>)\n` +
                                    `-# ${e('reply')} Eklenen süre: \`${dur.label}\`\n\n` +
                                    `-# ${e('reply')} İşlemi yapan: ${message.author}`
                                )
                            )
                            .setThumbnailAccessory(
                                new ThumbnailBuilder({ media: { url: target.user.displayAvatarURL({ size: 128 }) } })
                            )
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`-# ${e('info')} ${ayarlar?.serverName || g.name} • Süreli Rol Sistemi`)
                    );

                await i.deferUpdate().catch(() => { });
                collector.stop('extended');
                msg.edit({ components: [extResult], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => { });

                sendTempRoleLog(g, {
                    type: 'extended',
                    userID: target.id,
                    roleID: extEntry.roleID,
                    oldExpires: oldExpires,
                    newExpires: newExpires,
                    addedDuration: extDurVal,
                    moderator: message.author.id
                });
            }

            else if (i.customId === 'tr_remove') {
                const panel = buildRemovePanel();
                if (!panel) return i.deferUpdate().catch(() => { });
                await i.deferUpdate().catch(() => { });
                msg.edit({
                    components: [panel],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                }).catch(() => { });
            }

            else if (i.customId === 'tr_remove_select') {
                const indices = i.values.map(v => parseInt(v));
                for (const idx of indices) {
                    const entry = existingRoles[idx];
                    if (!entry) continue;
                    const member = await g.members.fetch(entry.userID).catch(() => null);
                    if (member) await member.roles.remove(entry.roleID).catch(() => { });
                    await TempRole.deleteOne({ _id: entry._id });
                }

                const removed = indices.map(idx => {
                    const entry = existingRoles[idx];
                    const role = g.roles.cache.get(entry?.roleID);
                    return role ? role.toString() : `\`${entry?.roleID}\``;
                });

                existingRoles.splice(0, existingRoles.length, ...(await TempRole.find({ guildID: g.id, userID: target.id })));

                await i.deferUpdate().catch(() => { });

                const resultContainer = new ContainerBuilder()
                    .addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `## ${e('Arrow')} Süreli Rol Kaldırıldı\n` +
                                    `${e('Onay')} **${target.user.username}** kullanıcısından aşağıdaki roller başarıyla kaldırıldı:\n\n` +
                                    removed.map(r => `-# ${e('reply')} ${r}`).join('\n') +
                                    `\n\n-# ${e('reply')} İşlemi yapan: ${message.author}`
                                )
                            )
                            .setThumbnailAccessory(
                                new ThumbnailBuilder({ media: { url: target.user.displayAvatarURL({ size: 128 }) } })
                            )
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `-# ${e('info')} ${ayarlar?.serverName || g.name} • Süreli Rol Sistemi`
                        )
                    );

                // Log: roller kaldırıldı
                for (const idx of indices) {
                    const entry = existingRoles[idx];
                    if (entry) {
                        sendTempRoleLog(g, {
                            type: 'removed',
                            userID: target.id,
                            roleID: entry.roleID,
                            moderator: message.author.id
                        });
                    }
                }

                collector.stop('removed');
                msg.edit({
                    components: [resultContainer],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                }).catch(() => { });
            }

            else if (i.customId === 'tr_back') {
                selectedRoles = [];
                selectedDuration = null;
                await i.deferUpdate().catch(() => { });
                msg.edit({
                    components: [buildPanel()],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                }).catch(() => { });
            }
        });

        collector.on('end', (_, reason) => {
            if (['confirmed', 'cancelled', 'removed', 'extended'].includes(reason)) return;
            const endContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${e('Arrow')} Süreli Rol Yönetimi`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${e('Iptal')} İşlem süresi doldu.`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `-# ${e('info')} ${ayarlar?.serverName || g.name} • Süre doldu`
                    )
                );
            msg.edit({
                components: [endContainer],
                flags: MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
            }).catch(() => { });
        });
    }
};

// === Log Kanalı ===
function sendTempRoleLog(guild, data) {
    try {
        const logChannel = ayarlar?.tempRoleLog
            ? guild.channels.cache.get(ayarlar.tempRoleLog)
            : (guild.kanalBul ? guild.kanalBul('temprole-log') : null);
        if (!logChannel) return;

        const e = (key) => guild.emojiGöster?.(emojiler?.[key]) || '';
        const timeUnits = { 'm': 'Dakika', 'h': 'Saat', 'd': 'Gün', 'w': 'Hafta', 'y': 'Yıl' };

        let text = '';
        if (data.type === 'added') {
            const dur = data.duration.match(/^(\d+)([mhdwy])$/);
            const durLabel = dur ? `${dur[1]} ${timeUnits[dur[2]]}` : data.duration;
            const ts = Math.floor(new Date(data.expiresAt).getTime() / 1000);
            text = `## ${e('Arrow')} Süreli Rol Verildi\n` +
                `${e('Onay')} <@${data.userID}> kullanıcısına süreli rol verildi.\n\n` +
                `-# ${e('reply')} **Rol:** <@&${data.roleID}>\n` +
                `-# ${e('reply')} **Süre:** \`${durLabel}\`\n` +
                `-# ${e('reply')} **Bitiş:** <t:${ts}:F> (<t:${ts}:R>)\n` +
                `-# ${e('reply')} **Yetkili:** <@${data.moderator}>`;
        } else if (data.type === 'removed') {
            text = `## ${e('Arrow')} Süreli Rol Kaldırıldı\n` +
                `${e('Iptal')} <@${data.userID}> kullanıcısından süreli rol kaldırıldı.\n\n` +
                `-# ${e('reply')} **Rol:** <@&${data.roleID}>\n` +
                `-# ${e('reply')} **Yetkili:** <@${data.moderator}>`;
        } else if (data.type === 'expired') {
            text = `## ${e('Arrow')} Süreli Rol Süresi Doldu\n` +
                `${e('Iptal')} <@${data.userID}> kullanıcısının süreli rolü sona erdi.\n\n` +
                `-# ${e('reply')} **Rol:** <@&${data.roleID}>\n` +
                `-# ${e('reply')} **Bitiş:** <t:${Math.floor(new Date(data.expiresAt).getTime() / 1000)}:F>`;
        } else if (data.type === 'extended') {
            const dur = data.addedDuration.match(/^(\d+)([mhdwy])$/);
            const durLabel = dur ? `${dur[1]} ${timeUnits[dur[2]]}` : data.addedDuration;
            const oldTs = Math.floor(new Date(data.oldExpires).getTime() / 1000);
            const newTs = Math.floor(new Date(data.newExpires).getTime() / 1000);
            text = `## ${e('Arrow')} Süre Uzatıldı\n` +
                `${e('Onay')} <@${data.userID}> kullanıcısının süreli rolü uzatıldı.\n\n` +
                `-# ${e('reply')} **Rol:** <@&${data.roleID}>\n` +
                `-# ${e('reply')} **Eklenen süre:** \`${durLabel}\`\n` +
                `-# ${e('reply')} **Eski bitiş:** <t:${oldTs}:F>\n` +
                `-# ${e('reply')} **Yeni bitiş:** <t:${newTs}:F> (<t:${newTs}:R>)\n` +
                `-# ${e('reply')} **Yetkili:** <@${data.moderator}>`;
        } else if (data.type === 'bulk') {
            text = `## ${e('Arrow')} Toplu Süreli Rol Verildi\n` +
                `${e('Onay')} Birden fazla kullanıcıya süreli rol verildi.\n\n` +
                `${e('AsagiList')} **Kullanıcılar:** ${data.users.map(u => `<@${u}>`).join(', ')}\n` +
                `-# ${e('reply')} **Rol:** <@&${data.roleID}>\n` +
                `-# ${e('reply')} **Süre:** \`${data.durationLabel}\`\n` +
                `-# ${e('reply')} **Yetkili:** <@${data.moderator}>`;
        }

        if (!text) return;

        const container = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(text))
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# ${e('info')} ${ayarlar?.serverName || guild.name} • Süreli Rol Log`)
            );

        logChannel.send({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        }).catch(() => { });
    } catch { }
}

// === .temprole list ===
async function handleList(client, message, g, e) {
    const allRoles = await TempRole.find({ guildID: g.id });
    if (allRoles.length === 0) {
        return message.reply(`${e('Iptal')} Bu sunucuda aktif süreli rol bulunmuyor.`);
    }

    const PAGE_SIZE = 10;
    let page = 0;
    const totalPages = Math.ceil(allRoles.length / PAGE_SIZE);

    function buildListPage(pg) {
        const start = pg * PAGE_SIZE;
        const slice = allRoles.slice(start, start + PAGE_SIZE);

        let text = '';
        for (const entry of slice) {
            const role = g.roles.cache.get(entry.roleID);
            const ts = Math.floor(new Date(entry.expiresAt).getTime() / 1000);
            text += `${e('reply')} <@${entry.userID}> — ${role ? role.toString() : `\`${entry.roleID}\``} — <t:${ts}:R>\n`;
        }

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${e('Arrow')} Aktif Süreli Roller`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${e('Konfeti')} Toplam **${allRoles.length}** aktif süreli rol bulunuyor.\n\n` + text
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# ${e('info')} ${ayarlar?.serverName || g.name} • Sayfa ${pg + 1}/${totalPages}`
                )
            );

        if (totalPages > 1) {
            container.addActionRowComponents(new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('tr_list_prev')
                    .setLabel('◀ Önceki')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(pg === 0),
                new ButtonBuilder()
                    .setCustomId('tr_list_next')
                    .setLabel('Sonraki ▶')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(pg >= totalPages - 1),
                new ButtonBuilder()
                    .setCustomId('tr_list_close')
                    .setLabel('Kapat')
                    .setStyle(ButtonStyle.Danger)
            ));
        }

        return container;
    }

    const msg = await message.channel.send({
        components: [buildListPage(0)],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
    }).catch(() => null);

    if (!msg || totalPages <= 1) return;

    const filter = (i) => i.user.id === message.author.id;
    const collector = msg.createMessageComponentCollector({ filter, time: 120000 });

    collector.on('collect', async (i) => {
        collector.resetTimer();
        if (i.customId === 'tr_list_prev') { page = Math.max(0, page - 1); }
        else if (i.customId === 'tr_list_next') { page = Math.min(totalPages - 1, page + 1); }
        else if (i.customId === 'tr_list_close') {
            await i.deferUpdate().catch(() => { });
            collector.stop('closed');
            return msg.delete().catch(() => { });
        }
        await i.deferUpdate().catch(() => { });
        msg.edit({ components: [buildListPage(page)], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => { });
    });
}

// === .temprole toplu (Bulk) ===
async function handleBulk(client, message, g, e) {
    const durationOptions = [
        { label: '30 Dakika', description: '30 dakika boyunca rol verilir', value: '30m' },
        { label: '1 Saat', description: '1 saat boyunca rol verilir', value: '1h' },
        { label: '6 Saat', description: '6 saat boyunca rol verilir', value: '6h' },
        { label: '12 Saat', description: '12 saat boyunca rol verilir', value: '12h' },
        { label: '1 Gün', description: '1 gün boyunca rol verilir', value: '1d' },
        { label: '3 Gün', description: '3 gün boyunca rol verilir', value: '3d' },
        { label: '7 Gün (1 Hafta)', description: '1 hafta boyunca rol verilir', value: '1w' },
        { label: '14 Gün (2 Hafta)', description: '2 hafta boyunca rol verilir', value: '2w' },
        { label: '30 Gün (1 Ay)', description: '1 ay boyunca rol verilir', value: '30d' },
        { label: '90 Gün (3 Ay)', description: '3 ay boyunca rol verilir', value: '90d' },
        { label: '180 Gün (6 Ay)', description: '6 ay boyunca rol verilir', value: '180d' },
        { label: '1 Yıl', description: '1 yıl boyunca rol verilir', value: '1y' },
    ];

    const timeUnits = { 'm': 'minutes', 'h': 'hours', 'd': 'days', 'w': 'weeks', 'y': 'years' };
    const timeLabels = { 'm': 'Dakika', 'h': 'Saat', 'd': 'Gün', 'w': 'Hafta', 'y': 'Yıl' };

    function parseDuration(str) {
        const match = str.match(/^(\d+)([mhdwy])$/);
        if (!match) return null;
        const amount = parseInt(match[1]);
        const unitChar = match[2];
        return { amount, unitChar, unit: timeUnits[unitChar], label: `${amount} ${timeLabels[unitChar]}` };
    }

    let bulkUsers = [];
    let bulkRoles = [];
    let bulkDuration = null;

    function buildBulkPanel() {
        const userRow = new ActionRowBuilder().addComponents(
            new UserSelectMenuBuilder()
                .setCustomId('tr_bulk_user_select')
                .setPlaceholder('Üyeleri seçin...')
                .setMinValues(1)
                .setMaxValues(10)
        );
        const roleRow = new ActionRowBuilder().addComponents(
            new RoleSelectMenuBuilder()
                .setCustomId('tr_bulk_role_select')
                .setPlaceholder('Verilecek rolleri seçin...')
                .setMinValues(1)
                .setMaxValues(10)
        );
        const durationRow = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('tr_bulk_duration_select')
                .setPlaceholder('Süre seçin...')
                .setOptions(durationOptions)
        );

        const info = [];
        if (bulkUsers.length > 0) info.push(`${e('AsagiList')} **Üyeler:** ${bulkUsers.map(u => `<@${u}>`).join(', ')}`);
        if (bulkRoles.length > 0) info.push(`${e('AsagiList')} **Roller:** ${bulkRoles.map(r => `<@&${r}>`).join(', ')}`);
        if (bulkDuration) {
            const dur = parseDuration(bulkDuration);
            info.push(`${e('AsagiList')} **Süre:** \`${dur.label}\``);
        }
        const selText = info.length > 0 ? `\n\n${info.join('\n')}` : '';

        const btnRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('tr_bulk_confirm')
                .setLabel('Toplu Onayla')
                .setStyle(ButtonStyle.Success)
                .setDisabled(bulkUsers.length === 0 || bulkRoles.length === 0 || !bulkDuration),
            new ButtonBuilder()
                .setCustomId('tr_bulk_cancel')
                .setLabel('İptal')
                .setStyle(ButtonStyle.Danger)
        );

        return new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${e('Arrow')} Toplu Süreli Rol`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${e('Konfeti')} Birden fazla üyeye aynı anda süreli rol vermek için aşağıdaki menüleri kullanın.\n` +
                    `-# ${e('reply')} Üyeleri, rolleri ve süreyi seçip onaylayın.` + selText
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addActionRowComponents(userRow)
            .addActionRowComponents(roleRow)
            .addActionRowComponents(durationRow)
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# ${e('info')} ${ayarlar?.serverName || g.name} • Toplu Süreli Rol`)
            )
            .addActionRowComponents(btnRow);
    }

    const msg = await message.channel.send({
        components: [buildBulkPanel()],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
    }).catch(() => null);

    if (!msg) return;

    const filter = (i) => i.user.id === message.author.id;
    const collector = msg.createMessageComponentCollector({ filter, time: 120000 });

    collector.on('collect', async (i) => {
        collector.resetTimer();

        if (i.customId === 'tr_bulk_user_select') {
            bulkUsers = i.values;
            await i.deferUpdate().catch(() => { });
            msg.edit({ components: [buildBulkPanel()], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => { });
        }
        else if (i.customId === 'tr_bulk_role_select') {
            bulkRoles = i.values;
            await i.deferUpdate().catch(() => { });
            msg.edit({ components: [buildBulkPanel()], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => { });
        }
        else if (i.customId === 'tr_bulk_duration_select') {
            bulkDuration = i.values[0];
            await i.deferUpdate().catch(() => { });
            msg.edit({ components: [buildBulkPanel()], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => { });
        }
        else if (i.customId === 'tr_bulk_confirm') {
            if (bulkUsers.length === 0 || bulkRoles.length === 0 || !bulkDuration) return i.deferUpdate().catch(() => { });

            const dur = parseDuration(bulkDuration);
            const expiresAt = moment().add(moment.duration(dur.amount, dur.unit)).toDate();
            const ts = Math.floor(expiresAt.getTime() / 1000);

            let successCount = 0;
            let failCount = 0;
            const successUsers = [];

            for (const userId of bulkUsers) {
                const member = await g.members.fetch(userId).catch(() => null);
                if (!member) { failCount++; continue; }

                for (const roleId of bulkRoles) {
                    const role = g.roles.cache.get(roleId);
                    if (!role || role.managed) { failCount++; continue; }
                    if (role.position >= message.member.roles.highest.position && message.author.id !== g.ownerId && !sistem.OWNERS.includes(message.author.id)) {
                        failCount++;
                        continue;
                    }
                    try {
                        await member.roles.add(role);
                        await TempRole.findOneAndUpdate(
                            { guildID: g.id, userID: userId, roleID: roleId },
                            { expiresAt, removerID: message.author.id },
                            { upsert: true }
                        );
                        successCount++;
                        if (!successUsers.includes(userId)) successUsers.push(userId);
                    } catch { failCount++; }
                }
            }

            await i.deferUpdate().catch(() => { });
            collector.stop('confirmed');

            const resultText = successCount > 0
                ? `${e('Onay')} Toplu süreli rol başarıyla verildi!\n\n` +
                  `${e('AsagiList')} **Üyeler:** ${successUsers.map(u => `<@${u}>`).join(', ')}\n` +
                  `${e('AsagiList')} **Roller:** ${bulkRoles.map(r => `<@&${r}>`).join(', ')}\n` +
                  `${e('AsagiList')} **Süre:** \`${dur.label}\` — Bitiş: <t:${ts}:F> (<t:${ts}:R>)\n` +
                  (failCount > 0 ? `\n-# ${e('reply')} ${failCount} işlem başarısız oldu.` : '') +
                  `\n\n-# ${e('reply')} İşlemi yapan: ${message.author}`
                : `${e('Iptal')} Hiçbir rol verilemedi. Botun yetkisi yetmiyor olabilir.`;

            const resultContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${e('Arrow')} Toplu Süreli Rol Sonucu`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(resultText))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`-# ${e('info')} ${ayarlar?.serverName || g.name} • Toplu Süreli Rol`)
                );

            msg.edit({ components: [resultContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => { });

            // Log: toplu işlem
            for (const roleId of bulkRoles) {
                sendTempRoleLog(g, {
                    type: 'bulk',
                    users: successUsers,
                    roleID: roleId,
                    durationLabel: dur.label,
                    moderator: message.author.id
                });
            }
        }
        else if (i.customId === 'tr_bulk_cancel') {
            await i.deferUpdate().catch(() => { });
            collector.stop('cancelled');
            msg.delete().catch(() => { });
        }
    });

    collector.on('end', (_, reason) => {
        if (['confirmed', 'cancelled'].includes(reason)) return;
        const endContainer = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${e('Arrow')} Toplu Süreli Rol`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`${e('Iptal')} İşlem süresi doldu.`)
            );
        msg.edit({ components: [endContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => { });
    });
}
