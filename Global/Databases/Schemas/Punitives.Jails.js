const mongoose = require("mongoose");

const schema = mongoose.models['Jail'] || mongoose.model('Jail', new mongoose.Schema({
    No: Number,
    _id: String,
    Duration: String
}));

module.exports = schema;

