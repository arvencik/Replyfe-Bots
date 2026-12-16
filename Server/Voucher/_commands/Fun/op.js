const { Client, Message, EmbedBuilder } = require("discord.js");

let opCumleleri = [
    "yanağından tatlı bir öpücük kondurdu! 💋",
    "alnından sevgiyle öptü! 😘",
    "ellerinden nazikçe öptü! 💕",
    "yanağına minik bir öpücük bıraktı! 💗",
    "başından sevgiyle öptü! 🥰",
];

module.exports = {
    Isim: "öp",
    Komut: ["öp", "op", "kiss"],
    Kullanim: "öp <@arven>",
    Aciklama: "Etiketlediğin kişiyi öper.",
    Kategori: "fun",
    Extend: true,

    onLoad: function (client) {},

    onRequest: async function (client, message, args) {
        const target = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
        if (!target) return message.reply({ content: 'Lütfen bir kullanıcı etiketle!', allowedMentions: { parse: [] } });

        if (target.id === message.author.id) return message.reply({ content: 'Kendini öpemezsin! 😅', allowedMentions: { parse: [] } });

        const cumle = opCumleleri[Math.floor(Math.random() * opCumleleri.length)];

        const embed = new EmbedBuilder()
            .setDescription(`${message.author}, ${target} kullanıcısının ${cumle}`)
            .setColor("#FF69B4");

        message.channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    }
};
