const { Client, Message } = require("discord.js");
const path = require('path');
const fs = require('fs');

// Manuel mongo yedek alma komutu
module.exports = {
    Isim: "yedekdb",
    Komut: ["yedekdb"],
    Kullanim: ".yedekdb",
    Aciklama: "Mongo veritabanı yedeği alır ve OWNERS'a DM gönderir.",
    Kategori: "-",

    /**
     * @param {Client} client 
     * @param {Message} message 
     */
    onRequest: async function (client, message, args) {
        try {
            const systemPath = path.resolve(__dirname, '../../../../Global/Settings/_system.json');
            const cfg = JSON.parse(fs.readFileSync(systemPath, 'utf8'));
            const owners = Array.isArray(cfg?.OWNERS) ? cfg.OWNERS.map(String) : [];
            if (!owners.includes(message.author.id)) {
                return;
            }

            // Dinleyici modülünden runBackup fonksiyonunu çağır
            const backupModule = require('../../_events/Client/Mongo.Backup');
            if (typeof backupModule.runBackup !== 'function') {
                return await message.reply({ content: "Yedekleme modülü hazır değil." }).catch(() => {});
            }

            const infoMsg = await message.reply({ content: "" + (appEmoji("loading") || "⏳") + " Mongo yedeği alınıyor, lütfen bekleyin..." }).catch(() => null);
            await backupModule.runBackup(client);
            if (infoMsg) {
                await infoMsg.edit({ content: "" + (appEmoji("wortex_Onay") || "✅") + " Yedek alındı ve OWNERS'a DM gönderildi." }).catch(() => {});
            }
        } catch (err) {
            console.error("[MongoBackupCmd] Hata:", err);
            await message.reply({ content: "" + (appEmoji("wortex_Iptal") || "❌") + " Yedek alınırken bir hata oluştu." }).catch(() => {});
        }
    }
};

