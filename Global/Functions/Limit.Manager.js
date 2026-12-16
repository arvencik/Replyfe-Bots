const { Collection } = require('discord.js');
const GUARD_SETTINGS = require('../Databases/Schemas/Guards/Global.Guard.Settings');
const GUARD_RATE_LIMITS = require('../Databases/Schemas/Guards/Guard.RateLimits');
const ms = require('ms');

const limits = new Collection();
const guardSettingsCache = new Map();
const userLimitsCache = new Map(); // Kullanıcı bazlı limit cache
const CACHE_TIME = 3 * 60 * 1000; // 3 dakika (daha agresif cache)
const USER_CACHE_TIME = 30 * 1000; // 30 saniye user cache

const system = require("../Settings/_system.json");
require("../Settings/patchSistemOwners").applyOwnersPatch(system);
const GUILD_SETTINGS = require('../Databases/Schemas/Global.Guild.Settings');

// Cache temizleme interval'i
setInterval(() => {
    const now = Date.now();
    for (const [key, value] of guardSettingsCache.entries()) {
        if ((now - value.timestamp) > CACHE_TIME) {
            guardSettingsCache.delete(key);
        }
    }
    for (const [key, value] of userLimitsCache.entries()) {
        if ((now - value.timestamp) > USER_CACHE_TIME) {
            userLimitsCache.delete(key);
        }
    }
}, 60000); // Her dakika cache temizle

/**
 * @param {string} id - Member ID
 * @param {string} type - Limit type (banLimit, jailLimit, etc.)
 * @param {object} message - Discord Message object
 * @returns {Promise<boolean>} - Returns true if within limit, false if limit exceeded
 */
async function checkLimit(id, type, message) {
    const ayarlar = global.ayarlar || {};

    // Muafiyet Kontrolleri
    if (
        system.OWNERS.includes(id) || // Bot Ownerları
        (ayarlar.staff && ayarlar.staff.includes(id)) || // Bot Staffları
        message.guild.ownerId === id // Sunucu Sahibi
    ) {
        return true;
    }

    // Cache'den guard settings al (stale-while-revalidate)
    let guardSettings = guardSettingsCache.get(message.guild.id);
    if (!guardSettings) {
        // İlk kez: doğrudan DB'den al
        guardSettings = {
            data: await GUARD_SETTINGS.findOne({ guildID: message.guild.id }),
            timestamp: Date.now()
        };
        guardSettingsCache.set(message.guild.id, guardSettings);
    } else if ((Date.now() - guardSettings.timestamp) > CACHE_TIME) {
        // Stale: eski veriyi hemen kullan, arka planda güncelle
        GUARD_SETTINGS.findOne({ guildID: message.guild.id })
            .then(data => guardSettingsCache.set(message.guild.id, { data, timestamp: Date.now() }))
            .catch(() => {});
    }
    
    if (!guardSettings.data) return true;

    // unManageable listesinde olanlar limitsiz işlem yapabilir
    if (guardSettings.data.unManageable.some(x => x === id || (message.member && message.member.roles.cache.has(x)))) {
        return true;
    }

    // Yeni sistem: aksiyon bazlı limit yoksa sınırsız kabul edilir
    const actionLimit = guardSettings.data.actionLimits?.[type];
    let limitValue = actionLimit ? Number(actionLimit.count) : null;
    let limitTimeRaw = actionLimit?.time;

    // Üye/rol bazlı özel limit override
    const memberLimits = guardSettings.data.memberLimits || {};
    let memberEntry = memberLimits[id];
    if (!memberEntry && message.member) {
        for (const roleId of message.member.roles.cache.keys()) {
            if (memberLimits[roleId]) {
                memberEntry = memberLimits[roleId];
                break;
            }
        }
    }
    const resolveCustomLimit = (entry, action) => {
        if (!entry || typeof entry !== 'object') return null;

        // Yeni format: { actionLimits: { roles: {count,time}, ... }, default: {count,time} }
        if (entry.actionLimits && typeof entry.actionLimits === 'object') {
            const actionCfg = entry.actionLimits[action];
            if (actionCfg && Number(actionCfg.count) > 0 && String(actionCfg.time || '').trim()) return actionCfg;
            if (entry.default && Number(entry.default.count) > 0 && String(entry.default.time || '').trim()) return entry.default;
        }

        // Eski format: { count, time }
        if (Number(entry.count) > 0 && String(entry.time || '').trim()) return entry;
        return null;
    };

    const customCfg = resolveCustomLimit(memberEntry, type);
    if (customCfg) {
        limitValue = Number(customCfg.count) || limitValue;
        limitTimeRaw = customCfg.time || limitTimeRaw;
    }
    if (!limitValue || limitValue < 1 || !limitTimeRaw) return true;

    const cacheKey = `${id}_${type}_${message.guild.id}`;
    const now = Date.now();
    const limitTime = ms(limitTimeRaw);
    if (!limitTime) return true;

    // User cache kontrol - çok sık tekrarlanan kontrolleri engelle
    const userCache = userLimitsCache.get(cacheKey);
    if (userCache && (now - userCache.timestamp) < 1000) { // 1 saniye içinde tekrar kontrol etme
        return userCache.result;
    }

    // In-memory'de yoksa DB'den yükle (restart sonrası dayanıklılık)
    let userLimits = limits.get(`${id}_${type}`);
    if (!userLimits) {
        try {
            const dbRecord = await GUARD_RATE_LIMITS.findOne({ userID: id, guildID: message.guild.id, actionType: type });
            userLimits = dbRecord ? dbRecord.actions.map(a => a.date) : [];
            limits.set(`${id}_${type}`, userLimits);
        } catch {
            userLimits = [];
        }
    }

    // Süresi dolmuş işlemleri temizle (sadece son 50 kayıt tut)
    const activeLimits = userLimits.filter(x => (now - x) < limitTime).slice(-50);

    if (activeLimits.length >= limitValue) {
        // User cache'e sonucu kaydet
        userLimitsCache.set(cacheKey, { result: false, timestamp: now });

        // Limit aşıldı, üyeyi şüpheliye at (async olarak, bekleme)
        if (message.member && ayarlar.şüpheliRolü) {
            message.member.setRoles(ayarlar.şüpheliRolü).catch(() => {});

            const logChannel = message.guild.kanalBul("guard-log");
            if (logChannel) {
                logChannel.send({
                    content: `${message.member} (\`${message.member.id}\`) isimli yetkili **${type}** limitini (${limitValue}) aştığı için şüpheliye atıldı.\nSon işlemler: <t:${Math.floor(now / 1000)}:R>`
                }).catch(() => {});
            }
        }
        return false;
    }

    activeLimits.push(now);
    limits.set(`${id}_${type}`, activeLimits);

    // DB'ye asenkron olarak yaz (restart sonrası dayanıklılık)
    const expiresAt = new Date(now + limitTime);
    GUARD_RATE_LIMITS.findOneAndUpdate(
        { userID: id, guildID: message.guild.id, actionType: type },
        {
            $push: { actions: { proc: type, date: now } },
            $set: { expiresAt }
        },
        { upsert: true, new: true }
    ).catch(() => {});

    // User cache'e sonucu kaydet
    userLimitsCache.set(cacheKey, { result: true, timestamp: now });

    return true;
}

module.exports = { checkLimit };
