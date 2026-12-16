const { Client, Message, EmbedBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
    Isim: "vip",
    Komut: ["vip", "vipver", "vipal"],
    Kullanim: "vip <@arven/ID>",
    Aciklama: "Belirtilen kullanıcıya VIP rolü verir veya alır.",
    Kategori: "kurucu",
    Extend: true,

    /**
     * @param {Client} client 
     */
    onLoad: function (client) {
        // Kullanım sayısını takip etmek için global değişken
        global.vipUsageCount = global.vipUsageCount || 0;
    },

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
                setTimeout(() => msg.delete().catch(() => { }), 5000);
            });
        }

        // VIP rolü kontrolü
        if (!roller.vipRolü) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`VIP rolü ayarlanmamış! Lütfen önce VIP rolünü ayarlayın. ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => {
                setTimeout(() => msg.delete().catch(() => { }), 5000);
            });
        }

        // Hedef kullanıcı kontrolü
        if (!args[0]) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`Lütfen bir kullanıcı belirtin! Örnek: \`${sistem.botSettings.Prefixs[0]}vip @arven\` ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => {
                setTimeout(() => msg.delete().catch(() => { }), 5000);
            });
        }

        // Hedef kullanıcıyı bul
        let targetMember = message.mentions.members.first();
        if (!targetMember) {
            try {
                targetMember = await message.guild.members.fetch(args[0]);
            } catch {
                return message.reply({
                    embeds: [
                        new genEmbed()
                            .setDescription(`Geçersiz kullanıcı! Lütfen geçerli bir kullanıcı belirtin. ${message.guild.emojiGöster(emojiler.Iptal)}`)
                            .setColor("Red")
                    ]
                }).then(msg => {
                    setTimeout(() => msg.delete().catch(() => { }), 5000);
                });
            }
        }

        if (!targetMember) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`Kullanıcı bulunamadı! ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => {
                setTimeout(() => msg.delete().catch(() => { }), 5000);
            });
        }

        // Kendi kendine işlem yapma kontrolü
        if (targetMember.id === message.author.id) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`Kendi üzerinizde işlem yapamazsınız! ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => {
                setTimeout(() => msg.delete().catch(() => { }), 5000);
            });
        }

        // VIP rolünü al
        const vipRole = message.guild.roles.cache.get(roller.vipRolü);
        if (!vipRole) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`VIP rolü bulunamadı! Lütfen .setup komutu ile ayarlarınızı kontrol edin. ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => {
                setTimeout(() => msg.delete().catch(() => { }), 5000);
            });
        }

        // VIP rolü ver/al
        let action;
        if (targetMember.roles.cache.has(roller.vipRolü)) {
            // VIP rolünü al
            await targetMember.roles.remove(roller.vipRolü);
            action = "alındı";

            // Rol al log kanalına mesaj gönder
            const rolAlLog = message.guild.channels.cache.find(ch => ch.name.includes("rol-al-log") || ch.name.includes("role-remove-log"));
            if (rolAlLog) {
                rolAlLog.send({
                    embeds: [
                        new genEmbed()
                            .setColor("Red")
                            .setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${message.member} tarafından ${targetMember} kullanıcısından ${vipRole} rolü **alındı**!`)
                            .setTimestamp()
                    ]
                });
            }
        } else {
            // VIP rolünü ver
            await targetMember.roles.add(roller.vipRolü);
            action = "verildi";

            // Rol ver log kanalına mesaj gönder
            const rolVerLog = message.guild.channels.cache.find(ch => ch.name.includes("rol-ver-log") || ch.name.includes("role-add-log"));
            if (rolVerLog) {
                rolVerLog.send({
                    embeds: [
                        new genEmbed()
                            .setColor("Green")
                            .setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${message.member} tarafından ${targetMember} kullanıcısına ${vipRole} rolü **verildi**!`)
                            .setTimestamp()
                    ]
                });
            }
        }

        // Başarı mesajı
        const embed = new genEmbed()
            .setColor(action === "verildi" ? "GREEN" : "ORANGE")
            .setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${targetMember} kullanıcısına ${vipRole} rolü **${action}**!`)
            .setTimestamp();

        const successMsg = await message.channel.send({
            embeds: [embed]
        });

        // Başarı mesajını 5 saniye sonra sil
        setTimeout(() => {
            successMsg.delete().catch(() => { });
        }, 5000);

        // Komut mesajını sil
        setTimeout(() => {
            message.delete().catch(() => { });
        }, 1000);
    }
};

