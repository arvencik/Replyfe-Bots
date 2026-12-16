const mongoose = require('mongoose');

const GuildSnapshot = mongoose.models['GuildSnapshot'] || mongoose.model('GuildSnapshot', new mongoose.Schema({
    snapshotId: { type: String, required: true, unique: true },
    label:      { type: String, default: 'auto' },   // 'auto' | 'manual'
    createdBy:  { type: String, default: null },       // user ID (manuel kayıtta)
    date:       { type: Number, required: true },

    // Erkek/Kadın rol sahipleri
    erkekMembers: [{
        id:       String,
        username: String,
        roles:    [String],  // role ID listesi
    }],
    kadinMembers: [{
        id:       String,
        username: String,
        roles:    [String],
    }],

    // Tüm roller (üyeleriyle)
    roles: [{
        roleID:           String,
        name:             String,
        color:            String,
        hoist:            Boolean,
        position:         Number,
        permissions:      String,
        mentionable:      Boolean,
        icon:             String,
        members:          [String],
        channelOverwrites: mongoose.Schema.Types.Mixed,
    }],

    // Kategoriler
    categories: [{
        channelID:  String,
        name:       String,
        position:   Number,
        overwrites: mongoose.Schema.Types.Mixed,
    }],

    // Yazı kanalları
    textChannels: [{
        channelID:  String,
        name:       String,
        nsfw:       Boolean,
        parentID:   String,
        position:   Number,
        rateLimit:  Number,
        overwrites: mongoose.Schema.Types.Mixed,
    }],

    // Ses kanalları
    voiceChannels: [{
        channelID:  String,
        name:       String,
        bitrate:    Number,
        parentID:   String,
        position:   Number,
        userLimit:  Number,
        overwrites: mongoose.Schema.Types.Mixed,
    }],
}));

module.exports = GuildSnapshot;
