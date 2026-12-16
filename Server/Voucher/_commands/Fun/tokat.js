const { Client, Message, EmbedBuilder } = require("discord.js");

module.exports = {
    Isim: "tokat",
    Komut: ["tokat", "slap"],
    Kullanim: "tokat <@arven>",
    Aciklama: "Etiketlediğin kişiye tokat atar.",
    Kategori: "fun",
    Extend: true,

    onLoad: function (client) {},

    onRequest: async function (client, message, args) {
        const target = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
        if (!target) return message.reply({ content: 'Lütfen bir kullanıcı etiketle!', allowedMentions: { parse: [] } });

        if (target.id === message.author.id) return message.reply({ content: 'Kendine tokat atamazsın! 😅', allowedMentions: { parse: [] } });

        const embed = new EmbedBuilder()
            .setDescription(`${message.author}, ${target} kullanıcısına çok sert bir tokat attı! Şaaak! 👋💥`)
            .setColor("#FF0000");

        message.channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    }
};
