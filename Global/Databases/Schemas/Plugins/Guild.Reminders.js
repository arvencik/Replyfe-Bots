const mongoose = require("mongoose");

const schema = mongoose.model('Reminder', new mongoose.Schema({
    _id: String, // guildID_channelID formatında unique ID
    guildID: String,
    channelID: String,
    type: { type: String, enum: ["time", "active"], required: true },
    message: String,
    // Zaman modu için
    interval: { type: Number, default: null }, // milisaniye cinsinden
    nextTimestamp: { type: Number, default: null }, // timestamp
    // Aktiflik modu için
    threshold: { type: Number, default: null }, // mesaj eşiği
    count: { type: Number, default: 0 }, // sayaç
    // Mesaj silme ayarı
    deleteAfter: { type: Number, default: null }, // null = silinmesin, number = milisaniye cinsinden süre
    createdAt: { type: Date, default: Date.now() }
}));

module.exports = schema;

