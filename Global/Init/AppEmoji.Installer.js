'use strict';
/*
* emojikur — Uygulama emojisi kurulumu
*  1. Global/Emojis klasöründeki görselleri _system.json'daki her botun Application Emojis alanına yükler
*     (POST /applications/{id}/emojis). Aynı isimde emoji varsa yüklemez, ID'sini alır.
*  2. Global/Settings/_emojis.json dosyasını klasördeki dosya adlarıyla senkronize eder.
*  3. Uygulama bazlı ID önbelleğini Global/Settings/_appEmojis.json dosyasına yazar.
*
* CLI:  node Global/Init/AppEmoji.Installer.js [--dry-run] [--json-only] [--only=VOUCHER,LOGGER] [--replace=isim1,isim2]
*       --replace: görseli değişen emojileri botlardan silip klasördeki dosyayla yeniden yükler
* Bot:  .emojikur (Distributors)
*/
const fs = require('fs');
const path = require('path');
const { ID_CACHE_FILE, MAX_EMOJI_BYTES, listEmojiFiles, reloadIdCache } = require('../Functions/AppEmojis');

const API = 'https://discord.com/api/v10';
const EMOJI_JSON = path.join(__dirname, '../Settings/_emojis.json');
const UPLOAD_DELAY_MS = 1500;   // Yüklemeler arası sabit bekleme
const MAX_ATTEMPTS = 6;         // Ağ / 5xx / 429 için en fazla deneme

// Tokenlar artik .env'den degil, _system.json icindeki TOKENS bolumunden okunur.
const TOKENS = require('../Settings/_system.json').TOKENS;

function tokenList(value) {
    if (!value) return [];
    return (Array.isArray(value) ? value : [value]).map((t) => String(t).trim()).filter(Boolean);
}

const BOTS = [
    { label: 'VOUCHER', get: () => tokenList(TOKENS.Voucher) },
    { label: 'CONTROLLER', get: () => tokenList(TOKENS.CONTROLLER) },
    { label: 'STATBOT', get: () => tokenList(TOKENS.STATBOT) },
    { label: 'LOGGER', get: () => tokenList(TOKENS.LOGGER) },
    { label: 'SECURITY_MAIN', get: () => tokenList(TOKENS.SECURITY?.MAIN) },
    { label: 'SECURITY_ONE', get: () => tokenList(TOKENS.SECURITY?.SEC_ONE) },
    { label: 'SECURITY_TWO', get: () => tokenList(TOKENS.SECURITY?.SEC_TWO) },
    { label: 'SECURITY_DISTS', get: () => tokenList(TOKENS.SECURITY?.DISTS) },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function collectTokens(only) {
    const filter = only && only.length ? new Set(only.map((x) => x.toUpperCase())) : null;
    const seen = new Set();
    const list = [];
    for (const bot of BOTS) {
        if (filter && !filter.has(bot.label)) continue;
        const tokens = bot.get();
        tokens.forEach((token, i) => {
            if (seen.has(token)) return;
            seen.add(token);
            list.push({ label: tokens.length > 1 ? `${bot.label}#${i + 1}` : bot.label, token });
        });
    }
    return list;
}

/** Rate-limit (429), 5xx ve ağ hatalarına karşı korumalı Discord REST çağrısı. */
async function api(token, method, route, body, log) {
    let lastError;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        let res;
        try {
            res = await fetch(API + route, {
                method,
                headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (wortex, 1.0) emojikur' },
                body: body ? JSON.stringify(body) : undefined,
            });
        } catch (err) {
            lastError = err;
            await sleep(1000 * 2 ** attempt);
            continue;
        }

        if (res.status === 429) {
            const data = await res.json().catch(() => ({}));
            const seconds = Number(data.retry_after ?? res.headers.get('retry-after') ?? 5);
            log(`rate limit, ${seconds.toFixed(1)} sn bekleniyor${data.global ? ' (global)' : ''}`);
            await sleep(Math.ceil(seconds * 1000) + 250);
            continue;
        }
        if (res.status >= 500) {
            lastError = new Error(`${res.status} ${res.statusText}`);
            await sleep(1000 * 2 ** attempt);
            continue;
        }

        const data = res.status === 204 ? null : await res.json().catch(() => null);
        if (!res.ok) {
            const err = new Error(`${res.status} ${data?.message || res.statusText}${data?.errors ? ' ' + JSON.stringify(data.errors).slice(0, 200) : ''}`);
            err.status = res.status;
            err.code = data?.code;
            throw err;
        }

        // Kova boşaldıysa sıfırlanmasını bekle
        if (res.headers.get('x-ratelimit-remaining') === '0') {
            const resetAfter = Number(res.headers.get('x-ratelimit-reset-after') || 0);
            if (resetAfter > 0) await sleep(Math.ceil(resetAfter * 1000) + 100);
        }
        return data;
    }
    throw lastError || new Error('İstek başarısız');
}

async function setupBot({ label, token }, files, { dryRun, log, replace = [] }) {
    const say = (text) => log(`[${label}] ${text}`);
    const result = { label, appId: null, appName: null, created: 0, existing: 0, replaced: 0, failed: 0, emojis: {} };

    const app = await api(token, 'GET', '/applications/@me', null, say);
    result.appId = app.id;
    result.appName = app.name;

    const current = await api(token, 'GET', `/applications/${app.id}/emojis`, null, say);
    const byName = new Map();
    for (const e of current?.items || []) {
        byName.set(e.name.toLowerCase(), e);
        result.emojis[e.name] = { id: e.id, animated: Boolean(e.animated) };
    }
    say(`${app.name} (${app.id}) — mevcut ${byName.size} emoji, klasörde ${files.length} görsel.`);

    // --replace: görseli değişen emojiler silinip klasördeki dosyayla yeniden yüklenir
    for (const name of replace) {
        const old = byName.get(String(name).toLowerCase());
        if (!old) continue;
        if (dryRun) { say(`(deneme) yenilenecek: ${old.name}`); continue; }
        try {
            await api(token, 'DELETE', `/applications/${app.id}/emojis/${old.id}`, null, say);
            byName.delete(old.name.toLowerCase());
            delete result.emojis[old.name];
            result.replaced++;
            say(`♻ ${old.name} silindi, yeniden yüklenecek`);
            await sleep(UPLOAD_DELAY_MS);
        } catch (err) {
            result.failed++;
            say(`✖ ${old.name} silinemedi: ${err.message}`);
        }
    }

    for (const file of files) {
        if (byName.has(file.name.toLowerCase())) {
            result.existing++;
            continue;
        }
        if (file.size > MAX_EMOJI_BYTES) {
            result.failed++;
            say(`✖ ${file.file}: ${Math.round(file.size / 1024)} KB, sınır 256 KB — atlandı.`);
            continue;
        }
        if (dryRun) {
            result.created++;
            say(`(deneme) yüklenecek: ${file.name}`);
            continue;
        }

        try {
            const image = `data:${file.mime};base64,${fs.readFileSync(file.path).toString('base64')}`;
            const emoji = await api(token, 'POST', `/applications/${app.id}/emojis`, { name: file.name, image }, say);
            byName.set(emoji.name.toLowerCase(), emoji);
            result.emojis[emoji.name] = { id: emoji.id, animated: Boolean(emoji.animated) };
            result.created++;
            say(`✔ ${emoji.name} yüklendi (${emoji.id})`);
        } catch (err) {
            result.failed++;
            say(`✖ ${file.name}: ${err.message}`);
            if (/maximum/i.test(err.message)) {
                say('Uygulama emoji sınırına ulaşıldı, bu bot için yükleme durduruldu.');
                break;
            }
        }
        await sleep(UPLOAD_DELAY_MS);
    }

    say(`Bitti — yeni: ${result.created}, mevcut: ${result.existing}, hatalı: ${result.failed}`);
    return result;
}

/** _emojis.json'a klasördeki her dosya için "isim": "isim" ekler; mevcut takma adlar korunur. */
function syncEmojiJson(files, { dryRun, log }) {
    const json = JSON.parse(fs.readFileSync(EMOJI_JSON, 'utf8'));
    const names = new Set(files.map((f) => f.name.toLowerCase()));
    let added = 0;

    for (const file of files) {
        if (Object.prototype.hasOwnProperty.call(json, file.name)) continue;
        json[file.name] = file.name;
        added++;
    }

    const missing = [];
    (function walk(obj, prefix) {
        for (const [key, value] of Object.entries(obj)) {
            if (value && typeof value === 'object') walk(value, `${prefix}${key}.`);
            else if (typeof value === 'string' && !names.has(value.toLowerCase())) missing.push(`${prefix}${key} → ${value}`);
        }
    })(json, '');

    if (added && !dryRun) fs.writeFileSync(EMOJI_JSON, JSON.stringify(json, null, 2) + '\n', 'utf8');
    log(`[JSON] _emojis.json: ${added} yeni anahtar eklendi${dryRun ? ' (deneme, yazılmadı)' : ''}.`);
    if (missing.length) log(`[JSON] Klasörde dosyası olmayan ${missing.length} eşleme: ${missing.join(', ')}`);
    return { added, missing };
}

function writeIdCache(results) {
    let cache = {};
    try { cache = JSON.parse(fs.readFileSync(ID_CACHE_FILE, 'utf8')) || {}; } catch (err) { }
    for (const r of results) {
        if (!r.appId) continue;
        cache[r.appId] = { label: r.label, name: r.appName, updatedAt: new Date().toISOString(), emojis: r.emojis };
    }
    fs.writeFileSync(ID_CACHE_FILE, JSON.stringify(cache, null, 2) + '\n', 'utf8');
    reloadIdCache();
}

/**
* @param {{ dryRun?: boolean, jsonOnly?: boolean, only?: string[], log?: (line: string) => void }} options
*/
async function runEmojiSetup(options = {}) {
    const log = options.log || ((line) => console.log(line));
    const dryRun = Boolean(options.dryRun);

    const files = listEmojiFiles();
    log(`[emojikur] Global/Emojis: ${files.length} görsel bulundu.`);
    const json = syncEmojiJson(files, { dryRun, log });
    if (options.jsonOnly) return { files: files.length, json, bots: [] };

    const bots = collectTokens(options.only);
    if (!bots.length) {
        log('[emojikur] _system.json içinde kullanılabilir bot tokenı bulunamadı.');
        return { files: files.length, json, bots: [] };
    }
    log(`[emojikur] ${bots.length} bot işlenecek: ${bots.map((b) => b.label).join(', ')}`);

    // Rate-limit kovaları bot başına ayrı olduğu için botlar paralel, her botun yüklemeleri sıralı yürütülür
    const replace = (options.replace || []).map(String).filter(Boolean);
    if (replace.length) log(`[emojikur] Yenilenecek emojiler: ${replace.join(', ')}`);
    const settled = await Promise.allSettled(bots.map((bot) => setupBot(bot, files, { dryRun, log, replace })));
    const results = [];
    settled.forEach((s, i) => {
        if (s.status === 'fulfilled') results.push(s.value);
        else {
            log(`[${bots[i].label}] ✖ Kurulum başarısız: ${s.reason?.message || s.reason}`);
            results.push({ label: bots[i].label, error: s.reason?.message || String(s.reason), created: 0, existing: 0, failed: 0 });
        }
    });

    if (!dryRun) {
        try {
            writeIdCache(results);
            log('[emojikur] _appEmojis.json güncellendi.');
        } catch (err) {
            log(`[emojikur] _appEmojis.json yazılamadı: ${err.message}`);
        }
    }

    const total = results.reduce((a, r) => ({ created: a.created + r.created, existing: a.existing + r.existing, replaced: a.replaced + (r.replaced || 0), failed: a.failed + r.failed }), { created: 0, existing: 0, replaced: 0, failed: 0 });
    log(`[emojikur] Tamamlandı — yeni: ${total.created}, mevcut: ${total.existing}, yenilenen: ${total.replaced}, hatalı: ${total.failed}${dryRun ? ' (deneme modu)' : ''}`);
    return { files: files.length, json, bots: results, total };
}

module.exports = { runEmojiSetup, syncEmojiJson, BOTS };

if (require.main === module) {
    const args = process.argv.slice(2);
    const only = (args.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
    const replace = (args.find((a) => a.startsWith('--replace=')) || '').slice(10).split(',').filter(Boolean);
    runEmojiSetup({ dryRun: args.includes('--dry-run'), jsonOnly: args.includes('--json-only'), only, replace })
        .then((summary) => process.exit(summary.bots.some((b) => b.error || b.failed) ? 1 : 0))
        .catch((err) => {
            console.error('[emojikur] Beklenmeyen hata:', err);
            process.exit(1);
        });
}
