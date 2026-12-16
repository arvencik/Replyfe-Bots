const TrainingData = require('../Databases/Schemas/Guards/AI.Training.Data');

// Regex tabanlı, konservatif küfür listesi.
// Bilerek kısa/ambiguous pattern'ler (aq, mk gibi) eklenmedi.
const BASE_PROFANE_TERMS = [
    'amk', 'amina koyim', 'amina koyayim', 'amcik',
    'orospu', 'orospu cocugu', 'orspu',
    'pic', 'pic kurusu',
    'sik', 'siktir', 'sikerim', 'sikeyim', 'sikik',
    'yarak', 'yarrak',
    'yavsak',
    'got', 'gotveren',
    'pezevenk',
    'oc', 'o cocugu',
];

const LEET = {
    '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't',
    '@': 'a', '$': 's', '!': 'i', '+': 't',
    'ı': 'i', 'ğ': 'g', 'ü': 'u', 'ş': 's', 'ö': 'o', 'ç': 'c',
};

let THRESHOLD = 0.72;
const RESULT_CACHE = new Map();
const CACHE_TTL = 20 * 60 * 1000;
const CACHE_MAX = 3000;

let ready = false;
let customProfane = new Set();
let customClean = new Set(['sen kimsin', 'kimsin', 'siz kimsiniz', 'kimsiniz', 'sen kimsin ya']);
let singleWordTerms = new Set();
let phraseTerms = [];

function normalize(raw) {
    return String(raw || '')
        .toLowerCase()
        .split('')
        .map((ch) => LEET[ch] ?? ch)
        .join('')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function rebuildPatterns() {
    const all = [...new Set([...BASE_PROFANE_TERMS, ...customProfane])];
    singleWordTerms = new Set();
    phraseTerms = [];

    for (const rawTerm of all) {
        const term = normalize(rawTerm);
        if (!term) continue;
        const parts = term.split(' ').filter(Boolean);
        if (parts.length <= 1) singleWordTerms.add(term);
        else phraseTerms.push({ term, parts });
    }
}

async function loadExtraFromDB() {
    try {
        const mongoose = require('mongoose');
        if (mongoose.connection.readyState !== 1) return;

        const rows = await TrainingData.find({}).lean();
        for (const row of rows) {
            const n = normalize(row.text);
            if (!n) continue;
            if (row.label === 'profane') customProfane.add(n);
            if (row.label === 'clean') customClean.add(n);
        }
    } catch (err) {
        console.error('[PROFANITY_REGEX] DB yükleme hatası:', err.message);
    }
}

async function init() {
    if (ready) return;
    await loadExtraFromDB();
    rebuildPatterns();
    ready = true;
    console.log(`[PROFANITY_REGEX] Hazır. Terim: ${singleWordTerms.size + phraseTerms.length}, Clean whitelist: ${customClean.size}`);
}

function detect(text) {
    const normalized = normalize(text);
    if (!normalized || normalized.length < 2) {
        return { isProfane: false, confidence: 0, normalized, matched: null };
    }

    if (customClean.has(normalized)) {
        return { isProfane: false, confidence: 0, normalized, matched: null };
    }

    const tokens = normalized.split(' ').filter(Boolean);
    for (const tok of tokens) {
        if (singleWordTerms.has(tok)) {
            return { isProfane: true, confidence: 0.95, normalized, matched: tok };
        }
    }

    for (const phrase of phraseTerms) {
        const len = phrase.parts.length;
        if (tokens.length < len) continue;
        for (let i = 0; i <= tokens.length - len; i++) {
            let ok = true;
            for (let j = 0; j < len; j++) {
                if (tokens[i + j] !== phrase.parts[j]) {
                    ok = false;
                    break;
                }
            }
            if (ok) {
                return { isProfane: true, confidence: 0.95, normalized, matched: phrase.term };
            }
        }
    }

    return { isProfane: false, confidence: 0, normalized, matched: null };
}

async function checkProfanity(text) {
    if (!ready) await init();

    const cacheKey = String(text || '').slice(0, 300).toLowerCase();
    const cached = RESULT_CACHE.get(cacheKey);
    if (cached && (Date.now() - cached.ts) < CACHE_TTL) return cached.result;

    const result = detect(text).isProfane;
    if (RESULT_CACHE.size >= CACHE_MAX) RESULT_CACHE.delete(RESULT_CACHE.keys().next().value);
    RESULT_CACHE.set(cacheKey, { result, ts: Date.now() });
    return result;
}

async function trainNew(text, label, addedBy, guildID) {
    if (!ready) await init();
    if (!['profane', 'clean'].includes(label)) throw new Error('label "profane" veya "clean" olmalı');

    const normalized = normalize(text);
    if (!normalized) throw new Error('Geçerli bir metin girin');

    if (label === 'profane') customProfane.add(normalized);
    if (label === 'clean') customClean.add(normalized);
    rebuildPatterns();
    RESULT_CACHE.clear();

    await TrainingData.create({ text, label, addedBy, guildID });

    return {
        docs: { profane: BASE_PROFANE_TERMS.length + customProfane.size, clean: customClean.size },
        vocabSize: singleWordTerms.size + phraseTerms.length,
    };
}

async function removeTrained(text, label) {
    if (!ready) await init();
    if (!['profane', 'clean'].includes(label)) throw new Error('label "profane" veya "clean" olmalı');

    const normalized = normalize(text);
    if (!normalized) throw new Error('Geçerli bir metin girin');

    if (label === 'profane') customProfane.delete(normalized);
    if (label === 'clean') customClean.delete(normalized);

    rebuildPatterns();
    RESULT_CACHE.clear();

    await TrainingData.deleteMany({ label, $or: [{ text }, { text: normalized }] });

    return {
        docs: { profane: BASE_PROFANE_TERMS.length + customProfane.size, clean: customClean.size },
        vocabSize: singleWordTerms.size + phraseTerms.length,
    };
}

function setThreshold(value) {
    if (value < 0.1 || value > 0.99) throw new Error('Eşik 0.1-0.99 arası olmalı');
    THRESHOLD = value;
    RESULT_CACHE.clear();
}

function getStats() {
    return {
        ready,
        trainDocs: { profane: BASE_PROFANE_TERMS.length + customProfane.size, clean: customClean.size },
        vocabSize: singleWordTerms.size + phraseTerms.length,
        threshold: THRESHOLD,
        cache: { size: RESULT_CACHE.size, maxSize: CACHE_MAX },
    };
}

async function debugCheck(text) {
    if (!ready) await init();
    const d = detect(text);
    return {
        isProfane: d.isProfane,
        confidence: Math.round(d.confidence * 100) / 100,
        normalized: d.normalized,
        threshold: THRESHOLD,
        matched: d.matched,
    };
}

module.exports = { checkProfanity, trainNew, removeTrained, setThreshold, getStats, debugCheck, init };
