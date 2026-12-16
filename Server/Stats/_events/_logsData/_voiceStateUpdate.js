const { VoiceState, AuditLogEvent, EmbedBuilder, Collection } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const sendLog = require('../../../../Global/Functions/Logger.Helper');

// Süre takibi için Collection'lar
const streamingTimes = new Collection(); // streaming başlangıç zamanları
const cameraTimes = new Collection(); // kamera başlangıç zamanları
const voiceChannelTimes = new Collection(); // ses kanalı başlangıç zamanları
const voiceChannelMembers = new Collection(); // ses kanalındaki üyeler (kanal çıkışında gösterilmek için)
const loggedActions = new Collection(); // Son loglanan işlemler (tekrar loglanmayı engellemek için)

/**
 * @param {VoiceState} oldState
 * @param {VoiceState} newState 
 */

function formatDuration(ms) {
    if (!ms || ms < 0) return "0 saniye";
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
        return `${hours} saat ${minutes % 60} dakika`;
    } else if (minutes > 0) {
        return `${minutes} dakika ${seconds % 60} saniye`;
    } else {
        return `${seconds} saniye`;
    }
}

/**
 * Kullanıcının ses kanalına giriş zamanını getirir.
 * Önce Collection'da (bellekte) arar, yoksa veritabanındaki son 'KATILDI' kaydını kullanır.
 * Bu sayede bot restart sonrası bile doğru süre hesaplanır.
 * 
 * @param {string} memberId - Kullanıcı ID
 * @param {string} channelId - Kanal ID (opsiyonel, kontrol için)
 * @returns {Promise<number>} - Giriş timestamp'i veya şu anki zaman
 */
async function getVoiceStartTime(memberId, channelId = null) {
    // Önce Collection'da (bellekte) kontrol et
    const cachedTime = voiceChannelTimes.get(memberId);
    if (cachedTime) return cachedTime;
    
    // Collection'da yoksa veritabanından son 'KATILDI' kaydını bul
    try {
        const userData = await Users.findOne({ _id: memberId });
        if (userData && userData.Voices && userData.Voices.length > 0) {
            // Son 'KATILDI' kaydını bul (tersten arama)
            for (let i = userData.Voices.length - 1; i >= 0; i--) {
                const voiceEntry = userData.Voices[i];
                // KATILDI, DEĞİŞTİ ve TAŞINDI durumları başlangıç zamanı olarak kabul edilir
                const validStartStates = ["KATILDI", "DEĞİŞTİ", "TAŞINDI"];
                if (validStartStates.includes(voiceEntry.state)) {
                    // Eğer channelId belirtilmişse ve eşleşmiyorsa, 
                    // bu kayıttan sonra ayrılıp ayrılmadığını kontrol et
                    if (channelId && voiceEntry.channel && voiceEntry.channel !== channelId) {
                        // Bu kayıttan sonra ayrılmış mı kontrol et
                        const hasLeftSince = userData.Voices.slice(i + 1).some(
                            v => v.state === "AYRILDI" || v.state === "ÇIKARILDI"
                        );
                        // Ayrılmışsa bu kayıt eski kanala ait, devam et
                        // Ayrılmamışsa kullanıcı hala bu kanalda (channelId yanlış olabilir)
                        if (hasLeftSince) continue;
                    }
                    
                    // Bu kayıttan sonra bir ayrılma var mı kontrol et
                    const hasLeftSince = userData.Voices.slice(i + 1).some(
                        v => v.state === "AYRILDI" || v.state === "ÇIKARILDI"
                    );
                    // Eğer ayrılma varsa, kullanıcı şu an kanalda değil
                    // ama yine de bu zamanı kullan (restart sonrası ilk event)
                    
                    const dbTime = voiceEntry.date;
                    // Geçerli bir timestamp mi kontrol et
                    if (dbTime && typeof dbTime === 'number' && dbTime > 0) {
                        // Bulunan zamanı Collection'a da kaydet (gelecek için)
                        voiceChannelTimes.set(memberId, dbTime);
                        return dbTime;
                    }
                }
            }
        }
    } catch (err) {
        console.error(`[VoiceLog] Veritabanından süre alma hatası (${memberId}):`, err.message);
    }
    
    // Hiçbir kayıt bulunamazsa şu anki zamanı döndür
    // (Bu durumda süre 0 gösterilecek)
    const now = Date.now();
    voiceChannelTimes.set(memberId, now);
    return now;
}

/**
 * Yayın başlangıç zamanını getirir.
 * 
 * @param {string} memberId - Kullanıcı ID
 * @returns {Promise<number>} - Yayın başlangıç timestamp'i
 */
async function getStreamingStartTime(memberId) {
    const cachedTime = streamingTimes.get(memberId);
    if (cachedTime) return cachedTime;
    
    try {
        const userData = await Users.findOne({ _id: memberId });
        if (userData && userData.Voices && userData.Voices.length > 0) {
            for (let i = userData.Voices.length - 1; i >= 0; i--) {
                const voiceEntry = userData.Voices[i];
                if (voiceEntry.state === "YAYIN AÇTI") {
                    const hasClosedSince = userData.Voices.slice(i + 1).some(
                        v => v.state === "YAYIN KAPATTI"
                    );
                    if (hasClosedSince) continue;
                    
                    if (voiceEntry.date && typeof voiceEntry.date === 'number' && voiceEntry.date > 0) {
                        streamingTimes.set(memberId, voiceEntry.date);
                        return voiceEntry.date;
                    }
                }
            }
        }
    } catch (err) {
        console.error(`[VoiceLog] Yayın süresi alma hatası (${memberId}):`, err.message);
    }
    
    const now = Date.now();
    streamingTimes.set(memberId, now);
    return now;
}

/**
 * Kamera başlangıç zamanını getirir.
 * 
 * @param {string} memberId - Kullanıcı ID
 * @returns {Promise<number>} - Kamera başlangıç timestamp'i
 */
async function getCameraStartTime(memberId) {
    const cachedTime = cameraTimes.get(memberId);
    if (cachedTime) return cachedTime;
    
    try {
        const userData = await Users.findOne({ _id: memberId });
        if (userData && userData.Voices && userData.Voices.length > 0) {
            for (let i = userData.Voices.length - 1; i >= 0; i--) {
                const voiceEntry = userData.Voices[i];
                if (voiceEntry.state === "KAMERA AÇTI") {
                    const hasClosedSince = userData.Voices.slice(i + 1).some(
                        v => v.state === "KAMERA KAPATTI"
                    );
                    if (hasClosedSince) continue;
                    
                    if (voiceEntry.date && typeof voiceEntry.date === 'number' && voiceEntry.date > 0) {
                        cameraTimes.set(memberId, voiceEntry.date);
                        return voiceEntry.date;
                    }
                }
            }
        }
    } catch (err) {
        console.error(`[VoiceLog] Kamera süresi alma hatası (${memberId}):`, err.message);
    }
    
    const now = Date.now();
    cameraTimes.set(memberId, now);
    return now;
}

module.exports = async (oldState, newState) => {
        let logKanali = newState.guild.kanalBul("ses-log")
        if(!logKanali) return;
        let uye = oldState.guild.members.cache.get(oldState.member.id) || newState.guild.members.cache.get(newState.member.id)
        if(!uye) return;
        // Bot kontrolü - botların logunu atma
        if(uye.user.bot) return;
        if (!oldState.channelId && newState.channelId) {
            const joinKey = `join-${newState.member.id}-${newState.channelId}`;
            if (loggedActions.has(joinKey)) return;
            loggedActions.set(joinKey, true);
            setTimeout(() => loggedActions.delete(joinKey), 5000);
            
            // Ses kanalı başlangıç zamanını ve üyeleri kaydet
            const channel = newState.guild.channels.cache.get(newState.channelId);
            voiceChannelTimes.set(newState.member.id, Date.now());
            
            // Kanalda kimler var - kaydet (botlar dahil, kendi hariç)
            let kanalUyeleriList = [];
            if (channel && channel.members) {
                kanalUyeleriList = channel.members.filter(m => m.id !== newState.member.id).map(m => m.user.username);
                voiceChannelMembers.set(newState.member.id, kanalUyeleriList);
            }
            
            await Users.updateOne({_id: newState.id}, {$push: {"Voices": {
                channel: newState.channelId,
                date: Date.now(),
                state: "KATILDI"
            }}}, {upsert: true})
            
            // Kanalda kimler var - gösterim için (kendi hariç)
            let kanalUyeleri = [];
            if (channel && channel.members) {
                kanalUyeleri = Array.from(channel.members.filter(m => m.id !== uye.id).values()).slice(0, 10).map(m => `<@${m.user.id}> (${m.user.id})`);
            }
            
            const katilmaEmbed = new EmbedBuilder()
                .setAuthor({ name: `${uye.user.username}`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                .setColor("Green")
                .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                .setDescription(`**${uye}** (\`${uye.user.id}\`) adlı üye sesli kanala katıldı.`)
                .addFields(
                    { name: "Kanal", value: `${channel ? `<#${channel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                    { name: "Kullanıcı", value: `${uye}`, inline: true },
                    { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true },
                    { name: `Kanalda Bulunanlar (${channel && channel.members ? channel.members.filter(m => m.id !== uye.id).size : 0})`, value: kanalUyeleri.length > 0 ? kanalUyeleri.join("\n") : "Kimse yok", inline: false }
                )
                .setFooter({ text: `ID: ${uye.user.id}` })
                .setTimestamp();
            sendLog({ guildID: newState.guild.id, channelName: "ses-log", content: { embeds: [katilmaEmbed] }, type: "embed" }).catch();
        }
        if (oldState.channelId && !newState.channelId) {
            const leaveKey = `leave-${oldState.member.id}-${oldState.channelId}`;
            if (loggedActions.has(leaveKey)) return;
            loggedActions.set(leaveKey, true);
            setTimeout(() => loggedActions.delete(leaveKey), 5000);
            
            // Audit log kontrolü - başkası tarafından çıkarıldı mı?
            let disconnectEntry = await oldState.guild.fetchAuditLogs({ 
                limit: 20, 
                type: AuditLogEvent.MemberDisconnect 
            }).then(audit => {
                const now = Date.now();
                return audit.entries.find(entry => {
                    if (!entry) {
                        return false;
                    }
                    const timeDiff = now - entry.createdTimestamp;
                    // Sadece son 15 saniye içindeki entry'leri kontrol et
                    if (timeDiff >= 15000 || timeDiff < 0) {
                        return false;
                    }
                    // Executor kontrolü - kullanıcının kendisi veya bot olmamalı
                    if (!entry.executor || entry.executor.id === oldState.member.id || entry.executor.id === client.user.id) {
                        return false;
                    }
                    // Target ID kontrolü - entry.target veya entry.targetId kullan
                    const targetId = entry.target?.id || entry.target?.user?.id || entry.target?.userId || entry.targetId;
                    // Target ID yoksa bile executor varsa ve kullanıcının kendisi değilse entry'yi kabul et
                    if (targetId && targetId !== oldState.member.id) {
                        return false;
                    }
                    // Target ID varsa ve eşleşiyorsa kabul et
                    if (targetId === oldState.member.id) {
                        return true;
                    }
                    return false;
                });
            }).catch(() => null);
            
            // MEMBER_MOVE ile channel null kontrolü
            if (!disconnectEntry) {
                disconnectEntry = await oldState.guild.fetchAuditLogs({ 
                    limit: 20, 
                    type: AuditLogEvent.MemberMove 
                }).then(audit => {
                    const now = Date.now();
                    return audit.entries.find(entry => {
                        if (!entry) {
                            return false;
                        }
                        const timeDiff = now - entry.createdTimestamp;
                        // Sadece son 15 saniye içindeki entry'leri kontrol et
                        if (timeDiff >= 15000 || timeDiff < 0) {
                            return false;
                        }
                        // Executor kontrolü - kullanıcının kendisi veya bot olmamalı
                        if (!entry.executor || entry.executor.id === oldState.member.id || entry.executor.id === client.user.id) {
                            return false;
                        }
                        // Channel null kontrolü - eski kanal eşleşmeli
                        let entryOldChannel = null;
                        let entryNewChannel = null;
                        
                        if (entry.changes && entry.changes.length > 0) {
                            const channelChange = entry.changes.find(change => 
                                (change.key === 'channel_id' || change.key === 'channel')
                            );
                            if (channelChange) {
                                entryOldChannel = channelChange.old;
                                entryNewChannel = channelChange.new;
                            }
                        }
                        
                        // Eğer changes'de yoksa extra'dan kontrol et
                        if (!entryOldChannel && entry.extra && entry.extra.channel) {
                            entryOldChannel = entry.extra.channel.id;
                            entryNewChannel = null; // Disconnect için yeni kanal null olmalı
                        }
                        
                        // Eski kanal eşleşmeli ve yeni kanal null olmalı
                        if (entryOldChannel === oldState.channelId && (entryNewChannel === null || entryNewChannel === undefined)) {
                            return true;
                        }
                        
                        return false;
                    });
                }).catch(() => null);
            }
            
            // Ses kanalı süresini hesapla - veritabanı destekli
            const voiceBaslangic = await getVoiceStartTime(oldState.member.id, oldState.channelId);
            const voiceSuresi = Date.now() - voiceBaslangic;
            
            // Kanalda kimler vardı (kaydedilmiş liste)
            const kanalUyeleriList = voiceChannelMembers.get(oldState.member.id) || [];
            
            // Kanal ayrıldığında süre takibini temizle
            streamingTimes.delete(oldState.member.id);
            cameraTimes.delete(oldState.member.id);
            voiceChannelTimes.delete(oldState.member.id);
            voiceChannelMembers.delete(oldState.member.id);
            
            await Users.updateOne({_id: oldState.id}, {$push: {"Voices": {
                channel: oldState.channelId,
                date: Date.now(),
                state: disconnectEntry ? "ÇIKARILDI" : "AYRILDI"
            }}}, {upsert: true});
            
            if (disconnectEntry && disconnectEntry.executor && disconnectEntry.executor.id !== oldState.member.id && disconnectEntry.executor.id !== client.user.id) {
                // Aynı işlem daha önce loglandı mı kontrol et
                const actionKey = `disconnect-${oldState.member.id}-${disconnectEntry.executor.id}-${oldState.channelId}`;
                if (loggedActions.has(actionKey)) {
                    return; // Bu işlem zaten loglandı, tekrar loglama
                }
                
                // İşlemi kaydet (5 saniye sonra otomatik silinir)
                loggedActions.set(actionKey, true);
                setTimeout(() => loggedActions.delete(actionKey), 5000);
                
                // Başkası tarafından çıkarıldı - bkes kanalına gönder
                let executor = oldState.guild.members.cache.get(disconnectEntry.executor.id);
                if (!executor) {
                    try {
                        executor = await oldState.guild.members.fetch(disconnectEntry.executor.id);
                    } catch {
                        executor = { user: { username: disconnectEntry.executor.username || "Bilinmeyen", id: disconnectEntry.executor.id } };
                    }
                }
                
                const oldChannel = oldState.guild.channels.cache.get(oldState.channelId);
                // Kanalda bulunanları formatla - alt alta, etiket ve ID ile
                let kanalUyeleriGoster = [];
                if (oldChannel && oldChannel.members) {
                    kanalUyeleriGoster = Array.from(oldChannel.members.filter(m => m.id !== uye.id).values()).slice(0, 10).map(m => `<@${m.user.id}> (${m.user.id})`);
                }
                
                const executorName = executor.user ? executor.user.username : executor.username || "Bilinmeyen";
                const disconnectedUserName = uye.user.username;
                const cikarilmaEmbed = new EmbedBuilder()
                    .setAuthor({ name: `Bağlantı Kesildi`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                    .setColor("Red")
                    .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                    .setDescription(`**${executorName}** disconnected **${disconnectedUserName}** from voice`)
                    .addFields(
                        { name: "Kullanıcı", value: `${uye}`, inline: true },
                        { name: "Kanal", value: `${oldChannel ? `<#${oldChannel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                        { name: "Ses Süresi", value: formatDuration(voiceSuresi), inline: true },
                        { name: "İşlemi Yapan", value: `${executor.user ? executor.user : executor.username || "Bilinmeyen"}`, inline: true },
                        { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true },
                        { name: "Sebep", value: `Yetkili tarafından çıkarıldı`, inline: true },
                        { name: `Kanalda Bulunanlar (${kanalUyeleriGoster.length})`, value: kanalUyeleriGoster.length > 0 ? kanalUyeleriGoster.join("\n") : "Kimse yok", inline: false }
                    )
                    .setFooter({ text: `Kullanıcı ID: ${uye.user.id} | Yetkili ID: ${disconnectEntry.executor.id}` })
                    .setTimestamp();
                
                // Başkası tarafından çıkarıldı logu - logger botuna gönder
                sendLog({ guildID: oldState.guild.id, channelName: "bkes-log", content: { embeds: [cikarilmaEmbed] }, type: "embed" }).catch(() => {});
            } else {
                // Kendi kendine ayrıldı
                const oldChannel = oldState.guild.channels.cache.get(oldState.channelId);
                // Kanalda bulunanları formatla - alt alta, etiket ve ID ile
                let kanalUyeleriGoster = [];
                if (oldChannel && oldChannel.members) {
                    kanalUyeleriGoster = Array.from(oldChannel.members.filter(m => m.id !== uye.id).values()).slice(0, 10).map(m => `<@${m.user.id}> (${m.user.id})`);
                }
                
                const ayrilmaEmbed = new EmbedBuilder()
                    .setAuthor({ name: `${uye.user.username}`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                    .setColor("Red")
                    .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                    .setDescription(`**${uye}** (\`${uye.user.id}\`) adlı üye sesli kanaldan ayrıldı.`)
                    .addFields(
                        { name: "Kullanıcı", value: `${uye}`, inline: true },
                        { name: "Kanal", value: `${oldChannel ? `<#${oldChannel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                        { name: "Ses Süresi", value: formatDuration(voiceSuresi), inline: true },
                        { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true },
                        { name: `Kanalda Bulunanlar (${kanalUyeleriGoster.length})`, value: kanalUyeleriGoster.length > 0 ? kanalUyeleriGoster.join("\n") : "Kimse yok", inline: false }
                    )
                    .setFooter({ text: `ID: ${uye.user.id}` })
                    .setTimestamp();
                sendLog({ guildID: oldState.guild.id, channelName: "ses-log", content: { embeds: [ayrilmaEmbed] }, type: "embed" }).catch();
            }
        }
        if(oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
            const moveKey = `move-${newState.member.id}-${oldState.channelId}-${newState.channelId}`;
            if (loggedActions.has(moveKey)) return;
            loggedActions.set(moveKey, true);
            setTimeout(() => loggedActions.delete(moveKey), 5000);
            
            // Eski kanaldaki süreyi hesapla - veritabanı destekli
            const eskiKanalBaslangic = await getVoiceStartTime(newState.member.id, oldState.channelId);
            const eskiKanalSuresi = Date.now() - eskiKanalBaslangic;
            
            // Yeni kanal için süre takibini güncelle
            voiceChannelTimes.set(newState.member.id, Date.now());
            
            // Yeni kanaldaki üyeleri kaydet (botlar dahil, kendi hariç)
            const newChannel = newState.guild.channels.cache.get(newState.channelId);
            if (newChannel && newChannel.members) {
                const yeniKanalUyeleri = Array.from(newChannel.members.filter(m => m.id !== newState.member.id).values()).map(m => m.user.username);
                voiceChannelMembers.set(newState.member.id, yeniKanalUyeleri);
            }
            
            // Audit log kontrolü - sadece çok yakın zamandaki ve doğru channel değişikliğini kontrol et
            let entry = await newState.guild.fetchAuditLogs({ 
                limit: 20, 
                type: AuditLogEvent.MemberMove 
            }).then(audit => {
                const now = Date.now();
                return audit.entries.find(entry => {
                    if (!entry) {
                        return false;
                    }
                    const timeDiff = now - entry.createdTimestamp;
                    // Sadece son 15 saniye içindeki entry'leri kontrol et
                    if (timeDiff >= 15000 || timeDiff < 0) {
                        return false;
                    }
                    // Executor kontrolü - kullanıcının kendisi veya bot olmamalı
                    if (!entry.executor || entry.executor.id === newState.member.id || entry.executor.id === client.user.id) {
                        return false;
                    }
                    
                    // Channel değişikliğini kontrol et - extra.channel.id yeni kanalı gösterir
                    let entryNewChannel = null;
                    
                    if (entry.changes && entry.changes.length > 0) {
                        const channelChange = entry.changes.find(change => 
                            change.key === 'channel_id' || change.key === 'channel'
                        );
                        if (channelChange) {
                            entryNewChannel = channelChange.new;
                        }
                    }
                    
                    // Eğer changes'de yoksa extra'dan kontrol et - extra.channel.id yeni kanal
                    if (!entryNewChannel && entry.extra && entry.extra.channel) {
                        entryNewChannel = entry.extra.channel.id;
                    }
                    
                    // Yeni kanal eşleşmeli (voiceStateUpdate event'indeki newState.channelId ile)
                    // Target ID yok ama extra.channel.id ile yeni kanalı biliyoruz
                    // Event'teki newState.member.id zaten hangi kullanıcının taşındığını gösteriyor
                    if (entryNewChannel === newState.channelId) {
                        return true;
                    }
                    
                    return false;
                });
            }).catch(() => null);
            
            // Entry bulundu ve executor kullanıcının kendisi veya bot değilse log at
            if(entry && entry.executor && entry.executor.id !== newState.member.id && entry.executor.id !== client.user.id) {
                // Aynı işlem daha önce loglandı mı kontrol et
                const executorId = entry.executor ? entry.executor.id : "unknown";
                const actionKey = `move-${newState.member.id}-${executorId}-${oldState.channelId}-${newState.channelId}`;
                if (loggedActions.has(actionKey)) {
                    return; // Bu işlem zaten loglandı, tekrar loglama
                }
                
                // İşlemi kaydet (5 saniye sonra otomatik silinir)
                loggedActions.set(actionKey, true);
                setTimeout(() => loggedActions.delete(actionKey), 5000);
                
                await Users.updateOne({_id: newState.id}, {$push: {"Voices": {
                    channel: newState.channelId,
                    date: Date.now(),
                    entry: entry.executor.id,
                    state: "TAŞINDI"
                }}}, {upsert: true})
                const oldChannel = oldState.guild.channels.cache.get(oldState.channelId);
                const executorMember = newState.guild.members.cache.get(entry.executor.id);
                
                // Yeni kanaldaki üyeler (botlar dahil, kendi hariç) - alt alta, etiket ve ID ile
                let yeniKanalUyeleri = [];
                if (newChannel && newChannel.members) {
                    yeniKanalUyeleri = Array.from(newChannel.members.filter(m => m.id !== newState.member.id).values()).slice(0, 10).map(m => `<@${m.user.id}> (${m.user.id})`);
                }
                
                const executorName = executorMember ? (executorMember.user ? executorMember.user.username : executorMember.username) : (entry.executor.username || "Bilinmeyen");
                const newChannelName = newChannel ? newChannel.name : "Bilinmeyen Kanal";
                const movedUserName = newState.member.user.username;
                const tasinmaEmbed = new EmbedBuilder()
                    .setAuthor({ name: `Kanal Taşındı`, iconURL: newState.member.user.displayAvatarURL({ dynamic: true }) })
                    .setColor("Blue")
                    .setThumbnail(newState.member.user.displayAvatarURL({ dynamic: true }))
                    .setDescription(`**${executorName}** moved **${movedUserName}** to ${newChannelName}`)
                    .addFields(
                        { name: "Kullanıcı", value: `${newState.member}`, inline: true },
                        { name: "Eski Kanal", value: `${oldChannel ? `<#${oldChannel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                        { name: "Yeni Kanal", value: `${newChannel ? `<#${newChannel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                        { name: "Eski Kanal Süresi", value: formatDuration(eskiKanalSuresi), inline: true },
                        { name: "İşlemi Yapan", value: `${executorMember ? executorMember : (entry.executor ? entry.executor.username : "Bilinmeyen")}`, inline: true },
                        { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true },
                        { name: `Yeni Kanalda Bulunanlar (${newChannel && newChannel.members ? newChannel.members.filter(m => m.id !== newState.member.id).size : 0})`, value: yeniKanalUyeleri.length > 0 ? yeniKanalUyeleri.join("\n") : "Kimse yok", inline: false }
                    )
                    .setFooter({ text: `Kullanıcı ID: ${newState.member.id} | Yetkili ID: ${entry.executor ? entry.executor.id : "Bilinmeyen"}` })
                    .setTimestamp();
                
                // Taşındı logu - logger botuna gönder
                sendLog({ guildID: oldState.guild.id, channelName: "taşı-log", content: { embeds: [tasinmaEmbed] }, type: "embed" }).catch(() => {});
            }
            if(!entry) {
                await Users.updateOne({_id: newState.id}, {$push: {"Voices": {
                    channel: newState.channelId,
                    date: Date.now(),
                    state: "DEĞİŞTİ"
                }}}, {upsert: true})
                const oldChannel = newState.guild.channels.cache.get(oldState.channelId);
                
                // Yeni kanaldaki üyeler (botlar dahil, kendi hariç) - alt alta, etiket ve ID ile
                let yeniKanalUyeleri = [];
                if (newChannel && newChannel.members) {
                    yeniKanalUyeleri = Array.from(newChannel.members.filter(m => m.id !== uye.id).values()).slice(0, 10).map(m => `<@${m.user.id}> (${m.user.id})`);
                }
                
                const degistirmeEmbed = new EmbedBuilder()
                    .setAuthor({ name: `${uye.user.username}`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                    .setColor("Blue")
                    .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                    .setDescription(`**${uye}** (\`${uye.user.id}\`) adlı üye ses kanalını değiştirdi.`)
                    .addFields(
                        { name: "Kullanıcı", value: `${uye}`, inline: true },
                        { name: "Eski Kanal", value: `${oldChannel ? `<#${oldChannel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                        { name: "Yeni Kanal", value: `${newChannel ? `<#${newChannel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                        { name: "Eski Kanal Süresi", value: formatDuration(eskiKanalSuresi), inline: true },
                        { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true },
                        { name: `Yeni Kanalda Bulunanlar (${yeniKanalUyeleri.length})`, value: yeniKanalUyeleri.length > 0 ? yeniKanalUyeleri.join("\n") : "Kimse yok", inline: false }
                    )
                    .setFooter({ text: `ID: ${uye.user.id}` })
                    .setTimestamp();
                sendLog({ guildID: oldState.guild.id, channelName: "ses-log", content: { embeds: [degistirmeEmbed] }, type: "embed" }).catch();
            }
        }
        if (oldState.channelId && newState.channelId && oldState.selfMute && !newState.selfMute && !newState.mute) {
            const actionKey = `selfmute-${newState.member.id}-off`;
            if (loggedActions.has(actionKey)) return;
            loggedActions.set(actionKey, true);
            setTimeout(() => loggedActions.delete(actionKey), 3000);
            
            await Users.updateOne({_id: newState.id}, {$push: {"Voices": {
                channel: newState.channelId,
                date: Date.now(),
                state: "MİKROFON AÇILDI"
            }}}, {upsert: true})
            const channel = newState.guild.channels.cache.get(newState.channelId);
            const mikrofonAcildiEmbed = new EmbedBuilder()
                .setAuthor({ name: `${uye.user.username}`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                .setColor("Green")
                .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                .setDescription(`**${uye}** (\`${uye.user.id}\`) adlı üye kendi susturmasını kaldırdı.`)
                .addFields(
                    { name: "Kullanıcı", value: `${uye}`, inline: true },
                    { name: "Kanal", value: `${channel ? `<#${channel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                    { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true }
                )
                .setFooter({ text: `ID: ${uye.user.id}` })
                .setTimestamp();
            sendLog({ guildID: oldState.guild.id, channelName: "ses-log", content: { embeds: [mikrofonAcildiEmbed] }, type: "embed" }).catch();
        }
        // Server mute kontrolü (sağ tıkla susturma)
        // Mute değişikliği veya selfMute false'a düşmesi (server mute selfMute'u override eder)
        const isSelfMuteOverride = oldState.selfMute && !newState.selfMute && newState.mute;
        const isMuteChange = oldState.mute !== newState.mute;
        
        if (oldState.channelId && newState.channelId && (isMuteChange || isSelfMuteOverride)) {
            // MEMBER_UPDATE audit log kontrolü
            let muteEntry = await newState.guild.fetchAuditLogs({ 
                limit: 20, 
                type: AuditLogEvent.MemberUpdate 
            }).then(audit => {
                const now = Date.now();
                return audit.entries.find(entry => {
                    if (!entry || !entry.target) return false;
                    const timeDiff = now - entry.createdTimestamp;
                    // Sadece son 5 saniye içindeki entry'leri kontrol et
                    if (timeDiff >= 5000 || timeDiff < 0) return false;
                    const targetId = entry.target.id || entry.target.user?.id || entry.targetId;
                    if (targetId !== newState.member.id) return false;
                    // Executor kontrolü - kullanıcının kendisi veya bot olmamalı
                    if (!entry.executor || entry.executor.id === newState.member.id || entry.executor.id === client.user.id) {
                        return false;
                    }
                    // Mute veya selfMute değişikliği kontrolü
                    if (entry.changes) {
                        const muteChange = entry.changes.find(change => 
                            (change.key === 'mute' || change.key === 'voice_mute')
                        );
                        const selfMuteChange = entry.changes.find(change => 
                            (change.key === 'self_mute')
                        );
                        // Mute değişikliği varsa
                        if (muteChange && muteChange.old !== muteChange.new) {
                            return true;
                        }
                        // SelfMute false'a düştüyse (server mute selfMute'u override etti)
                        if (selfMuteChange && selfMuteChange.old === true && selfMuteChange.new === false && newState.mute) {
                            return true;
                        }
                    }
                    // Eğer selfMute override durumu varsa ve changes yoksa bile executor kontrolü yeterli
                    if (isSelfMuteOverride) {
                        return true;
                    }
                    return false;
                });
            }).catch(() => null);
            
            // Eğer selfMute override durumu varsa ve audit log'da entry bulunamadıysa, 
            // tüm MemberUpdate entry'lerini kontrol et
            if (!muteEntry && isSelfMuteOverride) {
                muteEntry = await newState.guild.fetchAuditLogs({ 
                    limit: 20, 
                    type: AuditLogEvent.MemberUpdate 
                }).then(audit => {
                    const now = Date.now();
                    return audit.entries.find(entry => {
                        if (!entry || !entry.target) return false;
                        const timeDiff = now - entry.createdTimestamp;
                        if (timeDiff >= 5000 || timeDiff < 0) return false;
                        const targetId = entry.target.id || entry.target.user?.id || entry.targetId;
                        if (targetId !== newState.member.id) return false;
                        // Executor kontrolü - kullanıcının kendisi veya bot olmamalı
                        if (!entry.executor || entry.executor.id === newState.member.id || entry.executor.id === client.user.id) {
                            return false;
                        }
                        // SelfMute override durumunda herhangi bir MemberUpdate entry'si yeterli
                        return true;
                    });
                }).catch(() => null);
            }
            
            if (muteEntry && muteEntry.executor.id !== newState.member.id && muteEntry.executor.id !== client.user.id) {
                // Mute durumunu belirle: açıldı mı kapandı mı?
                // Audit log'dan mute change'i kontrol et
                let muted = false;
                if (muteEntry.changes) {
                    const muteChange = muteEntry.changes.find(change => 
                        (change.key === 'mute' || change.key === 'voice_mute')
                    );
                    if (muteChange) {
                        // Eğer new = true ise kapattı, new = false ise açtı
                        muted = muteChange.new === true;
                    } else {
                        // SelfMute false'a düştüyse (server mute selfMute'u override etti) → kapattı
                        const selfMuteChange = muteEntry.changes.find(change => 
                            (change.key === 'self_mute')
                        );
                        if (selfMuteChange && selfMuteChange.old === true && selfMuteChange.new === false && newState.mute) {
                            muted = true;
                        } else if (isSelfMuteOverride) {
                            // SelfMute override durumunda ve changes'de selfMute yoksa, newState.mute'a göre belirle
                            muted = newState.mute;
                        }
                    }
                } else {
                    // Eğer changes yoksa, selfMute override durumuna göre belirle
                    if (isSelfMuteOverride) {
                        muted = newState.mute; // Server mute selfMute'u override etti → kapattı
                    } else {
                        muted = newState.mute;
                    }
                }
                
                const actionKey = `mute-${newState.member.id}-${muteEntry.executor.id}-${muted ? 'mute' : 'unmute'}`;
                if (loggedActions.has(actionKey)) {
                    return; // Bu işlem zaten loglandı, tekrar loglama
                }
                
                // İşlemi kaydet (5 saniye sonra otomatik silinir)
                loggedActions.set(actionKey, true);
                setTimeout(() => loggedActions.delete(actionKey), 5000);
                
                // Başkası tarafından mute edildi/kaldırıldı
                await Users.updateOne({_id: newState.id}, {$push: {"Voices": {
                    channel: newState.channelId,
                    date: Date.now(),
                    state: muted ? "SESİ SUSTURULDU" : "SES SUSTURMASI KALDIRILDI"
                }}}, {upsert: true});
                
                const channel = newState.guild.channels.cache.get(newState.channelId);
                const executorMember = newState.guild.members.cache.get(muteEntry.executor.id);
                const executorName = executorMember ? executorMember.user.username : (muteEntry.executor.username || "Bilinmeyen");
                const actionText = muted ? "kapattı" : "açtı";
                
                const sesMuteEmbed = new EmbedBuilder()
                    .setAuthor({ name: `Ses ${muted ? "Susturuldu" : "Susturması Kaldırıldı"}`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                    .setColor(muted ? "Red" : "Green")
                    .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                    .setDescription(`**${executorName}** ${actionText} **${uye.user.username}**'in sesini.`)
                    .addFields(
                        { name: "Kullanıcı", value: `${uye}`, inline: true },
                        { name: "Kanal", value: `${channel ? `<#${channel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                        { name: "İşlemi Yapan", value: `${executorMember ? executorMember : executorName}`, inline: true },
                        { name: "Durum", value: muted ? "Susturuldu" : "Susturma Kaldırıldı", inline: true },
                        { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true }
                    )
                    .setFooter({ text: `Kullanıcı ID: ${uye.user.id} | Yetkili ID: ${muteEntry.executor.id}` })
                    .setTimestamp();
                
                // Ses mute logu - logger botuna gönder
                sendLog({ guildID: oldState.guild.id, channelName: "sesmute-log", content: { embeds: [sesMuteEmbed] }, type: "embed" }).catch(() => {});
                return;
            }
        }
        
        // Self mute kontrolü (kendi kendine susturma)
        if (oldState.channelId && newState.channelId && !oldState.selfMute && newState.selfMute) {
            const actionKey = `selfmute-${newState.member.id}-on`;
            if (loggedActions.has(actionKey)) return;
            loggedActions.set(actionKey, true);
            setTimeout(() => loggedActions.delete(actionKey), 3000);
            
            await Users.updateOne({_id: newState.id}, {$push: {"Voices": {
                channel: newState.channelId,
                date: Date.now(),
                state: "MİKROFON KAPATTI"
            }}}, {upsert: true})
            const channel = newState.guild.channels.cache.get(newState.channelId);
            const mikrofonKapandiEmbed = new EmbedBuilder()
                .setAuthor({ name: `${uye.user.username}`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                .setColor("Orange")
                .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                .setDescription(`**${uye}** (\`${uye.user.id}\`) adlı üye kendini susturdu.`)
                .addFields(
                    { name: "Kullanıcı", value: `${uye}`, inline: true },
                    { name: "Kanal", value: `${channel ? `<#${channel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                    { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true }
                )
                .setFooter({ text: `ID: ${uye.user.id}` })
                .setTimestamp();
            sendLog({ guildID: oldState.guild.id, channelName: "ses-log", content: { embeds: [mikrofonKapandiEmbed] }, type: "embed" }).catch();
        }
        // Server deaf kontrolü (sağ tıkla sağır yapma)
        if (oldState.channelId && oldState.deaf !== newState.deaf && newState.channelId) {
            // MEMBER_UPDATE audit log kontrolü
            let deafEntry = await newState.guild.fetchAuditLogs({ 
                limit: 5, 
                type: AuditLogEvent.MemberUpdate 
            }).then(audit => {
                const now = Date.now();
                return audit.entries.find(entry => {
                    if (!entry || !entry.target) return false;
                    const timeDiff = now - entry.createdTimestamp;
                    // Sadece son 2 saniye içindeki entry'leri kontrol et
                    if (timeDiff >= 2000 || timeDiff < 0) return false;
                    const targetId = entry.target.id || entry.target.user?.id;
                    if (targetId !== newState.member.id) return false;
                    // Deaf change kontrolü - değişiklik doğru olmalı ve executor kullanıcının kendisi olmamalı
                    if (entry.changes && entry.executor && entry.executor.id !== newState.member.id && entry.executor.id !== client.user.id) {
                        const deafChange = entry.changes.find(change => 
                            (change.key === 'deaf' || change.key === 'voice_deaf') &&
                            change.old === oldState.deaf &&
                            change.new === newState.deaf
                        );
                        if (deafChange) return true;
                    }
                    return false;
                });
            }).catch(() => null);
            
            if (deafEntry && deafEntry.executor.id !== newState.member.id && deafEntry.executor.id !== client.user.id) {
                // Aynı işlem daha önce loglandı mı kontrol et
                const actionKey = `deaf-${newState.member.id}-${deafEntry.executor.id}-${newState.deaf}`;
                if (loggedActions.has(actionKey)) {
                    return; // Bu işlem zaten loglandı, tekrar loglama
                }
                
                // İşlemi kaydet (5 saniye sonra otomatik silinir)
                loggedActions.set(actionKey, true);
                setTimeout(() => loggedActions.delete(actionKey), 5000);
                
                // Başkası tarafından deaf edildi/kaldırıldı
                await Users.updateOne({_id: newState.id}, {$push: {"Voices": {
                    channel: newState.channelId,
                    date: Date.now(),
                    state: newState.deaf ? "SAĞIR YAPILDI" : "SAĞIR YAPMA KALDIRILDI"
                }}}, {upsert: true});
                
                const channel = newState.guild.channels.cache.get(newState.channelId);
                const executorMember = newState.guild.members.cache.get(deafEntry.executor.id);
                const sesDeafEmbed = new EmbedBuilder()
                    .setAuthor({ name: `Sağır ${newState.deaf ? "Yapıldı" : "Yapma Kaldırıldı"}`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                    .setColor(newState.deaf ? "Red" : "Green")
                    .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                    .setDescription(`**${uye}** (\`${uye.user.id}\`) adlı üye ${newState.deaf ? "sağır yapıldı" : "sağır yapma kaldırıldı"}.`)
                    .addFields(
                        { name: "Kullanıcı", value: `${uye}`, inline: true },
                        { name: "Kanal", value: `${channel ? `<#${channel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                        { name: "İşlemi Yapan", value: `${executorMember ? executorMember : deafEntry.executor.username || "Bilinmeyen"}`, inline: true },
                        { name: "Durum", value: newState.deaf ? "Sağır Yapıldı" : "Sağır Yapma Kaldırıldı", inline: true },
                        { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true }
                    )
                    .setFooter({ text: `Kullanıcı ID: ${uye.user.id} | Yetkili ID: ${deafEntry.executor.id}` })
                    .setTimestamp();
                
                // Ses deaf logu - logger botuna gönder (mute ile aynı kanal)
                sendLog({ guildID: oldState.guild.id, channelName: "sesmute-log", content: { embeds: [sesDeafEmbed] }, type: "embed" }).catch(() => {});
                return;
            }
        }
        
        // Self deaf kontrolü (kendi kendine sağırlaştırma)
        if (oldState.channelId && newState.channelId && oldState.selfDeaf && !newState.selfDeaf) {
            const actionKey = `selfdeaf-${newState.member.id}-off`;
            if (loggedActions.has(actionKey)) return;
            loggedActions.set(actionKey, true);
            setTimeout(() => loggedActions.delete(actionKey), 3000);
            
            const channel = newState.guild.channels.cache.get(newState.channelId);
            const sagirlasmaKaldirildiEmbed = new EmbedBuilder()
                .setAuthor({ name: `${uye.user.username}`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                .setColor("Green")
                .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                .setDescription(`**${uye}** (\`${uye.user.id}\`) adlı üye kendi sağırlaştırmasını kaldırdı.`)
                .addFields(
                    { name: "Kullanıcı", value: `${uye}`, inline: true },
                    { name: "Kanal", value: `${channel ? `<#${channel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                    { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true }
                )
                .setFooter({ text: `ID: ${uye.user.id}` })
                .setTimestamp();
            sendLog({ guildID: oldState.guild.id, channelName: "ses-log", content: { embeds: [sagirlasmaKaldirildiEmbed] }, type: "embed" }).catch();
        }
        if (oldState.channelId && newState.channelId && !oldState.selfDeaf && newState.selfDeaf) {
            const actionKey = `selfdeaf-${newState.member.id}-on`;
            if (loggedActions.has(actionKey)) return;
            loggedActions.set(actionKey, true);
            setTimeout(() => loggedActions.delete(actionKey), 3000);
            
            const channel = newState.guild.channels.cache.get(newState.channelId);
            const sagirlasmaEmbed = new EmbedBuilder()
                .setAuthor({ name: `${uye.user.username}`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                .setColor("Orange")
                .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                .setDescription(`**${uye}** (\`${uye.user.id}\`) adlı üye kendini sağırlaştırdı.`)
                .addFields(
                    { name: "Kullanıcı", value: `${uye}`, inline: true },
                    { name: "Kanal", value: `${channel ? `<#${channel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                    { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true }
                )
                .setFooter({ text: `ID: ${uye.user.id}` })
                .setTimestamp();
            sendLog({ guildID: oldState.guild.id, channelName: "ses-log", content: { embeds: [sagirlasmaEmbed] }, type: "embed" }).catch();
        }
        if(oldState.channelId && !oldState.streaming && newState.channelId && newState.streaming) {
            const actionKey = `streaming-${newState.member.id}-on`;
            if (loggedActions.has(actionKey)) return;
            loggedActions.set(actionKey, true);
            setTimeout(() => loggedActions.delete(actionKey), 3000);
            
            // Yayın başlangıç zamanını kaydet
            streamingTimes.set(newState.member.id, Date.now());
            
            await Users.updateOne({_id: newState.id}, {$push: {"Voices": {
                channel: newState.channelId,
                date: Date.now(),
                state: "YAYIN AÇTI"
            }}}, {upsert: true})
            const channel = newState.guild.channels.cache.get(newState.channelId);
            // Kanalda kimler var (botlar dahil, kendi hariç) - alt alta, etiket ve ID ile
            let kanalUyeleri = [];
            if (channel && channel.members) {
                kanalUyeleri = Array.from(channel.members.filter(m => m.id !== uye.id).values()).slice(0, 10).map(m => `<@${m.user.id}> (${m.user.id})`);
            }
            
            const yayinAcildiEmbed = new EmbedBuilder()
                .setAuthor({ name: `Yayın Açıldı`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                .setColor("Purple")
                .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                .setDescription(`**${uye}** (\`${uye.user.id}\`) adlı üye ses kanalında yayın açtı.`)
                .addFields(
                    { name: "Kullanıcı", value: `${uye}`, inline: true },
                    { name: "Kanal", value: `${channel ? `<#${channel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                    { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true },
                    { name: `Kanalda Bulunanlar (${kanalUyeleri.length})`, value: kanalUyeleri.length > 0 ? kanalUyeleri.join("\n") : "Kimse yok", inline: false }
                )
                .setFooter({ text: `ID: ${uye.user.id}` })
                .setTimestamp();
            
            // Yayın açıldı logu "streamer-log" kanalına gönder
            sendLog({ guildID: oldState.guild.id, channelName: "streamer-log", content: { embeds: [yayinAcildiEmbed] }, type: "embed" }).catch(() => {});
        }
        
        if(oldState.channelId && oldState.streaming && newState.channelId && !newState.streaming) {
            const actionKey = `streaming-${newState.member.id}-off`;
            if (loggedActions.has(actionKey)) return;
            loggedActions.set(actionKey, true);
            setTimeout(() => loggedActions.delete(actionKey), 3000);
            
            // Yayın süresini hesapla - veritabanı destekli
            const yayinBaslangic = await getStreamingStartTime(newState.member.id);
            const yayinSuresi = Date.now() - yayinBaslangic;
            streamingTimes.delete(newState.member.id);
            
            await Users.updateOne({_id: newState.id}, {$push: {"Voices": {
                channel: newState.channelId,
                date: Date.now(),
                state: "YAYIN KAPATTI"
            }}}, {upsert: true})
            const channel = newState.guild.channels.cache.get(newState.channelId);
            const yayinKapandiEmbed = new EmbedBuilder()
                .setAuthor({ name: `Yayın Kapandı`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                .setColor("Purple")
                .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                .setDescription(`**${uye}** (\`${uye.user.id}\`) adlı üye ses kanalında yayını kapattı.`)
                .addFields(
                    { name: "Kullanıcı", value: `${uye}`, inline: true },
                    { name: "Kanal", value: `${channel ? `<#${channel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                    { name: "Yayın Süresi", value: formatDuration(yayinSuresi), inline: true },
                    { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true }
                )
                .setFooter({ text: `ID: ${uye.user.id}` })
                .setTimestamp();
            
            // Yayın kapandı logu "streamer-log" kanalına gönder
            sendLog({ guildID: oldState.guild.id, channelName: "streamer-log", content: { embeds: [yayinKapandiEmbed] }, type: "embed" }).catch(() => {});
        }
        if(oldState.channelId && !oldState.selfVideo && newState.channelId && newState.selfVideo) {
            const actionKey = `camera-${newState.member.id}-on`;
            if (loggedActions.has(actionKey)) return;
            loggedActions.set(actionKey, true);
            setTimeout(() => loggedActions.delete(actionKey), 3000);
            
            // Kamera başlangıç zamanını kaydet
            cameraTimes.set(newState.member.id, Date.now());
            
            await Users.updateOne({_id: newState.id}, {$push: {"Voices": {
                channel: newState.channelId,
                date: Date.now(),
                state: "KAMERA AÇTI"
            }}}, {upsert: true})
            const channel = newState.guild.channels.cache.get(newState.channelId);
            // Kanalda kimler var (botlar dahil, kendi hariç) - alt alta, etiket ve ID ile
            let kanalUyeleri = [];
            if (channel && channel.members) {
                kanalUyeleri = Array.from(channel.members.filter(m => m.id !== uye.id).values()).slice(0, 10).map(m => `<@${m.user.id}> (${m.user.id})`);
            }
            
            const kameraAcildiEmbed = new EmbedBuilder()
                .setAuthor({ name: `Kamera Açıldı`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                .setColor("Blue")
                .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                .setDescription(`**${uye}** (\`${uye.user.id}\`) adlı üye ses kanalında kamerasını açtı.`)
                .addFields(
                    { name: "Kullanıcı", value: `${uye}`, inline: true },
                    { name: "Kanal", value: `${channel ? `<#${channel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                    { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true },
                    { name: `Kanalda Bulunanlar (${kanalUyeleri.length})`, value: kanalUyeleri.length > 0 ? kanalUyeleri.join("\n") : "Kimse yok", inline: false }
                )
                .setFooter({ text: `ID: ${uye.user.id}` })
                .setTimestamp();
            
            // Kamera açıldı logu "streamer-log" kanalına gönder
            sendLog({ guildID: oldState.guild.id, channelName: "streamer-log", content: { embeds: [kameraAcildiEmbed] }, type: "embed" }).catch(() => {});
        } 
        if(oldState.channelId && oldState.selfVideo && newState.channelId && !newState.selfVideo) {
            const actionKey = `camera-${newState.member.id}-off`;
            if (loggedActions.has(actionKey)) return;
            loggedActions.set(actionKey, true);
            setTimeout(() => loggedActions.delete(actionKey), 3000);
            
            // Kamera süresini hesapla - veritabanı destekli
            const kameraBaslangic = await getCameraStartTime(newState.member.id);
            const kameraSuresi = Date.now() - kameraBaslangic;
            cameraTimes.delete(newState.member.id);
            
            await Users.updateOne({_id: newState.id}, {$push: {"Voices": {
                channel: newState.channelId,
                date: Date.now(),
                state: "KAMERA KAPATTI"
            }}}, {upsert: true})
            const channel = newState.guild.channels.cache.get(newState.channelId);
            const kameraKapandiEmbed = new EmbedBuilder()
                .setAuthor({ name: `Kamera Kapandı`, iconURL: uye.user.displayAvatarURL({ dynamic: true }) })
                .setColor("Blue")
                .setThumbnail(uye.user.displayAvatarURL({ dynamic: true }))
                .setDescription(`**${uye}** (\`${uye.user.id}\`) adlı üye ses kanalında kamerasını kapattı.`)
                .addFields(
                    { name: "Kullanıcı", value: `${uye}`, inline: true },
                    { name: "Kanal", value: `${channel ? `<#${channel.id}>` : "Bilinmeyen Kanal"}`, inline: true },
                    { name: "Kamera Süresi", value: formatDuration(kameraSuresi), inline: true },
                    { name: "Zaman", value: `<t:${String(Date.now()).slice(0, 10)}:R>`, inline: true }
                )
                .setFooter({ text: `ID: ${uye.user.id}` })
                .setTimestamp();
            
            // Kamera kapandı logu "streamer-log" kanalına gönder
            sendLog({ guildID: oldState.guild.id, channelName: "streamer-log", content: { embeds: [kameraKapandiEmbed] }, type: "embed" }).catch(() => {});
        } 
    }

module.exports.config = {
    Event: "voiceStateUpdate"
}
