const { Client, Message } = require("discord.js");
const SetupPanel = require("../../../../Global/Init/SetupPanel");

/* ----------------------------------------------------------------------------
 *  .setups — eski metin listesi kaldırıldı.
 *  Artık doğrudan interaktif ayar panelini (SetupPanel) açar: kategori seç →
 *  ayar seç → menüden düzenle. Alan adı yazmaya gerek yoktur.
 *  Panelin tüm etkileşimleri (scfg|...) Client.Guild.Settings.js onLoad'ında
 *  global olarak karşılanır.
 * -------------------------------------------------------------------------- */

module.exports = {
    Isim: "setups",
    Komut: ["setups"],
    Kullanim: "setups",
    Aciklama: "Sunucu ayarlarını menüden yapılandırır.",
    Kategori: "Yönetim",
    Extend: true,

    /**
     * @param {Client} client
     */
    onLoad: function (client) {
        // Etkileşimler SetupPanel üzerinden Client.Guild.Settings.js'de karşılanıyor.
    },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        if (!SetupPanel.yetkiliMi(message.member)) {
            return message.reply({ content: "Bu paneli kullanmak için yetkin yok." }).then(x => setTimeout(() => x.delete().catch(() => {}), 5000));
        }
        await message.channel.send(await SetupPanel.panelOluştur(message.guild)).catch(err => console.error("[SETUPS] Panel açılamadı:", err));
    }
};
