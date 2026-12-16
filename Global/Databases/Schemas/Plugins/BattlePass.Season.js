const mongoose = require('mongoose');

const rewardSchema = new mongoose.Schema({
    level: { type: Number, required: true },
    type: { type: String, enum: ['coin', 'gold', 'role', 'badge'], default: 'coin' },
    amount: { type: Number, default: 0 },
    roleID: { type: String, default: null },
    badge: { type: String, default: null },
    description: { type: String, default: '' }
}, { _id: false });

const seasonSchema = new mongoose.Schema({
    guildID: { type: String, required: true },
    seasonNumber: { type: Number, required: true },
    name: { type: String, default: 'Sezon' },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date, default: null },
    active: { type: Boolean, default: true },
    maxLevel: { type: Number, default: 30 },
    xpPerLevel: { type: Number, default: 200 },
    rewards: [rewardSchema]
});

seasonSchema.index({ guildID: 1, active: 1 });
seasonSchema.index({ guildID: 1, seasonNumber: 1 }, { unique: true });

module.exports = mongoose.models['BattlePassSeason'] || mongoose.model('BattlePassSeason', seasonSchema);
