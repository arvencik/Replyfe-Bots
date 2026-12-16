const mongoose = require("mongoose");

const schema = mongoose.model('SpecialRole', new mongoose.Schema({
    guildID: String,
    userID: String,
    giverID: String,
    date: { type: Number, default: Date.now() },
    voiceStat: { type: Number, default: 0 },
    chatStat: { type: Number, default: 0 },
}));

module.exports = schema;
