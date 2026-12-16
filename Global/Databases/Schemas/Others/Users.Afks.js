const mongoose = require("mongoose");

const schema = mongoose.model('Afk', new mongoose.Schema({
    _id: String,
    guildId: String,
    sebep: String,
    sure: String,
    originalNick: String,
    mentions: { type: Number, default: 0 }
}));

module.exports = schema;
