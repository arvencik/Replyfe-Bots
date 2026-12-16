const mongoose = require("mongoose");

const ilerlemeSub = {
    mesaj:   { type: Number, default: 0 },
    bilet:   { type: Number, default: 0 },
    davet:   { type: Number, default: 0 },
    kayit:   { type: Number, default: 0 },
    ses:     { type: Number, default: 0 }, // ms
    yetkili: { type: Number, default: 0 },
    stream:  { type: Number, default: 0 }, // ms
};

const schema = mongoose.model('WeeklyBadge', new mongoose.Schema({
    _id:      String,
    hafta:    { type: Date },
    roleId:   { type: String },
    ilerleme: { type: Object, default: { mesaj: 0, bilet: 0, davet: 0, kayit: 0, ses: 0, yetkili: 0, stream: 0, afk: 0 } },
    gecenHafta: {
        hafta:    { type: Date },
        roleId:   { type: String },
        ilerleme: { type: Object, default: { mesaj: 0, bilet: 0, davet: 0, kayit: 0, ses: 0, yetkili: 0, stream: 0, afk: 0 } },
    },
    bildirimAtildi: { type: Boolean, default: false },
    bekletSonra:    { type: Date, default: null },
}));

module.exports = schema;
