const ms = require('ms');
const RiskSettings = require('../Databases/Schemas/Guards/Guild.RiskScore.Settings');
const RiskRecord = require('../Databases/Schemas/Guards/Guild.RiskScore.Records');
const sendLog = require('./Logger.Helper');

const DEFAULT_SETTINGS = {
    enabled: false,
    points: { warn: 5, mute: 10, voiceMute: 10, timeout: 15, kick: 20, ban: 35, newAccount: 15 },
    levels: { medium: 26, high: 51, critical: 81 },
    expireDays: 30,
    newAccount: { enabled: false, days: 7 },
    autoAction: { action: 'none', timeoutDuration: '1d' },
};

const LEVELS = [
    { key: 'critical', label: 'Kritik', emoji: '🔴' },
    { key: 'high', label: 'Yüksek', emoji: '🟠' },
    { key: 'medium', label: 'Orta', emoji: '🟡' },
    { key: 'low', label: 'Düşük', emoji: '🟢' },
];

/**
 * @param {String} guildID
 * @returns {Promise<Object>} her zaman dolu (default'lu) bir ayar objesi döner, DB'ye yazmaz.
 */
async function getSettings(guildID) {
    const data = await RiskSettings.findOne({ _id: guildID }).lean().catch(() => null);
    if (!data) return DEFAULT_SETTINGS;
    return {
        enabled: data.enabled ?? DEFAULT_SETTINGS.enabled,
        points: { ...DEFAULT_SETTINGS.points, ...(data.points || {}) },
        levels: { ...DEFAULT_SETTINGS.levels, ...(data.levels || {}) },
        expireDays: data.expireDays ?? DEFAULT_SETTINGS.expireDays,
        newAccount: { ...DEFAULT_SETTINGS.newAccount, ...(data.newAccount || {}) },
        autoAction: { ...DEFAULT_SETTINGS.autoAction, ...(data.autoAction || {}) },
    };
}

/**
 * Aktif (süresi dolmamış) risk puanlarının toplamı.
 * @param {String} guildID
 * @param {String} userID
 */
async function getTotal(guildID, userID) {
    const res = await RiskRecord.aggregate([
        { $match: { guildID, userID, expiresAt: { $gt: new Date() } } },
        { $group: { _id: null, total: { $sum: "$points" } } }
    ]).catch(() => []);
    return res?.[0]?.total || 0;
}

/**
 * Aktif (süresi dolmamış) risk kayıtlarını en yeniden eskiye döner.
 * @param {String} guildID
 * @param {String} userID
 * @param {Number} limit
 */
async function getRecords(guildID, userID, limit = 10) {
    return RiskRecord.find({ guildID, userID, expiresAt: { $gt: new Date() } })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean()
        .catch(() => []);
}

/**
 * @param {Number} total
 * @param {Object} settings getSettings() çıktısı
 */
function getLevel(total, settings) {
    const levels = settings?.levels || DEFAULT_SETTINGS.levels;
    if (total >= levels.critical) return LEVELS[0];
    if (total >= levels.high) return LEVELS[1];
    if (total >= levels.medium) return LEVELS[2];
    return LEVELS[3];
}

/**
 * Bir üyeye risk puanı ekler; sistem kapalıysa ya da puan tanımlı değilse hiçbir şey yapmaz.
 * Kritik seviyeye yeni geçildiyse ve otomatik işlem tanımlıysa tetikler.
 * Tamamen fire-and-forget kullanılmak üzere tasarlandı, hata fırlatmaz.
 *
 * @param {import('discord.js').GuildMember} member
 * @param {'warn'|'mute'|'voiceMute'|'timeout'|'kick'|'ban'|'newAccount'} actionKey
 * @param {{id: String}} staff
 * @param {String} reason
 */
async function addRiskPoint(member, actionKey, staff, reason) {
    try {
        if (!member?.guild) return;
        const guildID = member.guild.id;
        const settings = await getSettings(guildID);
        if (!settings.enabled) return;

        const points = Number(settings.points[actionKey]) || 0;
        if (points <= 0) return;

        const previousTotal = await getTotal(guildID, member.id);
        const previousLevel = getLevel(previousTotal, settings);

        await new RiskRecord({
            guildID,
            userID: member.id,
            points,
            type: actionKey,
            reason: reason || "Sebep belirtilmedi.",
            staffID: staff?.id,
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + settings.expireDays * 86400000),
        }).save().catch(() => {});

        const newTotal = previousTotal + points;
        const newLevel = getLevel(newTotal, settings);

        const logChannel = member.guild.kanalBul?.("risk-skoru-log");
        if (logChannel) {
            sendLog({
                guildID,
                channelName: "risk-skoru-log",
                type: 'embed',
                content: {
                    embeds: [{
                        data: {
                            description: `${member} isimli üyeye \`${actionKey}\` işlemi nedeniyle **${points}** risk puanı eklendi. Güncel Risk Puanı: **${newTotal}** (${newLevel.emoji} ${newLevel.label})`,
                            color: 0xE67E22,
                            footer: { text: `${member.user?.tag || member.id} • Sebep: ${reason || "Belirtilmedi"}` },
                        }
                    }]
                }
            }).catch(() => {});
        }

        // Kritik seviyeye yeni geçildiyse otomatik işlem uygula
        if (newLevel.key === 'critical' && previousLevel.key !== 'critical' && settings.autoAction?.action && settings.autoAction.action !== 'none') {
            await applyAutoAction(member, settings.autoAction, newTotal).catch(() => {});
        }
    } catch (err) {
        console.error('[RISK_SCORE] addRiskPoint hatası:', err?.message || err);
    }
}

/**
 * Kritik seviyede tetiklenen otomatik işlemi uygular. addPunitives'e bağımlı değildir
 * (döngüye girip tekrar risk puanı eklenmesini önlemek için native discord.js API kullanılır).
 * @param {import('discord.js').GuildMember} member
 * @param {{action: String, timeoutDuration: String}} autoAction
 * @param {Number} total
 */
async function applyAutoAction(member, autoAction, total) {
    const reason = `Risk Skoru Sistemi — Kritik seviye otomatik işlem (Puan: ${total})`;
    if (!member.manageable && autoAction.action !== 'ban') return;

    if (autoAction.action === 'timeout') {
        await member.timeout(ms(autoAction.timeoutDuration || '1d'), reason).catch(() => {});
    } else if (autoAction.action === 'kick') {
        await member.kick(reason).catch(() => {});
    } else if (autoAction.action === 'ban') {
        await member.guild.members.ban(member.id, { reason }).catch(() => {});
    }

    const logChannel = member.guild.kanalBul?.("risk-skoru-log");
    if (logChannel) {
        sendLog({
            guildID: member.guild.id,
            channelName: "risk-skoru-log",
            type: 'embed',
            content: {
                embeds: [{
                    data: {
                        description: `${member} isimli üye **Kritik** risk seviyesine ulaştığı için otomatik olarak \`${autoAction.action}\` işlemine tabi tutuldu. Güncel Risk Puanı: **${total}**`,
                        color: 0xED4245,
                    }
                }]
            }
        }).catch(() => {});
    }
}

module.exports = { getSettings, getTotal, getLevel, getRecords, addRiskPoint };
