const mongoose = require("mongoose");

const sebepSchema = new mongoose.Schema({
    label: String,
    description: String,
    date: String
}, { _id: false });

const schema = mongoose.model('CezaPanelSettings', new mongoose.Schema({
    _id: String, // guildID
    muteSebepleri: {
        chat: { type: [sebepSchema], default: [] },
        voice: { type: [sebepSchema], default: [] }
    },
    banSebepleri: { type: [sebepSchema], default: [] },
    jailSebepleri: { type: [sebepSchema], default: [] }
}));

module.exports = schema;
