const mongoose = require("mongoose");

// Migration: category alanı yoksa otomatik ata
mongoose.connection?.once?.('open', () => {
    const col = mongoose.connection.db?.collection('shops');
    if (!col) return;

    col.updateMany(
        { category: { $exists: false } },
        [{
            $set: {
                category: {
                    $switch: {
                        branches: [
                            { case: { $eq: ["$role", true] }, then: "roles" },
                            {
                                case: {
                                    $regexMatch: {
                                        input: { $concat: [{ $ifNull: ["$name", ""] }, " ", { $ifNull: ["$desc", ""] }] },
                                        regex: "y[uü]z[uü]k",
                                        options: "i"
                                    }
                                },
                                then: "rings"
                            },
                        ],
                        default: "gifts"
                    }
                }
            }
        }]
    ).catch(() => {});
});

const schema = mongoose.model('Shop', new mongoose.Schema({
    name: String,
    category: { type: String, default: "gifts" }, // rings | roles | gifts
    type: {type: String, default: "normal"},
    desc: String,
    coin: {type: Number, default: 0},
    gold: {type: Number, default: 0},
    emoji: String,
    role: {type: Boolean, default: false},
    roleID: String,
    loveLevelIncrease: {type: Number, default: 0}
}));

module.exports = schema;
