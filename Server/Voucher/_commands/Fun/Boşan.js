const { MessageFlags } = require("discord.js");
const { Client, Message, EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require("discord.js"); const { ChannelType } = require("discord.js");
const Marriage = require('../../../../Global/Databases/Schemas/Others/Marriage');
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
    Isim: "boşan",
    Komut: ["boşan", "divorce", "ayril"],
    Kullanim: "boşan",
    Aciklama: "Evliliğinizi sonlandırmak için kullanılır.",
    Kategori: "fun",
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
        if (!message.channel.name.includes("ship")) return message.reply({ content: `${cevaplar.prefix} Sadece ${message.guild.channels.cache.filter(x => x.name.includes("ship")).map(x => x).join(", ")} kanallarında kullanabilirsiniz.`, allowedMentions: { parse: [] } }).then(x => {
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
            setTimeout(() => { x.delete() }, 5000)
        });

        // Evlenme durumunu kontrol et
        const marriage = await Marriage.findOne({
            $or: [
                { userID: message.author.id },
                { partnerID: message.author.id }
            ],
            guildID: message.guild.id
        });

        if (!marriage) {
            return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Evli değilsiniz!`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));
        }

        const partnerId = marriage.userID === message.author.id ? marriage.partnerID : marriage.userID;
        const partner = message.guild.members.cache.get(partnerId);

        // Onay mesajı
        let embed = new genEmbed()
            .setTitle("💔 Boşanma")
            .setDescription(`${message.member} ${partner ? partner.displayName : "eşi"} ile boşanmak istiyor!`)
            .addFields({ name: "Evlenme Tarihi", value: `<t:${Math.floor(marriage.marriedAt.getTime() / 1000)}:F>`, inline: true })
            .addFields({ name: "Onay", value: "Aşağıdaki butona tıklayarak boşanmayı onaylayın", inline: false })
            .setColor("Red")
            .setTimestamp();

        let row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel("Boşanmayı Onayla")
                .setEmoji(appEmoji("Broken") || "💔")
                .setCustomId(`bosan_onay_${message.author.id}`)
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
                .setLabel("İptal")
                .setEmoji(appEmoji("wortex_Iptal") || "❌")
                .setCustomId(`bosan_iptal_${message.author.id}`)
                .setStyle(ButtonStyle.Secondary)
        );

        message.reply({ embeds: [embed], components: [row], allowedMentions: { parse: [] } }).then(async (msg) => {
            const filter = (i) => i.user.id === message.author.id;
            const collector = msg.createMessageComponentCollector({ filter, max: 1, time: 60000 });

            collector.on('collect', async (i) => {
                if (i.customId.startsWith('bosan_onay_')) {
                    // Tekrar kontrol
                    const checkMarriage = await Marriage.findOne({
                        $or: [
                            { userID: message.author.id },
                            { partnerID: message.author.id }
                        ],
                        guildID: message.guild.id
                    });

                    if (!checkMarriage) {
                        return i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Evlilik kaydı bulunamadı!`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
                    }

                    // Evliliği sil
                    await Marriage.deleteOne({ _id: checkMarriage._id });

                    let successEmbed = new genEmbed()
                        .setTitle("💔 Boşanma")
                        .setDescription(`${message.member} ${partner ? partner.displayName : "eşi"} ile boşandı.`)
                        .addFields({ name: "Evlilik Süresi", value: `${Math.floor((Date.now() - checkMarriage.marriedAt.getTime()) / (1000 * 60 * 60 * 24))} gün`, inline: true })
                        .setColor("Grey")
                        .setTimestamp();

                    msg.edit({ embeds: [successEmbed], components: [], allowedMentions: { parse: [] } });
                    i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Boşanma işlemi tamamlandı.`, allowedMentions: { parse: [] } });

                    // Eşe bildirim gönder
                    if (partner) {
                        try {
                            await partner.send({
                                embeds: [new genEmbed()
                                    .setTitle("💔 Boşanma")
                                    .setDescription(`${message.member.displayName} sizinle boşandı.`)
                                    .setColor("Grey")
                                    .setTimestamp()
                                ], allowedMentions: { parse: [] }
                            });
                        } catch (err) {
                            // DM kapalı olabilir
                        }
                    }
                } else if (i.customId.startsWith('bosan_iptal_')) {
                    msg.edit({ embeds: [embed.setDescription("Boşanma işlemi iptal edildi.").setColor("Green")], components: [], allowedMentions: { parse: [] } });
                    i.reply({ content: `${message.guild.emojiGöster(emojiler.Onay)} Boşanma işlemi iptal edildi.`, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
                }
            });

            collector.on('end', (collected) => {
                if (collected.size === 0) {
                    msg.edit({ embeds: [embed.setDescription("Boşanma işlemi zaman aşımına uğradı.").setColor("Grey")], components: [], allowedMentions: { parse: [] } });
                }
            });
        });
    }
};

