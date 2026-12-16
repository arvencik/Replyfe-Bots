const { Collection, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder, ComponentType, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, MediaGalleryBuilder, MediaGalleryItemBuilder } = require('discord.js');
const { createLeaderboardCanvas } = require('./Helpers/LeaderboardCanvas');
const Stats = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Stats');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Invite = require('../../../../Global/Databases/Schemas/Global.Guild.Invites');
const CameraModel = require('../../../../Global/Databases/Schemas/Camera');
require('moment-duration-format');
const tm = require('../../../../Global/Plugins/Stats/Time.Manager');
const moment = require('moment');

let LeaderboardAralik;

module.exports = async () => {
    let guild = client.guilds.cache.get(global.sistem.SERVER.ID);
    if (!guild) return;

    let Database = await GUILD_SETTINGS.findOne({ guildID: guild.id });
    if (!Database || !Database.Ayarlar || !Database.Ayarlar.sıralamaKanalı) return;

    let sıralamaKanalı = guild.channels.cache.get(Database.Ayarlar.sıralamaKanalı);
    if (!sıralamaKanalı) return;

    let leaderboardMessage;
    const data = Database.Caches || {};
    const currentDays = (data && data.leaderboardDays) ? data.leaderboardDays : 7;

    if (data.leaderboardMain) {
        try {
            leaderboardMessage = await sıralamaKanalı.messages.fetch(data.leaderboardMain);
            if (!leaderboardMessage || leaderboardMessage.author.id !== client.user.id) {
                throw new Error("mesaj bulunamadı / bot mesajı değil");
            }
        } catch (err) {
            leaderboardMessage = await ilkmesajCreate(sıralamaKanalı, guild);
            await GUILD_SETTINGS.updateOne({ guildID: guild.id }, { $set: { "Caches.leaderboardMain": leaderboardMessage.id } }, { upsert: true });
        }
    } else {
        leaderboardMessage = await ilkmesajCreate(sıralamaKanalı, guild);
        await GUILD_SETTINGS.updateOne({ guildID: guild.id }, { $set: { "Caches.leaderboardMain": leaderboardMessage.id } }, { upsert: true });
    }

    await LeaderboardMesajUpdate(leaderboardMessage, currentDays);

    if (LeaderboardAralik) clearInterval(LeaderboardAralik);
    LeaderboardAralik = setInterval(async () => {
        try {
            const updatedDb = await GUILD_SETTINGS.findOne({ guildID: guild.id });
            const days = (updatedDb.Caches && updatedDb.Caches.leaderboardDays) || 7;
            await LeaderboardMesajUpdate(leaderboardMessage, days);
        } catch (e) { }
    }, 600000);
};

async function ilkmesajCreate(channel, guild) {
    const icon = guild.iconURL() || client.user.displayAvatarURL() || "https://u.cubeupload.com/wortex/leaderboardplaceholder.png";
    const section = new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${guild.name}** İstatistikler yükleniyor...`));
    section.setThumbnailAccessory(new ThumbnailBuilder().setURL(String(icon)));

    const container = new ContainerBuilder()
        .addSectionComponents(section)
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    return await channel.send({
        content: '',
        components: [container],
        flags: 32768
    });
}

async function LeaderboardMesajUpdate(message, days) {
    if (!message) return;
    const guild = message.guild;
    const currentDay = await tm.getDay(guild.id);

    const db = await GUILD_SETTINGS.findOne({ guildID: guild.id });
    if (db.Caches && db.Caches.leaderboardMain !== message.id) {
        try {
            let actualMsg = await message.channel.messages.fetch(db.Caches.leaderboardMain);
            if (actualMsg) message = actualMsg;
        } catch (e) { }
    }

    const getEmoji = (name) => {
        let emoji = guild.emojiGöster(name);
        if (typeof emoji === 'string') return emoji;
        return emoji.toString();
    };

    const icons = {
        message: getEmoji("WortexMessage"),
        voice: getEmoji("WortexMicrophone"),
        stream: getEmoji("pc"),
        camera: getEmoji("WortexCamera"),
        invite: "🔗"
    };

    const topMessage = await getTopStats(guild, null, 'message', currentDay, days, 5);
    const topVoice = await getTopStats(guild, null, 'voice', currentDay, days, 5);
    const topStream = await getTopStreamStats(guild, null, days, 5);
    const topCamera = await getTopCameraStats(guild, null, days, 5);
    const topInvite = await getTopInviteStats(guild, null, days, 5);

    const canvasAttachment = await createLeaderboardCanvas(guild, {
        message: topMessage.raw,
        voice: topVoice.raw,
        stream: topStream.raw,
        camera: topCamera.raw,
        invite: topInvite.raw
    }, days);

    const container = new ContainerBuilder();

    const headerIcon = guild.iconURL() || "https://u.cubeupload.com/wortex/leaderboardplaceholder.png";
    const headerSection = new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${guild.emojiGöster("rubyBit")} ${guild.name} Sunucu İstatistikleri (${days} Günlük)\nAşağıda **${guild.name}** sunucusunun son **${days}** gün içindeki aktiflik sıralaması yer almaktadır.`));
    headerSection.setThumbnailAccessory(new ThumbnailBuilder().setURL(String(headerIcon)));

    container.addSectionComponents(headerSection);

    const categories = [
        { title: "Top 5 Mesaj", icon: icons.message, data: topMessage.text, id: "lb_msg" },
        { title: "Top 5 Ses", icon: icons.voice, data: topVoice.text, id: "lb_voice" },
        { title: "Top 5 Stream", icon: icons.stream, data: topStream.text, id: "lb_stream" },
        { title: "Top 5 Kamera", icon: icons.camera, data: topCamera.text, id: "lb_camera" },
        { title: "Top 5 İnvite", icon: icons.invite, data: topInvite.text, id: "lb_invite" }
    ];

    categories.forEach((cat, index) => {
        let content = `### ${cat.icon} ${cat.title}\n${cat.data.length > 0 ? cat.data.join("\n") : "Veri bulunmuyor."}`;

        if (index === categories.length - 1) {
            content += `\n\nBu sıralama <t:${Math.floor(Date.now() / 1000)}:R> düzenlendi. ${guild.emojiGöster("wortexdev")} Arven`;
        }

        const section = new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(content));

        const btn = new ButtonBuilder()
            .setCustomId(cat.id)
            .setEmoji(typeof cat.icon === 'string' && cat.icon.includes(':') ? cat.icon.split(':').pop().replace('>', '') : (cat.icon || "📊"))
            .setStyle(ButtonStyle.Secondary)

        section.setButtonAccessory(btn);

        container.addSectionComponents(section);
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    });

    const mediaGallery = new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL("attachment://leaderboard.png")
    );
    container.addMediaGalleryComponents(mediaGallery);

    let saatEmoji = guild.emojiGöster("saat");
    const weekBtn = new ButtonBuilder().setCustomId("lb_quick_7").setLabel("Haftalık").setStyle(days === 7 ? ButtonStyle.Success : ButtonStyle.Secondary).setEmoji(appEmoji("takvim") || "📅");
    const monthBtn = new ButtonBuilder().setCustomId("lb_quick_30").setLabel("Aylık").setStyle(days === 30 ? ButtonStyle.Success : ButtonStyle.Secondary).setEmoji(appEmoji("takvim") || "🗓️");
    const customBtn = new ButtonBuilder().setCustomId("lb_setdays").setEmoji(typeof saatEmoji === 'object' ? saatEmoji.id : "⌛").setStyle(days !== 7 && days !== 30 ? ButtonStyle.Success : ButtonStyle.Secondary).setLabel(`Özel (${days}g)`);

    container.addActionRowComponents(new ActionRowBuilder().addComponents(weekBtn, monthBtn, customBtn));

    try {
        await message.edit({
            content: '',
            components: [container],
            files: [canvasAttachment],
            flags: 32768
        });
        console.log(`[Leaderboard] Sıralama mesajı başarıyla güncellendi. (ID: ${message.id})`);
    } catch (err) {
        if (err.code === 50035) {
            try { await message.delete(); } catch (e) { }
            const newMsg = await ilkmesajCreate(message.channel, guild);
            await GUILD_SETTINGS.updateOne({ guildID: guild.id }, { $set: { "Caches.leaderboardMain": newMsg.id } }, { upsert: true });
            await LeaderboardMesajUpdate(newMsg, days);
        } else {
            console.log("LB Mesaj Güncelleme Hatası:", err);
            if (err.errors) console.log("Hata Detayları:", JSON.stringify(err.errors, null, 2));
        }
    }

    await updateYetkiliSiralamaMesaji(guild, db).catch(() => { });
}

async function ensureCachedBoardMessage(guild, db, channel, cacheKey, loadingText) {
    let cachedMessage = null;
    const cachedId = db?.Caches?.[cacheKey];

    if (cachedId) {
        try {
            cachedMessage = await channel.messages.fetch(cachedId);
            if (!cachedMessage || cachedMessage.author.id !== client.user.id) {
                cachedMessage = null;
            }
        } catch (err) {
            cachedMessage = null;
        }
    }

    if (!cachedMessage) {
        const icon = guild.iconURL() || client.user.displayAvatarURL() || "https://u.cubeupload.com/wortex/leaderboardplaceholder.png";
        const section = new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(loadingText));
        section.setThumbnailAccessory(new ThumbnailBuilder().setURL(String(icon)));
        const container = new ContainerBuilder()
            .addSectionComponents(section)
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        cachedMessage = await channel.send({
            content: '',
            components: [container],
            flags: 32768
        });

        await GUILD_SETTINGS.updateOne(
            { guildID: guild.id },
            { $set: { [`Caches.${cacheKey}`]: cachedMessage.id } },
            { upsert: true }
        );
    }

    return cachedMessage;
}

async function updateYetkiliSiralamaMesaji(guild, db) {
    const channelId = db?.Ayarlar?.yetkiliSıralamaKanalı;
    if (!channelId) return;

    const channel = guild.channels.cache.get(channelId);
    if (!channel) return;

    const cacheKey = "leaderboardStaffMain";
    let boardMessage = await ensureCachedBoardMessage(
        guild,
        db,
        channel,
        cacheKey,
        `**${guild.name}** yetkili sıralaması yükleniyor...`
    );

    const topStaff = await getTopStaffStats(guild, 20);
    const icon = guild.iconURL() || client.user.displayAvatarURL() || "https://u.cubeupload.com/wortex/leaderboardplaceholder.png";
    const content = [
        `## ${guild.emojiGöster("rubyBit")} ${guild.name} Yetkili Sıralaması`,
        topStaff.text.length > 0
            ? topStaff.text.join("\n")
            : "Bu sunucuda yetkili sıralama verisi bulunamadı.",
        `\nBu sıralama <t:${Math.floor(Date.now() / 1000)}:R> güncellendi.`
    ].join("\n\n");

    const section = new SectionBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(content.substring(0, 3900))
    );
    section.setThumbnailAccessory(new ThumbnailBuilder().setURL(String(icon)));

    const container = new ContainerBuilder()
        .addSectionComponents(section)
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

    try {
        await boardMessage.edit({
            content: '',
            components: [container],
            flags: 32768
        });
    } catch (err) {
        if (err.code === 50035) {
            try { await boardMessage.delete(); } catch (e) { }
            const refreshDb = await GUILD_SETTINGS.findOne({ guildID: guild.id });
            boardMessage = await ensureCachedBoardMessage(
                guild,
                refreshDb,
                channel,
                cacheKey,
                `**${guild.name}** yetkili sıralaması yükleniyor...`
            );
            await boardMessage.edit({
                content: '',
                components: [container],
                flags: 32768
            }).catch(() => { });
        }
    }
}

async function getTopStats(guild, data, type, currentDay, daysLimit, limit) {
    // Fetch data and process in memory (optimized)
    const targetField = type === 'message' ? 'allMessage' : 'allVoice';

    const statsData = await Stats.find(
        { guildID: guild.id },
        { userID: 1, [targetField]: 1 }
    ).lean().limit(5000);

    const listRaw = statsData.map(u => {
        let total = 0;
        const targetMap = u[targetField];
        if (targetMap) {
            for (let i = 0; i < daysLimit; i++) {
                const dayKey = (currentDay - i).toString();
                const dayData = targetMap[dayKey];
                if (dayData) {
                    Object.values(dayData).forEach(val => total += Number(val));
                }
            }
        }
        return { userID: u.userID, total };
    })
        .filter(u => u.total > 0)
        .sort((a, b) => b.total - a.total);

    const ids = listRaw.slice(0, limit + 50).map(u => u.userID);
    if (ids.length > 0) {
        await guild.members.fetch({ user: ids }).catch(() => { });
    }

    const STAT_EXCLUDED_ROLE = '1506427932879491214';
    const list = listRaw
        .filter(u => {
            const m = guild.members.cache.get(u.userID);
            return m && !m.roles.cache.has(STAT_EXCLUDED_ROLE);
        })
        .slice(0, limit);

    return {
        text: list.map((u, index) => FormatGirisTipi(guild, index, u.userID, type === 'message' ? `${u.total} Mesaj` : formatDuration(u.total))),
        raw: list
    };
}

async function getTopStreamStats(guild, data, daysLimit, limit) {
    const FiltreliZaman = Date.now() - (daysLimit * 24 * 60 * 60 * 1000);

    const usersData = await Users.find(
        { Streaming: { $exists: true, $ne: [] } },
        { _id: 1, Streaming: 1 }
    ).lean().limit(5000);

    const listRaw = usersData.map(u => {
        let total = 0;
        if (u.Streaming && Array.isArray(u.Streaming)) {
            u.Streaming.forEach(s => {
                const start = Number(s.Start);
                const end = (s.End && s.End !== 0) ? Number(s.End) : Date.now();

                if (end > FiltreliZaman) {
                    const overlapStart = Math.max(start, FiltreliZaman);
                    total += (end - overlapStart);
                }
            });
        }
        return { userID: u._id, total };
    })
        .filter(u => u.total > 0)
        .sort((a, b) => b.total - a.total);

    const ids = listRaw.slice(0, limit + 50).map(u => u.userID);
    if (ids.length > 0) {
        await guild.members.fetch({ user: ids }).catch(() => { });
    }

    const STAT_EXCLUDED_ROLE = '1506427932879491214';
    const list = listRaw
        .filter(u => {
            const m = guild.members.cache.get(u.userID);
            return m && !m.roles.cache.has(STAT_EXCLUDED_ROLE);
        })
        .slice(0, limit);

    return {
        text: list.map((u, index) => FormatGirisTipi(guild, index, u.userID, formatDuration(u.total))),
        raw: list
    };
}

async function getTopCameraStats(guild, data, daysLimit, limit) {
    const FiltreliZaman = Date.now() - (daysLimit * 24 * 60 * 60 * 1000);

    const cameraData = await CameraModel.find(
        { sessions: { $exists: true, $ne: [] } },
        { userID: 1, sessions: 1 }
    ).lean().limit(5000);

    const listRaw = cameraData.map(u => {
        let total = 0;
        if (u.sessions && Array.isArray(u.sessions)) {
            u.sessions.forEach(s => {
                const start = Number(s.Start);
                const end = (s.End && s.End !== 0) ? Number(s.End) : Date.now();

                if (end > FiltreliZaman) {
                    const overlapStart = Math.max(start, FiltreliZaman);
                    total += (end - overlapStart);
                }
            });
        }
        return { userID: u.userID, total };
    })
        .filter(u => u.total > 0)
        .sort((a, b) => b.total - a.total);

    const ids = listRaw.slice(0, limit + 50).map(u => u.userID);
    if (ids.length > 0) {
        await guild.members.fetch({ user: ids }).catch(() => { });
    }

    const STAT_EXCLUDED_ROLE = '1506427932879491214';
    const list = listRaw
        .filter(u => {
            const m = guild.members.cache.get(u.userID);
            return m && !m.roles.cache.has(STAT_EXCLUDED_ROLE);
        })
        .slice(0, limit);

    return {
        text: list.map((u, index) => FormatGirisTipi(guild, index, u.userID, formatDuration(u.total))),
        raw: list
    };
}

async function getTopInviteStats(guild, data, daysLimit, limit) {
    const FiltreliZaman = Date.now() - (daysLimit * 24 * 60 * 60 * 1000);

    const inviteData = await Invite.find(
        { guildID: guild.id, userID: { $ne: guild.id }, Invites: { $exists: true, $ne: [] } },
        { userID: 1, Invites: 1 }
    ).lean().limit(5000);

    const listRaw = inviteData
        .map(u => {
            let total = 0;
            if (u.Invites && Array.isArray(u.Invites)) {
                total = u.Invites.filter(i => i.date >= FiltreliZaman).length;
            }
            return { userID: u.userID, total };
        })
        .filter(u => u.total > 0 && u.userID !== guild.id)
        .sort((a, b) => b.total - a.total);

    const ids = listRaw.slice(0, limit + 50).map(u => u.userID);
    if (ids.length > 0) {
        await guild.members.fetch({ user: ids }).catch(() => { });
    }

    const STAT_EXCLUDED_ROLE = '1506427932879491214';
    const list = listRaw
        .filter(u => {
            const m = guild.members.cache.get(u.userID);
            return m && !m.roles.cache.has(STAT_EXCLUDED_ROLE);
        })
        .slice(0, limit);

    return {
        text: list.map((u, index) => FormatGirisTipi(guild, index, u.userID, `${u.total} Davet`)),
        raw: list
    };
}

async function getTopStaffStats(guild, limit) {
    const usersData = await Users.find(
        { Staffs: { $exists: true, $ne: [] } },
        { _id: 1, Staffs: 1 }
    ).lean().limit(5000);

    const listRaw = usersData
        .map(u => ({
            userID: u._id,
            total: Array.isArray(u.Staffs) ? u.Staffs.length : 0
        }))
        .filter(u => u.total > 0)
        .sort((a, b) => b.total - a.total);

    const ids = listRaw.slice(0, limit + 50).map(u => u.userID);
    if (ids.length > 0) {
        await guild.members.fetch({ user: ids }).catch(() => { });
    }

    const STAT_EXCLUDED_ROLE = '1506427932879491214';
    const list = listRaw
        .filter(u => {
            const m = guild.members.cache.get(u.userID);
            return m && !m.roles.cache.has(STAT_EXCLUDED_ROLE);
        })
        .slice(0, limit);

    return {
        text: list.map((u, index) => FormatGirisTipi(guild, index, u.userID, `${u.total} Yetkili`)),
        raw: list
    };
}

function FormatGirisTipi(guild, index, userID, value) {
    const kupa1 = guild.emojiGöster("kupa1");
    const kupa2 = guild.emojiGöster("kupa2");
    const kupa3 = guild.emojiGöster("kupa3");
    const defaultStat = guild.emojiGöster("wortex_stat");
    const emoji = index === 0 ? kupa1 : index === 1 ? kupa2 : index === 2 ? kupa3 : defaultStat;
    return `${emoji} **${index + 1}.** <@${userID}> \`${value}\``;
}

function formatDuration(ms) {
    if (isNaN(ms) || ms < 1000) return "0 dk.";
    const result = moment.duration(ms).format('d [gün,] h [saat,] m [dakika]');
    return result && result.trim().length > 0 ? result : "1 dk. altı";
}

const leaderboardEtkilesimİsleyici = async (interaction) => {
    if (!interaction.guild) return;
    if (interaction.user.bot) return;

    if (interaction.isButton()) {
        const customId = interaction.customId;

        if (customId === "lb_setdays") {
            if (interaction.replied || interaction.deferred || interaction._lhandled) return;
            interaction._lhandled = true;
            try {
                const modal = new ModalBuilder().setCustomId('modal_lbdays').setTitle(`${interaction.guild.name}`);
                const input = new TextInputBuilder()
                    .setCustomId('GunGir')
                    .setLabel(`Kaç günlük veri görmek istersiniz? (1-30)`)
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('7')
                    .setRequired(true)
                    .setMinLength(1)
                    .setMaxLength(2);

                modal.addComponents(new ActionRowBuilder().addComponents(input));
                await interaction.showModal(modal);
            } catch (e) { }
        }

        if (customId === "lb_quick_7" || customId === "lb_quick_30") {
            if (interaction.replied || interaction.deferred || interaction._lhandled) return;
            interaction._lhandled = true;
            try {
                await interaction.deferReply({ flags: 64 }).catch(e => { if (e.code !== 10062) throw e; });
                if (!interaction.deferred && !interaction.replied) return;

                const val = customId === "lb_quick_7" ? 7 : 30;
                await GUILD_SETTINGS.updateOne({ guildID: interaction.guild.id }, { $set: { "Caches.leaderboardDays": val } }, { upsert: true });
                const db = await GUILD_SETTINGS.findOne({ guildID: interaction.guild.id });
                const channel = interaction.guild.channels.cache.get(db?.Ayarlar?.sıralamaKanalı);
                if (channel && db?.Caches?.leaderboardMain) {
                    try {
                        const msg = await channel.messages.fetch(db.Caches.leaderboardMain);
                        await LeaderboardMesajUpdate(msg, val);
                    } catch (e) { }
                }
                if (interaction.deferred || interaction.replied) {
                    await interaction.editReply({
                        content: `${interaction.guild.emojiGöster("wortex_Onay")} Sıralama **${val === 7 ? "haftalık (7 gün)" : "aylık (30 gün)"}** olarak güncellendi.`
                    });
                }
            } catch (err) { if (err.code !== 10062) console.error(err); }
            return;
        }

        if (customId.startsWith("lb_")) {
            if (interaction.replied || interaction.deferred || interaction._lhandled) return;
            interaction._lhandled = true;
            try {
                await interaction.deferReply({ flags: 64 }).catch(e => { if (e.code !== 10062) throw e; });

                // Defer edilmediğini veya cevaplanmadığını kontrol et
                if (!interaction.deferred && !interaction.replied) {
                    console.log("[Leaderboard] Interaction defer edilemedi, işlem iptal ediliyor.");
                    return;
                }

                const db = await GUILD_SETTINGS.findOne({ guildID: interaction.guild.id });
                if (!db) return;
                const days = (db.Caches && db.Caches.leaderboardDays) || 7;
                const currentDay = await tm.getDay(interaction.guild.id);
                let list = [];
                let header = "";

                const getEmoji = (name) => {
                    let emoji = interaction.guild.emojiGöster(name);
                    if (typeof emoji === 'string') return emoji;
                    return emoji.toString();
                };

                const icons = {
                    message: getEmoji("WortexMessage"),
                    voice: getEmoji("WortexMicrophone"),
                    stream: getEmoji("pc"),
                    camera: getEmoji("WortexCamera"),
                    invite: "🔗"
                };

                if (customId === "lb_msg") {
                    const res = await getTopStats(interaction.guild, null, 'message', currentDay, days, 15);
                    list = res.text;
                    header = `## ${icons.message} Top 15 Mesaj (${days} Gün)`;
                }
                else if (customId === "lb_voice") {
                    const res = await getTopStats(interaction.guild, null, 'voice', currentDay, days, 15);
                    list = res.text;
                    header = `## ${icons.voice} Top 15 Ses (${days} Gün)`;
                }
                else if (customId === "lb_stream") {
                    const res = await getTopStreamStats(interaction.guild, null, days, 15);
                    list = res.text;
                    header = `## ${icons.stream} Top 15 Yayın (${days} Gün)`;
                }
                else if (customId === "lb_camera") {
                    const res = await getTopCameraStats(interaction.guild, null, days, 15);
                    list = res.text;
                    header = `## ${icons.camera} Top 15 Kamera (${days} Gün)`;
                }
                else if (customId === "lb_invite") {
                    const res = await getTopInviteStats(interaction.guild, null, days, 15);
                    list = res.text;
                    header = `## ${icons.invite} Top 15 Davet (${days} Gün)`;
                }

                const statsContent = `${header}\n${list.length > 0 ? list.join("\n") : "Veri bulunmuyor."}`;
                const responseSection = new SectionBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(statsContent.substring(0, 1990))
                );
                const responseIcon = interaction.guild.iconURL() || client.user.displayAvatarURL() || "https://u.cubeupload.com/wortex/leaderboardplaceholder.png";
                responseSection.setThumbnailAccessory(new ThumbnailBuilder().setURL(String(responseIcon)));
                const responseContainer = new ContainerBuilder().addSectionComponents(responseSection);

                // editReply'den önce son bir kontrol
                if (interaction.deferred || interaction.replied) {
                    await interaction.editReply({
                        content: '',
                        components: [responseContainer],
                        flags: 32768
                    });
                }
            } catch (err) { if (err.code !== 10062) console.error(err); }
        }
    }

    if (interaction.isModalSubmit() && interaction.customId === 'modal_lbdays') {
        if (interaction.replied || interaction.deferred || interaction._lhandled) return;
        interaction._lhandled = true;
        try {
            let valString = interaction.fields.getTextInputValue('GunGir');
            if (!valString || isNaN(valString)) {
                return await interaction.reply({
                    content: `${interaction.guild.emojiGöster("wortex_Iptal")} Geçersiz giriş! Dostum sadece sayı gir.`, flags: 64
                }).catch(() => { });
            }
            const val = parseInt(valString);
            if (val < 1 || val > 30) {
                return await interaction.reply({
                    content: `${interaction.guild.emojiGöster("wortex_Iptal")} Geçersiz gün sayısı! (Dostum 1-30 arası bir sayı girmelisin)`, flags: 64
                }).catch(() => { });
            }
            await interaction.deferReply({ flags: 64 }).catch(e => { if (e.code !== 10062) throw e; });

            // Defer edildiğinden emin ol
            if (!interaction.deferred && !interaction.replied) {
                console.log("[Leaderboard] Modal interaction defer edilemedi, işlem iptal ediliyor.");
                return;
            }

            await GUILD_SETTINGS.updateOne({ guildID: interaction.guild.id }, { $set: { "Caches.leaderboardDays": val } }, { upsert: true });
            const db = await GUILD_SETTINGS.findOne({ guildID: interaction.guild.id });
            const channel = interaction.guild.channels.cache.get(db.Ayarlar.sıralamaKanalı);
            if (channel && db.Caches.leaderboardMain) {
                try {
                    const msg = await channel.messages.fetch(db.Caches.leaderboardMain);
                    await LeaderboardMesajUpdate(msg, val);
                } catch (e) { }
            }

            // editReply'den önce kontrol
            if (interaction.deferred || interaction.replied) {
                await interaction.editReply({
                    content: `${interaction.guild.emojiGöster("wortex_Onay")} Sıralama **${val}** güne göre güncellendi.`
                });
            }
        } catch (err) {
            if (interaction.replied || interaction.deferred) {
                await interaction.editReply({ content: `${interaction.guild.emojiGöster("wortex_Iptal")} Sistemde bir hata oluştu, lütfen daha sonra tekrar deneyiniz.` }).catch(() => { });
            } else {
                await interaction.reply({ content: `${interaction.guild.emojiGöster("wortex_Iptal")} Sistemde bir hata oluştu, lütfen daha sonra tekrar deneyiniz.`, flags: 64 }).catch(() => { });
            }
        }
    }
};

if (global._leaderboardHandler) {
    client.off('interactionCreate', global._leaderboardHandler);
}
global._leaderboardHandler = leaderboardEtkilesimİsleyici;
client.on('interactionCreate', global._leaderboardHandler);

module.exports.config = {
    Event: "clientReady"
};
