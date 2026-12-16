const mongoose = require('mongoose');

const schema = mongoose.model('StreamerSession', new mongoose.Schema({
    channelId: { type: String, required: true },
    ownerId: { type: String, required: true },
    startTime: { type: Date, default: Date.now },
    allowedUsers: { type: Array, default: [] },
    originalOverwrites: { type: Array, default: [] },
    isActive: { type: Boolean, default: true }
}));
module.exports = schema;