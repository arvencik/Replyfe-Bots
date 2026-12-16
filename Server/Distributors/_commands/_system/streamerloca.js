const { Client,
    Message,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    UserSelectMenuBuilder,
    ButtonBuilder, ButtonStyle,
    PermissionFlagsBits,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    MessageFlags,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    SectionBuilder,
    ThumbnailBuilder
} = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const GUILD_SETTINGS = require("../../../../Global/Databases/Schemas/Global.Guild.Settings");
const STREAMER_LOCAS = require("../../../../Global/Databases/Schemas/Plugins/Streamer.Locas");
const moment = require("moment");
const emojiler = global.emojiler || {};

function isBotOwner(userId) {
    return global.sistem && global.sistem.OWNERS && global.sistem.OWNERS.includes(userId);
}

module.exports = {
    Isim: "streamerloca",
    Komut: ["streamerloca"],
    Kullanim: "streamerloca",
    Aciklama: "Streamer locanızı yönetmeniz için panel gönderir.",
    Kategori: "admin",
    Extend: true,
    /**
     * @param {Client} client
     */
    onLoad: function (client) {
        // Süresi dolan/kanalı silinen streamer locaları her dakika temizle
        setInterval(() => {
            checkStreamerLocas(client);
        }, 60000);

        // Streamer loca kanalı doğrudan Discord'dan (panel dışından) yeniden adlandırılırsa | önekini geri ekle
        client.on("channelUpdate", async (oldChannel, newChannel) => {
            if (!newChannel.name || newChannel.name === oldChannel.name) return;
            if (newChannel.name.startsWith("|")) return;
            const loca = await STREAMER_LOCAS.findOne({ channelId: newChannel.id });
            if (!loca) return;
            await newChannel.setName(`| ${newChannel.name}`).catch(() => { });
        });

        // Yasaklı kullanıcı veya rolü olmayan kimse streamer locaya giremesin
        client.on("voiceStateUpdate", async (oldState, newState) => {
            if (!newState.channelId) return;
            const loca = await STREAMER_LOCAS.findOne({ channelId: newState.channelId });
            if (!loca) return;

            if (loca.banned && loca.banned.includes(newState.member.id)) {
                if (newState.member.voice.channel) newState.member.voice.disconnect().catch(() => { });
                return;
            }

            const guildSettings = await GUILD_SETTINGS.findOne({ guildID: newState.guild.id });
            const _s = guildSettings?.Ayarlar || {};
            const blockedRoles = [_s.jailRolü, _s.underworldRolü, _s.şüpheliRolü, ...(_s.kayıtsızRolleri || [])].filter(Boolean);
            if (newState.member.roles.cache.some(role => blockedRoles.includes(role.id))) {
                if (newState.member.voice.channel) newState.member.voice.disconnect().catch(() => { });
                return;
            }

            if (loca.roleId) {
                const hasLocaRole = newState.member.roles.cache.has(loca.roleId);
                if (!hasLocaRole) {
                    if (newState.member.voice.channel) newState.member.voice.disconnect().catch(() => { });
                }
            }
        });

        client.on("interactionCreate", async interaction => {
            const relevantExactIds = [
                "st_loca_limit", "st_loca_name", "st_role_name", "st_add_member", "st_remove_member",
                "st_add_manager", "st_remove_manager", "st_transfer_loca",
                "st_toggle_lock", "st_room_info", "st_clear_perms", "st_remove_loca",
                "st_confirm_remove_loca", "st_cancel_remove_loca",
                "st_confirm_transfer_loca", "st_cancel_transfer_loca",
                "st_loca_pick"
            ];
            const relevantPrefixes = ["st_loca_madd:", "st_loca_mrem:", "st_loca_yadd:", "st_loca_yrem:", "st_loca_transfer:", "stSetLimitModal:", "stSetNameModal:", "stSetRoleNameModal:", "st_confirm_remove_loca:", "st_cancel_remove_loca:", "st_confirm_transfer_loca:", "st_cancel_transfer_loca:"];
            function isRelevantId(id) {
                if (relevantExactIds.includes(id)) return true;
                return relevantPrefixes.some(p => id.startsWith(p));
            }
            if (
                (interaction.isButton() && !isRelevantId(interaction.customId)) ||
                (interaction.isModalSubmit() && !isRelevantId(interaction.customId)) ||
                (interaction.isStringSelectMenu() && !isRelevantId(interaction.customId)) ||
                (interaction.isUserSelectMenu && interaction.isUserSelectMenu() && !isRelevantId(interaction.customId))
            ) {
                return;
            }

            async function getAccessibleLocas(userId, guildId) {
                let locas;
                if (isBotOwner(userId)) {
                    locas = await STREAMER_LOCAS.find({ guildID: guildId });
                } else {
                    locas = await STREAMER_LOCAS.find({ guildID: guildId, $or: [{ _id: userId }, { managers: userId }] });
                }
                const valid = [];
                for (const loca of locas) {
                    let ch = interaction.guild.channels.cache.get(loca.channelId);
                    if (!ch) ch = await interaction.guild.channels.fetch(loca.channelId).catch(() => null);
                    if (ch) {
                        valid.push(loca);
                    } else {
                        if (loca.roleId) {
                            const r = interaction.guild.roles.cache.get(loca.roleId);
                            if (r) await r.delete().catch(() => { });
                        }
                        await STREAMER_LOCAS.findByIdAndDelete(loca._id);
                    }
                }
                return valid;
            }

            async function executeLocaAction(inter, action, loca, channel, isFromPicker) {
                const respond = isFromPicker
                    ? (opts) => inter.update(opts)
                    : (opts) => inter.reply({ ...opts, flags: MessageFlags.Ephemeral });

                switch (action) {
                    case 'st_add_member': {
                        const memberMenu = new ActionRowBuilder().addComponents(
                            new UserSelectMenuBuilder().setCustomId(`st_loca_madd:${channel.id}`).setPlaceholder('Eklemek istediğiniz üyeyi seçin')
                        );
                        return respond({ content: `${inter.guild.emojiGöster(emojiler.Onay)}  Streamer locaya eklemek istediğiniz üyeyi seçin:`, components: [memberMenu] });
                    }
                    case 'st_remove_member': {
                        let allowedMembers = [];
                        if (loca.roleId) {
                            const locaRole = inter.guild.roles.cache.get(loca.roleId);
                            if (locaRole) {
                                allowedMembers = locaRole.members
                                    .filter(m => m.id !== loca._id)
                                    .map(m => ({ label: m.user.tag, value: m.id }));
                            }
                        }
                        if (allowedMembers.length === 0) {
                            return respond({ content: `${inter.guild.emojiGöster(emojiler.Iptal)}  Bu streamer locada eklenmiş üye bulunmuyor.`, components: [] });
                        }
                        const menu = new ActionRowBuilder().addComponents(
                            new StringSelectMenuBuilder().setCustomId(`st_loca_mrem:${channel.id}`).setPlaceholder('Çıkarmak istediğiniz üyeyi seçin').addOptions(allowedMembers.slice(0, 25))
                        );
                        return respond({ content: `${inter.guild.emojiGöster(emojiler.Onay)}  Çıkarmak istediğiniz üyeyi seçin:`, components: [menu] });
                    }
                    case 'st_loca_limit': {
                        const modal = new ModalBuilder().setCustomId(`stSetLimitModal:${channel.id}`).setTitle('Streamer Loca Limiti Ayarla')
                            .addComponents(new ActionRowBuilder().addComponents(
                                new TextInputBuilder().setCustomId('limitInput').setLabel('Kanal limiti (0 = sınırsız)').setStyle(TextInputStyle.Short).setPlaceholder('Örn: 5').setRequired(true)
                            ));
                        return inter.showModal(modal);
                    }
                    case 'st_loca_name': {
                        const modal = new ModalBuilder().setCustomId(`stSetNameModal:${channel.id}`).setTitle('Streamer Loca İsmi Ayarla')
                            .addComponents(new ActionRowBuilder().addComponents(
                                new TextInputBuilder().setCustomId('nameInput').setLabel('Yeni kanal ismi').setStyle(TextInputStyle.Short).setPlaceholder('Örn: Kralın Yayın Locası (başına | otomatik eklenir)').setMaxLength(30).setRequired(true)
                            ));
                        return inter.showModal(modal);
                    }
                    case 'st_role_name': {
                        if (!loca.roleId) return respond({ content: `${inter.guild.emojiGöster(emojiler.Iptal)}  Bu streamer locanın rolü bulunamadı.`, components: [] });
                        const currentRole = inter.guild.roles.cache.get(loca.roleId);
                        const modal = new ModalBuilder().setCustomId(`stSetRoleNameModal:${channel.id}`).setTitle('Streamer Loca Rolü İsmi Ayarla')
                            .addComponents(new ActionRowBuilder().addComponents(
                                new TextInputBuilder().setCustomId('roleNameInput').setLabel('Yeni rol ismi').setStyle(TextInputStyle.Short).setPlaceholder(currentRole ? currentRole.name : 'Örn: Kral Yayın Loca Üyesi').setRequired(true)
                            ));
                        return inter.showModal(modal);
                    }
                    case 'st_toggle_lock': {
                        const everyoneRole = inter.guild.roles.everyone;
                        const currentPerm = channel.permissionOverwrites.cache.get(everyoneRole.id);
                        const isLocked = currentPerm ? currentPerm.deny.has(PermissionFlagsBits.Connect) : false;
                        const gSettings = await GUILD_SETTINGS.findOne({ guildID: inter.guild.id });
                        const _set = gSettings?.Ayarlar || {};
                        if (isLocked) {
                            await channel.permissionOverwrites.edit(everyoneRole, { Connect: true });
                            await applyBlockedPermissions(channel, _set);
                            await sendStLocaLog(inter.guild, new genEmbed()
                                .setAuthor({ name: inter.user.tag, iconURL: inter.user.displayAvatarURL({}) })
                                .setDescription(`**${channel.name}** streamer locası herkese açıldı.`).setColor("Green").setTimestamp());
                            return respond({ content: `${appEmoji("UnLock") || "🔓"} Oda herkese açıldı!`, components: [] });
                        } else {
                            await channel.permissionOverwrites.edit(everyoneRole, { Connect: false });
                            await applyBlockedPermissions(channel, _set);
                            await sendStLocaLog(inter.guild, new genEmbed()
                                .setAuthor({ name: inter.user.tag, iconURL: inter.user.displayAvatarURL({}) })
                                .setDescription(`**${channel.name}** streamer locası kilitlendi (Herkese kapalı).`).setColor("Red").setTimestamp());
                            return respond({ content: `${appEmoji("Lock") || "🔒"} Oda kilitlendi (Herkese kapalı)!`, components: [] });
                        }
                    }
                    case 'st_room_info': {
                        if (isFromPicker) { await inter.deferUpdate().catch(() => { }); } else { await inter.deferReply({ flags: MessageFlags.Ephemeral }); }
                        const userLimit = channel.userLimit === 0 ? "Sınırsız" : channel.userLimit;
                        const locked = channel.permissionOverwrites.cache.get(inter.guild.roles.everyone.id)?.deny.has(PermissionFlagsBits.Connect);
                        const lockStatus = locked ? "Kilitli (CONNECT: Yok)" : "Açık (CONNECT: Var)";
                        const expirationTime = moment(loca.expirationTime);
                        let infoMsg = `**Kanal Adı:** ${channel.name}\n**Kanal ID:** ${channel.id}\n**Kullanıcı Limiti:** ${userLimit}\n**Durum:** ${lockStatus}\n**Kalan Süre:** <t:${expirationTime.unix()}:R>\n`;
                        const allowedMembersInfo = channel.permissionOverwrites.cache
                            .filter(ow => (ow.allow.has(PermissionFlagsBits.Connect) || ow.allow.has(PermissionFlagsBits.ViewChannel)) && ow.type === 1)
                            .map(ow => `<@${ow.id}>`);
                        infoMsg += allowedMembersInfo.length > 0 ? `\n**İzinli Kullanıcılar:** ${allowedMembersInfo.join(', ')}` : `\n**İzinli Kullanıcılar:** Yok`;
                        const managers = loca.managers || [];
                        infoMsg += managers.length > 0 ? `\n**Yöneticiler:** ${managers.map(m => `<@${m}>`).join(', ')}` : `\n**Yöneticiler:** Yok`;
                        return inter.editReply({ content: infoMsg.length > 2000 ? infoMsg.substring(0, 1990) + "..." : infoMsg });
                    }
                    case 'st_add_manager': {
                        const managerMenu = new ActionRowBuilder().addComponents(
                            new UserSelectMenuBuilder().setCustomId(`st_loca_yadd:${channel.id}`).setPlaceholder('Yönetici olarak eklemek istediğiniz üyeyi seçin')
                        );
                        return respond({ content: `${inter.guild.emojiGöster(emojiler.Onay)}  Streamer locaya yönetici olarak eklemek istediğiniz üyeyi seçin:`, components: [managerMenu] });
                    }
                    case 'st_remove_manager': {
                        const managers = loca.managers || [];
                        if (managers.length === 0) {
                            return respond({ content: `${inter.guild.emojiGöster(emojiler.Iptal)}  Bu streamer locada yönetici bulunmuyor.`, components: [] });
                        }
                        const managerOptions = managers.map(mId => {
                            const member = inter.guild.members.cache.get(mId);
                            return { label: member ? member.user.tag : `Üye (${mId})`, value: mId };
                        });
                        const menu = new ActionRowBuilder().addComponents(
                            new StringSelectMenuBuilder().setCustomId(`st_loca_yrem:${channel.id}`).setPlaceholder('Çıkarmak istediğiniz yöneticiyi seçin').addOptions(managerOptions.slice(0, 25))
                        );
                        return respond({ content: `${inter.guild.emojiGöster(emojiler.Onay)}  Çıkarmak istediğiniz yöneticiyi seçin:`, components: [menu] });
                    }
                    case 'st_transfer_loca': {
                        const transferMenu = new ActionRowBuilder().addComponents(
                            new UserSelectMenuBuilder().setCustomId(`st_loca_transfer:${channel.id}`).setPlaceholder('Streamer loca sahipliğini devretmek istediğiniz kişiyi seçin')
                        );
                        return respond({ content: `${inter.guild.emojiGöster(emojiler.Onay)}  Streamer loca sahipliğini devretmek istediğiniz kişiyi seçin:`, components: [transferMenu] });
                    }
                    case 'st_clear_perms': {
                        if (isFromPicker) { await inter.deferUpdate().catch(() => { }); } else { await inter.deferReply({ flags: MessageFlags.Ephemeral }); }
                        const everyoneRole = inter.guild.roles.everyone;
                        await channel.permissionOverwrites.set([]);
                        await channel.permissionOverwrites.edit(loca._id, { Connect: true, Speak: true, Stream: true, ViewChannel: true });
                        await channel.permissionOverwrites.edit(everyoneRole, { Connect: false });
                        const gSettings = await GUILD_SETTINGS.findOne({ guildID: inter.guild.id });
                        const _set = gSettings?.Ayarlar || {};
                        await applyBlockedPermissions(channel, _set);
                        await applyLocaBannedPermissions(channel, loca);
                        await sendStLocaLog(inter.guild, new genEmbed()
                            .setAuthor({ name: inter.user.tag, iconURL: inter.user.displayAvatarURL({}) })
                            .setDescription(`**${channel.name}** streamer locasının tüm izinleri temizlendi.`)
                            .setColor("Orange").setTimestamp());
                        return inter.editReply({ content: `${inter.guild.emojiGöster(emojiler.Onay)}  Tüm izinler temizlendi!` });
                    }
                    case 'st_remove_loca': {
                        const confirmRow = new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setCustomId(`st_confirm_remove_loca:${channel.id}`).setLabel("Evet, kaldır").setStyle(ButtonStyle.Danger),
                            new ButtonBuilder().setCustomId(`st_cancel_remove_loca:${channel.id}`).setLabel("Yok, vazgeçtim").setStyle(ButtonStyle.Secondary)
                        );
                        return respond({ content: "Streamer locayı kaldırmak istediğinize emin misiniz?", components: [confirmRow] });
                    }
                }
            }

            // MODAL ETKİLEŞİMLERİ
            if (interaction.isModalSubmit()) {
                if (interaction.customId.startsWith('stSetLimitModal:')) {
                    const channelId = interaction.customId.split(':')[1];
                    const loca = await STREAMER_LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !(loca.managers || []).includes(interaction.user.id) && !isBotOwner(interaction.user.id))) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu streamer locaya erişiminiz yok.`, flags: MessageFlags.Ephemeral });
                    }
                    let channel = interaction.guild.channels.cache.get(channelId);
                    if (!channel) channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
                    if (!channel) return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kanal bulunamadı.`, flags: MessageFlags.Ephemeral });

                    const limitInput = interaction.fields.getTextInputValue('limitInput');
                    const newLimit = parseInt(limitInput);
                    if (isNaN(newLimit) || newLimit < 0) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Geçersiz limit girdiniz.`, flags: MessageFlags.Ephemeral });
                    }
                    await channel.setUserLimit(newLimit);
                    await sendStLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${channel.name}** streamer locasının kullanıcı limiti **${newLimit === 0 ? 'Sınırsız' : newLimit}** olarak ayarlandı.`).setColor("Blue").setTimestamp());
                    return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Kanal limiti başarıyla **${newLimit === 0 ? 'Sınırsız' : newLimit}** olarak ayarlandı!`, flags: MessageFlags.Ephemeral });
                }
                if (interaction.customId.startsWith('stSetNameModal:')) {
                    const channelId = interaction.customId.split(':')[1];
                    const loca = await STREAMER_LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !(loca.managers || []).includes(interaction.user.id) && !isBotOwner(interaction.user.id))) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu streamer locaya erişiminiz yok.`, flags: MessageFlags.Ephemeral });
                    }
                    let channel = interaction.guild.channels.cache.get(channelId);
                    if (!channel) channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
                    if (!channel) return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kanal bulunamadı.`, flags: MessageFlags.Ephemeral });

                    const rawNameInput = interaction.fields.getTextInputValue('nameInput').trim();
                    if (!rawNameInput || rawNameInput.length < 1) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Geçersiz kanal adı girdiniz.`, flags: MessageFlags.Ephemeral });
                    }
                    const nameInput = rawNameInput.startsWith("|") ? rawNameInput : `| ${rawNameInput}`;
                    const oldName = channel.name;
                    await channel.setName(nameInput);
                    await sendStLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${oldName}** streamer locasının ismi **${nameInput}** olarak güncellendi.`).setColor("Blue").setTimestamp());
                    return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Streamer loca adı başarıyla **${nameInput}** olarak güncellendi!`, flags: MessageFlags.Ephemeral });
                }
                if (interaction.customId.startsWith('stSetRoleNameModal:')) {
                    const channelId = interaction.customId.split(':')[1];
                    const loca = await STREAMER_LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !(loca.managers || []).includes(interaction.user.id) && !isBotOwner(interaction.user.id))) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu streamer locaya erişiminiz yok.`, flags: MessageFlags.Ephemeral });
                    }
                    if (!loca.roleId) return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu streamer locanın rolü bulunamadı.`, flags: MessageFlags.Ephemeral });
                    const locaRole = interaction.guild.roles.cache.get(loca.roleId);
                    if (!locaRole) return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Rol bulunamadı.`, flags: MessageFlags.Ephemeral });

                    const roleNameInput = interaction.fields.getTextInputValue('roleNameInput');
                    if (!roleNameInput || roleNameInput.length < 1) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Geçersiz rol adı girdiniz.`, flags: MessageFlags.Ephemeral });
                    }
                    const oldRoleName = locaRole.name;
                    await locaRole.setName(roleNameInput);
                    await sendStLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`Streamer loca rolünün ismi **${oldRoleName}** → **${roleNameInput}** olarak güncellendi.`).setColor("Blue").setTimestamp());
                    return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Rol adı başarıyla **${roleNameInput}** olarak güncellendi!`, flags: MessageFlags.Ephemeral });
                }
            }
            // BUTON ETKİLEŞİMLERİ
            else if (interaction.isButton()) {
                const customId = interaction.customId;

                if (customId === "st_confirm_transfer_loca" || customId === "st_cancel_transfer_loca" || customId.startsWith("st_confirm_transfer_loca:") || customId.startsWith("st_cancel_transfer_loca:")) {
                    if (customId === "st_cancel_transfer_loca" || customId.startsWith("st_cancel_transfer_loca:")) {
                        return interaction.update({ content: "Transfer işlemi iptal edildi.", components: [] });
                    }
                    const msgContent = interaction.message?.content || '';
                    const targetMatch = msgContent.match(/<@(\d+)>/);
                    if (!targetMatch) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Hedef kullanıcı bulunamadı.`, components: [] });
                    const targetId = targetMatch[1];

                    const confirmChannelId = customId.includes(':') ? customId.split(':')[1] : null;
                    let oldLoca;
                    if (confirmChannelId && isBotOwner(interaction.user.id)) {
                        oldLoca = await STREAMER_LOCAS.findOne({ channelId: confirmChannelId, guildID: interaction.guild.id });
                    } else {
                        oldLoca = await STREAMER_LOCAS.findOne({ _id: interaction.user.id, guildID: interaction.guild.id });
                    }
                    if (!oldLoca) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Streamer locanız bulunamadı.`, components: [] });

                    const targetExisting = await STREAMER_LOCAS.findOne({ _id: targetId, guildID: interaction.guild.id });
                    if (targetExisting) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu kişinin zaten aktif bir streamer locası var, transfer yapılamaz.`, components: [] });

                    const locaData = oldLoca.toObject();
                    const channelId = locaData.channelId;
                    const roleId = locaData.roleId;

                    await STREAMER_LOCAS.findByIdAndDelete(oldLoca._id);
                    delete locaData.__v;
                    locaData._id = targetId;
                    locaData.managers = (locaData.managers || []).filter(m => m !== targetId);
                    await STREAMER_LOCAS.create(locaData);

                    let ch = interaction.guild.channels.cache.get(channelId);
                    if (!ch) ch = await interaction.guild.channels.fetch(channelId).catch(() => null);
                    if (ch) {
                        await ch.permissionOverwrites.delete(interaction.user.id).catch(() => { });
                        await ch.permissionOverwrites.edit(targetId, { Connect: true, Speak: true, Stream: true, ViewChannel: true }).catch(() => { });
                    }

                    if (roleId) {
                        const targetMember = interaction.guild.members.cache.get(targetId) || await interaction.guild.members.fetch(targetId).catch(() => null);
                        if (targetMember) await targetMember.roles.add(roleId).catch(() => { });
                        const oldOwnerMember = interaction.guild.members.cache.get(interaction.user.id) || await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
                        if (oldOwnerMember) await oldOwnerMember.roles.remove(roleId).catch(() => { });
                    }

                    await sendStLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${ch?.name || 'Streamer Loca'}** sahipliği **${interaction.user.tag}** → **<@${targetId}>** olarak transfer edildi.`)
                        .setColor("Blue")
                        .setTimestamp()
                    );

                    return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Streamer loca sahipliği başarıyla <@${targetId}> adlı kişiye devredildi!`, components: [] });
                }

                if (customId === "st_confirm_remove_loca" || customId === "st_cancel_remove_loca" || customId.startsWith("st_confirm_remove_loca:") || customId.startsWith("st_cancel_remove_loca:")) {
                    const rmChannelId = customId.includes(':') ? customId.split(':')[1] : null;
                    let userLoca;
                    if (rmChannelId && isBotOwner(interaction.user.id)) {
                        userLoca = await STREAMER_LOCAS.findOne({ channelId: rmChannelId, guildID: interaction.guild.id });
                    } else {
                        userLoca = await STREAMER_LOCAS.findOne({ _id: interaction.user.id, guildID: interaction.guild.id });
                    }
                    if (!userLoca) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Herhangi bir streamer locanız yok.`, flags: MessageFlags.Ephemeral });
                    }
                    const channel = interaction.guild.channels.cache.get(userLoca.channelId);
                    if (customId === "st_confirm_remove_loca" || customId.startsWith("st_confirm_remove_loca:")) {
                        const channelName = channel ? channel.name : "Bilinmeyen";
                        if (channel) await channel.delete().catch(err => console.error("Kanal silinemedi:", err));
                        if (userLoca.roleId) {
                            const locaRole = interaction.guild.roles.cache.get(userLoca.roleId);
                            if (locaRole) await locaRole.delete().catch(() => { });
                        }
                        await STREAMER_LOCAS.findByIdAndDelete(userLoca._id);
                        await sendStLocaLog(interaction.guild, new genEmbed()
                            .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                            .setDescription(`**${channelName}** streamer locası ${interaction.user} tarafından kaldırıldı.`)
                            .setColor("Red")
                            .setTimestamp()
                        );
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Streamer loca başarıyla kaldırıldı.`, components: [] });
                    } else {
                        return interaction.update({ content: "İşlem iptal edildi.", components: [] });
                    }
                }

                const multiLocaActions = ['st_add_member', 'st_remove_member', 'st_toggle_lock', 'st_loca_limit', 'st_loca_name', 'st_role_name', 'st_room_info'];
                const ownerOnlyButtons = ["st_clear_perms", "st_remove_loca", "st_add_manager", "st_remove_manager", "st_transfer_loca"];
                const effectiveMultiActions = isBotOwner(interaction.user.id) ? [...multiLocaActions, ...ownerOnlyButtons] : multiLocaActions;
                if (effectiveMultiActions.includes(customId)) {
                    const locas = await getAccessibleLocas(interaction.user.id, interaction.guild.id);
                    if (locas.length === 0) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Herhangi bir streamer locanız veya yönetici olduğunuz bir streamer loca yok.`, flags: MessageFlags.Ephemeral });
                    }
                    if (locas.length === 1) {
                        const targetLoca = locas[0];
                        let targetChannel = interaction.guild.channels.cache.get(targetLoca.channelId);
                        if (!targetChannel) targetChannel = await interaction.guild.channels.fetch(targetLoca.channelId).catch(() => null);
                        if (!targetChannel) {
                            if (targetLoca.roleId) { const r = interaction.guild.roles.cache.get(targetLoca.roleId); if (r) await r.delete().catch(() => { }); }
                            await STREAMER_LOCAS.findByIdAndDelete(targetLoca._id);
                            return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Streamer loca kanalı bulunamadı, kayıt otomatik silindi.`, flags: MessageFlags.Ephemeral });
                        }
                        return executeLocaAction(interaction, customId, targetLoca, targetChannel, false);
                    }
                    const pickerOptions = locas.slice(0, 25).map(l => {
                        const ch = interaction.guild.channels.cache.get(l.channelId);
                        const isOwner = l._id === interaction.user.id;
                        return { label: ch ? ch.name : 'Streamer Loca', description: isOwner ? 'Kurucu' : (isBotOwner(interaction.user.id) ? `Sahip: ${l._id}` : 'Yönetici'), value: `${customId}:${l.channelId}` };
                    });
                    const pickerRow = new ActionRowBuilder().addComponents(
                        new StringSelectMenuBuilder().setCustomId('st_loca_pick').setPlaceholder('Hangi streamer loca için işlem yapmak istiyorsunuz?').addOptions(pickerOptions)
                    );
                    return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Birden fazla streamer locanız var. Hangi loca için işlem yapmak istiyorsunuz?`, components: [pickerRow], flags: MessageFlags.Ephemeral });
                }
            }
            // SELECT MENU ETKİLEŞİMLERİ
            else if (interaction.isStringSelectMenu()) {
                const cid = interaction.customId;
                if (cid === 'st_loca_pick') {
                    const value = interaction.values[0];
                    const colonIdx = value.indexOf(':');
                    const action = value.substring(0, colonIdx);
                    const channelId = value.substring(colonIdx + 1);
                    const loca = await STREAMER_LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !(loca.managers || []).includes(interaction.user.id) && !isBotOwner(interaction.user.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu streamer locaya erişiminiz yok.`, components: [] });
                    }
                    let channel = interaction.guild.channels.cache.get(channelId);
                    if (!channel) channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
                    if (!channel) {
                        if (loca.roleId) { const r = interaction.guild.roles.cache.get(loca.roleId); if (r) await r.delete().catch(() => { }); }
                        await STREAMER_LOCAS.findByIdAndDelete(loca._id);
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kanal bulunamadı, kayıt otomatik silindi.`, components: [] });
                    }
                    return executeLocaAction(interaction, action, loca, channel, true);
                }
                if (cid.startsWith('st_loca_mrem:')) {
                    const channelId = cid.split(':')[1];
                    const loca = await STREAMER_LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !(loca.managers || []).includes(interaction.user.id) && !isBotOwner(interaction.user.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Erişim reddedildi.`, components: [] });
                    }
                    let channel = interaction.guild.channels.cache.get(channelId);
                    if (!channel) channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
                    if (!channel) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kanal bulunamadı.`, components: [] });
                    const memberToRemove = interaction.guild.members.cache.get(interaction.values[0]) || await interaction.guild.members.fetch(interaction.values[0]).catch(() => null);
                    if (!memberToRemove) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Üye bulunamadı.`, components: [] });
                    if (loca.roleId) await memberToRemove.roles.remove(loca.roleId).catch(() => { });
                    if (memberToRemove.voice?.channel?.id === channel.id) memberToRemove.voice.disconnect().catch(() => { });
                    if (!(loca.banned || []).includes(memberToRemove.id)) {
                        await STREAMER_LOCAS.updateOne({ _id: loca._id }, { $addToSet: { banned: memberToRemove.id } });
                    }
                    await setLocaMemberDenied(channel, memberToRemove.id);
                    await sendStLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${memberToRemove.user.tag}** üyesi **${channel.name}** streamer locasından çıkarıldı.`).setColor("Red").setTimestamp());
                    return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  ${memberToRemove.user.tag} adlı üye başarıyla streamer locadan çıkarıldı!`, components: [] });
                }
                if (cid.startsWith('st_loca_yrem:')) {
                    const channelId = cid.split(':')[1];
                    const loca = await STREAMER_LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !isBotOwner(interaction.user.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Sadece streamer loca sahibi yönetici çıkarabilir.`, components: [] });
                    }
                    const managerId = interaction.values[0];
                    await STREAMER_LOCAS.updateOne({ _id: loca._id }, { $pull: { managers: managerId } });
                    if (loca.roleId) {
                        const mgrMember = interaction.guild.members.cache.get(managerId) || await interaction.guild.members.fetch(managerId).catch(() => null);
                        if (mgrMember) await mgrMember.roles.remove(loca.roleId).catch(() => { });
                    }
                    const member = interaction.guild.members.cache.get(managerId);
                    await sendStLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${member ? member.user.tag : managerId}** adlı üye **${interaction.guild.channels.cache.get(channelId)?.name || 'streamer loca'}** locasından yönetici olarak çıkarıldı.`).setColor("Red").setTimestamp());
                    return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Yönetici başarıyla çıkarıldı!`, components: [] });
                }
            }
            // KULLANICI SELECT MENU ETKİLEŞİMLERİ
            else if (interaction.isUserSelectMenu && interaction.isUserSelectMenu()) {
                if (interaction.customId.startsWith('st_loca_madd:')) {
                    const channelId = interaction.customId.split(':')[1];
                    const loca = await STREAMER_LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !(loca.managers || []).includes(interaction.user.id) && !isBotOwner(interaction.user.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Erişim reddedildi.`, components: [] });
                    }
                    let channel = interaction.guild.channels.cache.get(channelId);
                    if (!channel) channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
                    if (!channel) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kanal bulunamadı.`, components: [] });
                    const memberToAdd = interaction.members?.first() || interaction.guild.members.cache.get(interaction.values[0]) || await interaction.guild.members.fetch(interaction.values[0]).catch(() => null);
                    if (!memberToAdd) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Üye bulunamadı.`, components: [] });
                    const gSettings = await GUILD_SETTINGS.findOne({ guildID: interaction.guild.id });
                    const _s = gSettings?.Ayarlar || {};
                    const blockedRoles = [_s.jailRolü, _s.underworldRolü, _s.şüpheliRolü, ...(_s.kayıtsızRolleri || [])].filter(Boolean);
                    if (memberToAdd.roles?.cache?.some(role => blockedRoles.includes(role.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Cezalı/Kayıtsız olan birini streamer locaya ekleyemezsiniz.`, components: [] });
                    }
                    if (loca.banned && loca.banned.includes(memberToAdd.id)) {
                        await STREAMER_LOCAS.updateOne({ _id: loca._id }, { $pull: { banned: memberToAdd.id } });
                    }
                    if (loca.roleId) {
                        await memberToAdd.roles.add(loca.roleId).catch(() => { });
                    } else {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu streamer locanın rolü bulunamadı.`, components: [] });
                    }
                    await setLocaMemberAllowed(channel, memberToAdd.id);
                    await sendStLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${memberToAdd.user?.tag || memberToAdd.id}** üyesi **${channel.name}** streamer locasına eklendi.`).setColor("Green").setTimestamp());
                    return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  ${memberToAdd.user?.tag || memberToAdd.id} adlı üye başarıyla streamer locaya eklendi!`, components: [] });
                }
                if (interaction.customId.startsWith('st_loca_transfer:')) {
                    const channelId = interaction.customId.split(':')[1];
                    const loca = await STREAMER_LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !isBotOwner(interaction.user.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Sadece streamer loca sahibi transfer yapabilir.`, components: [] });
                    }
                    const targetId = interaction.values[0];
                    if (targetId === interaction.user.id) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kendinize transfer yapamazsınız!`, components: [] });
                    }
                    const targetMember = interaction.guild.members.cache.get(targetId) || await interaction.guild.members.fetch(targetId).catch(() => null);
                    if (!targetMember) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Üye bulunamadı.`, components: [] });
                    if (targetMember.user.bot) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bot'lara streamer loca transfer edilemez.`, components: [] });

                    const confirmRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId(`st_confirm_transfer_loca:${channelId}`).setLabel("Evet, devret").setStyle(ButtonStyle.Danger),
                        new ButtonBuilder().setCustomId(`st_cancel_transfer_loca:${channelId}`).setLabel("Vazgeç").setStyle(ButtonStyle.Secondary)
                    );
                    return interaction.update({ content: `Streamer loca sahipliğini <@${targetId}> (${targetMember.user.tag}) adlı kişiye devretmek istediğinize emin misiniz?\n\n**Bu işlem geri alınamaz!**`, components: [confirmRow] });
                }
                if (interaction.customId.startsWith('st_loca_yadd:')) {
                    const channelId = interaction.customId.split(':')[1];
                    const loca = await STREAMER_LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !isBotOwner(interaction.user.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Sadece streamer loca sahibi yönetici ekleyebilir.`, components: [] });
                    }
                    const newManagerId = interaction.values[0];
                    if (newManagerId === loca._id) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kendinizi yönetici olarak ekleyemezsiniz, zaten streamer loca sahibisiniz.`, components: [] });
                    }
                    if ((loca.managers || []).includes(newManagerId)) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu üye zaten yönetici.`, components: [] });
                    }
                    await STREAMER_LOCAS.updateOne({ _id: loca._id }, { $addToSet: { managers: newManagerId } });
                    let channel = interaction.guild.channels.cache.get(channelId);
                    if (!channel) channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
                    if (loca.roleId) {
                        const managerMember = interaction.guild.members.cache.get(newManagerId) || await interaction.guild.members.fetch(newManagerId).catch(() => null);
                        if (managerMember) await managerMember.roles.add(loca.roleId).catch(() => { });
                    }
                    const member = interaction.guild.members.cache.get(newManagerId);
                    await sendStLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${member ? member.user.tag : newManagerId}** adlı üye **${channel?.name || 'streamer loca'}**'ya yönetici olarak eklendi.`).setColor("Green").setTimestamp());
                    return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Yönetici başarıyla eklendi!`, components: [] });
                }
            }
        });
    },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const userLoca = await STREAMER_LOCAS.findOne({ $or: [{ _id: message.author.id }, { managers: message.author.id }], guildID: message.guild.id });
        if (!userLoca && !isBotOwner(message.author.id)) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)}  Bu paneli açabilmek için bir streamer locanız veya yöneticiliğiniz olmalı.` }).then(x => setTimeout(() => x.delete(), 5000));
        }

        const panelContent = `## ${appEmoji("StreamStats") || "📡"} Streamer Loca Yönetim Paneli

${message.guild.emojiGöster("wortexturuncu") || "🔹"} **Streamer Loca Limiti Ayarla**: Kanal kullanıcı limitini belirler.
${message.guild.emojiGöster("wortexturuncu") || "🔹"} **Streamer Loca İsim Ayarla**: Ses kanalının adını değiştirir.
${message.guild.emojiGöster("wortexturuncu") || "🔹"} **Rol İsim Ayarla**: Streamer loca rolünün adını değiştirir.
${message.guild.emojiGöster("wortexturuncu") || "🔹"} **Kullanıcı Ekle** / **Kullanıcı Çıkar**: İstediğiniz kişileri ekler/çıkarır.
${message.guild.emojiGöster("wortexturuncu") || "🔹"} **Odayı Kilitle/Odayı Herkese Aç**: Kanala erişimi kapatır/açar.
${message.guild.emojiGöster("wortexturuncu") || "🔹"} **Oda Bilgisi**: Streamer loca hakkında hızlı bilgi verir.
${message.guild.emojiGöster("wortexturuncu") || "🔹"} **Oda İzin Temizle**: Kanalın tüm izinlerini sıfırlar (dikkatli kullanın).
${message.guild.emojiGöster("wortexturuncu") || "🔹"} **Yönetici Ekle** / **Yönetici Çıkar**: Streamer locanıza yönetici ekleyip çıkarabilirsiniz.
${message.guild.emojiGöster("wortexturuncu") || "🔹"} **Streamer Loca Transfer**: Sahipliği başka birine devretmek için.
${message.guild.emojiGöster("wortexturuncu") || "🔹"} **Streamer Loca Kaldır**: Oluşturulan streamer locayı kaldırmak için.

-# Bu odalar streamer oda sahipliği (kim yayın açarsa sahip olur) sisteminden muaftır.`;

        const buildButton = (customId, label, style) => new ButtonBuilder().setCustomId(customId).setLabel(label).setStyle(style);

        const row1 = new ActionRowBuilder().addComponents(
            buildButton('st_toggle_lock', 'Kilitle/Herkese Aç', ButtonStyle.Secondary),
            buildButton('st_loca_limit', 'Limit Ayarla', ButtonStyle.Secondary),
            buildButton('st_clear_perms', 'İzin Temizle', ButtonStyle.Secondary),
            buildButton('st_loca_name', 'İsim Ayarla', ButtonStyle.Secondary),
            buildButton('st_role_name', 'Rol İsim Ayarla', ButtonStyle.Secondary)
        );
        const row2 = new ActionRowBuilder().addComponents(
            buildButton('st_remove_member', 'Kullanıcı Çıkar', ButtonStyle.Success),
            buildButton('st_add_member', 'Kullanıcı Ekle', ButtonStyle.Success),
            buildButton('st_room_info', 'Oda Bilgisi', ButtonStyle.Success)
        );
        const row3 = new ActionRowBuilder().addComponents(
            buildButton('st_add_manager', 'Yönetici Ekle', ButtonStyle.Primary),
            buildButton('st_remove_manager', 'Yönetici Çıkar', ButtonStyle.Primary),
            buildButton('st_transfer_loca', 'Streamer Loca Transfer', ButtonStyle.Primary)
        );
        const row4 = new ActionRowBuilder().addComponents(
            buildButton('st_remove_loca', 'Streamer Loca Kaldır', ButtonStyle.Danger)
        );

        const panelSection = new SectionBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(panelContent))
            .setThumbnailAccessory(
                new ThumbnailBuilder({ media: { url: message.guild.iconURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 }) } })
            );

        const container = new ContainerBuilder()
            .addSectionComponents(panelSection)
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addActionRowComponents(row1)
            .addActionRowComponents(row2)
            .addActionRowComponents(row3)
            .addActionRowComponents(row4);

        await message.channel.send({
            components: [container],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    }
};

async function applyBlockedPermissions(channel, _set) {
    const denies = { ViewChannel: false, Connect: false };
    if (_set.jailRolü) await channel.permissionOverwrites.edit(_set.jailRolü, denies).catch(() => { });
    if (_set.underworldRolü) await channel.permissionOverwrites.edit(_set.underworldRolü, denies).catch(() => { });
    if (_set.şüpheliRolü) await channel.permissionOverwrites.edit(_set.şüpheliRolü, denies).catch(() => { });
    if (_set.kayıtsızRolleri && Array.isArray(_set.kayıtsızRolleri)) {
        for (const roleId of _set.kayıtsızRolleri) {
            await channel.permissionOverwrites.edit(roleId, denies).catch(() => { });
        }
    }
}

async function setLocaMemberDenied(channel, memberId) {
    if (!channel || !memberId) return;
    await channel.permissionOverwrites.edit(memberId, { ViewChannel: false, Connect: false }).catch(() => { });
}

async function setLocaMemberAllowed(channel, memberId) {
    if (!channel || !memberId) return;
    await channel.permissionOverwrites.edit(memberId, { ViewChannel: true, Connect: true, Speak: true, Stream: true }).catch(() => { });
}

async function applyLocaBannedPermissions(channel, loca) {
    if (!channel || !loca || !Array.isArray(loca.banned) || loca.banned.length === 0) return;
    for (const bannedId of loca.banned) {
        await setLocaMemberDenied(channel, bannedId);
    }
}

async function sendStLocaLog(guild, embed) {
    try {
        const logChannel = guild.kanalBul("streamer-log") || guild.kanalBul("stloca-log");
        if (logChannel) await logChannel.send({ embeds: [embed] }).catch(() => { });
    } catch (err) {
        console.error("Streamer-loca-log mesajı gönderilemedi:", err);
    }
}

async function checkStreamerLocas(client) {
    const expiredLocas = await STREAMER_LOCAS.find({ expirationTime: { $lt: new Date() } });
    for (const loca of expiredLocas) {
        const guild = client.guilds.cache.get(loca.guildID);
        if (guild) {
            let channel = guild.channels.cache.get(loca.channelId);
            if (!channel) channel = await guild.channels.fetch(loca.channelId).catch(() => null);
            if (channel) {
                const channelName = channel.name;
                await channel.delete().catch(err => console.error("Kanal silinemedi:", err));
                await sendStLocaLog(guild, new genEmbed()
                    .setDescription(`**${channelName}** adlı streamer loca kanalı süresi dolduğu için otomatik olarak silindi.`)
                    .setColor("Red")
                    .setTimestamp()
                ).catch(() => { });
            }
            if (loca.roleId) {
                const locaRole = guild.roles.cache.get(loca.roleId);
                if (locaRole) await locaRole.delete().catch(() => { });
            }
            await STREAMER_LOCAS.findByIdAndDelete(loca._id);
        }
    }

    const allLocas = await STREAMER_LOCAS.find({ expirationTime: { $gte: new Date() } });
    for (const loca of allLocas) {
        const guild = client.guilds.cache.get(loca.guildID);
        if (!guild) continue;
        let channel = guild.channels.cache.get(loca.channelId);
        if (!channel) channel = await guild.channels.fetch(loca.channelId).catch(() => null);
        if (!channel) {
            if (loca.roleId) {
                const locaRole = guild.roles.cache.get(loca.roleId);
                if (locaRole) await locaRole.delete().catch(() => { });
            }
            await STREAMER_LOCAS.findByIdAndDelete(loca._id);
            await sendStLocaLog(guild, new genEmbed()
                .setDescription(`Bir streamer loca kanalı silindiği için kayıt otomatik olarak temizlendi. (Sahip: <@${loca._id}>)`)
                .setColor("Red")
                .setTimestamp()
            ).catch(() => { });
        }
    }
}
