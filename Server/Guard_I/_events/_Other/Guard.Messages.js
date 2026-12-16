const { AttachmentBuilder, ChannelType, EmbedBuilder, PermissionFlagsBits, AuditLogEvent } = require("discord.js");
const { checkProfanity, init: initProfanity } = require('../../../../Global/Functions/ProfanityAI');
const sendLog = require('../../../../Global/Functions/Logger.Helper');

const Mute = require('../../../../Global/Databases/Schemas/Punitives.Mutes');
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const GUARD_SETTINGS = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
const Shadowban = require('../../../../Global/Databases/Schemas/Others/Shadowban');

// Gölge yasaklama: veritabanına her mesajda gitmemek için bellekte tutulur, 60sn'de bir tazelenir.
let shadowbannedSet = new Set();
async function refreshShadowbanCache() {
    try {
        const rows = await Shadowban.find({}).select('_id').lean();
        shadowbannedSet = new Set(rows.map(r => r._id));
    } catch (_) { }
}
refreshShadowbanCache();
setInterval(refreshShadowbanCache, 60000); // yasakla/kaldır komutları farklı bir process'te çalıştığı için değişiklik en geç 60sn'de yansır

const usersMap = new Map();
const chatLimit = new Map();
const reklamLimit = new Map();
const linkLimit = new Map();
const floodWarnMap = new Map();
const dupWarnMap = new Map();
const capsWarnMap = new Map();  // userId -> caps uyarı sayısı
const offenseMap = new Map();      // userId -> kümülatif ceza sayısı (yukselenCeza)
const emojiFloodMap = new Map();   // userId -> {count, timer}
const hashtagFloodMap = new Map(); // userId -> {count, timer}
const satirFloodMap = new Map();   // userId -> {count, timer}
// Varsayılan flood ayarları (DB'den override edilebilir)
let LIMIT = 3;
let TIME = 10000;
let DIFF = 1000;
const emojiler = require('../../../../Global/Settings/_emojis.json');
const kanallar = global.kanallar || {};

const duplicateMessageMap = new Map();
let DUPLICATE_LIMIT = 3;
let DUPLICATE_TIME = 10000;
let WARN_BEFORE_MUTE = 3;
let MUTE_DURATION = "10m";

const settingsCache = new Map();
const guardCache = new Map();
global.GuardMessagesSettingsCache = settingsCache;
global.GuardMessagesGuardCache = guardCache;
const CACHE_TIME = 30000;

// Küfür filtresini ısıt (ilk mesajda DB beklemesin)
Promise.resolve()
    .then(() => initProfanity?.())
    .catch(() => { });

// Invite whitelist cache (guild'in kendi invite'larını hızlı kontrol)
const inviteCache = new Map(); // guildId -> { codes:Set<string>, ts:number }
const INVITE_CACHE_TTL = 5 * 60 * 1000;

function extractInviteCodes(text) {
    const str = String(text || "");
    const codes = [];
    // matchAll ile 4. grup = code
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

const capsEngel = /[^A-ZĞÜŞİÖÇ]/g;

// Caps bypass — gülme & klavye ezme tespiti
const _GULME_TOKEN = /^(?:(?:k+e*k*)+|(?:h+a+h*)+|(?:a+h+a*)+|(?:l+o+l*)+|(?:lm+ao+)+|(?:w+k+)+|(?:s+k+)+|(?:he+h*)+|(?:n*j+i*r*)+)[!1.]*$/i;
const _VOWELS_RE = /[aeıiouöüAEIİOUÖÜ]/g;
// Klavye ezme: tümü büyük harf, uzunluk >= 10, sessiz harf oranı > %80
// Minimum uzunluk 10 → kısa kelimeler (SKTRS, BTRK vb.) asla bypass edemez
function isKeyboardMash(token) {
    if (token.length < 10) return false;
    if (token !== token.toUpperCase()) return false;
    const vowels = (token.match(_VOWELS_RE) || []).length;
    return (token.length - vowels) >= token.length * 0.80;
}
// Her token ya gülme ya da klavye ezme ise caps filtresini atla
function isGulmePattern(text) {
    if (!text || !text.trim()) return false;
    return text.trim().split(/\s+/).every(token => _GULME_TOKEN.test(token) || isKeyboardMash(token));
}

// Reklam = Discord davetleri
const inviteEngel = new RegExp(/(https?:\/\/)?(www\.)?(discord\.gg|discord\.me|discordapp\.com\/invite|discord\.com\/invite)\/([a-z0-9-.]+)?/i);

// Link = diğer tüm link/domain tetikleyicileri (Discord daveti HARİÇ)
const linkTerms = [
    "http://", "https://", "www.",
    ".com", ".net", ".org", ".biz", ".io", ".gg", ".xyz", ".pw", ".party", ".com.tr", ".gl", ".rf.gd", ".az"
];
const linkRegex = new RegExp(linkTerms.map(r => r.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i');

async function getSettings(guildID) {
    const now = Date.now();
    const cached = settingsCache.get(guildID);
    if (cached && (now - cached.timestamp) < CACHE_TIME) return cached.settings;
    const settings = await GUILDS_SETTINGS.findOne({ guildID });
    settingsCache.set(guildID, { settings, timestamp: now });
    return settings;
}

async function getGuardSettings(guildID) {
    const now = Date.now();
    const cached = guardCache.get(guildID);
    if (cached && (now - cached.timestamp) < CACHE_TIME) return cached.settings;
    const settings = await GUARD_SETTINGS.findOne({ guildID });
    guardCache.set(guildID, { settings, timestamp: now });

    // Flood config'i güncelle (DB'den gelen değerler)
    if (settings && settings.floodConfig) {
        const fc = settings.floodConfig;
        if (fc.floodLimit) LIMIT = fc.floodLimit;
        if (fc.floodTime) TIME = fc.floodTime;
        if (fc.floodDiff) DIFF = fc.floodDiff;
        if (fc.duplicateLimit) DUPLICATE_LIMIT = fc.duplicateLimit;
        if (fc.duplicateTime) DUPLICATE_TIME = fc.duplicateTime;
        if (fc.warnBeforeMute) WARN_BEFORE_MUTE = fc.warnBeforeMute;
        if (fc.muteDuration) MUTE_DURATION = fc.muteDuration;
    }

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

// Sunucuya özgü küfür kelimesi kontrolü — ChatGuard panelinden eklenen kelimeler
// (ProfanityAI farklı process'te çalıştığından cross-process sync olmaz; _set üzerinden direkt kontrol)
const _LEET = { 'ı': 'i', 'ğ': 'g', 'ü': 'u', 'ş': 's', 'ö': 'o', 'ç': 'c', '@': 'a', '$': 's', '!': 'i', '+': 't', '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't' };
function _normGuild(t) {
    return String(t || '').toLowerCase().split('').map(c => _LEET[c] ?? c).join('').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
function checkGuildWords(text, badWords, whitelist) {
    if (!Array.isArray(badWords) || !badWords.length) return false;
    const normText = _normGuild(text);
    const tokens = normText.split(' ').filter(Boolean);
    const wl = Array.isArray(whitelist) ? whitelist.map(_normGuild).filter(Boolean) : [];
    // Whitelist: eğer mesaj içinde whitelist tokeni geçiyorsa geç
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
            if (parts.every((p, j) => tokens[i + j] === p)) return true;
        }
        return false;
    });
}

async function checkPermission(message, _set) {
    if (!message || !message.author || message.webhookId || message.author.bot || message.channel.type === ChannelType.DM) return true;
    if (!message.member) return true;
    if (message.member.permissions.has(PermissionFlagsBits.Administrator)) return true;
    if (_set.staff && _set.staff.includes(message.member.id)) return true;

    // ChatGuard Muafiyet Ayarları — burada eklenen üye/roller hiçbir filtreye takılmaz
    if (_set.chatGuardMuafUyeler && _set.chatGuardMuafUyeler.includes(message.member.id)) return true;
    if (_set.chatGuardMuafRoller && _set.chatGuardMuafRoller.some(x => message.member.roles.cache.has(x))) return true;

    const guardSet = await getGuardSettings(message.guild.id);
    if (guardSet) {
        if (guardSet.unManageable && guardSet.unManageable.includes(message.member.id)) return true;
        if (guardSet.unManageable && guardSet.unManageable.some(x => message.member.roles.cache.has(x))) return true;
    }

    if (_set.chatİzinliler) {
        if (_set.chatİzinliler.includes(message.member.id)) return true;
        if (_set.chatİzinliler.some(x => message.channel.id === x)) return true;
        if (_set.chatİzinliler.some(x => message.member.roles.cache.has(x))) return true;
    }
    if (_set.kurucuRolleri && _set.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) return true;
    if (_set.returnRolleri && _set.returnRolleri.some(oku => message.member.roles.cache.has(oku))) return true;
    if (_set.üstYönetimRolleri && _set.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku))) return true;
    if (_set.yönetimRolleri && _set.yönetimRolleri.some(oku => message.member.roles.cache.has(oku))) return true;
    if (_set.altYönetimRolleri && _set.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku))) return true;
    if (_set.Yetkiler && _set.Yetkiler.some(oku => message.member.roles.cache.has(oku))) return true;

    return false;
}

module.exports = async (message) => {
    if (message.webhookId || !message.author || message.author.bot || !message.guild || message.channel.type === ChannelType.DM) return;

    // Gölge yasaklama: mesaj gönderenin ekranında normal görünür, ama diğer üyeler hiç görmez.
    if (shadowbannedSet.has(message.author.id)) {
        message.delete().catch(() => { });
        return;
    }

    const _findServer = await getSettings(message.guild.id);
    const _set = _findServer ? _findServer.Ayarlar : {};

    // 1. Photo Chat Kanalları Kontrolü
    if (message.channel.id === _set.rphotoChatKanalı || message.channel.id === _set.photoChatKanalı) {
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) {
            if (message.attachments.size < 1) {
                await message.delete().catch(() => { });
                return;
            }
        }

        if (message.attachments.size >= 1) {
            if (message.channel.id === _set.rphotoChatKanalı) {
                const onayName = emojiler.Onay ? emojiler.Onay : "wortex_Onay";
                const iptalName = emojiler.Iptal ? emojiler.Iptal : "wortex_Iptal";

                let onayEmoji = message.guild.emojiGöster(onayName);
                let redEmoji = message.guild.emojiGöster(iptalName);

                if (!onayEmoji) onayEmoji = "✅";
                if (!redEmoji) redEmoji = "❌";

                if (onayEmoji) await message.react(onayEmoji).catch(() => { });
                if (redEmoji) await message.react(redEmoji).catch(() => { });
            } else {
                // Botun kendi uygulama emojilerinden rastgele tepki
                const emojis = Array.from(message.client.application?.emojis?.cache?.values() || []);
                if (emojis.length > 0) {
                    const shuffled = emojis.sort(() => Math.random() - 0.5);
                    const count = 3 + Math.floor(Math.random() * 2);
                    const randomEmojis = shuffled.slice(0, Math.min(count, emojis.length));
                    for (const emoji of randomEmojis) {
                        await message.react(emoji).catch(() => { });
                    }
                }
            }
        }
    }

    // Yetki kontrolü (Whitelist, Staff, Admin)
    if (await checkPermission(message, _set)) return;

    // ChatGuard master switch — eğer açıkça false ise ve hiçbir koruma açık değilse tüm filtreler atlanır
    if (!isChatGuardActive(_set)) return;

    // 2. Spam Engeli Kontrolü
    if (_set && _set.spamEngel && !(_set.spamCapsİzinliKanallar && _set.spamCapsİzinliKanallar.some(x => message.channel.id === x))) {
        const messageContent = message.content && message.content.trim().length > 0 ? message.content.toLowerCase().trim() : "";
        const stickerIds = message.stickers && message.stickers.size > 0 ? Array.from(message.stickers.values()).map(s => s.id).sort().join(',') : "";
        const messageIdentifier = messageContent || stickerIds;

        // Skip duplicate check if message has neither content nor stickers
        if (!messageIdentifier) {
            // Still run flood check for empty messages
        } else {
            const userId = message.author.id;

            // Duplicate Message Check (includes stickers)
            if (duplicateMessageMap.has(userId)) {
                const userData = duplicateMessageMap.get(userId);
                const { messages, timer } = userData;

                if (messages.some(msg => msg.identifier === messageIdentifier && (message.createdTimestamp - msg.timestamp) <= DUPLICATE_TIME)) {
                    const duplicateCount = messages.filter(msg =>
                        msg.identifier === messageIdentifier &&
                        (message.createdTimestamp - msg.timestamp) <= DUPLICATE_TIME
                    ).length + 1;

                    if (duplicateCount >= DUPLICATE_LIMIT) {
                        let datas = await Mute.findOne({ _id: message.member.id });
                        if (datas) return;

                        const duplicateMessages = messages.filter(msg =>
                            msg.identifier === messageIdentifier &&
                            (message.createdTimestamp - msg.timestamp) <= DUPLICATE_TIME
                        );

                        if (duplicateMessages.length > 0) {
                            try {
                                await message.channel.bulkDelete(duplicateMessages.map(msg => msg.messageId).filter(id => id)).catch(() => { });
                            } catch (err) { }
                        }

                        duplicateMessageMap.delete(userId);

                        const dupWarnCount = (dupWarnMap.get(userId) || 0) + 1;
                        const isSticker = !!stickerIds;
                        if (dupWarnCount >= WARN_BEFORE_MUTE) {
                            dupWarnMap.delete(userId);
                            await message.reply({ content: `${message.guild.emojiGöster(emojiler.Cezalandırıldı)} ${message.member} ${isSticker ? 'Sticker' : 'Spam'} yaptığınız için \` ${MUTE_DURATION} \` süresince susturuldunuz.` })
                                .then(x => { setTimeout(() => { x.delete().catch(() => { }); }, 7500); }).catch(() => { });
                            return message.member.addPunitives(5, message.guild.members.me || message.member, isSticker ? "Sticker Spam Yapmak!" : "Spam Yapmak!", message, MUTE_DURATION, true);
                        } else {
                            dupWarnMap.set(userId, dupWarnCount);
                            setTimeout(() => {
                                const v = dupWarnMap.get(userId) || 0;
                                if (v > 0) dupWarnMap.set(userId, v - 1);
                                else dupWarnMap.delete(userId);
                            }, 120000);

                            // Delete all duplicate messages including current one
                            if (duplicateMessages.length > 0) {
                                try {
                                    await message.channel.bulkDelete([...duplicateMessages.map(msg => msg.messageId).filter(id => id), message.id]).catch(() => { });
                                } catch (err) { }
                            } else {
                                message.delete().catch(() => { });
                            }

                            const uyariEmbed = new EmbedBuilder()
                                .setColor("Orange")
                                .setDescription(`**Merhaba!** ${message.member.user.username}\n Spam yapmaktan vazgeç, aksi taktirde yaptırım uygulanacaktır. (\`${dupWarnCount}/${WARN_BEFORE_MUTE}\`)`);
                            message.channel.send({ content: `${message.member}`, embeds: [uyariEmbed] })
                                .then(x => { setTimeout(() => { x.delete().catch(() => { }); }, 6000); }).catch(() => { });
                        }
                        return;
                    }
                }

                messages.push({
                    identifier: messageIdentifier,
                    timestamp: message.createdTimestamp,
                    messageId: message.id
                });

                const now = Date.now();
                userData.messages = messages.filter(msg => (now - msg.timestamp) <= DUPLICATE_TIME);

                clearTimeout(timer);
                userData.timer = setTimeout(() => {
                    duplicateMessageMap.delete(userId);
                }, DUPLICATE_TIME);

                duplicateMessageMap.set(userId, userData);
            } else {
                const timer = setTimeout(() => {
                    duplicateMessageMap.delete(userId);
                }, DUPLICATE_TIME);

                duplicateMessageMap.set(userId, {
                    messages: [{
                        identifier: messageIdentifier,
                        timestamp: message.createdTimestamp,
                        messageId: message.id
                    }],
                    timer: timer
                });
            }
        }

        // Fast Message/Sticker Flood Check (birleşik spam engeli)
        const hasStickers = message.stickers && message.stickers.size > 0;
        if (usersMap.has(message.author.id)) {
            const userData = usersMap.get(message.author.id);
            const { lastMessage, timer } = userData;
            const difference = message.createdTimestamp - lastMessage.createdTimestamp;
            let msgCount = userData.msgCount;

            if (difference > DIFF) {
                clearTimeout(timer);
                userData.msgCount = 1;
                userData.lastMessage = message;
                userData.timer = setTimeout(() => {
                    usersMap.delete(message.author.id);
                }, TIME);
                usersMap.set(message.author.id, userData);
            } else {
                msgCount++;
                if (parseInt(msgCount) === LIMIT) {
                    let datas = await Mute.findOne({ _id: message.member.id });
                    if (datas) return;
                    sonMesajlar(message, 30);
                    usersMap.delete(message.author.id);

                    const floodWarnCount = (floodWarnMap.get(message.author.id) || 0) + 1;
                    const reasonText = hasStickers ? "Sticker/Mesaj Flood Yapmak!" : "Metin Kanallarında Flood Yapmak!";
                    const replyText = hasStickers
                        ? `${message.guild.emojiGöster(emojiler.Cezalandırıldı)} ${message.member} Fazla hızlı mesaj/sticker gönderdiğiniz için \` ${MUTE_DURATION} \` süresince susturuldunuz.`
                        : `${message.guild.emojiGöster(emojiler.Cezalandırıldı)} ${message.member} Sohbet kanallarında fazla hızlı mesaj gönderdiğiniz için \` ${MUTE_DURATION} \` süresince susturuldunuz.`;

                    if (floodWarnCount >= WARN_BEFORE_MUTE) {
                        floodWarnMap.delete(message.author.id);
                        await message.reply({ content: replyText })
                            .then(x => { setTimeout(() => { x.delete().catch(() => { }); }, 7500); }).catch(() => { });
                        return message.member.addPunitives(5, message.guild.members.me || message.member, reasonText, message, MUTE_DURATION, true);
                    } else {
                        floodWarnMap.set(message.author.id, floodWarnCount);
                        setTimeout(() => {
                            const v = floodWarnMap.get(message.author.id) || 0;
                            if (v > 0) floodWarnMap.set(message.author.id, v - 1);
                            else floodWarnMap.delete(message.author.id);
                        }, 120000);
                        message.delete().catch(() => { });
                        const uyariText = hasStickers
                            ? `**Merhaba!** ${message.member.user.username}\nFazla hızlı mesaj/sticker göndermekten vazgeç, aksi taktirde yaptırım uygulanacaktır. (\`${floodWarnCount}/${WARN_BEFORE_MUTE}\`)`
                            : `**Merhaba!** ${message.member.user.username}\nSohbet kanallarında fazla hızlı mesaj göndermekten vazgeç, aksi taktirde yaptırım uygulanacaktır. (\`${floodWarnCount}/${WARN_BEFORE_MUTE}\`)`;
                        const uyariEmbed = new EmbedBuilder()
                            .setColor("Orange")
                            .setDescription(uyariText);
                        await message.channel.send({ content: `${message.member}`, embeds: [uyariEmbed] })
                            .then(x => { setTimeout(() => { x.delete().catch(() => { }); }, 6000); }).catch(() => { });
                    }
                } else {
                    userData.msgCount = msgCount;
                    usersMap.set(message.author.id, userData);
                }
            }
        } else {
            let fn = setTimeout(() => {
                usersMap.delete(message.author.id);
            }, TIME);
            usersMap.set(message.author.id, {
                msgCount: 1,
                lastMessage: message,
                timer: fn
            });
        }
    }

    // 3. İçerik Denetimi (Küfür, Reklam, Uzun Mesaj, Caps)
    if (_set.mentionEngel !== false && (message.mentions.roles.size + message.mentions.users.size + message.mentions.channels.size) >= 4) return sendChat(message, "birden fazla etiket atmaktan vazgeç", "chat", _set);

    // Hashtag Flood Engeli — 4+ hashtag içeren mesajlar
    if (_set.hashtagEngel) {
        const hashtaglar = (message.content.match(/#\w+/g) || []);
        if (hashtaglar.length >= 4) return sendChat(message, "fazla hashtag kullanmaktan vazgeç", "chat", _set);
    }

    // Emoji Flood Engeli — 10+ emoji içeren mesajlar
    if (_set.emojiFloodEngel) {
        const unicodeEmoji = (message.content.match(/(\p{Emoji_Presentation}|\p{Extended_Pictographic})/gu) || []).length;
        const customEmoji = (message.content.match(/<a?:\w+:\d+>/g) || []).length;
        if ((unicodeEmoji + customEmoji) >= 10) return sendChat(message, "fazla emoji kullanmaktan vazgeç", "chat", _set);
    }

    // Satır Flood Engeli — 6+ satır içeren mesajlar
    if (_set.satirFloodEngel) {
        const satirSayisi = (message.content.split('\n').length - 1);
        if (satirSayisi >= 6) return sendChat(message, "fazla satır boşluğu bırakmaktan vazgeç", "chat", _set);
    }


    // Küfür kontrolü — Base filtre + Sunucu özel kelimeler
    if (_set.kufurEngel && !(_set.kufurEngelMuafKanallar && _set.kufurEngelMuafKanallar.includes(message.channel.id)) && message.content && message.content.trim().length > 0) {
        // Whitelist kontrolü: mesajdaki herhangi bir token whitelist'te varsa küfür bloğunu atla
        const _wlPass = Array.isArray(_set.chatGuardCleanWhitelist) && _set.chatGuardCleanWhitelist.length
            ? (() => {
                const normMsg = _normGuild(message.content);
                const msgToks = new Set(normMsg.split(' ').filter(Boolean));
                return _set.chatGuardCleanWhitelist.some(w => { const wn = _normGuild(w); return wn && msgToks.has(wn); });
            })()
            : false;
        if (!_wlPass) {
            const isProfanity = await checkProfanity(message.content);
            if (isProfanity) return sendChat(message, "küfür etmekten vazgeç", "chat", _set);
            // Sunucuya özgü eklenmiş yasaklı kelimeler (ChatGuard panelinden)
            if (checkGuildWords(message.content, _set.chatGuardCustomBadWords, _set.chatGuardCleanWhitelist)) {
                return sendChat(message, "küfür etmekten vazgeç", "chat", _set);
            }
        }
    }

    if (message.activity && message.channel.id !== _set.spotifyKanalı && message.activity.partyId && message.activity.partyId.startsWith("spotify:")) {
        message.delete().catch(() => { });
        return;
    }

    if (_set.uzunMesajEngel !== false && message.content && message.content.length >= 250 && message.channel.id !== _set.uzunMesajEngelKanalı) return sendChat(message, "fazla uzun mesaj atmamaya özen göster", "chat", _set);

    if (_set.capsEngel && message.content && message.content.length >= 15 && !(_set.spamCapsİzinliKanallar && _set.spamCapsİzinliKanallar.some(x => message.channel.id === x)) && !/^[A-Z0-9_\-]{3,14}$/.test(message.content.trim())) {
        const Caps = (message.content.match(/[A-ZĞÇÖIÜ]/gm) || []).length;
        if ((Caps / message.content.length) >= 0.70 && !isGulmePattern(message.content)) {
            message.delete().catch(() => { });
            const userId = message.author.id;
            const capsWarnCount = (capsWarnMap.get(userId) || 0) + 1;
            if (capsWarnCount >= 3) {
                capsWarnMap.delete(userId);
                let datas = await Mute.findOne({ _id: message.member.id });
                if (datas) return;
                await message.channel.send({ content: `${message.guild.emojiGöster(emojiler.Cezalandırıldı)} ${message.member} Büyük harf kullanmaktan vazgeçmediğiniz için \`5 dakika\` süresince susturuldunuz.` })
                    .then(x => { setTimeout(() => { x.delete().catch(() => { }); }, 7500); }).catch(() => { });
                return message.member.addPunitives(5, message.guild.members.me || message.member, "Büyük Harf (Caps) Kullanmak!", message, "5m", true);
            } else {
                capsWarnMap.set(userId, capsWarnCount);
                setTimeout(() => {
                    const v = capsWarnMap.get(userId) || 0;
                    if (v > 0) capsWarnMap.set(userId, v - 1);
                    else capsWarnMap.delete(userId);
                }, 120000);
                const uyariEmbed = new EmbedBuilder()
                    .setColor("Orange")
                    .setDescription(`**Merhaba!** ${message.member.user.username}\nBüyük harf kullanmaktan vazgeç, aksi taktirde susturulacaksın. (\`${capsWarnCount}/3\`)`);
                message.channel.send({ content: `${message.member}`, embeds: [uyariEmbed] })
                    .then(x => { setTimeout(() => { x.delete().catch(() => { }); }, 6000); }).catch(() => { });
            }
            return;
        }
    }

    // Reklam (Discord daveti)
    if (_set.reklamEngel && message.content) {
        if (inviteEngel.test(message.content)) {
            try {
                const matchedCodes = extractInviteCodes(message.content);
                const vanity = message.guild.vanityURLCode ? String(message.guild.vanityURLCode).toLowerCase() : null;
                if (vanity && matchedCodes.includes(vanity)) return;

                const guildCodes = await getGuildInviteCodes(message.guild);
                if (matchedCodes.some((c) => guildCodes.has(c))) return;

                if (matchedCodes.length === 0) return;
                return sendChat(message, "discord daveti (reklam) paylaşmaktan vazgeç", "reklam", _set);
            } catch (err) { }
        }
    }

    // Link (diğer tüm linkler)
    if (_set.linkEngel && message.content) {
        const lower = message.content.toLowerCase();
        if (inviteEngel.test(lower)) return; // davet linkini reklamEngel block'u yakalar
        if (linkRegex.test(lower)) return sendChat(message, "link paylaşmaktan vazgeç", "link", _set);
    }
};

module.exports.config = {
    Event: "messageCreate"
};

client.on('messageUpdate', async (oldMessage, newMessage) => {
    if (newMessage.webhookId || !newMessage.author || newMessage.author.bot || !newMessage.guild || newMessage.channel.type === ChannelType.DM) return;

    const _findServer = await getSettings(newMessage.guild.id);
    const _set = _findServer ? _findServer.Ayarlar : {};

    if (await checkPermission(newMessage, _set)) return;

    if (newMessage.channel.id === _set.photoChatKanalı || newMessage.channel.id === _set.rphotoChatKanalı) {
        if (newMessage.member && !newMessage.member.permissions.has(PermissionFlagsBits.Administrator) && newMessage.attachments.size < 1) {
            await newMessage.delete().catch(() => { });
            return;
        }
    }

    // Not: Mesaj düzenleme logu messageUpdate.js dosyasından gönderiliyor
    const normalizedNew = newMessage.content ? newMessage.content.toLowerCase() : '';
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

    if (_set.capsEngel && newMessage.content && newMessage.content.length >= 15 && !(_set.spamCapsİzinliKanallar && _set.spamCapsİzinliKanallar.some(x => newMessage.channel.id === x)) && !/^[A-Z0-9_\-]{3,14}$/.test(newMessage.content.trim())) {
        const Caps = (newMessage.content.match(/[A-ZĞÇÖIÜ]/gm) || []).length;
        if ((Caps / newMessage.content.length) >= 0.70 && !isGulmePattern(newMessage.content)) {
            newMessage.delete().catch(() => { });
            const userId = newMessage.author.id;
            const capsWarnCount = (capsWarnMap.get(userId) || 0) + 1;
            if (capsWarnCount >= 3) {
                capsWarnMap.delete(userId);
                let datas = await Mute.findOne({ _id: newMessage.member.id });
                if (datas) return;
                await newMessage.channel.send({ content: `${newMessage.guild.emojiGöster(emojiler.Cezalandırıldı)} ${newMessage.member} Büyük harf kullanmaktan vazgeçmediğiniz için \`5 dakika\` süresince susturuldunuz.` })
                    .then(x => { setTimeout(() => { x.delete().catch(() => { }); }, 7500); }).catch(() => { });
                return newMessage.member.addPunitives(5, newMessage.guild.members.me || newMessage.member, "Büyük Harf (Caps) Kullanmak!", newMessage, "5m", true);
            } else {
                capsWarnMap.set(userId, capsWarnCount);
                setTimeout(() => {
                    const v = capsWarnMap.get(userId) || 0;
                    if (v > 0) capsWarnMap.set(userId, v - 1);
                    else capsWarnMap.delete(userId);
                }, 120000);
                const uyariEmbed = new EmbedBuilder()
                    .setColor("Orange")
                    .setDescription(`**Merhaba!** ${newMessage.member.user.username}\nBüyük harf kullanmaktan vazgeç, aksi taktirde susturulacaksın. (\`${capsWarnCount}/3\`)`);
                newMessage.channel.send({ content: `${newMessage.member}`, embeds: [uyariEmbed] })
                    .then(x => { setTimeout(() => { x.delete().catch(() => { }); }, 6000); }).catch(() => { });
            }
            return;
        }
    }

    // Reklam (Discord daveti) - edit
    if (_set.reklamEngel === true && newMessage.content) {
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
    if (_set.linkEngel === true && normalizedNew) {
        if (inviteEngel.test(normalizedNew)) return;
        if (linkRegex.test(normalizedNew)) {
            newMessage.delete().catch(() => { });
            return;
        }
    }
});

// Not: Mesaj silme logu messageDelete.js dosyasından gönderiliyor
// Guard.Messages.js sadece guard fonksiyonlarını içerir

async function sendChat(message, content, type = "chat", _set = {}) {
    if (!message || !message.author || !message.member) return;
    const userId = message.author.id;
    if (message.deletable) message.delete().catch(() => { });

    const limitMap = type === "reklam" ? reklamLimit : (type === "link" ? linkLimit : chatLimit);
    const currentLimit = limitMap.get(userId) || 0;
    const nextLimit = currentLimit + 1;

    // 1/3, 2/3 uyarı; 3/3 olduğunda direkt yaptırım
    if (nextLimit >= 3) {
        limitMap.delete(userId); // yaptırım sonrası sıfırla
        let datas = await Mute.findOne({ _id: message.member.id });
        if (datas) return;

        let punishmentType;
        let punishmentReason;
        let punishmentDuration;
        let punishmentMessage;

        if (type === "reklam" || type === "link") {
            punishmentType = 3; // Cezalandırılma (Jail)
            punishmentReason = type === "link" ? "Link Paylaşmak!" : "Reklam Yapmak!";
            punishmentDuration = undefined;
            punishmentMessage = `${message.guild.emojiGöster(emojiler.Cezalandırıldı)} ${message.member} ${type === "link" ? "Link paylaştığınız" : "Reklam yaptığınız"} için cezalıya gönderildiniz.`;
        } else {
            punishmentType = 5; // Metin Susturulma (Mute)
            punishmentReason = "Sohbet Kurallarına Uyulmadı!";
            if (_set.yukselenCeza) {
                const escalation = ["5m", "10m", "30m", "1h", "3h", "24h"];
                const offenseCount = (offenseMap.get(userId) || 0) + 1;
                offenseMap.set(userId, offenseCount);
                // Ceza sayısı sıfırla (24s sonra)
                setTimeout(() => { offenseMap.delete(userId); }, 86400000);
                punishmentDuration = escalation[Math.min(offenseCount - 1, escalation.length - 1)];
            } else {
                punishmentDuration = MUTE_DURATION;
            }
            punishmentMessage = `${message.guild.emojiGöster(emojiler.Cezalandırıldı)} ${message.member} Sohbet kanallarında ki kurallara uyum sağlanmadığı için \` ${punishmentDuration} \` süresince susturuldunuz.`;
        }

        await message.channel.send({ content: punishmentMessage })
            .then(x => {
                setTimeout(() => {
                    x.delete().catch(() => { });
                }, 7500);
            }).catch(() => { });

        // ChatGuard log kanalına bildir (öncelik: guard-log isimli kanal)
        if (_set.chatGuardLogEnabled) {
            const logChannel =
                message.guild.kanalBul?.("guard-log") ||
                (_set.chatGuardLog ? message.guild.channels.cache.get(_set.chatGuardLog) : null);

            if (logChannel) {
                const logEmbed = new EmbedBuilder()
                    .setColor(type === "reklam" ? "#FF0000" : (type === "link" ? "#FF5555" : "#FFA500"))
                    .setAuthor({ name: "ChatGuard — Yaptırım Uygulandı", iconURL: "https://cdn-icons-png.flaticon.com/512/1040/1040228.png" })
                    .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
                    .addFields(
                        { name: "Üye", value: `${message.author} (\`${message.author.id}\`)`, inline: true },
                        { name: "Kanal", value: `${message.channel}`, inline: true },
                        { name: "Sebep", value: content, inline: false },
                        { name: "Yaptırım", value: (type === "reklam" || type === "link") ? "Cezalıya Gönderildi" : `Susturuldu (${punishmentDuration})`, inline: true },
                        { name: "Mesaj", value: message.content ? `\`\`\`${message.content.slice(0, 200)}\`\`\`` : "Mesaj yok", inline: false }
                    )
                    .setFooter({ text: `${message.guild.name} • ChatGuard`, iconURL: message.guild.iconURL({ dynamic: true }) })
                    .setTimestamp();
                logChannel.send({ embeds: [logEmbed] }).catch(() => { });
            }
        }

        if (punishmentType === 3) sonMesajlar(message, 15);
        return message.member.addPunitives(punishmentType, message.guild.members.me || message.member, punishmentReason, message, punishmentDuration, false, true);
    } else {
        limitMap.set(userId, nextLimit);
        const uyariEmbed = new EmbedBuilder()
            .setColor("Orange")
            .setDescription(`**Merhaba!** ${message.member.user.username}\nSohbet kanalında **${content}**, aksi taktirde yaptırım uygulanacaktır. (\`${nextLimit}/3\`)`);

        message.channel.send({ content: `${message.member}`, embeds: [uyariEmbed] })
            .then(x => {
                setTimeout(() => {
                    x.delete().catch(() => { });
                }, 6000);
            }).catch(() => { });

        setTimeout(() => {
            const val = limitMap.get(userId) || 0;
            if (val > 0) {
                limitMap.set(userId, val - 1);
                if (limitMap.get(userId) <= 0) limitMap.delete(userId);
            }
        }, 60000);
    }
}

async function sonMesajlar(message, count = 25) {
    try {
        let messages = await message.channel.messages.fetch({ limit: 100 });
        let filtered = Array.from(messages.filter((x) => x.author.id === message.author.id).values()).splice(0, count);
        if (filtered.length > 0) await message.channel.bulkDelete(filtered).catch(() => { });
    } catch (err) { }
}
