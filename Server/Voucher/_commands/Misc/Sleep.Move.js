const { Client, Message, EmbedBuilder, PermissionFlagsBits } = require("discord.js"); const { ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
    Isim: "sleep",
    Komut: ["sleep", "sleeptaşı", "sleep-taşı"],
    Kullanim: "sleep",
    Aciklama: "",
    Kategori: "yönetim",
    Extend: true,

    /**
    * @param {Client} client 
    */
    onLoad: function (client) {

    },

    /**
    * @param {Client} client 
    * @param {Message} msg 
    * @param {Array<String>} args 
    */

    onRequest: async function (client, message, args) {

        if (!ayarlar.staff.includes(message.member.id) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let voiceChannel = message.member.voice.channelId;
        if (!voiceChannel && !args[0]) return message.reply({ content: `${cevaplar.prefix} Ses kanalında olmadığın için işlem iptal edildi.`, allowedMentions: { parse: [] } }).then(x => {
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
            setTimeout(() => {
                x.delete()
            }, 7500);
        });
        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
            } catch (err) { }
        }
        if (uye) {
            if (!uye.voice.channel) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Belirtilen **${uye.user.tag}** isimli üye seste aktif olmadığından işlem iptal edildi.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 8500);
            });
            await uye.voice.setChannel(kanallar.sleepRoom)
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Başarıyla! ${uye} isimli üye ${message.guild.channels.cache.get(kanallar.sleepRoom)} kanalına taşındı!`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 8500);
            });
        } else {
            let uyeler = message.member.voice.channel.members.filter(x => x.voice.selfDeaf || x.voice.selfMute)
            if (uyeler.size <= 0) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Tag)} Bulunduğun odada kulaklığı veya mikrofonu kapalı üye bulunamadı.`, allowedMentions: { parse: [] } }).then(x => {
                message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
                setTimeout(() => {
                    x.delete()
                }, 8500);
            });

            Array.from(message.member.voice.channel.members.values()).filter(x => x.voice.selfDeaf || x.voice.selfMute).forEach((m, index) => {
                setTimeout(() => {
                    m.voice.setChannel(kanallar.sleepRoom);
                }, index * 1000);
            });
            message.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Bulunduğun ${message.member.voice.channel} adlı ses kanalında kulaklığı veya mikrofonu kapalı olan ${uyeler.size} üyeyi(leri) ${message.guild.channels.cache.get(kanallar.sleepRoom)} kanalına taşıdım.`, allowedMentions: { parse: [] } }).then(x => {
                setTimeout(() => {
                    x.delete()
                }, 8500);
            });
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
        }
    }
}