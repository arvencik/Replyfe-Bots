const { Client, Message, EmbedBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
    Isim: "slowmode",
    Komut: ["slowmode", "yavaşmod", "yavasmod"],
    Kullanim: "slowmode <saniye>",
    Aciklama: "Bulunduğunuz kanalın yavaş modunu (slowmode) ayarlar.",
    Kategori: "kurucu",
    Extend: true,
    /**
     * @param {Client} client 
     */
    onLoad: function (client) {},
    /**
     * @param {Client} client 
     * @param {Message} message 
     * @param {Array<String>} args 
     */
    onRequest: async function (client, message, args) {
        // Yetki kontrolü - sadece yönetici yetkisi ve kurucu rolleri
        if (!message.member.permissions.has(PermissionFlagsBits.Administrator) && 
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

        // Argüman kontrolü
        if (!args[0] || isNaN(args[0])) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`Lütfen bir saniye değeri belirtin! Örnek: \`${sistem.botSettings.Prefixs[0]}slowmode 1\` ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => {
                setTimeout(() => msg.delete().catch(() => {}), 5000);
            });
        }

        let seconds = parseInt(args[0]);
        if (seconds < 0 || seconds > 21600) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`Geçerli bir saniye değeri girin! (0-21600) ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => {
                setTimeout(() => msg.delete().catch(() => {}), 5000);
            });
        }

        try {
            await message.channel.setRateLimitPerUser(seconds, `${message.author.tag} tarafından ayarlandı.`);
            const embed = new genEmbed()
                .setColor("Green")
                .setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Kanalın yavaş modu başarıyla **${seconds} saniye** olarak ayarlandı!`)
                .setTimestamp();
            const successMsg = await message.channel.send({ embeds: [embed] });
            setTimeout(() => { successMsg.delete().catch(() => {}); }, 5000);
            setTimeout(() => { message.delete().catch(() => {}); }, 1000);
        } catch (err) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`Bir hata oluştu: ${err.message}`)
                        .setColor("Red")
                ]
            });
        }
    }
};
