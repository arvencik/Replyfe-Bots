// Rozet sistemi statik metadata ve varsayılan görev değerleri
// Bu dosya hem Rozet.js hem Global.Web.Clients.js tarafından import edilir.
//
// Her rozet bir "slot"tur. Slot'a bağlı rol ID'si .ysetup → Rozet Ayarları menüsünden
// GUILD_SETTINGS.Ayarlar.rozetRolleri.<slot> alanına yazılır. Orada değer yoksa
// aşağıdaki varsayilanRol kullanılır (mevcut kurulumlar bozulmasın diye).

const ROZET_SLOTLARI = {
    chat_sorumlu:         { isim: 'Chat Sorumlusu',              tip: 'Sorumluluk',  icon: '💬', varsayilanRol: '1435639669076525176', gorevDefault: { mesaj: 2000, afk: 15 } },
    oryantasyon_sorumlu:  { isim: 'Oryantasyon Sorumlusu',       tip: 'Sorumluluk',  icon: '🎓', varsayilanRol: '1435639667683758123', gorevDefault: { bilet: 3,    afk: 15 } },
    invite_sorumlu:       { isim: 'Invite Sorumlusu',            tip: 'Sorumluluk',  icon: '📨', varsayilanRol: '1478537203096490044', gorevDefault: { davet: 15,   afk: 15 } },
    register_sorumlu:     { isim: 'Register Sorumlusu',          tip: 'Sorumluluk',  icon: '📋', varsayilanRol: '1435639671366352968', gorevDefault: { kayit: 30,  afk: 15 } },
    public_sorumlu:       { isim: 'Public Sorumlusu',            tip: 'Sorumluluk',  icon: '🎤', varsayilanRol: '1435639671962210377', gorevDefault: { ses: 30,    afk: 15 } },
    yetkili_sorumlu:      { isim: 'Yetkili Alım Sorumlusu',      tip: 'Sorumluluk',  icon: '⭐', varsayilanRol: '1435639662428291225', gorevDefault: { yetkili: 5, afk: 15 } },
    streamer_sorumlu:     { isim: 'Streamer Sorumlusu',          tip: 'Sorumluluk',  icon: '📡', varsayilanRol: '1435639674323472465', gorevDefault: { stream: 30, afk: 15 } },
    chat_denetleyici:     { isim: 'Chat Denetleyicisi',          tip: 'Denetleyici', icon: '💬', varsayilanRol: '1471243340228988960', gorevDefault: { mesaj: 4000, afk: 15 } },
    oryantasyon_denetleyici: { isim: 'Oryantasyon Denetleyicisi', tip: 'Denetleyici', icon: '🎓', varsayilanRol: '1471243336647049278', gorevDefault: { bilet: 8,    afk: 15 } },
    invite_denetleyici:   { isim: 'Invite Denetleyicisi',        tip: 'Denetleyici', icon: '📨', varsayilanRol: '1478537799933104268', gorevDefault: { davet: 30,  afk: 15 } },
    register_denetleyici: { isim: 'Register Denetleyicisi',      tip: 'Denetleyici', icon: '📋', varsayilanRol: '1471243330661781657', gorevDefault: { kayit: 50,  afk: 15 } },
    public_denetleyici:   { isim: 'Public Denetleyicisi',        tip: 'Denetleyici', icon: '🎤', varsayilanRol: '1471243342867075113', gorevDefault: { ses: 50,    afk: 15 } },
    yetkili_denetleyici:  { isim: 'Yetkili Alım Denetleyicisi',  tip: 'Denetleyici', icon: '⭐', varsayilanRol: '1472272998609457265', gorevDefault: { yetkili: 8, afk: 15 } },
    streamer_denetleyici: { isim: 'Streamer Denetleyicisi',      tip: 'Denetleyici', icon: '📡', varsayilanRol: '1471243349854785715', gorevDefault: { stream: 50, afk: 15 } },
};

// Rozet bildirimlerinin varsayılanları (Ayarlar.rozetBildirimKanali / rozetBildirimRolleri boşsa)
const VARSAYILAN_BILDIRIM_KANALI = '1507059905553764556';
const VARSAYILAN_BILDIRIM_ROLLERI = ['1471920248151085279', '1471110233559535686'];

// Geçerli görev tipleri ve birimleri
const GOREV_TIPLERI = {
    mesaj:   { label: 'Mesaj',   birim: 'Adet',    min: 1,   max: 10000 },
    bilet:   { label: 'Bilet',   birim: 'Bilet',   min: 1,   max: 100   },
    davet:   { label: 'Davet',   birim: 'Davet',   min: 1,   max: 100   },
    kayit:   { label: 'Kayıt',   birim: 'Kayıt',   min: 1,   max: 200   },
    ses:     { label: 'Ses',     birim: 'Saat',    min: 1,   max: 200   },
    yetkili: { label: 'Yetkili', birim: 'Yetkili', min: 1,   max: 50    },
    stream:  { label: 'Yayın',   birim: 'Saat',    min: 1,   max: 200   },
    afk:     { label: 'AFK',     birim: 'Saat',    min: 1,   max: 200   },
};

/**
 * Slot'a bağlı güncel rol ID'si. Ayarlarda boş string ("") kayıtlıysa slot kapalıdır.
 * @param {string} slot
 * @param {Object} ayarlar — GUILD_SETTINGS.Ayarlar
 */
function slotRolId(slot, ayarlar) {
    const kayitli = ayarlar?.rozetRolleri?.[slot];
    if (kayitli !== undefined && kayitli !== null) return kayitli || null;
    return ROZET_SLOTLARI[slot]?.varsayilanRol || null;
}

/**
 * Ayarlara göre { rolID: { slot, isim, tip, icon, gorevDefault } } haritası.
 * @param {Object} ayarlar — GUILD_SETTINGS.Ayarlar
 */
function rozetRolleriniCoz(ayarlar) {
    const harita = {};
    for (const [slot, data] of Object.entries(ROZET_SLOTLARI)) {
        const rolId = slotRolId(slot, ayarlar);
        if (rolId && !harita[rolId]) harita[rolId] = { slot, ...data };
    }
    return harita;
}

/**
 * DB override'ları ile merged edilmiş gorev nesnesini döndürür.
 * Override önce slot adıyla, yoksa (eski kayıtlar) rol ID'siyle aranır.
 * @param {string} slot
 * @param {Object} dbOverrides — Ayarlar.rozetGorevler içeriği
 * @param {string} [rolId]
 */
function mergeGorev(slot, dbOverrides, rolId) {
    const defaults = ROZET_SLOTLARI[slot]?.gorevDefault || {};
    const override = dbOverrides?.[slot] || (rolId && dbOverrides?.[rolId]) || dbOverrides?.[ROZET_SLOTLARI[slot]?.varsayilanRol] || {};
    return Object.assign({}, defaults, override);
}

function bildirimKanali(ayarlar) {
    return ayarlar?.rozetBildirimKanali || VARSAYILAN_BILDIRIM_KANALI;
}

function bildirimRolleri(ayarlar) {
    return Array.isArray(ayarlar?.rozetBildirimRolleri) ? ayarlar.rozetBildirimRolleri : VARSAYILAN_BILDIRIM_ROLLERI;
}

/**
 * Guard silinen bir rolü/kanalı yeni ID ile geri kurduğunda rozet ayarlarını günceller.
 * queryManage içindeki $set objesine eklenecek alanları döndürür.
 */
function rozetIdGuncellemesi(ayarlar, eskiId, yeniId) {
    const set = {};
    for (const slot of Object.keys(ROZET_SLOTLARI)) {
        if (slotRolId(slot, ayarlar) === eskiId) set[`Ayarlar.rozetRolleri.${slot}`] = yeniId;
    }
    if (bildirimKanali(ayarlar) === eskiId) set['Ayarlar.rozetBildirimKanali'] = yeniId;
    const roller = bildirimRolleri(ayarlar);
    if (roller.includes(eskiId)) set['Ayarlar.rozetBildirimRolleri'] = roller.map(r => r === eskiId ? yeniId : r);
    return set;
}

module.exports = {
    ROZET_SLOTLARI, GOREV_TIPLERI,
    slotRolId, rozetRolleriniCoz, mergeGorev,
    bildirimKanali, bildirimRolleri, rozetIdGuncellemesi,
};
