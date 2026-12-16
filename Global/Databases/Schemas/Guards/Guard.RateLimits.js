const mongoose = require("mongoose");

const rateLimitSchema = new mongoose.Schema({
    userID: { type: String, required: true },
    guildID: { type: String, required: true },
    actionType: { type: String, default: 'global' },
    actions: [{
        proc: String,
        date: Number
    }],
    expiresAt: { type: Date, index: { expires: 0 } } // TTL index - otomatik temizlenir
});

const schema = mongoose.models['GuardRateLimit'] || mongoose.model('GuardRateLimit', rateLimitSchema);

module.exports = schema;
