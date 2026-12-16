const mongoose = require("mongoose");

const schema = mongoose.models['leftedRole'] || mongoose.model('leftedRole', new mongoose.Schema({
    _id: String,
    _roles: {type: Array, default: []}
}));

module.exports = schema;