const DovizRate = require('../Databases/Schemas/Others/Doviz.Rate');
const { createCurrencyCard } = require('./CurrencyCard');

// Altın piyasası — arz/talep + hafif ortalamaya çekilme + küçük gürültü ile çalışan borsa mantığı
const MIN_RATE = 500;
const MAX_RATE = 1500;
const MID_RATE = Math.round((MIN_RATE + MAX_RATE) / 2);

const LIQUIDITY = 5000;       // netFlow bu "tipik günlük hacme" göre normalize edilir
const MAX_DEMAND_PCT = 0.15;  // arz-talep baskısının fiyata en fazla etkisi (±%15)
const REVERSION_FACTOR = 0.08; // fiyatın orta değere çekilme gücü
const NOISE_PCT = 0.02;       // rastgele piyasa gürültüsü (±%2)

function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
}

/**
 * Bir sonraki Altın kurunu hesaplar.
 * @param {number} current - mevcut kur
 * @param {number} buyVolume - son tick'ten beri satın alınan Altın miktarı (talep)
 * @param {number} sellVolume - son tick'ten beri satılan Altın miktarı (arz)
 */
function computeNextRate(current, buyVolume = 0, sellVolume = 0) {
    const netFlow = buyVolume - sellVolume;
    const demandPct = clamp(netFlow / LIQUIDITY, -1, 1) * MAX_DEMAND_PCT;
    const reversionPct = ((MID_RATE - current) / MID_RATE) * REVERSION_FACTOR;
    const noisePct = (Math.random() * 2 - 1) * NOISE_PCT;

    const next = Math.round(current * (1 + demandPct + reversionPct + noisePct));
    return clamp(next, MIN_RATE, MAX_RATE);
}

/**
 * Bir işlem gerçekleştiğinde çağrılır — sonraki tick'e kadar biriken arz/talep hacmini günceller.
 * @param {"buy"|"sell"} type - buy: Para→Altın (talep), sell: Altın→Para (arz)
 * @param {number} amountAltin
 */
async function recordTrade(type, amountAltin) {
    if (!amountAltin || amountAltin <= 0) return;
    const field = type === 'buy' ? 'buyVolume' : 'sellVolume';
    await DovizRate.findByIdAndUpdate('doviz', { $inc: { [field]: amountAltin } }, { upsert: true }).catch(() => {});
}

/**
 * Piyasayı bir sonraki kura ilerletir, birikmiş hacmi sıfırlar ve istenirse duyuru gönderir.
 * @param {import('discord.js').Client} client
 * @param {{ announce?: boolean }} opts
 */
async function tickDoviz(client, opts = {}) {
    const { announce = true } = opts;
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });

    const saved = await DovizRate.findById('doviz');
    const currentRate = saved ? saved.current : MID_RATE;
    const buyVolume = saved ? (saved.buyVolume || 0) : 0;
    const sellVolume = saved ? (saved.sellVolume || 0) : 0;

    const nextRate = computeNextRate(currentRate, buyVolume, sellVolume);

    client.eskiDovizAltın = currentRate;
    client.dovizAltın = nextRate;

    await DovizRate.findByIdAndUpdate(
        'doviz',
        { current: nextRate, previous: currentRate, date: today, buyVolume: 0, sellVolume: 0 },
        { upsert: true }
    );

    if (announce) {
        const guild = client.guilds.cache.get(sistem.SERVER.ID);
        const kanallar = global.kanallar || {};
        const chatKanalı = guild ? guild.kanalBul(kanallar.chatKanalı) : null;

        if (guild && chatKanalı) {
            const sName = (global.ayarlar && global.ayarlar.serverName) ? global.ayarlar.serverName : (global.sistem && global.sistem.SERVER && global.sistem.SERVER.Name ? global.sistem.SERVER.Name : "SUNUCU");
            const attachment = await createCurrencyCard(currentRate, nextRate, sName, guild).catch(() => null);
            const yon = nextRate >= currentRate ? "yükseldi 💹" : "düştü 📉";

            await chatKanalı.send({
                content: `${appEmoji("bell") || "🔔"} **Döviz Piyasası Güncellendi!**\nAltın fiyatı ${yon}. Borsa istanbul rahat durmuyor. Çevirmek için ${(kanallar.coinChat || []).map(x => guild.channels.cache.get(x) || `<#${x}>`).join(", ")} kanalını kullanabilirsiniz.`,
                files: attachment ? [attachment] : []
            }).catch(() => {});
        }
    }

    return { previous: currentRate, current: nextRate };
}

/**
 * Bot başlarken çağrılır — bugün için henüz bir kur belirlenmemişse (kayıt yok veya tarih eski) tek seferlik tick atar.
 * @param {import('discord.js').Client} client
 */
async function ensureLoaded(client) {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
    const saved = await DovizRate.findById('doviz');

    if (saved && saved.date === today) {
        client.dovizAltın = saved.current;
        client.eskiDovizAltın = saved.previous;
        return;
    }

    await tickDoviz(client, { announce: false });
}

module.exports = {
    MIN_RATE,
    MAX_RATE,
    computeNextRate,
    recordTrade,
    tickDoviz,
    ensureLoaded
};
