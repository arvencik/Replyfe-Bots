const mongoose = require("mongoose");

const seenSchema = new mongoose.Schema({
    userID: String,
    lastSeen: {type: Number, default: Date.now()},
    lastOnline: Number,
    lastOffline: Number,
    lastMessage: Number,
    lastVoice: Number,
    lastAvatar: Number,
    lastUsername: Number,
    lastDiscriminator: Number,
    last: {type: Object, default: {}},  
});

seenSchema.index({ userID: 1 });

module.exports = mongoose.model('Seen', seenSchema);