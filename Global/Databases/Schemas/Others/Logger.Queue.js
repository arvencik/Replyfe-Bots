const mongoose = require('mongoose');

const LoggerQueueSchema = new mongoose.Schema({
    guildID: { type: String, required: true },
    channelName: { type: String, required: true },
    content: { type: mongoose.Schema.Types.Mixed, required: true },
    type: { type: String, enum: ['embed', 'text'], default: 'embed' },
    processed: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
    priority: { type: Number, default: 0 } // Higher priority = sent first
});

module.exports = mongoose.model('LoggerQueue', LoggerQueueSchema);
