const mongoose = require("mongoose");

const schema = mongoose.model('StreamerLoca', new mongoose.Schema({
    _id: String, // userId (sahip)
    guildID: String,
    channelId: String,
    roleId: String, // streamer loca'ya ait rol ID'si
    expirationTime: Date,
    banned: { type: Array, default: [] },
    managers: { type: Array, default: [] },
    originalOverwrites: { type: Array, default: [] },
    createdAt: { type: Date, default: Date.now }
}));

module.exports = schema;
