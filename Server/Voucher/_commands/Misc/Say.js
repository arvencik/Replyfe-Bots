const {
    PermissionFlagsBits, ChannelType, MessageFlags, AttachmentBuilder, ContainerBuilder, TextDisplayBuilder,
    SeparatorSpacingSize, MediaGalleryBuilder, MediaGalleryItemBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, escapeMarkdown
} = require("discord.js");
const { renderSayCard } = require("../../../../Global/Plugins/Say/SayCard");

const GUILD_COOLDOWN_MS = 10 * 1000;  // Aynı sunucuda panelin yeniden oluşturulma aralığı
const SESSION_MS = 2 * 60 * 1000;      // Yenile butonunun aktif kalma süresi
const DAY_MS = 24 * 60 * 60 * 1000;
const TZ = "Europe/Istanbul";
const NO_MENTIONS = { parse: [], repliedUser: false };

const lastRender = new Map();          // guildId -> zaman

function isAuthorized(member) {
    if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
    const roller = global.roller || {};
    return ["kurucuRolleri", "üstYönetimRolleri", "yönetimRolleri", "altYönetimRolleri"]
        .some((key) => Array.isArray(roller[key]) && roller[key].some((id) => member.roles.cache.has(id)));
}

/** Tüm istatistikleri üye ve ses önbelleği üzerinden tek geçişte toplar. */
function collectStats(guild) {
    const roller = global.roller || {};
    const ayarlar = global.ayarlar || {};
    const list = (key) => (Array.isArray(roller[key]) ? roller[key] : []);
    const erkek = list("erkekRolleri"), kadin = list("kadınRolleri"), kayitsiz = list("kayıtsızRolleri"), yetkili = list("Yetkiler");
    const hasAny = (m, ids) => ids.length > 0 && ids.some((id) => m.roles.cache.has(id));
    const tag = ayarlar.tag ? String(ayarlar.tag) : null;
    const tagRole = ayarlar.tagRolü || roller.tagRolü || null;

    const now = Date.now();
    let bots = 0, joined24h = 0, boosters = 0, male = 0, female = 0, unregistered = 0, staffTotal = 0, tagged = 0;
    const status = { online: 0, idle: 0, dnd: 0 };
    const platform = { desktop: 0, mobile: 0, web: 0 };
    const staffIds = new Set();

    for (const m of guild.members.cache.values()) {
        if (m.user.bot) { bots++; continue; }
        if (m.joinedTimestamp && now - m.joinedTimestamp <= DAY_MS) joined24h++;
        if (m.premiumSinceTimestamp) boosters++;
        const st = m.presence?.status;
        if (st === "online" || st === "idle" || st === "dnd") status[st]++;
        const cs = m.presence?.clientStatus;
        if (cs) {
            if (cs.desktop) platform.desktop++;
            if (cs.mobile) platform.mobile++;
            if (cs.web) platform.web++;
        }
        if (hasAny(m, erkek)) male++;
        else if (hasAny(m, kadin)) female++;
        else if (hasAny(m, kayitsiz)) unregistered++;
        if (hasAny(m, yetkili)) { staffTotal++; staffIds.add(m.id); }
        if (tag && ((m.user.username || "").includes(tag) || (tagRole && m.roles.cache.has(tagRole)))) tagged++;
    }

    const memberCount = guild.memberCount || guild.members.cache.size;
    const humans = Math.max(0, memberCount - bots);
    const online = status.online + status.idle + status.dnd;

    const voiceStats = { streaming: 0, camera: 0, muted: 0, deafened: 0, afk: 0 };
    const perChannel = new Map();
    let voice = 0, staffVoice = 0;
    for (const vs of guild.voiceStates.cache.values()) {
        if (!vs.channelId || vs.member?.user.bot) continue;
        voice++;
        perChannel.set(vs.channelId, (perChannel.get(vs.channelId) || 0) + 1);
        if (vs.streaming) voiceStats.streaming++;
        if (vs.selfVideo) voiceStats.camera++;
        if (vs.selfDeaf || vs.serverDeaf) voiceStats.deafened++;
        else if (vs.selfMute || vs.serverMute) voiceStats.muted++;
        if (guild.afkChannelId && vs.channelId === guild.afkChannelId) voiceStats.afk++;
        if (staffIds.has(vs.id)) staffVoice++;
    }
    const topChannels = [...perChannel.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([id, count]) => ({ name: guild.channels.cache.get(id)?.name || "Bilinmeyen Kanal", count }));

    let text = 0, voiceCh = 0;
    for (const ch of guild.channels.cache.values()) {
        if (ch.type === ChannelType.GuildText || ch.type === ChannelType.GuildAnnouncement || ch.type === ChannelType.GuildForum) text++;
        else if (ch.type === ChannelType.GuildVoice || ch.type === ChannelType.GuildStageVoice) voiceCh++;
    }

    const d = new Date();
    return {
        name: guild.name,
        iconURL: guild.iconURL({ extension: "png", size: 256, forceStatic: true }),
        time: d.toLocaleTimeString("tr-TR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }),
        date: d.toLocaleDateString("tr-TR", { timeZone: TZ, day: "numeric", month: "long", year: "numeric", weekday: "long" }),
        memberCount, humans, bots, joined24h, online, voice,
        voiceChannelsActive: perChannel.size,
        boostCount: guild.premiumSubscriptionCount || 0,
        boostTier: Number(guild.premiumTier) || 0,
        boosters,
        status: { ...status, offline: Math.max(0, humans - online) },
        platform, voiceStats, topChannels,
        registration: { male, female, unregistered },
        staff: { total: staffTotal, voice: staffVoice },
        tagged: tag ? tagged : null,
        channels: { text, voice: voiceCh },
        roles: Math.max(0, guild.roles.cache.size - 1),
        emojis: guild.emojis.cache.size,
        createdAt: new Date(guild.createdTimestamp).toLocaleDateString("tr-TR", { timeZone: TZ }),
    };
}

function buildPayload(guild, buffer, updatedAt, withButton) {
    const container = new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${escapeMarkdown(guild.name)} İstatistikleri\nSon güncelleme: <t:${Math.floor(updatedAt / 1000)}:R>`))
        .addSeparatorComponents((s) => s.setSpacing(SeparatorSpacingSize.Small))
        .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL("attachment://say.png")));
    if (withButton) {
        container.addActionRowComponents(new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId("say:refresh").setLabel("Yenile").setStyle(ButtonStyle.Secondary)
        ));
    }
    return { components: [container], files: [new AttachmentBuilder(buffer, { name: "say.png" })], allowedMentions: NO_MENTIONS };
}

module.exports = {
    Isim: "say",
    Komut: ["istatistik"],
    Kullanim: "say",
    Aciklama: "Sunucunun üye, ses, kayıt ve boost istatistiklerini görsel bir panelle gösterir.",
    Kategori: "yönetim",
    Extend: true,

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String>} args
    */
    onRequest: async function (client, message, args) {
        if (!isAuthorized(message.member)) {
            return message.reply({ content: global.cevaplar?.noyt || "Bu komutu kullanmak için yetkin bulunmuyor.", allowedMentions: NO_MENTIONS })
                .then((s) => setTimeout(() => s.delete().catch(() => { }), 5000)).catch(() => { });
        }

        const guild = message.guild;
        const last = lastRender.get(guild.id) || 0;
        if (Date.now() - last < GUILD_COOLDOWN_MS) {
            const wait = Math.ceil((GUILD_COOLDOWN_MS - (Date.now() - last)) / 1000);
            return message.reply({ content: `Panel az önce oluşturuldu, **${wait}** saniye sonra tekrar deneyebilirsin.`, allowedMentions: NO_MENTIONS })
                .then((s) => setTimeout(() => s.delete().catch(() => { }), 5000)).catch(() => { });
        }
        lastRender.set(guild.id, Date.now());

        let buffer, updatedAt, sent;
        try {
            updatedAt = Date.now();
            buffer = await renderSayCard(collectStats(guild));
            sent = await message.reply({ ...buildPayload(guild, buffer, updatedAt, true), flags: MessageFlags.IsComponentsV2 });
        } catch (err) {
            console.error("[SAY] Panel oluşturulamadı:", err?.message || err);
            return message.reply({ content: "İstatistik paneli oluşturulurken bir hata oluştu, lütfen birkaç saniye sonra tekrar dene.", allowedMentions: NO_MENTIONS }).catch(() => { });
        }

        let busy = false;
        const collector = sent.createMessageComponentCollector({ time: SESSION_MS });
        collector.on("collect", async (i) => {
            try {
                if (!i.member || !isAuthorized(i.member)) {
                    return i.reply({ content: "Paneli yalnızca yetkililer yenileyebilir.", flags: MessageFlags.Ephemeral });
                }
                if (busy) return i.deferUpdate().catch(() => { });
                busy = true;
                try {
                    await i.deferUpdate();
                    updatedAt = Date.now();
                    buffer = await renderSayCard(collectStats(guild));
                    lastRender.set(guild.id, updatedAt);
                    await i.editReply({ ...buildPayload(guild, buffer, updatedAt, true), attachments: [] });
                } finally {
                    busy = false;
                }
            } catch (err) {
                if (![10008, 10062, 40060].includes(err?.code)) console.error("[SAY] Yenileme hatası:", err?.message || err);
            }
        });
        collector.on("end", () => {
            sent.edit({ ...buildPayload(guild, buffer, updatedAt, false), attachments: [] }).catch(() => { });
        });
    }
};
