const mongoose = require("mongoose");

const schema = mongoose.model('commandLuck', new mongoose.Schema({
    _id: String,
    Date: Date,
}));

module.exports = schema;
