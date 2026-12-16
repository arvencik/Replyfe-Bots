module.exports = {
    Isim: "çekiliş",
    Komut: ["cekilis", "giveaway"],
    Kullanim: "çekiliş",
    Aciklama: "Butonlu çekiliş yönetim panelini açar (oluştur, erken bitir, yeniden çek, iptal et, listele).",
    Kategori: "kurucu",
    Extend: true,

    /**
    * @param {Client} client
    * @param {Message} message
    * @param {Array<String>} args
    */
    onRequest: async function (client, message, args) {
        const system = client.giveawaySystem;
        if (!system) return message.reply({ content: "Çekiliş sistemi şu anda kullanılamıyor.", allowedMentions: { parse: [] } }).catch(() => { });

        if (!system.isAuthorized(message.member)) {
            return message.reply({ content: global.cevaplar?.noyt || "Bu komutu kullanmak için yetkin bulunmuyor.", allowedMentions: { parse: [] } })
                .then(x => setTimeout(() => x.delete().catch(() => { }), 7500))
                .catch(() => { });
        }

        await system.sendPanel(message);
    }
};
