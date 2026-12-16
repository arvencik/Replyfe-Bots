const { Client, Message, MessageFlags, TextDisplayBuilder, ContainerBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, SeparatorBuilder, SeparatorSpacingSize, StringSelectMenuBuilder, SectionBuilder, ThumbnailBuilder, Colors, PermissionFlagsBits } = require("discord.js");

const GUARD_SETTINGS = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const PermRoles = require('../../../../Global/Databases/Schemas/Guards/Guild.Protection.Roles.Backup');
const RISK_SETTINGS = require('../../../../Global/Databases/Schemas/Guards/Guild.RiskScore.Settings');
const RiskScore = require('../../../../Global/Functions/RiskScore.Helper');
const ms = require('ms')
const { genEmbed } = require("../../../../Global/Init/Embed");

const DANGEROUS_PERMS = [
    PermissionFlagsBits.Administrator,
    PermissionFlagsBits.ManageRoles,
    PermissionFlagsBits.ManageChannels,
    PermissionFlagsBits.ManageGuild,
    PermissionFlagsBits.BanMembers,
    PermissionFlagsBits.KickMembers,
    PermissionFlagsBits.ManageNicknames,
    PermissionFlagsBits.ManageEmojisAndStickers,
    PermissionFlagsBits.ManageWebhooks,
];

const guardOptions = [
    { key: 'guildProtection', label: 'Sunucu Güvenliği' },
    { key: 'roleGuard', label: 'Rol Koruması' },
    { key: 'channelGuard', label: 'Kanal Koruması' },
    { key: 'botGuard', label: 'Bot Koruması' },
    { key: 'everyoneGuard', label: 'Everyone Koruması' },
    { key: 'webhookGuard', label: 'Webhook Koruması' },
    { key: 'guildGuard', label: 'Sunucu Ayar Koruması' },
    { key: 'webGuard', label: 'Web Koruması' },
    { key: 'offlineGuard', label: 'Çevrimdışı Bot Koruması' },
    { key: 'emojiGuard', label: 'Emoji Koruması' },
    { key: 'stickerGuard', label: 'Sticker Koruması' },
    { key: 'pruneGuard', label: 'Prune Koruması' },
    { key: 'memberRoleGuard', label: 'Üye Rol Koruması' },
    { key: 'banGuard', label: 'Ban Koruması' },
    { key: 'muteGuard', label: 'Mute Koruması' },
    { key: 'kickGuard', label: 'Kick Koruması' },
    { key: 'disconnectGuard', label: 'Sesli Atma Koruması' },
    { key: 'nicknameGuard', label: 'İsim Değiştirme Koruması' },
    { key: 'urlSpam', label: 'URL Spam Koruması' },

];

module.exports = {
    Isim: "güvenlik",
    Komut: ["yarram", "guard-settings", "guards", "arvenguard", "guard"],
    Kullanim: "",
    Aciklama: "",
    Kategori: "-",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {

    },

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */

    onRequest: async function (client, message, args) {
        let uye = message.mentions.roles.first() || message.mentions.users.first() || message.mentions.channels.first() || message.guild.roles.cache.get(args[0]) || message.guild.members.cache.get(args[0]) || message.guild.channels.cache.get(args[0])
        const [guardSettings_init, guildSettings_init, permLockedCount] = await Promise.all([
            GUARD_SETTINGS.findOne({ guildID: message.guild.id }).lean().catch(() => null),
            GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID }).lean().catch(() => null),
            PermRoles.countDocuments({ guildID: message.guild.id }).catch(() => 0),
        ]);
        let guardSettings = guardSettings_init;
        let guildSettings = guildSettings_init;
        let permLocked = permLockedCount > 0;
        ayarlar = guildSettings?.Ayarlar || {};
        let option = ["dokunulmaz", "full", "sunucu", "bot", "roller", "kanallar", "sağtık", "emojisticker"]
        let id;
        if (uye) id = uye.id
        const guardSettingsSafe = guardSettings || {};
        let whiteListRow = new ActionRowBuilder().addComponents([
            new ButtonBuilder()
                .setLabel("Dokunulmaz Yönetim")
                .setCustomId("dokunulmaz")
                .setEmoji("uye")
                .setStyle(guardSettingsSafe.unManageable?.includes(id) ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
                .setLabel("Full Yönetim")
                .setCustomId("fullaccess")
                .setEmoji("uye")
                .setStyle(guardSettingsSafe.fullAccess?.includes(id) ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
                .setLabel("Sunucu Yönetimi")
                .setCustomId("guildsetting")
                .setEmoji("uye")
                .setStyle(guardSettingsSafe.guildAccess?.includes(id) ? ButtonStyle.Success : ButtonStyle.Secondary),
        ])
        let whiteListRowTwo = new ActionRowBuilder().addComponents([
            new ButtonBuilder()
                .setLabel("Rol Oluştur/Sil")
                .setCustomId("rolupdate")
                .setEmoji("uye")
                .setStyle(guardSettingsSafe.rolesAccess?.includes(id) ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
                .setLabel("Kanal")
                .setCustomId("channelupdate")
                .setEmoji("uye")
                .setStyle(guardSettingsSafe.channelsAccess?.includes(id) ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
                .setLabel("Emoji")
                .setCustomId("emojiupdate")
                .setEmoji("uye")
                .setStyle(guardSettingsSafe.emojiAccess?.includes(id) ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
                .setLabel("Sticker")
                .setCustomId("stickerupdate")
                .setEmoji("uye")
                .setStyle((guardSettingsSafe.stickerAccess || []).includes(id) ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
                .setLabel("Bot")
                .setCustomId("botupdate")
                .setEmoji("uye")
                .setStyle(guardSettingsSafe.botAccess?.includes(id) ? ButtonStyle.Success : ButtonStyle.Secondary),
        ])
        let whiteListRowThree = new ActionRowBuilder().addComponents([
            new ButtonBuilder()
                .setLabel("Ban")
                .setCustomId("banupdate")
                .setEmoji("uye")
                .setStyle((guardSettingsSafe.banAccess || []).includes(id) ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
                .setLabel("Kick")
                .setCustomId("kickupdate")
                .setEmoji("uye")
                .setStyle((guardSettingsSafe.kickAccess || []).includes(id) ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
                .setLabel("Rol Ver/Al")
                .setCustomId("rolegiveupdate")
                .setEmoji("uye")
                .setStyle((guardSettingsSafe.roleGiveAccess || []).includes(id) ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
                .setLabel("Sustur/Bağlantı")
                .setCustomId("memberupdate")
                .setEmoji("uye")
                .setStyle(guardSettingsSafe.memberAccess?.includes(id) ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
                .setLabel("Chat")
                .setCustomId("chatguvenli")
                .setEmoji("uye")
                .setStyle(ayarlar.chatİzinliler.includes(id) ? ButtonStyle.Success : ButtonStyle.Secondary)
        ])



        let home = new ButtonBuilder()
            .setCustomId("guard_main")
            .setLabel("Ana Menü")
            .setEmoji("Shield")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true)

        let guardSetting = new ButtonBuilder()
            .setCustomId("guard_manager")
            .setLabel("Güvenlik Ayarları")
            .setEmoji("ayarlar")
            .setStyle(ButtonStyle.Secondary)

        let guardManage = new ButtonBuilder()
            .setCustomId("guard_manage")
            .setLabel("Beyaz Liste Görüntüle")
            .setEmoji("uye")
            .setStyle(ButtonStyle.Secondary)
        let queryManage = new ButtonBuilder()
            .setCustomId("backup")
            .setLabel("Yedekleme İşlemi Başlat")
            .setEmoji("restore")
            .setStyle(ButtonStyle.Secondary)

        let closePanel = new ButtonBuilder()
            .setCustomId("closePanel")
            .setLabel("Kapat")
            .setEmoji(typeof message.guild.emojiGöster(emojiler.Iptal) === 'object' ? { id: message.guild.emojiGöster(emojiler.Iptal).id } : undefined)
            .setStyle(ButtonStyle.Danger)

        let riskRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("guard_risk")
                .setLabel("Risk Skoru")
                .setEmoji(appEmoji("Shield") || "🛡️")
                .setStyle(ButtonStyle.Secondary)
        )

        // Gece modu hesapla (Türkiye = UTC+3, 02:00-12:00 arası)
        const _turkeyHour = (new Date().getUTCHours() + 3) % 24;
        const _nightModeActive = guardSettingsSafe.nightMode !== false && (_turkeyHour >= 2 && _turkeyHour < 12);

        // Perm kilit butonu (dinamik — duruma göre yeşil/kırmızı)
        const buildPermLockRow = (locked) => new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('guard_perm_toggle')
                .setLabel(locked ? '🔴 Rol Permleri KİLİTLİ — Açmak için tıkla' : '🟢 Rol Permleri AÇIK — Kilitlemek için tıkla')
                .setStyle(locked ? ButtonStyle.Danger : ButtonStyle.Success)
        );
        let permLockRow = buildPermLockRow(permLocked);

        let oneRows = new ActionRowBuilder().addComponents([
            home,
            guardSetting,
            guardManage,
            queryManage,
            closePanel
        ])

        // Gece modu durum butonu (devre dışı — sadece bilgi)
        const nightModeStatusRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('nightModeStatus')
                .setLabel(_nightModeActive
                    ? `🌙 Gece Modu Aktif (02:00-12:00 TR)`
                    : guardSettingsSafe.nightMode !== false
                        ? `☀️ Gece Modu Pasif (Aktifleşme: 02:00 TR)`
                        : `🌙 Gece Modu Özelliği Kapalı`)
                .setStyle(_nightModeActive ? ButtonStyle.Primary : ButtonStyle.Secondary)
                .setDisabled(true)
        );

        // Ana menü içeriği - Components V2 formatında (embeds kullanılamaz)
        let anaMenuContent = `Aşağıda sunucunun güvenlik sistemi ve güvenliğe takılmış kayıtlar bulunmaktadır. Ayarları güncellemek istiyorsanız aşağıdaki düğmeleri kullanabilirsiniz.

**${message.guild.emojiGöster(emojiler.staff)} Güvenlik Bilgisi**
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Sunucu Güvenliği: ** ${guardSettings.guildProtection ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Haftalık Güvenlik Raporu: ** ${ayarlar.SMS ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** SMS/MMS Bilgilendirme: ** ${ayarlar.SMS ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Whatsapp Bilgilendirme: ** ${ayarlar.WHATSAPP ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Telegram Bilgilendirme: ** ${ayarlar.TELEGRAM ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Numaralar: ** ${ayarlar.Numaralar ? ayarlar.Numaralar.map(x => "+447379972249" + x).join(", ") : "Numara Bulunamadı!"} **

**${message.guild.emojiGöster(emojiler.staff)} Son Güvenlik Kayıtları**
${guardSettings.Process ? guardSettings.Process.length > 0 ? guardSettings.Process.sort((a, b) => b.date - a.date).slice(0, 10).map((x, index) => `** ${index + 1} ** <@!${x.target}> [**${x.type}**] ${x.member ? `(<@!${x.member}>) ` : ""}(<t:${String(x.date).slice(0, 10)}:R>)`).join("\n") : "Yakın zamanda bir kayıt bulunamadı." : "Yakın zamanda bir kayıt bulunamadı."}

Bir üyeyi beyaz listeye ekleyip/çıkartmak için ${global.sistem.botSettings.Prefixs[0]}guard <@arven/ID> komutunu kullanabilirsiniz.`

        // --- SELECT MENU EKLEME ---
        // Şemadaki tüm boolean guard ayarları
        const allGuardOptions = [
            { key: 'guildProtection', label: 'Sunucu Güvenliği' },
            { key: 'roleGuard', label: 'Rol Koruması' },
            { key: 'channelGuard', label: 'Kanal Koruması' },
            { key: 'botGuard', label: 'Bot Koruması' },
            { key: 'everyoneGuard', label: 'Everyone Koruması' },
            { key: 'webhookGuard', label: 'Webhook Koruması' },
            { key: 'guildGuard', label: 'Sunucu Ayar Koruması' },
            { key: 'webGuard', label: 'Web Koruması' },
            { key: 'offlineGuard', label: 'Çevrimdışı Bot Koruması' },
            { key: 'emojiGuard', label: 'Emoji Koruması' },
            { key: 'stickerGuard', label: 'Sticker Koruması' },
            { key: 'pruneGuard', label: 'Prune Koruması' },
            { key: 'memberRoleGuard', label: 'Üye Rol Koruması' },
            { key: 'banGuard', label: 'Ban Koruması' },
            { key: 'muteGuard', label: 'Mute Koruması' },
            { key: 'kickGuard', label: 'Kick Koruması' },
            { key: 'disconnectGuard', label: 'Sesli Atma Koruması' },
            { key: 'nicknameGuard', label: 'İsim Değiştirme Koruması' },
            { key: 'urlSpam', label: 'URL Spam Koruması' },
        ];
        const guardSelectOptions = allGuardOptions.map(opt => ({
            label: opt.label,
            value: opt.key,
            emoji: guardSettings[opt.key]
                ? (typeof message.guild.emojiGöster(emojiler.Onay) === 'object' ? { id: message.guild.emojiGöster(emojiler.Onay).id } : undefined)
                : (typeof message.guild.emojiGöster(emojiler.Iptal) === 'object' ? { id: message.guild.emojiGöster(emojiler.Iptal).id } : undefined),
            description: guardSettings[opt.key] ? 'Aktif' : 'Devre Dışı',
        }));
        const guardSelectMenu = new StringSelectMenuBuilder()
            .setCustomId('guard_select_menu')
            .setPlaceholder('Bir güvenlik ayarı seçin (aç/kapat)')
            .addOptions(guardSelectOptions);
        const guardSelectRow = new ActionRowBuilder().addComponents(guardSelectMenu);
        // --- SELECT MENU EKLEME SONU ---

        if (!uye) {
            // Sunucu profil resmi thumbnail'i - Tüm metin içeriği SectionBuilder'a ekleniyor
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.staff)} ${ayarlar ? ayarlar.serverName ? ayarlar.serverName : message.guild.name : message.guild.name} Güvenlik Paneli\n\n${anaMenuContent}`)
                )
                .setThumbnailAccessory(
                    new ThumbnailBuilder({
                        media: {
                            url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                        }
                    })
                );

            // Components V2 formatında ana menü
            const anaMenuComponents = [
                new ContainerBuilder()
                    .addSectionComponents(section)
                    .addSeparatorComponents(
                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                    )
                    .addActionRowComponents(oneRows)
                    .addActionRowComponents(riskRow)
                    .addActionRowComponents(nightModeStatusRow)
                    .addActionRowComponents(permLockRow)
                    .addSeparatorComponents(
                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                    )
                    .addActionRowComponents(guardSelectRow),
            ];

            let msg = await message.reply({
                content: null,
                components: anaMenuComponents,
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                allowedMentions: { parse: [] }
            });
            const mainPanelIds = ['closePanel', 'guard_perm_toggle', 'backup', 'guard_select_menu', 'guard_manager', 'guard_manage', 'wl_prev', 'wl_next', 'guard_main', 'guard_risk'];
            var filter = (i) => i.user.id == message.member.id && mainPanelIds.includes(i.customId)
            let collector = msg.createMessageComponentCollector({ filter: filter, time: 120000 })
            collector.on('end', i => msg.delete().catch(err => { }))
            collector.on('collect', async (i) => {
                if (i.customId == "closePanel") {
                    message.delete().catch(err => { })
                    msg.delete().catch(err => { })
                    return;
                }

                // ── Perm Kilidi Toggle ────────────────────────────────────
                if (i.customId === 'guard_perm_toggle') {
                    await i.deferUpdate().catch(() => { });
                    try {
                        permLocked = (await PermRoles.countDocuments({ guildID: message.guild.id }).catch(() => 0)) > 0;

                        if (!permLocked) {
                            // Permleri kilitle
                            const rolesWithDangerousPerms = message.guild.roles.cache
                                .filter(rol => rol.editable && DANGEROUS_PERMS.some(p => rol.permissions.has(p)));

                            for (const [, rol] of rolesWithDangerousPerms) {
                                const permStr = rol.permissions.bitfield.toString();
                                await PermRoles.updateOne(
                                    { Role: rol.id },
                                    { $set: { guildID: message.guild.id, Reason: 'Guard Panel — Manuel Kilit', Permissions: permStr } },
                                    { upsert: true }
                                ).catch(() => { });
                                await rol.setPermissions(0n).catch(() => { });
                            }
                            permLocked = true;
                        } else {
                            // Permleri geri aç
                            const savedRoles = await PermRoles.find({ guildID: message.guild.id }).catch(() => []);
                            for (const data of savedRoles) {
                                const rol = message.guild.roles.cache.get(data.Role);
                                if (!rol) continue;
                                try {
                                    const perms = BigInt(data.Permissions || '0');
                                    await rol.setPermissions(perms).catch(() => { });
                                } catch { /* geçersiz Permissions değeri */ }
                            }
                            await PermRoles.deleteMany({ guildID: message.guild.id }).catch(() => { });
                            permLocked = false;
                        }

                        // Tüm bileşenleri sıfırdan yeniden inşa et
                        const _newPermLockRow = buildPermLockRow(permLocked);
                        const _newSection = new SectionBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                                `## ${message.guild.emojiGöster(emojiler.staff)} ${ayarlar?.serverName || message.guild.name} Güvenlik Paneli\n\n${anaMenuContent}`
                            ))
                            .setThumbnailAccessory(new ThumbnailBuilder({
                                media: { url: message.guild.iconURL({ size: 512 }) || 'https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png' }
                            }));

                        const _newOneRows = new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setCustomId('guard_main').setLabel('Ana Menü').setEmoji("Shield").setStyle(ButtonStyle.Secondary).setDisabled(true),
                            new ButtonBuilder().setCustomId('guard_manager').setLabel('Güvenlik Ayarları').setEmoji("ayarlar").setStyle(ButtonStyle.Secondary),
                            new ButtonBuilder().setCustomId('guard_manage').setLabel('Beyaz Liste Görüntüle').setEmoji("uye").setStyle(ButtonStyle.Secondary),
                            new ButtonBuilder().setCustomId('backup').setLabel('Yedekleme İşlemi Başlat').setEmoji("restore").setStyle(ButtonStyle.Secondary),
                            new ButtonBuilder().setCustomId('closePanel').setLabel('Kapat').setStyle(ButtonStyle.Danger),
                        );

                        const _newRiskRow = new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setCustomId('guard_risk').setLabel('Risk Skoru').setEmoji(appEmoji("Shield") || "🛡️").setStyle(ButtonStyle.Secondary),
                        );

                        const _newNightRow = new ActionRowBuilder().addComponents(
                            new ButtonBuilder()
                                .setCustomId('nightModeStatus')
                                .setLabel(_nightModeActive ? '🌙 Gece Modu Aktif (02:00-12:00 TR)' : guardSettingsSafe.nightMode !== false ? '☀️ Gece Modu Pasif (Aktifleşme: 02:00 TR)' : '🌙 Gece Modu Özelliği Kapalı')
                                .setStyle(_nightModeActive ? ButtonStyle.Primary : ButtonStyle.Secondary)
                                .setDisabled(true)
                        );

                        const _newSelectRow = new ActionRowBuilder().addComponents(
                            new StringSelectMenuBuilder()
                                .setCustomId('guard_select_menu')
                                .setPlaceholder('Bir güvenlik ayarı seçin (aç/kapat)')
                                .addOptions(allGuardOptions.map(opt => ({
                                    label: opt.label,
                                    value: opt.key,
                                    emoji: guardSettings[opt.key]
                                        ? (typeof message.guild.emojiGöster(emojiler.Onay) === 'object' ? { id: message.guild.emojiGöster(emojiler.Onay).id } : undefined)
                                        : (typeof message.guild.emojiGöster(emojiler.Iptal) === 'object' ? { id: message.guild.emojiGöster(emojiler.Iptal).id } : undefined),
                                    description: guardSettings[opt.key] ? 'Aktif' : 'Devre Dışı',
                                })))
                        );

                        await msg.edit({
                            components: [
                                new ContainerBuilder()
                                    .addSectionComponents(_newSection)
                                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                                    .addActionRowComponents(_newOneRows)
                                    .addActionRowComponents(_newRiskRow)
                                    .addActionRowComponents(_newNightRow)
                                    .addActionRowComponents(_newPermLockRow)
                                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                                    .addActionRowComponents(_newSelectRow),
                            ],
                            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                        }).catch(err => { console.error('[PERM_TOGGLE] msg.edit error:', err?.message); });

                    } catch (err) {
                        console.error('[PERM_TOGGLE] Unhandled error:', err?.message || err);
                    }
                    return;
                }
                if (i.customId == "backup") {
                    const { guildBackup } = require('../../../../Global/Init/Guild.Backup');
                    await guildBackup.guildChannels()
                    await guildBackup.guildRoles()
                    oneRows.components[3].setDisabled(true).setLabel("Yedekleme Başarıyla Alınd!").setStyle(ButtonStyle.Success)
                    // Buton güncellemesi için mesajı güncelle
                    const updatedSection = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.staff)} ${ayarlar ? ayarlar.serverName ? ayarlar.serverName : message.guild.name : message.guild.name} Güvenlik Paneli\n\n${anaMenuContent}`)
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({
                                media: {
                                    url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                                }
                            })
                        );
                    const updatedMainMenuComponents = [
                        new ContainerBuilder()
                            .addSectionComponents(updatedSection)
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                            )
                            .addActionRowComponents(oneRows)
                            .addActionRowComponents(riskRow)
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                            )
                            .addActionRowComponents(guardSelectRow),
                    ];
                    await msg.edit({ components: updatedMainMenuComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })
                    await i.deferUpdate().catch(err => { })
                    return;
                }
                // --- SELECT MENU INTERACTION ---
                if (i.customId == 'guard_select_menu') {
                    await i.deferUpdate();
                    const selected = i.values[0];
                    let current = guardSettings[selected];
                    await GUARD_SETTINGS.updateOne({ guildID: message.guild.id }, { $set: { [selected]: !current } }, { upsert: true });
                    guardSettings = await GUARD_SETTINGS.findOne({ guildID: message.guild.id });
                    // Menü güncelle
                    const updatedOptions = allGuardOptions.map(opt => ({
                        label: opt.label,
                        value: opt.key,
                        emoji: guardSettings[opt.key]
                            ? (typeof message.guild.emojiGöster(emojiler.Onay) === 'object' ? { id: message.guild.emojiGöster(emojiler.Onay).id } : undefined)
                            : (typeof message.guild.emojiGöster(emojiler.Iptal) === 'object' ? { id: message.guild.emojiGöster(emojiler.Iptal).id } : undefined),
                        description: guardSettings[opt.key] ? 'Aktif' : 'Devre Dışı',
                    }));
                    const updatedMenu = new StringSelectMenuBuilder()
                        .setCustomId('guard_select_menu')
                        .setPlaceholder('Bir güvenlik ayarı seçin (aç/kapat)')
                        .addOptions(updatedOptions);
                    const updatedRow = new ActionRowBuilder().addComponents(updatedMenu);

                    // Ana menüyü Components V2 formatında güncelle
                    const updatedSectionForSelect = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.staff)} ${ayarlar ? ayarlar.serverName ? ayarlar.serverName : message.guild.name : message.guild.name} Güvenlik Paneli\n\n${anaMenuContent}`)
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({
                                media: {
                                    url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                                }
                            })
                        );
                    const updatedAnaMenuComponents = [
                        new ContainerBuilder()
                            .addSectionComponents(updatedSectionForSelect)
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                            )
                            .addActionRowComponents(oneRows)
                            .addActionRowComponents(riskRow)
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                            )
                            .addActionRowComponents(updatedRow),
                    ];

                    await msg.edit({ components: updatedAnaMenuComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
                    return;
                }

                if (i.customId == "guard_manager") {
                    let backMenu = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId("maincikdon")
                            .setLabel("⏮️ Geri Dön")
                            .setStyle(ButtonStyle.Primary)
                    )
                    let arvenRow = new ActionRowBuilder().addComponents([
                        new ButtonBuilder()
                            .setCustomId("guardState")
                            .setLabel(`Güvenliği ${guardSettings.guildProtection ? "Kapat" : "Aç"}`)
                            .setStyle(guardSettings.guildProtection ? ButtonStyle.Secondary : ButtonStyle.Danger),
                        new ButtonBuilder()
                            .setCustomId("limitSettings")
                            .setLabel(`Limit Ayarları`)
                            .setDisabled(guardSettings.guildProtection ? false : true)
                            .setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder()
                            .setCustomId("smsState")
                            .setLabel(`SMS/MMS ${ayarlar.SMS ? "Kapat" : "Aç"}`)
                            .setDisabled(guardSettings.guildProtection ? false : true)
                            .setStyle(ayarlar.SMS ? ButtonStyle.Secondary : ButtonStyle.Danger),
                        new ButtonBuilder()
                            .setCustomId("wpState")
                            .setLabel(ayarlar.SMS ? `WhatsApp/Telegram ${ayarlar.WHATSAPP || ayarlar.TELEGRAM ? "Kapat" : "Aç"}` : "SMS/MMS Gerekli")
                            .setDisabled(ayarlar.SMS ? false : true)
                            .setStyle(ayarlar.SMS ? ayarlar.WHATSAPP || ayarlar.TELEGRAM ? ButtonStyle.Secondary : ButtonStyle.Danger : ButtonStyle.Success)
                    ])

                    // Gece modu toggle butonu (nightMode özelliğini aç/kapat)
                    const nightModeToggleRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId('nightModeToggle')
                            .setLabel(guardSettings.nightMode !== false
                                ? `🌙 Gece Modu Özelliği: Açık — Kapat`
                                : `🌙 Gece Modu Özelliği: Kapalı — Aç`)
                            .setStyle(guardSettings.nightMode !== false ? ButtonStyle.Secondary : ButtonStyle.Danger)
                    );

                    // Güvenlik ayarları menüsü içeriği - Components V2 formatında
                    let guardManagerContent = anaMenuContent;
                    const guardManagerSection = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.staff)} ${ayarlar ? ayarlar.serverName ? ayarlar.serverName : message.guild.name : message.guild.name} Güvenlik Paneli\n\n${guardManagerContent}`)
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({
                                media: {
                                    url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                                }
                            })
                        );
                    const guardManagerComponents = [
                        new ContainerBuilder()
                            .addSectionComponents(guardManagerSection)
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                            )
                            .addActionRowComponents(arvenRow)
                            .addActionRowComponents(nightModeToggleRow)
                            .addActionRowComponents(backMenu),
                    ];

                    await i.deferUpdate().catch(err => { })
                    await msg.edit({ components: guardManagerComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })

                    // Güvenlik ayarları için yeni collector oluştur
                    const guardPanelIds = ['nightModeToggle', 'maincikdon', 'guardState', 'limitSettings', 'smsState', 'wpState'];
                    var guardFilter = (i) => i.user.id == message.member.id && guardPanelIds.includes(i.customId)
                    let guardCollector = msg.createMessageComponentCollector({ filter: guardFilter, time: 120000 })
                    guardCollector.on('end', i => { })
                    guardCollector.on('collect', async (i) => {
                        if (i.customId == 'nightModeToggle') {
                            await i.deferUpdate().catch(() => { });
                            const currentNM = guardSettings.nightMode !== false;
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { nightMode: !currentNM } }, { upsert: true });
                            guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
                            nightModeToggleRow.components[0]
                                .setLabel(guardSettings.nightMode !== false
                                    ? `🌙 Gece Modu Özelliği: Açık — Kapat`
                                    : `🌙 Gece Modu Özelliği: Kapalı — Aç`)
                                .setStyle(guardSettings.nightMode !== false ? ButtonStyle.Secondary : ButtonStyle.Danger);
                            await msg.edit({
                                components: [
                                    new ContainerBuilder()
                                        .addSectionComponents(guardManagerSection)
                                        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                                        .addActionRowComponents(arvenRow)
                                        .addActionRowComponents(nightModeToggleRow)
                                        .addActionRowComponents(backMenu),
                                ], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                            }).catch(() => { });
                            return;
                        }
                        if (i.customId == "maincikdon") {
                            // Ana menüye dön
                            oneRows.components[0].setDisabled(true)
                            oneRows.components[1].setDisabled(false)
                            oneRows.components[2].setDisabled(false)

                            const backToMainSection = new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.staff)} ${ayarlar ? ayarlar.serverName ? ayarlar.serverName : message.guild.name : message.guild.name} Güvenlik Paneli\n\n${anaMenuContent}`)
                                )
                                .setThumbnailAccessory(
                                    new ThumbnailBuilder({
                                        media: {
                                            url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                                        }
                                    })
                                );
                            const mainMenuComponents = [
                                new ContainerBuilder()
                                    .addSectionComponents(backToMainSection)
                                    .addSeparatorComponents(
                                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                                    )
                                    .addActionRowComponents(oneRows)
                                    .addSeparatorComponents(
                                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                                    )
                                    .addActionRowComponents(guardSelectRow),
                            ];
                            await i.deferUpdate().catch(err => { })
                            await msg.edit({ components: mainMenuComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })
                            guardCollector.stop()
                            return;
                        }
                        if (i.customId == "guardState") {
                            await i.deferUpdate().catch(err => { })
                            let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                            if (guardSettings.guildProtection) {
                                arvenRow.components[1].setDisabled(true)
                                arvenRow.components[2].setDisabled(true)
                                arvenRow.components[3].setDisabled(true)
                                arvenRow.components[0].setStyle(ButtonStyle.Danger).setLabel(`Güvenliği Aç`)
                                await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "guildProtection": false } }, { upsert: true })
                            } else if (!guardSettings.guildProtection) {
                                let guildSettings = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                                if (guildSettings) ayarlar = guildSettings.Ayarlar
                                arvenRow.components[1].setDisabled(false)
                                arvenRow.components[2].setDisabled(false)
                                if (ayarlar.SMS) arvenRow.components[3].setDisabled(false)
                                arvenRow.components[0].setStyle(ButtonStyle.Secondary).setLabel(`Güvenliği Kapat`)
                                await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "guildProtection": true } }, { upsert: true })

                            }
                            // Veritabanından güncel verileri çek
                            guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                            let guildSettings = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                            if (guildSettings) ayarlar = guildSettings.Ayarlar
                            // İçeriği yeniden oluştur
                            guardManagerContent = `Aşağıda sunucunun güvenlik sistemi ve güvenliğe takılmış kayıtlar bulunmaktadır. Ayarları güncellemek istiyorsanız aşağıdaki düğmeleri kullanabilirsiniz.

**${message.guild.emojiGöster(emojiler.staff)} Güvenlik Bilgisi**
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Sunucu Güvenliği: ** ${guardSettings.guildProtection ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Haftalık Güvenlik Raporu: ** ${ayarlar.SMS ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** SMS/MMS Bilgilendirme: ** ${ayarlar.SMS ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Whatsapp Bilgilendirme: ** ${ayarlar.WHATSAPP ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Telegram Bilgilendirme: ** ${ayarlar.TELEGRAM ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Numaralar: ** ${ayarlar.Numaralar ? ayarlar.Numaralar.map(x => "+447379972249" + x).join(", ") : "Numara Bulunamadı!"} **

**${message.guild.emojiGöster(emojiler.staff)} Son Güvenlik Kayıtları**
${guardSettings.Process ? guardSettings.Process.length > 0 ? guardSettings.Process.sort((a, b) => b.date - a.date).slice(0, 10).map((x, index) => `** ${index + 1} ** <@!${x.target}> [**${x.type}**] ${x.member ? `(<@!${x.member}>) ` : ""}(<t:${String(x.date).slice(0, 10)}:R>)`).join("\n") : "Yakın zamanda bir kayıt bulunamadı." : "Yakın zamanda bir kayıt bulunamadı."}

Bir üyeyi beyaz listeye ekleyip/çıkartmak için ${global.sistem.botSettings.Prefixs[0]}guard <@arven/ID> komutunu kullanabilirsiniz.`
                            // Mesajı güncelle
                            const updatedGuardManagerSection = new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.staff)} ${ayarlar ? ayarlar.serverName ? ayarlar.serverName : message.guild.name : message.guild.name} Güvenlik Paneli\n\n${guardManagerContent}`)
                                )
                                .setThumbnailAccessory(
                                    new ThumbnailBuilder({
                                        media: {
                                            url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                                        }
                                    })
                                );
                            const updatedGuardManagerComponents = [
                                new ContainerBuilder()
                                    .addSectionComponents(updatedGuardManagerSection)
                                    .addSeparatorComponents(
                                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                                    )
                                    .addActionRowComponents(arvenRow)
                                    .addActionRowComponents(backMenu),
                            ];
                            await msg.edit({ components: updatedGuardManagerComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })
                        }
                        if (i.customId == "limitSettings") {
                            await i.deferUpdate().catch(err => { })
                            let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })

                            // Aksiyon tipi emoji ve label haritası
                            const ACTION_DETAILS = {
                                roles: { emoji: '👑', label: 'Rol Oluştur/Sil' },
                                channels: { emoji: '📁', label: 'Kanal Oluştur/Sil' },
                                ban: { emoji: '🔨', label: 'Ban' },
                                kick: { emoji: '🚪', label: 'Kick' },
                                prune: { emoji: '🧹', label: 'Üye Çıkartma' },
                                rolegive: { emoji: '🎭', label: 'Rol Ver/Al' },
                                guild: { emoji: '⚙️', label: 'Sunucu Ayarları' },
                                bot: { emoji: '🤖', label: 'Bot Ekle/Çıkar' },
                                emoji: { emoji: '😀', label: 'Emoji' },
                                sticker: { emoji: '🎨', label: 'Sticker' },
                                member: { emoji: '🔇', label: 'Sustur/Bağlantı Kes' },
                                webhook: { emoji: '🔗', label: 'Webhook' }
                            };

                            // Gece modu kontrolü
                            const turkeyHour = (new Date().getUTCHours() + 3) % 24;
                            const isNightModeActive = guardSettings.nightMode !== false && turkeyHour >= 2 && turkeyHour < 12;

                            // Başlık ve mod göstergesi
                            const modeEmoji = isNightModeActive ? '🌙' : '☀️';
                            const modeText = isNightModeActive ? 'Gece Modu Aktif' : 'Gündüz Modu';
                            const titleBar = `${modeEmoji} **${message.guild.name} — Limit Ayarları** ${modeEmoji}`;

                            // Gece modu detaylı bilgi kutusu
                            const nightModeInfo = isNightModeActive
                                ? `\n\`\`\`yaml\n🌙 GECE MODU AKTİF\nSaat: ${turkeyHour.toString().padStart(2, '0')}:00 (02:00 - 12:00 arası)\nEtki: Tüm limitler YARILANMIŞTIR\n\`\`\`\n`
                                : `\n\`\`\`yaml\n☀️ Gündüz Modu Aktif\nGece modu 02:00'da devreye girecek\n\`\`\`\n`;

                            // Aksiyon bazlı limitler - Tablo formatında
                            const actionLimits = guardSettings.actionLimits || {};
                            let actionLimitContent = '';

                            if (Object.keys(actionLimits).length === 0) {
                                actionLimitContent = '> *Henüz aksiyon limiti tanımlanmamış.*';
                            } else {
                                // Tablo başlığı
                                actionLimitContent += '```\n┌──────────────────────┬─────────────┬─────────────┐\n';
                                actionLimitContent += '│ Aksiyon              │ Normal      │ Gece Modu   │\n';
                                actionLimitContent += '├──────────────────────┼─────────────┼─────────────┤\n';

                                Object.entries(ACTION_DETAILS).forEach(([key, details]) => {
                                    const v = actionLimits[key];
                                    if (!v) return;

                                    const normalLimit = v.count.toString().padStart(3, ' ');
                                    const nightLimit = isNightModeActive
                                        ? Math.max(1, Math.ceil(v.count / 2)).toString().padStart(3, ' ')
                                        : '—';

                                    const row = `│ ${details.emoji} ${details.label.padEnd(18)} │ ${normalLimit} / ${v.time.padEnd(3)} │ ${nightLimit} / ${v.time.padEnd(3)} │\n`;
                                    actionLimitContent += row;
                                });

                                actionLimitContent += '└──────────────────────┴─────────────┴─────────────┘\n```';
                            }

                            // Üye/Rol bazlı özel limitler (aksiyon bazlı + legacy) — tablo görünümü
                            const memberLimits = guardSettings.memberLimits || {};
                            let memberLimitRows = [];

                            const addMemberLimitRow = (targetName, actionKey, cfg) => {
                                if (!cfg || typeof cfg !== 'object') return;
                                const count = Number(cfg.count);
                                const time = String(cfg.time || '').trim();
                                if (!count || count < 1 || !time) return;
                                memberLimitRows.push({
                                    target: targetName,
                                    action: actionKey === 'default' ? 'Genel' : (ACTION_DETAILS[actionKey]?.label || actionKey),
                                    count,
                                    time
                                });
                            };

                            Object.entries(memberLimits).forEach(([id, entry]) => {
                                const role = message.guild.roles.cache.get(id);
                                const member = message.guild.members.cache.get(id);
                                const targetName = role ? `@${role.name}` : member ? member.user.username : id;

                                if (entry && typeof entry === 'object' && entry.actionLimits && typeof entry.actionLimits === 'object') {
                                    Object.entries(entry.actionLimits).forEach(([actionKey, cfg]) => addMemberLimitRow(targetName, actionKey, cfg));
                                    if (entry.default && typeof entry.default === 'object') addMemberLimitRow(targetName, 'default', entry.default);
                                }

                                // Legacy format: { count, time }
                                if (entry && typeof entry === 'object' && (entry.count || entry.time)) {
                                    addMemberLimitRow(targetName, 'default', entry);
                                }
                            });

                            let memberLimitContent = '';
                            if (memberLimitRows.length === 0) {
                                memberLimitContent = '> *Henüz özel üye/rol limiti tanımlanmamış.*';
                            } else {
                                memberLimitContent += '```\n┌────────────────────┬──────────────────┬──────────────┬──────────────┐\n';
                                memberLimitContent += '│ Hedef              │ Aksiyon          │ Normal       │ Gece Modu    │\n';
                                memberLimitContent += '├────────────────────┼──────────────────┼──────────────┼──────────────┤\n';

                                memberLimitRows.slice(0, 20).forEach((row) => {
                                    const target = String(row.target || '').slice(0, 18).padEnd(18);
                                    const action = String(row.action || '').slice(0, 16).padEnd(16);
                                    const normal = `${String(row.count).padStart(3, ' ')} / ${row.time}`.slice(0, 12).padEnd(12);
                                    const night = isNightModeActive
                                        ? `${String(Math.max(1, Math.ceil(row.count / 2))).padStart(3, ' ')} / ${row.time}`.slice(0, 12).padEnd(12)
                                        : '—'.padEnd(12);

                                    memberLimitContent += `│ ${target} │ ${action} │ ${normal} │ ${night} │\n`;
                                });

                                memberLimitContent += '└────────────────────┴──────────────────┴──────────────┴──────────────┘\n```';
                                if (memberLimitRows.length > 20) {
                                    memberLimitContent += `\n> ... ${memberLimitRows.length - 20} kayıt daha var.`;
                                }
                            }

                            // Limit ayarları içeriği - Components V2 formatında
                            let limitSettingsContent = `${titleBar}
${nightModeInfo}
${appEmoji("Dot") || "🔹"} **Aksiyon Bazlı Limitler**
${actionLimitContent}
${appEmoji("Dot") || "🔹"} **Özel Üye/Rol Limitleri**
${memberLimitContent}
${isNightModeActive ? '\n> 🌙 *Gece modunda limitler otomatik olarak yarıya indirilir.*' : ''}`;

                            const limitSettingsComponents = [
                                new ContainerBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(limitSettingsContent),
                                    )
                                    .addSeparatorComponents(
                                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                                    )
                                    .addActionRowComponents(
                                        new ActionRowBuilder().addComponents([
                                            new ButtonBuilder().setCustomId("limitAksiyonAyarla").setLabel("Aksiyon Limiti").setStyle(ButtonStyle.Primary),
                                            new ButtonBuilder().setCustomId("limitOzelEkle").setLabel("Üye/Rol Limit Ekle").setStyle(ButtonStyle.Secondary),
                                            new ButtonBuilder().setCustomId("limitOzelSil").setLabel("Üye/Rol Limit Sil").setStyle(ButtonStyle.Danger),
                                        ])
                                    )
                                    .addActionRowComponents(backMenu),
                            ];

                            await msg.edit({ components: limitSettingsComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })

                            // Limit sayfası butonları için ayrı collector
                            const limitPageFilter = (bi) => bi.user.id === message.member.id && ['limitAksiyonAyarla', 'limitOzelEkle', 'limitOzelSil', 'maincikdon'].includes(bi.customId);
                            const limitPageCollector = msg.createMessageComponentCollector({ filter: limitPageFilter, time: 120000 });
                            limitPageCollector.on('collect', async (bi) => {
                                // Aksiyon bazlı limit ayarla
                                if (bi.customId === 'limitAksiyonAyarla') {
                                    const { StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
                                    // Önce aksiyon tipini seç
                                    const selectMenu = new StringSelectMenuBuilder()
                                        .setCustomId('limitAksiyonSelect')
                                        .setPlaceholder('Hangi aksiyon tipi?')
                                        .addOptions([
                                            { label: 'Rol Oluştur/Sil', value: 'roles' },
                                            { label: 'Kanal Oluştur/Sil', value: 'channels' },
                                            { label: 'Ban', value: 'ban' },
                                            { label: 'Kick', value: 'kick' },
                                            { label: 'Üye Çıkartma', value: 'prune' },
                                            { label: 'Rol Ver/Al', value: 'rolegive' },
                                            { label: 'Sunucu Ayarları', value: 'guild' },
                                            { label: 'Bot Ekle/Çıkar', value: 'bot' },
                                            { label: 'Emoji', value: 'emoji' },
                                            { label: 'Sticker', value: 'sticker' },
                                            { label: 'Sustur/Bağlantı Kes', value: 'member' },
                                            { label: 'Webhook', value: 'webhook' },
                                        ]);
                                    const selectRow = new ActionRowBuilder().addComponents(selectMenu);
                                    await bi.reply({ content: 'Limitini ayarlamak istediğin aksiyon tipini seç:', components: [selectRow], flags: 64 }).catch(() => { });
                                    const selectResponse = await bi.channel.awaitMessageComponent({
                                        filter: ci => ci.user.id === message.member.id && ci.customId === 'limitAksiyonSelect',
                                        time: 30000
                                    }).catch(() => null);
                                    if (!selectResponse) return;
                                    const selectedType = selectResponse.values[0];
                                    const selectedLabel = { roles: 'Rol Oluştur/Sil', channels: 'Kanal Oluştur/Sil', ban: 'Ban', kick: 'Kick', prune: 'Üye Çıkartma', rolegive: 'Rol Ver/Al', guild: 'Sunucu Ayarları', bot: 'Bot Ekle/Çıkar', emoji: 'Emoji', sticker: 'Sticker', member: 'Sustur/Bağlantı Kes', webhook: 'Webhook' }[selectedType];
                                    const currentAL = (guardSettings.actionLimits || {})[selectedType];
                                    const modal = new ModalBuilder()
                                        .setCustomId('limitAksiyonModal')
                                        .setTitle(`${selectedLabel} Limiti`)
                                        .addComponents(
                                            new ActionRowBuilder().addComponents(
                                                new TextInputBuilder().setCustomId('limitCount').setLabel('İşlem Sayısı (1-100)').setStyle(TextInputStyle.Short).setRequired(true).setValue(currentAL ? String(currentAL.count) : '').setPlaceholder('Örn: 3').setMinLength(1).setMaxLength(3)
                                            ),
                                            new ActionRowBuilder().addComponents(
                                                new TextInputBuilder().setCustomId('limitTime').setLabel('Süre (örn: 3m, 1h)').setStyle(TextInputStyle.Short).setRequired(true).setValue(currentAL ? currentAL.time : '').setPlaceholder('Örn: 3m').setMinLength(1).setMaxLength(6)
                                            )
                                        );
                                    await selectResponse.showModal(modal).catch(() => { });
                                    const submitted = await selectResponse.awaitModalSubmit({ time: 60000, filter: m => m.user.id === message.member.id && m.customId === 'limitAksiyonModal' }).catch(() => null);
                                    if (!submitted) return;
                                    await submitted.deferUpdate().catch(() => { });
                                    const count = parseInt(submitted.fields.getTextInputValue('limitCount'));
                                    const timeRaw = submitted.fields.getTextInputValue('limitTime').trim();
                                    if (isNaN(count) || count < 1 || count > 100) return submitted.followUp({ content: 'Geçersiz işlem sayısı (1-100).', flags: MessageFlags.Ephemeral }).catch(() => { });
                                    if (!ms(timeRaw)) return submitted.followUp({ content: 'Geçersiz süre. Örn: 3m, 1h', flags: MessageFlags.Ephemeral }).catch(() => { });
                                    await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { [`actionLimits.${selectedType}`]: { count, time: timeRaw } } }, { upsert: true });
                                    limitPageCollector.stop();
                                    let kom = client.commands.find(x => x.Isim == "güvenlik");
                                    kom.onRequest(client, message, args);
                                }
                                // Özel limit ekle (üye veya rol) — hedef + aksiyon bazlı seçim
                                else if (bi.customId === 'limitOzelEkle') {
                                    const { ModalBuilder, TextInputBuilder, TextInputStyle, UserSelectMenuBuilder, RoleSelectMenuBuilder, StringSelectMenuBuilder } = require('discord.js');

                                    // 1. Adım: Hedef türü seçimi (Üye / Rol)
                                    const targetTypeRow = new ActionRowBuilder().addComponents(
                                        new ButtonBuilder().setCustomId('limitOzel_typeUser').setLabel('Üye').setStyle(ButtonStyle.Primary),
                                        new ButtonBuilder().setCustomId('limitOzel_typeRole').setLabel('Rol').setStyle(ButtonStyle.Primary)
                                    );

                                    await bi.reply({
                                        content: `${message.guild.emojiGöster(emojiler.staff) || ''} **Özel Limit Ekle**\n\nLimit tanımlamak istediğin hedefi seç:`,
                                        components: [targetTypeRow],
                                        flags: 64
                                    }).catch(() => { });

                                    const typeResponse = await bi.channel.awaitMessageComponent({
                                        filter: ci => ci.user.id === message.member.id && ['limitOzel_typeUser', 'limitOzel_typeRole'].includes(ci.customId),
                                        time: 30000
                                    }).catch(() => null);
                                    if (!typeResponse) return;

                                    const isRoleTarget = typeResponse.customId === 'limitOzel_typeRole';

                                    // 2. Adım: Üye veya Rol seçimi (türe göre ayrı menü)
                                    const targetSelectRow = new ActionRowBuilder().addComponents(
                                        isRoleTarget
                                            ? new RoleSelectMenuBuilder().setCustomId('limitOzel_targetSelect').setPlaceholder('Limit tanımlanacak rolü seç...').setMinValues(1).setMaxValues(1)
                                            : new UserSelectMenuBuilder().setCustomId('limitOzel_targetSelect').setPlaceholder('Limit tanımlanacak üyeyi seç...').setMinValues(1).setMaxValues(1)
                                    );

                                    await typeResponse.update({
                                        content: `${message.guild.emojiGöster(emojiler.staff) || ''} **Özel Limit Ekle**\n\nLimit tanımlamak istediğin ${isRoleTarget ? 'rolü' : 'üyeyi'} seç:`,
                                        components: [targetSelectRow]
                                    }).catch(() => { });

                                    const targetResponse = await bi.channel.awaitMessageComponent({
                                        filter: ci => ci.user.id === message.member.id && ci.customId === 'limitOzel_targetSelect',
                                        time: 30000
                                    }).catch(() => null);
                                    if (!targetResponse) return;

                                    const selectedId = targetResponse.values[0];
                                    const isRole = isRoleTarget;
                                    const targetId = selectedId;
                                    const targetName = isRole
                                        ? (message.guild.roles.cache.get(selectedId)?.name || selectedId)
                                        : (message.guild.members.cache.get(selectedId)?.user?.username || targetResponse.users?.first?.()?.username || selectedId);

                                    // 2. Adım: Aksiyon seçimi
                                    const actionSelectRow = new ActionRowBuilder().addComponents(
                                        new StringSelectMenuBuilder()
                                            .setCustomId('limitOzel_actionSelect')
                                            .setPlaceholder('Limit uygulanacak aksiyonu seç...')
                                            .addOptions(
                                                Object.entries(ACTION_DETAILS).map(([key, details]) => ({
                                                    label: details.label,
                                                    value: key,
                                                    description: `${details.label} işlemleri için özel limit`
                                                }))
                                            )
                                    );

                                    await targetResponse.update({
                                        content: `${message.guild.emojiGöster(emojiler.staff) || ''} **Özel Limit Ekle**\n\nHedef: **${isRole ? '@' : ''}${targetName}**\nŞimdi aksiyonu seç:`,
                                        components: [actionSelectRow]
                                    }).catch(() => { });

                                    const actionResponse = await bi.channel.awaitMessageComponent({
                                        filter: ci => ci.user.id === message.member.id && ci.customId === 'limitOzel_actionSelect',
                                        time: 30000
                                    }).catch(() => null);
                                    if (!actionResponse) return;
                                    const selectedAction = actionResponse.values[0];
                                    const selectedActionLabel = ACTION_DETAILS[selectedAction]?.label || selectedAction;

                                    // 3. Adım: Limit değerleri için modal
                                    const modal = new ModalBuilder()
                                        .setCustomId('limitOzelEkleModal')
                                        .setTitle(`${selectedActionLabel.slice(0, 20)} — Limit`)
                                        .addComponents(
                                            new ActionRowBuilder().addComponents(
                                                new TextInputBuilder().setCustomId('limitCount').setLabel('İşlem Sayısı (1-100)').setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder('Örn: 20').setMinLength(1).setMaxLength(3)
                                            ),
                                            new ActionRowBuilder().addComponents(
                                                new TextInputBuilder().setCustomId('limitTime').setLabel('Süre (örn: 3m, 1h, 30m)').setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder('Örn: 3m').setMinLength(1).setMaxLength(6)
                                            )
                                        );

                                    await actionResponse.showModal(modal).catch(() => { });
                                    const submitted = await actionResponse.awaitModalSubmit({ time: 60000, filter: m => m.user.id === message.member.id && m.customId === 'limitOzelEkleModal' }).catch(() => null);
                                    if (!submitted) return;
                                    await submitted.deferUpdate().catch(() => { });

                                    const count = parseInt(submitted.fields.getTextInputValue('limitCount'));
                                    const timeRaw = submitted.fields.getTextInputValue('limitTime').trim();
                                    if (isNaN(count) || count < 1 || count > 100) return submitted.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal) || ''} Geçersiz işlem sayısı (1-100 arası olmalı).`, flags: MessageFlags.Ephemeral }).catch(() => { });
                                    const timeParsed = ms(timeRaw);
                                    if (!timeParsed || timeParsed < 60000 || timeParsed > 86400000) return submitted.followUp({ content: `${message.guild.emojiGöster(emojiler.Iptal) || ''} Geçersiz süre. Örn: 2m, 30m, 1h`, flags: MessageFlags.Ephemeral }).catch(() => { });

                                    await GUARD_SETTINGS.updateOne(
                                        { guildID: sistem.SERVER.ID },
                                        { $set: { [`memberLimits.${targetId}.actionLimits.${selectedAction}`]: { count, time: timeRaw } } },
                                        { upsert: true }
                                    );
                                    await submitted.followUp({ content: `${message.guild.emojiGöster(emojiler.Onay) || ''} **${isRole ? '@' : ''}${targetName}** için **${selectedActionLabel}** limiti ayarlandı: \`${count}\` işlem / \`${timeRaw}\``, flags: MessageFlags.Ephemeral }).catch(() => { });
                                    limitPageCollector.stop();
                                    let kom = client.commands.find(x => x.Isim == "güvenlik");
                                    kom.onRequest(client, message, args);
                                }
                                // Özel limit sil — Menülü seçim
                                else if (bi.customId === 'limitOzelSil') {
                                    const { StringSelectMenuBuilder } = require('discord.js');
                                    const freshGuard = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID }).lean().catch(() => null);
                                    const currentLimits = freshGuard?.memberLimits || {};
                                    const entries = Object.entries(currentLimits);

                                    if (entries.length === 0) {
                                        await bi.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal) || ''} Şu anda tanımlı özel limit bulunmuyor.`, flags: 64 }).catch(() => { });
                                        return;
                                    }

                                    const options = [];
                                    const addDeleteOption = (id, labelPrefix, actionKey, cfg) => {
                                        if (!cfg || typeof cfg !== 'object') return;
                                        const count = Number(cfg.count);
                                        const time = String(cfg.time || '').trim();
                                        if (!count || count < 1 || !time) return;
                                        const actionLabel = actionKey === 'default' ? 'Genel' : (ACTION_DETAILS[actionKey]?.label || actionKey);
                                        options.push({
                                            label: `${labelPrefix} • ${actionLabel}`.slice(0, 100),
                                            value: `${id}|${actionKey}`,
                                            description: `${count} işlem / ${time}`
                                        });
                                    };

                                    entries.forEach(([id, v]) => {
                                        const role = message.guild.roles.cache.get(id);
                                        const member = message.guild.members.cache.get(id);
                                        const labelPrefix = role ? `@${role.name}` : member ? `${member.user.username}` : id;

                                        if (v && typeof v === 'object' && v.actionLimits && typeof v.actionLimits === 'object') {
                                            Object.entries(v.actionLimits).forEach(([actionKey, cfg]) => addDeleteOption(id, labelPrefix, actionKey, cfg));
                                            if (v.default && typeof v.default === 'object') addDeleteOption(id, labelPrefix, 'default', v.default);
                                        }

                                        // Legacy format
                                        if (v && typeof v === 'object' && (v.count || v.time)) {
                                            addDeleteOption(id, labelPrefix, 'legacy', v);
                                        }
                                    });

                                    if (options.length === 0) {
                                        await bi.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal) || ''} Silinebilir özel limit kaydı bulunamadı.`, flags: 64 }).catch(() => { });
                                        return;
                                    }

                                    const deleteSelect = new ActionRowBuilder().addComponents(
                                        new StringSelectMenuBuilder()
                                            .setCustomId('limitOzel_deleteSelect')
                                            .setPlaceholder('Silmek istediğin limiti seç...')
                                            .setMinValues(1)
                                            .setMaxValues(Math.min(options.length, 25))
                                            .addOptions(options.slice(0, 25))
                                    );

                                    await bi.reply({
                                        content: `${message.guild.emojiGöster(emojiler.staff) || ''} **Özel Limit Sil**\n\nSilmek istediğin limitleri seç (birden fazla seçebilirsin):`,
                                        components: [deleteSelect],
                                        flags: 64
                                    }).catch(() => { });

                                    const deleteResponse = await bi.channel.awaitMessageComponent({
                                        filter: ci => ci.user.id === message.member.id && ci.customId === 'limitOzel_deleteSelect',
                                        time: 30000
                                    }).catch(() => null);
                                    if (!deleteResponse) return;

                                    const toDelete = deleteResponse.values;
                                    const unsetObj = {};
                                    const touchedTargets = new Set();
                                    toDelete.forEach(val => {
                                        const [targetId, actionKey] = String(val).split('|');
                                        if (!targetId) return;
                                        touchedTargets.add(targetId);
                                        if (actionKey === 'legacy') unsetObj[`memberLimits.${targetId}`] = '';
                                        else if (actionKey === 'default') unsetObj[`memberLimits.${targetId}.default`] = '';
                                        else unsetObj[`memberLimits.${targetId}.actionLimits.${actionKey}`] = '';
                                    });
                                    await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $unset: unsetObj });

                                    // Boş kalan hedef kayıtlarını temizle
                                    const afterDelete = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID }).lean().catch(() => null);
                                    const cleanupUnset = {};
                                    for (const targetId of touchedTargets) {
                                        const entry = afterDelete?.memberLimits?.[targetId];
                                        if (!entry || typeof entry !== 'object') continue;
                                        const hasLegacy = Number(entry.count) > 0 && String(entry.time || '').trim().length > 0;
                                        const hasDefault = entry.default && Number(entry.default.count) > 0 && String(entry.default.time || '').trim().length > 0;
                                        const hasActions = entry.actionLimits && typeof entry.actionLimits === 'object' && Object.keys(entry.actionLimits).length > 0;
                                        if (!hasLegacy && !hasDefault && !hasActions) cleanupUnset[`memberLimits.${targetId}`] = '';
                                    }
                                    if (Object.keys(cleanupUnset).length > 0) {
                                        await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $unset: cleanupUnset });
                                    }

                                    const deletedNames = toDelete.map(val => {
                                        const [targetId, actionKey] = String(val).split('|');
                                        const role = message.guild.roles.cache.get(targetId);
                                        const member = message.guild.members.cache.get(targetId);
                                        const target = role ? `@${role.name}` : member ? `${member.user.username}` : targetId;
                                        const action = actionKey === 'legacy' ? 'Genel (Legacy)' : actionKey === 'default' ? 'Genel' : (ACTION_DETAILS[actionKey]?.label || actionKey);
                                        return `${target} • ${action}`;
                                    }).join('\n');

                                    await deleteResponse.update({ content: `${message.guild.emojiGöster(emojiler.Onay) || ''} **${toDelete.length}** adet özel limit silindi:\n${deletedNames}`, components: [] }).catch(() => { });
                                    limitPageCollector.stop();
                                    let kom = client.commands.find(x => x.Isim == "güvenlik");
                                    kom.onRequest(client, message, args);
                                }
                                else if (bi.customId === 'maincikdon') {
                                    await bi.deferUpdate().catch(() => { });
                                    limitPageCollector.stop();
                                }
                            });
                        }
                        if (i.customId == "smsState") {
                            await i.deferUpdate().catch(err => { })
                            let guildSettings = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                            if (guildSettings) ayarlar = guildSettings.Ayarlar
                            if (ayarlar.SMS) {
                                arvenRow.components[2].setStyle(ButtonStyle.Danger).setLabel(`SMS/MMS Aç`)
                                arvenRow.components[3].setDisabled(true).setStyle(ButtonStyle.Success).setLabel(`SMS/MMS Gerekli`)
                                await GUILD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "Ayarlar.SMS": false } }, { upsert: true })
                                await GUILD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "Ayarlar.WHATSAPP": false, "Ayarlar.TELEGRAM": false } }, { upsert: true })
                            } else if (!ayarlar.SMS) {
                                arvenRow.components[3].setDisabled(false).setLabel(`WhatsApp/Telegram Aç`).setStyle(ButtonStyle.Danger)
                                arvenRow.components[2].setStyle(ButtonStyle.Secondary).setLabel(`SMS/MMS Kapat`)
                                await GUILD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "Ayarlar.SMS": true } }, { upsert: true })

                            }
                            // Veritabanından güncel verileri çek
                            let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                            guildSettings = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                            if (guildSettings) ayarlar = guildSettings.Ayarlar
                            // İçeriği yeniden oluştur
                            guardManagerContent = `Aşağıda sunucunun güvenlik sistemi ve güvenliğe takılmış kayıtlar bulunmaktadır. Ayarları güncellemek istiyorsanız aşağıdaki düğmeleri kullanabilirsiniz.

**${message.guild.emojiGöster(emojiler.staff)} Güvenlik Bilgisi**
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Sunucu Güvenliği: ** ${guardSettings.guildProtection ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Haftalık Güvenlik Raporu: ** ${ayarlar.SMS ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** SMS/MMS Bilgilendirme: ** ${ayarlar.SMS ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Whatsapp Bilgilendirme: ** ${ayarlar.WHATSAPP ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Telegram Bilgilendirme: ** ${ayarlar.TELEGRAM ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Numaralar: ** ${ayarlar.Numaralar ? ayarlar.Numaralar.map(x => "+447379972249" + x).join(", ") : "Numara Bulunamadı!"} **

**${message.guild.emojiGöster(emojiler.staff)} Son Güvenlik Kayıtları**
${guardSettings.Process ? guardSettings.Process.length > 0 ? guardSettings.Process.sort((a, b) => b.date - a.date).slice(0, 10).map((x, index) => `** ${index + 1} ** <@!${x.target}> [**${x.type}**] ${x.member ? `(<@!${x.member}>) ` : ""}(<t:${String(x.date).slice(0, 10)}:R>)`).join("\n") : "Yakın zamanda bir kayıt bulunamadı." : "Yakın zamanda bir kayıt bulunamadı."}

Bir üyeyi beyaz listeye ekleyip/çıkartmak için ${global.sistem.botSettings.Prefixs[0]}guard <@arven/ID> komutunu kullanabilirsiniz.`
                            // Mesajı güncelle
                            const updatedSmsSection = new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.staff)} ${ayarlar ? ayarlar.serverName ? ayarlar.serverName : message.guild.name : message.guild.name} Güvenlik Paneli\n\n${guardManagerContent}`)
                                )
                                .setThumbnailAccessory(
                                    new ThumbnailBuilder({
                                        media: {
                                            url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                                        }
                                    })
                                );
                            const updatedGuardManagerComponents = [
                                new ContainerBuilder()
                                    .addSectionComponents(updatedSmsSection)
                                    .addSeparatorComponents(
                                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                                    )
                                    .addActionRowComponents(arvenRow)
                                    .addActionRowComponents(backMenu),
                            ];
                            await msg.edit({ components: updatedGuardManagerComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })
                        }
                        if (i.customId == "wpState") {
                            await i.deferUpdate().catch(err => { })
                            let guildSettings = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                            if (guildSettings) ayarlar = guildSettings.Ayarlar
                            if (ayarlar.WHATSAPP | ayarlar.TELEGRAM) {
                                arvenRow.components[3].setStyle(ButtonStyle.Danger).setLabel(`WhatsApp/Telegram Aç`)
                                await GUILD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "Ayarlar.WHATSAPP": false, "Ayarlar.TELEGRAM": false } }, { upsert: true })

                            } else if (!ayarlar.WHATSAPP || !ayarlar.TELEGRAM) {
                                arvenRow.components[3].setStyle(ButtonStyle.Secondary).setLabel(`WhatsApp/Telegram Kapat`)
                                await GUILD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "Ayarlar.WHATSAPP": true, "Ayarlar.TELEGRAM": true } }, { upsert: true })

                            }
                            // Veritabanından güncel verileri çek
                            let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                            guildSettings = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                            if (guildSettings) ayarlar = guildSettings.Ayarlar
                            // İçeriği yeniden oluştur
                            guardManagerContent = `Aşağıda sunucunun güvenlik sistemi ve güvenliğe takılmış kayıtlar bulunmaktadır. Ayarları güncellemek istiyorsanız aşağıdaki düğmeleri kullanabilirsiniz.

**${message.guild.emojiGöster(emojiler.staff)} Güvenlik Bilgisi**
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Sunucu Güvenliği: ** ${guardSettings.guildProtection ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Haftalık Güvenlik Raporu: ** ${ayarlar.SMS ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** SMS/MMS Bilgilendirme: ** ${ayarlar.SMS ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Whatsapp Bilgilendirme: ** ${ayarlar.WHATSAPP ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Telegram Bilgilendirme: ** ${ayarlar.TELEGRAM ? `Aktif ${message.guild.emojiGöster(emojiler.Onay)}` : `Devre-Dışı ${message.guild.emojiGöster(emojiler.Iptal)}`} **
** ${message.guild.emojiGöster(emojiler.AsagiList)}  ** Numaralar: ** ${ayarlar.Numaralar ? ayarlar.Numaralar.map(x => "+447379972249" + x).join(", ") : "Numara Bulunamadı!"} **

**${message.guild.emojiGöster(emojiler.staff)} Son Güvenlik Kayıtları**
${guardSettings.Process ? guardSettings.Process.length > 0 ? guardSettings.Process.sort((a, b) => b.date - a.date).slice(0, 10).map((x, index) => `** ${index + 1} ** <@!${x.target}> [**${x.type}**] ${x.member ? `(<@!${x.member}>) ` : ""}(<t:${String(x.date).slice(0, 10)}:R>)`).join("\n") : "Yakın zamanda bir kayıt bulunamadı." : "Yakın zamanda bir kayıt bulunamadı."}

Bir üyeyi beyaz listeye ekleyip/çıkartmak için ${global.sistem.botSettings.Prefixs[0]}guard <@arven/ID> komutunu kullanabilirsiniz.`
                            // Mesajı güncelle
                            const updatedWpSection = new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.staff)} ${ayarlar ? ayarlar.serverName ? ayarlar.serverName : message.guild.name : message.guild.name} Güvenlik Paneli\n\n${guardManagerContent}`)
                                )
                                .setThumbnailAccessory(
                                    new ThumbnailBuilder({
                                        media: {
                                            url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                                        }
                                    })
                                );
                            const updatedGuardManagerComponents = [
                                new ContainerBuilder()
                                    .addSectionComponents(updatedWpSection)
                                    .addSeparatorComponents(
                                        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                                    )
                                    .addActionRowComponents(arvenRow)
                                    .addActionRowComponents(backMenu),
                            ];
                            await msg.edit({ components: updatedGuardManagerComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })
                        }
                    })
                    return;
                }
                if (i.customId == "guard_risk") {
                    await i.deferUpdate().catch(err => { })

                    const buildRiskContent = async () => {
                        const rs = await RiskScore.getSettings(sistem.SERVER.ID);
                        const onay = message.guild.emojiGöster(emojiler.Onay);
                        const iptal = message.guild.emojiGöster(emojiler.Iptal);
                        const ok = message.guild.emojiGöster(emojiler.AsagiList);
                        const autoLabel = rs.autoAction.action === 'none' ? 'Kapalı'
                            : rs.autoAction.action === 'timeout' ? `Timeout Uygula (${rs.autoAction.timeoutDuration})`
                                : rs.autoAction.action === 'kick' ? 'Kullanıcıyı At (Kick)'
                                    : 'Kullanıcıyı Yasakla (Ban)';
                        const text = `Aşağıdan sunucunun **Risk Skoru Sistemi** ayarlarını yönetebilirsiniz. Moderasyon işlemleri (Uyarı, Susturma, Ses Susturma, Timeout, Kick, Ban) sonucu üyelere risk puanı eklenir; süresi dolan puanlar otomatik silinir.

**${message.guild.emojiGöster(emojiler.staff)} Sistem Durumu:** ${rs.enabled ? `Aktif ${onay}` : `Devre-Dışı ${iptal}`}

**${message.guild.emojiGöster(emojiler.staff)} Risk Puanları**
${ok} Uyarı: **${rs.points.warn}**  ${ok} Susturma: **${rs.points.mute}**  ${ok} Ses Susturma: **${rs.points.voiceMute}**
${ok} Timeout: **${rs.points.timeout}**  ${ok} Kick: **${rs.points.kick}**  ${ok} Ban: **${rs.points.ban}**

**${message.guild.emojiGöster(emojiler.staff)} Risk Seviyeleri**
🟢 Düşük: \`0-${rs.levels.medium - 1}\`  🟡 Orta: \`${rs.levels.medium}-${rs.levels.high - 1}\`  🟠 Yüksek: \`${rs.levels.high}-${rs.levels.critical - 1}\`  🔴 Kritik: \`${rs.levels.critical}+\`

**${message.guild.emojiGöster(emojiler.staff)} Diğer Ayarlar**
${ok} Puan Silinme Süresi: **${rs.expireDays} gün**
${ok} Yeni Hesap Kontrolü: **${rs.newAccount.enabled ? `Aktif (< ${rs.newAccount.days} gün, +${rs.points.newAccount} puan)` : 'Devre-Dışı'}**
${ok} Kritik Seviye Otomatik İşlem: **${autoLabel}**`;
                        return { rs, text };
                    };

                    const buildRiskRows = (rs) => {
                        const row1 = new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setCustomId("risk_toggle").setLabel(rs.enabled ? "Sistemi Kapat" : "Sistemi Aç").setStyle(rs.enabled ? ButtonStyle.Danger : ButtonStyle.Success),
                            new ButtonBuilder().setCustomId("risk_points1_modal").setLabel("Puanlar: Uyarı/Susturma").setStyle(ButtonStyle.Secondary),
                            new ButtonBuilder().setCustomId("risk_points2_modal").setLabel("Puanlar: Timeout/Kick/Ban").setStyle(ButtonStyle.Secondary),
                            new ButtonBuilder().setCustomId("risk_levels_modal").setLabel("Seviye Eşikleri").setStyle(ButtonStyle.Secondary),
                            new ButtonBuilder().setCustomId("risk_back").setLabel("⏮️ Geri Dön").setStyle(ButtonStyle.Primary),
                        );
                        const row2 = new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setCustomId("risk_expiry_modal").setLabel("Silinme Süresi").setStyle(ButtonStyle.Secondary),
                            new ButtonBuilder().setCustomId("risk_newaccount_toggle").setLabel(rs.newAccount.enabled ? "Yeni Hesap Kontrolü: Kapat" : "Yeni Hesap Kontrolü: Aç").setStyle(rs.newAccount.enabled ? ButtonStyle.Secondary : ButtonStyle.Danger),
                        );
                        const row3 = new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setCustomId("risk_newaccount_modal").setLabel("Yeni Hesap: Gün/Puan").setStyle(ButtonStyle.Secondary).setDisabled(!rs.newAccount.enabled),
                        );
                        const row4 = new ActionRowBuilder().addComponents(
                            new StringSelectMenuBuilder()
                                .setCustomId("risk_autoaction_select")
                                .setPlaceholder("Kritik seviye otomatik işlem seç...")
                                .addOptions([
                                    { label: "Kapalı", value: "none", default: rs.autoAction.action === 'none' },
                                    { label: "Timeout Uygula", value: "timeout", default: rs.autoAction.action === 'timeout' },
                                    { label: "Kullanıcıyı At (Kick)", value: "kick", default: rs.autoAction.action === 'kick' },
                                    { label: "Kullanıcıyı Yasakla (Ban)", value: "ban", default: rs.autoAction.action === 'ban' },
                                ])
                        );
                        return [row1, row2, row3, row4];
                    };

                    const renderRiskPanel = async () => {
                        const { rs, text } = await buildRiskContent();
                        const [row1, row2, row3, row4] = buildRiskRows(rs);
                        const riskSection = new SectionBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${appEmoji("Shield") || "🛡️"} ${ayarlar?.serverName || message.guild.name} Risk Skoru Paneli\n\n${text}`))
                            .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png" } }));
                        const components = [
                            new ContainerBuilder()
                                .addSectionComponents(riskSection)
                                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                                .addActionRowComponents(row1)
                                .addActionRowComponents(row2)
                                .addActionRowComponents(row3)
                                .addActionRowComponents(row4),
                        ];
                        await msg.edit({ components, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
                    };

                    await renderRiskPanel();

                    const riskPanelIds = ['risk_toggle', 'risk_points1_modal', 'risk_points2_modal', 'risk_levels_modal', 'risk_back', 'risk_expiry_modal', 'risk_newaccount_toggle', 'risk_newaccount_modal', 'risk_autoaction_select'];
                    const riskFilter = (ri) => ri.user.id == message.member.id && riskPanelIds.includes(ri.customId);
                    let riskCollector = msg.createMessageComponentCollector({ filter: riskFilter, time: 120000 });
                    riskCollector.on('end', () => { });
                    riskCollector.on('collect', async (ri) => {
                        if (ri.customId === 'risk_back') {
                            await ri.deferUpdate().catch(() => { });
                            riskCollector.stop();
                            const guardMainSection = new SectionBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.staff)} ${ayarlar ? ayarlar.serverName ? ayarlar.serverName : message.guild.name : message.guild.name} Güvenlik Paneli\n\n${anaMenuContent}`))
                                .setThumbnailAccessory(new ThumbnailBuilder({ media: { url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png" } }));
                            const mainMenuComponents = [
                                new ContainerBuilder()
                                    .addSectionComponents(guardMainSection)
                                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                                    .addActionRowComponents(oneRows)
                                    .addActionRowComponents(riskRow)
                                    .addActionRowComponents(nightModeStatusRow)
                                    .addActionRowComponents(permLockRow)
                                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                                    .addActionRowComponents(guardSelectRow),
                            ];
                            await msg.edit({ components: mainMenuComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(() => { });
                            return;
                        }

                        if (ri.customId === 'risk_toggle') {
                            await ri.deferUpdate().catch(() => { });
                            const current = await RiskScore.getSettings(sistem.SERVER.ID);
                            await RISK_SETTINGS.updateOne({ _id: sistem.SERVER.ID }, { $set: { enabled: !current.enabled } }, { upsert: true });
                            return renderRiskPanel();
                        }

                        if (ri.customId === 'risk_newaccount_toggle') {
                            await ri.deferUpdate().catch(() => { });
                            const current = await RiskScore.getSettings(sistem.SERVER.ID);
                            await RISK_SETTINGS.updateOne({ _id: sistem.SERVER.ID }, { $set: { "newAccount.enabled": !current.newAccount.enabled } }, { upsert: true });
                            return renderRiskPanel();
                        }

                        if (ri.customId === 'risk_autoaction_select') {
                            await ri.deferUpdate().catch(() => { });
                            await RISK_SETTINGS.updateOne({ _id: sistem.SERVER.ID }, { $set: { "autoAction.action": ri.values[0] } }, { upsert: true });
                            return renderRiskPanel();
                        }

                        if (['risk_points1_modal', 'risk_points2_modal', 'risk_levels_modal', 'risk_expiry_modal', 'risk_newaccount_modal'].includes(ri.customId)) {
                            const { ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
                            const current = await RiskScore.getSettings(sistem.SERVER.ID);
                            let modal;
                            let modalCustomId;

                            if (ri.customId === 'risk_points1_modal') {
                                modalCustomId = 'risk_points1_submit';
                                modal = new ModalBuilder().setCustomId(modalCustomId).setTitle('Risk Puanları — Uyarı/Susturma').addComponents(
                                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('warn').setLabel('Uyarı Puanı').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(current.points.warn)).setMaxLength(4)),
                                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('mute').setLabel('Susturma (Metin) Puanı').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(current.points.mute)).setMaxLength(4)),
                                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('voiceMute').setLabel('Ses Susturma Puanı').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(current.points.voiceMute)).setMaxLength(4)),
                                );
                            } else if (ri.customId === 'risk_points2_modal') {
                                modalCustomId = 'risk_points2_submit';
                                modal = new ModalBuilder().setCustomId(modalCustomId).setTitle('Risk Puanları — Timeout/Kick/Ban').addComponents(
                                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('timeout').setLabel('Timeout Puanı').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(current.points.timeout)).setMaxLength(4)),
                                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('kick').setLabel('Kick Puanı').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(current.points.kick)).setMaxLength(4)),
                                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('ban').setLabel('Ban Puanı').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(current.points.ban)).setMaxLength(4)),
                                );
                            } else if (ri.customId === 'risk_levels_modal') {
                                modalCustomId = 'risk_levels_submit';
                                modal = new ModalBuilder().setCustomId(modalCustomId).setTitle('Risk Seviye Eşikleri').addComponents(
                                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('medium').setLabel('Orta Seviye Eşiği').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(current.levels.medium)).setMaxLength(5)),
                                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('high').setLabel('Yüksek Seviye Eşiği').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(current.levels.high)).setMaxLength(5)),
                                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('critical').setLabel('Kritik Seviye Eşiği').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(current.levels.critical)).setMaxLength(5)),
                                );
                            } else if (ri.customId === 'risk_expiry_modal') {
                                modalCustomId = 'risk_expiry_submit';
                                modal = new ModalBuilder().setCustomId(modalCustomId).setTitle('Puan Silinme Süresi').addComponents(
                                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('expireDays').setLabel('Kaç gün sonra silinsin?').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(current.expireDays)).setMaxLength(4)),
                                );
                            } else if (ri.customId === 'risk_newaccount_modal') {
                                modalCustomId = 'risk_newaccount_submit';
                                modal = new ModalBuilder().setCustomId(modalCustomId).setTitle('Yeni Hesap Kontrolü').addComponents(
                                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('days').setLabel('Hesap Yaşı Eşiği (gün)').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(current.newAccount.days)).setMaxLength(4)),
                                    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('points').setLabel('Verilecek Risk Puanı').setStyle(TextInputStyle.Short).setRequired(true).setValue(String(current.points.newAccount)).setMaxLength(4)),
                                );
                            }

                            await ri.showModal(modal).catch(() => { });
                            const submitted = await ri.awaitModalSubmit({ time: 60000, filter: m => m.user.id === message.member.id && m.customId === modalCustomId }).catch(() => null);
                            if (!submitted) return;
                            await submitted.deferUpdate().catch(() => { });

                            const num = (id) => parseInt(submitted.fields.getTextInputValue(id));
                            const iptal = message.guild.emojiGöster(emojiler.Iptal) || '';
                            const onay = message.guild.emojiGöster(emojiler.Onay) || '';

                            if (submitted.customId === 'risk_points1_submit') {
                                const warn = num('warn'), mute = num('mute'), voiceMute = num('voiceMute');
                                if ([warn, mute, voiceMute].some(v => isNaN(v) || v < 0)) return submitted.followUp({ content: `${iptal} Geçersiz değer. Puanlar 0 veya üzeri bir sayı olmalı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                                await RISK_SETTINGS.updateOne({ _id: sistem.SERVER.ID }, { $set: { "points.warn": warn, "points.mute": mute, "points.voiceMute": voiceMute } }, { upsert: true });
                            } else if (submitted.customId === 'risk_points2_submit') {
                                const timeout = num('timeout'), kick = num('kick'), ban = num('ban');
                                if ([timeout, kick, ban].some(v => isNaN(v) || v < 0)) return submitted.followUp({ content: `${iptal} Geçersiz değer. Puanlar 0 veya üzeri bir sayı olmalı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                                await RISK_SETTINGS.updateOne({ _id: sistem.SERVER.ID }, { $set: { "points.timeout": timeout, "points.kick": kick, "points.ban": ban } }, { upsert: true });
                            } else if (submitted.customId === 'risk_levels_submit') {
                                const medium = num('medium'), high = num('high'), critical = num('critical');
                                if ([medium, high, critical].some(v => isNaN(v) || v < 1) || !(medium < high && high < critical)) return submitted.followUp({ content: `${iptal} Geçersiz eşikler. Orta < Yüksek < Kritik olmalı ve her biri en az 1 olmalı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                                await RISK_SETTINGS.updateOne({ _id: sistem.SERVER.ID }, { $set: { "levels.medium": medium, "levels.high": high, "levels.critical": critical } }, { upsert: true });
                            } else if (submitted.customId === 'risk_expiry_submit') {
                                const expireDays = num('expireDays');
                                if (isNaN(expireDays) || expireDays < 1) return submitted.followUp({ content: `${iptal} Geçersiz süre. En az 1 gün olmalı.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                                await RISK_SETTINGS.updateOne({ _id: sistem.SERVER.ID }, { $set: { expireDays } }, { upsert: true });
                            } else if (submitted.customId === 'risk_newaccount_submit') {
                                const days = num('days'), points = num('points');
                                if (isNaN(days) || days < 1 || isNaN(points) || points < 0) return submitted.followUp({ content: `${iptal} Geçersiz değer.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                                await RISK_SETTINGS.updateOne({ _id: sistem.SERVER.ID }, { $set: { "newAccount.days": days, "points.newAccount": points } }, { upsert: true });
                            }

                            await submitted.followUp({ content: `${onay} Risk Skoru ayarları güncellendi.`, flags: MessageFlags.Ephemeral }).catch(() => { });
                            return renderRiskPanel();
                        }
                    });
                    return;
                }
                if (i.customId == "guard_manage" || i.customId == "wl_prev" || i.customId == "wl_next") {
                    let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                    let guildSettings = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                    if (guildSettings) ayarlar = guildSettings.Ayarlar

                    const _f = (arr) => (arr || []).filter(x => message.guild.members.cache.get(x) || message.guild.channels.cache.get(x) || message.guild.roles.cache.get(x));
                    const _m = (arr) => {
                        const filtered = _f(arr);
                        if (filtered.length < 1) return `${message.guild.emojiGöster(emojiler.Iptal)} Listede sonuç bulunamadı!`;
                        return filtered.map((x, i) => `${message.guild.emojiGöster(emojiler.AsagiList)} ** ${i + 1} ** ${message.guild.roles.cache.get(x) || message.guild.members.cache.get(x) || x}`).join("\n");
                    };
                    const ok = message.guild.emojiGöster(emojiler.AsagiOk);

                    // Tüm kategoriler
                    const categories = [
                        { title: `**${ok} Limitsiz Full Yönetim**`, content: _m(guardSettings.unManageable) },
                        { title: `**${ok} Limitli Full Yönetim**`, content: _m(guardSettings.fullAccess) },
                        { title: `**${ok} Sunucu (Düzenle)**`, content: _m(guardSettings.guildAccess) },
                        { title: `**${ok} Bot (Ekle/Çıkar)**`, content: _m(guardSettings.botAccess) },
                        { title: `**${ok} Roller (Oluştur/Kaldır/Düzenle)**`, content: _m(guardSettings.rolesAccess) },
                        { title: `**${ok} Kanallar (Oluştur/Kaldır/Düzenle)**`, content: _m(guardSettings.channelsAccess) },
                        { title: `**${ok} Emoji (Oluştur/Kaldır/Düzenle)**`, content: _m(guardSettings.emojiAccess) },
                        { title: `**${ok} Sticker (Oluştur/Kaldır/Düzenle)**`, content: _m(guardSettings.stickerAccess) },
                        { title: `**${ok} Ban (Yasakla/Kaldır)**`, content: _m(guardSettings.banAccess) },
                        { title: `**${ok} Kick (At)**`, content: _m(guardSettings.kickAccess) },
                        { title: `**${ok} Rol Ver/Al**`, content: _m(guardSettings.roleGiveAccess) },
                        { title: `**${ok} Sustur/Bağlantı Kes**`, content: _m(guardSettings.memberAccess) },
                        { title: `**${ok} Chat Beyaz Liste**`, content: _m(ayarlar.chatİzinliler) },
                    ];

                    // Dinamik sayfalama - 4000 char'a kadar doldur
                    const LIMIT = 3800;
                    const pages = [];
                    let current = "";
                    for (const cat of categories) {
                        const block = `${cat.title}\n${cat.content}\n\n`;
                        if (current.length + block.length > LIMIT && current.length > 0) {
                            pages.push(current.trim());
                            current = "";
                        }
                        current += block;
                    }
                    if (current.trim()) pages.push(current.trim());

                    // Sayfa başlıkları ekle
                    const header = message.guild.emojiGöster(emojiler.staff);
                    for (let p = 0; p < pages.length; p++) {
                        pages[p] = `**${header} Beyaz Liste — Sayfa ${p + 1}/${pages.length}**\n\n${pages[p]}`;
                    }

                    // Sayfa takibi
                    if (i.customId == "guard_manage") this._wlPage = 0;
                    else if (i.customId == "wl_next") this._wlPage = Math.min((this._wlPage || 0) + 1, pages.length - 1);
                    else if (i.customId == "wl_prev") this._wlPage = Math.max((this._wlPage || 0) - 1, 0);
                    const page = this._wlPage || 0;

                    const pageRow = pages.length > 1 ? new ActionRowBuilder().addComponents([
                        new ButtonBuilder().setCustomId("wl_prev").setLabel("◀ Geri").setStyle(ButtonStyle.Primary).setDisabled(page === 0),
                        new ButtonBuilder().setCustomId("wl_page_info").setLabel(`${page + 1} / ${pages.length}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
                        new ButtonBuilder().setCustomId("wl_next").setLabel("İleri ▶").setStyle(ButtonStyle.Primary).setDisabled(page === pages.length - 1),
                    ]) : null;

                    oneRows.components[2].setDisabled(true)
                    oneRows.components[0].setDisabled(false)

                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(pages[page]))
                        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                    if (pageRow) container.addActionRowComponents(pageRow);
                    container.addActionRowComponents(oneRows);

                    await i.deferUpdate().catch(err => { })
                    await msg.edit({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => console.error("[GUARD_MANAGE] msg.edit error:", err?.message || err))
                    return;
                }
                if (i.customId == "guard_main") {
                    // Buton durumlarını güncelle
                    oneRows.components[2].setDisabled(false)
                    oneRows.components[0].setDisabled(true)

                    const guardMainSection = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`## ${message.guild.emojiGöster(emojiler.staff)} ${ayarlar ? ayarlar.serverName ? ayarlar.serverName : message.guild.name : message.guild.name} Güvenlik Paneli\n\n${anaMenuContent}`)
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({
                                media: {
                                    url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                                }
                            })
                        );
                    const mainMenuComponents = [
                        new ContainerBuilder()
                            .addSectionComponents(guardMainSection)
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                            )
                            .addActionRowComponents(oneRows)
                            .addActionRowComponents(riskRow)
                            .addActionRowComponents(nightModeStatusRow)
                            .addActionRowComponents(permLockRow)
                            .addSeparatorComponents(
                                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
                            )
                            .addActionRowComponents(guardSelectRow),
                    ];
                    await i.deferUpdate().catch(err => { })
                    await msg.edit({ components: mainMenuComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })
                    return;
                }
                // Diğer interaction'lar için deferUpdate yap
                await i.deferUpdate().catch(err => { })
            })

        } else if (uye) {
            message.channel.send({
                embeds: [new genEmbed()
                    .setImage("https://cdn.discordapp.com/attachments/996903857084960778/1220468372697907370/x.gif?ex=67c761bf&is=67c6103f&hm=30c03abbee3484d842d20c4cc73dd2178da87a8415e8b2f82d68da2bf72a3cf5&")
                    .setDescription(`**Merhaba!** ${message.member.user.tag}

${uye} isimli ${message.guild.roles.cache.get(uye.id) ? "rolü" : message.guild.channels.cache.get(uye.id) ? "kanalı" : "üyeyi"} hangi güvenliğe eklemek/çıkarmak istersiniz?

**${message.guild.emojiGöster(emojiler.staff)} Bilgilendirme**:
${message.guild.emojiGöster(emojiler.AsagiList)}  Belirtilen üye, rol veya kanal ekli bir beyaz listede bulunuyorsa düğmenin rengi yeşile dönmektedir, bulunmuyor ise düğme füme rengine dönmektedir. :tada:`).setColor("YELLOW")], components: [whiteListRow, whiteListRowTwo, whiteListRowThree]
            }).then(async (msg) => {
                var filter = (i) => i.user.id == message.member.id
                let collector = msg.createMessageComponentCollector({ filter: filter, time: 45000 })
                collector.on('end', async (i) => {
                    msg.delete().catch(err => { })
                })
                collector.on('collect', async (i) => {
                    await i.deferUpdate().catch(err => { })
                    if (i.customId == "dokunulmaz") {
                        let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                        if (guardSettings.unManageable.includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "unManageable": id } }, { upsert: true })
                            await whiteListRow.components[0].setStyle(ButtonStyle.Secondary)
                        } else if (!guardSettings.unManageable.includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "unManageable": id } }, { upsert: true })
                            await whiteListRow.components[0].setStyle(ButtonStyle.Success)
                        }
                    } else if (i.customId == "fullaccess") {
                        let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                        if (guardSettings.fullAccess.includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "fullAccess": id } }, { upsert: true })

                            await whiteListRow.components[1].setStyle(ButtonStyle.Secondary)
                        } else if (!guardSettings.fullAccess.includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "fullAccess": id } }, { upsert: true })
                            await whiteListRow.components[1].setStyle(ButtonStyle.Success)

                        }
                    } else if (i.customId == "guildsetting") {
                        let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                        if (guardSettings.guildAccess.includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "guildAccess": id } }, { upsert: true })

                            await whiteListRow.components[2].setStyle(ButtonStyle.Secondary)
                        } else if (!guardSettings.guildAccess.includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "guildAccess": id } }, { upsert: true })
                            await whiteListRow.components[2].setStyle(ButtonStyle.Success)

                        }
                    } else if (i.customId == "rolupdate") {
                        let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                        if (guardSettings.rolesAccess.includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "rolesAccess": id } }, { upsert: true })

                            await whiteListRowTwo.components[0].setStyle(ButtonStyle.Secondary)
                        } else if (!guardSettings.rolesAccess.includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "rolesAccess": id } }, { upsert: true })
                            await whiteListRowTwo.components[0].setStyle(ButtonStyle.Success)

                        }
                    } else if (i.customId == "channelupdate") {
                        let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                        if (guardSettings.channelsAccess.includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "channelsAccess": id } }, { upsert: true })

                            await whiteListRowTwo.components[1].setStyle(ButtonStyle.Secondary)
                        } else if (!guardSettings.channelsAccess.includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "channelsAccess": id } }, { upsert: true })
                            await whiteListRowTwo.components[1].setStyle(ButtonStyle.Success)

                        }
                    } else if (i.customId == "emojiupdate") {
                        let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                        if (guardSettings.emojiAccess.includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "emojiAccess": id } }, { upsert: true })
                            await whiteListRowTwo.components[2].setStyle(ButtonStyle.Secondary)
                        } else {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "emojiAccess": id } }, { upsert: true })
                            await whiteListRowTwo.components[2].setStyle(ButtonStyle.Success)
                        }
                    } else if (i.customId == "stickerupdate") {
                        let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                        if ((guardSettings.stickerAccess || []).includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "stickerAccess": id } }, { upsert: true })
                            await whiteListRowTwo.components[3].setStyle(ButtonStyle.Secondary)
                        } else {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "stickerAccess": id } }, { upsert: true })
                            await whiteListRowTwo.components[3].setStyle(ButtonStyle.Success)
                        }
                    } else if (i.customId == "botupdate") {
                        let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                        if (guardSettings.botAccess.includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "botAccess": id } }, { upsert: true })
                            await whiteListRowTwo.components[4].setStyle(ButtonStyle.Secondary)
                        } else {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "botAccess": id } }, { upsert: true })
                            await whiteListRowTwo.components[4].setStyle(ButtonStyle.Success)
                        }
                    } else if (i.customId == "banupdate") {
                        let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                        if ((guardSettings.banAccess || []).includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "banAccess": id } }, { upsert: true })
                            await whiteListRowThree.components[0].setStyle(ButtonStyle.Secondary)
                        } else {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "banAccess": id } }, { upsert: true })
                            await whiteListRowThree.components[0].setStyle(ButtonStyle.Success)
                        }
                    } else if (i.customId == "kickupdate") {
                        let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                        if ((guardSettings.kickAccess || []).includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "kickAccess": id } }, { upsert: true })
                            await whiteListRowThree.components[1].setStyle(ButtonStyle.Secondary)
                        } else {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "kickAccess": id } }, { upsert: true })
                            await whiteListRowThree.components[1].setStyle(ButtonStyle.Success)
                        }
                    } else if (i.customId == "rolegiveupdate") {
                        let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                        if ((guardSettings.roleGiveAccess || []).includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "roleGiveAccess": id } }, { upsert: true })
                            await whiteListRowThree.components[2].setStyle(ButtonStyle.Secondary)
                        } else {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "roleGiveAccess": id } }, { upsert: true })
                            await whiteListRowThree.components[2].setStyle(ButtonStyle.Success)
                        }
                    } else if (i.customId == "memberupdate") {
                        let guardSettings = await GUARD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                        if (guardSettings.memberAccess.includes(id)) {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "memberAccess": id } }, { upsert: true })
                            await whiteListRowThree.components[3].setStyle(ButtonStyle.Secondary)
                        } else {
                            await GUARD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "memberAccess": id } }, { upsert: true })
                            await whiteListRowThree.components[3].setStyle(ButtonStyle.Success)
                        }
                    } else if (i.customId == "chatguvenli") {
                        let guildSettings = await GUILD_SETTINGS.findOne({ guildID: sistem.SERVER.ID })
                        if (guildSettings) ayarlar = guildSettings.Ayarlar
                        if (ayarlar.chatİzinliler.includes(id)) {
                            await GUILD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $pull: { "Ayarlar.chatİzinliler": id } }, { upsert: true })
                            await whiteListRowThree.components[4].setStyle(ButtonStyle.Secondary)
                        } else {
                            await GUILD_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $push: { "Ayarlar.chatİzinliler": id } }, { upsert: true })
                            await whiteListRowThree.components[4].setStyle(ButtonStyle.Success)
                        }
                    } else if (i.customId == "geridongeridon") {
                        let kom = client.commands.find(x => x.Isim == "güvenlik")
                        kom.onRequest(client, message, args)
                        return msg.delete().catch(err => { })
                    }
                    await msg.edit({ components: [whiteListRow, whiteListRowTwo, whiteListRowThree] }).catch(err => { })
                })
            })
        }

    }
};

async function başHarfBüyült(string) {
    if (!string || typeof string !== 'string') return '';
    return string.charAt(0).toUpperCase() + string.slice(1).toLowerCase();
}
