const { MessageFlags } = require("discord.js");
const { Client, Message, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, EmbedBuilder, ComponentType, AttachmentBuilder } = require("discord.js");
const path = require('path');
const fs = require('fs');

module.exports = {
    Isim: "yoket",
    Komut: ["yoket", "yoket"],
    Kullanim: "yoket <@arven>",
    Aciklama: "Bir kullanıcıyı yok eder (Thor gif'i ile eğlenceli bir komut).",
    Kategori: "fun",
    Extend: true,
    
    onRequest: async function (client, message, args) {
        // Hedef kullanıcıyı belirle
        const target = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
        if (!target) {
            return message.reply(`${message.guild.emojiGöster(emojiler.Iptal) || '❌'} Lütfen geçerli bir kullanıcı etiketleyin veya ID girin!`);
        }

        // Kendisini yok etmeye çalışıyorsa
        if (target.id === message.author.id) {
            return message.reply(`${message.guild.emojiGöster(emojiler.Iptal) || '❌'} Kendini yok edemezsin dostum! ${message.guild.emojiGöster(emojiler.Iptal) || '😄'}`);
        }

        // Bot'u yok etmeye çalışıyorsa
        if (target.user.bot) {
            return message.reply(`${message.guild.emojiGöster(emojiler.Iptal) || '❌'} Botları yok edemezsin! ${message.guild.emojiGöster(emojiler.Iptal) || '🤖'}`);
        }

        const row = new ActionRowBuilder()
            .addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('yoketselect')
                    .setPlaceholder('Yok Etme Yöntemini Seç!')
                    .addOptions([
                        { 
                            label: "Thor ile Yok Et!",
                            value: "thor",
                            description: "Thor'un gücüyle yok et!",  
                        },
                        { 
                            label: "Amını Patlat!",
                            value: "patlat",
                            description: "Patlatıcı güçle yok et!",
                        },
                        { 
                            label: "Kapat",
                            description: "Menüyü kapatır.",
                            value: "closeMenu",
                        }
                    ])
            );

        const kylcokz = new EmbedBuilder()
            .setDescription(`${message.author} ${target}'i yok etmek istiyor! ${message.guild.emojiGöster(emojiler.Iptal) || '⚡'}
            
            Aşağıdaki menüden istediğiniz yok etme yöntemini seçebilirsiniz.`)
            .setAuthor({ name: message.guild.name, iconURL: message.guild.iconURL({}) })
            .setThumbnail(message.guild.iconURL({ size: 2048 }))
            .setColor("Gold");

        let msg = await message.channel.send({ embeds: [kylcokz], components: [row] });

        const filter = i => i.user.id == message.author.id;
        const collector = msg.createMessageComponentCollector({ filter, componentType: ComponentType.StringSelect, max: 1, time: 20000 });

        collector.on("collect", async (interaction) => {
            if (interaction.values[0] == "thor") {
                const thorGifPath = path.resolve(__dirname, '../../Assets/img/thor.gif');
                if (!fs.existsSync(thorGifPath)) {
                    return interaction.update({ 
                        embeds: [new EmbedBuilder().setDescription(`${message.guild.emojiGöster(emojiler.Iptal) || '❌'} GIF dosyası bulunamadı!`).setColor("Red")], 
                        components: [] 
                    });
                }
                
                const thorAttachment = new AttachmentBuilder(thorGifPath, { name: 'thor.gif' });
                const thor = new EmbedBuilder()
                    .setDescription(`${message.author} ${target}'i Thor'un gücüyle yok etti! ${message.guild.emojiGöster(emojiler.Onay) || '⚡'}`)
                    .setImage(`attachment://thor.gif`)
                    .setColor("Gold");
                interaction.update({ embeds: [thor], files: [thorAttachment], components: [] });
                
            } else if (interaction.values[0] == "patlat") {
                const patlatGifPath = path.resolve(__dirname, '../../Assets/img/patlat.gif');
                if (!fs.existsSync(patlatGifPath)) {
                    return interaction.update({ 
                        embeds: [new EmbedBuilder().setDescription(`${message.guild.emojiGöster(emojiler.Iptal) || '❌'} GIF dosyası bulunamadı!`).setColor("Red")], 
                        components: [] 
                    });
                }
                
                const patlatAttachment = new AttachmentBuilder(patlatGifPath, { name: 'patlat.gif' });
                const patlat = new EmbedBuilder()
                    .setDescription(`${message.author} ${target}'i patlattı! ${message.guild.emojiGöster(emojiler.Onay) || '💥'} BOOM!`)
                    .setImage(`attachment://patlat.gif`)
                    .setColor("Red");
                interaction.update({ embeds: [patlat], files: [patlatAttachment], components: [] });
                
            } else if (interaction.values[0] == "closeMenu") {
                interaction.update({ content: `${message.guild.emojiGöster(emojiler.Iptal) || '❌'} Menü kapatıldı.`, components: [], embeds: [], flags: MessageFlags.Ephemeral });
            }
        });

        collector.on('end', collected => {
            if (collected.size === 0) {
                msg.edit({ components: [], embeds: [new EmbedBuilder().setDescription(`${message.guild.emojiGöster(emojiler.Iptal) || '❌'} Süre doldu!`).setColor("Red")] }).catch(() => {});
            }
        });
    }
};
