const mongoose = require("mongoose");

const schema = mongoose.model('Giveaway', new mongoose.Schema({
    messageId: { type: String, required: true, unique: true },
    channelId: { type: String, required: true },
    guildId: { type: String, required: true },
    startAt: { type: Number, required: true },
    endAt: { type: Number, required: true },
    ended: { type: Boolean, default: false },
    winnerCount: { type: Number, required: true },
    prize: { type: String, required: true },
    messages: { type: Object, default: {} },
    thumbnail: String,
    image: String,
    hostedBy: String,
    embedColor: String,
    embedColorEnd: String,
    botsCanWin: Boolean,
    exemptPermissions: [Number],
    exemptMembers: String,
    bonusEntries: String,
    reaction: String,
    winnerIds: [String],
    extraData: mongoose.Schema.Types.Mixed,
    lastChance: { type: Object, default: {} },
    pauseOptions: { type: Object, default: {} },
    isDrop: { type: Boolean, default: false },
    allowedMentions: { type: Object, default: {} }
}, {
    timestamps: true
}));

module.exports = schema;

