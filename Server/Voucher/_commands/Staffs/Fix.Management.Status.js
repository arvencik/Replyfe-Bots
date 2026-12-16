const { Client, Message } = require("discord.js");
const Upstaffs = require('../../../../Global/Databases/Schemas/Plugins/Client.Users.Staffs');
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
    Isim: "yönetim-düzelt",
    Komut: ["yönetim-düzelt", "yd"],
    Kullanim: "yönetim-düzelt",
    Aciklama: "Tüm kullanıcıların yönetim statüsünü üst yönetim rollerine göre düzeltir",
    Kategori: "yönetim",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {

    },

    /**
    * @param {Client} client 
    * @param {Message} message 
    * @param {Array<String>} args 
    */

    onRequest: async function (client, message, args) {
        // Sadece bot sahibi kullanabilir
        const botOwners = [
            message.guild?.ownerId,
            ...(global.sistem?.OWNERS || []),
            "485837416670953484"
        ].filter(Boolean);

        // Debug için log
        console.log(`[YD] Kullanıcı ID: ${message.author.id}`);
        console.log(`[YD] Bot Sahipleri:`, botOwners);
        console.log(`[YD] Yetkili mi?`, botOwners.includes(message.author.id));

        if (!botOwners.includes(message.author.id)) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu sadece bot sahibi kullanabilir.`, allowedMentions: { parse: [] } }).then(msg => {
                setTimeout(() => {
                    msg.delete().catch(() => { });
                    message.delete().catch(() => { });
                }, 5000);
            });
        }

        const embed = new genEmbed()
            .setTitle("🔄 Yönetim Statüsü Düzeltme İşlemi")
            .setDescription("Tüm kullanıcıların yönetim statüleri kontrol ediliyor...")
            .setColor("#FFA500");

        const loadingMsg = await message.reply({ embeds: [embed], allowedMentions: { parse: [] } });

        try {
            // Tüm staff kayıtlarını getir
            const allStaffs = await Upstaffs.find({});
            let updatedCount = 0;
            let managementCount = 0;
            let normalStaffCount = 0;

            for (const staff of allStaffs) {
                try {
                    // Kullanıcıyı sunucuda bul
                    const member = message.guild.members.cache.get(staff._id);
                    if (!member) continue;

                    // Herkes normal yetkili olarak işaretlenir (puanla yükselme için)
                    const currentManagement = staff.Yönetim;

                    if (currentManagement !== false) {
                        // Yönetim statüsünü false yap
                        await Upstaffs.updateOne(
                            { _id: staff._id },
                            { $set: { "Yönetim": false } }
                        );
                        updatedCount++;
                    }

                    normalStaffCount++;

                } catch (error) {
                    console.error(`Error updating staff ${staff._id}:`, error);
                }
            }

            // Sonuç embed'i
            const resultEmbed = new genEmbed()
                .setTitle("✅ Yönetim Statüsü Düzeltme Tamamlandı")
                .setDescription(`
**${appEmoji("Chart") || "📊"} İşlem Özeti:**
• **Toplam Kontrol Edilen:** ${allStaffs.length} kullanıcı
• **Güncellenen:** ${updatedCount} kullanıcı
• **Normal Yetkili:** ${normalStaffCount} kullanıcı

**🎯 Sonuç:** Artık herkes normal yetkili olarak işaretlendi. Puanla yükselme sistemi aktif!
            `)
                .setColor("#00FF00")
                .setFooter({ text: "Bu işlem veritabanında kalıcı olarak kayıtlıdır." });

            await loadingMsg.edit({ embeds: [resultEmbed], allowedMentions: { parse: [] } });

        } catch (error) {
            console.error("Yönetim statüsü düzeltme hatası:", error);

            const errorEmbed = new genEmbed()
                .setTitle("❌ Hata Oluştu")
                .setDescription("Yönetim statüsü düzeltme işleminde bir hata oluştu.")
                .setColor("#FF0000");

            await loadingMsg.edit({ embeds: [errorEmbed], allowedMentions: { parse: [] } });
        }
    }
}
