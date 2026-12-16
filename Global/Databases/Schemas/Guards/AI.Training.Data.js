const mongoose = require('mongoose');

/**
 * Staff'ın modele eklediği ek eğitim verileri
 * label: 'profane' | 'clean'
 */
const schema = mongoose.model('AIProfanityTraining', new mongoose.Schema({
    text:      { type: String, required: true },
    label:     { type: String, enum: ['profane', 'clean'], required: true },
    addedBy:   { type: String },   // staff ID
    guildID:   { type: String },
    addedAt:   { type: Number, default: () => Date.now() }
}));

module.exports = schema;
