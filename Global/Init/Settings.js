const GUILDS_SETTINGS = require('../Databases/Schemas/Global.Guild.Settings');
const mongoose = require('mongoose');
const { black } = require("chalk");

let cachedSettings = null;
let lastFetchTime = 0;
let watcher = null;
let fallbackPoller = null;
let lastSettingsSignature = null;
const CACHE_DURATION = Number(process.env.GUILD_SETTINGS_CACHE_MS) || 30 * 1000;
const FALLBACK_POLL_INTERVAL = Number(process.env.GUILD_SETTINGS_POLL_INTERVAL_MS) || 5000;

class GUILD {
    static createSignature(data) {
        try {
            return JSON.stringify({ Ayarlar: data?.Ayarlar || {}, talentPerms: data?.talentPerms || null });
        } catch (err) {
            return String(Date.now());
        }
    }

    static applySettings(data) {
        if (!data) return;
        const parsed = typeof data?.toObject === 'function' ? data.toObject() : data;
        cachedSettings = parsed;
        lastFetchTime = Date.now();
        lastSettingsSignature = this.createSignature(parsed);
        this.setGlobals(parsed);
    }

    static async fetch(id, options = {}) {
        if (!id) return;

        const force = options.force === true;

        const now = Date.now();
        if (!force && cachedSettings && (now - lastFetchTime < CACHE_DURATION)) {
            this.setGlobals(cachedSettings);
            return;
        }

        try {
            let Data = await GUILDS_SETTINGS.findOne({ guildID: id }).lean();
            if (!Data) {
                await GUILDS_SETTINGS.updateOne({ guildID: id }, { $set: { _id: 1 } }, { upsert: true });
                Data = await GUILDS_SETTINGS.findOne({ guildID: id }).lean();
            }

            if (Data) {
                this.applySettings(Data);

                // İlk fetch başarılıysa ve henüz izlemiyorsak, canlı takibi başlat
                if (!global._isWatchingSettings && !watcher && !fallbackPoller) {
                    this.startSync(id);
                }
            }
        } catch (err) {
            console.error("[GUILD FETCH ERROR]", err);
        }
    }

    /**
     * Change stream'lerin desteklenip desteklenmediğini (replica set / sharded cluster) kontrol eder.
     * Standalone MongoDB'de `watch()` çağrısı hata fırlatır ama bu hata driver'a göre senkron
     * yakalanamayabiliyor (asılı kalıp asla polling'e düşmüyordu) — bu yüzden önce sunucu
     * topolojisini doğrudan sorup kesin karar veriyoruz.
     */
    static async supportsChangeStreams() {
        try {
            const admin = mongoose.connection.db.admin();
            const info = await admin.command({ hello: 1 }).catch(() => admin.command({ isMaster: 1 }));
            return !!(info && info.setName);
        } catch (err) {
            return false;
        }
    }

    static async startSync(id) {
        const canWatch = await this.supportsChangeStreams();
        if (canWatch) this.setupWatcher(id);
        else this.setupPolling(id);
    }

    static setupWatcher(id) {
        if (watcher) return;

        try {
            global._isWatchingSettings = true;
            watcher = GUILDS_SETTINGS.watch([{ $match: { 'fullDocument.guildID': id } }], { fullDocument: 'updateLookup' });
            this.stopPolling();

            watcher.on('change', (change) => {
                if (change.fullDocument) {
                    this.applySettings(change.fullDocument);
                }
            });

            watcher.on('error', () => {
                global._isWatchingSettings = false; // Hata durumunda tekrar denemesi için
                try { watcher?.close(); } catch (err) { }
                watcher = null;
                this.setupPolling(id);
            });

            watcher.on('end', () => {
                global._isWatchingSettings = false;
                watcher = null;
                this.setupPolling(id);
            });
        } catch (err) {
            // MongoDB Replica Set değilse watch çalışmaz, sessizce klasik sisteme (fetch) devam eder.
            global._isWatchingSettings = false;
            watcher = null;
            this.setupPolling(id);
        }
    }

    static setupPolling(id) {
        if (fallbackPoller) return;

        fallbackPoller = setInterval(async () => {
            try {
                const data = await GUILDS_SETTINGS.findOne({ guildID: id }).lean();
                if (!data) return;

                const nextSignature = this.createSignature(data);
                if (nextSignature !== lastSettingsSignature) {
                    this.applySettings(data);
                } else {
                    cachedSettings = data;
                    lastFetchTime = Date.now();
                }
            } catch (err) { }
        }, FALLBACK_POLL_INTERVAL);

        if (typeof fallbackPoller.unref === 'function') {
            fallbackPoller.unref();
        }
    }

    static stopPolling() {
        if (!fallbackPoller) return;
        clearInterval(fallbackPoller);
        fallbackPoller = null;
    }

    static stopWatcher() {
        if (!watcher) return;
        try {
            watcher.close();
        } catch (err) { }
        watcher = null;
        global._isWatchingSettings = false;
    }

    static stopLiveSync() {
        this.stopWatcher();
        this.stopPolling();
    }

    static startLiveSync(id) {
        if (!id) return;
        if (!watcher && !fallbackPoller) {
            this.startSync(id);
        }
    }

    static setGlobals(data) {
        if (!data) return;
        let settings = data.Ayarlar || {};
        global.Data = data;
        global.ayarlar = global._settings = settings;
        global.kanallar = global.channels = settings;
        global.roller = global._roles = settings;

        if (global.client) {
            global.client._settings = settings;
            global.client._channels = settings;
            global.client._roles = settings;
        }

        try {
            // Sabit dosyaları yükle
            delete require.cache[require.resolve('../Settings/_emojis.json')];
            global.emojiler = require('../Settings/_emojis.json');

            // Cevapları her ayar güncellemesinde tazele
            delete require.cache[require.resolve('../Settings/_reply')];
            global.cevaplar = require('../Settings/_reply');

            if (global.client) {
                global.client._emojis = global.emojiler;
                global.client._reply = global.cevaplar;
            }
        } catch (err) { }
    }

    /**
     * Cache'i temizler ve ayarları veritabanından yeniden yükler
     * Özel komutlar eklendiğinde/kaldırıldığında kullanılır
     */
    static async clearCache(guildId) {
        cachedSettings = null;
        lastFetchTime = 0;
        lastSettingsSignature = null;
        if (guildId) {
            await this.fetch(guildId, { force: true });
        }
    }
}

module.exports = { GUILD }