const mongoose = require("mongoose");

const schema = mongoose.model('Snipe', new mongoose.Schema({
    kanalID: String,
    yazar: String,
    yazilmaTarihi: Number,
    silinmeTarihi: Number,
    dosya: Boolean,
    icerik: String,
    image: String
}));

module.exports = schema;
