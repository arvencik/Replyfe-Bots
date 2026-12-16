const mongoose = require('mongoose');

const schema = mongoose.Schema({
    guildID: { type: String, default: "" },
    userID: { type: String, default: "" },
    roleID: { type: String, default: "" },
    expiresAt: { type: Date, default: null },
    removerID: { type: String, default: "" }
});

module.exports = mongoose.model('TempRoles', schema);
