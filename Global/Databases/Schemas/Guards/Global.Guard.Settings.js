const mongoose = require("mongoose");

// Migration: rolesAcess -> rolesAccess (typo fix)
mongoose.connection?.once?.('open', () => {
    mongoose.connection.db?.collection('guards')?.updateMany(
        { rolesAcess: { $exists: true } },
        [{ $set: { rolesAccess: "$rolesAcess" } }, { $unset: "rolesAcess" }]
    ).catch(() => {});
    
    const defaultActionLimits = {
        emoji: { count: 3, time: "3m" },
        sticker: { count: 3, time: "3m" },
        roles: { count: 5, time: "3m" },
        channels: { count: 3, time: "3m" },
        ban: { count: 3, time: "3m" },
        kick: { count: 3, time: "3m" },
        prune: { count: 3, time: "3m" },
        rolegive: { count: 5, time: "3m" },
        guild: { count: 2, time: "3m" },
        bot: { count: 2, time: "3m" },
        member: { count: 5, time: "3m" },
        webhook: { count: 3, time: "3m" },
    };

    // Eksik actionLimits key'lerini ekle (var olanları koruyarak)
    mongoose.connection.db?.collection('guards')?.updateMany(
        {},
        [
            { $unset: ["limit", "auditLimit", "auditInLimitTime"] },
            {
                $set: {
                    memberLimits: { $ifNull: ["$memberLimits", {}] },
                }
            },
            // Her eksik actionLimit key'i için ayrı $set stage
            { $set: { "actionLimits.emoji": { $ifNull: ["$actionLimits.emoji", { count: 3, time: "3m" }] } } },
            { $set: { "actionLimits.sticker": { $ifNull: ["$actionLimits.sticker", { count: 3, time: "3m" }] } } },
            { $set: { "actionLimits.roles": { $ifNull: ["$actionLimits.roles", { count: 5, time: "3m" }] } } },
            { $set: { "actionLimits.channels": { $ifNull: ["$actionLimits.channels", { count: 3, time: "3m" }] } } },
            { $set: { "actionLimits.ban": { $ifNull: ["$actionLimits.ban", { count: 3, time: "3m" }] } } },
            { $set: { "actionLimits.kick": { $ifNull: ["$actionLimits.kick", { count: 3, time: "3m" }] } } },
            { $set: { "actionLimits.prune": { $ifNull: ["$actionLimits.prune", { count: 3, time: "3m" }] } } },
            { $set: { "actionLimits.rolegive": { $ifNull: ["$actionLimits.rolegive", { count: 5, time: "3m" }] } } },
            { $set: { "actionLimits.guild": { $ifNull: ["$actionLimits.guild", { count: 2, time: "3m" }] } } },
            { $set: { "actionLimits.bot": { $ifNull: ["$actionLimits.bot", { count: 2, time: "3m" }] } } },
            { $set: { "actionLimits.member": { $ifNull: ["$actionLimits.member", { count: 5, time: "3m" }] } } },
            { $set: { "actionLimits.webhook": { $ifNull: ["$actionLimits.webhook", { count: 3, time: "3m" }] } } },
        ]
    ).catch(() => {});
});

const schema = mongoose.model('Guard', new mongoose.Schema({
    guildID: String,

    guildProtection: { type: Boolean, default: true },
    nightMode: { type: Boolean, default: true }, // 02:00-12:00 TR saatinde limitleri yarıya indir

    roleGuard: { type: Boolean, default: true },
    channelGuard: { type: Boolean, default: true },
    botGuard: { type: Boolean, default: true },
    everyoneGuard: { type: Boolean, default: true },
    webhookGuard: { type: Boolean, default: true },
    guildGuard: { type: Boolean, default: true },
    webGuard: { type: Boolean, default: true },
    offlineGuard: { type: Boolean, default: true },
    emojiGuard: { type: Boolean, default: true },
    stickerGuard: { type: Boolean, default: true },

    pruneGuard: { type: Boolean, default: true },
    memberRoleGuard: { type: Boolean, default: true },
    banGuard: { type: Boolean, default: true },
    muteGuard: { type: Boolean, default: true },
    kickGuard: { type: Boolean, default: true },
    disconnectGuard: { type: Boolean, default: true },
    nicknameGuard: { type: Boolean, default: true },

    urlSpam: { type: Boolean, default: false },
    spamURL: { type: String },
    selfTokens: { type: String, default: "" },
    selftokensifre: { type: String, default: "" },
    urlsniperWebhook: { type: String, default: "" },


    unManageable: { type: Array, default: [] },
    BOTS: { type: Array, default: [] },
    fullAccess: { type: Array, default: [] },
    guildAccess: { type: Array, default: [] },
    emojiAccess: { type: Array, default: [] },
    stickerAccess: { type: Array, default: [] },
    rolesAccess: { type: Array, default: [] },
    botAccess: { type: Array, default: [] },
    channelsAccess: { type: Array, default: [] },
    memberAccess: { type: Array, default: [] },
    banAccess: { type: Array, default: [] },
    kickAccess: { type: Array, default: [] },
    roleGiveAccess: { type: Array, default: [] },
    webhookAccess: { type: Array, default: [] },

    Process: { type: Array, default: [] },

    // Üye/rol bazlı özel limit ayarları: { "userId": { count: 10, time: "3m" }, ... }
    memberLimits: { type: mongoose.Schema.Types.Mixed, default: {} },

    actionLimits: {
        type: mongoose.Schema.Types.Mixed,
        default: {
            emoji: { count: 3, time: "3m" },
            sticker: { count: 3, time: "3m" },
            roles: { count: 5, time: "3m" },
            channels: { count: 3, time: "3m" },
            ban: { count: 3, time: "3m" },
            kick: { count: 3, time: "3m" },
            prune: { count: 3, time: "3m" },
            rolegive: { count: 5, time: "3m" },
            guild: { count: 2, time: "3m" },
            bot: { count: 2, time: "3m" },
            member: { count: 5, time: "3m" },
            webhook: { count: 3, time: "3m" },
        }
    },

    kayıtsızLimit: { type: Number, default: 5 },
    muteLimit: { type: Number, default: 5 },
    voiceMuteLimit: { type: Number, default: 5 },
    jailLimit: { type: Number, default: 5 },
    banLimit: { type: Number, default: 5 },

    // Flood/Spam ayarları (Guard.Messages.js)
    floodConfig: {
        type: mongoose.Schema.Types.Mixed,
        default: {
            floodLimit: 3,         // Kaç mesajda flood sayılsın
            floodTime: 10000,      // Zaman penceresi (ms)
            floodDiff: 1000,       // Mesajlar arası minimum süre (ms)
            duplicateLimit: 3,     // Kaç aynı mesajda duplicate sayılsın
            duplicateTime: 10000,  // Duplicate zaman penceresi (ms)
            warnBeforeMute: 3,     // Kaç uyarıdan sonra mute
            muteDuration: "10m"    // Mute süresi
        }
    }

}));

module.exports = schema;