const mongoose = require("mongoose");

const punSchema = new mongoose.Schema({
    No: Number,
    Member: String,
    Staff: String,
    Type: String,
    Reason: String,
    Duration: Date,
    Date: Date,
    Expried: Date,
    Remover: String,
    Active: { type: Boolean, default: true },
    OldNickname: { type: String } // Ban öncesi isim
});

punSchema.index({ Member: 1 });
punSchema.index({ Staff: 1 });
punSchema.index({ Active: 1 });
punSchema.index({ No: 1 });

const schema = mongoose.models['Punitive'] || mongoose.model('Punitive', punSchema);

module.exports = schema;

