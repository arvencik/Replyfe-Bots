const mongoose = require("mongoose");

const economyTransactionLogSchema = new mongoose.Schema({
    userID: { type: String, required: true },
    amount: { type: Number, required: true },
    process: { type: String, enum: ['add', 'remove'] },
    currencyType: { type: Number, default: 1 }, // 0 = Gold, 1 = Coin
    source: { type: String, default: 'diğer' }, // 'slots', 'blackjack', 'shop', 'transfer', 'diğer' ...
    flagged: { type: Boolean, default: false },
    balanceAfter: { type: Number },
    date: { type: Date, default: Date.now, index: { expires: 60 * 60 * 24 * 30 } } // 30 gün sonra otomatik silinir
});

economyTransactionLogSchema.index({ userID: 1, date: -1 });
economyTransactionLogSchema.index({ source: 1, date: -1 });
economyTransactionLogSchema.index({ flagged: 1, date: -1 });

const schema = mongoose.models['EconomyTransactionLog'] || mongoose.model('EconomyTransactionLog', economyTransactionLogSchema);

module.exports = schema;
