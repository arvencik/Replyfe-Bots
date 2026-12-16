const mongoose = require("mongoose");

const schema = mongoose.model('Confession', new mongoose.Schema({
    _id: String,
    guildId: String,
    likes: { type: Number, default: 0 },
    dislikes: { type: Number, default: 0 },
    likedBy: { type: [String], default: [] },
    dislikedBy: { type: [String], default: [] }
}));

module.exports = schema;
