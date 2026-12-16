// .lyp / .lypy ortak yardımcıları — alan sırası ve sabit metinler (panel başlığı, liste/buton
// etiketleri) burada merkezi olarak tutulur. Rol/kanal ID'leri ise KESİNLİKLE buraya değil,
// her sunucunun kendi Ayarlar.liderlikRoller / Ayarlar.liderlikLogKanali alanına kaydedilir.
const GUILD_SETTINGS = require('../Databases/Schemas/Global.Guild.Settings');

const AREA_ORDER = ["sorunCozme", "etkinlik", "banCeza", "yetkiliAlim", "kayit", "oryantasyon", "chat", "public", "streamer", "invite"];

const AREA_META = {
    sorunCozme: {
        panelTitle: "SORUN ÇÖZME YÖNETİM PANELİ", logAreaName: "Sorun Çözme Alanı",
        leaderRoleName: "Sorun Çözme Lideri", hasSupervisor: false,
        responsibleRoleName: "Sorun Çözücü", responsibleListLabel: "Sorun Çözücüler", responsibleButtonWord: "Sorun Çözücü"
    },
    etkinlik: {
        panelTitle: "ETKİNLİK YÖNETİM PANELİ", logAreaName: "Etkinlik Alanı",
        leaderRoleName: "Etkinlik Lideri", hasSupervisor: true,
        responsibleRoleName: "Etkinlik Sorumlusu", responsibleListLabel: "Etkinlik Sorumluları", responsibleButtonWord: "Sorumlu",
        supervisorRoleName: "Etkinlik Denetleyicisi", supervisorListLabel: "Etkinlik Denetleyicileri"
    },
    banCeza: {
        panelTitle: "BAN & CEZA YÖNETİM PANELİ", logAreaName: "Ban & Ceza Alanı",
        leaderRoleName: "Ban & Ceza Lideri", hasSupervisor: true,
        responsibleRoleName: "Ban & Ceza Sorumlusu", responsibleListLabel: "Ban & Ceza Sorumluları", responsibleButtonWord: "Sorumlu",
        supervisorRoleName: "Ban & Ceza Denetleyicisi", supervisorListLabel: "Ban & Ceza Denetleyicileri"
    },
    yetkiliAlim: {
        panelTitle: "YETKİLİ ALIM YÖNETİM PANELİ", logAreaName: "Yetkili Alım Alanı",
        leaderRoleName: "Yetkili Alım Lideri", hasSupervisor: true,
        responsibleRoleName: "Yetkili Alım Sorumlusu", responsibleListLabel: "Yetkili Alım Sorumluları", responsibleButtonWord: "Sorumlu",
        supervisorRoleName: "Yetkili Alım Denetleyicisi", supervisorListLabel: "Yetkili Alım Denetleyicileri"
    },
    kayit: {
        panelTitle: "KAYIT YÖNETİM PANELİ", logAreaName: "Kayıt Alanı",
        leaderRoleName: "Kayıt Lideri", hasSupervisor: true,
        responsibleRoleName: "Kayıt Sorumlusu", responsibleListLabel: "Kayıt Sorumluları", responsibleButtonWord: "Sorumlu",
        supervisorRoleName: "Kayıt Denetleyicisi", supervisorListLabel: "Kayıt Denetleyicileri"
    },
    oryantasyon: {
        panelTitle: "ORYANTASYON YÖNETİM PANELİ", logAreaName: "Oryantasyon Alanı",
        leaderRoleName: "Oryantasyon Lideri", hasSupervisor: true,
        responsibleRoleName: "Oryantasyon Sorumlusu", responsibleListLabel: "Oryantasyon Sorumluları", responsibleButtonWord: "Sorumlu",
        supervisorRoleName: "Oryantasyon Denetleyicisi", supervisorListLabel: "Oryantasyon Denetleyicileri"
    },
    chat: {
        panelTitle: "CHAT YÖNETİM PANELİ", logAreaName: "Chat Alanı",
        leaderRoleName: "Chat Lideri", hasSupervisor: true,
        responsibleRoleName: "Chat Sorumlusu", responsibleListLabel: "Chat Sorumluları", responsibleButtonWord: "Sorumlu",
        supervisorRoleName: "Chat Denetleyicisi", supervisorListLabel: "Chat Denetleyicileri"
    },
    public: {
        panelTitle: "PUBLIC YÖNETİM PANELİ", logAreaName: "Public Alanı",
        leaderRoleName: "Public Lideri", hasSupervisor: true,
        responsibleRoleName: "Public Sorumlusu", responsibleListLabel: "Public Sorumluları", responsibleButtonWord: "Sorumlu",
        supervisorRoleName: "Public Denetleyicisi", supervisorListLabel: "Public Denetleyicileri"
    },
    streamer: {
        panelTitle: "STREAMER YÖNETİM PANELİ", logAreaName: "Streamer Alanı",
        leaderRoleName: "Streamer Lideri", hasSupervisor: true,
        responsibleRoleName: "Streamer Sorumlusu", responsibleListLabel: "Streamer Sorumluları", responsibleButtonWord: "Sorumlu",
        supervisorRoleName: "Streamer Denetleyicisi", supervisorListLabel: "Streamer Denetleyicileri"
    },
    invite: {
        panelTitle: "INVITE YÖNETİM PANELİ", logAreaName: "Invite Alanı",
        leaderRoleName: "Invite Lideri", hasSupervisor: true,
        responsibleRoleName: "Invite Sorumlusu", responsibleListLabel: "Invite Sorumluları", responsibleButtonWord: "Sorumlu",
        supervisorRoleName: "Invite Denetleyicisi", supervisorListLabel: "Invite Denetleyicileri"
    }
};

const EMPTY_ROLLER = () => {
    const out = {};
    for (const key of AREA_ORDER) {
        out[key] = AREA_META[key].hasSupervisor
            ? { leaderRoleId: null, responsibleRoleId: null, supervisorRoleId: null }
            : { leaderRoleId: null, responsibleRoleId: null };
    }
    return out;
};

// DB'deki Ayarlar.liderlikRoller / liderlikLogKanali alanlarını okur; guild ayar dokümanı
// eski (bu alanlar hiç yazılmamış) olsa bile güvenli varsayılanlarla döner.
async function getLeadershipConfig(guildID) {
    const doc = await GUILD_SETTINGS.findOne({ guildID });
    const ayarlar = (doc && doc.Ayarlar) ? doc.Ayarlar : {};
    const roller = ayarlar.liderlikRoller && typeof ayarlar.liderlikRoller === 'object' ? ayarlar.liderlikRoller : {};
    const merged = EMPTY_ROLLER();
    for (const key of AREA_ORDER) {
        if (roller[key]) merged[key] = { ...merged[key], ...roller[key] };
    }
    return {
        liderlikRoller: merged,
        liderlikLogKanali: ayarlar.liderlikLogKanali || null
    };
}

function isConfigured(liderlikRoller) {
    return AREA_ORDER.some(key => !!liderlikRoller[key]?.leaderRoleId);
}

// Kullanıcının Lider rolüne sahip olduğu TÜM alanları döner (öncelik sırası yok — hepsi gösterilir).
function findMemberAreas(member, liderlikRoller) {
    return AREA_ORDER.filter(key => {
        const leaderRoleId = liderlikRoller[key]?.leaderRoleId;
        return leaderRoleId && member.roles.cache.has(leaderRoleId);
    });
}

function emojiId(guild, emojiKey) {
    if (!emojiKey) return null;
    const e = guild.emojiGöster(emojiKey);
    if (e && typeof e === 'object' && e.id) return e.id;
    return null;
}

function applyEmoji(builder, guild, emojiKey) {
    const id = emojiId(guild, emojiKey);
    if (id) builder.setEmoji(id);
    return builder;
}

function membersList(guild, roleId) {
    if (!roleId) return [];
    const role = guild.roles.cache.get(roleId);
    if (!role) return [];
    return [...role.members.values()];
}

module.exports = {
    AREA_ORDER,
    AREA_META,
    EMPTY_ROLLER,
    getLeadershipConfig,
    isConfigured,
    findMemberAreas,
    emojiId,
    applyEmoji,
    membersList
};
