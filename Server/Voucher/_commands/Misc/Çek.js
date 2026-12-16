const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require("discord.js"); const { ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
module.exports = {
    Isim: "çek",
    Komut: ["çek", "izinliçek", "cek", "izinlicek"],
    Kullanim: "izinliçek Arven ",
    Aciklama: "Belirlenen üyeye izin ile yanına gider.",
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
        const member = message.mentions.members.first() || message.guild.members.cache.get(args[0])
        const uye = message.mentions.members.first() || message.guild.members.cache.get(args[0])
        if (!message.member.voice.channel) return message.reply({ content: `${cevaplar.prefix} Bir ses kanalında olman lazım.`, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete() }, 7500) });
        if (!member) return message.reply({ content: `${cevaplar.prefix} Bir üye belirtmelisin.`, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete() }, 7500) });
        if (message.member.id === member.id) return message.reply({ content: `${cevaplar.prefix} Kendinin çekemezsin!`, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete() }, 7500) });
        if (message.member.voice.channel === member.voice.channel) return message.reply({ content: `${cevaplar.prefix} Belirttiğin üyeyle aynı kanaldasın!`, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete() }, 7500) });
        if (!member.voice.channel) return message.reply({ content: `${cevaplar.prefix} Belirtilen üye herhangi bir ses kanalında değil!`, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete() }, 7500) });
        if (member.user.bot) return message.reply({ content: cevaplar.bot, allowedMentions: { parse: [] } }).then(x => { setTimeout(() => { x.delete() }, 7500) });
        const isAdmin = message.member.permissions.has(PermissionFlagsBits.Administrator);
        const isÜstYönetim = roller.üstYönetimRolleri && roller.üstYönetimRolleri.some(r => message.member.roles.cache.has(r));
        if (isAdmin || isÜstYönetim) {
            await uye.voice.setChannel(message.member.voice.channel.id).catch(err => { });
            message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
            return message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${message.member} isimli yetkili ${member} isimli üyeyi \`${message.member.voice.channel.name}\` isimli odaya çekti!`)], allowedMentions: { parse: [] } }).then(x => setTimeout(() => {
                x.delete().catch(err => { })
            }, 7500))
        }
        // Emoji helper fonksiyonu
        const getEmojiForButton = (emojiValue) => {
            if (!emojiValue) return null;
            const emoji = message.guild.emojiGöster(emojiValue);
            if (!emoji) return null;
            if (typeof emoji === 'string') {
                const match = emoji.match(/:(\d+)>/);
                if (match) return { id: match[1] };
                if (/^\d+$/.test(emoji)) return { id: emoji };
                return emoji;
            }
            if (typeof emoji === 'object' && emoji.id) return { id: emoji.id };
            if (typeof emoji === 'object' && emoji.name) return { name: emoji.name };
            return null;
        };

        const onayEmoji = getEmojiForButton(emojiler.Onay);
        const iptalEmoji = getEmojiForButton(emojiler.Iptal);

        const kabuletButton = new ButtonBuilder()
            .setCustomId("kabulet")
            .setLabel("Kabul Et")
            .setStyle(ButtonStyle.Secondary);
        if (onayEmoji) kabuletButton.setEmoji(onayEmoji);

        const reddetButton = new ButtonBuilder()
            .setCustomId("reddet")
            .setLabel("Reddet")
            .setStyle(ButtonStyle.Danger);
        if (iptalEmoji) reddetButton.setEmoji(iptalEmoji);

        let Row = new ActionRowBuilder().addComponents(kabuletButton, reddetButton)
        message.channel.send({ content: `${uye.toString()}`, embeds: [embed.setDescription(`${member}, ${message.author} adlı üye \`${message.member.voice.channel.name}\` odasına seni çekmek istiyor.\nKabul ediyor musun?`)], components: [Row], allowedMentions: { parse: [] } }).then(async (msg) => {
            var filter = (i) => i.user.id == uye.id
            let collector = msg.createMessageComponentCollector({ filter: filter, time: 60000 })
            collector.on('collect', async (i) => {
                if (i.customId == "kabulet") {
                    await i.deferUpdate().catch(err => { })

                    await msg.edit({ content: `${message.member.toString()}`, embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${uye}, isimli üye senin odaya çekme isteğini kabul etti.`)], components: [], allowedMentions: { parse: [] } }).catch(err => { })
                    await uye.voice.setChannel(message.member.voice.channel.id).catch(err => { });
                    message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                    msg.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
                    setTimeout(() => {
                        msg.delete().catch(err => { })
                    }, 12000);
                }
                if (i.customId == "reddet") {
                    await i.deferUpdate().catch(err => { })

                    await msg.edit({ content: `${message.member.toString()}`, embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} ${uye}, isimli üye senin odaya çekme isteğini reddetti!`)], components: [], allowedMentions: { parse: [] } }).catch(err => { })
                    message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { })
                    msg.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { })
                    setTimeout(() => {
                        msg.delete().catch(err => { })
                    }, 12000);
                }
            })
            collector.on('end', async (collected, reason) => {
                if (reason === "time") {
                    let RowTwo = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId("kabulet")
                            .setLabel("Zaman Aşımı!")
                            .setStyle(ButtonStyle.Secondary)
                            .setDisabled(true),
                    )
                    await msg.edit({ content: `${message.member.toString()}`, embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} ${message.author}, ${uye} isimli üye tepki vermediğinden dolayı işlem iptal edildi.`)], components: [RowTwo], allowedMentions: { parse: [] } }).catch(err => { })
                    msg.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { })
                    setTimeout(() => {
                        msg.delete().catch(err => { })
                    }, 12000);
                }
            })
        })
    }
};