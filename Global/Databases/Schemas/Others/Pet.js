const mongoose = require("mongoose");

const schema = mongoose.model('Pet', new mongoose.Schema({
    ownerID:    { type: String, required: true },
    partnerID:  { type: String, required: true },
    guildID:    { type: String, required: true },
    name:       { type: String, default: 'Minik' },
    type:       { type: String, default: 'cat' }, // cat | dog | rabbit | hamster | parrot | turtle
    exp:        { type: Number, default: 0 },
    hunger:     { type: Number, default: 100 },
    happiness:  { type: Number, default: 100 },
    health:     { type: Number, default: 100 },
    lastFed:    { type: Date, default: Date.now },
    lastPlayed: { type: Date, default: Date.now },
    lastVet:    { type: Date, default: Date.now },
    food: {
        basic:    { type: Number, default: 0 },
        premium:  { type: Number, default: 0 },
        candy:    { type: Number, default: 0 },
        toy:      { type: Number, default: 0 },
        medicine: { type: Number, default: 0 }
    },
    adoptedAt: { type: Date, default: Date.now }
}));

module.exports = schema;
