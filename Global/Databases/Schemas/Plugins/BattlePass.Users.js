const mongoose = require('mongoose');

const bpUserSchema = new mongoose.Schema({
    guildID: { type: String, required: true },
    userID: { type: String, required: true },
    seasonNumber: { type: Number, required: true },
    xp: { type: Number, default: 0 },
    level: { type: Number, default: 0 },
    claimedRewards: { type: [Number], default: [] },
    lastCheckin: { type: Date, default: null },
    checkinStreak: { type: Number, default: 0 },
    dailyTasksDate: { type: String, default: null },
    taskSes: { type: Number, default: 0 },
    taskMesaj: { type: Number, default: 0 },
    taskInvite: { type: Number, default: 0 },
    taskSesClaimed: { type: Boolean, default: false },
    taskMesajClaimed: { type: Boolean, default: false },
    taskInviteClaimed: { type: Boolean, default: false },
    taskKamera: { type: Number, default: 0 },
    taskTepki: { type: Number, default: 0 },
    taskKameraClaimed: { type: Boolean, default: false },
    taskTepkiClaimed: { type: Boolean, default: false },
    // Haftalık görevler
    weeklyTasksDate: { type: String, default: null },
    wTaskSes: { type: Number, default: 0 },
    wTaskMesaj: { type: Number, default: 0 },
    wTaskInvite: { type: Number, default: 0 },
    wTaskKamera: { type: Number, default: 0 },
    wTaskTepki: { type: Number, default: 0 },
    wTaskSesClaimed: { type: Boolean, default: false },
    wTaskMesajClaimed: { type: Boolean, default: false },
    wTaskInviteClaimed: { type: Boolean, default: false },
    wTaskKameraClaimed: { type: Boolean, default: false },
    wTaskTepkiClaimed: { type: Boolean, default: false },
    // Premium
    isPremium: { type: Boolean, default: false },
    premiumFreespins: { type: Number, default: 0 },
    // Premium günlük görevler
    premiumTasksDate: { type: String, default: null },
    pTaskMesaj: { type: Number, default: 0 },
    pTaskSes: { type: Number, default: 0 },
    pTaskMesajClaimed: { type: Boolean, default: false },
    pTaskSesClaimed: { type: Boolean, default: false }
});

bpUserSchema.index({ guildID: 1, userID: 1, seasonNumber: 1 }, { unique: true });
bpUserSchema.index({ guildID: 1, seasonNumber: 1, level: -1, xp: -1 });

module.exports = mongoose.models['BattlePassUser'] || mongoose.model('BattlePassUser', bpUserSchema);
