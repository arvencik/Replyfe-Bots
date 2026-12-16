const Users = require('../../Databases/Schemas/Client.Users');

// ── Ekonomi Sızıntı Tespiti (Anomali Loglama) ──────────────────────────────
// Tek bir işlemde eklenebilecek makul üst sınır; bunun üzerindeki "add" işlemleri
// (bug/exploit şüphesi) flaglenip log kanalına düşürülür. Sunucuya göre panelden
// değil koddan ayarlanır çünkü bu bir güvenlik eşiği, oynanabilir bir oyun ayarı değil.
const ANOMALY_SINGLE_TX_THRESHOLD = 250000;

function logTransaction(id, balance, process, type, source, balanceAfter) {
    try {
        const EconomyLog = require('../../Databases/Schemas/Others/Economy.Transaction.Log');
        const flagged = process === 'add' && balance > ANOMALY_SINGLE_TX_THRESHOLD;
        EconomyLog.create({
            userID: id, amount: balance, process, currencyType: type,
            source: source || 'diğer', flagged, balanceAfter, date: new Date()
        }).catch(() => { });

        if (flagged) {
            const sendLog = require('../../Functions/Logger.Helper');
            const guild = client.guilds.cache.get(sistem.SERVER.ID);
            const loged = guild?.kanalBul?.("ekonomi-anomali-log");
            if (loged) {
                sendLog({
                    guildID: sistem.SERVER.ID,
                    channelName: "ekonomi-anomali-log",
                    type: 'embed',
                    content: {
                        embeds: [{
                            data: {
                                description: `⚠️ <@${id}> hesabına tek işlemde **${balance}** ${type === 0 ? 'Altın' : 'Jeton'} eklendi (kaynak: \`${source || 'diğer'}\`). Bu, olağan eşiğin (${ANOMALY_SINGLE_TX_THRESHOLD}) üzerinde — manuel inceleme önerilir.`,
                                color: 0xED4245,
                            }
                        }]
                    }
                }).catch(() => { });
            }
        }
    } catch (_) { /* loglama asla ana ekonomi akışını bozmamalı */ }
}

class Coin {

    /**
     * @param {String} id
     * @param {Number} balance
     * @param {"add"|"remove"} process
     * @param {0|1} type 0 = Altın, 1 = Jeton
     * @param {String} [source] İşlemi tetikleyen oyun/komut (RTP ve anomali takibi için, opsiyonel)
     */
    static async updateBalance(id, balance = 10, process = "add", type = 1, source) {
        balance = Number(balance);
        if (isNaN(balance) || !isFinite(balance)) return 0;
        let uye = client.guilds.cache.get(sistem.SERVER.ID).members.cache.get(id);
        if(!uye) return 0;
        let account = await Users.findOne({_id: uye.id})
        if(!account) return 0;
        let gold = account.Gold;
        let coin = account.Coin;

        // NaN/Infinity/null koruma: bozuk değerleri önce düzelt
        if (typeof coin !== 'number' || !isFinite(coin)) {
            await Users.collection.updateOne({_id: uye.id}, {$set: {Coin: 0}});
            coin = 0;
        }
        if (typeof gold !== 'number' || !isFinite(gold)) {
            await Users.collection.updateOne({_id: uye.id}, {$set: {Gold: 0}});
            gold = 0;
        }

        switch (type) {
            case 0: {
                if(process == "remove") {
                    if(account && gold-1 >= 0) {
                        const res = await Users.updateOne({_id: uye.id}, {$inc: {"Gold": -balance}}, {upsert: true});
                        logTransaction(id, balance, process, type, source, gold - balance);
                        return res;
                    }
                } else if(process == "add") {
                    const res = await Users.updateOne({_id: uye.id}, {$inc: {"Gold": balance}}, {upsert: true});
                    logTransaction(id, balance, process, type, source, gold + balance);
                    return res;
                }
                break;
            }
            case 1: {
                if(process == "remove") {
                    if(account && coin-1 >= 0) {
                        const res = await Users.updateOne({_id: uye.id}, {$inc: {"Coin": -balance}}, {upsert: true});
                        logTransaction(id, balance, process, type, source, coin - balance);
                        return res;
                    }
                } else if(process == "add") {
                    const res = await Users.updateOne({_id: uye.id}, {$inc: {"Coin": balance}}, {upsert: true});
                    logTransaction(id, balance, process, type, source, coin + balance);
                    return res;
                }
                break;
            }
            default: throw new TypeError(`${balance} miktarında ${type == 0 ? "altın" : "jeton" } ${process == "add" ? "eklenemedi" : "azaltılamadı"}`);
        }
    }

    static async viewBalance(id, type = 2) {
        let uye = client.guilds.cache.get(sistem.SERVER.ID).members.cache.get(id);
        if(!uye) return 0;
        let account = await Users.findOne({_id: uye.id})
        if(!account) return 0;
        let gold = account ? account.Gold ? account.Gold : 0 : 0
        let coin = account ? account.Coin ? account.Coin : 0 : 0
        
        switch (type) {
            case 0: return Number(gold);
            case 1: return Number(coin);
            case 2: return {
                Gold: Number(gold),
                Coin: Number(coin)
            }
            default: throw new TypeError("Para tipi girilmedi.");
        }
    }
}

module.exports = Coin