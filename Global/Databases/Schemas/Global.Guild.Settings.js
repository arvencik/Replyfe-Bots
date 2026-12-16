const mongoose = require('mongoose')

const schema = mongoose.models['Guild'] || mongoose.model('Guild', new mongoose.Schema({
    _id: String,
    guildID: String,
    Date: { type: Date, default: Date.now() },
    Caches: {
        type: Object, default: {
            leaderboardVoice: undefined,
            leaderboardText: undefined,
            latest: undefined,
            lastRecord: undefined,
            lastTagged: undefined,
            lastStaff: undefined,
            Charts: []
        }
    },

    Ayarlar: {
        type: Object, default: {
            // Stat Ayarları
            _chats: [],
            _voices: [],
            _staffs: [],
            izinliKategoriler: [],
            fullPuanKategoriler: [],
            ayrıkKanallar: [],

            Sistem: true,
            tamSesPuan: 5.5,
            yarımSesPuan: 1,
            yayinPuan: 10,
            davetPuan: 1,
            reklamLimit: 3,
            mesajPuan: 0.1,
            taglıPuan: 20,
            yetkiliPuan: 20,
            kayıtPuan: 2.5,
            görevPuan: 5,
            // Stat Ayarları


            minYaş: "17",
            taglar: [],
            chatİltifat: true,
            type: true,
            guildtag: true,
            guildTagPrimaryGuildIds: [],
            Tagsızsistem: false,
            isimyas: true,
            taglıalım: false,
            yetkiliTaglıAlım: true,
            otoKayıt: true,
            otoIsim: true,
            kufurEngel: true,
            // reklamEngel: Discord davetleri (discord.gg / invite) — ayrı
            reklamEngel: true,
            // linkEngel: diğer tüm linkler (http/https/www/.com vs) — ayrı
            linkEngel: true,
            chatİzinliler: [],
            spamCapsİzinliKanallar: [],
            kufurEngelMuafKanallar: [],
            chatGuardEnabled: true,
            chatGuardLog: null,
            chatGuardLogEnabled: false,
            spamEngel: true,
            capsEngel: false,
            mentionEngel: true,
            uzunMesajEngel: true,
            hashtagEngel: false,
            emojiFloodEngel: false,
            satirFloodEngel: false,
            yukselenCeza: false,
            özelRoller: [],
            kurucuRolleri: [],
            returnRolleri: [],
            yönetimRolleri: [],
            altYönetimRolleri: [],
            üstYönetimRolleri: [],
            teyitciRolleri: [],
            Yetkiler: [],
            musicRooms: [],
            kayıtsızLimit: "3",
            muteLimit: "5",
            voiceMuteLimit: "5",
            jailLimit: "5",
            banLimit: "3",
            teyitZorunlu: true,
            özelOda: false,
            Etkinlik: false,
            Toplantı: false,
            seviyeSistemi: true,
            statRozet: true,
            yapayzekakayit: true,
            yetkiliCagirSistemi: true,
            streamGuardEnabled: false,
            StreamerSystem: true,
            streamerRolü: null,
            yetkiSalmaKanalı: null,
            streamerCezalıRolü: null,
            serverName: (global.sistem && global.sistem.SERVER && global.sistem.SERVER.Name) ? global.sistem.SERVER.Name : "Arven Was Here ❤️",
            puanliYetkiSistemi: true,
            yetkiYonetimDefaults: (() => {
                const { yetkiYonetimDefaults } = require('../../Settings/_settings.js');
                return {
                    alt: { ...yetkiYonetimDefaults.alt },
                    orta: { ...yetkiYonetimDefaults.orta },
                    ust: { ...yetkiYonetimDefaults.ust },
                    kurucu: { ...yetkiYonetimDefaults.kurucu }
                };
            })(),
            yükseltimSınırı: "3",
            etkinlikPuan: "0.01",
            tagsiz: "•",
            oryantasyonZorunluRoller: [],
            oryantasyonZorunluBaslamaTarihi: null,
            staff: ["485837416670953484"],
            yetkiliYasaklıTag: [

            ],

            // Kadın Sohbet Yönetim Sistemi
            kadinSohbetKanali: null,
            kadinSohbetAcik: false,
            kadinSohbetOtomatikSistem: false,
            kadinSohbetZamanAraliklari: [],

            // Liderlik Yönetim Paneli (.lyp / .lypy) — rol ID'leri ve log kanalı TAMAMEN sunucuya
            // özeldir, .lypy (Bot Owner) ile RoleSelectMenu/ChannelSelectMenu üzerinden ayarlanır.
            // Alan başlıkları/etiketleri gibi sabit metinler Global/Functions/LeadershipPanel.Helper.js
            // içinde merkezi olarak tutulur, burada sadece rol/kanal ID'leri bulunur.
            liderlikLogKanali: null,
            liderlikRoller: {
                sorunCozme: { leaderRoleId: null, responsibleRoleId: null },
                etkinlik: { leaderRoleId: null, responsibleRoleId: null, supervisorRoleId: null },
                banCeza: { leaderRoleId: null, responsibleRoleId: null, supervisorRoleId: null },
                yetkiliAlim: { leaderRoleId: null, responsibleRoleId: null, supervisorRoleId: null },
                kayit: { leaderRoleId: null, responsibleRoleId: null, supervisorRoleId: null },
                oryantasyon: { leaderRoleId: null, responsibleRoleId: null, supervisorRoleId: null },
                chat: { leaderRoleId: null, responsibleRoleId: null, supervisorRoleId: null },
                public: { leaderRoleId: null, responsibleRoleId: null, supervisorRoleId: null },
                streamer: { leaderRoleId: null, responsibleRoleId: null, supervisorRoleId: null },
                invite: { leaderRoleId: null, responsibleRoleId: null, supervisorRoleId: null }
            }
        }
    },

    talentPerms: Object,
}));

module.exports = schema;