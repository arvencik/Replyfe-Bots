const mongoose = require("mongoose");

const schema = mongoose.model('Mazeret', new mongoose.Schema({
    _id: String, // userID
    guildID: String,
    applications: [{
        uniqueId: String,
        mazeretDetay: String,
        date: { type: Date, default: Date.now() },
        status: { type: String, default: "beklemede" }, // "beklemede", "onaylandı", "reddedildi"
        processedBy: String, // işleyen kişinin ID'si
        processedDate: Date
    }]
}, { timestamps: true }));

module.exports = schema;

