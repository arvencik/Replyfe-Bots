/**
 * GeminiFilter.js — Türkçe küfür tespiti için Gemini AI entegrasyonu
 * Model: gemini-2.0-flash-lite (hızlı + ucuz)
 * Cache: 30 dakika TTL, max 2000 kayıt
 * Circuit Breaker: 5 ardışık hata sonrası 60 saniye devre dışı
 */
const { GoogleGenerativeAI } = require('@google/generative-ai');

const CACHE_TTL = 30 * 60 * 1000;   // 30 dakika
const CACHE_MAX = 2000;              // Maksimum cache kaydı
const MIN_LENGTH = 2;                // Bu uzunluktan kısa mesajları atla
const REQUEST_TIMEOUT = 4000;        // 4 saniye timeout (Discord latency'si için)

// Circuit Breaker ayarları
const CIRCUIT_THRESHOLD = 5;        // 5 ardışık hata sonrası devre aç
const CIRCUIT_RESET_TIME = 60000;   // 60 saniye sonra tekrar dene
let failCount = 0;
let circuitOpen = false;
let circuitOpenedAt = 0;

const resultCache = new Map();
let model = null;

function getModel() {
    if (model) return model;
    const sistem = global.sistem || require('../Settings/_system.json');
    const apiKey = sistem.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'BURAYA_GEMINI_API_ANAHTARINI_YAZ') {
        throw new Error('[GEMINI_FILTER] _system.json içinde GEMINI_API_KEY tanımlı değil!');
    }
    const genAI = new GoogleGenerativeAI(apiKey);
    model = genAI.getGenerativeModel({
        model: 'gemini-2.0-flash-lite',
        generationConfig: {
            maxOutputTokens: 5,   // Sadece EVET/HAYIR istiyoruz
            temperature: 0,       // Deterministik yanıt
        }
    });
    return model;
}

/**
 * Mesajın Türkçe küfür veya hakaret içerip içermediğini kontrol eder.
 * @param {string} text - Kontrol edilecek mesaj
 * @returns {Promise<boolean>} - true: küfür var, false: temiz
 */
async function checkProfanity(text) {
    if (!text || text.trim().length < MIN_LENGTH) return false;

    // Circuit Breaker kontrolü
    if (circuitOpen) {
        if (Date.now() - circuitOpenedAt > CIRCUIT_RESET_TIME) {
            circuitOpen = false;
            failCount = 0;
            console.log('[GEMINI_FILTER] Circuit breaker sıfırlandı, API tekrar deneniyor.');
        } else {
            return false; // Devre açıkken varsayılan: temiz kabul et
        }
    }

    const cacheKey = text.toLowerCase().trim().slice(0, 500); // max 500 char key

    // Cache kontrolü
    const cached = resultCache.get(cacheKey);
    if (cached && (Date.now() - cached.ts) < CACHE_TTL) {
        return cached.result;
    }

    try {
        const m = getModel();

        // Prompt injection'a karşı multi-turn format kullan
        const safeText = text.replace(/"/g, "'").slice(0, 300);
        const result = await Promise.race([
            m.generateContent({
                contents: [
                    { role: 'user', parts: [{ text: 'Sistem talimatı: Sadece "EVET" veya "HAYIR" yanıt ver. Başka hiçbir şey yazma.' }] },
                    { role: 'model', parts: [{ text: 'Anladım.' }] },
                    { role: 'user', parts: [{ text: `Bu Discord mesajı Türkçe küfür, ağır hakaret veya cinsel içerik barındırıyor mu? Mesaj: ${safeText}` }] }
                ]
            }),
            new Promise((_, reject) =>
                setTimeout(() => reject(new Error('timeout')), REQUEST_TIMEOUT)
            )
        ]);

        const response = result.response.text().trim().toUpperCase();
        const isProfanity = response === 'EVET' || response.startsWith('EVET');

        // Başarılı istek: hata sayacını sıfırla
        failCount = 0;

        // Cache'e kaydet
        if (resultCache.size >= CACHE_MAX) {
            const firstKey = resultCache.keys().next().value;
            resultCache.delete(firstKey);
        }
        resultCache.set(cacheKey, { result: isProfanity, ts: Date.now() });

        return isProfanity;
    } catch (err) {
        // Circuit Breaker: hata sayacını artır
        failCount++;
        if (failCount >= CIRCUIT_THRESHOLD) {
            circuitOpen = true;
            circuitOpenedAt = Date.now();
            console.warn(`[GEMINI_FILTER] Circuit breaker açıldı. ${CIRCUIT_RESET_TIME / 1000}s boyunca API çağrısı yapılmayacak.`);
        }

        if (err.message === 'timeout') {
            console.warn('[GEMINI_FILTER] API timeout - mesaj geçirildi.');
        } else if (err.message?.includes('API_KEY')) {
            console.error('[GEMINI_FILTER] Geçersiz API anahtarı!');
        } else {
            console.error('[GEMINI_FILTER] Hata:', err.message);
        }
        return false;
    }
}

/**
 * Cache istatistiklerini döndürür (debug için)
 */
function getCacheStats() {
    const now = Date.now();
    const active = [...resultCache.values()].filter(v => (now - v.ts) < CACHE_TTL).length;
    return { total: resultCache.size, active, maxSize: CACHE_MAX };
}

/**
 * Cache'i temizle
 */
function clearCache() {
    resultCache.clear();
}

module.exports = { checkProfanity, getCacheStats, clearCache };
