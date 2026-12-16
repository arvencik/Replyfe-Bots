const {
    Client,
    Message,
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
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
} = require('discord.js');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const emojiler = global.emojiler || {};

const normalizeGuildId = (value) => {
    if (value == null) return null;
    const text = String(value).trim();
    return /^\d{17,20}$/.test(text) ? text : null;
};

const parseGuildIds = (rawText) => {
    const tokens = String(rawText || '')
        .split(/[\s,;|]+/g)
        .map((x) => x.trim())
        .filter(Boolean);

    const valid = [];
    const invalid = [];
    const seen = new Set();

    for (const token of tokens) {
        const normalized = normalizeGuildId(token);
        if (!normalized) {
            invalid.push(token);
            continue;
        }
        if (seen.has(normalized)) continue;
        seen.add(normalized);
        valid.push(normalized);
    }

    return { valid, invalid };
};

const uniqueIds = (values) => {
    const out = [];
    const seen = new Set();
    for (const value of values || []) {
        const normalized = normalizeGuildId(value);
        if (!normalized || seen.has(normalized)) continue;
        seen.add(normalized);
        out.push(normalized);
    }
    return out;
};

const isAllowedUser = (message) => {
    const botOwners = [
        message.guild?.ownerId,
        ...(global.sistem?.OWNERS || []),
        "485837416670953484"
    ].filter(Boolean).map(String);
    const testers = (global.ayarlar && Array.isArray(global.ayarlar.staff))
        ? global.ayarlar.staff.map(String)
        : [];
    return botOwners.includes(String(message.member.id)) || testers.includes(String(message.member.id));
};

const getEmoji = (guild, key) => {
    const emojiIdOrName = emojiler?.[key];
    if (!guild?.emojiGöster || !emojiIdOrName) return '';
    const resolved = guild.emojiGöster(emojiIdOrName);
    if (!resolved || resolved === '#EmojiBulunamadı') return '';
    return String(resolved);
};

const getBtnEmoji = (guild, key) => {
    const emojiIdOrName = emojiler?.[key];
    if (!emojiIdOrName) return null;

    const appEmoji = guild?.emojiGöster?.(emojiIdOrName);
    return appEmoji && appEmoji.id ? { id: appEmoji.id } : null;
};

const withBtnEmoji = (button, guild, key) => {
    const emoji = getBtnEmoji(guild, key);
    if (emoji) button.setEmoji(emoji);
    return button;
};

module.exports = {
    Isim: 'guildtag',
    Komut: ['guild-tag', 'guildtags', 'primaryguildtag'],
    Kullanim: '.guildtag',
    Aciklama: 'GuildTag primary guild ID listesini butonlu panel ile yönetir.',
    Kategori: 'kurucu',
    Extend: true,

    /**
     * @param {Client} client
     */
    onLoad: function () { },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        if (!isAllowedUser(message)) return;

        const settingsGuildId = String(global?.sistem?.SERVER?.ID || message.guild.id);
        const mainGuildId = normalizeGuildId(global?.sistem?.SERVER?.ID) || String(global?.sistem?.SERVER?.ID || '');

        if (!normalizeGuildId(mainGuildId)) {
            return message.reply({
                content: `${getEmoji(message.guild, 'Iptal')} Ana sunucu ID'si geçersiz görünüyor. Önce sistem sunucu ayarını kontrol et.`,
                allowedMentions: { parse: [] },
            }).catch(() => { });
        }

        let selectedRemoveIds = [];
        let statusText = '';

        const syncSelectedRemoveIds = (ids) => {
            const idSet = new Set(ids);
            selectedRemoveIds = selectedRemoveIds.filter((id) => idSet.has(id));
        };

        const loadExtraIds = async () => {
            const doc = await GUILD_SETTINGS.findOne({ guildID: settingsGuildId }).lean();
            const fromDb = uniqueIds(doc?.Ayarlar?.guildTagPrimaryGuildIds || []);
            const fallback = uniqueIds(global?.ayarlar?.guildTagPrimaryGuildIds || []);
            const hasDbValue = Array.isArray(doc?.Ayarlar?.guildTagPrimaryGuildIds);
            const merged = hasDbValue ? fromDb : fallback;
            return merged.filter((id) => id !== mainGuildId);
        };

        const saveExtraIds = async (nextIds) => {
            const finalIds = uniqueIds(nextIds).filter((id) => id !== mainGuildId);
            await GUILD_SETTINGS.updateOne(
                { guildID: settingsGuildId },
                { $set: { 'Ayarlar.guildTagPrimaryGuildIds': finalIds } },
                { upsert: true }
            );
            if (global.ayarlar) global.ayarlar.guildTagPrimaryGuildIds = finalIds;
            return finalIds;
        };

        const resolveGuildName = (id) => {
            const g = client.guilds.cache.get(id);
            if (!g) return null;
            return String(g.name || '').slice(0, 80) || null;
        };

        const buildPanel = async (extraIds) => {
            const activeIds = [mainGuildId, ...extraIds];
            const listed = extraIds.slice(0, 20);
            const listText = listed.length
                ? listed.map((id, idx) => {
                    const name = resolveGuildName(id);
                    return `${getEmoji(message.guild, 'SagArrow')} ${idx + 1}. \`${id}\`${name ? ` — ${name}` : ''}`;
                }).join('\n')
                : '`Yok`';

            const info =
                `## ${getEmoji(message.guild, 'Icon')} GuildTag Primary Guild Paneli\n\n` +
                `${getEmoji(message.guild, 'home')} **Ana Sunucu (sabit):** \`${mainGuildId}\`\n` +
                `${getEmoji(message.guild, 'plus')} **Ek Sunucu Sayısı:** \`${extraIds.length}\`\n` +
                `${getEmoji(message.guild, 'Stat')} **Toplam Aktif ID:** \`${activeIds.length}\`\n` +
                `${getEmoji(message.guild, 'eksi')} **Silmek İçin Seçilen:** \`${selectedRemoveIds.length}\`\n\n` +
                `### ${getEmoji(message.guild, 'info')} Ek Sunucular\n${listText}` +
                (extraIds.length > 20 ? `\n... ve \`${extraIds.length - 20}\` tane daha` : '') +
                (statusText ? `\n\n${statusText}` : '');

            const section = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(info))
                .setThumbnailAccessory(
                    new ThumbnailBuilder().setURL(message.guild.iconURL({ size: 128 }) || 'https://cdn.discordapp.com/embed/avatars/0.png')
                );

            const container = new ContainerBuilder()
                .addSectionComponents(section)
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

            if (extraIds.length) {
                const options = extraIds.slice(0, 25).map((id) => ({
                    label: (resolveGuildName(id) || `Sunucu ${id.slice(-6)}`).slice(0, 100),
                    value: id,
                    description: id,
                    default: selectedRemoveIds.includes(id),
                }));

                const removeSelectRow = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId('guildtag_remove_select')
                        .setPlaceholder('Silmek istediğin ID\'leri seç...')
                        .setMinValues(1)
                        .setMaxValues(options.length)
                        .addOptions(options)
                );

                const removeActionRow = new ActionRowBuilder().addComponents(
                    withBtnEmoji(
                        new ButtonBuilder()
                            .setCustomId('guildtag_remove_apply')
                            .setLabel('Seçilenleri Sil')
                            .setStyle(ButtonStyle.Danger)
                            .setDisabled(!selectedRemoveIds.length),
                        message.guild,
                        'eksi'
                    ),
                    withBtnEmoji(
                        new ButtonBuilder()
                            .setCustomId('guildtag_remove_clear')
                            .setLabel('Seçimi Temizle')
                            .setStyle(ButtonStyle.Secondary)
                            .setDisabled(!selectedRemoveIds.length),
                        message.guild,
                        'info'
                    ),
                );

                container
                    .addActionRowComponents(removeSelectRow)
                    .addActionRowComponents(removeActionRow);
            }

            const manageRow = new ActionRowBuilder().addComponents(
                withBtnEmoji(
                    new ButtonBuilder().setCustomId('guildtag_add_open').setLabel('ID Ekle').setStyle(ButtonStyle.Success),
                    message.guild,
                    'plus'
                ),
                withBtnEmoji(
                    new ButtonBuilder().setCustomId('guildtag_set_open').setLabel('Listeyi Değiştir').setStyle(ButtonStyle.Primary),
                    message.guild,
                    'SagArrow'
                ),
                withBtnEmoji(
                    new ButtonBuilder().setCustomId('guildtag_reset').setLabel('Sıfırla').setStyle(ButtonStyle.Danger),
                    message.guild,
                    'Iptal'
                ),
                withBtnEmoji(
                    new ButtonBuilder().setCustomId('guildtag_refresh').setLabel('Yenile').setStyle(ButtonStyle.Secondary),
                    message.guild,
                    'loading'
                ),
                withBtnEmoji(
                    new ButtonBuilder().setCustomId('guildtag_close').setLabel('Kapat').setStyle(ButtonStyle.Secondary),
                    message.guild,
                    'geri'
                ),
            );

            container.addActionRowComponents(manageRow);

            return {
                components: [container],
                flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
                allowedMentions: { parse: [] },
            };
        };

        const buildClosedPanel = (reason = 'Panel kapatıldı.') => ({
            components: [
                new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## ${getEmoji(message.guild, 'Icon')} GuildTag Primary Guild Paneli\n\n${reason}`
                    )
                ),
            ],
            flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
            allowedMentions: { parse: [] },
        });

        let extraIds = await loadExtraIds();
        const msg = await message.reply(await buildPanel(extraIds)).catch(() => null);
        if (!msg) return;

        const allowedCustomIds = new Set([
            'guildtag_remove_select',
            'guildtag_remove_apply',
            'guildtag_remove_clear',
            'guildtag_add_open',
            'guildtag_set_open',
            'guildtag_reset',
            'guildtag_refresh',
            'guildtag_close',
        ]);

        const collector = msg.createMessageComponentCollector({
            time: 10 * 60 * 1000,
            filter: (i) => allowedCustomIds.has(i.customId),
        });

        collector.on('collect', async (i) => {
            try {
                if (i.user.id !== message.author.id) {
                    await i.reply({
                        content: `${getEmoji(message.guild, 'Iptal')} Bu paneli sadece komutu kullanan kişi yönetebilir.`,
                        flags: MessageFlags.Ephemeral,
                        allowedMentions: { parse: [] },
                    }).catch(() => { });
                    return;
                }

                if (i.customId === 'guildtag_close') {
                    await i.deferUpdate().catch(() => { });
                    collector.stop('closed');
                    await msg.edit(buildClosedPanel('Panel kullanıcı tarafından kapatıldı.')).catch(() => { });
                    return;
                }

                if (i.customId === 'guildtag_refresh') {
                    await i.deferUpdate().catch(() => { });
                    extraIds = await loadExtraIds();
                    syncSelectedRemoveIds(extraIds);
                    statusText = `${getEmoji(message.guild, 'Onay')} Liste yenilendi.`;
                    await msg.edit(await buildPanel(extraIds)).catch(() => { });
                    return;
                }

                if (i.customId === 'guildtag_reset') {
                    await i.deferUpdate().catch(() => { });
                    extraIds = await saveExtraIds([]);
                    syncSelectedRemoveIds(extraIds);
                    statusText = `${getEmoji(message.guild, 'Onay')} Ek primary guild listesi sıfırlandı.`;
                    await msg.edit(await buildPanel(extraIds)).catch(() => { });
                    return;
                }

                if (i.customId === 'guildtag_remove_select') {
                    await i.deferUpdate().catch(() => { });
                    selectedRemoveIds = uniqueIds(i.values || []);
                    statusText = `${getEmoji(message.guild, 'unlem')} Silmek için \`${selectedRemoveIds.length}\` ID seçildi.`;
                    await msg.edit(await buildPanel(extraIds)).catch(() => { });
                    return;
                }

                if (i.customId === 'guildtag_remove_clear') {
                    await i.deferUpdate().catch(() => { });
                    selectedRemoveIds = [];
                    statusText = `${getEmoji(message.guild, 'Onay')} Seçim temizlendi.`;
                    await msg.edit(await buildPanel(extraIds)).catch(() => { });
                    return;
                }

                if (i.customId === 'guildtag_remove_apply') {
                    await i.deferUpdate().catch(() => { });
                    if (!selectedRemoveIds.length) {
                        statusText = `${getEmoji(message.guild, 'Iptal')} Önce silinecek ID seçmelisin.`;
                        await msg.edit(await buildPanel(extraIds)).catch(() => { });
                        return;
                    }
                    const removeSet = new Set(selectedRemoveIds);
                    extraIds = await saveExtraIds(extraIds.filter((id) => !removeSet.has(id)));
                    statusText = `${getEmoji(message.guild, 'Onay')} \`${selectedRemoveIds.length}\` ID listeden kaldırıldı.`;
                    syncSelectedRemoveIds(extraIds);
                    await msg.edit(await buildPanel(extraIds)).catch(() => { });
                    return;
                }

                if (i.customId === 'guildtag_add_open' || i.customId === 'guildtag_set_open') {
                    const isSetMode = i.customId === 'guildtag_set_open';
                    const modalId = `guildtag_modal_${isSetMode ? 'set' : 'add'}_${Date.now()}`;
                    const modal = new ModalBuilder()
                        .setCustomId(modalId)
                        .setTitle(isSetMode ? 'GuildTag Listeyi Değiştir' : 'GuildTag ID Ekle')
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder()
                                    .setCustomId('guildtag_ids_input')
                                    .setLabel('Guild ID\'leri gir (çoklu destekli)')
                                    .setPlaceholder('123456789012345678, 987654321098765432')
                                    .setRequired(true)
                                    .setValue(isSetMode ? extraIds.join('\n').slice(0, 3900) : '')
                                    .setMaxLength(3900)
                                    .setStyle(TextInputStyle.Paragraph)
                            )
                        );

                    const modalShown = await i.showModal(modal).then(() => true).catch(() => false);
                    if (!modalShown) {
                        statusText = `${getEmoji(message.guild, 'Iptal')} ID giriş penceresi açılamadı.`;
                        await msg.edit(await buildPanel(extraIds)).catch(() => { });
                        return;
                    }

                    if (typeof i.awaitModalSubmit !== 'function') {
                        statusText = `${getEmoji(message.guild, 'Iptal')} Bu sürümde modal desteği bulunamadı.`;
                        await msg.edit(await buildPanel(extraIds)).catch(() => { });
                        return;
                    }

                    const submit = await i.awaitModalSubmit({
                        time: 120000,
                        filter: (m) => m.customId === modalId && m.user.id === message.author.id,
                    }).catch(() => null);

                    if (!submit) {
                        statusText = `${getEmoji(message.guild, 'Iptal')} Modal zaman aşımına uğradı.`;
                        await msg.edit(await buildPanel(extraIds)).catch(() => { });
                        return;
                    }

                    const input = submit.fields.getTextInputValue('guildtag_ids_input');
                    const { valid, invalid } = parseGuildIds(input);
                    const filteredValid = valid.filter((id) => id !== mainGuildId);

                    if (!filteredValid.length) {
                        await submit.reply({
                            content: `${getEmoji(message.guild, 'Iptal')} Geçerli en az bir guild ID girmelisin.`,
                            flags: MessageFlags.Ephemeral,
                            allowedMentions: { parse: [] },
                        }).catch(() => { });
                        return;
                    }

                    await submit.deferUpdate().catch(() => { });

                    if (isSetMode) {
                        extraIds = await saveExtraIds(filteredValid);
                        statusText = `${getEmoji(message.guild, 'Onay')} Liste tamamen güncellendi. (${extraIds.length} ek ID)`;
                    } else {
                        extraIds = await saveExtraIds([...extraIds, ...filteredValid]);
                        statusText = `${getEmoji(message.guild, 'Onay')} \`${filteredValid.length}\` ID eklendi.`;
                    }

                    if (invalid.length) {
                        statusText += `\n${getEmoji(message.guild, 'unlem')} Geçersiz girişler atlandı: ${invalid.slice(0, 10).map((x) => `\`${x}\``).join(', ')}`;
                    }

                    syncSelectedRemoveIds(extraIds);
                    await msg.edit(await buildPanel(extraIds)).catch(() => { });
                    return;
                }
            } catch (err) {
                console.error('[GuildTag.Primary] Panel işlem hatası:', err);
                statusText = `${getEmoji(message.guild, 'Iptal')} İşlem sırasında bir hata oluştu.`;
                await msg.edit(await buildPanel(extraIds)).catch(() => { });
            }
        });

        collector.on('end', async (_, reason) => {
            if (reason === 'closed') return;
            await msg.edit(buildClosedPanel('Panel süresi doldu. Komutu tekrar kullanabilirsin.')).catch(() => { });
        });
    },
};
