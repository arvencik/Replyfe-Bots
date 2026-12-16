const mongoose = require("mongoose");

const schema = mongoose.model('Loca', new mongoose.Schema({
    _id: String, // userId
    guildID: String,
    channelId: String,
    roleId: String, // loca'ya ait rol ID'si
    expirationTime: Date,
    banned: { type: Array, default: [] }, // Yasaklı kullanıcı ID'leri (izinli roller Discord'un permission overwrite sisteminde tutuluyor)
    managers: { type: Array, default: [] }, // Yönetici kullanıcı ID'leri
    // Görev ilerlemeleri
    tasksProgress: {
        joinTimestamp: { type: Number, default: null },
        isInChannel: { type: Boolean, default: false },
        hourTaskCompleted: { type: Boolean, default: false },
        dayTaskCompleted: { type: Boolean, default: false },
        task2RewardGiven: { type: Boolean, default: false },
        rewardClaimedTask1: { type: Boolean, default: false },
        rewardClaimedTask2: { type: Boolean, default: false },
        rewardClaimedTask3: { type: Boolean, default: false },
        invited: { type: Array, default: [] } // Davet edilen kullanıcı ID'leri
    },
    createdAt: { type: Date, default: Date.now() }
}));

module.exports = schema;

