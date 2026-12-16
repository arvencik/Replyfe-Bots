const { Events, ChannelType, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, UserSelectMenuBuilder, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder } = require("discord.js");
const StreamerSession = require('../../../../Global/Databases/Schemas/Plugins/Streamer.Session');
const STREAMER_LOCAS = require('../../../../Global/Databases/Schemas/Plugins/Streamer.Locas');
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

const { genEmbed } = require('../../../../Global/Init/Embed');
const emojiler = require('../../../../Global/Settings/_emojis.json');
const sistem = require('../../../../Global/Settings/_system.json');

async function isStreamerLocaChannel(channelId) {
    if (!channelId) return false;
    const loca = await STREAMER_LOCAS.findOne({ channelId }).lean();
    return !!loca;
}

function isExemptMember(member) {
    const owners = sistem.OWNERS || [];
    if (owners.includes(member.id)) return true;
    if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
    const staff = (global.ayarlar && global.ayarlar.staff) ? global.ayarlar.staff : [];
    if (staff.includes(member.id)) return true;
    const r = global.roller || {};
    if (r.kurucuRolleri && r.kurucuRolleri.some(x => member.roles.cache.has(x))) return true;
    return false;
}

// ── Public yayın taşıma zamanlayıcıları ──
const publicStreamTimers = new Map();

// ── Kanal bazlı kilit sistemi (race condition önleme) ──
const channelLocks = new Map();
async function withChannelLock(channelId, fn) {
    // Eğer aynı kanal için zaten bir işlem varsa, bitene kadar bekle
    while (channelLocks.has(channelId)) {
        await channelLocks.get(channelId);
    }
    let resolve;
    const promise = new Promise(r => (resolve = r));
    channelLocks.set(channelId, promise);
    try {
        return await fn();
    } finally {
        channelLocks.delete(channelId);
        resolve();
    }
}

// ── Stale session temizleme (bot başlangıcı) ──
let _cleanupDone = false;
async function cleanupStaleSessions(client) {
    if (_cleanupDone) return;
    _cleanupDone = true;
    try {
        const staleSessions = await StreamerSession.find({ isActive: true });
        if (staleSessions.length > 0) {
            for (const session of staleSessions) {
                try {
                    const channel = client.channels.cache.get(session.channelId);
                    // Gerçekten aktif bir yayın var mı doğrula
                    if (channel) {
                        const owner = channel.members.get(session.ownerId);
                        if (owner && owner.voice.streaming) {
                            // Owner hâlâ yayında, session'ı koru
                            continue;
                        }
                        // Owner yayında değil, status'u güncelle
                        const newStatus = channel.members.size > 0 ? 'Odada Kimse Oda Sahibi Değil' : null;
                        if (channel.setStatus) {
                            await channel.setStatus(newStatus).catch(() => {});
                        } else if (channel.setVoiceStatus) {
                            await channel.setVoiceStatus(newStatus).catch(() => {});
                        } else {
                            await client.rest.put(`/channels/${channel.id}/voice-status`, { body: { status: newStatus || '' } }).catch(() => {});
                        }
                        await closeSession(channel, session);
                    } else {
                        session.isActive = false;
                        await session.save();
                    }
                } catch (e) {}
            }
            const closedCount = staleSessions.filter(s => !s.isActive).length;
            if (closedCount > 0) {
                console.log(`[Streamer Cleanup] ${closedCount} adet eski aktif session temizlendi.`);
            }
        }
        // 12 saatten eski session'ları temizle (güvenlik ağı)
        const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);
        await StreamerSession.updateMany(
            { isActive: true, startTime: { $lt: twelveHoursAgo } },
            { $set: { isActive: false } }
        );
    } catch (e) {
        console.error('[Streamer Cleanup] Hata:', e);
    }
}

// ── Tüm aktif session'ları atomik kapat (duplikat temizleme) ─
async function closeAllSessionsForChannel(channelId) {
    return StreamerSession.updateMany(
        { channelId, isActive: true },
        { $set: { isActive: false } }
    );
}

function serializeChannelOverwrites(channel) {
    if (!channel || !channel.permissionOverwrites) return [];
    return channel.permissionOverwrites.cache.map(overwrite => ({
        id: overwrite.id,
        type: overwrite.type,
        allow: overwrite.allow.bitfield.toString(),
        deny: overwrite.deny.bitfield.toString()
    }));
}

async function restoreChannelPermissions(channel, overwrites) {
    if (!channel || !channel.permissionOverwrites) return;
    try {
        const normalized = (overwrites || []).map(overwrite => ({
            id: overwrite.id,
            type: overwrite.type,
            allow: typeof overwrite.allow === 'string' ? BigInt(overwrite.allow) : overwrite.allow,
            deny: typeof overwrite.deny === 'string' ? BigInt(overwrite.deny) : overwrite.deny
        }));
        await channel.permissionOverwrites.set(normalized).catch(() => {});
    } catch (error) {
        console.error('[Streamer] Kanal izinleri geri yüklenirken hata:', error);
    }
}

async function applySessionChannelPermissions(channel, session, streamerRoleId) {
    if (!channel || !session) return;
    if (streamerRoleId) {
        await channel.permissionOverwrites.edit(streamerRoleId, { Stream: false }).catch(() => {});
    }
    const allowedUsers = Array.from(new Set(session.allowedUsers || []));
    for (const userId of allowedUsers) {
        await channel.permissionOverwrites.edit(userId, { Stream: true }).catch(() => {});
    }
}

async function initializeSessionChannelPermissions(channel, session, streamerRoleId) {
    if (!channel || !session) return;
    await restoreChannelPermissions(channel, session.originalOverwrites || []);
    await applySessionChannelPermissions(channel, session, streamerRoleId);
}

async function saveSessionOriginalPermissions(channel, session) {
    if (!channel || !session) return;
    if (session.originalOverwrites && session.originalOverwrites.length > 0) return;
    session.originalOverwrites = serializeChannelOverwrites(channel);
    await session.save();
}

async function closeSession(channel, session) {
    if (!session) return;
    if (channel && session.originalOverwrites && session.originalOverwrites.length > 0) {
        await restoreChannelPermissions(channel, session.originalOverwrites);
    }
    session.isActive = false;
    await session.save();
}

module.exports = async (oldState, newState) => {
    if ((oldState.member && oldState.member.user.bot) || (newState.member && newState.member.user.bot)) return;

    // İlk voiceStateUpdate'de bir kez eski session'ları temizle
    await cleanupStaleSessions(oldState.guild.client);

    const guildSettings = await GUILD_SETTINGS.findOne({ guildID: oldState.guild.id });
    if (!guildSettings || !guildSettings.Ayarlar.StreamerSystem) return;

    const streamerCategory = guildSettings.Ayarlar.streamerKategorisi;
    const publicCategory = guildSettings.Ayarlar.publicKategorisi;
    const streamerRole = guildSettings.Ayarlar.streamerRolü;

    if (!streamerCategory) return;

    const isStreamingStart = !oldState.streaming && newState.streaming;
    const isStreamingEnd = oldState.streaming && !newState.streaming;
    const isJoining = !oldState.channelId && newState.channelId;
    const isLeaving = oldState.channelId && !newState.channelId;

    const setStatus = async (channel, status) => {
        try {
            if (channel.setStatus) {
                await channel.setStatus(status).catch(err => console.log('setStatus error', err));
            } else if (channel.setVoiceStatus) {
                await channel.setVoiceStatus(status).catch(err => console.log('setVoiceStatus error', err));
            } else {
                await (newState || oldState).guild.client.rest.put(`/channels/${channel.id}/voice-status`, { body: { status: status || '' } }).catch(() => { });
            }
        } catch (e) {
        }
    };

    // ── YAYIN BAŞLADI ──
    if (isStreamingStart) {
        const channel = newState.channel;
        if (!channel) return;

        if (publicCategory && channel.parentId === publicCategory) {
            const member = newState.member;
            if (isExemptMember(member)) return;
            // Önceki zamanlayıcı varsa temizle
            if (publicStreamTimers.has(member.id)) {
                clearTimeout(publicStreamTimers.get(member.id));
                publicStreamTimers.delete(member.id);
            }
            member.send({ content: `${newState.guild.emojiGöster(emojiler.Iptal)} | Public odalarda yayın açamazsınız. 1 dakika içinde yayıncı odasına taşınacaksınız.` }).catch(() => {});
            const timerId = setTimeout(async () => {
                publicStreamTimers.delete(member.id);
                // Kişi hâlâ sesli kanalda ve yayında mı kontrol et
                const freshMember = channel.guild.members.cache.get(member.id);
                if (!freshMember || !freshMember.voice.channelId || !freshMember.voice.streaming) return;

                const streamerChannels = channel.guild.channels.cache.filter(c => c.parentId === streamerCategory && c.type === ChannelType.GuildVoice && c.members.size === 0);
                const targetChannel = streamerChannels.first();
                if (targetChannel) {
                    await freshMember.voice.setChannel(targetChannel).catch(() => {});
                    freshMember.send({ content: `${newState.guild.emojiGöster(emojiler.Onay)} | Yayıncı odasına taşındınız: **${targetChannel.name}**` }).catch(() => {});
                } else {
                    freshMember.send({ content: `${newState.guild.emojiGöster(emojiler.Iptal)} | Boş yayıncı odası bulunamadı, lütfen bir yayıncı odasına geçin.` }).catch(() => {});
                }
            }, 60000);
            publicStreamTimers.set(member.id, timerId);
            return;
        }

        if (channel.parentId !== streamerCategory) return;
        if (await isStreamerLocaChannel(channel.id)) return;

        // Kanal kilidi ile race condition önleme
        await withChannelLock(channel.id, async () => {
            let session = await StreamerSession.findOne({ channelId: channel.id, isActive: true });

            // Eski session'ın sahibi hâlâ kanalda ve yayında mı kontrol et
            if (session) {
                const ownerInChannel = channel.members.get(session.ownerId);
                if (!ownerInChannel || !ownerInChannel.voice.streaming) {
                    // Sahip artık kanalda değil veya yayın yapmıyor — eski session'ı atomik kapat
                        await closeSession(channel, session);
                    await closeAllSessionsForChannel(channel.id);
                    await setStatus(channel, null);
                    const logChannel = oldState.guild.channels.cache.find(c => c.name.includes("streamer-log"));
                    if (logChannel) {
                        const embed = new genEmbed()
                            .setColor("DarkRed")
                            .setTitle("Streamer: Eski Session Temizlendi")
                            .setDescription(`Oda sahibi <@${session.ownerId}> artık kanalda yayın yapmadığı için eski session kapatıldı.`)
                            .addFields(
                                { name: "Oda", value: `\`${channel.name}\``, inline: true }
                            );
                        logChannel.send({ embeds: [embed] });
                    }
                    session = null; // Yeni session oluşturulacak
                }
            }

            if (!session) {
                // Yeni session oluşturmadan önce eski hepsini kapat (duplikat güvenliği)
                await closeAllSessionsForChannel(channel.id);

                const member = newState.member;
                session = new StreamerSession({
                    channelId: channel.id,
                    ownerId: member.id,
                    startTime: Date.now(),
                    allowedUsers: [member.id],
                    isActive: true
                });
                await session.save();
                await saveSessionOriginalPermissions(channel, session);
                await initializeSessionChannelPermissions(channel, session, streamerRole);
                await setStatus(channel, `📡 ${member.displayName} Aktif oda sahibidir!!!`);
                const logChannel = oldState.guild.channels.cache.find(c => c.name.includes("streamer-log"));
                if (logChannel) {
                    const logEmbed = new genEmbed()
                        .setColor("Purple")
                        .setTitle("Streamer: Yayın Başladı")
                        .setDescription(`**${member}** (\`${member.id}\`) kullanıcısı yayın açarak oda sahipliğini aldı.`)
                        .addFields(
                            { name: "Oda", value: `\`${channel.name}\``, inline: true },
                            { name: "Başlangıç", value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
                        );
                    logChannel.send({ embeds: [logEmbed] });
                }

            } else {
                if (!newState.member) return;
                if (session.ownerId !== newState.member.id && !session.allowedUsers.includes(newState.member.id) && !isExemptMember(newState.member)) {
                    // Kick öncesi session'ı bir kez daha doğrula (çift kontrol)
                    const freshSession = await StreamerSession.findOne({ channelId: channel.id, isActive: true });
                    if (!freshSession || freshSession.ownerId === newState.member.id || freshSession.allowedUsers.includes(newState.member.id)) {
                        // Session kapanmış veya izin verilmiş, kick yapma
                        return;
                    }

                    // Sahibi gerçekten hâlâ yayında mı son bir kontrol
                    const ownerStillValid = channel.members.get(freshSession.ownerId);
                    if (!ownerStillValid || !ownerStillValid.voice.streaming) {
                        // Owner artık yayında değil, session'ı kapat ve yeni kişiye sahiplik ver
                        await closeAllSessionsForChannel(channel.id);
                        const member = newState.member;
                        const newSession = new StreamerSession({
                            channelId: channel.id,
                            ownerId: member.id,
                            startTime: Date.now(),
                            allowedUsers: [member.id],
                            isActive: true
                        });
                        await newSession.save();
                        await saveSessionOriginalPermissions(channel, newSession);
                        await initializeSessionChannelPermissions(channel, newSession, streamerRole);
                        await setStatus(channel, `📡 ${member.displayName} Aktif oda sahibidir!!!`);
                        const logChannel = oldState.guild.channels.cache.find(c => c.name.includes("streamer-log"));
                        if (logChannel) {
                            const logEmbed = new genEmbed()
                                .setColor("Purple")
                                .setTitle("Streamer: Yayın Başladı (Eski Sahip Ayrılmış)")
                                .setDescription(`**${member}** (\`${member.id}\`) kullanıcısı yayın açarak oda sahipliğini aldı. (Eski sahip artık yayında değildi)`)
                                .addFields(
                                    { name: "Oda", value: `\`${channel.name}\``, inline: true },
                                    { name: "Başlangıç", value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
                                );
                            logChannel.send({ embeds: [logEmbed] });
                        }
                        return;
                    }

                    await newState.member.voice.setChannel(null);

                    const warningContent = `## ${newState.guild.emojiGöster(emojiler.Iptal)} Yayın İzni Gerekli
                
<#${channel.id}> odasında yayın açma izniniz bulunmuyor.

${newState.guild.emojiGöster(emojiler.tac)} **Oda Sahibi:**
<@${freshSession.ownerId}>

**İpucu:**
Yayın odasındaki panele giderek "İzin İste" butonunu kullanabilirsiniz.`;

                    const warningSection = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(warningContent)
                        )
                        .setThumbnailAccessory(
                            new ThumbnailBuilder({
                                media: {
                                    url: newState.guild.iconURL({ size: 512 })
                                }
                            })
                        );

                    const warningContainer = new ContainerBuilder()
                        .addSectionComponents(warningSection);

                    newState.member.send({ components: [warningContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                }
            }
        });
    }

    // ── YAYIN BİTTİ / KANALDAN AYRILDI / KANAL DEĞİŞTİRDİ ──
    const isChannelSwitch = oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId;

    // Public kanalda yayını kapattıysa veya ayrıldıysa zamanlayıcıyı iptal et
    if ((isStreamingEnd || isLeaving || isChannelSwitch) && oldState.member) {
        const memberId = oldState.member.id;
        if (publicStreamTimers.has(memberId)) {
            clearTimeout(publicStreamTimers.get(memberId));
            publicStreamTimers.delete(memberId);
        }
    }

    if (isStreamingEnd || isLeaving || isChannelSwitch) {
        const channel = oldState.channel;
        if (channel && channel.parentId === streamerCategory && !(await isStreamerLocaChannel(channel.id))) {

        // Kanal kilidi ile race condition önleme
        await withChannelLock(channel.id, async () => {
            let session = await StreamerSession.findOne({ channelId: channel.id, isActive: true });
            if (!session) {
                // Session yok ama kanal boşaldıysa status'u temizle
                if (channel.members.size === 0) {
                    await setStatus(channel, null);
                }
                return;
            }

            // Kanal tamamen boşaldıysa session'ı direkt kapat
            if (channel.members.size === 0) {
                await closeSession(channel, session);
                await closeAllSessionsForChannel(channel.id);
                await setStatus(channel, null);
                const logChannel = oldState.guild.channels.cache.find(c => c.name.includes("streamer-log"));
                if (logChannel) {
                    const duration = Math.floor((Date.now() - session.startTime) / 1000);
                    const minutes = Math.floor(duration / 60);
                    const embed = new genEmbed()
                        .setColor("DarkRed")
                        .setTitle("Streamer: Oda Boşaldı")
                        .setDescription(`Kanalda kimse kalmadığı için session otomatik kapatıldı.`)
                        .addFields(
                            { name: "Oda", value: `\`${channel.name}\``, inline: true },
                            { name: "Süre", value: `\`${minutes}\` dakika`, inline: true }
                        );
                    logChannel.send({ embeds: [embed] });
                }
                return;
            }

            if (session.ownerId === oldState.member.id) {
                // Owner ayrıldı veya yayını kapattı — yeni sahip ara
                // Öncelik 1: allowedUsers'da olan VE yayın yapan biri
                let newOwnerCandidate = channel.members.find(m =>
                    m.id !== oldState.member.id &&
                    !m.user.bot &&
                    session.allowedUsers.includes(m.id) &&
                    m.voice.streaming
                );

                // Öncelik 2: allowedUsers'da olmasa bile yayın yapan herhangi biri
                if (!newOwnerCandidate) {
                    newOwnerCandidate = channel.members.find(m =>
                        m.id !== oldState.member.id &&
                        !m.user.bot &&
                        m.voice.streaming
                    );
                }

                if (newOwnerCandidate) {
                    // Atomik güncelleme ile sahiplik devret (allowedUsers korunur)
                    await StreamerSession.findOneAndUpdate(
                        { channelId: channel.id, isActive: true },
                        {
                            $set: { ownerId: newOwnerCandidate.id },
                            $addToSet: { allowedUsers: newOwnerCandidate.id }
                        }
                    );
                    const updatedSession = await StreamerSession.findOne({ channelId: channel.id, isActive: true });
                    if (updatedSession) {
                        await applySessionChannelPermissions(channel, updatedSession, streamerRole);
                    }

                    await setStatus(channel, `📡 ${newOwnerCandidate.displayName} Aktif oda sahibidir!!!`);

                    const logChannel = oldState.guild.channels.cache.find(c => c.name.includes("streamer-log"));
                    if (logChannel) {
                        const logEmbed = new genEmbed()
                            .setColor("Orange")
                            .setTitle("Streamer: Sahiplik Devredildi")
                            .setDescription(`**${oldState.member}** ayrıldığı için oda sahipliği **${newOwnerCandidate}** kullanıcısına devredildi.`)
                            .addFields(
                                { name: "Yeni Sahip", value: `${newOwnerCandidate} (\`${newOwnerCandidate.id}\`)`, inline: true },
                                { name: "Oda", value: `\`${channel.name}\``, inline: true }
                            );
                        logChannel.send({ embeds: [logEmbed] });
                    }

                    newOwnerCandidate.send({ content: `${appEmoji("Mic") || "🎤"} | **${channel.name}** odasının sahipliği size devredildi. Artık odayı siz yönetiyorsunuz.` }).catch(() => { });

                } else {
                    await closeSession(channel, session);
                    await closeAllSessionsForChannel(channel.id);
                    // Kanalda hâlâ kişi varsa "Odada Kimse Oda Sahibi Değil" yaz, boşsa temizle
                    await setStatus(channel, channel.members.size > 0 ? 'Odada Kimse Oda Sahibi Değil' : null);
                    const logChannel = oldState.guild.channels.cache.find(c => c.name.includes("streamer-log"));
                    if (logChannel) {
                        const duration = Math.floor((Date.now() - session.startTime) / 1000);
                        const minutes = Math.floor(duration / 60);
                        const embed = new genEmbed()
                            .setColor("DarkRed")
                            .setTitle("Streamer: Yayın Sonlandı")
                            .setDescription(`${oldState.member} yayınını sonlandırdı ve oda sahipliği düştü.`)
                            .addFields(
                                { name: "Oda", value: `\`${channel.name}\``, inline: true },
                                { name: "Süre", value: `\`${minutes}\` dakika`, inline: true }
                            );
                        logChannel.send({ embeds: [embed] });
                    }
                }
            }
        });
        }
    }

    // ── KANAL DEĞİŞTİRME: Yeni kanala yayın session'ı oluştur ──
    if (isChannelSwitch && newState.streaming && !isStreamingStart) {
        const newChannel = newState.channel;
        if (newChannel && newChannel.parentId === streamerCategory && !(await isStreamerLocaChannel(newChannel.id))) {
            await withChannelLock(newChannel.id, async () => {
                let existingSession = await StreamerSession.findOne({ channelId: newChannel.id, isActive: true });

                // Mevcut geçerli session varsa izin kontrolü yap
                if (existingSession) {
                    const ownerInChannel = newChannel.members.get(existingSession.ownerId);
                    if (ownerInChannel && ownerInChannel.voice.streaming) {
                        // Geçerli session var — izinsiz kullanıcıyı çıkar
                        if (existingSession.ownerId !== newState.member.id && !existingSession.allowedUsers.includes(newState.member.id) && !isExemptMember(newState.member)) {
                            await newState.member.voice.setChannel(null).catch(() => {});
                            newState.member.send({ content: `Yayın izniniz bulunmadığı için kanaldan çıkarıldınız.` }).catch(() => {});
                        }
                        return;
                    }
                    // Geçersiz session — kapat
                    if (existingSession.originalOverwrites && existingSession.originalOverwrites.length > 0) {
                        await restoreChannelPermissions(newChannel, existingSession.originalOverwrites);
                    }
                    await closeSession(newChannel, existingSession);
                    await closeAllSessionsForChannel(newChannel.id);
                    await setStatus(newChannel, null);
                }

                // Yeni session oluştur
                await closeAllSessionsForChannel(newChannel.id); // duplikat güvenliği
                const member = newState.member;
                const session = new StreamerSession({
                    channelId: newChannel.id,
                    ownerId: member.id,
                    startTime: Date.now(),
                    allowedUsers: [member.id],
                    isActive: true
                });
                await session.save();
                await saveSessionOriginalPermissions(newChannel, session);
                    await initializeSessionChannelPermissions(newChannel, session, streamerRole);
                const logChannel = oldState.guild.channels.cache.find(c => c.name.includes("streamer-log"));
                if (logChannel) {
                    const logEmbed = new genEmbed()
                        .setColor("Purple")
                        .setTitle("Streamer: Yayın Başladı (Kanal Değişikliği)")
                        .setDescription(`**${member}** (\`${member.id}\`) başka kanaldan geçiş yaparak oda sahipliğini aldı.`)
                        .addFields(
                            { name: "Oda", value: `\`${newChannel.name}\``, inline: true },
                            { name: "Başlangıç", value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
                        );
                    logChannel.send({ embeds: [logEmbed] });
                }
            });
        }
    }

    // ── KANALA KATILMA: Yayıncı kategorisinde session yoksa status göster ──
    if (isJoining || isChannelSwitch) {
        const targetChannel = newState.channel;
        if (targetChannel && targetChannel.parentId === streamerCategory && !(await isStreamerLocaChannel(targetChannel.id))) {
            const existingSession = await StreamerSession.findOne({ channelId: targetChannel.id, isActive: true });
            if (!existingSession) {
                // Aktif session yok, kanalda en az 1 kişi var → "Odada Kimse Oda Sahibi Değil"
                if (targetChannel.members.size > 0) {
                    await setStatus(targetChannel, 'Odada Kimse Oda Sahibi Değil');
                }
            }
        }
    }
};
module.exports.syncSessionChannelPermissions = applySessionChannelPermissions;
module.exports.applySessionChannelPermissions = applySessionChannelPermissions;
module.exports.initializeSessionChannelPermissions = initializeSessionChannelPermissions;
module.exports.saveSessionOriginalPermissions = saveSessionOriginalPermissions;
module.exports.closeSession = closeSession;
module.exports.config = {
    Event: "voiceStateUpdate"
};
