const mongoose = require("mongoose");

const riskScoreRecordSchema = new mongoose.Schema({
    guildID: { type: String, required: true },
    userID: { type: String, required: true },
    points: { type: Number, required: true },
    type: { type: String }, // 'warn' | 'mute' | 'voiceMute' | 'timeout' | 'kick' | 'ban' | 'newAccount'
    reason: { type: String, default: "Sebep belirtilmedi." },
    staffID: { type: String },
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, index: { expires: 0 } } // TTL index - otomatik temizlenir
});

riskScoreRecordSchema.index({ guildID: 1, userID: 1 });

const schema = mongoose.models['RiskScoreRecord'] || mongoose.model('RiskScoreRecord', riskScoreRecordSchema);

module.exports = schema;
