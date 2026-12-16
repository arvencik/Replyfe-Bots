const mongoose = require("mongoose");

const schema = mongoose.model('Crew', new mongoose.Schema({
    guildID: String, // Sunucu ID
    name: String, // Ekip Adı
    crewGuildID: String, // Hedef Guild ID (Discord Guild Badge sistemi için)
    rol: String, // Verilecek Rol ID
}));

module.exports = schema;
