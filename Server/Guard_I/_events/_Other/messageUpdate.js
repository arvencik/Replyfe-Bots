const { ChannelType, EmbedBuilder, PermissionFlagsBits, AuditLogEvent } = require("discord.js");
const { checkProfanity } = require('../../../../Global/Functions/ProfanityAI');
const sendLog = require('../../../../Global/Functions/Logger.Helper');
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

const emojiler = require('../../../../Global/Settings/_emojis.json');
const inviteEngel = new RegExp(/(https?:\/\/)?(www\.)?(discord\.gg|discord\.me|discordapp\.com\/invite|discord\.com\/invite)\/([a-z0-9-.]+)?/i);
const linkTerms = [
    "http://", "https://", "www.",
    ".com", ".net", ".org", ".biz", ".io", ".gg", ".xyz", ".pw", ".party", ".com.tr", ".gl", ".rf.gd", ".az"
];
const linkRegex = new RegExp(linkTerms.map(r => r.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i');

const inviteCache = new Map();
const INVITE_CACHE_TTL = 5 * 60 * 1000;

function extractInviteCodes(text) {
    const str = String(text || "");
    const codes = [];
    for (const m of str.matchAll(new RegExp(inviteEngel.source, 'gi'))) {
        const code = (m && m[4]) ? String(m[4]).toLowerCase() : null;
        if (code) codes.push(code);
    }
    return codes;
}

async function getGuildInviteCodes(guild) {
    const gid = guild.id;
    const cached = inviteCache.get(gid);
    const now = Date.now();
    if (cached && (now - cached.ts) < INVITE_CACHE_TTL) return cached.codes;

    const codes = new Set();
    try {
        const invites = await guild.invites.fetch().catch(() => null);
        if (invites && typeof invites.forEach === "function") {
            invites.forEach((inv) => {
                if (inv && inv.code) codes.add(String(inv.code).toLowerCase());
            });
        }
    } catch (_) { }
    inviteCache.set(gid, { codes, ts: now });
    return codes;
}

const settingsCache = new Map();
global.GuardMessageUpdateSettingsCache = settingsCache;
const CACHE_TIME = 30000;

// Mesaj loglarının tekrar gönderilmesini önlemek için deduplication cache
const processedMessages = new Map();
const MESSAGE_LOG_DEDUP_TIME = 10000; // 10 saniye

async function getSettings(guildID) {
    const now = Date.now();
    const cached = settingsCache.get(guildID);
    if (cached && (now - cached.timestamp) < CACHE_TIME) return cached.settings;
    const settings = await GUILDS_SETTINGS.findOne({ guildID });
    settingsCache.set(guildID, { settings, timestamp: now });
    return settings;
}

function isChatGuardActive(_set = {}) {
    return _set.chatGuardEnabled !== false ||
        _set.kufurEngel ||
        _set.reklamEngel ||
        _set.linkEngel ||
        (_set.spamEngel !== false) ||
        _set.capsEngel ||
        (_set.mentionEngel !== false) ||
        (_set.uzunMesajEngel !== false) ||
        _set.hashtagEngel ||
        _set.emojiFloodEngel ||
        _set.satirFloodEngel;
}

const _LEET = { 'ı':'i','ğ':'g','ü':'u','ş':'s','ö':'o','ç':'c','@':'a','$':'s','!':'i','+':'t','0':'o','1':'i','3':'e','4':'a','5':'s','7':'t' };
function _normGuild(t) {
    return String(t||'').toLowerCase().split('').map(c=>_LEET[c]??c).join('').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
}
function checkGuildWords(text, badWords, whitelist) {
    if (!Array.isArray(badWords) || !badWords.length) return false;
    const normText = _normGuild(text);
    const tokens = normText.split(' ').filter(Boolean);
    const wl = Array.isArray(whitelist) ? whitelist.map(_normGuild).filter(Boolean) : [];
    if (wl.length) {
        const msgTokens = new Set(tokens);
        if (wl.some(w => msgTokens.has(w))) return false;
    }
    return badWords.some(w => {
        const wn = _normGuild(w);
        if (!wn || wn.length < 2) return false;
        const parts = wn.split(' ').filter(Boolean);
        if (parts.length === 1) return tokens.includes(parts[0]);
        for (let i = 0; i <= tokens.length - parts.length; i++) {
            if (parts.every((p, j) => tokens[i+j] === p)) return true;
        }
        return false;
    });
}

async function checkPermission(message, _set) {
    if (!message || !message.author || message.webhookId || message.author.bot || message.channel.type === ChannelType.DM) return true;
    
    // Ensure member is populated - fetch if necessary
    let member = message.member;
    if (!member && message.guild) {
        try {
            member = await message.guild.members.fetch(message.author.id);
        } catch (e) {
            return true; // Can't verify permissions, skip
        }
    }
    if (!member) return true;
    
    if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
    if (_set.staff && _set.staff.includes(member.id)) return true;

    const guardSet = await getGuardSettings(message.guild.id);
    if (guardSet) {
        if (guardSet.unManageable && guardSet.unManageable.includes(member.id)) return true;
        if (guardSet.unManageable && guardSet.unManageable.some(x => member.roles.cache.has(x))) return true;
    }

    if (_set.chatİzinliler) {
        if (_set.chatİzinliler.includes(member.id)) return true;
        if (_set.chatİzinliler.some(x => message.channel.id === x)) return true;
        if (_set.chatİzinliler.some(x => member.roles.cache.has(x))) return true;
    }
    if (_set.kurucuRolleri && _set.kurucuRolleri.some(oku => member.roles.cache.has(oku))) return true;
    if (_set.returnRolleri && _set.returnRolleri.some(oku => member.roles.cache.has(oku))) return true;
    if (_set.üstYönetimRolleri && _set.üstYönetimRolleri.some(oku => member.roles.cache.has(oku))) return true;
    if (_set.yönetimRolleri && _set.yönetimRolleri.some(oku => member.roles.cache.has(oku))) return true;
    if (_set.altYönetimRolleri && _set.altYönetimRolleri.some(oku => member.roles.cache.has(oku))) return true;
    if (_set.Yetkiler && _set.Yetkiler.some(oku => member.roles.cache.has(oku))) return true;

    return false;
}

async function getGuardSettings(guildID) {
    const GUARD_SETTINGS = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
    const guardCache = new Map();
    const now = Date.now();
    const cached = guardCache.get(guildID);
    if (cached && (now - cached.timestamp) < CACHE_TIME) return cached.settings;
    const settings = await GUARD_SETTINGS.findOne({ guildID });
    guardCache.set(guildID, { settings, timestamp: now });
    return settings;
}

module.exports = async (oldMessage, newMessage) => {
    if (newMessage.webhookId || !newMessage.author || newMessage.author.bot || !newMessage.guild || newMessage.channel.type === ChannelType.DM) return;

    // Deduplication kontrolü - aynı mesaj düzenlemesinin birden fazla loglanmasını engelle
    const dedupKey = `edit-${newMessage.id}-${newMessage.editedTimestamp || Date.now()}`;
    const now = Date.now();
    const lastProcessed = processedMessages.get(dedupKey);
    if (lastProcessed && (now - lastProcessed) < MESSAGE_LOG_DEDUP_TIME) {
        return; // Bu mesaj düzenlemesi zaten loglandı, tekrar loglama
    }
    processedMessages.set(dedupKey, now);
    
    // Eski cache kayıtlarını temizle (10 dakikadan eski)
    for (const [key, timestamp] of processedMessages) {
        if (now - timestamp > 600000) {
            processedMessages.delete(key);
        }
    }

    const _findServer = await getSettings(newMessage.guild.id);
    const _set = _findServer ? _findServer.Ayarlar : {};

    if (!isChatGuardActive(_set)) return;

    // Log update FIRST - log ALL edits regardless of permissions
    const eskiIcerik = oldMessage.content && oldMessage.content.length > 0 ? oldMessage.content : "Eski mesaj bulunamadı!";
    const yeniIcerik = newMessage.content && newMessage.content.length > 0 ? newMessage.content : "Yeni mesaj bulunamadı!";

    let arrow = newMessage.guild.emojiGöster(emojiler.Arrow);
    let nokta = newMessage.guild.emojiGöster(emojiler.miniicon);

    const guncellenenEmbed = new EmbedBuilder()
        .setColor("#43B581")
        .setAuthor({ name: "Mesaj Düzenlendi", iconURL: "https://cdn-icons-png.flaticon.com/512/1159/1159633.png" })
        .setThumbnail(newMessage.author.displayAvatarURL({ dynamic: true }))
        .setDescription(`${arrow} **Kullanıcı Bilgisi**
${nokta} **Üye:** ${newMessage.author} (\`${newMessage.author.id}\`)
${nokta} **Kanal:** ${newMessage.channel} (\`${newMessage.channel.id}\`)

${arrow} **Mesaj Detayları**
${nokta} **Yazılma Tarihi:** <t:${Math.floor(newMessage.createdTimestamp / 1000)}:F>
${nokta} **Zaman:** <t:${Math.floor(newMessage.createdTimestamp / 1000)}:R>

${arrow} **Eski Mesaj:**
\`\`\`diff
- ${eskiIcerik.replace(/`/g, "'")}
\`\`\`
${arrow} **Yeni Mesaj:**
\`\`\`diff
+ ${yeniIcerik.replace(/`/g, "'")}
\`\`\``)
        .setFooter({ text: `${newMessage.guild.name} • Mesaj Log Sistemi`, iconURL: newMessage.guild.iconURL({ dynamic: true }) })
        .setTimestamp();

    await sendLog({
        guildID: newMessage.guild.id,
        channelName: "mesaj-log",
        content: { embeds: [guncellenenEmbed] },
        type: "embed"
    }).catch(() => {});

    // Now check permissions for filter enforcement (küfür, reklam, etc.)
    if (await checkPermission(newMessage, _set)) return;

    if (newMessage.channel.id === _set.photoChatKanalı || newMessage.channel.id === _set.rphotoChatKanalı) {
        if (!newMessage.member?.permissions.has(PermissionFlagsBits.Administrator) && newMessage.attachments.size < 1) {
            await newMessage.delete().catch(() => { });
            return;
        }
    }

    const normalizedNew = newMessage.content.toLowerCase();
    if (_set.kufurEngel === true && !(_set.kufurEngelMuafKanallar && _set.kufurEngelMuafKanallar.includes(newMessage.channel.id)) && newMessage.content && newMessage.content.trim().length > 0) {
        const _wlPassEdit = Array.isArray(_set.chatGuardCleanWhitelist) && _set.chatGuardCleanWhitelist.length
            ? (() => {
                const normMsg = _normGuild(newMessage.content);
                const msgToks = new Set(normMsg.split(' ').filter(Boolean));
                return _set.chatGuardCleanWhitelist.some(w => { const wn = _normGuild(w); return wn && msgToks.has(wn); });
            })()
            : false;
        if (!_wlPassEdit) {
            const isProfanityEdit = await checkProfanity(newMessage.content);
            if (isProfanityEdit) { newMessage.delete().catch(() => { }); return; }
            if (checkGuildWords(newMessage.content, _set.chatGuardCustomBadWords, _set.chatGuardCleanWhitelist)) {
                newMessage.delete().catch(() => { }); return;
            }
        }
    }

    if (newMessage.activity && newMessage.channel.id !== _set.spotifyKanalı && newMessage.activity.partyId && newMessage.activity.partyId.startsWith("spotify:")) {
        newMessage.delete().catch(() => { });
        return;
    }

    const Caps = (newMessage.content.match(/[A-ZĞÇÖIÜ]/gm) || []).length;
    if (_set.capsEngel && !(_set.spamCapsİzinliKanallar && _set.spamCapsİzinliKanallar.some(x => newMessage.channel.id === x)) && (Caps / newMessage.content.length) >= 0.7 && newMessage.content.length >= 15 && !/^[A-Z0-9_\-]{3,14}$/.test(newMessage.content.trim())) {
        newMessage.delete().catch(() => { });
        return;
    }

    // Reklam (Discord daveti) - edit
    if (_set.reklamEngel === true) {
        if (inviteEngel.test(newMessage.content)) {
            const matchedCodes = extractInviteCodes(newMessage.content);
            const vanity = newMessage.guild.vanityURLCode ? String(newMessage.guild.vanityURLCode).toLowerCase() : null;
            if (vanity && matchedCodes.includes(vanity)) return;

            const guildCodes = await getGuildInviteCodes(newMessage.guild);
            if (matchedCodes.some((c) => guildCodes.has(c))) return;

            newMessage.delete().catch(() => { });
            return;
        }
    }

    // Link (diğer tüm linkler) - edit
    if (_set.linkEngel === true) {
        if (inviteEngel.test(normalizedNew)) return;
        if (linkRegex.test(normalizedNew)) {
            newMessage.delete().catch(() => { });
            return;
        }
    }
};

module.exports.config = {
    Event: "messageUpdate"
};
