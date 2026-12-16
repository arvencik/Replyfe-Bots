const mongoose = require('mongoose');

module.exports = mongoose.model('VoiceSessions', new mongoose.Schema({
    _id:          String,           // userId
    guildId:      { type: String },
    channelId:    { type: String }, // gerçek ses kanalı
    categoryId:   { type: String }, // kategori/kanal ID (statRecods.channel)
    segmentStart: { type: Number }, // mevcut segmentin başladığı timestamp (ms)
    savedAt:      { type: Number }, // kayıt zamanı (ms)
}));
