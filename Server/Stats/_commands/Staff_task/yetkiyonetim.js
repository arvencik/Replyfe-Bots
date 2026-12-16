const {
    Client,
    Message,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    StringSelectMenuBuilder,
    RoleSelectMenuBuilder,
    MessageFlags,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const emojiler = require("../../../../Global/Settings/_emojis.json");

function createResponseContainer(description, isSuccess, guild) {
    const eFunc = (key) => guild.emojiGöster(emojiler[key]) || '';
    const icon = isSuccess ? eFunc('Onay') || '✅' : eFunc('Iptal') || '❌';
    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`${icon} ${description}`)
        );
}

global.sistem = require('../../../../Global/Settings/_system.json')
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

const { yetkiYonetimDefaults } = require('../../../../Global/Settings/_settings.js');
const DEFAULT_YETKI_GEREKSINIMLERI = Object.freeze({
    alt: Object.freeze({ ...yetkiYonetimDefaults.alt }),
    orta: Object.freeze({ ...yetkiYonetimDefaults.orta }),
    ust: Object.freeze({ ...yetkiYonetimDefaults.ust }),
    kurucu: Object.freeze({ ...yetkiYonetimDefaults.kurucu })
});

function normalizeRequirementBucket(raw, fallback) {
    const source = (raw && typeof raw === 'object') ? raw : {};
    const base = (fallback && typeof fallback === 'object') ? fallback : {};

    const parseReq = (value, fallbackValue = 0) => {
        const n = Number(value);
        if (Number.isFinite(n) && n >= 0) return Math.floor(n);
        const f = Number(fallbackValue);
        return (Number.isFinite(f) && f >= 0) ? Math.floor(f) : 0;
    };

    return {
        Ses: parseReq(source.Ses, base.Ses),
        Yayın: parseReq(source.Yayın, base.Yayın),
        Davet: parseReq(source.Davet, base.Davet),
        Mesaj: parseReq(source.Mesaj, base.Mesaj),
        Gün: parseReq(source.Gün, base.Gün)
    };
}

function hasAnyRequirement(requirements) {
    if (!requirements || typeof requirements !== 'object') return false;
    return Number(requirements.Ses) > 0 ||
        Number(requirements.Yayın) > 0 ||
        Number(requirements.Davet) > 0 ||
        Number(requirements.Mesaj) > 0 ||
        Number(requirements.Gün) > 0;
}

function getYetkiDefaults(ayar) {
    const source = (ayar && ayar.yetkiYonetimDefaults && typeof ayar.yetkiYonetimDefaults === 'object')
        ? ayar.yetkiYonetimDefaults
        : {};

    return {
        alt: normalizeRequirementBucket(source.alt, DEFAULT_YETKI_GEREKSINIMLERI.alt),
        orta: normalizeRequirementBucket(source.orta, DEFAULT_YETKI_GEREKSINIMLERI.orta),
        ust: normalizeRequirementBucket(source.ust, DEFAULT_YETKI_GEREKSINIMLERI.ust),
        kurucu: normalizeRequirementBucket(source.kurucu, DEFAULT_YETKI_GEREKSINIMLERI.kurucu)
    };
}

function normalizeTierName(rawTier) {
    const tier = String(rawTier || '').toLowerCase().trim();
    if (tier === 'alt') return 'alt';
    if (tier === 'orta') return 'orta';
    if (tier === 'ust' || tier === 'üst') return 'ust';
    if (tier === 'kurucu') return 'kurucu';
    return null;
}

function getTierByRoleId(roleId, ayar) {
    const id = String(roleId || '').trim();
    if (!id) return 'alt';
    const hasRole = (list) => Array.isArray(list) && list.includes(id);

    if (hasRole(ayar?.kurucuRolleri)) return 'kurucu';
    if (hasRole(ayar?.üstYönetimRolleri)) return 'ust';
    if (hasRole(ayar?.yönetimRolleri)) return 'orta';
    if (hasRole(ayar?.altYönetimRolleri)) return 'alt';
    return 'alt';
}

function resolveRequirementsForRole(roleId, incomingRequirements, ayar, puanliSistem) {
    const normalized = normalizeRequirementBucket(incomingRequirements);
    if (puanliSistem !== false) return normalized;
    if (hasAnyRequirement(normalized)) return normalized;

    const defaults = getYetkiDefaults(ayar);
    const tier = getTierByRoleId(roleId, ayar);
    return normalizeRequirementBucket(defaults[tier], defaults.alt);
}

function formatRequirementsLine(requirements) {
    const req = normalizeRequirementBucket(requirements);
    return `Ses: **${req.Ses}** saat • Yayın: **${req.Yayın}** saat • Davet: **${req.Davet}** • Mesaj: **${req.Mesaj}** • Gün: **${req.Gün}**`;
}

module.exports = {
    Isim: "yetkiyönetim",
    Komut: ["yetkiyönetim", "yetkiyonetim"],
    Kullanim: "yetkiyönetim",
    Aciklama: "Yetkili rollerini yönet.",
    Kategori: "stat",
    Extend: true,

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        let data = await GUILDS_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
        let ayar = data?.Ayarlar || {};
        let cevaplar = global.cevaplar || {};

        const g = message.guild;
        const e = (key) => g.emojiGöster(emojiler[key]) || '';
        const eId = (key) => g.emojiGöster(emojiler[key])?.id;

        // Permission Check: Bot Owners and Testers
        const botOwners = [...(sistem.OWNERS || []), "485837416670953484"];
        const testers = ayar.staff || [];
        if (!botOwners.includes(message.author.id) && !testers.includes(message.author.id)) {
            if (cevaplar.noyt) {
                return message.reply({ content: cevaplar.noyt }).then(x => setTimeout(() => x.delete().catch(() => { }), 7500));
            }
            return;
        }

        let staffs = ayar._staffs || [];
        let puanliSistem = ayar.puanliYetkiSistemi !== false; // varsayılan true

        if (args[0] === "varsayilan" || args[0] === "varsayılan") {
            const action = (args[1] || 'liste').toLowerCase();
            const currentDefaults = getYetkiDefaults(ayar);

            if (action === 'liste' || action === 'list' || action === 'goster' || action === 'göster') {
                return message.reply({
                    components: [new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${e('Arrow')} Yetki Yönetim Varsayılan Gereksinimler`))
                        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                            `${e('AsagiList')} **Alt:** ${formatRequirementsLine(currentDefaults.alt)}\n` +
                            `${e('AsagiList')} **Orta:** ${formatRequirementsLine(currentDefaults.orta)}\n` +
                            `${e('AsagiList')} **Üst:** ${formatRequirementsLine(currentDefaults.ust)}\n` +
                            `${e('AsagiList')} **Kurucu:** ${formatRequirementsLine(currentDefaults.kurucu)}\n\n` +
                            `-# ${e('reply')} Kullanım: .yetkiyönetim varsayilan ayarla <alt|orta|ust|kurucu> <ses> <yayin> <davet> <mesaj> <gun>`
                        ))
                    ],
                    flags: MessageFlags.IsComponentsV2
                });
            }

            if (action === 'ayarla' || action === 'set') {
                const tier = normalizeTierName(args[2]);
                if (!tier) {
                    return message.reply({ content: "Kullanım: .yetkiyönetim varsayilan ayarla <alt|orta|ust|kurucu> <ses> <yayin> <davet> <mesaj> <gun>" });
                }

                const incomingReq = {
                    Ses: Number(args[3]) || 0,
                    Yayın: Number(args[4]) || 0,
                    Davet: Number(args[5]) || 0,
                    Mesaj: Number(args[6]) || 0,
                    Gün: Number(args[7]) || 0
                };

                const updatedDefaults = {
                    ...currentDefaults,
                    [tier]: normalizeRequirementBucket(incomingReq)
                };

                await GUILDS_SETTINGS.updateOne(
                    { guildID: sistem.SERVER.ID },
                    { $set: { "Ayarlar.yetkiYonetimDefaults": updatedDefaults } },
                    { upsert: true }
                );

                ayar.yetkiYonetimDefaults = updatedDefaults;

                return message.reply({
                    components: [new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${e('Arrow')} Varsayılan Güncellendi`))
                        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                            `${e('AsagiList')} **Kademe:** ${tier.toUpperCase()}\n` +
                            `-# ${e('reply')} ${formatRequirementsLine(updatedDefaults[tier])}`
                        ))
                    ],
                    flags: MessageFlags.IsComponentsV2
                });
            }

            return message.reply({ content: "Kullanım: .yetkiyönetim varsayilan [liste|ayarla]" });
        }

        if (args[0] === "puanlıyetki" || args[0] === "puanliyetki") {
            return message.reply({
                components: [new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                        `${e('info')} Puanlı yetki sistemi artık \`.setup puanliYetkiSistemi\` komutu ile ayarlanmaktadır.\n` +
                        `-# ${e('reply')} Şu an: **${puanliSistem ? 'Açık (Puan bazlı yükselme)' : 'Kapalı (İstatistik bazlı yükselme: Ses, Yayın, Davet, Mesaj)'}**`
                    ))
                ],
                flags: MessageFlags.IsComponentsV2
            });
        }

        if (args[0] === "gereksinim") {
            let rol = args[1];
            if (!rol) return message.reply({ content: ".yetkiyönetim gereksinim <rol> <ses_saat> <yayın_saat> <davet> <mesaj> [gün]" });
            let staffIdx = staffs.findIndex(x => x.rol === rol);
            if (staffIdx === -1) return message.reply({ content: `Bu rol bulunamadı.` });
            let ses = Number(args[2]) || 0;
            let yayın = Number(args[3]) || 0;
            let davet = Number(args[4]) || 0;
            let mesaj = Number(args[5]) || 0;
            let gün = Number(args[6]) || 0;
            staffs[staffIdx].Gereksinimler = { Ses: ses, Yayın: yayın, Davet: davet, Mesaj: mesaj, Gün: gün };
            await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "Ayarlar._staffs": staffs } }, { upsert: true });
            return message.reply({
                components: [new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                        `## ${e('Arrow')} Gereksinim Güncellendi\n`
                    ))
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                        `${e('AsagiList')} **Rol:** <@&${rol}>\n` +
                        `-# ${e('reply')} Ses: **${ses}** saat • Yayın: **${yayın}** saat • Davet: **${davet}** • Mesaj: **${mesaj}** • Gün: **${gün}**`
                    ))
                ],
                flags: MessageFlags.IsComponentsV2
            });
        }

        if (args[0] === "ekle") {
            let rol = args[1];
            let exrols = args[2] ? args[2].split(",") : [];
            let puan = args[3];
            let no = args[4];
            if (!rol || !puan || !no) return message.reply({ content: ".yetkiyönetim ekle <rol> <exrol1,exrol2,...> <puan> <no> [ses_saat] [yayın_saat] [davet] [mesaj] [gün]" });
            if (staffs.find(x => x.rol === rol)) return message.reply({ content: `Bu rol zaten ekli.` });

            try {
                let sesG = Number(args[5]) || 0;
                let yayınG = Number(args[6]) || 0;
                let davetG = Number(args[7]) || 0;
                let mesajG = Number(args[8]) || 0;
                let günG = Number(args[9]) || 0;
                const resolvedRequirements = resolveRequirementsForRole(rol, { Ses: sesG, Yayın: yayınG, Davet: davetG, Mesaj: mesajG, Gün: günG }, ayar, puanliSistem);
                let obj = { rol, exrol: exrols, Puan: puan, No: Number(no), Atlama: false, Gereksinimler: resolvedRequirements };
                staffs.push(obj);
                await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "Ayarlar._staffs": staffs } }, { upsert: true });
                let gereksinimText = hasAnyRequirement(resolvedRequirements)
                    ? `\n-# ${e('reply')} Gereksinimler: Ses: ${resolvedRequirements.Ses}s, Yayın: ${resolvedRequirements.Yayın}s, Davet: ${resolvedRequirements.Davet}, Mesaj: ${resolvedRequirements.Mesaj}, Gün: ${resolvedRequirements.Gün}`
                    : '';
                return message.reply({
                    components: [new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                            `## ${e('Arrow')} Staff Eklendi\n`
                        ))
                        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                            `${e('AsagiList')} **Rol:** <@&${rol}>\n` +
                            `-# ${e('reply')} Exrol: ${exrols.map(r => `<@&${r}>`).join(", ")} • Puan: **${puan}** • No: **${no}**${gereksinimText}`
                        ))
                    ],
                    flags: MessageFlags.IsComponentsV2
                });
            } catch (error) {
                console.error("YetkiYönetim Ekleme Hatası:", error);
                return message.reply({ content: "Rol eklenirken bir veritabanı hatası oluştu." });
            }
        }

        if (args[0] === "sil") {
            let rol = args[1];
            if (!rol) return message.reply({ content: ".yetkiyönetim sil <rol>" });
            let before = staffs.length;
            staffs = staffs.filter(x => x.rol !== rol);
            if (before === staffs.length) return message.reply({ content: `Bu rol bulunamadı.` });

            try {
                await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "Ayarlar._staffs": staffs } }, { upsert: true });
                return message.reply({
                    components: [createResponseContainer(`Başarıyla staff silindi: <@&${rol}>`, true, g)],
                    flags: MessageFlags.IsComponentsV2
                });
            } catch (error) {
                console.error("YetkiYönetim Silme Hatası:", error);
                return message.reply({ content: "Rol silinirken bir veritabanı hatası oluştu." });
            }
        }

        if (!args[0] || args[0] === "liste") {
            await message.guild.roles.fetch();
            let selectedYetki = null;
            let selectedAltyetkiler = [];
            let selectedStaff = null;

            const getPanelComponents = (currentStaffs) => {
                const yetkiSelect = new RoleSelectMenuBuilder()
                    .setCustomId("yetki_rol_select")
                    .setPlaceholder("Yetki rolü seçin.")
                    .setMinValues(1)
                    .setMaxValues(1);
                const yetkiRow = new ActionRowBuilder().addComponents(yetkiSelect);

                const altYetkiSelect = new RoleSelectMenuBuilder()
                    .setCustomId("altyetki_rol_select")
                    .setPlaceholder("Altyetkileri seçin.")
                    .setMinValues(1)
                    .setMaxValues(10);
                const altYetkiRow = new ActionRowBuilder().addComponents(altYetkiSelect);

                const container = new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                        `## ${e('Arrow')} Staff Yönetim Paneli`
                    ))
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                        `${e('AsagiList')} Sunucudaki yetkili rollerinizi ekleyebilir, düzenleyebilir veya kaldırabilirsiniz.\n` +
                        `-# ${e('reply')} Yetki rolü seçin, altyetkileri seçin ve ekle butonuna basın.\n\n` +
                        `${e('AsagiList')} **Puanlı Yetki:** ${puanliSistem ? '**Açık** (Puan bazlı)' : '**Kapalı** (İstatistik bazlı)'}\n` +
                        `-# ${e('reply')} Değiştirmek için: \`.setup puanliYetkiSistemi\``
                    ))
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addActionRowComponents(yetkiRow)
                    .addActionRowComponents(altYetkiRow);

                if (currentStaffs.length > 0) {
                    const uniqueStaffs = [];
                    const seen = new Set();
                    for (const s of currentStaffs) {
                        if (!seen.has(s.rol)) {
                            uniqueStaffs.push(s);
                            seen.add(s.rol);
                        }
                    }

                    const staffOptions = uniqueStaffs.slice(0, 25).map((s, i) => ({
                        label: `${i + 1}. ${message.guild.roles.cache.get(s.rol)?.name || s.rol}`,
                        value: s.rol,
                        emoji: "ayarlar"
                    }));
                    const staffSelect = new StringSelectMenuBuilder()
                        .setCustomId("staff_edit_select")
                        .setPlaceholder("Düzenlemek veya silmek için bir staff seçin...")
                        .addOptions(staffOptions);
                    container.addActionRowComponents(new ActionRowBuilder().addComponents(staffSelect));
                }

                const ekleButton = new ButtonBuilder()
                    .setCustomId("ekle_buton")
                    .setLabel("Kaydet ve Puan Ekle")
                    .setEmoji("wortex_Onay")
                    .setStyle(ButtonStyle.Success);
                const iptalButton = new ButtonBuilder()
                    .setCustomId("iptal_buton")
                    .setLabel("İptal Et")
                    .setEmoji("Block")
                    .setStyle(ButtonStyle.Danger);
                container.addActionRowComponents(new ActionRowBuilder().addComponents(ekleButton, iptalButton));

                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `-# ${e('info')} ${ayar.serverName || g.name} • Staff Yönetim Paneli`
                ));

                return [container];
            };

            const updateMainPanel = async (msgToEdit) => {
                try {
                    const freshData = await GUILDS_SETTINGS.findOne({ guildID: sistem.SERVER.ID });
                    staffs = freshData?.Ayarlar?._staffs || [];

                    const components = getPanelComponents(staffs);

                    await msgToEdit.edit({
                        embeds: [],
                        components: components,
                        flags: MessageFlags.IsComponentsV2
                    }).catch(err => console.error("Panel Edit Hatası:", err));
                } catch (err) {
                    console.error("updateMainPanel Hatası:", err);
                }
            };

            const msg = await message.reply({
                components: getPanelComponents(staffs),
                flags: MessageFlags.IsComponentsV2
            });

            const collector = msg.createMessageComponentCollector({
                filter: i => i.user.id === message.author.id,
                time: 3600000
            });

            collector.on("collect", async (interaction) => {
                try {
                    if (interaction.customId === "yetki_rol_select") {
                        selectedYetki = interaction.values[0];
                        await interaction.reply({
                            components: [createResponseContainer(`Yetki rolü başarıyla seçildi: <@&${selectedYetki}>.`, true, g)],
                            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                    }
                    if (interaction.customId === "altyetki_rol_select") {
                        selectedAltyetkiler = interaction.values;
                        await interaction.reply({
                            components: [createResponseContainer(`Altyetkiler seçildi: ${selectedAltyetkiler.map(id => `<@&${id}>`).join(", ")}`, true, g)],
                            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                    }
                    if (interaction.customId === "staff_edit_select") {
                        // Global ayarlardan güncel staffs verisini al (DB yerine memory - Gereksinimler korunur)
                        if (global.ayarlar && global.ayarlar._staffs) {
                            staffs = global.ayarlar._staffs;
                        }
                        selectedStaff = staffs.find(s => s.rol === interaction.values[0]);
                        const editButton = new ButtonBuilder()
                            .setCustomId("staff_edit_btn")
                            .setLabel("Düzenle")
                            .setStyle(ButtonStyle.Secondary)
                            .setEmoji("wortex_Onay");
                        const deleteButton = new ButtonBuilder()
                            .setCustomId("staff_delete_btn")
                            .setLabel("Kaldır")
                            .setStyle(ButtonStyle.Danger)
                            .setEmoji("Block");
                        const copyButton = new ButtonBuilder()
                            .setCustomId("copy_gereksinim_btn")
                            .setLabel("Kopyala")
                            .setStyle(ButtonStyle.Primary)
                            .setEmoji(appEmoji("Details") || "📋");
                        const geriButton = new ButtonBuilder()
                            .setCustomId("staff_geri_btn")
                            .setLabel("Geri")
                            .setStyle(ButtonStyle.Primary)
                            .setEmoji(appEmoji("geri") || "◀");
                        const editDeleteRow = new ActionRowBuilder().addComponents(editButton, deleteButton, copyButton, geriButton);

                        const editContainer = new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                                `${e('Onay')} Seçilen Yetkili rolü: <@&${selectedStaff.rol}> olarak seçildi.`
                            ))
                            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                            .addActionRowComponents(editDeleteRow);

                        await interaction.update({
                            embeds: [],
                            components: [editContainer],
                            flags: MessageFlags.IsComponentsV2
                        });
                    }
                    if (interaction.customId === "copy_gereksinim_btn" && selectedStaff) {
                        // Rol seçme menüsü (çoklu seçim)
                        const otherRoles = staffs.filter(s => s.rol !== selectedStaff.rol).map(s => ({ label: message.guild.roles.cache.get(s.rol)?.name || s.rol, value: s.rol })).slice(0, 25);
                        if (otherRoles.length === 0) {
                            return interaction.reply({ content: "Kopyalanacak başka rol yok.", flags: MessageFlags.Ephemeral });
                        }
                        const selectMenu = new StringSelectMenuBuilder()
                            .setCustomId("copy_gereksinim_select")
                            .setPlaceholder("Gereksinimi kopyalayacağın rolleri seç")
                            .setMinValues(1)
                            .setMaxValues(otherRoles.length)
                            .addOptions(otherRoles);
                        await interaction.reply({
                            content: "Gereksinimi kopyalamak istediğin rolleri seç:",
                            components: [new ActionRowBuilder().addComponents(selectMenu)],
                            flags: MessageFlags.Ephemeral
                        });
                        // Ephemeral mesajdaki select menu'yü burada bekliyoruz (collector yakalayamaz)
                        const selectFilter = i => i.customId === "copy_gereksinim_select" && i.user.id === message.author.id;
                        const selectInt = await interaction.channel.awaitMessageComponent({ filter: selectFilter, time: 60000 }).catch(() => null);
                        if (selectInt && Array.isArray(selectInt.values) && selectInt.values.length > 0) {
                            await selectInt.deferReply({ flags: MessageFlags.Ephemeral });
                            let degisen = 0;
                            const idx = staffs.findIndex(s => s.rol === selectedStaff.rol);
                            const kaynakGereksinim = staffs[idx]?.Gereksinimler || {};
                            const yeniStaffs = staffs.map(staff => {
                                if (selectInt.values.includes(staff.rol)) {
                                    degisen++;
                                    return {
                                        ...staff,
                                        Gereksinimler: {
                                            Ses: Number(kaynakGereksinim.Ses) || 0,
                                            Yayın: Number(kaynakGereksinim.Yayın) || 0,
                                            Davet: Number(kaynakGereksinim.Davet) || 0,
                                            Mesaj: Number(kaynakGereksinim.Mesaj) || 0,
                                            Gün: Number(kaynakGereksinim.Gün) || 0
                                        }
                                    };
                                }
                                return staff;
                            });
                            staffs = yeniStaffs;
                            await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "Ayarlar._staffs": yeniStaffs } }, { upsert: true });
                            await selectInt.editReply({ content: `Ses, Yayın, Davet, Mesaj, Gün gereksinimleri seçilen rollere kopyalandı. (${degisen} rol)` });
                            setTimeout(() => updateMainPanel(msg), 1500);
                        }
                    }
                    if (interaction.customId === "staff_geri_btn") {
                        selectedStaff = null;
                        if (global.ayarlar && global.ayarlar._staffs) {
                            staffs = global.ayarlar._staffs;
                        }
                        const components = getPanelComponents(staffs);
                        await interaction.update({
                            embeds: [],
                            components: components,
                            flags: MessageFlags.IsComponentsV2
                        });
                    }
                    if (interaction.customId === "staff_delete_btn" && selectedStaff) {
                        staffs = staffs.filter(s => s.rol !== selectedStaff.rol);
                        staffs.forEach((s, i) => s.No = i + 1);
                        await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "Ayarlar._staffs": staffs } }, { upsert: true });

                        await interaction.update({
                            embeds: [],
                            components: [createResponseContainer(`Staff silindi ve No'lar güncellendi!`, true, g)],
                            flags: MessageFlags.IsComponentsV2
                        });

                        setTimeout(() => updateMainPanel(msg), 1500);
                    }
                    if (interaction.customId === "staff_edit_btn" && selectedStaff) {
                        const modal = new ModalBuilder()
                            .setCustomId("edit_staff_modal")
                            .setTitle("Staff Düzenle")
                            .addComponents([
                                new ActionRowBuilder().addComponents(
                                    new TextInputBuilder()
                                        .setCustomId("edit_puan")
                                        .setLabel(puanliSistem ? "Puan" : "Puan (opsiyonel, 0 bırakılabilir)")
                                        .setStyle(TextInputStyle.Short)
                                        .setRequired(puanliSistem)
                                        .setValue(String(selectedStaff.Puan || 0))
                                ),
                                new ActionRowBuilder().addComponents(
                                    new TextInputBuilder()
                                        .setCustomId("edit_exrol")
                                        .setLabel("Altyetkiler (boşlukla ayır, ID)")
                                        .setStyle(TextInputStyle.Short)
                                        .setRequired(false)
                                        .setValue(selectedStaff.exrol.join(" "))
                                ),
                                new ActionRowBuilder().addComponents(
                                    new TextInputBuilder()
                                        .setCustomId("edit_ses")
                                        .setLabel("Ses Gereksinimi (saat) - 0 = kapalı")
                                        .setStyle(TextInputStyle.Short)
                                        .setRequired(false)
                                        .setValue(String((selectedStaff.Gereksinimler && selectedStaff.Gereksinimler.Ses) || 0))
                                ),
                                new ActionRowBuilder().addComponents(
                                    new TextInputBuilder()
                                        .setCustomId("edit_yayin")
                                        .setLabel("Yayın Gereksinimi (saat) - 0 = kapalı")
                                        .setStyle(TextInputStyle.Short)
                                        .setRequired(false)
                                        .setValue(String((selectedStaff.Gereksinimler && selectedStaff.Gereksinimler.Yayın) || 0))
                                ),
                                new ActionRowBuilder().addComponents(
                                    new TextInputBuilder()
                                        .setCustomId("edit_davet_mesaj_gun")
                                        .setLabel("Davet,Mesaj,Gün Gereksinimi (virgülle ayır)")
                                        .setStyle(TextInputStyle.Short)
                                        .setRequired(false)
                                        .setValue(`${(selectedStaff.Gereksinimler && selectedStaff.Gereksinimler.Davet) || 0},${(selectedStaff.Gereksinimler && selectedStaff.Gereksinimler.Mesaj) || 0},${(selectedStaff.Gereksinimler && selectedStaff.Gereksinimler.Gün) || 0}`)
                                )
                            ]);
                        await interaction.showModal(modal);

                        const modalInt = await interaction.awaitModalSubmit({
                            filter: i => i.user.id === message.author.id && i.customId === "edit_staff_modal",
                            time: 3600000
                        }).catch(() => null);

                        if (modalInt) {
                            const newPuan = modalInt.fields.getTextInputValue("edit_puan");
                            const newExrol = modalInt.fields.getTextInputValue("edit_exrol").split(/\s+/).filter(Boolean);
                            const newSes = Number(modalInt.fields.getTextInputValue("edit_ses")) || 0;
                            const newYayin = Number(modalInt.fields.getTextInputValue("edit_yayin")) || 0;
                            const davetMesajGun = modalInt.fields.getTextInputValue("edit_davet_mesaj_gun").split(",");
                            const newDavet = Number(davetMesajGun[0]) || 0;
                            const newMesaj = Number(davetMesajGun[1]) || 0;
                            const newGun = Number(davetMesajGun[2]) || 0;
                            let idx = staffs.findIndex(s => s.rol === selectedStaff.rol);
                            if (idx !== -1) {
                                staffs[idx].Puan = newPuan;
                                staffs[idx].exrol = newExrol;
                                staffs[idx].Gereksinimler = resolveRequirementsForRole(
                                    selectedStaff.rol,
                                    { Ses: newSes, Yayın: newYayin, Davet: newDavet, Mesaj: newMesaj, Gün: newGun },
                                    ayar,
                                    puanliSistem
                                );
                                await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "Ayarlar._staffs": staffs } }, { upsert: true });

                                // Başka role uygula butonu
                                const uygulaButton = new ButtonBuilder()
                                    .setCustomId("copy_gereksinim_btn")
                                    .setLabel("Başka role uygula")
                                    .setStyle(ButtonStyle.Primary)
                                    .setEmoji(appEmoji("Details") || "📋");
                                await modalInt.reply({
                                    content: "Başarıyla güncellendi. Gereksinimi başka role kopyalamak için butonu kullanabilirsin.",
                                    flags: MessageFlags.Ephemeral,
                                    components: [new ActionRowBuilder().addComponents(uygulaButton)]
                                });
                                // Interaction collector for button
                                const filter = i => i.customId === "copy_gereksinim_btn" && i.user.id === message.author.id;
                                const buttonInt = await modalInt.channel.awaitMessageComponent({ filter, time: 60000 }).catch(() => null);
                                if (buttonInt) {
                                    // Rol seçme menüsü
                                    const otherRoles = staffs.filter(s => s.rol !== selectedStaff.rol).map(s => ({ label: message.guild.roles.cache.get(s.rol)?.name || s.rol, value: s.rol })).slice(0, 25);
                                    const selectMenu = new StringSelectMenuBuilder()
                                        .setCustomId("copy_gereksinim_select")
                                        .setPlaceholder("Gereksinimi kopyalayacağın rolleri seç")
                                        .setMinValues(1)
                                        .setMaxValues(otherRoles.length)
                                        .addOptions(otherRoles);
                                    await buttonInt.reply({
                                        content: "Gereksinimi kopyalamak istediğin rolleri seç:",
                                        components: [new ActionRowBuilder().addComponents(selectMenu)],
                                        flags: MessageFlags.Ephemeral
                                    });
                                    // Select menu collector
                                    const selectFilter = i => i.customId === "copy_gereksinim_select" && i.user.id === message.author.id;
                                    const selectInt = await buttonInt.channel.awaitMessageComponent({ filter: selectFilter, time: 60000 }).catch(() => null);
                                    if (selectInt && Array.isArray(selectInt.values)) {
                                        let degisen = 0;
                                        const yeniStaffs = staffs.map(staff => {
                                            if (selectInt.values.includes(staff.rol)) {
                                                degisen++;
                                                return { ...staff, Gereksinimler: { ...staffs[idx].Gereksinimler } };
                                            }
                                            return staff;
                                        });
                                        await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "Ayarlar._staffs": yeniStaffs } }, { upsert: true });
                                        await selectInt.reply({ content: `Gereksinimler seçilen rollere kopyalandı. (${degisen} rol)`, flags: MessageFlags.Ephemeral });
                                    }
                                }
                                setTimeout(() => updateMainPanel(msg), 1500);
                            }
                        }
                    }
                    if (interaction.customId === "ekle_buton") {
                        if (!selectedYetki || !selectedAltyetkiler || selectedAltyetkiler.length === 0) {
                            return interaction.reply({
                                content: "Lütfen önce yetki rolü ve en az bir altyetki seçin.",
                                flags: MessageFlags.Ephemeral
                            });
                        }

                        const modal = new ModalBuilder()
                            .setCustomId("puan_modal")
                            .setTitle("Puan ve Gereksinimler")
                            .addComponents([
                                new ActionRowBuilder().addComponents(
                                    new TextInputBuilder()
                                        .setCustomId("puan_input")
                                        .setLabel(puanliSistem ? "Puan" : "Puan (opsiyonel, 0 bırakılabilir)")
                                        .setStyle(TextInputStyle.Short)
                                        .setRequired(puanliSistem)
                                        .setValue(puanliSistem ? "" : "0")
                                ),
                                new ActionRowBuilder().addComponents(
                                    new TextInputBuilder()
                                        .setCustomId("ses_input")
                                        .setLabel("Ses Gereksinimi (saat) - 0 = kapalı")
                                        .setStyle(TextInputStyle.Short)
                                        .setRequired(false)
                                        .setValue("0")
                                ),
                                new ActionRowBuilder().addComponents(
                                    new TextInputBuilder()
                                        .setCustomId("yayin_input")
                                        .setLabel("Yayın Gereksinimi (saat) - 0 = kapalı")
                                        .setStyle(TextInputStyle.Short)
                                        .setRequired(false)
                                        .setValue("0")
                                ),
                                new ActionRowBuilder().addComponents(
                                    new TextInputBuilder()
                                        .setCustomId("davet_mesaj_input")
                                        .setLabel("Davet,Mesaj Gereksinimi (virgülle ayır)")
                                        .setStyle(TextInputStyle.Short)
                                        .setRequired(false)
                                        .setValue("0,0")
                                ),
                                new ActionRowBuilder().addComponents(
                                    new TextInputBuilder()
                                        .setCustomId("gun_input")
                                        .setLabel("Gün Gereksinimi (rolde kalma süresi)")
                                        .setStyle(TextInputStyle.Short)
                                        .setRequired(false)
                                        .setValue("0")
                                )
                            ]);
                        await interaction.showModal(modal);

                        const modalInt = await interaction.awaitModalSubmit({
                            filter: i => i.user.id === message.author.id && i.customId === "puan_modal",
                            time: 3600000
                        }).catch(() => null);

                        if (modalInt) {
                            const puan = modalInt.fields.getTextInputValue("puan_input");
                            const sesGereksinim = Number(modalInt.fields.getTextInputValue("ses_input")) || 0;
                            const yayinGereksinim = Number(modalInt.fields.getTextInputValue("yayin_input")) || 0;
                            const davetMesajVal = modalInt.fields.getTextInputValue("davet_mesaj_input").split(",");
                            const davetGereksinim = Number(davetMesajVal[0]) || 0;
                            const mesajGereksinim = Number(davetMesajVal[1]) || 0;
                            const gunGereksinim = Number(modalInt.fields.getTextInputValue("gun_input")) || 0;
                            const resolvedRequirements = resolveRequirementsForRole(
                                selectedYetki,
                                { Ses: sesGereksinim, Yayın: yayinGereksinim, Davet: davetGereksinim, Mesaj: mesajGereksinim, Gün: gunGereksinim },
                                ayar,
                                puanliSistem
                            );

                            const onayButton = new ButtonBuilder()
                                .setCustomId("onayla_buton")
                                .setLabel("Evet, ekle!")
                                .setStyle(ButtonStyle.Success);
                            const onayRow = new ActionRowBuilder().addComponents(onayButton);

                            let gereksinimText = '';
                            if (hasAnyRequirement(resolvedRequirements)) {
                                gereksinimText = `\nGereksinimler: Ses: ${resolvedRequirements.Ses}s, Yayın: ${resolvedRequirements.Yayın}s, Davet: ${resolvedRequirements.Davet}, Mesaj: ${resolvedRequirements.Mesaj}, Gün: ${resolvedRequirements.Gün}`;
                            }

                            await modalInt.reply({
                                content: `Seçilen Yetki: <@&${selectedYetki}>\nAltyetkiler: ${selectedAltyetkiler.map(id => `<@&${id}>`).join(", ")}\nPuan: ${puan}${gereksinimText}\n\nEklemek istediğinize emin misiniz?`,
                                components: [onayRow],
                                flags: MessageFlags.Ephemeral
                            });

                            const onayInt = await modalInt.channel.awaitMessageComponent({
                                filter: i => i.user.id === message.author.id && i.customId === "onayla_buton",
                                time: 3600000
                            }).catch(() => null);

                            if (onayInt) {
                                staffs.push({
                                    rol: selectedYetki,
                                    exrol: selectedAltyetkiler,
                                    Puan: puan,
                                    No: staffs.length + 1,
                                    Atlama: false,
                                    Gereksinimler: resolvedRequirements
                                });
                                await GUILDS_SETTINGS.updateOne({ guildID: sistem.SERVER.ID }, { $set: { "Ayarlar._staffs": staffs } }, { upsert: true });
                                await onayInt.reply({ content: `Başarıyla eklendi!`, flags: MessageFlags.Ephemeral });
                                setTimeout(() => updateMainPanel(msg), 1500);
                            }
                        }
                    }
                    if (interaction.customId === "iptal_buton") {
                        await msg.delete().catch(() => { });
                        if (message.react) message.react("✅").catch(() => { });
                    }
                } catch (interactionErr) {
                    console.error("Collector Collect Hatası:", interactionErr);
                }
            });

            collector.on("end", async (collected, reason) => {
                if (reason === "time") {
                    await msg.delete().catch(() => { });
                }
            });
        }
    }
};