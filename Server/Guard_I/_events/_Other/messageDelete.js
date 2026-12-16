const { ChannelType, EmbedBuilder, AuditLogEvent } = require("discord.js");
const sendLog = require('../../../../Global/Functions/Logger.Helper');
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const emojiler = require('../../../../Global/Settings/_emojis.json');

const settingsCache = new Map();
global.GuardMessageDeleteSettingsCache = settingsCache;
const CACHE_TIME = 30000;

// Mesaj loglarının tekrar gönderilmesini önlemek için deduplication cache
const processedMessages = new Map();
const MESSAGE_LOG_DEDUP_TIME = 10000; // 10 saniye

async function getSettings(guildID) {
    const now = Date.now();
    const cached = settingsCache.get(guildID);
    if (cached && (now - cached.timestamp) < CACHE_TIME) return cached.settings;
    const settings = await GUILDS_SETTINGS.findOne({ guildID });
    settingsCache.set(guildID, { settings, timestamp: now });
    return settings;
}

module.exports = async (message) => {
    if (message.webhookId || !message.author || message.author.bot || !message.guild || message.channel.type === ChannelType.DM) return;

    // Deduplication kontrolü - aynı mesajın birden fazke loglanmasını engelle
    const dedupKey = `delete-${message.id}`;
    const now = Date.now();
    const lastProcessed = processedMessages.get(dedupKey);
    if (lastProcessed && (now - lastProcessed) < MESSAGE_LOG_DEDUP_TIME) {
        return; // Bu mesaj zaten loglandı, tekrar loglama
    }
    processedMessages.set(dedupKey, now);
    
    // Eski cache kayıtlarını temizle (10 dakikadan eski)
    for (const [key, timestamp] of processedMessages) {
        if (now - timestamp > 600000) {
            processedMessages.delete(key);
        }
    }

    const mesajIcerigiVar = message.content && message.content.trim().length > 0;
    const resimler = [];

    if (message.attachments && message.attachments.size > 0) {
        message.attachments.forEach((attachment) => {
            try {
                const imageUrl = attachment.proxyURL || attachment.url;
                if (imageUrl) {
                    const urlLower = imageUrl.toLowerCase();
                    const isImage = /\.(gif|jpe?g|png|webp)$/i.test(imageUrl) ||
                        attachment.contentType?.startsWith('image/') ||
                        (attachment.height && attachment.width) ||
                        urlLower.includes('cdn.discordapp.com/attachments') ||
                        urlLower.includes('media.discordapp.net');
                    if (isImage) {
                        resimler.push({ url: imageUrl, name: attachment.name || 'resim', id: attachment.id });
                    }
                }
            } catch (err) { }
        });
    }

    let arrow = message.guild.emojiGöster(emojiler.Arrow);
    if (!arrow || arrow.toString().includes("EmojiBulunamadı")) arrow = "»";
    let nokta = message.guild.emojiGöster(emojiler.miniicon);
    if (!nokta || nokta.toString().includes("EmojiBulunamadı")) nokta = "•";

    let silenUye = "Bilinmiyor";
    try {
        const fetchedLogs = await message.guild.fetchAuditLogs({ limit: 1, type: AuditLogEvent.MessageDelete });
        const deletionLog = fetchedLogs.entries.first();
        if (deletionLog) {
            const { executor, target } = deletionLog;
            if (target.id === message.author.id && (Date.now() - deletionLog.createdTimestamp) < 5000) {
                silenUye = executor.tag;
            } else {
                silenUye = message.author.tag;
            }
        } else {
            silenUye = message.author.tag;
        }
    } catch (error) {
        silenUye = message.author.tag;
    }

    const silinenEmbed = new EmbedBuilder()
        .setColor("#F04747")
        .setAuthor({ name: `Mesaj Silindi (Silen: ${silenUye})` })
        .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
        .setDescription(`${arrow} **Kullanıcı Bilgisi**
${nokta} **Üye:** ${message.author} (\`${message.author.id}\`)
${nokta} **Kanal:** ${message.channel} (\`${message.channel.id}\`)

${arrow} **Mesaj Detayları**
${nokta} **Yazılma Tarihi:** <t:${Math.floor(message.createdTimestamp / 1000)}:F>
${nokta} **Zaman:** <t:${Math.floor(message.createdTimestamp / 1000)}:R>

${mesajIcerigiVar ? `${arrow} **Silinen Mesaj:**\n\`\`\`diff\n- ${message.content.replace(/`/g, "'")}\n\`\`\`` : ""}${resimler.length > 0 ? `\n\` 🖼️ \` **Silinen Ekler:** \`${resimler.length} adet\`` : ""}`)
        .setFooter({ text: `${message.guild.name} • Mesaj Log Sistemi`, iconURL: message.guild.iconURL({ dynamic: true }) })
        .setTimestamp();

    if (resimler.length > 0 && resimler[0].url) silinenEmbed.setImage(resimler[0].url);

    await sendLog({
        guildID: message.guild.id,
        channelName: "mesaj-log",
        content: { embeds: [silinenEmbed] },
        type: "embed"
    }).catch(() => {});
};

module.exports.config = {
    Event: "messageDelete"
};
