const mongoose = require("mongoose");

const schema = mongoose.model('Staff', new mongoose.Schema({
    _id: String,
    Baslama: {type: Date, default: Date.now()},
    Yönetim: {type: Boolean, default: false},
    Rolde: {type: Number, default: Date.now()},
        // Görev Sistemi
        Mission: {type: Object, default: {
            Tagged: 0,
            Register: 0,
            Invite: 0,
            Staff: 0,
            Sorumluluk: 0,
            CompletedSorumluluk: false,
            completedMission: 0,
            CompletedStaff: false,
            CompletedInvite: false,
            CompletedAllVoice: false,
            CompletedPublicVoice: false,
            CompletedTagged: false,
            CompletedRegister: false,
        }},
    
    // Puanlama Sistemi
    Point: {type: Number, default: 0 },
    staffNo: {type: Number, default: 1 },
    staffExNo: {type: Number, default: 0},
    Register: {type: Number, default: 0},
    Invite: {type: Number, default: 0},
    Tag: {type: Number, default: 0},
    Yetkili: {type: Number, default: 0},
    Görev: {type: Number, default: 0},
    Ses: { type: Map, default: {}},
    Mesaj: {type: Number, default: 0},
    Yayın: {type: Number, default: 0},
    Bonus: {type: Number, default: 0},
    Etkinlik: {type: Number, default: 0},
    Toplantı: {type: Number, default: 0},
    ToplamEtkinlik: {type: Number, default: 0},
    ToplamToplantı: {type: Number, default: 0},
    ToplamSes: {type: Number, default: 0},
    ToplamMesaj: {type: Number, default: 0},
    ToplamSesListe: { type: Map, default: {}},
    ToplamBonus: {type: Number, default: 0 },
    ToplamPuan: {type: Number, default: 0},
    InviteBase: {type: Number, default: 0},
    Responsibilitys: { type: Object, default: {} },
    Orientation: { type: Object, default: {
      status: null,
      startedAt: null,
      finishedAt: null,
      duration: 0,
      score: null,
      startedBy: null,
      completedBy: null,
      responsible: null,
      voiceChannelId: null,
      voiceChannelName: null,
      role: null
    } },
    lastInactivityWarn: { type: Number, default: 0 }, // son inaktivite uyarısının gönderildiği tarih (ms)
}));

module.exports = schema;