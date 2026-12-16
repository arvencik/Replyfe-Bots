const mongoose = require("mongoose");

const schema = mongoose.model('BumpReminder', new mongoose.Schema({
    guildID: String,
    subscribers: { type: Array, default: [] }, // Her hatırlatmada etiketlenecek kullanıcı ID'leri
    nextBumpTime: { type: Number, default: null }, // Hatırlatmanın gönderileceği zaman (ms epoch)
    reminded: { type: Boolean, default: false } // nextBumpTime için hatırlatma gönderildi mi
}));

module.exports = schema;
