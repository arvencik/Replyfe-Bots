const mongoose = require("mongoose");

const EkipAtamaSchema = new mongoose.Schema({
    Kategori: { type: String, required: true, enum: ['chat', 'stream', 'public'] },
    Lider: { type: String, required: true },
    Uyeler: { type: [String], default: [] },
    ThreadId: { type: String, default: null },
    BaslangicTarihi: { type: Date, default: Date.now },
    BitisTarihi: { type: Date },
    Active: { type: Boolean, default: true }
});

EkipAtamaSchema.index({ Kategori: 1, Active: 1 });
EkipAtamaSchema.index({ Lider: 1 });

module.exports = mongoose.model('EkipAtama', EkipAtamaSchema);
