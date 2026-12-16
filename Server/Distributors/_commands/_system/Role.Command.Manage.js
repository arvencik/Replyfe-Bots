const {
    Client,
    Message,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    RoleSelectMenuBuilder,
    MentionableSelectMenuBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    PermissionFlagsBits,
    MessageFlags,
    TextDisplayBuilder,
    ContainerBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require("discord.js");
const TalentPerms = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const { genEmbed } = require("../../../../Global/Init/Embed");
const { GUILD } = require('../../../../Global/Init/Settings');

// Geçici bir cache (Modal sonrası state takibi için)
const tpState = new Map();

module.exports = {
    Isim: "tp",
    Komut: ["talentperm", "talentperms", "özelkomut", "rolkomut", "cmd"],
    Kullanim: "tp",
    Aciklama: "Özel rol (ver/al) komutlarını yönetmenizi sağlar.",
    Kategori: "admin",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {
        client.on('interactionCreate', async (interaction) => {
            if (!interaction.guild) return;
            if (!interaction.customId || !interaction.customId.startsWith('tp_')) return;

            // Yetki kontrolü
            const isOwner = (global.sistem && global.sistem.OWNERS && global.sistem.OWNERS.includes(interaction.user.id));
            const isStaff = (global.ayarlar && global.ayarlar.staff && global.ayarlar.staff.includes(interaction.user.id));
            const isAdmin = interaction.member.permissions.has(PermissionFlagsBits.Administrator);
            const isKurucu = (global.roller && global.roller.kurucuRolleri && global.roller.kurucuRolleri.some(r => interaction.member.roles.cache.has(r)));
            const isÜstYönetim = (global.roller && global.roller.üstYönetimRolleri && global.roller.üstYönetimRolleri.some(r => interaction.member.roles.cache.has(r)));

            if (!isOwner && !isStaff && !isAdmin && !isKurucu && !isÜstYönetim) {
                return await interaction.reply({ content: 'Bu paneli kullanmak için yetkiniz yok.', flags: MessageFlags.Ephemeral });
            }

            const customId = interaction.customId;

            // 1. ANA PANEL İŞLEMLERİ
            if (customId === 'tp_add') {
                const modal = new ModalBuilder()
                    .setCustomId('tp_modal_name')
                    .setTitle('Yeni Komut Ekle');

                const nameInput = new TextInputBuilder()
                    .setCustomId('cmd_name')
                    .setLabel('Komut İsmi (Yazınca Çalışacak Kelime)')
                    .setPlaceholder('Örn: vip, usta, destek')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true);

                modal.addComponents(new ActionRowBuilder().addComponents(nameInput));
                return await interaction.showModal(modal);
            }

            if (customId === 'tp_edit') {
                const settings = await getLatestSettings(interaction.guild.id);
                const list = settings.talentPerms || [];
                if (list.length === 0) return await interaction.reply({ content: 'Düzenlenecek komut yok.', flags: MessageFlags.Ephemeral });

                const select = new StringSelectMenuBuilder()
                    .setCustomId('tp_select_edit')
                    .setPlaceholder('Düzenlemek istediğiniz komutu seçin...')
                    .addOptions(list.map((x, i) => ({ label: x.Commands, value: String(i) })));

                return await interaction.update({
                    components: [new ActionRowBuilder().addComponents(select), backRow()],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }

            if (customId === 'tp_remove') {
                const settings = await getLatestSettings(interaction.guild.id);
                const list = settings.talentPerms || [];
                if (list.length === 0) return await interaction.reply({ content: 'Silinecek komut yok.', flags: MessageFlags.Ephemeral });

                const select = new StringSelectMenuBuilder()
                    .setCustomId('tp_select_remove')
                    .setPlaceholder('Silmek istediğiniz komutu seçin...')
                    .addOptions(list.map((x, i) => ({ label: x.Commands, value: String(i) })));

                return await interaction.update({
                    components: [new ActionRowBuilder().addComponents(select), backRow()],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }

            if (customId === 'tp_back') {
                const settings = await getLatestSettings(interaction.guild.id);
                const { rows } = buildPanelUI(interaction.guild, settings);
                return await interaction.update({
                    content: null,
                    components: rows,
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }

            // 2. MODAL YANITI
            if (interaction.isModalSubmit() && customId === 'tp_modal_name') {
                const name = interaction.fields.getTextInputValue('cmd_name').trim().toLowerCase();
                const settings = await getLatestSettings(interaction.guild.id);
                if (settings.talentPerms && settings.talentPerms.some(x => x.Commands === name)) {
                    return await interaction.reply({ content: `${appEmoji("wortex_Iptal") || "❌"} **${name}** isminde bir komut zaten var!`, flags: MessageFlags.Ephemeral });
                }

                tpState.set(interaction.user.id, { action: 'add', name: name });
                return await showPermissionSelection(interaction, name);
            }

            // 3. SEÇİM MENÜLERİ
            if (customId === 'tp_select_edit') {
                const idx = parseInt(interaction.values[0]);
                const settings = await getLatestSettings(interaction.guild.id);
                const cmd = settings.talentPerms[idx];

                tpState.set(interaction.user.id, { action: 'edit', index: idx, name: cmd.Commands, permissions: cmd.Permission, roles: cmd.Roles });
                return await showPermissionSelection(interaction, cmd.Commands);
            }

            if (customId === 'tp_select_remove') {
                const idx = parseInt(interaction.values[0]);
                const settings = await getLatestSettings(interaction.guild.id);
                const cmd = settings.talentPerms[idx];
                if (!cmd) return await interaction.reply({ content: 'Komut bulunamadı.', flags: MessageFlags.Ephemeral });

                await TalentPerms.updateOne({ guildID: interaction.guild.id }, { $pull: { talentPerms: cmd } });
                await GUILD.clearCache(interaction.guild.id);

                const updated = await getLatestSettings(interaction.guild.id);
                const statusMsg = `${appEmoji("wortex_Onay") || "✅"} **${cmd.Commands}** komutu başarıyla silindi.`;
                const { rows } = buildPanelUI(interaction.guild, updated, statusMsg);
                return await interaction.update({ components: rows });
            }

            if (customId === 'tp_perm_select' || customId === 'tp_perm_dyn_select') {
                const state = tpState.get(interaction.user.id);
                if (!state) return;
                state.permissions = interaction.values;
                return await showRoleSelection(interaction, state.name);
            }

            if (customId === 'tp_role_select' || customId === 'tp_role_dyn_select') {
                const state = tpState.get(interaction.user.id);
                if (!state) return;
                state.roles = interaction.values;
                return await showConfirmation(interaction, state);
            }

            if (customId === 'tp_toggle_dyn_perm') {
                const state = tpState.get(interaction.user.id);
                if (!state) return;
                state.isDynPerm = !state.isDynPerm;
                return await showPermissionSelection(interaction, state.name);
            }

            if (customId === 'tp_toggle_dyn_role') {
                const state = tpState.get(interaction.user.id);
                if (!state) return;
                state.isDynRole = !state.isDynRole;
                return await showRoleSelection(interaction, state.name);
            }

            // 4. ONAY BUTONU
            if (customId === 'tp_confirm_save') {
                const state = tpState.get(interaction.user.id);
                if (!state) return;

                const newCmd = {
                    Name: başHarfBüyült(state.name),
                    Commands: state.name,
                    Permission: state.permissions,
                    Roles: state.roles,
                    Author: interaction.user.id,
                    Date: Date.now()
                };

                if (state.action === 'add') {
                    await TalentPerms.updateOne({ guildID: interaction.guild.id }, { $push: { talentPerms: newCmd } });
                } else {
                    const settings = await getLatestSettings(interaction.guild.id);
                    const list = settings.talentPerms || [];
                    list[state.index] = newCmd;
                    await TalentPerms.updateOne({ guildID: interaction.guild.id }, { $set: { talentPerms: list } });
                }

                await GUILD.clearCache(interaction.guild.id);
                tpState.delete(interaction.user.id);

                const updated = await getLatestSettings(interaction.guild.id);
                const statusMsg = `✅ **${state.name}** komutu başarıyla ${state.action === 'add' ? 'eklendi' : 'güncellendi'}.`;
                const { rows } = buildPanelUI(interaction.guild, updated, statusMsg);
                return await interaction.update({ components: rows, allowedMentions: { parse: [] } });
            }
        });
    },

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */
    onRequest: async function (client, message, args) {
        const isOwner = (global.sistem && global.sistem.OWNERS && global.sistem.OWNERS.includes(message.author.id));
        const isStaff = (global.ayarlar && global.ayarlar.staff && global.ayarlar.staff.includes(message.author.id));
        const isAdmin = message.member.permissions.has(PermissionFlagsBits.Administrator);
        const isKurucu = (global.roller && global.roller.kurucuRolleri && global.roller.kurucuRolleri.some(r => message.member.roles.cache.has(r)));
        const isÜstYönetim = (global.roller && global.roller.üstYönetimRolleri && global.roller.üstYönetimRolleri.some(r => message.member.roles.cache.has(r)));

        if (!isOwner && !isStaff && !isAdmin && !isKurucu && !isÜstYönetim) return;

        const settings = await getLatestSettings(message.guild.id);
        const { rows } = buildPanelUI(message.guild, settings);

        await message.reply({
            components: rows,
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });
    }
};

async function getLatestSettings(guildId) {
    let settings = await TalentPerms.findOne({ guildID: guildId });
    if (!settings) {
        await TalentPerms.updateOne({ guildID: guildId }, { $set: { _id: "1", talentPerms: [] } }, { upsert: true });
        settings = await TalentPerms.findOne({ guildID: guildId });
    } else if (!settings.talentPerms || !Array.isArray(settings.talentPerms)) {
        await TalentPerms.updateOne({ guildID: guildId }, { $set: { talentPerms: [] } });
        settings = await TalentPerms.findOne({ guildID: guildId });
    }
    return settings;
}

function buildPanelUI(guild, settings, statusMsg = null) {
    const list = settings.talentPerms || [];
    const gearEmoji = emojiToString(getEmoji(guild, 'ayarlar'));
    const arrowEmoji = emojiToString(getEmoji(guild, 'wortex_arrow'));

    let desc = statusMsg ? `${statusMsg}\n\n` : "";
    desc += `${gearEmoji} **Rol Komut Yönetim Paneli (V2)**\n\n`;
    if (list.length > 0) {
        desc += list.map(p => {
            const resolvedRoles = (p.Roles || []).map(r => {
                if (guild.roles.cache.get(r)) return `<@&${r}>`;
                if ((global.roller && global.roller[r]) || (global.ayarlar && global.ayarlar[r])) return `\`${r}\` (Panel)`;
                return '@rol-bulunamadı';
            });
            return `${arrowEmoji} \`.${p.Commands}\` ➔ ${resolvedRoles.join(', ')}`;
        }).join('\n');
    } else {
        desc += `*Henüz kayıtlı bir komut bulunmuyor.*`;
    }

    const row = new ActionRowBuilder().addComponents(
        setButtonEmoji(new ButtonBuilder().setCustomId('tp_add').setLabel('Ekle').setStyle(ButtonStyle.Success), getEmoji(guild, 'plus')),
        setButtonEmoji(new ButtonBuilder().setCustomId('tp_edit').setLabel('Düzenle').setStyle(ButtonStyle.Primary).setDisabled(list.length === 0), getEmoji(guild, 'info')),
        setButtonEmoji(new ButtonBuilder().setCustomId('tp_remove').setLabel('Sil').setStyle(ButtonStyle.Danger).setDisabled(list.length === 0), getEmoji(guild, 'eksi'))
    );

    return {
        rows: [
            new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(desc))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(row)
        ]
    };
}

async function showPermissionSelection(interaction, cmdName) {
    const state = tpState.get(interaction.user.id);
    const desc = `${appEmoji("uye") || "👤"} **Komut:** \`.${cmdName}\`\n\nBu komutu kimler kullanabilsin?\n> ${state?.isDynPerm ? '**Dinamik Mod Aktif:** Panel ayarlarından bir anahtar seçin.' : 'Aşağıdaki menüden hem **Rol** hem de **Kullanıcı** seçimi yapabilirsiniz.'}`;

    let actionRow;
    if (state?.isDynPerm) {
        actionRow = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('tp_perm_dyn_select')
                .setPlaceholder('Panel ayarı seçin...')
                .addOptions(getDynamicSettingOptions())
        );
    } else {
        actionRow = new ActionRowBuilder().addComponents(
            new MentionableSelectMenuBuilder()
                .setCustomId('tp_perm_select')
                .setPlaceholder('Kullanabilecek kişileri/rolleri belirtin...')
                .setMinValues(1)
                .setMaxValues(25)
        );
    }

    const dynToggleBtn = new ButtonBuilder()
        .setCustomId('tp_toggle_dyn_perm')
        .setLabel(state?.isDynPerm ? 'Normal Moda Geç' : 'Dinamik Moda Geç (Panel)')
        .setStyle(ButtonStyle.Secondary);

    const builder = new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(desc))
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addActionRowComponents(actionRow)
        .addActionRowComponents(new ActionRowBuilder().addComponents(dynToggleBtn, new ButtonBuilder().setCustomId('tp_back').setLabel('İptal').setStyle(ButtonStyle.Danger)));

    const options = { components: [builder], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
    if (interaction.isModalSubmit() || interaction.customId === 'tp_toggle_dyn_perm') {
        if (interaction.replied || interaction.deferred) return await interaction.editReply(options);
        return await interaction.reply(options);
    }
    return await interaction.update(options);
}

async function showRoleSelection(interaction, cmdName) {
    const state = tpState.get(interaction.user.id);
    const desc = `${appEmoji("Shield") || "🛡️"} **Komut:** \`.${cmdName}\`\n\nBu komut kullanıldığında hangi roller verilsin/alınsın?\n> ${state?.isDynRole ? '**Dinamik Mod Aktif:** Panel ayarlarından bir anahtar seçin.' : 'Sadece **Rol** seçimi yapabilirsiniz.'}`;

    let actionRow;
    if (state?.isDynRole) {
        actionRow = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('tp_role_dyn_select')
                .setPlaceholder('Panel ayarı seçin...')
                .addOptions(getDynamicSettingOptions())
        );
    } else {
        actionRow = new ActionRowBuilder().addComponents(
            new RoleSelectMenuBuilder()
                .setCustomId('tp_role_select')
                .setPlaceholder('İşlem yapılacak rolleri seçin...')
                .setMinValues(1)
                .setMaxValues(25)
        );
    }

    const dynToggleBtn = new ButtonBuilder()
        .setCustomId('tp_toggle_dyn_role')
        .setLabel(state?.isDynRole ? 'Normal Moda Geç' : 'Dinamik Moda Geç (Panel)')
        .setStyle(ButtonStyle.Secondary);

    const builder = new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(desc))
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addActionRowComponents(actionRow)
        .addActionRowComponents(new ActionRowBuilder().addComponents(dynToggleBtn, new ButtonBuilder().setCustomId('tp_back').setLabel('İptal').setStyle(ButtonStyle.Danger)));

    return await interaction.update({ components: [builder], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
}

async function showConfirmation(interaction, state) {
    const guild = interaction.guild;
    const resolvedRoles = (state.roles || []).map(r => {
        if (guild.roles.cache.get(r)) return `<@&${r}>`;
        return `\`${r}\` (Dinamik)`;
    });
    const resolvedPerms = (state.permissions || []).map(p => {
        if (guild.roles.cache.get(p)) return `<@&${p}>`;
        if (guild.members.cache.get(p)) return `<@${p}>`;
        return `\`${p}\` (Dinamik)`;
    });

    const desc = `📝 **Onay Ekranı**\n\n` +
        `**Komut:** \`.${state.name}\`\n` +
        `**Yetkililer:** ${resolvedPerms.join(', ')}\n` +
        `**İşlem:** ${resolvedRoles.join(', ')} rollerini verir/alır.`;

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('tp_confirm_save').setLabel('Onayla ve Kaydet').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('tp_back').setLabel('İptal').setStyle(ButtonStyle.Danger)
    );

    const builder = new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(desc))
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addActionRowComponents(row);

    return await interaction.update({ components: [builder], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
}

function getDynamicSettingOptions() {
    const keys = [
        { label: 'Yönetim Rolleri', value: 'yönetimRolleri' },
        { label: 'Üst Yönetim', value: 'üstYönetimRolleri' },
        { label: 'Alt Yönetim', value: 'altYönetimRolleri' },
        { label: 'Kurucu Rolleri', value: 'kurucuRolleri' },
        { label: 'VİP Rolü', value: 'vipRolü' },
        { label: 'Teyitçi Rolleri', value: 'teyitciRolleri' },
        { label: 'Staff/Yetkili', value: 'staff' },
        { label: 'Jail Rolü', value: 'jailRolü' },
        { label: 'Şüpheli Rolü', value: 'şüpheliRolü' },
        { label: 'Yasaklı Tag Rolü', value: 'yasaklıTagRolü' },
        { label: 'Streamer Rolü', value: 'streamerRolü' }
    ];
    return keys;
}

function backRow() {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('tp_back').setLabel('Geri Dön').setStyle(ButtonStyle.Secondary)
    );
}

// YARDIMCI FONSİYONLAR
function getEmoji(guild, name) {
    return (global.emojiler && global.emojiler[name]) ? guild.emojiGöster(global.emojiler[name]) : null;
}

function emojiToString(emoji) {
    if (!emoji) return "";
    return emoji.id ? `<:${emoji.name}:${emoji.id}>` : emoji.name;
}

function setButtonEmoji(button, emoji) {
    if (emoji) {
        if (emoji.id) button.setEmoji({ id: emoji.id });
        else if (emoji.name) button.setEmoji({ name: emoji.name });
    }
    return button;
}

function başHarfBüyült(string) {
    return string.charAt(0).toUpperCase() + string.slice(1).toLowerCase();
}