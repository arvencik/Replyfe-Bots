const mongoose = require("mongoose");

const schema = mongoose.models['voiceMute'] || mongoose.model('voiceMute', new mongoose.Schema({
    No: Number,
    _id: String,
    Duration: String
}));

module.exports = schema;

