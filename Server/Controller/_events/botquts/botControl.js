const { Client, GatewayIntentBits, EmbedBuilder } = require("discord.js");
const fs = require('fs');
const path = require('path');

// Global botquts clients array - restart için saklıyoruz
if (!global.botqutsClients) {
    global.botqutsClients = [];
}

module.exports = async () => {
    // Önceki botquts client'ları temizle (eğer varsa)
    if (global.botqutsClients && global.botqutsClients.length > 0) {
        console.log(`[botquts] ${global.botqutsClients.length} adet eski botquts bot kapatılıyor...`);
        for (let oldBot of global.botqutsClients) {
            try {
                await oldBot.destroy().catch(() => { });
            } catch (err) {
                console.error('[botquts] Eski bot kapatılırken hata:', err);
            }
        }
        global.botqutsClients = [];
    }

    // Config dosyasının yolunu belirliyoruz
    const configPath = path.resolve(__dirname, '../../../../Global/Settings/_system.json');

    // Config dosyasının varlığını kontrol ediyoruz
    if (!fs.existsSync(configPath)) {
        console.error(`[botquts] Config dosyası bulunamadı: ${configPath}`);
        return;
    }

    // Config dosyasını okuyoruz
    let rawData = fs.readFileSync(configPath, 'utf8');

    // BOM karakterlerini kaldırıyoruz
    rawData = rawData.replace(/^\uFEFF/, '');

    let config;
    try {
        config = JSON.parse(rawData);
    } catch (err) {
        console.error('[botquts] JSON parse hatası:', err.message);
        return;
    }

    // Bot tokenlerini JSON config dosyasından alıyoruz
    const botTokens = [
        config.TOKENS.Statistics,
        config.TOKENS.Voucher,
        config.TOKENS.SYNC,
        config.TOKENS.CONTROLLER,
        config.TOKENS.SECURITY?.MAIN,
        config.TOKENS.SECURITY?.SEC_ONE,
        config.TOKENS.SECURITY?.SEC_TWO,
        ...(config.TOKENS.SECURITY?.DISTS || [])
    ].filter(Boolean);

    const allowedGuildIds = [config.SERVER.ID, config.SERVER.EMOJİGULD_ID].filter(Boolean);
    const allowedUserIds = [...(config.OWNERS || []), "485837416670953484"];
    const commandGuildId = ''; // Komutun çalışmasını istediğiniz sunucunun ID'sini buraya ekleyin

    // Her bot tokeni için bir bot oluşturuyoruz
    botTokens.forEach(token => {
        const bot = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] });

        // WebSocket hatalarını yakala
        bot.on('error', (error) => {
            const errMsg = error?.message || error?.toString() || '';
            // Opening handshake timeout ve benzeri hataları sessizce görmezden gel
            if (errMsg.includes('Opening handshake') ||
                errMsg.includes('has timed out') ||
                errMsg.includes('ECONNRESET') ||
                errMsg.includes('socket closed')) {
                return; // Sessizce görmezden gel
            }
            console.error(`[botquts] Bot WebSocket hatası: ${errMsg}`);
        });

        bot.on('shardError', (error, shardId) => {
            const errMsg = error?.message || error?.toString() || '';
            // Opening handshake timeout ve benzeri hataları sessizce görmezden gel
            if (errMsg.includes('Opening handshake') ||
                errMsg.includes('has timed out') ||
                errMsg.includes('ECONNRESET') ||
                errMsg.includes('socket closed')) {
                return; // Sessizce görmezden gel
            }
            console.error(`[botquts] Shard ${shardId} hatası: ${errMsg}`);
        });

        bot.on('clientReady', () => {
            if (!bot.user) {
                console.error('[botquts] Bot user bilgisi bulunamadı');
                return;
            }
            console.log(`[botquts] ${bot.user.username} hazır`);

            // setPresence'ı gecikmeyle çağır ve hata yakalama ekle
            setTimeout(() => {
                try {
                    if (bot.user && bot.ws && bot.ws.status === 0) {
                        bot.user.setPresence({
                            status: 'invisible', // 'dnd', 'invisible', 'online', 'idle' olabilir
                        });
                    }
                } catch (err) {
                    // Shard hatası veya diğer hataları sessizce görmezden gel
                    const errMsg = err?.message || err?.toString() || '';
                    if (!errMsg.includes('Shard') && !errMsg.includes('not found')) {
                        console.error(`[botquts] Presence ayarlanırken hata: ${errMsg}`);
                    }
                }
            }, 2000); // 2 saniye bekle
        });

        bot.on('guildCreate', guild => {
            const botTag = bot.user ? bot.user.username : 'Unknown';
            if (!allowedGuildIds.includes(guild.id)) {
                console.log(`[botquts] Bot ${botTag} yetkisiz bir sunucuya katıldı: ${guild.name}. Çıkıyor...`);
                guild.leave()
                    .then(g => console.log(`[botquts] Bot ${botTag} yetkisiz sunucudan çıktı: ${g.name}`))
                    .catch(err => console.error(`[botquts] Bot ${botTag} yetkisiz sunucudan çıkamadı: ${guild.name}, hata: ${err}`));
            } else {
                console.log(`[botquts] Bot ${botTag} yetkili bir sunucuya katıldı: ${guild.name}`);
            }
        });

        bot.on('messageCreate', message => {
            if (message.guild && message.content === '.çıkıs' && allowedUserIds.includes(message.author.id)) {
                // Komutun yalnızca belirli bir sunucuda çalışmasını sağla
                if (commandGuildId && message.guild.id !== commandGuildId) {
                    return message.reply('Bu komut bu sunucuda çalışmaz.').catch(() => { });
                }

                const botTag = bot.user ? bot.user.username : 'Unknown';
                console.log(`[botquts] Bot ${botTag} sunucuları kontrol ediyor...`);
                const leftGuilds = [];

                bot.guilds.cache.forEach(guild => {
                    if (!allowedGuildIds.includes(guild.id)) {
                        console.log(`[botquts] Bot ${botTag} yetkisiz bir sunucuda: ${guild.name}. Çıkıyor...`);
                        guild.leave()
                            .then(g => {
                                console.log(`[botquts] Bot ${botTag} yetkisiz sunucudan çıktı: ${g.name}`);
                                leftGuilds.push(g.name);

                                // Embed mesajı gönder
                                if (leftGuilds.length === 1) {
                                    const embed = new EmbedBuilder()
                                        .setTitle('Sayın Arven Bazı aptal Heriflerin sunucuları Efendim hemen q atım')
                                        .setDescription(`Bot ${botTag} yetkisiz sunuculardan çıktı.`)
                                        .addFields([{ name: 'Çıkılan Sunucular', value: leftGuilds.join('\n'), inline: false }])
                                        .setColor('#FF0000');

                                    // Komut çıkılan sunucuda yazıldıysa kanal artık erişilemez
                                    message.channel.send({ embeds: [embed] }).catch(() => { });
                                }
                            })
                            .catch(err => console.error(`[botquts] Bot ${botTag} yetkisiz sunucudan çıkamadı: ${guild.name}, hata: ${err}`));
                    } else {
                        console.log(`[botquts] Bot ${botTag} yetkili bir sunucuda: ${guild.name}`);
                    }
                });
            }
        });

        // Botu global array'e ekle
        global.botqutsClients.push(bot);

        // Her bir botu token ile başlatıyoruz
        bot.login(token).catch(err => {
            const botTag = bot.user ? bot.user.username : 'Unknown';
            console.error(`[botquts] Bot ${botTag} giriş yaparken hata oluştu: ${err.message}`);
        });
    });
}

module.exports.config = {
    Event: "clientReady"
};

