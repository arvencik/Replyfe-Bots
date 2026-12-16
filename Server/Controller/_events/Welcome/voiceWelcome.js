const Settings = require('../../../../Global/Settings/_system.json');
let { Arven, createVoiceAdapter } = require('../../Voices.Global.Client');
const { joinVoiceChannel, VoiceConnectionStatus, entersState } = require('@discordjs/voice');

// Bağlantı hazır olmadan gelen 'error' olayı dinleyicisiz kalırsa süreci çökertir; her bağlantıya baştan sessiz dinleyici eklenir
function safeJoin(options) {
    const connection = joinVoiceChannel(options);
    connection.on('error', () => { });
    return connection;
}
const { ActivityType, ChannelType } = require('discord.js');
const SettingsSchema = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

const tokens = Settings.TOKENS.WELCOME.WELCOMES;
const guildId = Settings.SERVER.ID;

// Global welcome clients array - restart için saklıyoruz
if (!global.welcomeClients) {
    global.welcomeClients = [];
}

module.exports = async () => {
    // Önceki welcome client'ları temizle (eğer varsa)
    if (global.welcomeClients && global.welcomeClients.length > 0) {
        console.log(`[Welcome] ${global.welcomeClients.length} adet eski welcome bot kapatılıyor...`);
        for (let oldClient of global.welcomeClients) {
            try {
                if (oldClient.voiceConnection) {
                    oldClient.voiceConnection.destroy();
                }
                if (oldClient.player) {
                    oldClient.player.stop();
                }
                await oldClient.destroy().catch(() => { });
            } catch (err) {
                console.error('[Welcome] Eski bot kapatılırken hata:', err);
            }
        }
        global.welcomeClients = [];
    }
    // Guild'i al ve ayarları çek
    const client = global.client;
    const guild = client?.guilds?.cache.get(guildId);
    if (!guild) {
        console.log("[Welcome] Sunucu bulunamadı, bir sonraki clientReady'de tekrar denenecek.");
        return;
    }

    // Database'den ayarları çek
    let _findServer = await SettingsSchema.findOne({ guildID: guildId });
    if (!_findServer) {
        console.log("[Welcome] Ayarlar bulunamadı!");
        return;
    }
    global._findServer = _findServer;
    const _set = _findServer.Ayarlar;

    // Welcome botların isKayıtsız/isStaff metodları için global ayarları set et
    if (_set) {
        global.ayarlar = global._settings = _set;
        global.roller = global._roles = _set;
    }

    // Welcome kategori ID'sini al (registerKategorisi kullan)
    const welcomeCategoryId = _set.registerKategorisi;

    if (!welcomeCategoryId) {
        console.log("[Welcome] registerKategorisi bulunamadı! Lütfen ayarlardan registerKategorisi belirleyin.");
        return;
    }

    // Kategorideki ses kanallarını al ve sırala
    const welcomeChannels = guild.channels.cache
        .filter(ch => ch.parentId === welcomeCategoryId && ch.type === ChannelType.GuildVoice)
        .sort((a, b) => a.position - b.position) // Pozisyon sırasına göre sırala
        .map(ch => ch.id);

    if (welcomeChannels.length === 0) {
        console.log(`[Welcome] ${welcomeCategoryId} kategorisinde ses kanalı bulunamadı!`);
        return;
    }

    console.log(`[Welcome] ${welcomeChannels.length} adet kanal bulundu, ${tokens.length} adet bot dağıtılacak.`);

    for (let index = 0; index < tokens.length; index++) {
        let token = tokens[index];
        // Sırayla kanalları dağıt (round-robin)
        let channelId = welcomeChannels[index % welcomeChannels.length];

        if (channelId) {
            // Closure içinde index'i sakla
            (function (botIndex, assignedChannelId) {
                let welcomeClient = new Arven();
                // Global array'e ekle
                global.welcomeClients.push(welcomeClient);

                welcomeClient.login(token).catch(err => {
                    console.log(`${botIndex + 1}. Satırdaki Token Arızalı!`);
                });

                welcomeClient._isReady = false; // Bot hazır olma durumu
                welcomeClient._isConnecting = false; // Voice bağlantısı kuruluyor mu?
                welcomeClient._lastReconnect = 0; // Son reconnect zamanı (cooldown için)
                // Bot başlatıldıktan sonra daha uzun bir süre bekle
                setTimeout(() => {
                    welcomeClient._isConnecting = false;
                    welcomeClient._isReady = true;
                }, 8000); // 8 saniye bekle (Controller botları için daha uzun)

                welcomeClient.on("voiceStateUpdate", async (oldState, newState) => {
                    // Bot hazır değilse, bağlantı kuruluyorsa veya cooldown süresindeyse görmezden gel
                    if (!welcomeClient._isReady || welcomeClient._isConnecting) return;
                    if (!oldState || !oldState.member || oldState.member.id !== welcomeClient.user.id) return;

                    // Cooldown kontrolü (son reconnect'ten 10 saniye geçmeli)
                    const now = Date.now();
                    if (now - welcomeClient._lastReconnect < 10000) return;

                    // Gerçekten sesten düştü mü kontrol et (oldState'de channel var, newState'de yok)
                    // Ayrıca oldState'in gerçekten bir voice channel olduğundan emin ol
                    if (oldState.channelId && !newState.channelId && oldState.channel) {
                        welcomeClient._lastReconnect = now;
                        require('../../../../Global/Init/Presence').apply(welcomeClient);
                        let guild = welcomeClient.guilds.cache.get(guildId);
                        if (!guild) return console.log("[Welcome] Sunucu yok!");

                        // Kategori kanallarını tekrar al (dinamik olması için)
                        let _findServer = await SettingsSchema.findOne({ guildID: guildId });
                        global._findServer = _findServer;
                        const _set = _findServer?.Ayarlar;
                        if (_set) {
                            global.ayarlar = global._settings = _set;
                            global.roller = global._roles = _set;
                        }
                        const welcomeCategoryId = _set?.registerKategorisi;
                        if (!welcomeCategoryId) return console.log("[Welcome] Kategori bulunamadı!");

                        const welcomeChannels = guild.channels.cache
                            .filter(ch => ch.parentId === welcomeCategoryId && ch.type === ChannelType.GuildVoice)
                            .sort((a, b) => a.position - b.position)
                            .map(ch => ch.id);

                        // Atanan kanalı direkt kullan
                        let Channel = global.Voice = guild.channels.cache.get(assignedChannelId);
                        if (!Channel) {
                            // Kanal bulunamazsa kategori kanallarını tekrar al ve aynı index'i kullan
                            const currentChannelId = welcomeChannels[botIndex % welcomeChannels.length];
                            Channel = global.Voice = guild.channels.cache.get(currentChannelId);
                            if (!Channel) return console.log(`[Welcome] Kanal bulunamadı! (ID: ${currentChannelId})`);
                        }
                        try {
                            welcomeClient._isConnecting = true;
                            welcomeClient.voiceConnection = await safeJoin({
                                channelId: Channel.id,
                                guildId: Channel.guild.id,
                                adapterCreator: createVoiceAdapter(welcomeClient, guildId),
                                group: welcomeClient.user.id
                            });
                            // Bağlantı kurulduktan sonra 5 saniye bekle, sonra event'leri aktif et
                            setTimeout(() => {
                                welcomeClient._isConnecting = false;
                            }, 5000);
                            // Connection hata event handler'ları ekle
                            welcomeClient.voiceConnection.on('error', (err) => {
                                if (err?.message && err.message.includes('IP discovery')) {
                                    return; // Bu hatayı görmezden gel
                                }
                                const errMsg = err?.message || (typeof err?.toString === 'function' ? err.toString() : String(err || 'Bilinmeyen hata'));
                                console.error('[Voice Connection] Hata:', errMsg);
                            });
                            welcomeClient.voiceConnection.on('stateChange', (oldState, newState) => {
                                if (newState.status === 'disconnected') {
                                    // Bağlantı kesildiğinde yeniden bağlanmayı dene
                                    welcomeClient._isConnecting = true;
                                    setTimeout(async () => {
                                        try {
                                            if (welcomeClient.voiceConnection) {
                                                welcomeClient.voiceConnection.destroy();
                                            }
                                            welcomeClient.voiceConnection = await safeJoin({
                                                channelId: Channel.id,
                                                guildId: Channel.guild.id,
                                                adapterCreator: createVoiceAdapter(welcomeClient, guildId),
                                                group: welcomeClient.user.id
                                            });
                                            setTimeout(() => {
                                                welcomeClient._isConnecting = false;
                                            }, 5000);
                                        } catch (retryErr) {
                                            welcomeClient._isConnecting = false;
                                            if (!retryErr?.message || !retryErr.message.includes('IP discovery')) {
                                                const retryErrMsg = retryErr?.message || (typeof retryErr?.toString === 'function' ? retryErr.toString() : String(retryErr || 'Bilinmeyen hata'));
                                                console.error('[Voice] Yeniden bağlanma hatası:', retryErrMsg);
                                            }
                                        }
                                    }, 3000);
                                }
                            });
                        } catch (err) {
                            welcomeClient._isConnecting = false;
                            if (err?.message && err.message.includes('IP discovery')) {
                                // Socket closed hatası - yeniden bağlanmayı dene
                                setTimeout(async () => {
                                    try {
                                        welcomeClient._isConnecting = true;
                                        welcomeClient.voiceConnection = await safeJoin({
                                            channelId: Channel.id,
                                            guildId: Channel.guild.id,
                                            adapterCreator: createVoiceAdapter(welcomeClient, guildId),
                                            group: welcomeClient.user.id
                                        });
                                        setTimeout(() => {
                                            welcomeClient._isConnecting = false;
                                        }, 5000);
                                    } catch (retryErr) {
                                        welcomeClient._isConnecting = false;
                                        if (!retryErr?.message || !retryErr.message.includes('IP discovery')) {
                                            const retryErrMsg = retryErr?.message || (typeof retryErr?.toString === 'function' ? retryErr.toString() : String(retryErr || 'Bilinmeyen hata'));
                                            console.error('[Voice] Yeniden bağlanma hatası:', retryErrMsg);
                                        }
                                    }
                                }, 2000);
                            } else {
                                const errMsg = err?.message || (typeof err?.toString === 'function' ? err.toString() : String(err || 'Bilinmeyen hata'));
                                console.error('[Voice] Bağlantı hatası:', errMsg);
                            }
                        }
                    }
                });

                welcomeClient.on('clientReady', async () => {
                    console.log(`[Welcome] ${welcomeClient.user.username} - Kanal: ${assignedChannelId} (Index: ${botIndex})`);
                    require('../../../../Global/Init/Presence').start(welcomeClient);
                    let guild = welcomeClient.guilds.cache.get(guildId);
                    if (!guild) return console.log("[Welcome] Sunucu yok!");

                    // Atanan kanalı direkt kullan
                    let Channel = global.Voice = guild.channels.cache.get(assignedChannelId);
                    if (!Channel) {
                        console.log(`[Welcome] Kanal bulunamadı! (ID: ${assignedChannelId}), kategori kanallarından tekrar seçiliyor...`);
                        // Kanal bulunamazsa kategori kanallarını tekrar al ve aynı index'i kullan
                        let _findServer = await SettingsSchema.findOne({ guildID: guildId });
                        global._findServer = _findServer;
                        const _set = _findServer?.Ayarlar;
                        if (_set) {
                            global.ayarlar = global._settings = _set;
                            global.roller = global._roles = _set;
                        }
                        const welcomeCategoryId = _set?.registerKategorisi;
                        if (!welcomeCategoryId) return console.log("[Welcome] Kategori bulunamadı!");

                        const welcomeChannels = guild.channels.cache
                            .filter(ch => ch.parentId === welcomeCategoryId && ch.type === ChannelType.GuildVoice)
                            .sort((a, b) => a.position - b.position)
                            .map(ch => ch.id);

                        const currentChannelId = welcomeChannels[botIndex % welcomeChannels.length];
                        Channel = global.Voice = guild.channels.cache.get(currentChannelId);
                        if (!Channel) return console.log(`[Welcome] Kanal bulunamadı! (ID: ${currentChannelId})`);
                    }
                    try {
                        welcomeClient._isConnecting = true;

                        // Restart sonrası bot hala kanalda olabilir - önce çıkış gönder
                        const currentVS = guild.members.cache.get(welcomeClient.user.id)?.voice;
                        if (currentVS?.channelId) {
                            try {
                                // null channel ile voice state update gönder (çıkış)
                                const ws = welcomeClient.ws.shards.first();
                                if (ws) {
                                    ws.send({ op: 4, d: { guild_id: guildId, channel_id: null, self_mute: false, self_deaf: false } });
                                    await new Promise(r => setTimeout(r, 1500));
                                }
                            } catch (e) { }
                        }

                        welcomeClient.voiceConnection = safeJoin({
                            channelId: Channel.id,
                            guildId: Channel.guild.id,
                            adapterCreator: createVoiceAdapter(welcomeClient, guildId),
                            group: welcomeClient.user.id
                        });
                        
                        // Connection ready olmasını bekle
                        await entersState(welcomeClient.voiceConnection, VoiceConnectionStatus.Ready, 15000);
                        // Bağlantı kurulduktan sonra 2 saniye bekle, sonra event'leri aktif et
                        setTimeout(() => {
                            welcomeClient._isConnecting = false;
                        }, 2000);
                        // Connection hata event handler'ları ekle
                        welcomeClient.voiceConnection.on('error', (err) => {
                            if (err?.message && err.message.includes('IP discovery')) {
                                return; // Bu hatayı görmezden gel
                            }
                            console.error('[Voice Connection] Hata:', err?.message || err?.toString() || 'Bilinmeyen hata');
                        });
                        welcomeClient.voiceConnection.on('stateChange', (oldState, newState) => {
                            if (newState.status === 'disconnected') {
                                // Bağlantı kesildiğinde yeniden bağlanmayı dene
                                welcomeClient._isConnecting = true;
                                setTimeout(async () => {
                                    try {
                                        if (welcomeClient.voiceConnection) {
                                            welcomeClient.voiceConnection.destroy();
                                        }
                                        welcomeClient.voiceConnection = await safeJoin({
                                            channelId: Channel.id,
                                            guildId: Channel.guild.id,
                                            adapterCreator: createVoiceAdapter(welcomeClient, guildId),
                                            group: welcomeClient.user.id
                                        });
                                        setTimeout(() => {
                                            welcomeClient._isConnecting = false;
                                        }, 5000);
                                        if (!Channel.hasStaff()) await welcomeClient._start(Channel.id);
                                        else welcomeClient.staffJoined = true, welcomeClient.playing = false, await welcomeClient._start(Channel.id);
                                    } catch (retryErr) {
                                        welcomeClient._isConnecting = false;
                                        if (!retryErr?.message || !retryErr.message.includes('IP discovery')) {
                                            console.error('[Voice] Yeniden bağlanma hatası:', retryErr?.message || retryErr?.toString() || 'Bilinmeyen hata');
                                        }
                                    }
                                }, 3000);
                            }
                        });
                        if (!Channel.hasStaff()) await welcomeClient._start(Channel.id);
                        else welcomeClient.staffJoined = true, welcomeClient.playing = false, await welcomeClient._start(Channel.id);
                    } catch (err) {
                        welcomeClient._isConnecting = false;
                        // IP discovery hatası veya 15 sn içinde hazır olamama (AbortError): bir kez daha dene
                        const retryable = (err?.message && (err.message.includes('IP discovery') || err.message.includes('aborted'))) || err?.name === 'AbortError';
                        if (retryable) {
                            setTimeout(async () => {
                                try {
                                    welcomeClient._isConnecting = true;
                                    try { welcomeClient.voiceConnection?.destroy(); } catch { }
                                    welcomeClient.voiceConnection = safeJoin({
                                        channelId: Channel.id,
                                        guildId: Channel.guild.id,
                                        adapterCreator: createVoiceAdapter(welcomeClient, guildId),
                                        group: welcomeClient.user.id
                                    });
                                                                        await entersState(welcomeClient.voiceConnection, VoiceConnectionStatus.Ready, 20000);
                                    setTimeout(() => {
                                        welcomeClient._isConnecting = false;
                                    }, 5000);
                                    if (!Channel.hasStaff()) await welcomeClient._start(Channel.id);
                                    else welcomeClient.staffJoined = true, welcomeClient.playing = false, await welcomeClient._start(Channel.id);
                                } catch (retryErr) {
                                    welcomeClient._isConnecting = false;
                                    const retryErrMsg = retryErr?.message || (typeof retryErr?.toString === 'function' ? retryErr.toString() : String(retryErr || 'Bilinmeyen hata'));
                                    console.error('[Voice] Yeniden bağlanma hatası:', retryErrMsg);
                                }
                            }, 2000);
                        } else {
                            const errMsg = err?.message || (typeof err?.toString === 'function' ? err.toString() : String(err || 'Bilinmeyen hata'));
                            console.error('[Voice] Bağlantı hatası:', errMsg);
                        }
                    }
                });

                welcomeClient.on('voiceStateUpdate', async (oldState, newState) => {
                    const botBranchId = assignedChannelId;
                    const guild = welcomeClient.guilds.cache.get(guildId);
                    if (!guild) return;

                    const channel = guild.channels.cache.get(botBranchId);
                    if (!channel) return;

                    // Yetkili girince bot susar
                    if (newState.channelId === botBranchId && newState.member.isStaff()) {
                        welcomeClient.staffJoined = true;
                        welcomeClient.player.stop();
                        return;
                    }

                    // Yetkili çıkınca (başka yetkili kalmadıysa) ses açılır
                    if (oldState.channelId === botBranchId && oldState.member.isStaff()) {
                        const hasOtherStaff = channel.members.some(m => m.id !== oldState.member.id && m.isStaff());
                        if (!hasOtherStaff) {
                            welcomeClient.staffJoined = false;
                            welcomeClient._start(botBranchId, true);
                        }
                        return;
                    }

                    // Kayıtsız girince ses açılır (eğer yetkili yoksa)
                    if (newState.channelId === botBranchId && newState.member.isKayıtsız()) {
                        const hasStaff = channel.members.some(m => m.isStaff());
                        if (!hasStaff) {
                            welcomeClient.staffJoined = false;
                            welcomeClient._start(botBranchId, true);
                        }
                        return;
                    }
                });
            })(index, channelId);
        }
    }
}

module.exports.config = {
    Event: "clientReady"
};

