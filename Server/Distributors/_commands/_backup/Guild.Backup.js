const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    ContainerBuilder,
    SectionBuilder,
    TextDisplayBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    MessageFlags,
    ComponentType,
} = require('discord.js');

const { guildBackup, MAX_SNAPSHOTS } = require('../../../../Global/Init/Guild.Backup');

// Türkçe tarih formatlayıcı
function formatDate(ts) {
    return new Date(ts).toLocaleString('tr-TR', {
        day: '2-digit', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul',
    });
}

// Snapshot için kısa etiket
function snapLabel(snap) {
    const d = new Date(snap.date).toLocaleString('tr-TR', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul',
    });
    const type = snap.label === 'auto' ? '🕛 Otomatik' : '💾 Manuel';
    return `${type} — ${d}`;
}

// Owner kontrolü
function isOwner(userId) {
    return Array.isArray(global.sistem?.OWNERS) && global.sistem.OWNERS.includes(userId);
}

const emojiler = global.emojiler || {};
function getEmoji(guild, key, fallback) {
    const emojiIdOrName = emojiler?.[key];
    if (!guild?.emojiGöster || !emojiIdOrName) return fallback;
    const resolved = guild.emojiGöster(emojiIdOrName);
    if (!resolved || resolved === '#EmojiBulunamadı') return fallback;
    return String(resolved);
}
function getBtnEmoji(guild, key, fallback) {
    const emojiIdOrName = emojiler?.[key];
    if (!emojiIdOrName) return fallback;
    const emoji = guild?.emojiGöster?.(emojiIdOrName);
    return emoji && emoji.id ? { id: emoji.id } : fallback;
}

module.exports = {
    Isim: 'backup',
    Komut: ['yedekal', 'yedek'],
    Kullanim: '.backup',
    Aciklama: 'Sunucu yedekleme merkezi — snapshot al, geçmişe dön.',
    Kategori: '_backup',
    Extend: false,

    onLoad: function () {},

    onRequest: async function (client, message, args) {
        // ── Yetki kontrolü ──────────────────────────────────────────────
        if (!isOwner(message.author.id)) {
            return message.reply({ content: `${getEmoji(message.guild, 'Iptal', '❌')} Bu komutu yalnızca bot sahipleri kullanabilir.` })
                .then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
        }

        const guild = message.guild;

        // ── Snapshot listesini çek ───────────────────────────────────────
        let snapshots = await guildBackup.listSnapshots();

        // ── Panel oluşturucu ─────────────────────────────────────────────
        const buildPanel = async (selectedId = null) => {
            const snap = selectedId ? snapshots.find(s => s.snapshotId === selectedId) : null;

            let detailText = '';
            if (snap) {
                detailText = [
                    `${getEmoji(message.guild, 'SagArrow', '›')} **Tarih:** ${formatDate(snap.date)}`,
                    `${getEmoji(message.guild, 'SagArrow', '›')} **Tür:** ${snap.label === 'auto' ? 'Otomatik (Gece 00:00)' : `Manuel — <@${snap.createdBy}>`}`,
                    ``,
                    `${getEmoji(message.guild, 'erkekTepkiID', '♂')} **Erkek üyeler:** ${snap.erkekMembers?.length || 0}`,
                    `${getEmoji(message.guild, 'kadınTepkiID', '♀')} **Kadın üyeler:** ${snap.kadinMembers?.length || 0}`,
                    `${getEmoji(message.guild, 'staff', '👥')} **Roller:** ${snap.roles?.length || 0}`,
                    `${getEmoji(message.guild, 'home', '🏠')} **Kategoriler:** ${snap.categories?.length || 0}`,
                    `${getEmoji(message.guild, 'mesaj', '💬')} **Yazı kanalları:** ${snap.textChannels?.length || 0}`,
                    `${getEmoji(message.guild, 'ses', '🔊')} **Ses kanalları:** ${snap.voiceChannels?.length || 0}`,
                ].join('\n');
            } else {
                detailText = `${getEmoji(message.guild, 'info', 'ℹ')} Listedeki yedeklerden birini seçerek detaylarını görebilir ve geri yükleme yapabilirsin.\n\n**Toplam yedek:** \`${snapshots.length}\``;
            }

            // ── Dropdown ─────────────────────────────────────────────────
            const dropOptions = snapshots.slice(0, 25).map(s => ({
                label: snapLabel(s).slice(0, 100),
                value: s.snapshotId,
                description: `${s.erkekMembers?.length || 0} erkek, ${s.kadinMembers?.length || 0} kadın, ${s.roles?.length || 0} rol`,
                default: s.snapshotId === selectedId,
            }));

            const selectRow = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('backup_select')
                    .setPlaceholder('Bir yedek seç...')
                    .addOptions(dropOptions.length ? dropOptions : [{ label: 'Henüz yedek yok', value: '__none__', description: 'Manuel yedek almak için aşağıdaki butonu kullan.' }])
                    .setDisabled(dropOptions.length === 0)
            );

            // ── Aksiyon butonları ─────────────────────────────────────────
            const hasSnap = !!snap;
            const actionRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('backup_restore_roles')
                    .setLabel('Rolleri Geri Yükle')
                    .setEmoji(getBtnEmoji(guild, 'staff', '🎭'))
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(!hasSnap),
                new ButtonBuilder()
                    .setCustomId('backup_restore_channels')
                    .setLabel('Kanalları Geri Yükle')
                    .setEmoji(getBtnEmoji(guild, 'home', '📁'))
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(!hasSnap),
                new ButtonBuilder()
                    .setCustomId('backup_restore_all')
                    .setLabel('Tümünü Geri Yükle')
                    .setEmoji(getBtnEmoji(guild, 'Onay', '✅'))
                    .setStyle(ButtonStyle.Success)
                    .setDisabled(!hasSnap),
            );

            const toolRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('backup_diff')
                    .setLabel('Fark Analizi')
                    .setEmoji(getBtnEmoji(guild, 'info', '🔍'))
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(!hasSnap),
                new ButtonBuilder()
                    .setCustomId('backup_preview')
                    .setLabel('Önizleme')
                    .setEmoji(getBtnEmoji(guild, 'mesaj', '📋'))
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(!hasSnap),
                new ButtonBuilder()
                    .setCustomId('backup_cherry_roles')
                    .setLabel('Seçili Rol Yükle')
                    .setEmoji(getBtnEmoji(guild, 'SagArrow', '🎯'))
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(!hasSnap),
                new ButtonBuilder()
                    .setCustomId('backup_cherry_channels')
                    .setLabel('Seçili Kanal Yükle')
                    .setEmoji(getBtnEmoji(guild, 'AsagiOk', '📌'))
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(!hasSnap),
            );

            const utilRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('backup_manual_save')
                    .setLabel('Manuel Yedek Al')
                    .setEmoji(getBtnEmoji(guild, 'Icon', '💾'))
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId('backup_cleanup')
                    .setLabel('Eski Yedekleri Temizle')
                    .setEmoji(getBtnEmoji(guild, 'Iptal', '🗑️'))
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId('backup_close')
                    .setLabel('Kapat')
                    .setEmoji(getBtnEmoji(guild, 'Iptal', '❌'))
                    .setStyle(ButtonStyle.Danger),
            );

            // ── Components V2 ─────────────────────────────────────────────
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## ${getEmoji(message.guild, 'Icon', '💾')} Yedekleme Merkezi — ${guild.name}\n\n${detailText}`
                    )
                )
                .setThumbnailAccessory(
                    new ThumbnailBuilder().setURL(guild.iconURL({ size: 128 }) || 'https://cdn.discordapp.com/embed/avatars/0.png')
                );

            const container = new ContainerBuilder()
                .addSectionComponents(section)
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(selectRow)
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(false))
                .addActionRowComponents(actionRow)
                .addActionRowComponents(toolRow)
                .addActionRowComponents(utilRow);

            return {
                components: [container],
                flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
            };
        };

        // ── İlk gönderim ─────────────────────────────────────────────────
        const panel = await buildPanel();
        const msg = await message.channel.send(panel);

        // ── Ana collector ─────────────────────────────────────────────────
        const collector = msg.createMessageComponentCollector({
            time: 5 * 60 * 1000,
            filter: i => isOwner(i.user.id),
        });

        let currentSnapId = null;

        collector.on('collect', async i => {
            await i.deferUpdate().catch(() => {});

            // ── Yedek seçimi ─────────────────────────────────────────────
            if (i.customId === 'backup_select') {
                if (i.values[0] === '__none__') return;
                currentSnapId = i.values[0];
                snapshots = await guildBackup.listSnapshots();
                await msg.edit(await buildPanel(currentSnapId));
                return;
            }

            // ── Kapat ────────────────────────────────────────────────────
            if (i.customId === 'backup_close') {
                collector.stop('closed');
                return;
            }

            // ── Manuel yedek al ──────────────────────────────────────────
            if (i.customId === 'backup_manual_save') {
                await msg.edit({
                    components: [new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `## ${getEmoji(message.guild, 'Icon', '💾')} Yedekleme Merkezi\n\n` +
                            `${getEmoji(message.guild, 'loading', '⏳')} Manuel yedek alınıyor, lütfen bekle...`
                        )
                    )],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                });

                await guildBackup.guildChannels();
                await guildBackup.guildRoles();
                const snap = await guildBackup.takeSnapshot('manual', i.user.id);
                snapshots = await guildBackup.listSnapshots();
                currentSnapId = snap?.snapshotId || currentSnapId;
                await msg.edit(await buildPanel(currentSnapId));
                return;
            }

            // ── Fark Analizi (Diff) ─────────────────────────────────────
            if (i.customId === 'backup_diff') {
                if (!currentSnapId) return;
                await msg.edit({
                    components: [new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `## ${getEmoji(message.guild, 'Icon', '💾')} Yedekleme Merkezi\n\n` +
                            `${getEmoji(message.guild, 'loading', '⏳')} Fark analizi yapılıyor...`
                        )
                    )],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                });

                const diff = await guildBackup.diffSnapshot(currentSnapId);
                if (!diff) {
                    await msg.edit(await buildPanel(currentSnapId));
                    return;
                }

                const lines = [
                    `## ${getEmoji(message.guild, 'Icon', '🔍')} Fark Analizi\n`,
                    `**Roller:**`,
                    `${getEmoji(message.guild, 'Iptal', '❌')} Eksik (silinmiş): \`${diff.roles.missing.length}\``,
                ];
                if (diff.roles.missing.length) {
                    lines.push(diff.roles.missing.slice(0, 10).map(r => `  › \`${r.name}\``).join('\n'));
                    if (diff.roles.missing.length > 10) lines.push(`  ... ve ${diff.roles.missing.length - 10} tane daha`);
                }
                lines.push(`${getEmoji(message.guild, 'Onay', '✅')} Fazla (yeni): \`${diff.roles.extra.length}\``);
                lines.push(`${getEmoji(message.guild, 'unlem', '⚠')} Değişmiş: \`${diff.roles.changed.length}\``);
                if (diff.roles.changed.length) {
                    lines.push(diff.roles.changed.slice(0, 5).map(r => `  › \`${r.name}\` — ${r.changes.join(', ')}`).join('\n'));
                }

                lines.push(``, `**Kanallar:**`);
                lines.push(`${getEmoji(message.guild, 'Iptal', '❌')} Eksik: \`${diff.channels.missing.length}\``);
                if (diff.channels.missing.length) {
                    lines.push(diff.channels.missing.slice(0, 10).map(c => `  › \`${c.name}\` (${c.type})`).join('\n'));
                    if (diff.channels.missing.length > 10) lines.push(`  ... ve ${diff.channels.missing.length - 10} tane daha`);
                }
                lines.push(`${getEmoji(message.guild, 'Onay', '✅')} Fazla: \`${diff.channels.extra.length}\``);
                lines.push(`${getEmoji(message.guild, 'unlem', '⚠')} Değişmiş: \`${diff.channels.changed.length}\``);

                lines.push(``, `**Üye Rol Farkları:** \`${diff.memberRoleDiffs}\``);

                const backRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('bk_back_panel').setLabel('Geri Dön').setEmoji(getBtnEmoji(guild, 'geri', '↩️')).setStyle(ButtonStyle.Secondary),
                );

                await msg.edit({
                    components: [new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')))
                        .addActionRowComponents(backRow)
                    ],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                });

                const backCollector = msg.createMessageComponentCollector({ time: 60_000, max: 1, filter: ci => ci.customId === 'bk_back_panel' && isOwner(ci.user.id) });
                backCollector.on('collect', async ci => { await ci.deferUpdate().catch(() => {}); await msg.edit(await buildPanel(currentSnapId)); });
                backCollector.on('end', async (_, reason) => { if (reason === 'time') await msg.edit(await buildPanel(currentSnapId)).catch(() => {}); });
                return;
            }

            // ── Önizleme (Dry-run) ──────────────────────────────────────────
            if (i.customId === 'backup_preview') {
                if (!currentSnapId) return;
                await msg.edit({
                    components: [new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `## ${getEmoji(message.guild, 'Icon', '💾')} Yedekleme Merkezi\n\n` +
                            `${getEmoji(message.guild, 'loading', '⏳')} Önizleme hesaplanıyor...`
                        )
                    )],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                });

                const preview = await guildBackup.previewRestore(currentSnapId, 'all');
                if (!preview) {
                    await msg.edit(await buildPanel(currentSnapId));
                    return;
                }

                const lines = [`## ${getEmoji(message.guild, 'Icon', '📋')} Restore Önizleme\n`];
                if (preview.roles) {
                    lines.push(`**Roller** (toplam: \`${preview.roles.total}\`)`);
                    lines.push(`  ${getEmoji(message.guild, 'Onay', '✅')} Güncel: \`${preview.roles.upToDate || 0}\``);
                    lines.push(`  ${getEmoji(message.guild, 'unlem', '⚠')} Güncellenecek: \`${preview.roles.toUpdate}\``);
                    lines.push(`  ${getEmoji(message.guild, 'plus', '➕')} Kurulacak: \`${preview.roles.toCreate}\``);
                    lines.push(`  ${getEmoji(message.guild, 'SagArrow', '›')} Setup eşlenecek: \`${preview.roles.toRemap}\``);
                    lines.push(`  ${getEmoji(message.guild, 'uye', '👤')} Üye rol dağıtımı: \`${preview.roles.memberReassign}\``);
                }
                if (preview.channels) {
                    lines.push(``, `**Kanallar** (toplam: \`${preview.channels.total}\`)`);
                    lines.push(`  ${getEmoji(message.guild, 'Onay', '✅')} Güncel: \`${preview.channels.upToDate || 0}\``);
                    lines.push(`  ${getEmoji(message.guild, 'unlem', '⚠')} Güncellenecek: \`${preview.channels.toUpdate}\``);
                    lines.push(`  ${getEmoji(message.guild, 'plus', '➕')} Kurulacak: \`${preview.channels.toCreate}\``);
                    lines.push(`  ${getEmoji(message.guild, 'SagArrow', '›')} Setup eşlenecek: \`${preview.channels.toRemap}\``);
                }

                lines.push(``, `*Bu bilgiler gerçek restore yapmaz, sadece tahmindir.*`);

                const backRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('bk_back_panel').setLabel('Geri Dön').setEmoji(getBtnEmoji(guild, 'geri', '↩️')).setStyle(ButtonStyle.Secondary),
                );

                await msg.edit({
                    components: [new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')))
                        .addActionRowComponents(backRow)
                    ],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                });

                const backCollector = msg.createMessageComponentCollector({ time: 60_000, max: 1, filter: ci => ci.customId === 'bk_back_panel' && isOwner(ci.user.id) });
                backCollector.on('collect', async ci => { await ci.deferUpdate().catch(() => {}); await msg.edit(await buildPanel(currentSnapId)); });
                backCollector.on('end', async (_, reason) => { if (reason === 'time') await msg.edit(await buildPanel(currentSnapId)).catch(() => {}); });
                return;
            }

            // ── Cherry-pick Rol Restore ──────────────────────────────────────
            if (i.customId === 'backup_cherry_roles') {
                if (!currentSnapId) return;
                const snapInfo = snapshots.find(s => s.snapshotId === currentSnapId);
                if (!snapInfo?.roles?.length) return;

                const guild = message.guild;
                const missingRoles = snapInfo.roles.filter(r => !guild.roles.cache.has(r.roleID));
                const changedRoles = snapInfo.roles.filter(r => {
                    const gr = guild.roles.cache.get(r.roleID);
                    return gr && (gr.name !== r.name || gr.hexColor !== r.color);
                });
                const pickable = [...missingRoles, ...changedRoles].slice(0, 25);

                if (!pickable.length) {
                    await msg.edit({
                        components: [new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                                `## ${getEmoji(message.guild, 'Icon', '🎯')} Seçili Rol Yükleme\n\n` +
                                `${getEmoji(message.guild, 'Onay', '✅')} Tüm roller zaten güncel, seçilecek bir şey yok.`
                            ))
                            .addActionRowComponents(new ActionRowBuilder().addComponents(
                                new ButtonBuilder().setCustomId('bk_back_panel').setLabel('Geri Dön').setEmoji(getBtnEmoji(guild, 'geri', '↩️')).setStyle(ButtonStyle.Secondary)
                            ))
                        ],
                        flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                    });
                    const bc = msg.createMessageComponentCollector({ time: 30_000, max: 1, filter: ci => ci.customId === 'bk_back_panel' && isOwner(ci.user.id) });
                    bc.on('collect', async ci => { await ci.deferUpdate().catch(() => {}); await msg.edit(await buildPanel(currentSnapId)); });
                    bc.on('end', async (_, reason) => { if (reason === 'time') await msg.edit(await buildPanel(currentSnapId)).catch(() => {}); });
                    return;
                }

                const roleMenu = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId('bk_cherry_role_select')
                        .setPlaceholder('Geri yüklenecek rolleri seç...')
                        .setMinValues(1)
                        .setMaxValues(pickable.length)
                        .addOptions(pickable.map(r => ({
                            label: r.name.slice(0, 100),
                            value: r.roleID,
                            description: guild.roles.cache.has(r.roleID) ? 'Değişmiş' : 'Silinmiş',
                        })))
                );
                const confirmRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('bk_cherry_role_go').setLabel('Seçilenleri Yükle').setStyle(ButtonStyle.Danger),
                    new ButtonBuilder().setCustomId('bk_back_panel').setLabel('İptal').setStyle(ButtonStyle.Secondary),
                );

                let selectedRoleIds = [];

                await msg.edit({
                    components: [new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                            `## ${getEmoji(message.guild, 'Icon', '🎯')} Seçili Rol Yükleme\n\n` +
                            `Aşağıdan geri yüklemek istediğin rolleri seç:\n` +
                            `${getEmoji(message.guild, 'Iptal', '❌')} Silinmiş: \`${missingRoles.length}\` | ${getEmoji(message.guild, 'unlem', '⚠')} Değişmiş: \`${changedRoles.length}\``
                        ))
                        .addActionRowComponents(roleMenu)
                        .addActionRowComponents(confirmRow)
                    ],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                });

                const cherryCollector = msg.createMessageComponentCollector({ time: 60_000, filter: ci => isOwner(ci.user.id) && ['bk_cherry_role_select', 'bk_cherry_role_go', 'bk_back_panel'].includes(ci.customId) });
                cherryCollector.on('collect', async ci => {
                    await ci.deferUpdate().catch(() => {});
                    if (ci.customId === 'bk_back_panel') { cherryCollector.stop('back'); await msg.edit(await buildPanel(currentSnapId)); return; }
                    if (ci.customId === 'bk_cherry_role_select') {
                        selectedRoleIds = ci.values;
                        const updatedMenu = new ActionRowBuilder().addComponents(
                            new StringSelectMenuBuilder()
                                .setCustomId('bk_cherry_role_select')
                                .setPlaceholder('Geri yüklenecek rolleri seç...')
                                .setMinValues(1)
                                .setMaxValues(pickable.length)
                                .addOptions(pickable.map(r => ({
                                    label: r.name.slice(0, 100),
                                    value: r.roleID,
                                    description: guild.roles.cache.has(r.roleID) ? 'Değişmiş' : 'Silinmiş',
                                    default: selectedRoleIds.includes(r.roleID),
                                })))
                        );
                        await msg.edit({
                            components: [new ContainerBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                                    `## ${getEmoji(message.guild, 'Icon', '🎯')} Seçili Rol Yükleme\n\n` +
                                    `Seçilen: \`${selectedRoleIds.length}\` / \`${pickable.length}\`\n` +
                                    `${getEmoji(message.guild, 'Iptal', '❌')} Silinmiş: \`${missingRoles.length}\` | ${getEmoji(message.guild, 'unlem', '⚠')} Değişmiş: \`${changedRoles.length}\``
                                ))
                                .addActionRowComponents(updatedMenu)
                                .addActionRowComponents(confirmRow)
                            ],
                            flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                        }).catch(() => {});
                        return;
                    }
                    if (ci.customId === 'bk_cherry_role_go') {
                        if (!selectedRoleIds.length) return;
                        cherryCollector.stop('exec');
                        await msg.edit({ components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(
                            `## ${getEmoji(message.guild, 'Icon', '💾')} Yedekleme Merkezi\n\n` +
                            `${getEmoji(message.guild, 'loading', '⏳')} \`${selectedRoleIds.length}\` rol geri yükleniyor...`
                        ))], flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent });

                        const r = await guildBackup.restoreSelectedRoles(currentSnapId, selectedRoleIds);
                        await msg.edit({ components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(
                            `## ${getEmoji(message.guild, 'Icon', '💾')} Yedekleme Merkezi\n\n` +
                            `${getEmoji(message.guild, 'Onay', '✅')} **Seçili roller geri yüklendi!**\n\n` +
                            `› Kurulan: \`${r.created || 0}\` | Güncellenen: \`${r.updated || 0}\` | Setup: \`${r.remapped || 0}\`\n` +
                            `› Hatalı: \`${r.errors || 0}\`\n\nPanel 5sn sonra yenileniyor...`
                        ))], flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent });

                        setTimeout(async () => { snapshots = await guildBackup.listSnapshots(); await msg.edit(await buildPanel(currentSnapId)); }, 5000);
                    }
                });
                cherryCollector.on('end', async (_, reason) => { if (reason === 'time') await msg.edit(await buildPanel(currentSnapId)).catch(() => {}); });
                return;
            }

            // ── Cherry-pick Kanal Restore ────────────────────────────────────
            if (i.customId === 'backup_cherry_channels') {
                if (!currentSnapId) return;
                const snapInfo = snapshots.find(s => s.snapshotId === currentSnapId);
                const allChs = [...(snapInfo?.categories || []), ...(snapInfo?.textChannels || []), ...(snapInfo?.voiceChannels || [])];
                if (!allChs.length) return;

                const guild = message.guild;
                const missingChs = allChs.filter(c => !guild.channels.cache.has(c.channelID));
                const changedChs = allChs.filter(c => {
                    const gc = guild.channels.cache.get(c.channelID);
                    return gc && gc.name !== c.name;
                });
                const pickable = [...missingChs, ...changedChs].slice(0, 25);

                if (!pickable.length) {
                    await msg.edit({
                        components: [new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                                `## ${getEmoji(message.guild, 'Icon', '📌')} Seçili Kanal Yükleme\n\n` +
                                `${getEmoji(message.guild, 'Onay', '✅')} Tüm kanallar zaten güncel, seçilecek bir şey yok.`
                            ))
                            .addActionRowComponents(new ActionRowBuilder().addComponents(
                                new ButtonBuilder().setCustomId('bk_back_panel').setLabel('Geri Dön').setEmoji(getBtnEmoji(guild, 'geri', '↩️')).setStyle(ButtonStyle.Secondary)
                            ))
                        ],
                        flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                    });
                    const bc = msg.createMessageComponentCollector({ time: 30_000, max: 1, filter: ci => ci.customId === 'bk_back_panel' && isOwner(ci.user.id) });
                    bc.on('collect', async ci => { await ci.deferUpdate().catch(() => {}); await msg.edit(await buildPanel(currentSnapId)); });
                    bc.on('end', async (_, reason) => { if (reason === 'time') await msg.edit(await buildPanel(currentSnapId)).catch(() => {}); });
                    return;
                }

                const chMenu = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId('bk_cherry_ch_select')
                        .setPlaceholder('Geri yüklenecek kanalları seç...')
                        .setMinValues(1)
                        .setMaxValues(pickable.length)
                        .addOptions(pickable.map(c => ({
                            label: c.name.slice(0, 100),
                            value: c.channelID,
                            description: guild.channels.cache.has(c.channelID) ? 'Değişmiş' : 'Silinmiş',
                        })))
                );
                const confirmRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('bk_cherry_ch_go').setLabel('Seçilenleri Yükle').setStyle(ButtonStyle.Danger),
                    new ButtonBuilder().setCustomId('bk_back_panel').setLabel('İptal').setStyle(ButtonStyle.Secondary),
                );

                let selectedChIds = [];

                await msg.edit({
                    components: [new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                            `## ${getEmoji(message.guild, 'Icon', '📌')} Seçili Kanal Yükleme\n\n` +
                            `Aşağıdan geri yüklemek istediğin kanalları seç:\n` +
                            `${getEmoji(message.guild, 'Iptal', '❌')} Silinmiş: \`${missingChs.length}\` | ${getEmoji(message.guild, 'unlem', '⚠')} Değişmiş: \`${changedChs.length}\``
                        ))
                        .addActionRowComponents(chMenu)
                        .addActionRowComponents(confirmRow)
                    ],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                });

                const cherryCollector = msg.createMessageComponentCollector({ time: 60_000, filter: ci => isOwner(ci.user.id) && ['bk_cherry_ch_select', 'bk_cherry_ch_go', 'bk_back_panel'].includes(ci.customId) });
                cherryCollector.on('collect', async ci => {
                    await ci.deferUpdate().catch(() => {});
                    if (ci.customId === 'bk_back_panel') { cherryCollector.stop('back'); await msg.edit(await buildPanel(currentSnapId)); return; }
                    if (ci.customId === 'bk_cherry_ch_select') {
                        selectedChIds = ci.values;
                        const updatedMenu = new ActionRowBuilder().addComponents(
                            new StringSelectMenuBuilder()
                                .setCustomId('bk_cherry_ch_select')
                                .setPlaceholder('Geri yüklenecek kanalları seç...')
                                .setMinValues(1)
                                .setMaxValues(pickable.length)
                                .addOptions(pickable.map(c => ({
                                    label: c.name.slice(0, 100),
                                    value: c.channelID,
                                    description: guild.channels.cache.has(c.channelID) ? 'Değişmiş' : 'Silinmiş',
                                    default: selectedChIds.includes(c.channelID),
                                })))
                        );
                        await msg.edit({
                            components: [new ContainerBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                                    `## ${getEmoji(message.guild, 'Icon', '📌')} Seçili Kanal Yükleme\n\n` +
                                    `Seçilen: \`${selectedChIds.length}\` / \`${pickable.length}\`\n` +
                                    `${getEmoji(message.guild, 'Iptal', '❌')} Silinmiş: \`${missingChs.length}\` | ${getEmoji(message.guild, 'unlem', '⚠')} Değişmiş: \`${changedChs.length}\``
                                ))
                                .addActionRowComponents(updatedMenu)
                                .addActionRowComponents(confirmRow)
                            ],
                            flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                        }).catch(() => {});
                        return;
                    }
                    if (ci.customId === 'bk_cherry_ch_go') {
                        if (!selectedChIds.length) return;
                        cherryCollector.stop('exec');
                        await msg.edit({ components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(
                            `## ${getEmoji(message.guild, 'Icon', '💾')} Yedekleme Merkezi\n\n` +
                            `${getEmoji(message.guild, 'loading', '⏳')} \`${selectedChIds.length}\` kanal geri yükleniyor...`
                        ))], flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent });

                        const r = await guildBackup.restoreSelectedChannels(currentSnapId, selectedChIds);
                        await msg.edit({ components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(
                            `## ${getEmoji(message.guild, 'Icon', '💾')} Yedekleme Merkezi\n\n` +
                            `${getEmoji(message.guild, 'Onay', '✅')} **Seçili kanallar geri yüklendi!**\n\n` +
                            `› Kurulan: \`${r.created || 0}\` | Güncellenen: \`${r.updated || 0}\` | Setup: \`${r.remapped || 0}\`\n` +
                            `› Hatalı: \`${r.errors || 0}\`\n\nPanel 5sn sonra yenileniyor...`
                        ))], flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent });

                        setTimeout(async () => { snapshots = await guildBackup.listSnapshots(); await msg.edit(await buildPanel(currentSnapId)); }, 5000);
                    }
                });
                cherryCollector.on('end', async (_, reason) => { if (reason === 'time') await msg.edit(await buildPanel(currentSnapId)).catch(() => {}); });
                return;
            }

            // ── Eski Yedek Temizleme ────────────────────────────────────────
            if (i.customId === 'backup_cleanup') {
                const confirmRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('bk_cleanup_10').setLabel('Son 10 Kalsın').setStyle(ButtonStyle.Danger),
                    new ButtonBuilder().setCustomId('bk_cleanup_20').setLabel('Son 20 Kalsın').setStyle(ButtonStyle.Primary),
                    new ButtonBuilder().setCustomId('bk_cleanup_30').setLabel('Son 30 Kalsın').setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder().setCustomId('bk_back_panel').setLabel('İptal').setStyle(ButtonStyle.Secondary),
                );

                await msg.edit({
                    components: [new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                            `## ${getEmoji(message.guild, 'Icon', '🗑️')} Eski Yedek Temizleme\n\n` +
                            `Toplam yedek: \`${snapshots.length}\`\n` +
                            `Kaç tane kalmasını istiyorsun?`
                        ))
                        .addActionRowComponents(confirmRow)
                    ],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                });

                const cleanupCollector = msg.createMessageComponentCollector({ time: 30_000, max: 1, filter: ci => isOwner(ci.user.id) && ['bk_cleanup_10', 'bk_cleanup_20', 'bk_cleanup_30', 'bk_back_panel'].includes(ci.customId) });
                cleanupCollector.on('collect', async ci => {
                    await ci.deferUpdate().catch(() => {});
                    if (ci.customId === 'bk_back_panel') { await msg.edit(await buildPanel(currentSnapId)); return; }
                    const keepMap = { bk_cleanup_10: 10, bk_cleanup_20: 20, bk_cleanup_30: 30 };
                    const keep = keepMap[ci.customId] || 30;

                    await msg.edit({ components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(
                        `## ${getEmoji(message.guild, 'Icon', '🗑️')} Eski Yedek Temizleme\n\n` +
                        `${getEmoji(message.guild, 'loading', '⏳')} Temizleniyor...`
                    ))], flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent });

                    const result = await guildBackup.cleanOldSnapshots(keep);
                    snapshots = await guildBackup.listSnapshots();
                    currentSnapId = null;

                    await msg.edit({ components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(
                        `## ${getEmoji(message.guild, 'Icon', '🗑️')} Eski Yedek Temizleme\n\n` +
                        `${getEmoji(message.guild, 'Onay', '✅')} **Temizlik tamamlandı!**\n\n` +
                        `› Silinen: \`${result.deleted}\`\n› Kalan: \`${result.remaining}\`\n\nPanel 3sn sonra yenileniyor...`
                    ))], flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent });

                    setTimeout(async () => { await msg.edit(await buildPanel(null)); }, 3000);
                });
                cleanupCollector.on('end', async (_, reason) => { if (reason === 'time') await msg.edit(await buildPanel(currentSnapId)).catch(() => {}); });
                return;
            }

            // ── Geri yükleme — onay + önizleme ekranı ──────────────────────
            if (['backup_restore_roles', 'backup_restore_channels', 'backup_restore_all'].includes(i.customId)) {
                if (!currentSnapId) return;
                const actionLabelMap = {
                    backup_restore_roles:    'Rolleri',
                    backup_restore_channels: 'Kanalları',
                    backup_restore_all:      'Tüm sunucuyu (rol + kanal)',
                };
                const actionLabel = actionLabelMap[i.customId];
                const snapInfo = snapshots.find(s => s.snapshotId === currentSnapId);

                // Önce preview hesapla
                const modeMap = { backup_restore_roles: 'roles', backup_restore_channels: 'channels', backup_restore_all: 'all' };
                const preview = await guildBackup.previewRestore(currentSnapId, modeMap[i.customId]);

                let previewText = '';
                if (preview) {
                    const parts = [];
                    if (preview.roles) parts.push(`Roller: \`${preview.roles.toCreate}\` kurulacak, \`${preview.roles.toUpdate}\` güncellenecek, \`${preview.roles.memberReassign}\` üye rol`);
                    if (preview.channels) parts.push(`Kanallar: \`${preview.channels.toCreate}\` kurulacak, \`${preview.channels.toUpdate}\` güncellenecek`);
                    previewText = `\n\n**Önizleme:**\n${parts.join('\n')}`;
                }

                const confirmRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('bk_confirm_yes').setLabel('Evet, Geri Yükle').setStyle(ButtonStyle.Danger),
                    new ButtonBuilder().setCustomId('bk_confirm_no').setLabel('İptal').setStyle(ButtonStyle.Secondary),
                );

                await msg.edit({
                    components: [new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## ${getEmoji(message.guild, 'unlem', '⚠')} Geri Yükleme Onayı\n\n` +
                                `**${actionLabel}** şu yedekten geri yüklenecek:\n` +
                                `${getEmoji(message.guild, 'SagArrow', '›')} ${snapLabel(snapInfo)}` +
                                previewText + `\n\n` +
                                `Bu işlem **geri alınamaz**. Devam etmek istiyor musun?`
                            )
                        )
                        .addActionRowComponents(confirmRow)
                    ],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                });

                const confirmCollector = msg.createMessageComponentCollector({
                    time: 30_000,
                    max: 1,
                    filter: ci => isOwner(ci.user.id) && ['bk_confirm_yes', 'bk_confirm_no'].includes(ci.customId),
                });

                confirmCollector.on('collect', async ci => {
                    await ci.deferUpdate().catch(() => {});

                    if (ci.customId === 'bk_confirm_no') {
                        await msg.edit(await buildPanel(currentSnapId));
                        return;
                    }

                    // Yükleniyor
                    await msg.edit({
                        components: [new ContainerBuilder().addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## ${getEmoji(message.guild, 'Icon', '💾')} Yedekleme Merkezi\n\n` +
                                `${getEmoji(message.guild, 'loading', '⏳')} ${actionLabel} geri yükleniyor...`
                            )
                        )],
                        flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                    });

                    let totalRestored = 0, totalErrors = 0;
                    let totalCreated = 0, totalUpdated = 0, totalRemapped = 0;
                    const detailLines = [];

                    if (i.customId === 'backup_restore_roles' || i.customId === 'backup_restore_all') {
                        const r = await guildBackup.restoreRoles(currentSnapId);
                        totalRestored += r.restored || 0;
                        totalErrors   += r.errors   || 0;
                        totalCreated  += r.created  || 0;
                        totalUpdated  += r.updated  || 0;
                        totalRemapped += r.remapped || 0;
                        detailLines.push(
                            `**Rol İşlemleri** → Kurulan: \`${r.created || 0}\` | Güncellenen: \`${r.updated || 0}\` | Setup Eşleme: \`${r.remapped || 0}\``
                        );
                    }
                    if (i.customId === 'backup_restore_channels' || i.customId === 'backup_restore_all') {
                        const r = await guildBackup.restoreChannels(currentSnapId);
                        totalRestored += r.restored || 0;
                        totalErrors   += r.errors   || 0;
                        totalCreated  += r.created  || 0;
                        totalUpdated  += r.updated  || 0;
                        totalRemapped += r.remapped || 0;
                        detailLines.push(
                            `**Kanal İşlemleri** → Kurulan: \`${r.created || 0}\` | Güncellenen: \`${r.updated || 0}\` | Setup Eşleme: \`${r.remapped || 0}\``
                        );
                    }

                    await msg.edit({
                        components: [new ContainerBuilder().addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## ${getEmoji(message.guild, 'Icon', '💾')} Yedekleme Merkezi\n\n` +
                                `${getEmoji(message.guild, 'Onay', '✅')} **${actionLabel} başarıyla geri yüklendi!**\n\n` +
                                `${getEmoji(message.guild, 'SagArrow', '›')} Başarılı: \`${totalRestored}\`\n` +
                                `${getEmoji(message.guild, 'Iptal', '❌')} Hatalı: \`${totalErrors}\`\n\n` +
                                `${getEmoji(message.guild, 'SagArrow', '›')} Kurulan: \`${totalCreated}\`\n` +
                                `${getEmoji(message.guild, 'SagArrow', '›')} Güncellenen: \`${totalUpdated}\`\n` +
                                `${getEmoji(message.guild, 'SagArrow', '›')} Setup Eşleme: \`${totalRemapped}\`\n\n` +
                                `${detailLines.join('\n') || ''}\n\n` +
                                `Panel 5 saniye sonra yenileniyor...`
                            )
                        )],
                        flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                    });

                    setTimeout(async () => {
                        snapshots = await guildBackup.listSnapshots();
                        await msg.edit(await buildPanel(currentSnapId));
                    }, 5000);
                });

                confirmCollector.on('end', async (_, reason) => {
                    if (reason === 'time') await msg.edit(await buildPanel(currentSnapId)).catch(() => {});
                });
            }
        });

        collector.on('end', async () => {
            try {
                await msg.edit({
                    components: [new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `## ${getEmoji(message.guild, 'Icon', '💾')} Yedekleme Merkezi\n\n` +
                            `${getEmoji(message.guild, 'Iptal', '❌')} Panel kapatıldı.`
                        )
                    )],
                    flags: MessageFlags.IsComponentsV2,
                });
                setTimeout(() => msg.delete().catch(() => {}), 5000);
            } catch {}
        });
    },
};