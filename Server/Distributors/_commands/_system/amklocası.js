const { Client,
    Message,
    ActionRowBuilder,
    StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
    UserSelectMenuBuilder,
    RoleSelectMenuBuilder,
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
} = require("discord.js"); const { ChannelType } = require("discord.js");
const moment = require("moment");
const { genEmbed } = require("../../../../Global/Init/Embed");
const GUILD_SETTINGS = require("../../../../Global/Databases/Schemas/Global.Guild.Settings");
const LOCAS = require("../../../../Global/Databases/Schemas/Plugins/Guild.Locas");
const emojiler = global.emojiler || {};

// Bot owner kontrolü
function isBotOwner(userId) {
    return global.sistem && global.sistem.OWNERS && global.sistem.OWNERS.includes(userId);
}

// Bar emoji ayarları (_emojis.json'dan kullanılıyor)
// Bu değişkenler generateCustomProgressBar fonksiyonunda message.guild.emojiGöster ile kullanılacak

// Görev eşik değerleri (milisaniye cinsinden)
const TASK1_DURATION = 3600000; // 1 saat
const TASK3_DURATION = 86400000; // 1 gün

module.exports = {
    Isim: "loca",
    Komut: ["loca"],
    Kullanim: "loca",
    Aciklama: "Belirli bir süre için özel bir ses kanalı oluşturur.",
    Kategori: "admin",
    Extend: true,
    /**
     * @param {Client} client
     */
    onLoad: function (client) {
        // Economy sistemi henüz tanımlı değilse oluşturuyoruz.
        if (!client.Economy) {
            client.Economy = {};
        }
        // Eğer getTopUsers fonksiyonu yoksa, dummy bir fonksiyon ekleyelim.
        if (typeof client.Economy.getTopUsers !== "function") {
            client.Economy.getTopUsers = async (limit = 5) => {
                // Burada örnek veri dönüyoruz. Gerçek veritabanı sorgunuzu ekleyin.
                return [
                    { id: '123456789012345678', balance: 10000 },
                    { id: '234567890123456789', balance: 8000 },
                    { id: '345678901234567890', balance: 7000 },
                    { id: '456789012345678901', balance: 6000 },
                    { id: '567890123456789012', balance: 5000 }
                ].slice(0, limit);
            };
        }
        // Benzer şekilde updateBalance ve viewBalance fonksiyonları da ekleyin:
        if (typeof client.Economy.updateBalance !== "function") {
            client.Economy.updateBalance = async (userId, amount, operation, type) => {
                console.log(`Updated balance for ${userId}: ${operation} ${amount} coin`);
                // Buraya gerçek güncelleme kodlarınızı ekleyin.
            };
        }
        if (typeof client.Economy.viewBalance !== "function") {
            client.Economy.viewBalance = async (userId, type) => {
                // Örnek bakiye döndürüyoruz. Kendi sorgunuzu buraya ekleyin.
                return 10000;
            };
        }

        // Aşağıdaki kısım mevcut onLoad fonksiyonunuzun diğer bölümleri...
        // Her 1 dakikada bir loca sürelerini kontrol eder
        setInterval(() => {
            checkLocas(client);
        }, 60000);


        // VoiceStateUpdate event’i: Yasaklı üye veya izinsiz rol locaya girdiğinde bağlantısı kesilsin.
        client.on("voiceStateUpdate", async (oldState, newState) => {
            if (newState.channelId) {
                const loca = await LOCAS.findOne({ channelId: newState.channelId });
                if (loca) {
                    // Yasaklı kullanıcı kontrolü
                    if (loca.banned && loca.banned.includes(newState.member.id)) {
                        if (newState.member.voice.channel) {
                            newState.member.voice.disconnect().catch(() => { });
                        }
                        return;
                    }

                    // Cezalı rol kontrolü (Ultimate safety net)
                    const guildSettings = await GUILD_SETTINGS.findOne({ guildID: newState.guild.id });
                    const _s = guildSettings?.Ayarlar || {};
                    const blockedRoles = [_s.jailRolü, _s.underworldRolü, _s.şüpheliRolü, ...(_s.kayıtsızRolleri || [])].filter(Boolean);
                    if (newState.member.roles.cache.some(role => blockedRoles.includes(role.id))) {
                        if (newState.member.voice.channel) {
                            newState.member.voice.disconnect().catch(() => { });
                        }
                        return;
                    }

                    // Rol kontrolü - Loca rolü olmayan kimse giremez (sahip/yönetici dahil)
                    // Loca rolü yoksa veya üyede loca rolü yoksa bağlantıyı kes
                    if (loca.roleId) {
                        const hasLocaRole = newState.member.roles.cache.has(loca.roleId);
                        if (!hasLocaRole) {
                            if (newState.member.voice.channel) {
                                newState.member.voice.disconnect().catch(() => { });
                            }
                            return;
                        }
                    }

                    // Ek olarak permission overwrite kontrolü
                    let channel = newState.guild.channels.cache.get(loca.channelId);
                    if (!channel) channel = await newState.guild.channels.fetch(loca.channelId).catch(() => null);

                    const allowedOverwrites = channel?.permissionOverwrites.cache
                        .filter(overwrite => overwrite.allow.has(PermissionFlagsBits.Connect));

                    if (allowedOverwrites && allowedOverwrites.size > 0) {
                        const allowedIds = Array.from(allowedOverwrites.keys());
                        const hasPermission = allowedIds.includes(newState.member.id) ||
                            newState.member.roles.cache.some(role => allowedIds.includes(role.id));
                        if (!hasPermission) {
                            if (newState.member.voice.channel) {
                                newState.member.voice.disconnect().catch(() => { });
                            }
                        }
                    }
                }
            }
        });

        // Görev takibi için VoiceStateUpdate: (sahip giriş/çıkış ve davetli sayacı)
        client.on("voiceStateUpdate", async (oldState, newState) => {
            if (newState.channelId) {
                const loca = await LOCAS.findOne({ channelId: newState.channelId });
                if (loca) {
                    if (newState.member.id === loca._id) {
                        // Sahip locaya girdi
                        if (!loca.tasksProgress.isInChannel) {
                            await LOCAS.updateOne(
                                { _id: loca._id },
                                {
                                    $set: {
                                        'tasksProgress.joinTimestamp': Date.now(),
                                        'tasksProgress.isInChannel': true
                                    }
                                }
                            );
                        }
                    } else {
                        // Başka biri locaya girdi
                        if (!loca.tasksProgress.invited.includes(newState.member.id)) {
                            const invited = [...(loca.tasksProgress.invited || []), newState.member.id];
                            const update = { 'tasksProgress.invited': invited };
                            if (invited.length >= 3 && !loca.tasksProgress.task2RewardGiven) {
                                update['tasksProgress.task2RewardGiven'] = true;
                            }
                            await LOCAS.updateOne({ _id: loca._id }, { $set: update });
                        }
                    }
                }
            }
            if (oldState.channelId) {
                const loca = await LOCAS.findOne({ channelId: oldState.channelId });
                if (loca && oldState.member.id === loca._id) {
                    // Sahip locadan çıktı
                    await LOCAS.updateOne(
                        { _id: loca._id },
                        {
                            $set: {
                                'tasksProgress.isInChannel': false,
                                'tasksProgress.joinTimestamp': null
                            }
                        }
                    );
                }
            }
        });

        // Görev ilerlemesi kontrol zamanlayıcısı (1 dk)
        setInterval(async () => {
            const locas = await LOCAS.find({ 'tasksProgress.isInChannel': true, 'tasksProgress.joinTimestamp': { $ne: null } });
            for (const loca of locas) {
                const progress = loca.tasksProgress;
                if (progress.isInChannel && progress.joinTimestamp) {
                    const elapsed = Date.now() - progress.joinTimestamp;
                    if (elapsed >= TASK1_DURATION && !progress.hourTaskCompleted) {
                        await LOCAS.updateOne({ _id: loca._id }, { $set: { 'tasksProgress.hourTaskCompleted': true } });
                    }
                    const guild = client.guilds.cache.get(loca.guildID);
                    if (guild) {
                        const channel = guild.channels.cache.get(loca.channelId);
                        if (channel && elapsed >= TASK3_DURATION && !progress.dayTaskCompleted && (channel.members.size - 1) >= 2) {
                            const newExpiration = moment(loca.expirationTime).add(3, "days").toDate();
                            await LOCAS.updateOne(
                                { _id: loca._id },
                                {
                                    $set: {
                                        expirationTime: newExpiration,
                                        'tasksProgress.dayTaskCompleted': true
                                    }
                                }
                            );
                        }
                    }
                }
            }
        }, 60000);

        // Tek bir global interactionCreate handler: Modal, Button ve Select Menu etkileşimlerini yönetir.
        client.on("interactionCreate", async interaction => {
            let guildSettings;
            // Sadece bu dosyaya ait customId'lerini işleyen filtre
            const relevantExactIds = [
                "loca_limit", "loca_name", "role_name", "add_member", "remove_member",
                "add_manager", "remove_manager", "transfer_loca",
                "toggle_lock", "room_info", "clear_perms", "dystari_check", "coin_table", "remove_loca",
                "claim_task1", "claim_task2", "claim_task3",
                "confirm_remove_loca", "cancel_remove_loca",
                "confirm_move_top", "cancel_move_top",
                "confirm_transfer_loca", "cancel_transfer_loca",
                "loca_selection", "loca_pick"
            ];
            const relevantPrefixes = ["loca_madd:", "loca_mrem:", "loca_yadd:", "loca_yrem:", "loca_transfer:", "setLimitModal:", "setNameModal:", "setRoleNameModal:", "locaCreateModal:"];
            function isRelevantId(id) {
                if (relevantExactIds.includes(id)) return true;
                return relevantPrefixes.some(p => id.startsWith(p));
            }
            if (
                (interaction.isButton() && !isRelevantId(interaction.customId)) ||
                (interaction.isModalSubmit() && !isRelevantId(interaction.customId)) ||
                (interaction.isStringSelectMenu() && !isRelevantId(interaction.customId)) ||
                (interaction.isRoleSelectMenu && interaction.isRoleSelectMenu() && !isRelevantId(interaction.customId)) ||
                (interaction.isUserSelectMenu && interaction.isUserSelectMenu() && !isRelevantId(interaction.customId))
            ) {
                return;
            }

            // Yardımcı: Kullanıcının erişebildiği tüm locaları bul (sahip + yönetici + bot owner)
            // Kanalı silinmiş locaları otomatik temizle
            async function getAccessibleLocas(userId, guildId) {
                let locas;
                if (isBotOwner(userId)) {
                    locas = await LOCAS.find({ guildID: guildId });
                } else {
                    locas = await LOCAS.find({ guildID: guildId, $or: [{ _id: userId }, { managers: userId }] });
                }
                const valid = [];
                for (const loca of locas) {
                    let ch = interaction.guild.channels.cache.get(loca.channelId);
                    if (!ch) ch = await interaction.guild.channels.fetch(loca.channelId).catch(() => null);
                    if (ch) {
                        valid.push(loca);
                    } else {
                        // Kanalı silinmiş — rolü ve DB kaydını temizle
                        if (loca.roleId) {
                            const r = interaction.guild.roles.cache.get(loca.roleId);
                            if (r) await r.delete().catch(() => { });
                        }
                        await LOCAS.findByIdAndDelete(loca._id);
                    }
                }
                return valid;
            }

            // Yardımcı: Loca seçici menü oluştur
            function createLocaPicker(locas, action, guild, userId) {
                const options = locas.map(l => {
                    const ch = guild.channels.cache.get(l.channelId);
                    const isOwner = l._id === userId;
                    return { label: ch ? ch.name : `Loca`, description: isOwner ? 'Kurucu' : 'Yönetici', value: `${action}:${l.channelId}` };
                });
                return new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder().setCustomId('loca_pick').setPlaceholder('Hangi loca için işlem yapmak istiyorsunuz?').addOptions(options)
                );
            }

            // Yardımcı: Aksiyon menüsünü göster (tek loca veya picker sonrası)
            async function executeLocaAction(inter, action, loca, channel, isFromPicker) {
                const respond = isFromPicker
                    ? (opts) => inter.update(opts)
                    : (opts) => inter.reply({ ...opts, flags: MessageFlags.Ephemeral });

                switch (action) {
                    case 'add_member': {
                        const memberMenu = new ActionRowBuilder().addComponents(
                            new UserSelectMenuBuilder().setCustomId(`loca_madd:${channel.id}`).setPlaceholder('Eklemek istediğiniz üyeyi seçin')
                        );
                        return respond({ content: `${inter.guild.emojiGöster(emojiler.Onay)}  Locaya eklemek istediğiniz üyeyi seçin:`, components: [memberMenu] });
                    }
                    case 'remove_member': {
                        // Loca rolüne sahip üyeleri listele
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
                            return respond({ content: `${inter.guild.emojiGöster(emojiler.Iptal)}  Bu locada eklenmiş üye bulunmuyor.`, components: [] });
                        }
                        const menu = new ActionRowBuilder().addComponents(
                            new StringSelectMenuBuilder().setCustomId(`loca_mrem:${channel.id}`).setPlaceholder('Çıkarmak istediğiniz üyeyi seçin').addOptions(allowedMembers.slice(0, 25))
                        );
                        return respond({ content: `${inter.guild.emojiGöster(emojiler.Onay)}  Çıkarmak istediğiniz üyeyi seçin:`, components: [menu] });
                    }
                    case 'loca_limit': {
                        const modal = new ModalBuilder().setCustomId(`setLimitModal:${channel.id}`).setTitle('Loca Limiti Ayarla')
                            .addComponents(new ActionRowBuilder().addComponents(
                                new TextInputBuilder().setCustomId('limitInput').setLabel('Kanal limiti (0 = sınırsız)').setStyle(TextInputStyle.Short).setPlaceholder('Örn: 5').setRequired(true)
                            ));
                        return inter.showModal(modal);
                    }
                    case 'loca_name': {
                        const modal = new ModalBuilder().setCustomId(`setNameModal:${channel.id}`).setTitle('Loca İsmi Ayarla')
                            .addComponents(new ActionRowBuilder().addComponents(
                                new TextInputBuilder().setCustomId('nameInput').setLabel('Yeni kanal ismi').setStyle(TextInputStyle.Short).setPlaceholder('Örn: Kralın Locası').setRequired(true)
                            ));
                        return inter.showModal(modal);
                    }
                    case 'role_name': {
                        if (!loca.roleId) return respond({ content: `${inter.guild.emojiGöster(emojiler.Iptal)}  Bu locanın rolü bulunamadı.`, components: [] });
                        const currentRole = inter.guild.roles.cache.get(loca.roleId);
                        const modal = new ModalBuilder().setCustomId(`setRoleNameModal:${channel.id}`).setTitle('Loca Rolü İsmi Ayarla')
                            .addComponents(new ActionRowBuilder().addComponents(
                                new TextInputBuilder().setCustomId('roleNameInput').setLabel('Yeni rol ismi').setStyle(TextInputStyle.Short).setPlaceholder(currentRole ? currentRole.name : 'Örn: Kral Loca Üyesi').setRequired(true)
                            ));
                        return inter.showModal(modal);
                    }
                    case 'toggle_lock': {
                        const everyoneRole = inter.guild.roles.everyone;
                        const currentPerm = channel.permissionOverwrites.cache.get(everyoneRole.id);
                        const isLocked = currentPerm ? currentPerm.deny.has(PermissionFlagsBits.Connect) : false;
                        const gSettings = await GUILD_SETTINGS.findOne({ guildID: inter.guild.id });
                        const _set = gSettings?.Ayarlar || {};
                        if (isLocked) {
                            await channel.permissionOverwrites.edit(everyoneRole, { Connect: true });
                            await applyBlockedPermissions(channel, _set);
                            await sendLocaLog(inter.guild, new genEmbed()
                                .setAuthor({ name: inter.user.tag, iconURL: inter.user.displayAvatarURL({}) })
                                .setDescription(`**${channel.name}** locası herkese açıldı.`).setColor("Green").setTimestamp());
                            return respond({ content: `${inter.guild.emojiGöster("staff")}  ${appEmoji("UnLock") || "🔓"} Oda herkese açıldı!`, components: [] });
                        } else {
                            await channel.permissionOverwrites.edit(everyoneRole, { Connect: false });
                            await applyBlockedPermissions(channel, _set);
                            await sendLocaLog(inter.guild, new genEmbed()
                                .setAuthor({ name: inter.user.tag, iconURL: inter.user.displayAvatarURL({}) })
                                .setDescription(`**${channel.name}** locası kilitlendi (Herkese kapalı).`).setColor("Red").setTimestamp());
                            return respond({ content: `${inter.guild.emojiGöster("wortex_resp")}  ${appEmoji("Lock") || "🔒"} Oda kilitlendi (Herkese kapalı)!`, components: [] });
                        }
                    }
                    case 'room_info': {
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
                        const allowedRolesInfo = channel.permissionOverwrites.cache
                            .filter(ow => (ow.allow.has(PermissionFlagsBits.Connect) || ow.allow.has(PermissionFlagsBits.ViewChannel)) && ow.type === 0)
                            .map(ow => `<@&${ow.id}>`);
                        infoMsg += allowedRolesInfo.length > 0 ? `\n**İzinli Roller:** ${allowedRolesInfo.join(', ')}` : `\n**İzinli Roller:** Yok`;
                        const managers = loca.managers || [];
                        infoMsg += managers.length > 0 ? `\n**Yöneticiler:** ${managers.map(m => `<@${m}>`).join(', ')}` : `\n**Yöneticiler:** Yok`;
                        return inter.editReply({ content: infoMsg.length > 2000 ? infoMsg.substring(0, 1990) + "..." : infoMsg });
                    }
                    // Bot owner için sahip-only aksiyonlar
                    case 'add_manager': {
                        const managerMenu = new ActionRowBuilder().addComponents(
                            new UserSelectMenuBuilder().setCustomId(`loca_yadd:${channel.id}`).setPlaceholder('Yönetici olarak eklemek istediğiniz üyeyi seçin')
                        );
                        return respond({ content: `${inter.guild.emojiGöster(emojiler.Onay)}  Locaya yönetici olarak eklemek istediğiniz üyeyi seçin:`, components: [managerMenu] });
                    }
                    case 'remove_manager': {
                        const managers = loca.managers || [];
                        if (managers.length === 0) {
                            return respond({ content: `${inter.guild.emojiGöster(emojiler.Iptal)}  Bu locada yönetici bulunmuyor.`, components: [] });
                        }
                        const managerOptions = managers.map(mId => {
                            const member = inter.guild.members.cache.get(mId);
                            return { label: member ? member.user.tag : `Üye (${mId})`, value: mId };
                        });
                        const menu = new ActionRowBuilder().addComponents(
                            new StringSelectMenuBuilder().setCustomId(`loca_yrem:${channel.id}`).setPlaceholder('Çıkarmak istediğiniz yöneticiyi seçin').addOptions(managerOptions.slice(0, 25))
                        );
                        return respond({ content: `${inter.guild.emojiGöster(emojiler.Onay)}  Çıkarmak istediğiniz yöneticiyi seçin:`, components: [menu] });
                    }
                    case 'transfer_loca': {
                        const transferMenu = new ActionRowBuilder().addComponents(
                            new UserSelectMenuBuilder().setCustomId(`loca_transfer:${channel.id}`).setPlaceholder('Loca sahipliğini devretmek istediğiniz kişiyi seçin')
                        );
                        return respond({ content: `${inter.guild.emojiGöster(emojiler.Onay)}  Loca sahipliğini devretmek istediğiniz kişiyi seçin:`, components: [transferMenu] });
                    }
                    case 'clear_perms': {
                        if (isFromPicker) { await inter.deferUpdate().catch(() => { }); } else { await inter.deferReply({ flags: MessageFlags.Ephemeral }); }
                        const everyoneRole = inter.guild.roles.everyone;
                        await channel.permissionOverwrites.set([]);
                        await channel.permissionOverwrites.edit(loca._id, { Connect: true, Speak: true, ViewChannel: true });
                        await channel.permissionOverwrites.edit(everyoneRole, { Connect: false });
                        const gSettings = await GUILD_SETTINGS.findOne({ guildID: inter.guild.id });
                        const _set = gSettings?.Ayarlar || {};
                        await applyBlockedPermissions(channel, _set);
                        await applyLocaBannedPermissions(channel, loca);
                        await sendLocaLog(inter.guild, new genEmbed()
                            .setAuthor({ name: inter.user.tag, iconURL: inter.user.displayAvatarURL({}) })
                            .setDescription(`**${channel.name}** locasının tüm izinleri temizlendi.`)
                            .setColor("Orange").setTimestamp());
                        return inter.editReply({ content: `${inter.guild.emojiGöster(emojiler.Onay)}  Tüm izinler temizlendi!` });
                    }
                    case 'remove_loca': {
                        const confirmRow = new ActionRowBuilder().addComponents(
                            new ButtonBuilder()
                                .setCustomId(`confirm_remove_loca:${channel.id}`)
                                .setLabel("Evet, kaldır")
                                .setEmoji("Block")
                                .setStyle(ButtonStyle.Danger),
                            new ButtonBuilder()
                                .setCustomId(`cancel_remove_loca:${channel.id}`)
                                .setLabel("Yok, vazgeçtim")
                                .setEmoji("Blue")
                                .setStyle(ButtonStyle.Secondary)
                        );
                        return respond({ content: "Locayı kaldırmak istediğinize emin misiniz?", components: [confirmRow] });
                    }
                }
            }

            // MODAL ETKİLEŞİMLERİ
            if (interaction.isModalSubmit()) {
                if (interaction.customId.startsWith('setLimitModal:')) {
                    const channelId = interaction.customId.split(':')[1];
                    const loca = await LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !(loca.managers || []).includes(interaction.user.id) && !isBotOwner(interaction.user.id))) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu locaya erişiminiz yok.`, flags: MessageFlags.Ephemeral });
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
                    await sendLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${channel.name}** locasının kullanıcı limiti **${newLimit === 0 ? 'Sınırsız' : newLimit}** olarak ayarlandı.`).setColor("Blue").setTimestamp());
                    return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Kanal limiti başarıyla **${newLimit === 0 ? 'Sınırsız' : newLimit}** olarak ayarlandı!`, flags: MessageFlags.Ephemeral });
                }
                if (interaction.customId.startsWith('setNameModal:')) {
                    const channelId = interaction.customId.split(':')[1];
                    const loca = await LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !(loca.managers || []).includes(interaction.user.id) && !isBotOwner(interaction.user.id))) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu locaya erişiminiz yok.`, flags: MessageFlags.Ephemeral });
                    }
                    let channel = interaction.guild.channels.cache.get(channelId);
                    if (!channel) channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
                    if (!channel) return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kanal bulunamadı.`, flags: MessageFlags.Ephemeral });

                    const nameInput = interaction.fields.getTextInputValue('nameInput');
                    if (!nameInput || nameInput.length < 1) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Geçersiz kanal adı girdiniz.`, flags: MessageFlags.Ephemeral });
                    }
                    const oldName = channel.name;
                    await channel.setName(nameInput);
                    await sendLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${oldName}** locasının ismi **${nameInput}** olarak güncellendi.`).setColor("Blue").setTimestamp());
                    return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Loca adı başarıyla **${nameInput}** olarak güncellendi!`, flags: MessageFlags.Ephemeral });
                }
                // ROL İSMİ DEĞİŞTİRME MODAL
                if (interaction.customId.startsWith('setRoleNameModal:')) {
                    const channelId = interaction.customId.split(':')[1];
                    const loca = await LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !(loca.managers || []).includes(interaction.user.id) && !isBotOwner(interaction.user.id))) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu locaya erişiminiz yok.`, flags: MessageFlags.Ephemeral });
                    }
                    if (!loca.roleId) return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu locanın rolü bulunamadı.`, flags: MessageFlags.Ephemeral });
                    const locaRole = interaction.guild.roles.cache.get(loca.roleId);
                    if (!locaRole) return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Rol bulunamadı.`, flags: MessageFlags.Ephemeral });

                    const roleNameInput = interaction.fields.getTextInputValue('roleNameInput');
                    if (!roleNameInput || roleNameInput.length < 1) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Geçersiz rol adı girdiniz.`, flags: MessageFlags.Ephemeral });
                    }
                    const oldRoleName = locaRole.name;
                    await locaRole.setName(roleNameInput);
                    await sendLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`Loca rolünün ismi **${oldRoleName}** → **${roleNameInput}** olarak güncellendi.`).setColor("Blue").setTimestamp());
                    return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Rol adı başarıyla **${roleNameInput}** olarak güncellendi!`, flags: MessageFlags.Ephemeral });
                }
                // LOCA OLUŞTURMA MODAL
                if (interaction.customId.startsWith('locaCreateModal:')) {
                    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                    const selection = interaction.customId.split(':')[1];
                    let duration, cost;
                    if (selection === "1w") { duration = moment.duration(1, "weeks"); cost = 3000000; }
                    else if (selection === "2w") { duration = moment.duration(2, "weeks"); cost = 5000000; }
                    else if (selection === "1m") { duration = moment.duration(1, "months"); cost = 10000000; }
                    if (!duration || !cost) return interaction.editReply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Geçersiz seçim.` });

                    // Bakiye tekrar kontrol
                    const userBalance = await client.Economy.viewBalance(interaction.user.id, 1);
                    if (userBalance < cost) {
                        return interaction.editReply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Yeterli bakiyeniz yok! Bu işlem için **${cost}** coin gerekiyor.` });
                    }

                    // Zaten loca var mı kontrol
                    const existingLoca = await LOCAS.findOne({ _id: interaction.user.id, guildID: interaction.guild.id });
                    if (existingLoca && existingLoca.channelId) {
                        return interaction.editReply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Zaten aktif bir locanız var.` });
                    }

                    const channelName = interaction.fields.getTextInputValue('locaName');
                    const roleName = interaction.fields.getTextInputValue('roleName');

                    await client.Economy.updateBalance(interaction.user.id, cost, "remove", 1);
                    const expirationMoment = moment().add(duration);

                    guildSettings = await GUILD_SETTINGS.findOne({ guildID: interaction.guild.id });
                    const _s = guildSettings?.Ayarlar || {};
                    let category = null;
                    if (_s.locaKategorisi) {
                        category = interaction.guild.channels.cache.get(_s.locaKategorisi);
                        if (!category || category.type !== ChannelType.GuildCategory) category = null;
                    }
                    if (!category) {
                        const serverName = guildSettings?.Ayarlar?.serverName || interaction.guild.name;
                        const categoryName = `${serverName} Loca`;
                        category = interaction.guild.channels.cache.find(c => c.name === categoryName && c.type === ChannelType.GuildCategory);
                        if (!category) {
                            category = await interaction.guild.channels.create({ name: categoryName, type: ChannelType.GuildCategory });
                        }
                    }

                    // Loca rolü oluştur
                    const locaRole = await interaction.guild.roles.create({
                        name: roleName,
                        reason: `Loca rolü: ${channelName} (${interaction.user.tag})`
                    }).catch(() => null);

                    if (!locaRole) {
                        // Rol oluşturulamadıysa parayı iade et
                        await client.Economy.updateBalance(interaction.user.id, cost, "add", 1);
                        return interaction.editReply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Rol oluşturulamadı, lütfen tekrar deneyin. Coin'iniz iade edildi.` });
                    }

                    // Sahibine rolü ver
                    await interaction.member.roles.add(locaRole).catch(() => { });

                    const _set = guildSettings?.Ayarlar || {};
                    const permissionOverwrites = [
                        { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.Connect] },
                        { id: interaction.user.id, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.Stream] },
                        { id: locaRole.id, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.Stream, PermissionFlagsBits.ViewChannel] },
                    ];

                    if (_set.jailRolü) permissionOverwrites.push({ id: _set.jailRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] });
                    if (_set.underworldRolü) permissionOverwrites.push({ id: _set.underworldRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] });
                    if (_set.şüpheliRolü) permissionOverwrites.push({ id: _set.şüpheliRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] });
                    if (_set.kayıtsızRolleri && Array.isArray(_set.kayıtsızRolleri)) {
                        _set.kayıtsızRolleri.forEach(rId => {
                            permissionOverwrites.push({ id: rId, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] });
                        });
                    }

                    const channel = await interaction.guild.channels.create({
                        name: channelName,
                        type: ChannelType.GuildVoice,
                        parent: category.id,
                        permissionOverwrites: permissionOverwrites,
                    });

                    try {
                        const dmEmbed = new genEmbed()
                            .setTitle("Loca Oluşturuldu!")
                            .setImage("https://i.imgur.com/yHoYHkl.png")
                            .setDescription(`${interaction.guild.emojiGöster("unlam")} **${channelName}** oluşturuldu.\nLoca Rolü: **${roleName}**\nLocanızın süresi <t:${expirationMoment.unix()}:R> sona erecek.${interaction.guild.emojiGöster("wortex_stat")}`);
                        await interaction.user.send({ embeds: [dmEmbed] });
                    } catch (err) { }

                    await interaction.editReply({
                        content: `${interaction.guild.emojiGöster(emojiler.Onay)}  **${channelName}** adlı loca oluşturuldu! Rolü: **${roleName}**. Süre dolunca otomatik silinecek!`,
                    });

                    await sendLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${channelName}** locası oluşturuldu.\nRol: **${roleName}**\nSüre: **${duration.humanize()}**\nBitiş: <t:${expirationMoment.unix()}:R>\nMaliyet: **${cost}** coin`)
                        .setColor("Green")
                        .setTimestamp()
                    );

                    const MAX_TIMEOUT_MS = 2147483647;
                    const durationMs = duration.asMilliseconds();
                    if (durationMs <= MAX_TIMEOUT_MS) {
                        setTimeout(async () => {
                            const info = await LOCAS.findOne({ _id: interaction.user.id });
                            if (info && moment().isAfter(moment(info.expirationTime))) {
                                if (channel) {
                                    await channel.delete().catch(err => console.error("Kanal silinemedi:", err));
                                    await sendLocaLog(interaction.guild, new genEmbed()
                                        .setDescription(`**${channelName}** adlı ses kanalı süresi dolduğu için silindi.`)
                                        .setColor("Red")
                                        .setTimestamp()
                                    );
                                }
                                // Rolü sil
                                if (info.roleId) {
                                    const r = interaction.guild.roles.cache.get(info.roleId);
                                    if (r) await r.delete().catch(() => { });
                                }
                                await LOCAS.findByIdAndDelete(interaction.user.id);
                            }
                        }, durationMs);
                    }

                    await LOCAS.create({
                        _id: interaction.user.id,
                        guildID: interaction.guild.id,
                        channelId: channel.id,
                        roleId: locaRole.id,
                        expirationTime: expirationMoment.toDate(),
                        banned: [],
                        tasksProgress: {
                            joinTimestamp: null,
                            isInChannel: false,
                            hourTaskCompleted: false,
                            dayTaskCompleted: false,
                            task2RewardGiven: false,
                            rewardClaimedTask1: false,
                            rewardClaimedTask2: false,
                            rewardClaimedTask3: false,
                            invited: []
                        }
                    });
                    return;
                }
            }
            // BUTON ETKİLEŞİMLERİ
            else if (interaction.isButton()) {
                const customId = interaction.customId;
                // Yeni eklenen ödül alma butonları:
                if (customId === "claim_task1") {
                    const loca = await LOCAS.findOne({ _id: interaction.user.id });
                    if (loca && loca.tasksProgress.hourTaskCompleted && !loca.tasksProgress.rewardClaimedTask1) {
                        client.Economy.updateBalance(interaction.user.id, 1000, "add", 1);
                        await LOCAS.updateOne({ _id: interaction.user.id }, { $set: { 'tasksProgress.rewardClaimedTask1': true } });
                        return interaction.reply({ content: `${interaction.guild.emojiGöster("wortex_stat")} Görev 1 ödülünüzü aldınız (1000 coin).`, flags: MessageFlags.Ephemeral });
                    } else {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster("wortex_stat")} Görev 1 ödülü zaten alındı veya henüz tamamlanmadı.`, flags: MessageFlags.Ephemeral });
                    }
                }
                if (customId === "claim_task2") {
                    const loca = await LOCAS.findOne({ _id: interaction.user.id });
                    if (loca && loca.tasksProgress.task2RewardGiven && !loca.tasksProgress.rewardClaimedTask2) {
                        client.Economy.updateBalance(interaction.user.id, 5000, "add", 1);
                        await LOCAS.updateOne({ _id: interaction.user.id }, { $set: { 'tasksProgress.rewardClaimedTask2': true } });
                        return interaction.reply({ content: `${interaction.guild.emojiGöster("wortex_resp")}  Görev 2 ödülünüzü aldınız (5000 coin).`, flags: MessageFlags.Ephemeral });
                    } else {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster("wortex_resp")}  Görev 2 ödülü zaten alındı veya henüz tamamlanmadı.`, flags: MessageFlags.Ephemeral });
                    }
                }
                if (customId === "claim_task3") {
                    const loca = await LOCAS.findOne({ _id: interaction.user.id });
                    if (loca && loca.tasksProgress.dayTaskCompleted && !loca.tasksProgress.rewardClaimedTask3) {
                        // Görev 3 ödülü: Loca süresinin uzatılması zaten timer'da yapılmıştı.
                        await LOCAS.updateOne({ _id: interaction.user.id }, { $set: { 'tasksProgress.rewardClaimedTask3': true } });
                        return interaction.reply({ content: `${interaction.guild.emojiGöster("wortex_stat")}  Görev 3 ödülünüzü aldınız (Loca süreniz 3 gün uzatıldı).`, flags: MessageFlags.Ephemeral });
                    } else {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster("wortex_stat")}  Görev 3 ödülü zaten alındı veya henüz tamamlanmadı.`, flags: MessageFlags.Ephemeral });
                    }
                }
                // Onay butonları (Loca Transfer onayı)
                if (customId === "confirm_transfer_loca" || customId === "cancel_transfer_loca" || customId.startsWith("confirm_transfer_loca:") || customId.startsWith("cancel_transfer_loca:")) {
                    if (customId === "cancel_transfer_loca" || customId.startsWith("cancel_transfer_loca:")) {
                        return interaction.update({ content: "Transfer işlemi iptal edildi.", components: [] });
                    }
                    // confirm_transfer_loca — mesajdan targetId'yi çek
                    const msgContent = interaction.message?.content || '';
                    const targetMatch = msgContent.match(/<@(\d+)>/);
                    if (!targetMatch) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Hedef kullanıcı bulunamadı.`, components: [] });
                    const targetId = targetMatch[1];

                    const confirmChannelId = customId.includes(':') ? customId.split(':')[1] : null;
                    let oldLoca;
                    if (confirmChannelId && isBotOwner(interaction.user.id)) {
                        oldLoca = await LOCAS.findOne({ channelId: confirmChannelId, guildID: interaction.guild.id });
                    } else {
                        oldLoca = await LOCAS.findOne({ _id: interaction.user.id, guildID: interaction.guild.id });
                    }
                    if (!oldLoca) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Locanız bulunamadı.`, components: [] });

                    // Hedefin zaten locası var mı kontrol
                    const targetExisting = await LOCAS.findOne({ _id: targetId, guildID: interaction.guild.id });
                    if (targetExisting) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu kişinin zaten aktif bir locası var, transfer yapılamaz.`, components: [] });

                    const locaData = oldLoca.toObject();
                    const channelId = locaData.channelId;
                    const roleId = locaData.roleId;

                    // Eski kaydı sil, yeni sahiple oluştur
                    await LOCAS.findByIdAndDelete(oldLoca._id);
                    delete locaData.__v;
                    locaData._id = targetId;
                    locaData.managers = (locaData.managers || []).filter(m => m !== targetId);
                    await LOCAS.create(locaData);

                    // Kanal izinlerini güncelle
                    let ch = interaction.guild.channels.cache.get(channelId);
                    if (!ch) ch = await interaction.guild.channels.fetch(channelId).catch(() => null);
                    if (ch) {
                        await ch.permissionOverwrites.delete(interaction.user.id).catch(() => { });
                        await ch.permissionOverwrites.edit(targetId, { Connect: true, Speak: true, Stream: true, ViewChannel: true }).catch(() => { });
                    }

                    // Rol transferi
                    if (roleId) {
                        const targetMember = interaction.guild.members.cache.get(targetId) || await interaction.guild.members.fetch(targetId).catch(() => null);
                        if (targetMember) await targetMember.roles.add(roleId).catch(() => { });
                    }

                    await sendLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${ch?.name || 'Loca'}** sahipliği **${interaction.user.tag}** → **<@${targetId}>** olarak transfer edildi.`)
                        .setColor("Blue")
                        .setTimestamp()
                    );

                    return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Loca sahipliği başarıyla <@${targetId}> adlı kişiye devredildi!`, components: [] });
                }

                // Onay butonları (Loca Kaldır onayı)
                if (customId === "confirm_remove_loca" || customId === "cancel_remove_loca" || customId.startsWith("confirm_remove_loca:") || customId.startsWith("cancel_remove_loca:")) {
                    const rmChannelId = customId.includes(':') ? customId.split(':')[1] : null;
                    let userLoca;
                    if (rmChannelId && isBotOwner(interaction.user.id)) {
                        userLoca = await LOCAS.findOne({ channelId: rmChannelId, guildID: interaction.guild.id });
                    } else {
                        userLoca = await LOCAS.findOne({ _id: interaction.user.id, guildID: interaction.guild.id });
                    }
                    if (!userLoca) {
                        return interaction.reply({
                            content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Herhangi bir locanız yok. Önce bir loca oluşturun.`,
                            flags: MessageFlags.Ephemeral,
                        });
                    }
                    const channel = interaction.guild.channels.cache.get(userLoca.channelId);
                    if (customId === "confirm_remove_loca" || customId.startsWith("confirm_remove_loca:")) {
                        const channelName = channel ? channel.name : "Bilinmeyen";
                        if (channel) {
                            await channel.delete().catch(err => console.error("Kanal silinemedi:", err));
                        }
                        // Loca rolünü sil
                        if (userLoca.roleId) {
                            const locaRole = interaction.guild.roles.cache.get(userLoca.roleId);
                            if (locaRole) await locaRole.delete().catch(() => { });
                        }
                        await LOCAS.findByIdAndDelete(userLoca._id);
                        // Log mesajı gönder
                        await sendLocaLog(interaction.guild, new genEmbed()
                            .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                            .setDescription(`**${channelName}** locası ${interaction.user} tarafından kaldırıldı.`)
                            .setColor("Red")
                            .setTimestamp()
                        );
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Loca başarıyla kaldırıldı.`, components: [] });
                    } else {
                        return interaction.update({ content: "İşlem iptal edildi.", components: [] });
                    }
                }

                // Multi-loca destekli butonlar (sahip + yönetici erişimi)
                const multiLocaActions = ['add_member', 'remove_member', 'toggle_lock', 'loca_limit', 'loca_name', 'role_name', 'room_info'];
                const ownerOnlyButtons = ["clear_perms", "remove_loca", "add_manager", "remove_manager", "transfer_loca"];
                // Bot ownerlar için owner-only butonları da multi-loca akışından geçir
                const effectiveMultiActions = isBotOwner(interaction.user.id) ? [...multiLocaActions, ...ownerOnlyButtons] : multiLocaActions;
                if (effectiveMultiActions.includes(customId)) {
                    const locas = await getAccessibleLocas(interaction.user.id, interaction.guild.id);
                    if (locas.length === 0) {
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Herhangi bir locanız veya yönetici olduğunuz bir loca yok.`, flags: MessageFlags.Ephemeral });
                    }
                    if (locas.length === 1) {
                        const targetLoca = locas[0];
                        let targetChannel = interaction.guild.channels.cache.get(targetLoca.channelId);
                        if (!targetChannel) targetChannel = await interaction.guild.channels.fetch(targetLoca.channelId).catch(() => null);
                        if (!targetChannel) {
                            if (targetLoca.roleId) { const r = interaction.guild.roles.cache.get(targetLoca.roleId); if (r) await r.delete().catch(() => { }); }
                            await LOCAS.findByIdAndDelete(targetLoca._id);
                            return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Loca kanalı bulunamadı, kayıt otomatik silindi.`, flags: MessageFlags.Ephemeral });
                        }
                        return executeLocaAction(interaction, customId, targetLoca, targetChannel, false);
                    }
                    // Birden fazla loca - seçici göster
                    const pickerOptions = locas.slice(0, 25).map(l => {
                        const ch = interaction.guild.channels.cache.get(l.channelId);
                        const isOwner = l._id === interaction.user.id;
                        return { label: ch ? ch.name : 'Loca', description: isOwner ? 'Kurucu' : (isBotOwner(interaction.user.id) ? `Sahip: ${l._id}` : 'Yönetici'), value: `${customId}:${l.channelId}` };
                    });
                    const pickerRow = new ActionRowBuilder().addComponents(
                        new StringSelectMenuBuilder().setCustomId('loca_pick').setPlaceholder('Hangi loca için işlem yapmak istiyorsunuz?').addOptions(pickerOptions)
                    );
                    return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Birden fazla locanız var. Hangi loca için işlem yapmak istiyorsunuz?`, components: [pickerRow], flags: MessageFlags.Ephemeral });
                }

                // Sahip-only butonlar (sadece _id kontrolü - normal kullanıcılar için)
                const userLoca = await LOCAS.findOne({ _id: interaction.user.id, guildID: interaction.guild.id });
                let channel = userLoca ? interaction.guild.channels.cache.get(userLoca.channelId) : null;
                if (userLoca && !channel) channel = await interaction.guild.channels.fetch(userLoca.channelId).catch(() => null);
                if (ownerOnlyButtons.includes(customId) && (!userLoca || !channel)) {
                    return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Herhangi bir locanız yok veya odanız bulunamadı. Önce bir loca oluşturun.`, flags: MessageFlags.Ephemeral });
                }

                switch (customId) {
                    case 'add_manager': {
                        const managerMenu = new ActionRowBuilder().addComponents(
                            new UserSelectMenuBuilder().setCustomId(`loca_yadd:${channel.id}`).setPlaceholder('Yönetici olarak eklemek istediğiniz üyeyi seçin')
                        );
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Locaya yönetici olarak eklemek istediğiniz üyeyi seçin:`, components: [managerMenu], flags: MessageFlags.Ephemeral });
                    }
                    case 'remove_manager': {
                        const managers = userLoca.managers || [];
                        if (managers.length === 0) {
                            return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu locada yönetici bulunmuyor.`, flags: MessageFlags.Ephemeral });
                        }
                        const managerOptions = managers.map(mId => {
                            const member = interaction.guild.members.cache.get(mId);
                            return { label: member ? member.user.tag : `Üye (${mId})`, value: mId };
                        });
                        const menu = new ActionRowBuilder().addComponents(
                            new StringSelectMenuBuilder().setCustomId(`loca_yrem:${channel.id}`).setPlaceholder('Çıkarmak istediğiniz yöneticiyi seçin').addOptions(managerOptions.slice(0, 25))
                        );
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Çıkarmak istediğiniz yöneticiyi seçin:`, components: [menu], flags: MessageFlags.Ephemeral });
                    }
                    case 'clear_perms': {
                        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                        if (!channel) {
                            return interaction.editReply({
                                content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Loca kanalı bulunamadı.`
                            });
                        }
                        const everyoneRole = interaction.guild.roles.everyone;

                        // Önce tüm izinleri sıfırla
                        await channel.permissionOverwrites.set([]);

                        // Sahibi ve @everyone kısıtlamasını ekle
                        await channel.permissionOverwrites.edit(interaction.user.id, { Connect: true, Speak: true, ViewChannel: true });
                        await channel.permissionOverwrites.edit(everyoneRole, { Connect: false });

                        // Cezalı rolleri engelle
                        guildSettings = await GUILD_SETTINGS.findOne({ guildID: interaction.guild.id });
                        const _set = guildSettings?.Ayarlar || {};
                        await applyBlockedPermissions(channel, _set);
                        await applyLocaBannedPermissions(channel, userLoca);

                        // Log mesajı gönder
                        await sendLocaLog(interaction.guild, new genEmbed()
                            .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                            .setDescription(`**${channel.name}** locasının tüm izinleri temizledi ve sadece ${interaction.user} erişim verdi.`)
                            .setColor("Orange")
                            .setTimestamp()
                        );
                        return interaction.editReply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Tüm izinler temizlendi and sadece sana erişim verildi!` });
                    }
                    case 'dystari_check': {
                        const userBalance = await client.Economy.viewBalance(interaction.user.id, 1);
                        return interaction.reply({ content: `${interaction.guild.emojiGöster("altn")} Bakiyeniz: **${userBalance}** coin`, flags: MessageFlags.Ephemeral });
                    }
                    case 'coin_table': {
                        // MongoDB'den görev bilgilerini al
                        const loca = await LOCAS.findOne({ _id: interaction.user.id });
                        const tasks = loca?.tasksProgress || {
                            joinTimestamp: null,
                            isInChannel: false,
                            hourTaskCompleted: false,
                            dayTaskCompleted: false,
                            task2RewardGiven: false,
                            rewardClaimedTask1: false,
                            rewardClaimedTask2: false,
                            rewardClaimedTask3: false,
                            invited: []
                        };

                        // Eğer kullanıcı loca'da değilse elapsedSeconds sıfır olarak hesaplanır.
                        const elapsedSeconds = tasks.isInChannel && tasks.joinTimestamp
                            ? Math.floor((Date.now() - tasks.joinTimestamp) / 1000)
                            : 0;

                        // ${message.guild.emojiGöster(emojiler.Stat)} Görev 1progress hesaplama
                        const task1Progress = tasks.isInChannel ? Math.min(elapsedSeconds / 3600, 1) : 0;
                        const task1Bar = generateCustomProgressBar(task1Progress, interaction.guild);
                        const task1Status = tasks.hourTaskCompleted
                            ? `Tamamlandı ${interaction.guild.emojiGöster(emojiler.Onay)}`
                            : `Devam ediyor (${Math.floor(elapsedSeconds / 60)} dakika, 1 saat tamamlandığında ödül verilecek)`;

                        // wortex_resp  Görev 2 progress hesaplama
                        const invitedCount = tasks.invited ? tasks.invited.length : 0;
                        const task2Progress = Math.min(invitedCount / 3, 1);
                        const task2Bar = generateCustomProgressBar(task2Progress, interaction.guild);
                        const task2Status = tasks.task2RewardGiven
                            ? `Tamamlandı ${interaction.guild.emojiGöster(emojiler.Onay)}`
                            : `Devam ediyor (${invitedCount} kişi, 3 kişi gerekli)`;

                        // ${message.guild.emojiGöster(emojiler.Stat)}  Görev 3 progress hesaplama
                        const task3Progress = tasks.isInChannel ? Math.min(elapsedSeconds / 86400, 1) : 0;
                        const task3Bar = generateCustomProgressBar(task3Progress, interaction.guild);
                        const task3Status = tasks.dayTaskCompleted
                            ? `Tamamlandı ${interaction.guild.emojiGöster(emojiler.Onay)}`
                            : "Devam ediyor (1 gün tamamlandığında ve en az 2 üye varsa süresi uzatılacak)";

                        let replyMsg = "**Görev Bilgileri:**\n\n";
                        replyMsg += `**${interaction.guild.emojiGöster("wortex_stat")} Görev 1:** Loca'da 1 saat kal → 1000 coin ödül\nDurum: ${task1Status}\n${task1Bar}\n\n`;
                        replyMsg += `**${interaction.guild.emojiGöster("wortex_resp")}  Görev 2:** Loca'ya 3 farklı üye katılımı → 5000 coin ödül\nDurum: ${task2Status}\n${task2Bar}\n\n`;
                        replyMsg += `**${interaction.guild.emojiGöster("wortex_stat")}  Görev 3:** Loca'da 1 gün kalma (en az 2 üye ile) → Loca süresi 3 gün uzatılır\nDurum:${task3Status}\n${task3Bar}\n`;

                        // Görev ödülünü al butonlarını ekle
                        const claimRow = generateClaimButtons(tasks, interaction.guild);

                        if (claimRow) {
                            return interaction.reply({ content: replyMsg, components: [claimRow], flags: MessageFlags.Ephemeral });
                        } else {
                            return interaction.reply({ content: replyMsg, flags: MessageFlags.Ephemeral });
                        }
                    }


                    case 'remove_loca': {
                        const confirmRow = new ActionRowBuilder().addComponents(
                            new ButtonBuilder()
                                .setCustomId("confirm_remove_loca")
                                .setLabel("Evet, kaldır")
                                .setEmoji("Block")
                                .setStyle(ButtonStyle.Danger),
                            new ButtonBuilder()
                                .setCustomId("cancel_remove_loca")
                                .setLabel("Yok, vazgeçtim")
                                .setEmoji("Blue")
                                .setStyle(ButtonStyle.Secondary)
                        );
                        return interaction.reply({ content: "Locanızı kaldırmak istediğinize emin misiniz?", components: [confirmRow], flags: MessageFlags.Ephemeral });
                    }
                    case 'transfer_loca': {
                        const transferMenu = new ActionRowBuilder().addComponents(
                            new UserSelectMenuBuilder().setCustomId(`loca_transfer:${channel.id}`).setPlaceholder('Loca sahipliğini devretmek istediğiniz kişiyi seçin')
                        );
                        return interaction.reply({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Loca sahipliğini devretmek istediğiniz kişiyi seçin:`, components: [transferMenu], flags: MessageFlags.Ephemeral });
                    }
                }
            }
            // SELECT MENU ETKİLEŞİMLERİ
            else if (interaction.isStringSelectMenu()) {
                const cid = interaction.customId;
                // Loca seçici (multi-loca picker)
                if (cid === 'loca_pick') {
                    const value = interaction.values[0];
                    const colonIdx = value.indexOf(':');
                    const action = value.substring(0, colonIdx);
                    const channelId = value.substring(colonIdx + 1);
                    const loca = await LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !(loca.managers || []).includes(interaction.user.id) && !isBotOwner(interaction.user.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu locaya erişiminiz yok.`, components: [] });
                    }
                    let channel = interaction.guild.channels.cache.get(channelId);
                    if (!channel) channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
                    if (!channel) {
                        if (loca.roleId) { const r = interaction.guild.roles.cache.get(loca.roleId); if (r) await r.delete().catch(() => { }); }
                        await LOCAS.findByIdAndDelete(loca._id);
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kanal bulunamadı, kayıt otomatik silindi.`, components: [] });
                    }
                    return executeLocaAction(interaction, action, loca, channel, true);
                }
                // Üye çıkarma menüsü
                if (cid.startsWith('loca_mrem:')) {
                    const channelId = cid.split(':')[1];
                    const loca = await LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !(loca.managers || []).includes(interaction.user.id) && !isBotOwner(interaction.user.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Erişim reddedildi.`, components: [] });
                    }
                    let channel = interaction.guild.channels.cache.get(channelId);
                    if (!channel) channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
                    if (!channel) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kanal bulunamadı.`, components: [] });
                    const memberToRemove = interaction.guild.members.cache.get(interaction.values[0]) || await interaction.guild.members.fetch(interaction.values[0]).catch(() => null);
                    if (!memberToRemove) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Üye bulunamadı.`, components: [] });
                    // Loca rolünü kaldır
                    if (loca.roleId) {
                        await memberToRemove.roles.remove(loca.roleId).catch(() => { });
                    }
                    if (memberToRemove.voice?.channel?.id === channel.id) memberToRemove.voice.disconnect().catch(() => { });
                    if (!(loca.banned || []).includes(memberToRemove.id)) {
                        await LOCAS.updateOne({ _id: loca._id }, { $addToSet: { banned: memberToRemove.id } });
                    }
                    await setLocaMemberDenied(channel, memberToRemove.id);
                    await sendLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${memberToRemove.user.tag}** üyesi **${channel.name}** locasından çıkarıldı.`).setColor("Red").setTimestamp());
                    return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  ${memberToRemove.user.tag} adlı üye başarıyla locadan çıkarıldı!`, components: [] });
                }
                // Yönetici çıkarma menüsü
                if (cid.startsWith('loca_yrem:')) {
                    const channelId = cid.split(':')[1];
                    const loca = await LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !isBotOwner(interaction.user.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Sadece loca sahibi yönetici çıkarabilir.`, components: [] });
                    }
                    const managerId = interaction.values[0];
                    await LOCAS.updateOne({ _id: loca._id }, { $pull: { managers: managerId } });
                    // Loca rolünü kaldır
                    if (loca.roleId) {
                        const mgrMember = interaction.guild.members.cache.get(managerId) || await interaction.guild.members.fetch(managerId).catch(() => null);
                        if (mgrMember) await mgrMember.roles.remove(loca.roleId).catch(() => { });
                    }
                    const member = interaction.guild.members.cache.get(managerId);
                    await sendLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${member ? member.user.tag : managerId}** adlı üye **${interaction.guild.channels.cache.get(channelId)?.name || 'loca'}** locasından yönetici olarak çıkarıldı.`).setColor("Red").setTimestamp());
                    return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Yönetici başarıyla çıkarıldı!`, components: [] });
                }
                // Loca oluşturma/süre uzatma (mevcut)
                if (cid === 'loca_selection') {
                    guildSettings = await GUILD_SETTINGS.findOne({ guildID: interaction.guild.id });
                    if (guildSettings?.Ayarlar?.ucretliloca) {
                        return interaction.reply({ content: "Ücretli loca modu aktif olduğu için buradan işlem yapılamaz.", flags: MessageFlags.Ephemeral });
                    }
                    const existingLoca = await LOCAS.findOne({ _id: interaction.user.id, guildID: interaction.guild.id });
                    if (existingLoca && existingLoca.channelId) {
                        let channel = interaction.guild.channels.cache.get(existingLoca.channelId);
                        if (!channel) {
                            channel = await interaction.guild.channels.fetch(existingLoca.channelId).catch(() => null);
                        }

                        if (!channel) {
                            await LOCAS.findByIdAndDelete(interaction.user.id);
                        } else {
                            const currentExpiration = moment(existingLoca.expirationTime);
                            const selection = interaction.values[0];
                            let duration, cost;
                            if (selection === "1w") { duration = moment.duration(1, "weeks"); cost = 3000000; }
                            else if (selection === "2w") { duration = moment.duration(2, "weeks"); cost = 5000000; }
                            else if (selection === "1m") { duration = moment.duration(1, "months"); cost = 10000000; }

                            const userBalance = await client.Economy.viewBalance(interaction.user.id, 1);
                            if (userBalance < cost) {
                                return interaction.reply({
                                    content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Yeterli bakiyeniz yok! Süre uzatmak için **${cost}** coin gerekiyor.`,
                                    flags: MessageFlags.Ephemeral
                                });
                            }

                            await client.Economy.updateBalance(interaction.user.id, cost, "remove", 1);
                            const newExpirationTime = currentExpiration.add(duration);
                            await LOCAS.updateOne(
                                { _id: interaction.user.id },
                                { $set: { expirationTime: newExpirationTime.toDate() } }
                            );

                            // Log mesajı gönder (loca süresi uzatıldı)
                            await sendLocaLog(interaction.guild, new genEmbed()
                                .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                                .setDescription(`**${channel.name}** locasının süresi **${duration.humanize()}** kadar uzatıldı.\nYeni bitiş süresi: <t:${newExpirationTime.unix()}:R>\nMaliyet: **${cost}** coin`)
                                .setColor("Blue")
                                .setTimestamp()
                            );

                            try {
                                const dmEmbed = new genEmbed()
                                    .setTitle("Loca Süresi Uzatıldı!")
                                    .setImage("https://i.imgur.com/yHoYHkl.png")
                                    .setDescription(`${interaction.guild.emojiGöster("unlam")} **${channel.name}** locanızın süresi uzatıldı.\nYeni bitiş süresi: <t:${newExpirationTime.unix()}:R>${interaction.guild.emojiGöster("wortex_stat")}`);
                                await interaction.user.send({ embeds: [dmEmbed] });
                            } catch (err) {
                                console.error("DM gönderilemedi:", err);
                            }

                            return interaction.reply({
                                content: `${interaction.guild.emojiGöster(emojiler.Onay)}  **${channel.name}** adlı locanızın süresi **${duration.humanize()}** kadar uzatıldı! Yeni bitiş süresi: <t:${newExpirationTime.unix()}:R>`,
                                flags: MessageFlags.Ephemeral,
                            });
                        }
                    }
                    const selection = interaction.values[0];
                    let cost;
                    if (selection === "1w") { cost = 3000000; }
                    else if (selection === "2w") { cost = 5000000; }
                    else if (selection === "1m") { cost = 10000000; }
                    const userBalance = await client.Economy.viewBalance(interaction.user.id, 1);
                    if (userBalance < cost) {
                        return interaction.reply({
                            content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Yeterli bakiyeniz yok! Bu işlem için **${cost}** coin gerekiyor.`,
                            flags: MessageFlags.Ephemeral
                        });
                    }
                    // Loca ismi ve rol ismi soran modal göster
                    const createModal = new ModalBuilder()
                        .setCustomId(`locaCreateModal:${selection}`)
                        .setTitle('Loca Oluşturma')
                        .addComponents(
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder()
                                    .setCustomId('locaName')
                                    .setLabel('Loca İsmi')
                                    .setStyle(TextInputStyle.Short)
                                    .setPlaceholder('Örn: Kralın Locası')
                                    .setMinLength(2)
                                    .setMaxLength(32)
                                    .setRequired(true)
                            ),
                            new ActionRowBuilder().addComponents(
                                new TextInputBuilder()
                                    .setCustomId('roleName')
                                    .setLabel('Loca Rolü İsmi')
                                    .setStyle(TextInputStyle.Short)
                                    .setPlaceholder('Örn: Kral Loca Üyesi')
                                    .setMinLength(2)
                                    .setMaxLength(32)
                                    .setRequired(true)
                            )
                        );
                    return interaction.showModal(createModal);
                } // loca_selection sonu
            }
            // KULLANICI SELECT MENU ETKİLEŞİMLERİ
            else if (interaction.isUserSelectMenu && interaction.isUserSelectMenu()) {
                // Üye ekleme
                if (interaction.customId.startsWith('loca_madd:')) {
                    const channelId = interaction.customId.split(':')[1];
                    const loca = await LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !(loca.managers || []).includes(interaction.user.id) && !isBotOwner(interaction.user.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Erişim reddedildi.`, components: [] });
                    }
                    let channel = interaction.guild.channels.cache.get(channelId);
                    if (!channel) channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
                    if (!channel) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kanal bulunamadı.`, components: [] });
                    const memberToAdd = interaction.members?.first() || interaction.guild.members.cache.get(interaction.values[0]) || await interaction.guild.members.fetch(interaction.values[0]).catch(() => null);
                    if (!memberToAdd) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Üye bulunamadı.`, components: [] });
                    // Engelli rol kontrolü
                    const gSettings = await GUILD_SETTINGS.findOne({ guildID: interaction.guild.id });
                    const _s = gSettings?.Ayarlar || {};
                    const blockedRoles = [_s.jailRolü, _s.underworldRolü, _s.şüpheliRolü, ...(_s.kayıtsızRolleri || [])].filter(Boolean);
                    if (memberToAdd.roles?.cache?.some(role => blockedRoles.includes(role.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Cezalı/Kayıtsız olan birini locaya ekleyemezsiniz.`, components: [] });
                    }
                    // Banned listesindeyse çıkar
                    if (loca.banned && loca.banned.includes(memberToAdd.id)) {
                        await LOCAS.updateOne({ _id: loca._id }, { $pull: { banned: memberToAdd.id } });
                    }
                    // Loca rolünü ver
                    if (loca.roleId) {
                        await memberToAdd.roles.add(loca.roleId).catch(() => { });
                    } else {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu locanın rolü bulunamadı.`, components: [] });
                    }
                    await setLocaMemberAllowed(channel, memberToAdd.id);
                    await sendLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${memberToAdd.user?.tag || memberToAdd.id}** üyesi **${channel.name}** locasına eklendi.`).setColor("Green").setTimestamp());
                    return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  ${memberToAdd.user?.tag || memberToAdd.id} adlı üye başarıyla locaya eklendi!`, components: [] });
                }
                // Loca transfer — kullanıcı seçimi
                if (interaction.customId.startsWith('loca_transfer:')) {
                    const channelId = interaction.customId.split(':')[1];
                    const loca = await LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !isBotOwner(interaction.user.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Sadece loca sahibi transfer yapabilir.`, components: [] });
                    }
                    const targetId = interaction.values[0];
                    if (targetId === interaction.user.id) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kendinize transfer yapamazsınız!`, components: [] });
                    }
                    const targetMember = interaction.guild.members.cache.get(targetId) || await interaction.guild.members.fetch(targetId).catch(() => null);
                    if (!targetMember) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Üye bulunamadı.`, components: [] });
                    if (targetMember.user.bot) return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bot'lara loca transfer edilemez.`, components: [] });

                    const confirmRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId(`confirm_transfer_loca:${channelId}`)
                            .setLabel("Evet, devret")
                            .setStyle(ButtonStyle.Danger),
                        new ButtonBuilder()
                            .setCustomId(`cancel_transfer_loca:${channelId}`)
                            .setLabel("Vazgeç")
                            .setStyle(ButtonStyle.Secondary)
                    );
                    return interaction.update({ content: `Loca sahipliğini <@${targetId}> (${targetMember.user.tag}) adlı kişiye devretmek istediğinize emin misiniz?\n\n**Bu işlem geri alınamaz!**`, components: [confirmRow] });
                }
                // Yönetici ekleme
                if (interaction.customId.startsWith('loca_yadd:')) {
                    const channelId = interaction.customId.split(':')[1];
                    const loca = await LOCAS.findOne({ channelId, guildID: interaction.guild.id });
                    if (!loca || (loca._id !== interaction.user.id && !isBotOwner(interaction.user.id))) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Sadece loca sahibi yönetici ekleyebilir.`, components: [] });
                    }
                    const newManagerId = interaction.values[0];
                    if (newManagerId === loca._id) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Kendinizi yönetici olarak ekleyemezsiniz, zaten loca sahibisiniz.`, components: [] });
                    }
                    if ((loca.managers || []).includes(newManagerId)) {
                        return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Iptal)}  Bu üye zaten yönetici.`, components: [] });
                    }
                    await LOCAS.updateOne({ _id: loca._id }, { $addToSet: { managers: newManagerId } });
                    let channel = interaction.guild.channels.cache.get(channelId);
                    if (!channel) channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
                    // Yöneticiye loca rolünü ver
                    if (loca.roleId) {
                        const managerMember = interaction.guild.members.cache.get(newManagerId) || await interaction.guild.members.fetch(newManagerId).catch(() => null);
                        if (managerMember) await managerMember.roles.add(loca.roleId).catch(() => { });
                    }
                    const member = interaction.guild.members.cache.get(newManagerId);
                    await sendLocaLog(interaction.guild, new genEmbed()
                        .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL({}) })
                        .setDescription(`**${member ? member.user.tag : newManagerId}** adlı üye **${channel?.name || 'loca'}** locasına yönetici olarak eklendi.`).setColor("Green").setTimestamp());
                    return interaction.update({ content: `${interaction.guild.emojiGöster(emojiler.Onay)}  Yönetici başarıyla eklendi!`, components: [] });
                }
            }
        });
    },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     * @returns {Promise<void>}
     */
    onRequest: async function (client, message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return message.reply({
                content: `${message.guild.emojiGöster(emojiler.Iptal)}  Bu komutu kullanmak için \`Yönetici\` yetkisine sahip olmanız gerekir.`,
            }).then(x => setTimeout(() => x.delete(), 5000));
        }

        const guildSettings = await GUILD_SETTINGS.findOne({ guildID: message.guild.id });
        const serverName = guildSettings?.Ayarlar?.serverName || message.guild.name;
        const ucretliloca = guildSettings?.Ayarlar?.ucretliloca || false;

        const locaContent = `${message.guild.emojiGöster(emojiler.Onay)} Selam! ${!ucretliloca ? "Aşağıdaki menüyü kullanarak **Loca** oluşturabilir,\nayrıca alt taraftaki butonlar ile locanızı istediğiniz gibi **özelleştirebilirsiniz**." : "Butonları kullanarak locanızı istediğiniz gibi **özelleştirebilirsiniz**."}

${message.guild.emojiGöster("wortex_resp")} Loca oluşturduktan sonra:
${message.guild.emojiGöster("wortexturuncu")}**Loca Limiti Ayarla**: Kanal kullanıcı limitini belirler.
${message.guild.emojiGöster("wortexturuncu")}**Loca İsim Ayarla**: Ses kanalının adını değiştirir.
${message.guild.emojiGöster("wortexturuncu")}**Kullanıcı Ekle** / **Kullanıcı Çıkar**: İstediğiniz kişileri ekler/çıkarır.
${message.guild.emojiGöster("wortexturuncu")}**Odayı Kilitle/Odayı Herkese Aç**: Kanala erişimi kapatır/açar.
${message.guild.emojiGöster("wortexturuncu")}**Oda Bilgisi**: Loca hakkında hızlı bilgi verir.
${message.guild.emojiGöster("wortexturuncu")}**Oda İzin Temizle**: Kanalın tüm izinlerini sıfırlar (dikkatli kullanın).
${message.guild.emojiGöster("wortexturuncu")}**Dystari Kontrol Et** / **Loca Görevleri**: Loca Görevleriniz.
${message.guild.emojiGöster("wortexturuncu")}**Yönetici Ekle** / **Yönetici Çıkar**: Locanıza yönetici ekleyip çıkarabilirsiniz.
${message.guild.emojiGöster("wortexturuncu")}**Loca Transfer**: Loca sahipliğini başka birine devretmek için.
${message.guild.emojiGöster("wortexturuncu")}**Loca Kaldır**: Oluşturduğunuz locayı kaldırmak için.`;

        const buildSelectOption = (label, value, description, emojiInput) => {
            const emoji = message.guild.emojiGöster(emojiInput);
            const option = { label, value, description };
            // Sadece valid emoji bulunursa ekle
            if (emoji && typeof emoji !== 'string') {
                option.emoji = emoji;
            }
            return option;
        };

        const selectionRow = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId("loca_selection")
                .setPlaceholder("Lütfen loca süresini seçin")
                .addOptions([
                    buildSelectOption("1 Hafta", "1w", "3,000,000 coin", "SafeMember"),
                    buildSelectOption("2 Hafta", "2w", "5,000,000 coin", "SafeMember"),
                    buildSelectOption("1 Ay", "1m", "10,000,000 coin", "SafeMember"),
                ])
        );

        // 2) Buton satırları
        const buildButton = (customId, label, emojiInput, style) => {
            const button = new ButtonBuilder().setCustomId(customId).setLabel(label).setStyle(style);
            const emoji = message.guild.emojiGöster(emojiInput);
            if (emoji && typeof emoji !== 'string') {
                button.setEmoji(emoji);
            }
            return button;
        };

        const row1 = new ActionRowBuilder().addComponents(
            buildButton('toggle_lock', 'Odayı Kilitle/Herkese Aç', "Members", ButtonStyle.Secondary),
            buildButton('loca_limit', 'Loca Limiti Ayarla', "Details", ButtonStyle.Secondary),
            buildButton('clear_perms', 'Oda İzin Temizle', "ayarlar", ButtonStyle.Secondary),
            buildButton('loca_name', 'Loca İsim Ayarla', "Channel", ButtonStyle.Secondary),
            buildButton('role_name', 'Rol İsim Ayarla', "Channel", ButtonStyle.Secondary)
        );
        const row2 = new ActionRowBuilder().addComponents(
            buildButton('remove_member', 'Kullanıcı Çıkar', "UnsafeMember", ButtonStyle.Success),
            buildButton('add_member', 'Kullanıcı Ekle', "uye", ButtonStyle.Success),
            buildButton('room_info', 'Oda Bilgisi', "wortex", ButtonStyle.Success)
        );
        const row4 = new ActionRowBuilder().addComponents(
            buildButton('add_manager', 'Yönetici Ekle', "uye", ButtonStyle.Primary),
            buildButton('remove_manager', 'Yönetici Çıkar', "UnsafeMember", ButtonStyle.Primary),
            buildButton('transfer_loca', 'Loca Transfer', "uye", ButtonStyle.Primary)
        );
        const row3 = new ActionRowBuilder().addComponents(
            buildButton('dystari_check', 'Dystari Kontrol Et', "tagged", ButtonStyle.Danger),
            buildButton('coin_table', 'Loca Görevleri', "tagged", ButtonStyle.Danger),
            buildButton('remove_loca', 'Loca Kaldır', "Block", ButtonStyle.Danger)
        );

        // Components V2 formatında içerik
        const locaSection = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## 🏰 Loca Oluşturma Sistemi\n\n${locaContent}`)
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: {
                        url: message.guild.iconURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                    }
                })
            );

        const container = new ContainerBuilder()
            .addSectionComponents(locaSection)
            .addSeparatorComponents(
                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
            );

        if (!ucretliloca) {
            container.addActionRowComponents(selectionRow)
                .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                );
        }

        container.addActionRowComponents(row1)
            .addActionRowComponents(row2)
            .addActionRowComponents(row4)
            .addActionRowComponents(row3);

        const locaComponents = [container];

        await message.channel.send({
            components: locaComponents,
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    },
};

// Cezalı ve yetkisiz rollerin izinlerini kanala uygular
async function applyBlockedPermissions(channel, _set) {
    const denies = {
        ViewChannel: false,
        Connect: false
    };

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
    await channel.permissionOverwrites.edit(memberId, {
        ViewChannel: false,
        Connect: false
    }).catch(() => { });
}

async function setLocaMemberAllowed(channel, memberId) {
    if (!channel || !memberId) return;
    await channel.permissionOverwrites.edit(memberId, {
        ViewChannel: true,
        Connect: true,
        Speak: true,
        Stream: true
    }).catch(() => { });
}

async function applyLocaBannedPermissions(channel, loca) {
    if (!channel || !loca || !Array.isArray(loca.banned) || loca.banned.length === 0) return;
    for (const bannedId of loca.banned) {
        await setLocaMemberDenied(channel, bannedId);
    }
}

//------------------------------------------------
//              LOCA VERİ KAYIT FONKSİYONLARI
//------------------------------------------------
// Artık MongoDB kullanılıyor, JSON fonksiyonları kaldırıldı

// Log mesajı gönderme fonksiyonu
async function sendLocaLog(guild, embed) {
    try {
        const logChannel = guild.kanalBul("loca-log");
        if (logChannel) {
            await logChannel.send({ embeds: [embed] }).catch(() => { });
        }
    } catch (err) {
        console.error("Loca-log mesajı gönderilemedi:", err);
    }
}

async function checkLocas(client) {
    // 1) Süresi dolmuş locaları temizle
    const expiredLocas = await LOCAS.find({ expirationTime: { $lt: new Date() } });
    for (const loca of expiredLocas) {
        const guild = client.guilds.cache.get(loca.guildID);
        if (guild) {
            let channel = guild.channels.cache.get(loca.channelId);
            if (!channel) {
                channel = await guild.channels.fetch(loca.channelId).catch(() => null);
            }
            if (channel) {
                const channelName = channel.name;
                await channel.delete().catch(err => console.error("Kanal silinemedi:", err));
                await sendLocaLog(guild, new genEmbed()
                    .setDescription(`**${channelName}** adlı ses kanalı süresi dolduğu için otomatik olarak silindi.`)
                    .setColor("Red")
                    .setTimestamp()
                ).catch(() => { });
            }
            if (loca.roleId) {
                const locaRole = guild.roles.cache.get(loca.roleId);
                if (locaRole) await locaRole.delete().catch(() => { });
            }
            await LOCAS.findByIdAndDelete(loca._id);
        }
    }

    // 2) Kanalı silinmiş ama süresi dolmamış locaları temizle
    const allLocas = await LOCAS.find({ expirationTime: { $gte: new Date() } });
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
            await LOCAS.findByIdAndDelete(loca._id);
            await sendLocaLog(guild, new genEmbed()
                .setDescription(`Bir loca kanalı silindiği için kayıt otomatik olarak temizlendi. (Sahip: <@${loca._id}>)`)
                .setColor("Red")
                .setTimestamp()
            ).catch(() => { });
        }
    }
}

// (Görev takip dinleyicileri ve timer'lar onLoad içine taşındı)

// 3. Yardımcı Fonksiyon: İlerleme çubuğu oluşturur (_emojis.json'dan emojiler kullanılıyor).
function generateCustomProgressBar(progress, guild) {
    const emojiler = global.emojiler || {};
    const totalMiddle = 10;
    const emptyStart = guild.emojiGöster(emojiler.Terfi?.başlangıçBar) || "";
    const emptyMiddle = guild.emojiGöster(emojiler.Terfi?.boşBar) || "";
    const emptyEnd = guild.emojiGöster(emojiler.Terfi?.boşBitişBar) || "";
    const filledStart = guild.emojiGöster(emojiler.Terfi?.başlamaBar) || "";
    const filledMiddle = guild.emojiGöster(emojiler.Terfi?.doluBar) || "";
    const filledEnd = guild.emojiGöster(emojiler.Terfi?.doluBitişBar) || "";

    if (progress <= 0) {
        return emptyStart + emptyMiddle.repeat(totalMiddle) + emptyEnd;
    } else if (progress >= 1) {
        return filledStart + filledMiddle.repeat(totalMiddle) + filledEnd;
    } else {
        const filledCount = Math.floor(progress * totalMiddle);
        const emptyCount = totalMiddle - filledCount;
        return filledStart + filledMiddle.repeat(filledCount) + emptyMiddle.repeat(emptyCount) + emptyEnd;
    }
}

// 4. Yeni Fonksiyon: Görev ödülünü al butonlarını oluşturur.
function generateClaimButtons(tasks, guild) {
    const { rewardClaimedTask1, rewardClaimedTask2, rewardClaimedTask3, hourTaskCompleted, task2RewardGiven, dayTaskCompleted } = tasks;
    const buttons = [];
    if (hourTaskCompleted && !rewardClaimedTask1) {
        buttons.push(new ButtonBuilder().setCustomId('claim_task1').setLabel("Görev 1 Ödülünü Al").setEmoji("wortex_stat").setStyle(ButtonStyle.Primary));
    }
    if (task2RewardGiven && !rewardClaimedTask2) {
        buttons.push(new ButtonBuilder().setCustomId('claim_task2').setLabel("Görev 2 Ödülünü Al").setEmoji("wortex_resp").setStyle(ButtonStyle.Primary));
    }
    if (dayTaskCompleted && !rewardClaimedTask3) {
        buttons.push(new ButtonBuilder().setCustomId('claim_task3').setLabel("Görev 3 Ödülünü Al").setEmoji("wortex_stat").setStyle(ButtonStyle.Primary));
    }
    if (buttons.length > 0) {
        return new ActionRowBuilder().addComponents(buttons);
    } else return null;
}
