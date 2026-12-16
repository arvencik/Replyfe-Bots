const { Client, Message } = require("discord.js");
const sistem = require("../../../../Global/Settings/_system.json");
const { tickDoviz } = require('../../../../Global/Functions/DovizMarket.Helper');

module.exports = {
    Isim: "doviztest",
    Komut: ["dtest", "dovizkurtest"],
    Kullanim: "doviztest",
    Aciklama: "Altın piyasasını (arz/talep mantığıyla) anlık olarak bir tık ilerletir ve bülten kartını test amaçlı gönderir.",
    Kategori: "kurucu",
    Extend: true,

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const owners = sistem.OWNERS || [];
        if (!owners.includes(message.author.id)) return;

        try {
            const { previous, current } = await tickDoviz(client, { announce: true });
            await message.reply(`gönderdim: \`${previous}\` → \`${current}\``);
        } catch (err) {
            console.error("[DovizTest] Hata:", err);
            message.reply(`❌ İşlem sırasında bir hata oluştu: \`${err.message}\``);
        }
    }
};
