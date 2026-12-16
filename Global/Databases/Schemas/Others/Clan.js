const mongoose = require("mongoose");

const ClanSchema = new mongoose.Schema({
    guildID: { type: String, required: true },
    name: { type: String, required: true },
    tag: { type: String, required: true },       // 2-5 karakter kısa tag [TAG]
    ownerID: { type: String, required: true },
    members: [{ type: String }],                 // userID listesi (owner dahil)
    pendingInvites: [{
        userID: String,
        invitedBy: String,
        createdAt: { type: Date, default: Date.now }
    }],
    description: { type: String, default: "" },
    treasury: { type: Number, default: 0 },      // Klan kasası (coin)
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Clan', ClanSchema);
