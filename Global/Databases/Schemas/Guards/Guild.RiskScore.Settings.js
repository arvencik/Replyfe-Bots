const mongoose = require("mongoose");

const schema = mongoose.models['RiskScoreSettings'] || mongoose.model('RiskScoreSettings', new mongoose.Schema({
    _id: String, // guildID

    enabled: { type: Boolean, default: false },

    points: {
        warn: { type: Number, default: 5 },
        mute: { type: Number, default: 10 },
        voiceMute: { type: Number, default: 10 },
        timeout: { type: Number, default: 15 },
        kick: { type: Number, default: 20 },
        ban: { type: Number, default: 35 },
        newAccount: { type: Number, default: 15 },
    },

    // Low = 0..medium-1
    levels: {
        medium: { type: Number, default: 26 },
        high: { type: Number, default: 51 },
        critical: { type: Number, default: 81 },
    },

    expireDays: { type: Number, default: 30 },

    newAccount: {
        enabled: { type: Boolean, default: false },
        days: { type: Number, default: 7 },
    },

    autoAction: {
        action: { type: String, enum: ['none', 'timeout', 'kick', 'ban'], default: 'none' },
        timeoutDuration: { type: String, default: '1d' },
    },
}));

module.exports = schema;
