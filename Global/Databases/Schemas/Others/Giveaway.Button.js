const mongoose = require("mongoose");

// Butonlu çekiliş sistemi. Katılımcılar atomik $addToSet/$pull ile tutulur,
// participantCount ekranda gösterim için diziyi yüklemeden okunur.
const schema = new mongoose.Schema({
    messageId: { type: String, required: true, unique: true },
    guildId: { type: String, required: true },
    channelId: { type: String, required: true },
    hostId: { type: String, required: true },
    prize: { type: String, required: true },
    description: { type: String, default: null },
    winnerCount: { type: Number, required: true },
    requiredRoleId: { type: String, default: null },
    startAt: { type: Number, required: true },
    endAt: { type: Number, required: true },
    ended: { type: Boolean, default: false },
    cancelled: { type: Boolean, default: false },
    endedAt: { type: Number, default: null },
    participants: { type: [String], default: [] },
    participantCount: { type: Number, default: 0 },
    winnerIds: { type: [String], default: [] }
}, { timestamps: true, collection: "button_giveaways" });

schema.index({ ended: 1, endAt: 1 });
schema.index({ guildId: 1, ended: 1, endAt: -1 });

module.exports = mongoose.models.ButtonGiveaway || mongoose.model("ButtonGiveaway", schema);
