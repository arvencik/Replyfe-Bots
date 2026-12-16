const mongoose = require("mongoose");

const schema = mongoose.models['YetkiLog'] || mongoose.model('YetkiLog', new mongoose.Schema({
    guildID: { type: String, index: true },
    target: { type: String, index: true },
    role: { type: String, index: true },
    process: { type: String }, // BAŞLATILMA | YÜKSELTİLME | DÜŞÜRÜLME | GÜNCELLEME
    author: { type: String, index: true },
    date: { type: Number, default: Date.now, index: true }
}));

module.exports = schema;
