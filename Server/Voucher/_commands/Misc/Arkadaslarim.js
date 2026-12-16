const {
    PermissionFlagsBits, MessageFlags, ButtonBuilder, ButtonStyle,
    ActionRowBuilder, StringSelectMenuBuilder, AttachmentBuilder,
    ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize,
    SectionBuilder, ThumbnailBuilder, MediaGalleryBuilder
} = require('discord.js');
const Friendship = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Friendships');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { createFriendshipCard } = require('../../../../Global/Functions/FriendshipCard');
const moment = require('moment');
require('moment-duration-format');

function getMonday() {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const m = new Date(now);
    m.setDate(diff);
    m.setHours(0, 0, 0, 0);
    return m;
}

function getFirstOfMonth() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
}

module.exports = {
    Isim: "arkadaşlarım",
    Komut: ["dostlarım", "friends", "arkadas", "bestfriends"],
    Kullanim: "arkadaşlarım [@arven/ID]",
    Aciklama: "En çok etkileşimde bulunduğunuz kişileri gösterir (mesajlaşma & ses).",
    Kategori: "diğer",
    Extend: true,

    onLoad: function (client) {
        // Hourly reset for stale weekly/monthly data
        setInterval(async () => {
            try {
                const monday = getMonday();
                const firstOfMonth = getFirstOfMonth();
                const now = new Date();

                await Friendship.updateMany(
                    { $or: [{ lastWeeklyReset: { $lt: monday } }, { lastWeeklyReset: { $exists: false } }] },
                    { $set: { weeklyReplyStats: {}, weeklyVoiceStats: {}, lastWeeklyReset: now } }
                ).catch(() => { });

                await Friendship.updateMany(
                    { $or: [{ lastMonthlyReset: { $lt: firstOfMonth } }, { lastMonthlyReset: { $exists: false } }] },
                    { $set: { monthlyReplyStats: {}, monthlyVoiceStats: {}, lastMonthlyReset: now } }
                ).catch(() => { });
            } catch { }
        }, 60 * 60 * 1000);
    },

    onRequest: async function (client, message, args) {
        const g = message.guild;
        const e = (key) => g.emojiGöster(emojiler[key]) || '';
        const eId = (key) => g.emojiGöster(emojiler[key])?.id;
        const PER_PAGE = 10;

        const target = message.mentions.members.first()
            || (args[0] ? await g.members.fetch(args[0]).catch(() => null) : null)
            || message.member;
        if (!target || target.user.bot) {
            return message.reply(`${e('Iptal')} Geçerli bir üye belirtmelisiniz.`)
                .then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        const data = await Friendship.findOne({ guildID: g.id, userID: target.id });

        function getStats(doc, period) {
            if (!doc) return { replyMap: {}, voiceMap: {} };
            if (period === 'weekly') {
                if (!doc.lastWeeklyReset || doc.lastWeeklyReset < getMonday()) return { replyMap: {}, voiceMap: {} };
                return {
                    replyMap: doc.weeklyReplyStats ? Object.fromEntries(doc.weeklyReplyStats) : {},
                    voiceMap: doc.weeklyVoiceStats ? Object.fromEntries(doc.weeklyVoiceStats) : {}
                };
            }
            if (period === 'monthly') {
                if (!doc.lastMonthlyReset || doc.lastMonthlyReset < getFirstOfMonth()) return { replyMap: {}, voiceMap: {} };
                return {
                    replyMap: doc.monthlyReplyStats ? Object.fromEntries(doc.monthlyReplyStats) : {},
                    voiceMap: doc.monthlyVoiceStats ? Object.fromEntries(doc.monthlyVoiceStats) : {}
                };
            }
            return {
                replyMap: doc.replyStats ? Object.fromEntries(doc.replyStats) : {},
                voiceMap: doc.voiceStats ? Object.fromEntries(doc.voiceStats) : {}
            };
        }

        function buildSorted(replyMap, voiceMap) {
            const all = new Set([...Object.keys(replyMap), ...Object.keys(voiceMap)]);
            const sortedAll = [...all].map(uid => ({
                uid, messages: replyMap[uid] || 0, voiceMs: voiceMap[uid] || 0
            })).sort((a, b) => (b.messages + b.voiceMs / 120000) - (a.messages + a.voiceMs / 120000));
            const sortedReply = Object.entries(replyMap).sort((a, b) => b[1] - a[1]);
            const sortedVoice = Object.entries(voiceMap).sort((a, b) => b[1] - a[1]);
            return { sortedAll, sortedReply, sortedVoice };
        }

        function formatVoice(ms) {
            if (ms < 60000) return `${Math.floor(ms / 1000)} saniye`;
            return moment.duration(ms).format('d [gün] h [saat] m [dakika]');
        }

        function getLevel(messages, voiceMs) {
            const score = messages + voiceMs / 120000;
            if (score >= 500) return { name: 'En İyi Dost', emoji: '💎' };
            if (score >= 200) return { name: 'Yakın Arkadaş', emoji: '💜' };
            if (score >= 50) return { name: 'Arkadaş', emoji: '💙' };
            if (score >= 10) return { name: 'Tanıdık', emoji: '🤍' };
            return { name: 'Yeni', emoji: '🔹' };
        }

        function getStreakEmoji(streak) {
            if (streak >= 30) return '🔥';
            if (streak >= 7) return '⚡';
            if (streak >= 3) return '✨';
            return '';
        }

        function getMedal(i) {
            if (i === 0) return e('kupaAltin');
            if (i === 1) return e('kupaGumuş');
            if (i === 2) return e('kupaBronz');
            return `**#${i + 1}**`;
        }

        function periodLabel(p) {
            if (p === 'weekly') return 'Bu Hafta';
            if (p === 'monthly') return 'Bu Ay';
            return 'Tüm Zamanlar';
        }

        let state = { category: 'general', period: 'all', page: 0 };

        // ─── Kişisel panel ───
        async function buildPanel() {
            if (state.category === 'server') return await buildServerPage();

            const { replyMap, voiceMap } = getStats(data, state.period);
            const { sortedAll, sortedReply, sortedVoice } = buildSorted(replyMap, voiceMap);

            // Özet istatistik
            const uniqueCount = new Set([...Object.keys(replyMap), ...Object.keys(voiceMap)]).size;
            const totalMsg = Object.values(replyMap).reduce((a, b) => a + b, 0);
            const totalVoice = Object.values(voiceMap).reduce((a, b) => a + b, 0);

            let items, title, icon;
            if (state.category === 'message') {
                title = 'En Çok Mesajlaşılan Kişiler'; icon = e('mesaj');
                items = sortedReply.map(([uid, val]) => ({ uid, messages: val, voiceMs: 0 }));
            } else if (state.category === 'voice') {
                title = 'En Çok Seste Birlikte Olunan'; icon = e('ses');
                items = sortedVoice.map(([uid, val]) => ({ uid, messages: 0, voiceMs: val }));
            } else {
                title = 'En Yakın Arkadaşlar'; icon = e('Konfeti');
                items = sortedAll;
            }

            const totalPages = Math.max(1, Math.ceil(items.length / PER_PAGE));
            state.page = Math.min(state.page, totalPages - 1);
            const pageItems = items.slice(state.page * PER_PAGE, (state.page + 1) * PER_PAGE);
            const startIdx = state.page * PER_PAGE;

            // Özet satırı
            const summaryParts = [];
            if (totalMsg > 0) summaryParts.push(`${e('mesaj')} **${totalMsg}** mesaj`);
            if (totalVoice > 0) summaryParts.push(`${e('ses')} **${formatVoice(totalVoice)}**`);
            summaryParts.push(`${e('uye')} **${uniqueCount}** kişi`);

            const container = new ContainerBuilder()
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## ${e('Arrow')} ${target.user.username} — ${icon} ${title}\n` +
                                `-# ${e('reply')} ${summaryParts.join(' • ')} • ${periodLabel(state.period)}`
                            )
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({ media: { url: target.user.displayAvatarURL({ size: 128 }) } })
                        )
                );

            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

            if (pageItems.length === 0) {
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${e('Iptal')} Henüz yeterli etkileşim verisi bulunmuyor.\n-# ${e('reply')} Sohbet edin, seste vakit geçirin!`)
                );
            } else {
                for (let i = 0; i < pageItems.length; i++) {
                    const { uid, messages, voiceMs } = pageItems[i];
                    const idx = startIdx + i;
                    const level = getLevel(messages, voiceMs);
                    const streakData = data?.streaks?.get(uid);
                    const streak = streakData?.current || 0;
                    const streakText = streak > 0 ? ` ${getStreakEmoji(streak)} ${streak}🔥` : '';

                    const parts = [];
                    if (messages > 0) parts.push(`${e('mesaj')} **${messages}** mesaj`);
                    if (voiceMs > 0) parts.push(`${e('ses')} **${formatVoice(voiceMs)}** birlikte`);
                    const detail = parts.length > 0 ? `\n-# ${e('reply')} ${level.emoji} ${level.name} • ${parts.join(' • ')}${streakText}` : '';

                    container.addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${getMedal(idx)} <@${uid}>${detail}`)
                    );
                    if (i < pageItems.length - 1) {
                        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                    }
                }
            }

            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# ${e('info')} ${ayarlar?.serverName || g.name} • Arkadaşlık Sistemi` +
                    (totalPages > 1 ? ` • Sayfa ${state.page + 1}/${totalPages}` : '')
                )
            );

            container.addActionRowComponents(buildTimeButtons());
            if (totalPages > 1) container.addActionRowComponents(buildPagination(totalPages));
            container.addActionRowComponents(buildCategoryMenu());

            return container;
        }

        // ─── BFF Kartı oluştur ───
        async function buildBFFCard() {
            try {
                const { replyMap, voiceMap } = getStats(data, 'all');
                const { sortedAll } = buildSorted(replyMap, voiceMap);
                if (sortedAll.length === 0) return null;
                const bffData = sortedAll[0];

                const streakInfo = data?.streaks?.get(bffData.uid);
                const firstDate = data?.firstInteraction?.get(bffData.uid);
                const level = getLevel(bffData.messages, bffData.voiceMs);

                // Sadece BFF kartı için avatar fetch et
                const [bffUser, bffUserDoc] = await Promise.all([
                    client.users.fetch(bffData.uid).catch(() => null),
                    Users.findById(bffData.uid).lean().catch(() => null)
                ]);

                // Avatar URL oluştur
                const bffAvatar = bffUser?.avatar 
                    ? `https://cdn.discordapp.com/avatars/${bffData.uid}/${bffUser.avatar}.png?size=256`
                    : `https://cdn.discordapp.com/embed/avatars/${parseInt(bffData.uid) % 5}.png`;

                return await createFriendshipCard({
                    user: { displayName: target.user.displayName, avatarURL: target.user.displayAvatarURL({ extension: 'png', size: 256 }), gender: '' },
                    bff: { 
                        displayName: bffUser?.displayName || bffUser?.username || bffUserDoc?.Name || `ID: ${bffData.uid.slice(0, 8)}`, 
                        avatarURL: bffAvatar, 
                        gender: bffUserDoc?.Gender || '' 
                    },
                    messages: bffData.messages,
                    voiceMs: bffData.voiceMs,
                    voiceText: formatVoice(bffData.voiceMs),
                    streak: streakInfo?.current || 0,
                    bestStreak: streakInfo?.best || 0,
                    firstDate: firstDate ? moment(firstDate).format('DD.MM.YYYY') : null,
                    level: level.name,
                    serverName: ayarlar?.serverName || g.name
                });
            } catch { return null; }
        }

        // ─── Sunucu geneli panel ───
        async function buildServerPage() {
            const allDocs = await Friendship.find({ guildID: g.id }).limit(500).lean();

            const pairMap = new Map();
            for (const doc of allDocs) {
                let rMap, vMap;
                if (state.period === 'weekly') {
                    if (!doc.lastWeeklyReset || doc.lastWeeklyReset < getMonday()) continue;
                    rMap = doc.weeklyReplyStats || {};
                    vMap = doc.weeklyVoiceStats || {};
                } else if (state.period === 'monthly') {
                    if (!doc.lastMonthlyReset || doc.lastMonthlyReset < getFirstOfMonth()) continue;
                    rMap = doc.monthlyReplyStats || {};
                    vMap = doc.monthlyVoiceStats || {};
                } else {
                    rMap = doc.replyStats || {};
                    vMap = doc.voiceStats || {};
                }
                if (rMap instanceof Map) rMap = Object.fromEntries(rMap);
                if (vMap instanceof Map) vMap = Object.fromEntries(vMap);

                const targets = new Set([...Object.keys(rMap), ...Object.keys(vMap)]);
                for (const tid of targets) {
                    const key = [doc.userID, tid].sort().join(':');
                    if (!pairMap.has(key)) pairMap.set(key, { users: [doc.userID, tid].sort(), messages: 0, voiceMs: 0 });
                    const pair = pairMap.get(key);
                    pair.messages += rMap[tid] || 0;
                    pair.voiceMs += vMap[tid] || 0;
                }
            }

            const sortedPairs = [...pairMap.values()].sort((a, b) => (b.messages + b.voiceMs / 120000) - (a.messages + a.voiceMs / 120000));
            const totalPages = Math.max(1, Math.ceil(sortedPairs.length / PER_PAGE));
            state.page = Math.min(state.page, totalPages - 1);
            const pageItems = sortedPairs.slice(state.page * PER_PAGE, (state.page + 1) * PER_PAGE);
            const startIdx = state.page * PER_PAGE;

            const container = new ContainerBuilder()
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## ${e('Arrow')} Sunucu Geneli — ${e('Konfeti')} En İyi Dostlar\n` +
                                `-# ${e('reply')} Sunucunun en çok etkileşimde bulunan ikilileri • ${periodLabel(state.period)}`
                            )
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({ media: { url: g.iconURL({ size: 128 }) || 'https://cdn.discordapp.com/embed/avatars/0.png' } })
                        )
                );

            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

            if (pageItems.length === 0) {
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${e('Iptal')} Henüz yeterli etkileşim verisi bulunmuyor.`)
                );
            } else {
                for (let i = 0; i < pageItems.length; i++) {
                    const { users, messages, voiceMs } = pageItems[i];
                    const idx = startIdx + i;
                    const parts = [];
                    if (messages > 0) parts.push(`${e('mesaj')} **${messages}** mesaj`);
                    if (voiceMs > 0) parts.push(`${e('ses')} **${formatVoice(voiceMs)}** birlikte`);
                    const detail = parts.length > 0 ? `\n-# ${e('reply')} ${parts.join(' • ')}` : '';

                    container.addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${getMedal(idx)} <@${users[0]}> & <@${users[1]}>${detail}`)
                    );
                    if (i < pageItems.length - 1) {
                        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                    }
                }
            }

            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# ${e('info')} ${ayarlar?.serverName || g.name} • Sunucu Sıralaması` +
                    (totalPages > 1 ? ` • Sayfa ${state.page + 1}/${totalPages}` : '')
                )
            );

            container.addActionRowComponents(buildTimeButtons());
            if (totalPages > 1) container.addActionRowComponents(buildPagination(totalPages));
            container.addActionRowComponents(buildCategoryMenu());

            return container;
        }

        // ─── UI Bileşenleri ───
        function buildTimeButtons() {
            return new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('fr_t_all').setLabel('Tüm Zamanlar')
                    .setEmoji(eId('saat') || '⏰').setStyle(state.period === 'all' ? ButtonStyle.Primary : ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('fr_t_weekly').setLabel('Bu Hafta')
                    .setEmoji(eId('Stat') || '📊').setStyle(state.period === 'weekly' ? ButtonStyle.Primary : ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('fr_t_monthly').setLabel('Bu Ay')
                    .setEmoji(eId('AsagiList') || '📅').setStyle(state.period === 'monthly' ? ButtonStyle.Primary : ButtonStyle.Secondary)
            );
        }

        function buildPagination(totalPages) {
            return new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('fr_prev').setLabel('◀')
                    .setStyle(ButtonStyle.Secondary).setDisabled(state.page === 0),
                new ButtonBuilder().setCustomId('fr_page').setLabel(`${state.page + 1} / ${totalPages}`)
                    .setStyle(ButtonStyle.Secondary).setDisabled(true),
                new ButtonBuilder().setCustomId('fr_next').setLabel('▶')
                    .setStyle(ButtonStyle.Secondary).setDisabled(state.page >= totalPages - 1)
            );
        }

        function buildCategoryMenu() {
            return new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('fr_category')
                    .setPlaceholder('Kategori seçin...')
                    .setOptions([
                        { label: 'Genel Sıralama', value: 'general', description: 'Mesaj ve ses birlikte', emoji: { id: eId('kupaAltin') } },
                        { label: 'Mesaj Sıralaması', value: 'message', description: 'En çok mesajlaştığın kişiler', emoji: { id: eId('mesaj') } },
                        { label: 'Ses Sıralaması', value: 'voice', description: 'En çok seste birlikte olduklarınız', emoji: { id: eId('ses') } },
                        { label: 'Sunucu Geneli', value: 'server', description: 'Sunucunun en iyi dostları', emoji: { id: eId('liderlik') } }
                    ])
            );
        }

        // ─── BFF Card'ı panele ekle ───
        async function attachBFFCard(panel) {
            if (state.category !== 'general' || state.page !== 0) return null;
            const buf = await buildBFFCard();
            if (!buf) return null;
            panel.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            panel.addMediaGalleryComponents(
                new MediaGalleryBuilder().addItems([{ media: { url: 'attachment://bff-card.png' } }])
            );
            return buf;
        }

        // ─── Gönder & Collector ───
        const panel = await buildPanel();
        const bffBuf = await attachBFFCard(panel);

        const sendOpts = {
            components: [panel],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        };
        if (bffBuf) sendOpts.files = [new AttachmentBuilder(bffBuf, { name: 'bff-card.png' })];

        const msg = await message.channel.send(sendOpts).catch(() => null);
        if (!msg) return;

        const filter = (i) => i.user.id === message.author.id;
        const collector = msg.createMessageComponentCollector({ filter, time: 120000 });

        collector.on('collect', async (i) => {
            collector.resetTimer();

            if (i.customId === 'fr_category') {
                state.category = i.values[0]; state.page = 0;
            } else if (i.customId === 'fr_t_all') {
                state.period = 'all'; state.page = 0;
            } else if (i.customId === 'fr_t_weekly') {
                state.period = 'weekly'; state.page = 0;
            } else if (i.customId === 'fr_t_monthly') {
                state.period = 'monthly'; state.page = 0;
            } else if (i.customId === 'fr_prev') {
                state.page = Math.max(0, state.page - 1);
            } else if (i.customId === 'fr_next') {
                state.page++;
            }

            const newPanel = await buildPanel();
            const newBffBuf = await attachBFFCard(newPanel);
            const updateOpts = { components: [newPanel], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
            if (newBffBuf) updateOpts.files = [new AttachmentBuilder(newBffBuf, { name: 'bff-card.png' })];
            else updateOpts.files = [];
            i.update(updateOpts).catch(() => msg.edit(updateOpts).catch(() => {}));
        });

        collector.on('end', (_, reason) => {
            if (reason === 'closed') return;
            const end = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${e('Arrow')} Arkadaşlık Sistemi`))
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${e('Iptal')} İşlem süresi doldu.`));
            msg.edit({ components: [end], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => { });
        });
    }
};
