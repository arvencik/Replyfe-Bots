const { Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const Unleash = require('../../../../Global/Databases/Schemas/Plugins/Guıild.Remove.Staffs');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require("../../../../Global/Init/Embed");
module.exports = {
    Isim: "sonyetki",
    Komut: ["son-yetkisi", "sonrolleri", "sonroller", "yetkibırakan"],
    Kullanim: "yetkibırakan <@arven/ID>",
    Aciklama: "Belirlenen üyeyi yetkiye davet etmek için istek gönderirsin.",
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
        if (!roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let uye = message.mentions.members.first();
        if (!uye && args[0]) {
            try {
                uye = await message.guild.members.fetch(args[0]).catch(() => null);
            } catch (err) { }
        }
        if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.author.id === uye.id) return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        let data = await Unleash.findOne({ _id: uye.id })
        if (!data) return message.reply({ content: cevaplar.data, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        message.channel.send({
            embeds: [new genEmbed().setFooter({ text: "bu görüntüleme ektedir." }).setTimestamp().setDescription(`:tada: ${uye} isimli eski yetkili üyenin eski rolleri aşağıda belirtilmiştir.\n
\` ••❯ \` **Rolleri Şunlardır**:\n${data ? data.unleashRoles.map(x => `\` • \` ${message.guild.roles.cache.get(x)} (\`${x}\`)`).join("\n") : `${message.guild.emojiGöster(emojiler.Onay)} Veritabanına bir rol veya bir veri bulunamadı!`}`)], allowedMentions: { parse: [] }
        })

    }
};