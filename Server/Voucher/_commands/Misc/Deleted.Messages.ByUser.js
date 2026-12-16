const { AttachmentBuilder, PermissionFlagsBits } = require("discord.js");
const Snipe = require('../../../../Global/Databases/Schemas/Others/Channels.Snipe');
const moment = require('moment');
require("moment-timezone");

const MAX_EXPORT_COUNT = 15000;

function hasYetki(message) {
    const roller = global.roller || {};
    return message.member.permissions.has(PermissionFlagsBits.Administrator)
        || (Array.isArray(roller.kurucuRolleri) && roller.kurucuRolleri.some(x => message.member.roles.cache.has(x)))
        || (Array.isArray(roller.yönetimRolleri) && roller.yönetimRolleri.some(x => message.member.roles.cache.has(x)));
}

function tarih(ts) {
    if (!ts) return "Bilinmiyor";
    return moment(Number(ts)).locale("tr").format("DD.MM.YYYY HH:mm:ss");
}

module.exports = {
    Isim: "silinenmesajlar",
    Komut: ["silinenmesajlar", "silinenmesaj", "silinenlog"],
    Kullanim: "silinenmesajlar <kullanici-id>",
    Aciklama: "Belirtilen kullanıcının kayıtlı tüm silinen mesaj geçmişini tarihleriyle listeler.",
    Kategori: "yönetim",
    Extend: true,

    onLoad: function () { },

    onRequest: async function (client, message, args) {
        const cevaplar = global.cevaplar || {};
        const emojiler = global.emojiler || {};

        if (!hasYetki(message)) {
            return message.reply({ content: cevaplar.noyt || "Yeterli yetkiniz bulunmuyor.", allowedMentions: { parse: [] } })
                .then(s => setTimeout(() => s.delete().catch(() => { }), 5000));
        }

        const raw = (args[0] || "").trim();
        const hedefId = raw.replace(/\D/g, "");

        if (!hedefId) {
            return message.reply({ content: `${cevaplar.prefix || ""} Geçerli bir kullanıcı ID'si girmelisin.`, allowedMentions: { parse: [] } })
                .then(s => setTimeout(() => s.delete().catch(() => { }), 7000));
        }

        const totalCount = await Snipe.countDocuments({ yazar: hedefId });
        if (!totalCount) {
            const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
            return message.reply({
                content: `${iptalEmoji || "❌"} Bu kullanıcıya ait kayıtlı silinen mesaj bulunamadı.`,
                allowedMentions: { parse: [] }
            }).then(s => setTimeout(() => s.delete().catch(() => { }), 7000));
        }

        const exportCount = Math.min(totalCount, MAX_EXPORT_COUNT);
        const records = await Snipe.find({ yazar: hedefId })
            .sort({ silinmeTarihi: -1 })
            .limit(exportCount)
            .lean();

        const rows = records.map((item, index) => {
            const kanal = message.guild.channels.cache.get(item.kanalID);
            const kanalBilgi = kanal ? `#${kanal.name}` : `silinmis-kanal(${item.kanalID || "yok"})`;
            const icerik = (item.icerik && String(item.icerik).trim().length > 0)
                ? String(item.icerik).replace(/\r?\n/g, " ")
                : "[Metin yok / sadece ek]";
            const ek = item.image ? ` | Ek: ${item.image}` : "";

            return [
                `#${index + 1}`,
                `Kanal: ${kanalBilgi}`,
                `Yazılma: ${tarih(item.yazilmaTarihi)}`,
                `Silinme: ${tarih(item.silinmeTarihi)}`,
                `İçerik: ${icerik}${ek}`
            ].join(" | ");
        });

        const exportText = [
            `Sunucu: ${message.guild.name} (${message.guild.id})`,
            `Kullanıcı: ${hedefId}`,
            `Kayıt: ${records.length}/${totalCount}`,
            `Oluşturulma: ${tarih(Date.now())}`,
            "",
            ...rows
        ].join("\n");

        const attachment = new AttachmentBuilder(Buffer.from(exportText, "utf8"), {
            name: `silinen-mesajlar-${hedefId}.txt`
        });

        return message.reply({
            content: `${message.guild.emojiGöster(emojiler.Onay) || "✅"} **${hedefId}** için ${records.length} kayıt dışa aktarıldı.${totalCount > MAX_EXPORT_COUNT ? ` (Toplam ${totalCount}, güvenlik sınırı nedeniyle ilk ${MAX_EXPORT_COUNT} kayıt)` : ""}`,
            files: [attachment],
            allowedMentions: { parse: [] }
        });
    }
};
