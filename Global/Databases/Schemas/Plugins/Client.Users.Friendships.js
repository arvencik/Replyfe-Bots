const mongoose = require('mongoose');

const schema = mongoose.Schema({
    guildID: { type: String, required: true },
    userID: { type: String, required: true },
    // All-time stats
    replyStats: { type: Map, of: Number, default: {} },
    voiceStats: { type: Map, of: Number, default: {} },
    mentionStats: { type: Map, of: Number, default: {} },
    // Weekly stats
    weeklyReplyStats: { type: Map, of: Number, default: {} },
    weeklyVoiceStats: { type: Map, of: Number, default: {} },
    lastWeeklyReset: { type: Date, default: Date.now },
    // Monthly stats
    monthlyReplyStats: { type: Map, of: Number, default: {} },
    monthlyVoiceStats: { type: Map, of: Number, default: {} },
    lastMonthlyReset: { type: Date, default: Date.now },
    // Streak tracking: { targetUserID: { current, best, lastDate } }
    streaks: { type: Map, of: new mongoose.Schema({ current: { type: Number, default: 0 }, best: { type: Number, default: 0 }, lastDate: { type: String, default: '' } }, { _id: false }), default: {} },
    // First interaction date with each user
    firstInteraction: { type: Map, of: Date, default: {} },
    updatedAt: { type: Date, default: Date.now }
});

schema.index({ guildID: 1, userID: 1 }, { unique: true });

module.exports = mongoose.model('Friendships', schema);
