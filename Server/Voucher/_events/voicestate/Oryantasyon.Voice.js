const { ChannelType, PermissionFlagsBits } = require("discord.js");
const emojiler = require('../../../../Global/Settings/_emojis.json');

// Oryantasyon "giriş" kanalı — buraya girince geçici kanal açılır
const ORY_TRIGGER_KANAL = '1499071973056188579';
// Oryantasyon ticketlarının açıldığı kategori (ticket kanalıyla aynı)
const ORY_KATEGORI = '1499071899026591957';
// Log kanalı
const ORY_LOG_KANAL = '1499094671383724094';

// Oluşturulan geçici kanallar → { channelId, deleteTimer }
const oryKanallar = new Map(); // userId → { channelId, deleteTimer }
// İşlemde olan üyeler (race condition önleme)
const oryIslemde = new Set();

module.exports = async (oldState, newState) => {
    if (!newState.guild) return;
    const guild = newState.guild;

    // Bot hareketlerini atla
    if (newState.member && newState.member.user.bot) return;
    if (oldState.member && oldState.member.user.bot) return;

    // ── Tetikleyici kanala girildi: geçici kanal aç ──
    if (newState.channelId === ORY_TRIGGER_KANAL && newState.member) {
        const member = newState.member;

        // Race condition: bu üye için zaten işlem yapılıyorsa atla
        if (oryIslemde.has(member.id)) return;
        oryIslemde.add(member.id);

        try {
            // Zaten bu üye için açık bir kanal var mı?
            if (oryKanallar.has(member.id)) {
                const existing = oryKanallar.get(member.id);
                if (existing.deleteTimer) clearTimeout(existing.deleteTimer);
                existing.deleteTimer = null;
                const ch = guild.channels.cache.get(existing.channelId);
                if (ch) {
                    await member.voice.setChannel(ch).catch(() => {});
                    return;
                }
            }

            const izinliRoller = guild.roles.cache.filter(r =>
                r.name === 'Oryantasyon Lideri' || r.name === 'Oryantasyon Denetleyicisi' || r.name === 'Oryantasyon Sorumlusu'
            );

            const permOverwrites = [
                { id: guild.id, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] },
                {
                    id: member.id,
                    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak]
                },
                {
                    id: guild.members.me.id,
                    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.MoveMembers, PermissionFlagsBits.ManageChannels]
                }
            ];

            izinliRoller.forEach(role => {
                permOverwrites.push({
                    id: role.id,
                    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.MuteMembers]
                });
            });

            const yeniKanal = await guild.channels.create({
                name: `Oryantasyon`,
                type: ChannelType.GuildVoice,
                parent: ORY_KATEGORI,
                permissionOverwrites: permOverwrites
            }).catch(() => null);

            if (!yeniKanal) return;

            // Önce map'e yaz, SONRA taşı — böylece taşıma sırasındaki voiceStateUpdate yakalanmaz
            oryKanallar.set(member.id, { channelId: yeniKanal.id, deleteTimer: null });

            await member.voice.setChannel(yeniKanal).catch(async () => {
                await yeniKanal.delete().catch(() => {});
                oryKanallar.delete(member.id);
                return;
            });

            // Log — sadece ses kanalına giriş, text logu atma
            const logKanal = guild.channels.cache.get(ORY_LOG_KANAL);
            if (logKanal) {
                logKanal.send({
                    content: `${guild.emojiGöster(emojiler.Onay)} ${member} (**${member.user.username}**) oryantasyon sesli kanalına girdi. Geçici kanal oluşturuldu: <#${yeniKanal.id}> — <t:${Math.floor(Date.now() / 1000)}:R>`
                }).catch(() => {});
            }
        } finally {
            // İşlem bitti, kilidi kaldır
            oryIslemde.delete(member.id);
        }

        return;
    }

    // ── Üye bir kanaldan ayrıldı ──
    if (oldState.channelId && !newState.channelId || (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId)) {
        const member = oldState.member;
        if (!member) return;

        const kayit = oryKanallar.get(member.id);
        if (!kayit) return;

        const eskiKanal = guild.channels.cache.get(kayit.channelId);

        // Üye geçici oryantasyon kanalındayken ayrıldı
        if (oldState.channelId === kayit.channelId) {
            // Önceki timer varsa iptal et
            if (kayit.deleteTimer) clearTimeout(kayit.deleteTimer);

            // Kanalda başka biri kalmadıysa 5 sn içinde sil, kaldıysa hemen izlemeyi bırak
            if (eskiKanal && eskiKanal.members.size > 0) {
                // Başka biri var, sadece map'ten çıkar
                oryKanallar.delete(member.id);
                return;
            }

            const timer = setTimeout(async () => {
                oryKanallar.delete(member.id);
                const ch = guild.channels.cache.get(kayit.channelId);
                if (ch) {
                    await ch.delete('Oryantasyon kanalı boşaldı').catch(() => {});
                }
            }, 5000);

            kayit.deleteTimer = timer;
            oryKanallar.set(member.id, kayit);
        }
    }
};

module.exports.config = {
    Event: "voiceStateUpdate"
};
