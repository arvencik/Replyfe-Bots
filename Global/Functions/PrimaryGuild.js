/**
 * Primary guild bilgisini almak için global helper fonksiyon
 * @param {Object} source - Packet veya memberData objesi
 * @returns {Object} - { primaryGuildData, primaryGuildId }
 */
const getPrimaryGuild = global.getPrimaryGuild = function(source) {
    if(source && source.d && source.d.user) {
        const primaryGuildData = source.d.user?.primary_guild || {};
        const primaryGuildId = primaryGuildData.identity_guild_id || null;
        return { primaryGuildData, primaryGuildId };
    }
    
    if(source && source.user) {
        const primaryGuildData = source.user?.primary_guild || {};
        const primaryGuildId = primaryGuildData.identity_guild_id || null;
        return { primaryGuildData, primaryGuildId };
    }
    
    // Varsayılan değerler
    return { primaryGuildData: {}, primaryGuildId: null };
};

const normalizeGuildId = (value) => {
    if (value == null) return null;
    const text = String(value).trim();
    return /^\d{17,20}$/.test(text) ? text : null;
};

/**
 * Guild tag için geçerli primary guild ID listesini döner.
 * Her zaman ana sunucu ID'si listede tutulur.
 */
const getGuildTagPrimaryGuildIds = global.getGuildTagPrimaryGuildIds = function() {
    const mainGuildId = normalizeGuildId(global?.sistem?.SERVER?.ID);
    const extraIds = Array.isArray(global?.ayarlar?.guildTagPrimaryGuildIds)
        ? global.ayarlar.guildTagPrimaryGuildIds
        : [];

    const ids = new Set();
    if (mainGuildId) ids.add(mainGuildId);
    for (const id of extraIds) {
        const normalized = normalizeGuildId(id);
        if (normalized) ids.add(normalized);
    }

    return [...ids];
};

/**
 * Verilen primary guild ID, guild tag sisteminde geçerli mi?
 */
const isGuildTagPrimaryGuildId = global.isGuildTagPrimaryGuildId = function(primaryGuildId) {
    const normalized = normalizeGuildId(primaryGuildId);
    if (!normalized) return false;
    return getGuildTagPrimaryGuildIds().includes(normalized);
};

module.exports = { getPrimaryGuild, getGuildTagPrimaryGuildIds, isGuildTagPrimaryGuildId };

