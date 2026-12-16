const mongoose = require("mongoose");

const schema = mongoose.model('Marriage', new mongoose.Schema({
    userID: { type: String, required: true },
    partnerID: { type: String, required: true },
    marriedAt: { type: Date, default: Date.now },
    guildID: { type: String, required: true },
    ringUsed: { type: Boolean, default: false },
    ringItemName: { type: String, default: "Yüzük" },
    loveLevel: { type: Number, default: 0 },
    lastInteraction: { type: Date, default: Date.now }
}));

module.exports = schema;

