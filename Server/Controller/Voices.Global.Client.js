const { Client, VoiceChannel, GuildMember, PermissionFlagsBits, GatewayIntentBits, Partials, Status } = require('discord.js');
let Settings = require('../../Global/Settings/_system.json');
const { createAudioPlayer, createAudioResource, NoSubscriberBehavior, AudioPlayerStatus, joinVoiceChannel, VoiceConnectionStatus, entersState } = require('@discordjs/voice');
const play = require('play-dl');

/**
 * Her welcome bot için ayrı adapter oluşturur.
 * discord.js'in default voiceAdapterCreator'ı guild ID başına tek adapter tutar,
 * bu yüzden aynı guild'e birden fazla bot bağlanınca çakışır.
 */
function createVoiceAdapter(client, guildId) {
    return (methods) => {
        // Her client için kendi adapter key'ini kullan
        const adapterKey = `${guildId}_${client.user?.id || Math.random()}`;

        // Bu client'ın VOICE_STATE_UPDATE ve VOICE_SERVER_UPDATE'lerini dinle
        const onVoiceServerUpdate = (data) => {
            if (data.guild_id === guildId) {
                methods.onVoiceServerUpdate(data);
            }
        };
        const onVoiceStateUpdate = (data) => {
            if (data.guild_id === guildId && data.user_id === client.user?.id) {
                methods.onVoiceStateUpdate(data);
            }
        };

        // Raw event'leri dinle - gateway'den gelen paketleri yakala
        client.ws.on('VOICE_SERVER_UPDATE', onVoiceServerUpdate);
        client.ws.on('VOICE_STATE_UPDATE', onVoiceStateUpdate);

        return {
            sendPayload: (data) => {
                const shard = client.ws.shards.first();
                if (!shard || shard.status !== Status.Ready) return false;
                shard.send(data);
                return true;
            },
            destroy: () => {
                client.ws.removeListener('VOICE_SERVER_UPDATE', onVoiceServerUpdate);
                client.ws.removeListener('VOICE_STATE_UPDATE', onVoiceStateUpdate);
            },
        };
    };
}

class Arven extends Client {
    constructor(options) {
        super({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMembers,
                GatewayIntentBits.GuildVoiceStates,
                GatewayIntentBits.GuildIntegrations
            ],
            partials: [Partials.Channel, Partials.GuildMember, Partials.User]
        });

        this.player = createAudioPlayer({
            inlineVolume: true,
            behaviors: {
                noSubscriber: NoSubscriberBehavior.Play,
            },
        });
        // Prevent memory leak warnings
        this.player.setMaxListeners(20);
        // const _sys = global.sistem || Settings;
        this.url = "" || null;
        this.local = true;
        this.file = require('path').join(__dirname, './_events/Welcome/ses.mp3');
        if (!this.local && (!this.url || typeof this.url !== 'string' || !this.url.trim())) {
            console.warn('[Voice] youtube URL tanımlı değil veya geçersiz. Ses sistemi çalışmayabilir.');
        }
        this.stream;
        this.message;
        this.channelId;
        this.playing;
        this.voiceConnection;
        this.staffJoined = false;

        this.on("guildUnavailable", async (guild) => { })
            .on("disconnect", () => { })
            .on("reconnecting", () => { })
            .on("error", (e) => console.log(e))
            .on("warn", (info) => console.log(info));

        process.on("unhandledRejection", (err) => {
            // play-dl trim() hatalarını yakala
            if (err?.message && (err.message.includes('Cannot read properties of undefined (reading \'trim\')') || err.message.includes('trim'))) {
                console.error('[Voice] URL hatası - Settings.youtube tanımlı değil veya geçersiz');
                return;
            }
            console.error('[Unhandled Rejection]', err?.message || err?.toString() || err || 'Bilinmeyen hata');
        });
        process.on("warning", (warn) => { console.log(warn) });
        process.on("beforeExit", () => { console.log('Sistem kapatılıyor...'); });
        process.on("uncaughtException", err => {
            const hata = err.stack.replace(new RegExp(`${__dirname}/`, "g"), "./");
            console.error("Beklenmedik Hata: ", hata);
            // process.exit(1);
        });
    }

    async _start(channelId, a) {
        let guild = this.guilds.cache.get(Settings.SERVER.ID);
        if (!guild) return console.log("sunucu yok!");
        let channel = guild.channels.cache.get(channelId);
        if (!channel) return console.log("kanal yok");
        this.channelId = channelId;

        let connection = this.voiceConnection;

        // Connection ready değilse yeniden bağlan
        if (!connection || connection.state.status !== VoiceConnectionStatus.Ready) {
            try {
                if (connection) {
                    try { connection.destroy(); } catch (e) { }
                }
                connection = this.voiceConnection = joinVoiceChannel({
                    channelId: channel.id,
                    guildId: channel.guild.id,
                    adapterCreator: createVoiceAdapter(this, channel.guild.id),
                    group: this.user.id
                });
                // Ready olmasını bekle (max 15 saniye)
                await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
            } catch (err) {
                // Signalling'de kaldıysa tekrar dene
                if (connection?.state?.status === VoiceConnectionStatus.Signalling || connection?.state?.status === VoiceConnectionStatus.Connecting) {
                    try { connection.destroy(); } catch (e) { }
                    try {
                        connection = this.voiceConnection = joinVoiceChannel({
                            channelId: channel.id,
                            guildId: channel.guild.id,
                            adapterCreator: createVoiceAdapter(this, channel.guild.id),
                            group: this.user.id
                        });
                        await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
                    } catch (retryErr) {
                        return;
                    }
                } else {
                    return;
                }
            }
        }
        let stream;
        let resource;
        if (this.local) {
            resource = this.stream = createAudioResource(this.file);
        } else {
            if (!this.url || typeof this.url !== 'string' || !this.url.trim()) {
                console.error('[Voice] URL tanımlı değil veya geçersiz:', this.url);
                return;
            }
            try {
                stream = await play.stream(this.url);
                resource = this.stream = createAudioResource(stream.stream, {
                    inputType: stream.type,
                });
            } catch (err) {
                console.error('[Voice] Stream oluşturulurken hata:', err?.message || err);
                return;
            }
        }

        let player = this.player;

        // Remove all existing 'idle' listeners to prevent memory leak
        player.removeAllListeners('idle');

        player.on('idle', async () => {
            if (this.staffJoined == true) return;
            if (this.local) {
                resource = this.stream = createAudioResource(this.file);
            } else {
                if (!this.url || typeof this.url !== 'string' || !this.url.trim()) {
                    console.error('[Voice] URL tanımlı değil veya geçersiz:', this.url);
                    return;
                }
                try {
                    stream = await play.stream(this.url);
                    resource = this.stream = createAudioResource(stream.stream, {
                        inputType: stream.type,
                    });
                } catch (err) {
                    console.error('[Voice] Stream oluşturulurken hata:', err?.message || err);
                    return;
                }
            }
            this.player.play(resource);
        });

        if (this.staffJoined == true) {
            return;
        }
        player.play(resource);
        connection.subscribe(player);

        // Player hata dinle
        player.removeAllListeners('error');
        player.on('error', (err) => {
            console.error(`[Welcome] Player hatası: ${err?.message || err}`);
        });
    }
}

module.exports = { Arven, createVoiceAdapter };

VoiceChannel.prototype.hasStaff = function (checkMember = false) {
    const _set = global.ayarlar || global.roller || global._settings;
    if (!_set) return false;

    return this.members.some(m => {
        if (checkMember !== false && m.user.id === checkMember.id) return false;
        if (m.user.bot) return false;

        return m.permissions.has(PermissionFlagsBits.Administrator) ||
            (_set.altilkyetki && m.roles.cache.has(_set.altilkyetki)) ||
            (_set.kurucuRolleri && _set.kurucuRolleri.some(role => m.roles.cache.has(role))) ||
            (_set.yönetimRolleri && _set.yönetimRolleri.some(role => m.roles.cache.has(role))) ||
            (_set.altYönetimRolleri && _set.altYönetimRolleri.some(role => m.roles.cache.has(role))) ||
            (_set.üstYönetimRolleri && _set.üstYönetimRolleri.some(role => m.roles.cache.has(role))) ||
            (_set.Yetkiler && _set.Yetkiler.some(role => m.roles.cache.has(role)));
    });
};

VoiceChannel.prototype.getStaffs = function (checkMember = false) {
    const _set = global.ayarlar || global.roller || global._settings;
    if (!_set) return 0;

    return this.members.filter(m => {
        if (checkMember !== false && m.user.id === checkMember.id) return false;
        if (m.user.bot) return false;

        return m.permissions.has(PermissionFlagsBits.Administrator) ||
            (_set.altilkyetki && m.roles.cache.has(_set.altilkyetki)) ||
            (_set.kurucuRolleri && _set.kurucuRolleri.some(role => m.roles.cache.has(role))) ||
            (_set.yönetimRolleri && _set.yönetimRolleri.some(role => m.roles.cache.has(role))) ||
            (_set.altYönetimRolleri && _set.altYönetimRolleri.some(role => m.roles.cache.has(role))) ||
            (_set.üstYönetimRolleri && _set.üstYönetimRolleri.some(role => m.roles.cache.has(role))) ||
            (_set.Yetkiler && _set.Yetkiler.some(role => m.roles.cache.has(role)));
    }).size;
};

GuildMember.prototype.isStaff = function () {
    const _set = global.ayarlar || global.roller || global._settings;
    if (this.user.bot) return false;
    if (this.permissions.has(PermissionFlagsBits.Administrator)) return true;
    if (!_set) return false;

    return (_set.altilkyetki && this.roles.cache.has(_set.altilkyetki)) ||
        (_set.kurucuRolleri && _set.kurucuRolleri.some(role => this.roles.cache.has(role))) ||
        (_set.yönetimRolleri && _set.yönetimRolleri.some(role => this.roles.cache.has(role))) ||
        (_set.altYönetimRolleri && _set.altYönetimRolleri.some(role => this.roles.cache.has(role))) ||
        (_set.üstYönetimRolleri && _set.üstYönetimRolleri.some(role => this.roles.cache.has(role))) ||
        (_set.Yetkiler && _set.Yetkiler.some(role => this.roles.cache.has(role)));
};

GuildMember.prototype.isKayıtsız = function () {
    const _set = global.ayarlar || global.roller || global._settings;
    if (this.user.bot) return false;
    if (!_set || !_set.kayıtsızRolleri) return false;
    return _set.kayıtsızRolleri.some(role => this.roles.cache.has(role));
};
