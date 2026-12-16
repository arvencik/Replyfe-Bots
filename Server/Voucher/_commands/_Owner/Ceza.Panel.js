const { Client, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, PermissionFlagsBits, MessageFlags, TextDisplayBuilder, ContainerBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
const CezaPanelSettings = require("../../../../Global/Databases/Schemas/CezaPanel.Settings");

function hasRole(member, roleArray) {
    return roleArray && Array.isArray(roleArray) && roleArray.some(role => member.roles.cache.has(role));
}

function isAuthorized(message) {
    const isOwner = sistem.OWNERS && sistem.OWNERS.includes(message.author.id);
    const isStaff = ayarlar && ayarlar.staff && ayarlar.staff.includes(message.author.id);
    return isOwner || isStaff;
}

const defaultMuteChatSebepleri = [
    { label: "Kışkırtma, Trol, Dalgacı ve Ortam Bozucu Davranış", description: "10 Dakika", date: "10m" },
    { label: "Dizi, Film ve Hikayeler Hakkında Spoiler Vermek", description: "5 Dakika", date: "5m" },
    { label: "Küçümseyici Ve Aşalayıcı Davranış", description: "20 Dakika", date: "20m" },
    { label: "Küfür, Argo, Hakaret ve Rahatsız Edici Davranış", description: "20 Dakika", date: "20m" },
    { label: "Ailevi Değerlere Küfür/Hakaret", description: "15 Dakika", date: "15m" },
    { label: "Ortamı Kötülemek", description: "30 Dakika", date: "30m" },
    { label: "Seste Yaşanan Olayları Chat'e Yansıtmak ve Uzatmak", description: "10 Dakika", date: "10m" },
];

const defaultMuteVoiceSebepleri = [
    { label: "Kışkırtma, Trol, Dalgacı ve Ortam Bozucu Davranış", description: "10 Dakika", date: "10m" },
    { label: "Küçümseyici Ve Aşalayıcı Davranış", description: "20 Dakika", date: "20m" },
    { label: "Özel Odalara Uyarılmalara Rağmen İzinsiz Giriş", description: "30 Dakika", date: "30m" },
    { label: "Küfür, Argo, Hakaret ve Rahatsız Edici Davranış", description: "20 Dakika", date: "20m" },
    { label: "Soundpad, Efekt ve Ses Programları Kullanımı", description: "10 Dakika", date: "10m" },
    { label: "Ailevi Değerlere Küfür/Hakaret", description: "15 Dakika", date: "15m" },
    { label: "Ortamı Kötülemek", description: "30 Dakika", date: "30m" },
];

const defaultBanSebepleri = [
    { label: "Topluluk Kurallarını İhlal Etme", description: "Süresiz", date: "permanent" },
    { label: "Reklam / Başka Sunucu Paylaşımı", description: "Süresiz", date: "permanent" },
    { label: "NSFW İçerik Paylaşımı", description: "Süresiz", date: "permanent" },
    { label: "Trol Hesap / Sahte Hesap", description: "Süresiz", date: "permanent" },
    { label: "Dolandırıcılık / Scam", description: "Süresiz", date: "permanent" },
];

const defaultJailSebepleri = [
    { label: "Kışkırtma, Trol ve Dalgacı Davranış", description: "3 Gün", date: "3d" },
    { label: "Ortamı Kötülemek", description: "5 Gün", date: "5d" },
    { label: "Küfür, Argo, Hakaret ve Rahatsız Edici Davranış", description: "1 Gün", date: "1d" },
    { label: "Sunucu Düzeni Ve Huzursuzluk Yaratmak", description: "4 Gün", date: "4d" },
    { label: "Kayıt Odalarında Gereksiz Trol Yapmak", description: "3 Gün", date: "3d" },
];

async function getSettings(guildId) {
    let settings = await CezaPanelSettings.findById(guildId);
    if (!settings) {
        settings = new CezaPanelSettings({
            _id: guildId,
            muteSebepleri: {
                chat: defaultMuteChatSebepleri,
                voice: defaultMuteVoiceSebepleri
            },
            banSebepleri: defaultBanSebepleri,
            jailSebepleri: defaultJailSebepleri
        });
        await settings.save();
    }
    return settings;
}

// Emoji yardımcıları - emojis.json'dan çeker
function getEmoji(guild, key) {
    if (!emojiler || !emojiler[key]) return null;
    return guild.emojiGöster(emojiler[key]);
}

function emojiToString(emojiObj) {
    if (!emojiObj) return '';
    if (emojiObj.id) return `<${emojiObj.animated ? 'a' : ''}:${emojiObj.name}:${emojiObj.id}>`;
    if (typeof emojiObj === 'string') return emojiObj;
    return emojiObj.toString ? emojiObj.toString() : '';
}

function setButtonEmoji(button, emojiObj) {
    if (!emojiObj) return;
    try {
        if (emojiObj.id) {
            button.setEmoji({ id: emojiObj.id });
        } else if (emojiObj.name) {
            button.setEmoji({ name: emojiObj.name });
        }
    } catch (e) { }
}

// Sayı emojilerini emojis.json'dan al
function getNumberEmoji(guild, index) {
    const numberKeys = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
    if (index >= 0 && index < numberKeys.length) {
        return getEmoji(guild, numberKeys[index]);
    }
    return null;
}

function getNumberEmojiString(guild, index) {
    if (typeof global.sayılıEmoji === 'function') {
        return global.sayılıEmoji(index + 1);
    }
    const e = getNumberEmoji(guild, index);
    return emojiToString(e) || `\`${index + 1}.\``;
}

// Components v2 yardımcıları
function buildV2Message(textContent, actionRows) {
    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(textContent)
        )
        .addSeparatorComponents(
            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
        );

    actionRows.forEach(row => {
        container.addActionRowComponents(row);
    });

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.IsPersistent,
        embeds: [],
        content: '',
        allowedMentions: { parse: [] }
    };
}

module.exports = {
    Isim: "cezapanel",
    Komut: ["ceza-panel", "penalpanel", "penal-panel", "cp"],
    Kullanim: "cezapanel",
    Aciklama: "Ceza paneli ayarlarını yönetir. Mute, Ban ve Jail sebeplerini düzenleyin.",
    Kategori: "kurucu",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) { },

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */
    onRequest: async function (client, message, args) {
        if (!isAuthorized(message)) {
            return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        const settings = await getSettings(message.guild.id);
        const guild = message.guild;

        // emojis.json'dan emojiler
        const onayEmoji = getEmoji(guild, 'Onay');
        const iptalEmoji = getEmoji(guild, 'Iptal');
        const chatMuteEmoji = getEmoji(guild, 'chatSusturuldu');
        const sesMuteEmoji = getEmoji(guild, 'sesSusturuldu');
        const cezaEmoji = getEmoji(guild, 'Cezalandırıldı');
        const banEmoji = getEmoji(guild, 'Yasaklandı');
        const plusEmoji = getEmoji(guild, 'plus');
        const minusEmoji = getEmoji(guild, 'eksi');
        const infoEmoji = getEmoji(guild, 'info');
        const loadingEmoji = getEmoji(guild, 'loading');
        const arrowEmoji = getEmoji(guild, 'Arrow');
        const iconEmoji = getEmoji(guild, 'Icon');
        const staffEmoji = getEmoji(guild, 'staff');
        const asagiEmoji = getEmoji(guild, 'AsagiOk');

        // === ANA PANEL BUTONLARI ===
        let chatMuteBtn = new ButtonBuilder()
            .setCustomId('cp_chatmute')
            .setLabel(`Chat Mute (${settings.muteSebepleri.chat.length} Sebep)`)
            .setStyle(ButtonStyle.Primary);
        setButtonEmoji(chatMuteBtn, chatMuteEmoji);

        let voiceMuteBtn = new ButtonBuilder()
            .setCustomId('cp_voicemute')
            .setLabel(`Ses Mute (${settings.muteSebepleri.voice.length} Sebep)`)
            .setStyle(ButtonStyle.Primary);
        setButtonEmoji(voiceMuteBtn, sesMuteEmoji);

        let banBtn = new ButtonBuilder()
            .setCustomId('cp_ban')
            .setLabel(`Ban (${settings.banSebepleri.length} Sebep)`)
            .setStyle(ButtonStyle.Danger);
        setButtonEmoji(banBtn, banEmoji);

        let jailBtn = new ButtonBuilder()
            .setCustomId('cp_jail')
            .setLabel(`Jail (${settings.jailSebepleri.length} Sebep)`)
            .setStyle(ButtonStyle.Secondary);
        setButtonEmoji(jailBtn, cezaEmoji);

        let kapatBtn = new ButtonBuilder()
            .setCustomId('cp_kapat')
            .setLabel('Paneli Kapat')
            .setStyle(ButtonStyle.Danger);
        setButtonEmoji(kapatBtn, iptalEmoji);

        const row1 = new ActionRowBuilder().addComponents(chatMuteBtn, voiceMuteBtn);
        const row2 = new ActionRowBuilder().addComponents(banBtn, jailBtn, kapatBtn);

        const iconStr = emojiToString(iconEmoji);
        const staffStr = emojiToString(staffEmoji);
        const chatMuteStr = emojiToString(chatMuteEmoji);
        const sesMuteStr = emojiToString(sesMuteEmoji);
        const banStr = emojiToString(banEmoji);
        const cezaStr = emojiToString(cezaEmoji);
        const arrowStr = emojiToString(arrowEmoji);

        const panelText = [
            `## ${iconStr} Ceza Paneli Yönetimi`,
            ``,
            `Merhaba ${message.member}! Ceza panelinden ceza sebeplerini düzenleyebilir, yeni sebepler ekleyebilir veya mevcut sebepleri kaldırabilirsiniz.`,
            ``,
            `${chatMuteStr} **Chat Mute Sebepleri:** \`${settings.muteSebepleri.chat.length}\` adet`,
            `${sesMuteStr} **Ses Mute Sebepleri:** \`${settings.muteSebepleri.voice.length}\` adet`,
            `${banStr} **Ban Sebepleri:** \`${settings.banSebepleri.length}\` adet`,
            `${cezaStr} **Jail Sebepleri:** \`${settings.jailSebepleri.length}\` adet`,
            ``,
            `> ${arrowStr} Düzenlemek istediğiniz kategoriyi seçiniz.`
        ].join('\n');

        const panelMessage = buildV2Message(panelText, [row1, row2]);

        let msg = await message.reply(panelMessage).catch(() => { });
        if (!msg) return;

        const filter = i => i.user.id === message.author.id;
        const collector = msg.createMessageComponentCollector({ filter, time: 300000 });

        let currentCategory = null;

        collector.on('collect', async i => {
            try {
                if (i.customId === 'cp_kapat') {
                    collector.stop();
                    return msg.delete().catch(() => { });
                }

                if (['cp_chatmute', 'cp_voicemute', 'cp_ban', 'cp_jail'].includes(i.customId)) {
                    currentCategory = i.customId.replace('cp_', '');
                    console.log(`[CezaPanel] Kategori Seçildi: ${currentCategory}`);
                    const currentSettings = await getSettings(message.guild.id);
                    return await showCategoryPanel(i, message, currentSettings, currentCategory, guild);
                }

                if (i.customId === 'cp_add') {
                    if (!currentCategory) return i.reply({ content: "Kategori seçilmemiş!", flags: MessageFlags.Ephemeral });
                    await showAddModal(i, currentCategory);
                    
                    const submitted = await i.awaitModalSubmit({ 
                        filter: (it) => it.customId === 'cp_add_modal' && it.user.id === i.user.id,
                        time: 60000 
                    }).catch(() => null);

                    if (submitted) {
                        const label = submitted.fields.getTextInputValue('cp_add_label');
                        const duration = submitted.fields.getTextInputValue('cp_add_duration');
                        const description = submitted.fields.getTextInputValue('cp_add_description');

                        const currentSettings = await getSettings(message.guild.id);
                        const arr = getSebepArray(currentSettings, currentCategory);
                        if (arr.length >= 10) {
                            return await submitted.reply({
                                content: `${emojiToString(getEmoji(guild, 'Iptal'))} En fazla **10** sebep ekleyebilirsiniz!`,
                                flags: MessageFlags.Ephemeral
                            });
                        }

                        arr.push({
                            label: label,
                            description: description || formatDuration(duration),
                            date: duration
                        });

                        await saveSettings(currentSettings, currentCategory);

                        await submitted.reply({
                            content: `${emojiToString(getEmoji(guild, 'Onay'))} **${label}** sebebi başarıyla eklendi!`,
                            flags: MessageFlags.Ephemeral
                        });

                        const updatedSettings = await getSettings(message.guild.id);
                        await showCategoryPanelEdit(msg, message, updatedSettings, currentCategory, guild);
                    }
                    return;
                }

                if (i.customId === 'cp_remove') {
                    console.log(`[CezaPanel] Kaldır Butonu Tıklandı. Kategori: ${currentCategory}`);
                    if (!currentCategory) return i.reply({ content: "Kategori seçilmemiş!", flags: MessageFlags.Ephemeral });
                    const currentSettings = await getSettings(message.guild.id);
                    return await showRemoveMenu(i, message, currentSettings, currentCategory, guild);
                }

                if (i.customId === 'cp_edit') {
                    console.log(`[CezaPanel] Düzenle Butonu Tıklandı. Kategori: ${currentCategory}`);
                    if (!currentCategory) return i.reply({ content: "Kategori seçilmemiş!", flags: MessageFlags.Ephemeral });
                    const currentSettings = await getSettings(message.guild.id);
                    return await showEditSelectMenu(i, message, currentSettings, currentCategory, guild);
                }

                if (i.customId === 'cp_reset') {
                    if (!currentCategory) return i.reply({ content: "Kategori seçilmemiş!", flags: MessageFlags.Ephemeral });
                    const currentSettings = await getSettings(message.guild.id);
                    await resetDefaults(currentSettings, currentCategory, message.guild.id);
                    const updatedSettings = await getSettings(message.guild.id);
                    return await showCategoryPanel(i, message, updatedSettings, currentCategory, guild);
                }

                if (i.customId === 'cp_back') {
                    currentCategory = null;
                    return await i.update(panelMessage);
                }

                if (i.customId === 'cp_back_to_category') {
                    const currentSettings = await getSettings(message.guild.id);
                    return await showCategoryPanel(i, message, currentSettings, currentCategory, guild);
                }

                if (i.customId === 'cp_remove_select') {
                    const index = parseInt(i.values[0]);
                    const currentSettings = await getSettings(message.guild.id);
                    const arr = getSebepArray(currentSettings, currentCategory);
                    if (index >= 0 && index < arr.length) {
                        const removed = arr.splice(index, 1)[0];
                        await saveSettings(currentSettings, currentCategory);

                        const onayStr = emojiToString(onayEmoji);
                        await i.reply({
                            content: `${onayStr} **${removed.label}** sebebi başarıyla kaldırıldı!`,
                            flags: MessageFlags.Ephemeral
                        });

                        const updatedSettings = await getSettings(message.guild.id);
                        await showCategoryPanelEdit(msg, message, updatedSettings, currentCategory, guild);
                    }
                    return;
                }

                if (i.customId === 'cp_edit_select') {
                    const index = parseInt(i.values[0]);
                    const currentSettings = await getSettings(message.guild.id);
                    await showEditModal(i, currentCategory, currentSettings, index);

                    const submitted = await i.awaitModalSubmit({ 
                        filter: (it) => it.customId.startsWith('cp_edit_modal_') && it.user.id === i.user.id,
                        time: 60000 
                    }).catch(() => null);

                    if (submitted) {
                        const label = submitted.fields.getTextInputValue('cp_edit_label');
                        const duration = submitted.fields.getTextInputValue('cp_edit_duration');
                        const description = submitted.fields.getTextInputValue('cp_edit_description');

                        const settingsToUpdate = await getSettings(message.guild.id);
                        const arr = getSebepArray(settingsToUpdate, currentCategory);
                        if (index >= 0 && index < arr.length) {
                            arr[index].label = label;
                            arr[index].date = duration;
                            arr[index].description = description || formatDuration(duration);

                            await saveSettings(settingsToUpdate, currentCategory);

                            await submitted.reply({
                                content: `${emojiToString(getEmoji(guild, 'Onay'))} **${label}** sebebi başarıyla güncellendi!`,
                                flags: MessageFlags.Ephemeral
                            });

                            const updatedSettings = await getSettings(message.guild.id);
                            await showCategoryPanelEdit(msg, message, updatedSettings, currentCategory, guild);
                        }
                    }
                    return;
                }


            } catch (err) {
                console.error('[CezaPanel Error Full Stack]', err);
                try {
                    if (!i.replied && !i.deferred) {
                        const iptalStr = emojiToString(getEmoji(guild, 'Iptal'));
                        await i.reply({ content: `${iptalStr} Bir hata oluştu: ${err.message}`, flags: MessageFlags.Ephemeral });
                    } else if (i.deferred || i.replied) {
                        // Eğer zaten yanıtlanmışsa edit/followUp
                        await i.editReply({ content: `${appEmoji("wortex_Iptal") || "❌"} Bir hata oluştu: ${err.message}` }).catch(() => {});
                    }
                } catch (e) { 
                    console.error('[CezaPanel Secondary Error]', e);
                }
            }
        });

        collector.on('end', () => {
            msg.delete().catch(() => { });
        });
    }
};

// =============== YARDIMCI FONKSİYONLAR ===============

function getSebepArray(settings, category) {
    switch (category) {
        case 'chatmute': return settings.muteSebepleri.chat;
        case 'voicemute': return settings.muteSebepleri.voice;
        case 'ban': return settings.banSebepleri;
        case 'jail': return settings.jailSebepleri;
        default: return [];
    }
}

function getCategoryTitle(guild, category) {
    const chatMuteStr = emojiToString(getEmoji(guild, 'chatSusturuldu'));
    const sesMuteStr = emojiToString(getEmoji(guild, 'sesSusturuldu'));
    const banStr = emojiToString(getEmoji(guild, 'Yasaklandı'));
    const cezaStr = emojiToString(getEmoji(guild, 'Cezalandırıldı'));
    switch (category) {
        case 'chatmute': return `${chatMuteStr} Chat Mute Sebepleri`;
        case 'voicemute': return `${sesMuteStr} Ses Mute Sebepleri`;
        case 'ban': return `${banStr} Ban Sebepleri`;
        case 'jail': return `${cezaStr} Jail Sebepleri`;
        default: return 'Bilinmeyen';
    }
}

function formatDuration(dur) {
    if (!dur || dur === 'permanent') return 'Süresiz';
    const units = { s: 'Saniye', m: 'Dakika', h: 'Saat', d: 'Gün', w: 'Hafta' };
    const match = dur.match(/^(\d+)([smhdw])$/i);
    if (match) return `${match[1]} ${units[match[2].toLowerCase()] || match[2]}`;
    return dur;
}

async function saveSettings(settings, category) {
    const updateObj = {};
    switch (category) {
        case 'chatmute':
            updateObj['muteSebepleri.chat'] = settings.muteSebepleri.chat;
            break;
        case 'voicemute':
            updateObj['muteSebepleri.voice'] = settings.muteSebepleri.voice;
            break;
        case 'ban':
            updateObj['banSebepleri'] = settings.banSebepleri;
            break;
        case 'jail':
            updateObj['jailSebepleri'] = settings.jailSebepleri;
            break;
    }
    await CezaPanelSettings.updateOne({ _id: settings._id }, { $set: updateObj });
}

async function resetDefaults(settings, category, guildId) {
    switch (category) {
        case 'chatmute':
            settings.muteSebepleri.chat = [...defaultMuteChatSebepleri];
            break;
        case 'voicemute':
            settings.muteSebepleri.voice = [...defaultMuteVoiceSebepleri];
            break;
        case 'ban':
            settings.banSebepleri = [...defaultBanSebepleri];
            break;
        case 'jail':
            settings.jailSebepleri = [...defaultJailSebepleri];
            break;
    }
    await saveSettings(settings, category);
}

function buildCategoryContent(guild, settings, category) {
    const title = getCategoryTitle(guild, category);
    const sebepArr = getSebepArray(settings, category);
    const arrowStr = emojiToString(getEmoji(guild, 'AsagiList'));
    const saatStr = emojiToString(getEmoji(guild, 'saat'));

    let desc = `## ${title}\n\n`;
    if (sebepArr.length === 0) {
        desc += `> Henüz hiç sebep eklenmemiş.\n> Aşağıdaki butonları kullanarak sebep ekleyebilirsiniz.\n`;
    } else {
        sebepArr.forEach((s, i) => {
            const numStr = getNumberEmojiString(guild, i);
            desc += `${numStr} **${s.label}**\n`;
            desc += `${arrowStr} Süre: \`${s.date}\` ${saatStr} ${s.description}\n\n`;
        });
    }
    desc += `\n> Toplam **${sebepArr.length}** sebep kayıtlı. (Maks: 10)`;
    return desc;
}

function buildCategoryButtons(guild, sebepArr) {
    const plusEmoji = getEmoji(guild, 'plus');
    const minusEmoji = getEmoji(guild, 'eksi');
    const infoEmoji = getEmoji(guild, 'info');
    const loadingEmoji = getEmoji(guild, 'loading');
    const sagArrow = getEmoji(guild, 'SagArrow');

    const addBtn = new ButtonBuilder().setCustomId('cp_add').setLabel('Sebep Ekle').setStyle(ButtonStyle.Success);
    setButtonEmoji(addBtn, plusEmoji);

    const removeBtn = new ButtonBuilder().setCustomId('cp_remove').setLabel('Sebep Kaldır').setStyle(ButtonStyle.Danger).setDisabled(sebepArr.length === 0);
    setButtonEmoji(removeBtn, minusEmoji);

    const editBtn = new ButtonBuilder().setCustomId('cp_edit').setLabel('Sebep Düzenle').setStyle(ButtonStyle.Primary).setDisabled(sebepArr.length === 0);
    setButtonEmoji(editBtn, infoEmoji);

    const resetBtn = new ButtonBuilder().setCustomId('cp_reset').setLabel('Varsayılana Dön').setStyle(ButtonStyle.Secondary);
    setButtonEmoji(resetBtn, loadingEmoji);

    const backBtn = new ButtonBuilder().setCustomId('cp_back').setLabel('Geri').setStyle(ButtonStyle.Secondary);
    setButtonEmoji(backBtn, sagArrow);

    const actionRow1 = new ActionRowBuilder().addComponents(addBtn, removeBtn, editBtn);
    const actionRow2 = new ActionRowBuilder().addComponents(resetBtn, backBtn);

    return [actionRow1, actionRow2];
}

async function showCategoryPanel(interaction, message, settings, category, guild) {
    const sebepArr = getSebepArray(settings, category);
    const desc = buildCategoryContent(guild, settings, category);
    const rows = buildCategoryButtons(guild, sebepArr);

    await interaction.update(buildV2Message(desc, rows));
}

async function showCategoryPanelEdit(msg, message, settings, category, guild) {
    const sebepArr = getSebepArray(settings, category);
    const desc = buildCategoryContent(guild, settings, category);
    const rows = buildCategoryButtons(guild, sebepArr);

    await msg.edit(buildV2Message(desc, rows)).catch(() => { });
}

async function showAddModal(interaction, category) {
    const modal = new ModalBuilder()
        .setCustomId('cp_add_modal')
        .setTitle('Sebep Ekle');

    const labelInput = new TextInputBuilder()
        .setCustomId('cp_add_label')
        .setLabel('Sebep Başlığı')
        .setPlaceholder('Örn: Küfür, Argo, Hakaret ve Rahatsız Edici Davranış')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100);

    const durationInput = new TextInputBuilder()
        .setCustomId('cp_add_duration')
        .setLabel('Süre (Örn: 10m, 1h, 3d, permanent)')
        .setPlaceholder('10m = 10 Dakika, 1h = 1 Saat, 3d = 3 Gün')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(20);

    const descInput = new TextInputBuilder()
        .setCustomId('cp_add_description')
        .setLabel('Açıklama (Opsiyonel)')
        .setPlaceholder('Boş bırakırsanız otomatik oluşturulur')
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(100);

    modal.addComponents(
        new ActionRowBuilder().addComponents(labelInput),
        new ActionRowBuilder().addComponents(durationInput),
        new ActionRowBuilder().addComponents(descInput)
    );

    await interaction.showModal(modal);
}

async function showRemoveMenu(interaction, message, settings, category, guild) {
    const sebepArr = getSebepArray(settings, category);
    if (sebepArr.length === 0) {
        const iptalStr = emojiToString(getEmoji(guild, 'Iptal'));
        return await interaction.reply({
            content: `${iptalStr} Kaldırılacak sebep bulunamadı!`,
            flags: MessageFlags.Ephemeral
        });
    }

    const options = sebepArr.map((s, i) => {
        const opt = {
            label: s.label.length > 90 ? s.label.substring(0, 87) + '...' : s.label,
            description: `Süre: ${s.date} — ${s.description}`.substring(0, 100),
            value: String(i)
        };
        const numEmoji = getNumberEmoji(guild, i);
        if (numEmoji && numEmoji.id) {
            opt.emoji = { id: numEmoji.id };
        } else if (numEmoji && numEmoji.name) {
            opt.emoji = { name: numEmoji.name };
        }
        return opt;
    });

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('cp_remove_select')
        .setPlaceholder('Kaldırmak istediğiniz sebebi seçin...')
        .addOptions(options);

    const row = new ActionRowBuilder().addComponents(selectMenu);
    const infoStr = emojiToString(getEmoji(guild, 'info'));
    const asagiStr = emojiToString(getEmoji(guild, 'AsagiOk'));

    const geriButon = new ButtonBuilder()
        .setCustomId('cp_back_to_category')
        .setLabel('Geri Dön')
        .setStyle(ButtonStyle.Secondary);
    const row2 = new ActionRowBuilder().addComponents(geriButon);

    const desc = `${infoStr} **${getCategoryTitle(guild, category)}**\n> ${asagiStr} Kaldırmak istediğiniz sebebi aşağıdan seçin:`;
    await interaction.update(buildV2Message(desc, [row, row2]));
}

async function showEditSelectMenu(interaction, message, settings, category, guild) {
    const sebepArr = getSebepArray(settings, category);
    if (sebepArr.length === 0) {
        const iptalStr = emojiToString(getEmoji(guild, 'Iptal'));
        return await interaction.reply({
            content: `${iptalStr} Düzenlenecek sebep bulunamadı!`,
            flags: MessageFlags.Ephemeral
        });
    }

    const options = sebepArr.map((s, i) => {
        const opt = {
            label: s.label.length > 90 ? s.label.substring(0, 87) + '...' : s.label,
            description: `Süre: ${s.date} — ${s.description}`.substring(0, 100),
            value: String(i)
        };
        const numEmoji = getNumberEmoji(guild, i);
        if (numEmoji && numEmoji.id) {
            opt.emoji = { id: numEmoji.id };
        } else if (numEmoji && numEmoji.name) {
            opt.emoji = { name: numEmoji.name };
        }
        return opt;
    });

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('cp_edit_select')
        .setPlaceholder('Düzenlemek istediğiniz sebebi seçin...')
        .addOptions(options);

    const row = new ActionRowBuilder().addComponents(selectMenu);
    const infoStr = emojiToString(getEmoji(guild, 'info'));
    const asagiStr = emojiToString(getEmoji(guild, 'AsagiOk'));

    const geriButon = new ButtonBuilder()
        .setCustomId('cp_back_to_category')
        .setLabel('Geri Dön')
        .setStyle(ButtonStyle.Secondary);
    const row2 = new ActionRowBuilder().addComponents(geriButon);

    const desc = `${infoStr} **${getCategoryTitle(guild, category)}**\n> ${asagiStr} Düzenlemek istediğiniz sebebi aşağıdan seçin:`;
    await interaction.update(buildV2Message(desc, [row, row2]));
}

async function showEditModal(interaction, category, settings, index) {
    console.log(`[CezaPanel] showEditModal Çağrıldı. Kategori: ${category}, Index: ${index}`);
    const sebepArr = getSebepArray(settings, category);
    const sebep = sebepArr[index];
    if (!sebep) {
        console.warn(`[CezaPanel] showEditModal: Sebep Bulunamadı! Index: ${index}, Arr Length: ${sebepArr.length}`);
        return await interaction.reply({
            content: '' + (appEmoji("unlam") || "⚠️") + ' Sebep bulunamadı! Lütfen menüyü kapatıp tekrar deneyin.',
            flags: MessageFlags.Ephemeral
        });
    }

    console.log(`[CezaPanel] Modal Hazırlanıyor. Sebep: ${sebep.label}`);
    const modal = new ModalBuilder()
        .setCustomId(`cp_edit_modal_${index}`)
        .setTitle('Penal Sebep Düzenle');
    
    // ... rest of the modal inputs ...
    const labelValue = String(sebep.label || "");
    const dateValue = String(sebep.date || "");
    const descValue = String(sebep.description || "");

    const labelInput = new TextInputBuilder()
        .setCustomId('cp_edit_label')
        .setLabel('Sebep Başlığı')
        .setValue(labelValue)
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100);

    const durationInput = new TextInputBuilder()
        .setCustomId('cp_edit_duration')
        .setLabel('Süre (Örn: 10m, 1h, 3d, permanent)')
        .setValue(dateValue)
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(20);

    const descInput = new TextInputBuilder()
        .setCustomId('cp_edit_description')
        .setLabel('Açıklama')
        .setValue(descValue)
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(100);

    modal.addComponents(
        new ActionRowBuilder().addComponents(labelInput),
        new ActionRowBuilder().addComponents(durationInput),
        new ActionRowBuilder().addComponents(descInput)
    );

    console.log(`[CezaPanel] interaction.showModal() Gönderiliyor...`);
    await interaction.showModal(modal);
    console.log(`[CezaPanel] Modal Başarıyla Gönderildi.`);
}
