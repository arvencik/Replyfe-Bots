'use strict';
/*
* Uygulama (Application) emoji altyapısı.
* Her bot yalnızca kendi Developer Portal emojilerini kullanır; sunucu (guild) emojilerine bağımlılık yoktur.
* Emoji adları Global/Emojis klasöründeki dosya adlarıdır, kurulum `emojikur` (Global/Init/AppEmoji.Installer.js) ile yapılır.
*/
const fs = require('fs');
const path = require('path');

const EMOJI_DIR = path.join(__dirname, '../Emojis');
const ID_CACHE_FILE = path.join(__dirname, '../Settings/_appEmojis.json');
const EMOJI_EXTENSIONS = { '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
const MAX_EMOJI_BYTES = 256 * 1024;

const REFRESH_MS = 10 * 60 * 1000;     // Uygulama emojileri bu aralıkla tazelenir
const MISS_REFETCH_MS = 60 * 1000;     // Bulunamayan emoji için en fazla dakikada bir yeniden çekilir
const FETCH_RETRIES = 3;

const knownIds = new Set();            // Bu süreçteki tüm client'ların uygulama emoji ID'leri
const attachedClients = new Set();     // Bu süreçte giriş yapan tüm client'lar
let anyLoaded = false;
let idCache = readIdCache();           // emojikur'un yazdığı { [applicationId]: { emojis: { [isim]: { id, animated } } } }
let EmojiClass = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Dosya adını Discord emoji adı kurallarına (2-32 karakter, harf/rakam/_) uydurur. */
function normalizeName(raw) {
    let name = String(raw).replace(/[^A-Za-z0-9_]/g, '_').slice(0, 32);
    if (/^\d+$/.test(name)) name = `e_${name}`.slice(0, 32);
    while (name.length < 2) name += '_';
    return name;
}

/** Global/Emojis klasöründeki yüklenebilir görselleri listeler. */
function listEmojiFiles() {
    if (!fs.existsSync(EMOJI_DIR)) return [];
    const seen = new Set();
    const files = [];
    for (const file of fs.readdirSync(EMOJI_DIR).sort((a, b) => a.localeCompare(b))) {
        const ext = path.extname(file).toLowerCase();
        if (!EMOJI_EXTENSIONS[ext]) continue;
        const name = normalizeName(path.basename(file, path.extname(file)));
        if (seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        const full = path.join(EMOJI_DIR, file);
        files.push({ file, name, path: full, mime: EMOJI_EXTENSIONS[ext], size: fs.statSync(full).size });
    }
    return files;
}

function readIdCache() {
    try {
        return JSON.parse(fs.readFileSync(ID_CACHE_FILE, 'utf8')) || {};
    } catch (err) {
        return {};
    }
}

function reloadIdCache() {
    idCache = readIdCache();
    for (const app of Object.values(idCache)) {
        for (const e of Object.values(app?.emojis || {})) if (e?.id) knownIds.add(String(e.id));
    }
}
reloadIdCache();

function parseCustomEmoji(str) {
    const m = /^<(a)?:(\w{2,32}):(\d{17,21})>$/.exec(str);
    return m ? { animated: Boolean(m[1]), name: m[2], id: m[3] } : null;
}

/** _emojis.json anahtarını (ör. "Onay", "Görev.Para") emoji adına çevirir. */
function aliasOf(key) {
    const map = global.emojiler;
    if (!map || typeof key !== 'string') return null;
    if (typeof map[key] === 'string') return map[key];
    if (key.includes('.')) {
        const value = key.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), map);
        if (typeof value === 'string') return value;
    }
    return null;
}

function stateOf(client) {
    if (!client.__appEmojiState) {
        Object.defineProperty(client, '__appEmojiState', { value: { fetchedAt: 0, promise: null, lastMissFetch: 0 }, enumerable: false });
    }
    return client.__appEmojiState;
}

function logWarn(client, text) {
    try {
        if (client?.logger?.log) client.logger.log(text, 'warn');
        else console.warn(text);
    } catch (err) { }
}

/** Botun uygulama emojilerini Discord'dan çeker (client.application.emojis.cache doldurulur). */
async function fetchAppEmojis(client, { force = false } = {}) {
    if (!client?.application) return null;
    const st = stateOf(client);
    if (st.promise) return st.promise;
    if (!force && st.fetchedAt && Date.now() - st.fetchedAt < REFRESH_MS) return client.application.emojis.cache;

    st.promise = (async () => {
        for (let attempt = 1; attempt <= FETCH_RETRIES; attempt++) {
            try {
                await client.application.emojis.fetch();
                st.fetchedAt = Date.now();
                anyLoaded = true;
                for (const id of client.application.emojis.cache.keys()) knownIds.add(id);
                return client.application.emojis.cache;
            } catch (err) {
                if (attempt === FETCH_RETRIES) {
                    logWarn(client, `[AppEmojis] ${client.user?.tag || 'Bot'} uygulama emojileri alınamadı: ${err?.message || err}`);
                    return null;
                }
                await sleep(attempt * 2000);
            }
        }
        return null;
    })().finally(() => { st.promise = null; });

    return st.promise;
}

/** Client hazır olduğunda emojileri yükler ve periyodik olarak tazeler. */
function attach(client) {
    if (!client || client.__appEmojiAttached) return;
    Object.defineProperty(client, '__appEmojiAttached', { value: true, enumerable: false });
    attachedClients.add(client);
    client.once?.('invalidated', () => attachedClients.delete(client));

    const start = () => {
        fetchAppEmojis(client, { force: true }).catch(() => { });
        const timer = setInterval(() => {
            if (typeof client.isReady === 'function' && !client.isReady()) return clearInterval(timer);
            fetchAppEmojis(client, { force: true }).catch(() => { });
        }, REFRESH_MS);
        if (timer.unref) timer.unref();
    };

    if (typeof client.isReady === 'function' && client.isReady()) start();
    else client.once('clientReady', start);
}

function findCached(client, key, id) {
    const cache = client?.application?.emojis?.cache;
    if (!cache || !cache.size) return null;
    if (id && cache.has(id)) return cache.get(id);
    if (/^\d{17,21}$/.test(key) && cache.has(key)) return cache.get(key);
    const lower = key.toLowerCase();
    const normalized = normalizeName(key);
    return cache.find((e) => e.name === key)
        || cache.find((e) => e.name && e.name.toLowerCase() === lower)
        || (normalized !== key ? cache.find((e) => e.name === normalized) : null)
        || null;
}

function fromIdCache(client, key) {
    const appId = client?.application?.id || client?.user?.id;
    const emojis = appId && idCache[appId]?.emojis;
    if (!emojis) return null;
    const lower = key.toLowerCase();
    const name = Object.prototype.hasOwnProperty.call(emojis, key) ? key : Object.keys(emojis).find((n) => n.toLowerCase() === lower);
    if (!name || !emojis[name]?.id) return null;
    if (!EmojiClass) EmojiClass = require('discord.js').Emoji;
    return new EmojiClass(client, { id: String(emojis[name].id), name, animated: Boolean(emojis[name].animated) });
}

/**
* Emoji adını / _emojis.json anahtarını / "<:isim:id>" biçimini botun uygulama emojisine çözer.
* Dönen nesne `${emoji}` ile <:isim:id> biçimine dönüşür; `.id`, `setEmoji()` ve `react()` ile kullanılabilir.
* Unicode emoji olduğu gibi döner, bulunamazsa boş string döner (mesajda hiçbir şey görünmez).
*/
function resolve(client, content) {
    if (!content) return '';
    if (typeof content === 'object') return (content.id || content.name) ? content : '';

    const raw = String(content).trim();
    if (!raw) return '';

    const custom = parseCustomEmoji(raw);
    if (!custom && !/^[\p{L}\p{N}_.~-]{2,64}$/u.test(raw)) return raw; // Unicode emoji

    client = client || global.client;
    if (!client) return '';

    const st = stateOf(client);
    if (!st.fetchedAt && client.application) fetchAppEmojis(client).catch(() => { });

    const key = custom ? custom.name : raw;
    // Önce emoji adı, bulunamazsa _emojis.json anahtarı (ör. "Cezalandırıldı" → "Block") denenir
    const alias = custom ? null : aliasOf(key);
    const candidates = alias && alias !== key ? [key, alias] : [key];

    for (const name of candidates) {
        const found = findCached(client, name) || fromIdCache(client, name);
        if (found) return found;
    }

    // Yeni yüklenen emojiler için kontrollü yeniden çekim
    if (typeof client.isReady === 'function' && client.isReady() && Date.now() - st.lastMissFetch > MISS_REFETCH_MS) {
        st.lastMissFetch = Date.now();
        fetchAppEmojis(client, { force: true }).catch(() => { });
    }
    return '';
}

const NAME_REF = /^\w{2,32}$/;

/**
* Buton / menü emojisini bileşenlerin beklediği { id, name, animated } biçimine çevirir.
* "ayarlar" gibi isimler ve "<:isim:id>" stringleri gönderim anında botun uygulama emojisine çözülür,
* bulunamazsa null döner (bileşen emojisiz gönderilir). Unicode emoji olduğu gibi kalır.
*/
function toComponentEmoji(emoji, client) {
    if (!emoji) return emoji;
    if (typeof emoji === 'string') {
        const s = emoji.trim();
        if (/^\d{17,21}$/.test(s)) return { id: s };
        if (parseCustomEmoji(s) || NAME_REF.test(s)) {
            const found = resolve(client || global.client, s);
            return found && typeof found === 'object' ? toComponentEmoji(found) : null;
        }
        return s;
    }
    if (typeof emoji !== 'object') return emoji;
    const ref = !emoji.id ? emoji.name : (!/^\d{17,21}$/.test(String(emoji.id)) ? String(emoji.id) : null);
    if (ref && NAME_REF.test(ref)) {
        const found = resolve(client || global.client, ref);
        return found && typeof found === 'object' && found.id ? toComponentEmoji(found) : null;
    }
    if (!emoji.id && !emoji.name) return null;
    const out = {};
    if (emoji.id) out.id = String(emoji.id);
    if (emoji.name) out.name = emoji.name;
    if (emoji.id) out.animated = Boolean(emoji.animated);
    return out;
}

/** Botun sahip olduğu uygulama emojisi ID'leri (canlı önbellek + _appEmojis.json). Bilinmiyorsa null. */
function ownedIds(client) {
    const ids = new Set(client?.application?.emojis?.cache?.keys?.() || []);
    const appId = client?.application?.id || client?.user?.id;
    for (const e of Object.values((appId && idCache[appId]?.emojis) || {})) if (e?.id) ids.add(String(e.id));
    return ids.size ? ids : null;
}

/**
* Uygulama emojileri yalnızca kendi botu tarafından kullanılabilir. Bir süreçte hazırlanan mesaj başka bir bot
* üzerinden gönderildiğinde (ör. web paneli → güvenlik botu) emojiler, gönderen botta aynı isimli emojiyle değiştirilir.
* Tüm botlarda aynı isimler bulunduğu için eşleme isimle yapılır; karşılığı yoksa dokunulmaz.
*/
function retargetEmoji(emoji, client, owned) {
    if (!emoji || typeof emoji !== 'object' || !emoji.id || !emoji.name || owned.has(String(emoji.id))) return emoji;
    const found = findCached(client, emoji.name) || fromIdCache(client, emoji.name);
    return found && found.id ? { id: String(found.id), name: found.name, animated: Boolean(found.animated) } : emoji;
}

function retargetString(text, client, owned) {
    if (typeof text !== 'string' || text.indexOf('<') === -1) return text;
    return text.replace(/<(a)?:(\w{2,32}):(\d{17,21})>/g, (all, a, name, id) => {
        if (owned.has(id)) return all;
        const found = findCached(client, name) || fromIdCache(client, name);
        return found && found.id ? `<${found.animated ? 'a' : ''}:${found.name}:${found.id}>` : all;
    });
}

/** Gönderilecek mesaj gövdesindeki (içerik, embed, bileşen) tüm özel emojileri gönderen bota göre düzeltir. */
function retargetBody(body, client) {
    const owned = ownedIds(client);
    if (!owned || !body) return body;
    const walk = (node, depth) => {
        if (depth > 12 || node === null || node === undefined) return node;
        if (typeof node === 'string') return retargetString(node, client, owned);
        if (Array.isArray(node)) { for (let i = 0; i < node.length; i++) node[i] = walk(node[i], depth + 1); return node; }
        if (typeof node === 'object') {
            for (const key of Object.keys(node)) {
                if (key === 'emoji') node[key] = retargetEmoji(node[key], client, owned);
                else if (key !== 'custom_id' && key !== 'url') node[key] = walk(node[key], depth + 1);
            }
        }
        return node;
    };
    return walk(body, 0);
}

/** Süreçteki bir uygulama ID'sine ait client (webhook mesajları için). */
function clientForApplication(applicationId) {
    for (const c of attachedClients) if (c.application?.id === applicationId || c.user?.id === applicationId) return c;
    return null;
}

/** Bileşen gönderilmeden önce emoji ID'sinin bu süreçteki botlardan birine ait olup olmadığını söyler. */
function isKnownId(id) {
    return knownIds.has(String(id));
}

function hasLoaded() {
    return anyLoaded;
}

module.exports = {
    EMOJI_DIR,
    ID_CACHE_FILE,
    MAX_EMOJI_BYTES,
    normalizeName,
    listEmojiFiles,
    parseCustomEmoji,
    reloadIdCache,
    fetchAppEmojis,
    attach,
    resolve,
    toComponentEmoji,
    retargetBody,
    retargetEmoji,
    ownedIds,
    clientForApplication,
    isKnownId,
    hasLoaded,
};
