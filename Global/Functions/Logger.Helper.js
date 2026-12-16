const LoggerQueue = require('../Databases/Schemas/Others/Logger.Queue');

/**
 * Centralized logging function - sends logs to the database queue
 * The Logger bot will process these and send to Discord channels
 * 
 * @param {Object} options
 * @param {string} options.guildID - Guild ID
 * @param {string} options.channelName - Channel name (e.g., "mesaj-log", "ban-log")
 * @param {Object} options.content - Content to send (embed object or text)
 * @param {string} options.type - Type of log ('embed' or 'text')
 * @param {number} options.priority - Priority (higher = sent first, default: 0)
 * @returns {Promise<void>}
 */
async function sendLog({ guildID, channelName, content, type = 'embed', priority = 0 }) {
    // Skip guard logs and tag logs - these should be handled by their respective bots
    if (channelName === 'guard-log' || channelName === 'tag-log' || channelName === 'yasaklı-tag-log') {
        return;
    }

    try {
        // Kuyruk boyutunu kontrol et — birikimi önle
        const queueSize = await LoggerQueue.countDocuments({ guildID, processed: false });
        if (queueSize > 500) {
            console.warn(`[LOGGER_QUEUE] ${guildID} / ${channelName} kuyruğu 500'ü aştı, log atlandı.`);
            return;
        }

        // If it's an embed, serialize it properly
        let serializedContent = content;
        if (type === 'embed' && content.embeds && content.embeds[0]) {
            const embed = content.embeds[0];
            const embedData = {};
            
            if (embed.data.title) embedData.title = embed.data.title;
            if (embed.data.description) embedData.description = embed.data.description;
            if (embed.data.color) embedData.color = embed.data.color;
            if (embed.data.author) embedData.author = embed.data.author;
            if (embed.data.thumbnail) embedData.thumbnail = embed.data.thumbnail;
            if (embed.data.image) embedData.image = embed.data.image;
            if (embed.data.footer) embedData.footer = embed.data.footer;
            if (embed.data.timestamp) embedData.timestamp = embed.data.timestamp;
            if (embed.data.fields && embed.data.fields.length > 0) embedData.fields = embed.data.fields;
            
            // Ensure at least one required field is present
            if (!embedData.title && !embedData.description && (!embedData.fields || embedData.fields.length === 0)) {
                embedData.description = 'Log kaydı';
            }
            
            serializedContent = { embeds: [embedData] };
        }
        
        await LoggerQueue.create({
            guildID,
            channelName,
            content: serializedContent,
            type,
            priority,
            processed: false,
            createdAt: new Date()
        });
    } catch (err) {
        console.error(`Log gönderme hatası (${channelName}):`, err.message);
    }
}

module.exports = sendLog;
