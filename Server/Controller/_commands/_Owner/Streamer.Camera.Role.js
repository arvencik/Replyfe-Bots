const { Client, Message, EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const GUILD_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');

module.exports = {
    Isim: "streamercamera",
    Komut: ["streamer", "kamera", "cam"],
    Kullanim: ".streamer <@arven/ID> | .kamera <@arven/ID> | .cam <@arven/ID>",
    Aciklama: "Streamer veya Cam rolü ver/al komutu",
    Kategori: "kurucu",
    Extend: true,

    /**
     * @param {Client} client 
     */
    onLoad: function (client) {
        // onLoad boş kalabilir
    },

    /**
     * @param {Client} client 
     * @param {Message} message 
     * @param {Array<String>} args 
     */
    onRequest: async function (client, message, args) {
        // Yetki kontrolü - Yönetici, kurucu veya yönetim rolleri
        const guildData = await GUILD_SETTINGS.findOne({ guildID: message.guild.id });
        const _set = guildData?.Ayarlar || {};

        const isAdmin = message.member.permissions.has(PermissionFlagsBits.Administrator);
        const hasKurucu = _set.kurucuRolleri && Array.isArray(_set.kurucuRolleri) && _set.kurucuRolleri.some(oku => message.member.roles.cache.has(oku));
        const hasAltYonetim = _set.altYönetimRolleri && Array.isArray(_set.altYönetimRolleri) && _set.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku));
        const hasYonetim = _set.yönetimRolleri && Array.isArray(_set.yönetimRolleri) && _set.yönetimRolleri.some(oku => message.member.roles.cache.has(oku));
        const hasUstYonetim = _set.üstYönetimRolleri && Array.isArray(_set.üstYönetimRolleri) && _set.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku));

        if (!isAdmin && !hasKurucu && !hasAltYonetim && !hasYonetim && !hasUstYonetim) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`Bu komutu kullanmak için yeterli yetkiye sahip değilsiniz! ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => setTimeout(() => msg.delete().catch(() => { }), 5000));
        }

        // Komut adını message content'ten al (prefix'i çıkar)
        const contentWithoutPrefix = message.content.replace(/^[^\w\s]+/, '').trim();
        const commandName = contentWithoutPrefix.split(' ')[0].toLowerCase();

        // Komut tipine göre rol belirleme
        let roleId;
        let roleName;

        if (commandName === 'streamer') {
            roleId = _set.streamerRolü;
            roleName = "Streamer";
        } else if (commandName === 'kamera' || commandName === 'cam') {
            roleId = _set.camrolü;
            roleName = "Cam";
        } else {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`Geçersiz komut! ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => setTimeout(() => msg.delete().catch(() => { }), 5000));
        }

        // Rol ayarlanmamışsa hata
        if (!roleId) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`${roleName} rolü ayarlanmamış! Lütfen yöneticilere bildirin. ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => setTimeout(() => msg.delete().catch(() => { }), 5000));
        }

        // Hedef kullanıcı kontrolü
        if (!args[0]) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`Lütfen bir kullanıcı belirtin! Örnek: \`${sistem.botSettings.Prefixs[0]}${commandName} @arven\` ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => setTimeout(() => msg.delete().catch(() => { }), 5000));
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
                }).then(msg => setTimeout(() => msg.delete().catch(() => { }), 5000));
            }
        }

        if (!targetMember) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`Kullanıcı bulunamadı! ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => setTimeout(() => msg.delete().catch(() => { }), 5000));
        }

        // Kendi kendine işlem yapma kontrolü
        if (targetMember.id === message.author.id) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`Kendi üzerinizde işlem yapamazsınız! ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => setTimeout(() => msg.delete().catch(() => { }), 5000));
        }

        // Rolü bul
        const role = message.guild.roles.cache.get(roleId);
        if (!role) {
            return message.reply({
                embeds: [
                    new genEmbed()
                        .setDescription(`${roleName} rolü bulunamadı! Lütfen .setup komutu ile ayarlarınızı kontrol edin. ${message.guild.emojiGöster(emojiler.Iptal)}`)
                        .setColor("Red")
                ]
            }).then(msg => setTimeout(() => msg.delete().catch(() => { }), 5000));
        }

        // Streamer Cezalı kontrolü (sadece streamer rolü için)
        if (commandName === 'streamer') {
            const streamerCezaliRoleId = _set.streamerCezalıRolü;
            if (streamerCezaliRoleId) {
                const streamerCezaliRole = message.guild.roles.cache.get(streamerCezaliRoleId);
                if (streamerCezaliRole && targetMember.roles.cache.has(streamerCezaliRole.id)) {
                    return message.reply({
                        embeds: [
                            new genEmbed()
                                .setDescription(`${targetMember} kullanıcısı **Streamer Cezalı** rolüne sahip olduğu için Streamer rolü verilemez! ${message.guild.emojiGöster(emojiler.Iptal)}`)
                                .setColor("Red")
                        ]
                    }).then(msg => setTimeout(() => msg.delete().catch(() => { }), 5000));
                }
            }
        }

        // Rol ver/al işlemi
        let action;
        if (targetMember.roles.cache.has(roleId)) {
            // Rolü al
            await targetMember.roles.remove(roleId);
            action = "alındı";

            // Rol al log kanalına mesaj gönder
            const rolAlLog = message.guild.channels.cache.find(ch => ch.name.includes("rol-al-log") || ch.name.includes("role-remove-log"));
            if (rolAlLog) {
                rolAlLog.send({
                    embeds: [
                        new genEmbed()
                            .setColor("Red")
                            .setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${message.member} tarafından ${targetMember} kullanıcısından ${role} rolü **alındı**!`)
                            .setTimestamp()
                    ]
                });
            }
        } else {
            // Rolü ver
            await targetMember.roles.add(roleId);
            action = "verildi";

            // Rol ver log kanalına mesaj gönder
            const rolVerLog = message.guild.channels.cache.find(ch => ch.name.includes("rol-ver-log") || ch.name.includes("role-add-log"));
            if (rolVerLog) {
                rolVerLog.send({
                    embeds: [
                        new genEmbed()
                            .setColor("Green")
                            .setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${message.member} tarafından ${targetMember} kullanıcısına ${role} rolü **verildi**!`)
                            .setTimestamp()
                    ]
                });
            }
        }

        // Başarı mesajı
        const embed = new genEmbed()
            .setColor(action === "verildi" ? "GREEN" : "ORANGE")
            .setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${targetMember} kullanıcısına ${role} rolü **${action}**!`)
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

