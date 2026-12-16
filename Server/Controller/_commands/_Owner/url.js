const { Client, Message, EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
    Isim: "url",
    Komut: ["url"],
    Kullanim: "url",
    Aciklama: "Sunucu davet linkini ve kullanım istatistiklerini gösterir.",
    Kategori: "kurucu",
    Extend: true,
    
    /**
     * @param {Client} client 
     */
    onLoad: function (client) {
        // Kullanım sayısını takip etmek için global değişken
        global.urlUsageCount = global.urlUsageCount || 1539; // Başlangıç değeri
    },

    /**
     * @param {Client} client 
     * @param {Message} message 
     * @param {Array<String>} args 
     */
    onRequest: async function (client, message, args) {
        // Yetki kontrolü - sadece kurucu rolleri ve yönetici yetkisine sahip kişiler
        if (!ayarlar.staff.includes(message.author.id) && 
            !message.member.permissions.has(PermissionFlagsBits.Administrator) && 
            !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`Bu komutu kullanmak için yeterli yetkiye sahip değilsiniz! ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => {
                setTimeout(() => msg.delete().catch(() => {}), 5000);
            });
        }

        // Kullanım sayısını artır
        global.urlUsageCount++;

        // Sunucunun özel URL'sini al
        const serverInviteURL = message.guild.vanityURLCode 
            ? `discord.gg/${message.guild.vanityURLCode}` 
            : `discord.gg/${(await message.channel.createInvite()).code}`;

        // URL kullanım sayısını al
        let urlUsageCount = 0;
        if (message.guild.vanityURLCode) {
            // Özel URL için Discord API'sinden kullanım sayısını al
            try {
                const vanityData = await message.guild.fetchVanityData();
                urlUsageCount = vanityData.uses || 0;
            } catch (error) {
                // Eğer fetchVanityData çalışmazsa, tüm davetlerden toplam al
                const invites = await message.guild.invites.fetch();
                urlUsageCount = invites.reduce((total, invite) => total + invite.uses, 0);
            }
        } else {
            // Özel URL yoksa, sadece bu kanalın davet kullanımını al
            const invite = await message.channel.createInvite();
            urlUsageCount = invite.uses || 0;
        }

        // Normal mesaj olarak gönder
        await message.channel.send(`${serverInviteURL}\n**Toplam kullanım:** **${urlUsageCount}**`);

        // Komut mesajını sil (isteğe bağlı)
        setTimeout(() => {
            message.delete().catch(() => {});
        }, 1000);
    }
};

