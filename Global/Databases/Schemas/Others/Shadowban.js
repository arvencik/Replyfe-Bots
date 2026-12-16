const mongoose = require("mongoose");

const schema = mongoose.models['Shadowban'] || mongoose.model('Shadowban', new mongoose.Schema({
    _id: String,       // userID
    guildID: String,
    staffID: String,
    reason: { type: String, default: "Sebep belirtilmedi." },
    date: { type: Date, default: Date.now },
}));

module.exports = schema;
