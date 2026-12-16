const { Client, Message, PermissionFlagsBits, MessageFlags } = require("discord.js");
const LOCAS = require("../../../../Global/Databases/Schemas/Plugins/Guild.Locas");
const GUILD_SETTINGS = require("../../../../Global/Databases/Schemas/Global.Guild.Settings");
const { genEmbed } = require("../../../../Global/Init/Embed");

module.exports = {
    Isim: "locasil",
    Komut: ["locasil", "locaiptal"],
    Kullanim: "locasil <@arven/ID>",
    Aciklama: "Bir kullanıcının locasını siler ve kanalı kapatır.",
    Kategori: "admin",
    /**
     * @param {Client} client
     * @param {Message} message
     * @param {Array<String>} args
     */
    onRequest: async function (client, message, args) {
        const guildSettings = await GUILD_SETTINGS.findOne({ guildID: message.guild.id });
        const _set = guildSettings?.Ayarlar || {};
        const isStaff = _set.staff?.includes(message.author.id) ||
            (global.sistem && global.sistem.owners && global.sistem.owners.includes(message.author.id));

        if (!isStaff) return message.reply({ content: "Bu komutu kullanmak için yetkiniz bulunmamaktadır." }).then(x => setTimeout(() => x.delete(), 5000));

        const target = message.mentions.members.first() || message.guild.members.cache.get(args[0]);
        if (!target) return message.reply({ content: "Lütfen locası silinecek geçerli bir üye belirtin." }).then(x => setTimeout(() => x.delete(), 5000));

        const locaData = await LOCAS.findOne({ _id: target.id, guildID: message.guild.id });
        if (!locaData) return message.reply({ content: "Bu kullanıcının sistemde kayıtlı bir locası bulunmamaktadır." }).then(x => setTimeout(() => x.delete(), 5000));

        const channel = message.guild.channels.cache.get(locaData.channelId);
        const channelName = channel ? channel.name : "Bilinmeyen Kanal";

        if (channel) {
            await channel.delete().catch(err => console.error("Loca kanalı silinirken hata oluştu:", err));
        }

        await LOCAS.findByIdAndDelete(target.id);

        message.reply({
            content: `${message.guild.emojiGöster(emojiler.Onay)} ${target} kullanıcısının **${channelName}** adlı locası başarıyla silindi ve veritabanından kaldırıldı.`
        });

        // Log
        const logChannel = message.guild.kanalBul("loca-log");
        if (logChannel) {
            logChannel.send({
                embeds: [new genEmbed()
                    .setAuthor({ name: message.author.tag, iconURL: message.author.displayAvatarURL({}) })
                    .setDescription(`Bir loca yetkili tarafından silindi.`)
                    .addFields(
                        { name: "Silen Yetkili", value: `${message.author} (${message.author.id})`, inline: true },
                        { name: "Loca Sahibi", value: `${target} (${target.id})`, inline: true },
                        { name: "Silinen Kanal", value: `${channelName}`, inline: true }
                    )
                    .setColor("Red")
                    .setTimestamp()
                ]
            });
        }
    }
};
