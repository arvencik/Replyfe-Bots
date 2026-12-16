const { Client, Message, AttachmentBuilder, PermissionFlagsBits } = require("discord.js");
const { computeServerHealth, drawServerHealthCanvas } = require("./Helpers/ServerHealthCanvas");

module.exports = {
    Isim: "sunucusagligi",
    Komut: ["sağlık", "saglik", "serverhealth", "sunucusaglik"],
    Kullanim: ".sağlık",
    Aciklama: "Sunucunun genel sağlık skorunu (aktiflik, büyüme, boost, moderasyon yükü) canvas görseli olarak gösterir.",
    Kategori: "stat",
    Extend: true,

    onLoad: function () { },

    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const isStaff = (roller.Yetkiler || []).some(r => message.member.roles.cache.has(r))
            || (roller.kurucuRolleri || []).some(r => message.member.roles.cache.has(r))
            || message.member.permissions.has(PermissionFlagsBits.Administrator);
        if (!isStaff) return message.reply(cevaplar.noyt).then(s => setTimeout(() => s.delete().catch(() => { }), 5000));

        const loading = await message.reply(`${cevaplar.prefix} Sunucu sağlık skoru hesaplanıyor, lütfen bekleyin...`).catch(() => null);

        try {
            const metrics = await computeServerHealth(message.guild);
            const buffer = await drawServerHealthCanvas({ guild: message.guild, metrics });

            await message.reply({
                files: [new AttachmentBuilder(buffer, { name: "sunucu-sagligi.png" })],
                allowedMentions: { parse: [] },
            }).catch(() => { });
        } catch (err) {
            console.error('[SUNUCU_SAGLIGI] Hata:', err?.message || err);
            message.reply(`${cevaplar.prefix} Sağlık skoru hesaplanırken bir hata oluştu.`).catch(() => { });
        } finally {
            if (loading) loading.delete().catch(() => { });
        }
    }
};
