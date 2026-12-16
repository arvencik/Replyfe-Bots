const Discord = require("discord.js");
const { Client, Message, EmbedBuilder, ChannelType, PermissionFlagsBits } = Discord;
const { genEmbed } = require("../../../../Global/Init/Embed");
const CategoryChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Category.Channels");
const TextChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Text.Channels");
const VoiceChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Voice.Channels");
module.exports = {
  Isim: "metinkur",
  Komut: ["metinkur"],
  Kullanim: "kategorikur Arven ",
  Aciklama: "Sunucudaki üyeler içerisinde tagı olmayanları kayıtsıza at.",
  Kategori: "-",
  Extend: false,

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
    const embed = new genEmbed()

    if (!args[0] || isNaN(args[0])) return message.reply("Lütfen Metin kanalı ID'si giriniz.")
    TextChannels.findOne({ channelID: args[0] }, async (err, data) => {
      if (!data) return;
      const newChannel = await message.guild.channels.create({
        name: data.name,
        type: ChannelType.GuildText,
        nsfw: data.nsfw,
        parent: data.parentID,
        position: data.position,
        rateLimitPerUser: data.rateLimit,
      }).catch(err => {
        console.error("Metin kanalı kurulurken hata:", err);
        return null;
      });

      if (!newChannel) return;

      await message.channel.send({ embeds: [embed.setDescription(`**${newChannel.name}** isimli metin kanalının, \`${tarihsel(Date.now())}\` tarihli metin kanalı kurulmaya başladı.`)] })

      const newOverwrite = [];
      for (let index = 0; index < data.overwrites.length; index++) {
        const veri = data.overwrites[index];
        newOverwrite.push({
          id: veri.id,
          allow: BigInt(veri.allow || 0),
          deny: BigInt(veri.deny || 0)
        });
      }

      await newChannel.permissionOverwrites.set(newOverwrite).catch(err => console.error("Kanal izinleri setlenirken hata:", err));

      if (data.parentID && message.guild.channels.cache.get(data.parentID)) {
        await newChannel.setParent(data.parentID).catch(err => { });
      }
      await client.queryManage(args[0], newChannel.id).catch(err => { })
      data.channelID = newChannel.id
      data.save().catch(err => { })
    });
  }
};