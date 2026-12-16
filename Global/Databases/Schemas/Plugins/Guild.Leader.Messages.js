const mongoose = require("mongoose");

const schema = mongoose.model('LeaderMessage', new mongoose.Schema({
    _id: String, // messageId
    guildID: String,
    channelID: String,
    messageID: String,
    createdAt: { type: Date, default: Date.now() }
}));

module.exports = schema;

