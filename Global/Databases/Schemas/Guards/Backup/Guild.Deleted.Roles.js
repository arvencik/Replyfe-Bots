const mongoose = require("mongoose");

const schema = mongoose.models['deletedRole'] || mongoose.model('deletedRole', new mongoose.Schema({
    roleID: String,
    Date: Date,
    Remover: String,
}));

module.exports = schema;