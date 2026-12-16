const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
module.exports = {
    Isim: "banner",
    Komut: ["arkaplan", "arkap", "banner"],
    Kullanim: "banner <@arven/ID>",
    Aciklama: "Belirtilen üyenin arka plan resmini büyültür.",
    Kategori: "diğer",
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
        let embed = new genEmbed()
        let victim = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
        if (!victim) {
            if (!args[0]) victim = message.member;
            else {
                try {
                    victim = await client.users.fetch(args[0]);
                } catch (error) {
                    return message.reply({ content: `${cevaplar.prefix} Belirtilen üye bulunamadı!`, allowedMentions: { parse: [] } })
                }
            }
        }

        let victimData = {
            id: victim.id,
            username: victim.user ? victim.user.username : victim.username,
            discriminator: victim.user ? victim.user.discriminator : victim.discriminator,
            avatar: victim.user ? victim.user.avatar : victim.avatar
        }

        try {
            // Discord.js v14'te REST API kullan
            const userData = await client.rest.get(`/users/${victimData.id}`)
            const bannerHash = userData.banner

            if (!bannerHash) return message.reply({ content: `${cevaplar.prefix} Belirtilen Üyenin Arkaplanı Bulunmadı!`, allowedMentions: { parse: [] } })

            const banner = `https://cdn.discordapp.com/banners/${victimData.id}/${bannerHash}${bannerHash.startsWith("a_") ? ".gif" : ".png"}?size=4096`

            let avatar = victim.user ? victim.user.displayAvatarURL({}) : `https://cdn.discordapp.com/avatars/${victimData.id}/${victimData.avatar}.png?size=2048`

            embed
                .setAuthor({ name: `${victimData.username}#${victimData.discriminator}`, iconURL: avatar })
                .setImage(banner)

            let urlButton = new ButtonBuilder()
                .setURL(banner)
                .setLabel(`Resim Adresi`)
                .setStyle(ButtonStyle.Link)

            let urlOptions = new ActionRowBuilder().addComponents(urlButton)

            let uye = message.guild.members.cache.get(victimData.id)
            if (uye && typeof uye._views === 'function') uye._views()

            message.reply({ embeds: [embed], components: [urlOptions], allowedMentions: { parse: [] } })
        } catch (error) {
            message.reply({ content: `${cevaplar.prefix} Bir hata oluştu: ${error.message}`, allowedMentions: { parse: [] } })
        }
    }
};