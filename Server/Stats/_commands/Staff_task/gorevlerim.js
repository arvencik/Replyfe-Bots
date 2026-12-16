const {
    Client,
    Message,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    ThumbnailBuilder,
    SectionBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
    MediaGalleryBuilder,

    MediaGalleryItemBuilder,
    PermissionsBitField,
    StringSelectMenuBuilder
} = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats')
const InviteData = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Upstaffs = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const Tasks = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Tasks');
const TaskSelectors = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.TaskSelectors');
const emojiler = require("../../../../Global/Settings/_emojis.json");
const GuildSettings = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const moment = require('moment');
require('moment-duration-format');
require('moment-timezone');

function arvenSaatYap(date) {
    return moment.duration(date).format('H');
}

function formatSesSüresi(ms) {
    const d = moment.duration(Math.max(0, ms));
    const saat = Math.floor(d.asHours());
    const dakika = d.minutes();
    if (dakika === 0) return `${saat} Saat`;
    return `${saat} Saat ${dakika} Dakika`;
}

function progressBar(value, maxValue, size, veri, renk) {
    if (!renk || typeof value !== 'number' || typeof maxValue !== 'number' || typeof size !== 'number') {
        return "";
    }
    const safeMaxValue = maxValue > 0 ? maxValue : 1;
    const progressRatio = Math.max(0, Math.min(1, value / safeMaxValue));
    const progress = Math.round(size * progressRatio);
    const emptyProgress = Math.max(0, size - progress);

    const başlangıçBar = String(renk.başlangıçBar || "");
    const başlamaBar = String(renk.başlamaBar || "");
    const doluBar = renk.doluBar || "";
    const boşBar = renk.boşBar || "";
    const doluBitişBar = String(renk.doluBitişBar || "");
    const boşBitişBar = String(renk.boşBitişBar || "");

    const progressStart = (veri > 0 || progress > 0) ? başlamaBar : başlangıçBar;

    let progressText = "";
    if (typeof doluBar.repeat === 'function') progressText = doluBar.repeat(progress);
    else progressText = String(doluBar).repeat(progress);

    let emptyProgressText = "";
    if (typeof boşBar.repeat === 'function') emptyProgressText = boşBar.repeat(emptyProgress);
    else emptyProgressText = String(boşBar).repeat(emptyProgress);

    const endBar = (emptyProgress === 0 && progress > 0) ? doluBitişBar : boşBitişBar;

    return progressStart + progressText + emptyProgressText + endBar;
};
async function getTaskDetails(userTask, staffData, message, targetUser) {
    let progressValue = 0;
    let progressMax = 1;
    let taskTitleText = "Bilinmiyor";
    let taskDescription = "";
    let taskType = "Bilinmiyor";

    if (!userTask || !staffData) {
        return { progressValue: 0, progressMax: 1, taskDescription: "Görev bilgisi bulunamadı", taskType: "Bilinmiyor", percentage: 0, progressDisplay: null };
    }

    const startingStats = userTask.StartingStats && typeof userTask.StartingStats === 'object' ? userTask.StartingStats : {};
    let progressDisplay = null;

    if (userTask.Register && userTask.Register > 0) {
        const currentUserData = await Users.findOne({ _id: targetUser.id });
        const currentRegisterCount = (currentUserData && currentUserData.Records) ? Object.keys(currentUserData.Records).length : 0;
        const startValue = Number(startingStats.register) || 0;
        progressValue = Math.max(0, currentRegisterCount - startValue);

        progressMax = userTask.Register || 1;
        taskTitleText = "Kayıt Görevi";
        taskDescription = `\` Kayıt     :\` ${progressValue}/${progressMax} Adet`;
        taskType = "Kayıt";
    } else if (userTask.Invite && userTask.Invite > 0) {
        const currentInvites = await InviteData.findOne({ userID: targetUser.id }) || { total: 0 };
        const currentTotal = Number(currentInvites.total) || 0;
        const startValue = Number(startingStats.invite) || 0;
        progressValue = Math.max(0, currentTotal - startValue);

        progressMax = userTask.Invite || 1;
        taskTitleText = "Davet Görevi";
        taskDescription = `\` Davet     :\` ${progressValue}/${progressMax} Adet`;
        taskType = "Davet";
    } else if ((userTask.publicVoice && userTask.publicVoice > 0) || (userTask.AllVoice && userTask.AllVoice > 0)) {
        const statsData = await Stats.findOne({ guildID: message.guild.id, userID: targetUser.id });
        const currentTotalVoice = statsData ? (Number(statsData.totalVoiceStats) || 0) : 0;
        const startValue = Number(startingStats.voice) || 0;
        const diffMs = Math.max(0, currentTotalVoice - startValue);
        const targetValue = userTask.publicVoice || userTask.AllVoice || 3600000;
        progressValue = diffMs / 3600000;
        progressMax = targetValue / 3600000 || 1;
        taskTitleText = "Ses Görevi";
        taskDescription = `\` Ses       :\` ${formatSesSüresi(diffMs)} / ${formatSesSüresi(targetValue)} Saat`;
        progressDisplay = `${formatSesSüresi(diffMs)} / ${formatSesSüresi(targetValue)}`;
        taskType = "Ses";
    } else if (userTask.countTasks && userTask.countTasks > 0) {
        const statsData = await Stats.findOne({ guildID: message.guild.id, userID: targetUser.id });
        const currentTotalChat = statsData ? (Number(statsData.totalChatStats) || 0) : 0;
        const startValue = Number(startingStats.message) || 0;
        progressValue = Math.max(0, currentTotalChat - startValue);

        progressMax = userTask.countTasks || 1;
        taskTitleText = "Mesaj Görevi";
        taskDescription = `\` Mesaj     :\` ${progressValue}/${progressMax} Adet`;
        taskType = "Mesaj";
    }

    if (progressMax <= 0) progressMax = 1;
    if (progressValue < 0) progressValue = 0;

    const percentage = Math.min(100, Math.max(0, Math.floor((progressValue / progressMax) * 100)));
    return { progressValue, progressMax, taskDescription, taskType, taskTitleText, percentage, progressDisplay };
}

function getBarEmojis(guild) {
    const terfiEmojis = emojiler.Terfi || {};
    return {
        id: "terfi_bar",
        başlamaBar: guild.emojiGöster(terfiEmojis.başlamaBar),
        doluBar: guild.emojiGöster(terfiEmojis.doluBar),
        doluBitişBar: guild.emojiGöster(terfiEmojis.doluBitişBar),
        boşBitişBar: guild.emojiGöster(terfiEmojis.boşBitişBar),
        boşBar: guild.emojiGöster(terfiEmojis.boşBar),
        başlangıçBar: guild.emojiGöster(terfiEmojis.başlangıçBar)
    };
}


const getEmoji = (guild, emoji) => {
    let res = guild.emojiGöster(emoji);
    if (!res || res === '#EmojiBulunamadı') return undefined;
    if (typeof res === 'object' && res.id) return { id: res.id, name: res.name, animated: !!res.animated };
    if (typeof res === 'string') {
        if (res.includes(":") || /^\d{17,20}$/.test(res)) return res;
        return undefined;
    }
    return undefined;
};

function buildTaskPanelContainer(guild) {
    const niceGifURL = 'https://cdn.discordapp.com/attachments/448816367198666753/1250151556548923392/nice.gif?';
    const guildIconURL = guild.iconURL({ extension: 'png', size: 256 }) || 'https://cdn.discordapp.com/embed/avatars/0.png';
    const container = new ContainerBuilder()
        .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(niceGifURL)))
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addSectionComponents(
            new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `# ${guild.emojiGöster(emojiler.kupaAltin)}  Görev Seçim Paneli\n` +
                        `Aşağıdaki butonları kullanarak kendinize uygun bir görev seçebilirsiniz.\n\n` +
                        `${guild.emojiGöster(emojiler.Görev.Mesaj)} **Mesaj Görevi:** Belirlenen miktarda mesaj gönderin.\n` +
                        `${guild.emojiGöster(emojiler.Görev.Ses)} **Ses Görevi:** Ses odalarında aktiflik gösterin.\n` +
                        `${guild.emojiGöster(emojiler.Görev.Yetkili)} **Davet Görevi:** Sunucuya yeni üyeler kazandırın.\n` +
                        `${guild.emojiGöster(emojiler.uye)} **Kayıt Görevi:** Yeni gelen üyelerin kaydını gerçekleştirin.\n\n` +
                        `*Göreviniz 7 gün boyunca geçerli kalacaktır.*`
                    )
                )
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(guildIconURL))
        )
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    const buttonRow = new ActionRowBuilder();
    [
        { id: "task_message", label: "Mesaj Görevi", emoji: emojiler.Görev.Mesaj },
        { id: "task_voice", label: "Ses Görevi", emoji: emojiler.Görev.Ses },
        { id: "task_invite", label: "Davet Görevi", emoji: emojiler.Görev.Yetkili },
        { id: "task_register", label: "Kayıt", emoji: emojiler.uye },
        { id: "task_info", label: "Bilgi", emoji: emojiler.Görev.OK }
    ].forEach(config => {
        const btn = new ButtonBuilder().setCustomId(config.id).setLabel(config.label).setStyle(ButtonStyle.Secondary);
        const em = getEmoji(guild, config.emoji);
        if (em) btn.setEmoji(typeof em === 'object' ? em.id : em);
        buttonRow.addComponents(btn);
    });
    container.addActionRowComponents(buttonRow);
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent('*Görevlerin ilerlemesi otomatik olarak takip edilir ve veritabanına gerçek zamanlı olarak yazılır.*')
    );
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(niceGifURL)));
    return container;
}

async function buildGorevlerimContainer(client, guild, targetUser, staffData, activeTasks, ayarlar, isSelf) {
    const fakeMessage = { guild };
    const barEmojis = getBarEmojis(guild);
    const container = new ContainerBuilder();
    const niceGifURL = 'https://cdn.discordapp.com/attachments/448816367198666753/1250151556548923392/nice.gif?';
    const user = targetUser.user || targetUser;
    const userAvatarURL = (typeof user.displayAvatarURL === 'function' ? user.displayAvatarURL({ size: 512, extension: 'png' }) : null) || 'https://cdn.discordapp.com/embed/avatars/0.png';
    const thumbnailUser = new ThumbnailBuilder().setURL(String(userAvatarURL));

    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(niceGifURL)));
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

    const weeklyTasks = staffData.WeeklyTasks || { completedTasks: [], totalCompleted: 0, weekStart: Date.now() };
    const remainingTasks = 2 - (weeklyTasks.totalCompleted || 0);
    const completedTasksText = (weeklyTasks.completedTasks && weeklyTasks.completedTasks.length > 0) ? weeklyTasks.completedTasks.join(", ") : "Henüz tamamlanan görev yok";
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `## ${guild.emojiGöster(emojiler.kupaAltin)} <@${targetUser.id}> Adlı Üyenin Haftalık Görev Durumu!\n\n` +
            `**Tamamlanan Görevler:** ${weeklyTasks.totalCompleted || 0}/2\n` +
            `**Kalan Görevler:** ${Math.max(0, remainingTasks)} Adet\n` +
            `**Bu Hafta Tamamlanan:** ${completedTasksText}`
        )
    );
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

    for (const userTask of activeTasks) {
        const taskDetails = await getTaskDetails(userTask, staffData, fakeMessage, targetUser);
        const isCompleted = userTask.Completed && Array.isArray(userTask.Completed) && userTask.Completed.includes(targetUser.id);
        const isExpired = userTask.Time && userTask.Time <= Date.now();
        let taskStatus = isCompleted ? " (Tamamlandı)" : (isExpired ? " (Süresi Dolmuş)" : "");
        const progressBarResult = progressBar(taskDetails.progressValue || 0, taskDetails.progressMax || 1, 5, taskDetails.progressValue || 0, barEmojis);
        const progressText = taskDetails.progressDisplay != null
            ? `**%${taskDetails.percentage}** ${progressBarResult} **${taskDetails.progressDisplay}**`
            : `**%${taskDetails.percentage}** ${progressBarResult} **${taskDetails.progressValue}/${taskDetails.progressMax}**`;
        let motivemesajiciktibirdeamk = ``;
        if (isCompleted == true) {
            motivemesajiciktibirdeamk = "*Tebrikler! Tüm görevleri tamamladın. Yeni görevler için hazır ol!*";
        }
        else {
            if (taskDetails.percentage < 45) motivemesajiciktibirdeamk = "Devam etmelisin!";
            else if (taskDetails.percentage < 75) motivemesajiciktibirdeamk = "Az kaldı, devam! ";
            else if (taskDetails.percentage < 90) motivemesajiciktibirdeamk = "Neredeyse bitti, son gayret!";
            else if (taskDetails.percentage < 100) motivemesajiciktibirdeamk = "Hemen hemen bitti, son bir gayret!";
        }
        const taskTime = userTask.Time ? `<t:${Math.floor(userTask.Time / 1000)}:R>` : "Süresiz";
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `## ${guild.emojiGöster(emojiler.Görev.OK)} **${taskDetails.taskTitleText}**\n` +
                `${guild.emojiGöster(emojiler.miniicon)} ${taskDetails.taskDescription}\n` +
                `${guild.emojiGöster(emojiler.miniicon)} \` İlerleme  :\` ${progressText}\n` +
                `${guild.emojiGöster(emojiler.miniicon)} \` Bitiş     :\` ${taskTime}\n` +
                `${guild.emojiGöster(emojiler.Arrow)} ${motivemesajiciktibirdeamk}`
            )
        );
    }

    let mevcutYetkiIsmi = "Bilinmiyor", sonrakiYetkiIsmi = "Bilinmiyor", mevcutYetkiNo = 0;
    const staffs = ayarlar._staffs || [];
    const currentRankNo = staffData ? (staffData.staffExNo || 0) : 0;
    const nextRankNo = staffData ? (staffData.staffNo || 0) : 0;

    const currentStaffConfig = staffs.find(x => x.No == currentRankNo) || staffs.find(x => targetUser.roles.cache.has(x.rol));
    const nextStaffConfig = staffs.find(x => x.No == nextRankNo) || (currentStaffConfig ? staffs.find(x => x.No == currentStaffConfig.No + 1) : null);

    if (currentStaffConfig) {
        mevcutYetkiIsmi = `<@&${currentStaffConfig.rol}>`;
        mevcutYetkiNo = currentStaffConfig.No;
    }

    if (nextStaffConfig) {
        sonrakiYetkiIsmi = `<@&${nextStaffConfig.rol}>`;
    } else if (currentStaffConfig && currentStaffConfig.No >= Math.max(...staffs.map(x => x.No))) {
        sonrakiYetkiIsmi = "Son Yetki";
    }

    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `## ${guild.emojiGöster(emojiler.Görev.OK)} **Yetkili Bilgisi:**\n` +
            `${guild.emojiGöster(emojiler.miniicon)} \` Şu anki Yetki :\` ${mevcutYetkiIsmi}\n` +
            `${guild.emojiGöster(emojiler.miniicon)} \` Yetki Sırası  :\` ${mevcutYetkiNo}. Rol\n` +
            `${guild.emojiGöster(emojiler.miniicon)} \` Sıradaki Yetki:\` ${sonrakiYetkiIsmi}\n` +
            `${guild.emojiGöster(emojiler.miniicon)} \` Rolde Kalma   :\` <t:${Math.floor(staffData.Rolde / 1000)}:R>\n` +
            `${guild.emojiGöster(emojiler.miniicon)} \` Yetkide Kalma :\` <t:${Math.floor(Date.parse(staffData.Baslama) / 1000)}:R>\n` +
            `${guild.emojiGöster(emojiler.miniicon)} \` Yetki Başlama :\` <t:${Math.floor(Date.parse(staffData.Baslama) / 1000)}:F>\n` +
            `${guild.emojiGöster(emojiler.Arrow)} Yükselme şartı: Haftalık 2 görev\n` +
            `${guild.emojiGöster(emojiler.Arrow)} Düşme şartı: Görevsiz 1 hafta`
        )
    );
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(isSelf ? '**Görev İşlemleri** - Aşağıdaki butonları kullanarak görevlerinizi yönetebilirsiniz.' : '*Kullanıcı görev durumu yukarıda görüntülenmektedir.*')
    );
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(niceGifURL)));

    if (isSelf) {
        const ownerId = targetUser.id;
        const buttonRow = new ActionRowBuilder();
        const emSec = getEmoji(guild, emojiler.Görev.Sandık);
        const emIptal = getEmoji(guild, emojiler.Iptal);
        const emYenile = getEmoji(guild, emojiler.Görev.OK);
        const btnSec = new ButtonBuilder().setCustomId(`gorev_sec_${ownerId}`).setLabel('Görev Seç').setStyle(ButtonStyle.Primary);
        if (emSec) btnSec.setEmoji(typeof emSec === 'object' ? emSec.id : emSec);
        const btnIptal = new ButtonBuilder().setCustomId(`gorev_iptal_${ownerId}`).setLabel('Görevi İptal Et').setStyle(ButtonStyle.Danger);
        if (emIptal) btnIptal.setEmoji(typeof emIptal === 'object' ? emIptal.id : emIptal);
        const btnYenile = new ButtonBuilder().setCustomId(`gorev_yenile_${ownerId}`).setLabel('Yenile').setStyle(ButtonStyle.Secondary);
        if (emYenile) btnYenile.setEmoji(typeof emYenile === 'object' ? emYenile.id : emYenile);
        const btnKapat = new ButtonBuilder().setCustomId(`gorev_kapat_${ownerId}`).setLabel('Kapat').setStyle(ButtonStyle.Secondary);
        const emKapat = getEmoji(guild, emojiler.Iptal);
        if (emKapat) btnKapat.setEmoji(typeof emKapat === 'object' ? emKapat.id : emKapat);
        buttonRow.addComponents(btnSec, btnIptal, btnYenile, btnKapat);
        container.addActionRowComponents(buttonRow);
    }
    return container;
}

module.exports = {
    Isim: "görevlerim",
    Komut: ["gorevlerim", "görevler", "g"],
    Kullanim: "görevlerim",
    Aciklama: "Mevcut görevlerinizi ve ilerlemenizi görüntüleyin.",
    Kategori: "stat",
    Extend: true,

    onLoad: function (client) {
        const interactionHandler = async (interaction) => {
            if (interaction.isButton()) {
                const { customId, user } = interaction;
                const guild = interaction.guild;
                if (!guild) return;
                if (interaction.replied || interaction.deferred) return;
                const action = customId.includes('_') ? customId.slice(0, customId.lastIndexOf('_')) : customId;
                const ownerId = customId.includes('_') ? customId.slice(customId.lastIndexOf('_') + 1) : '';
                if (!['gorev_sec', 'gorev_iptal', 'gorev_yenile', 'gorev_kapat'].includes(action)) return;
                if (ownerId && user.id !== ownerId) {
                    return interaction.reply({
                        content: 'Bu butonları sadece komutu kullanan kişi kullanabilir.',
                        flags: MessageFlags.Ephemeral,
                        allowedMentions: { parse: [] }
                    }).catch(() => { });
                }

                if (action === 'gorev_kapat') {
                    await interaction.deferUpdate();
                    await interaction.message.delete().catch(() => { });
                }

                if (action === 'gorev_sec') {
                    const panelContainer = buildTaskPanelContainer(guild);
                    await interaction.reply({
                        components: [panelContainer],
                        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
                        allowedMentions: { parse: [] }
                    });
                }

                if (action === 'gorev_iptal') {
                    const activeTasks = await Tasks.find({ Users: user.id, Active: true });
                    const iptalEmoji = guild.emojiGöster(emojiler.Iptal);
                    const onayEmoji = guild.emojiGöster(emojiler.Onay);

                    if (activeTasks.length === 0) {
                        return await interaction.reply({
                            content: `${iptalEmoji} İptal edilecek aktif bir göreviniz bulunmamaktadır.`,
                            flags: MessageFlags.Ephemeral,
                            allowedMentions: { parse: [] }
                        });
                    }

                    if (activeTasks.length === 1) {
                        const taskToCancel = activeTasks[0];
                        await Tasks.updateOne({ _id: taskToCancel._id }, { $set: { Active: false } });
                        await TaskSelectors.updateOne({ _id: user.id }, { $set: { activeTask: null, taskType: null } });
                        await interaction.reply({
                            content: `${onayEmoji} Aktif göreviniz başarıyla iptal edildi. Yeni bir görev seçebilirsiniz.`,
                            flags: MessageFlags.Ephemeral,
                            allowedMentions: { parse: [] }
                        });
                    } else {
                        const selectMenu = new StringSelectMenuBuilder()
                            .setCustomId('gorev_iptal_menu')
                            .setPlaceholder('İptal etmek istediğiniz görevi seçin...')
                            .addOptions(activeTasks.map(t => {
                                let type = "Görev";
                                if (t.countTasks) type = "Mesaj";
                                else if (t.publicVoice || t.AllVoice) type = "Ses";
                                else if (t.Invite) type = "Davet";
                                else if (t.Register) type = "Kayıt";
                                return { label: `${type} Görevi`, description: `Alınma Tarihi: ${new Date(t.Date).toLocaleDateString('tr-TR')}`, value: t._id.toString() };
                            }));
                        const row = new ActionRowBuilder().addComponents(selectMenu);
                        await interaction.reply({
                            content: `${iptalEmoji} Birden fazla aktif göreviniz var. Lütfen iptal etmek istediğiniz görevi seçin:`,
                            components: [row],
                            flags: MessageFlags.Ephemeral,
                            allowedMentions: { parse: [] }
                        });
                    }
                }

                if (action === 'gorev_yenile') {
                    await interaction.deferUpdate();
                    const member = interaction.member;
                    const guildSettings = await GuildSettings.findOne({ guildID: guild.id });
                    const ayarlar = guildSettings ? guildSettings.Ayarlar : {};
                    const staffData = await Upstaffs.findOne({ _id: user.id });
                    const activeTasks = await Tasks.find({ Users: user.id, Active: true });
                    const iptalEmoji = guild.emojiGöster(emojiler.Iptal);
                    const onayEmoji = guild.emojiGöster(emojiler.Onay);

                    if (!staffData || !activeTasks || activeTasks.length === 0) {
                        return interaction.editReply({
                            content: `${iptalEmoji} Güncellendi. Aktif göreviniz kalmadı.`,
                            components: [],
                            allowedMentions: { parse: [] }
                        }).catch(() => { });
                    }
                    const container = await buildGorevlerimContainer(client, guild, member, staffData, activeTasks, ayarlar, true);
                    await interaction.editReply({
                        content: null,
                        components: [container],
                        flags: MessageFlags.IsComponentsV2,
                        allowedMentions: { parse: [] }
                    }).catch(() => { });
                }
            }

            if (interaction.isStringSelectMenu()) {
                if (interaction.replied || interaction.deferred) return;
                if (interaction.customId === 'gorev_iptal_menu') {
                    const taskId = interaction.values[0];
                    await Tasks.updateOne({ _id: taskId }, { $set: { Active: false } });
                    const taskSelector = await TaskSelectors.findOne({ _id: interaction.user.id });
                    if (taskSelector && taskSelector.activeTask && taskSelector.activeTask.toString() === taskId) {
                        await TaskSelectors.updateOne({ _id: interaction.user.id }, { $set: { activeTask: null, taskType: null } });
                    }
                    const onayEmoji = interaction.guild.emojiGöster(emojiler.Onay);
                    await interaction.reply({
                        content: `${onayEmoji} Seçtiğiniz görev başarıyla iptal edildi.`,
                        flags: MessageFlags.Ephemeral,
                        allowedMentions: { parse: [] }
                    });
                }
            }
        };

        if (global._gorevlerimHandler) {
            client.off("interactionCreate", global._gorevlerimHandler);
        }
        global._gorevlerimHandler = interactionHandler;
        client.on("interactionCreate", global._gorevlerimHandler);
    },

    onRequest: async function (client, message, args) {
        const guildSettings = await GuildSettings.findOne({ guildID: message.guild.id });
        const ayarlar = guildSettings ? guildSettings.Ayarlar : {};

        const callerStaff = await Upstaffs.findOne({ _id: message.member.id });
        const hasPermission = message.member.permissions.has(PermissionsBitField.Flags.Administrator) ||
            (ayarlar.kurucuRolleri && message.member.roles.cache.some(role => ayarlar.kurucuRolleri.includes(role.id)));

        if (!callerStaff && !hasPermission) {
            return message.reply({ content: global.cevaplar.noyt });
        }

        let targetUser = message.member;
        if (args[0] && hasPermission) {
            targetUser = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
            if (!targetUser) {
                return message.reply({ content: global.cevaplar.üyeyok });
            }
        }

        const staffData = await Upstaffs.findOne({ _id: targetUser.id });
        if (!staffData) {
            return message.reply({ content: global.cevaplar.data }).then(x => {
                setTimeout(() => { x.delete().catch(() => { }) }, 3000);
            });
        }

        const activeTasks = await Tasks.find({ Users: targetUser.id, Active: true });
        const guild = message.guild;

        if (!activeTasks || activeTasks.length === 0) {
            const iptalEmoji = guild.emojiGöster(emojiler.Iptal);
            return message.reply({
                content: `${iptalEmoji} Aktif göreviniz bulunmamaktadır. Görev almak için sunucudaki görev panelini kullanın.`
            }).then(x => {
                setTimeout(() => { x.delete().catch(() => { }); }, 5000);
            });
        }

        const isSelf = targetUser.id === message.member.id;
        const container = await buildGorevlerimContainer(client, guild, targetUser, staffData, activeTasks, ayarlar, isSelf);

        const messageOptions = {
            components: [container],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        };

        try {
            let sentMsg;
            if (message.reply) {
                sentMsg = await message.reply(messageOptions);
            } else {
                sentMsg = await message.channel.send(messageOptions);
            }
            const onayEmoji = guild.emojiGöster(emojiler.Onay);
            if (onayEmoji) {
                const reactId = typeof onayEmoji === 'object' && onayEmoji.id ? onayEmoji.id : onayEmoji;
                await message.react(reactId).catch(() => { });
            }
            setTimeout(() => {
                sentMsg.delete().catch(() => { });
            }, 10 * 60 * 1000);
        } catch (error) {
            console.error('Error sending task progress:', error);
            if (error.errors) console.error('Detailed errors:', JSON.stringify(error.errors, null, 2));
            await message.reply({ content: "Görev durumu gönderilirken bir hata oluştu.." });
        }
    }
};