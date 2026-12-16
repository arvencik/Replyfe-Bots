const Discord = require("discord.js");
const { Client, Message, EmbedBuilder, ChannelType, PermissionFlagsBits } = Discord;
const { genEmbed } = require("../../../../Global/Init/Embed");
const CategoryChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Category.Channels");
const TextChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Text.Channels");
const VoiceChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Voice.Channels");
module.exports = {
  Isim: "seskur",
  Komut: ["seskur"],
  Kullanim: "seskur <kanalID>",
  Aciklama: "Silinen ses kanalını yedeklerden geri kurar.",
  Kategori: "-",
  Extend: false,

  onRequest: async function (client, message, args) {
    const embed = new genEmbed()

    if (!args[0] || isNaN(args[0])) return message.reply("Lütfen Ses kanalı ID'si giriniz.")
    VoiceChannels.findOne({ channelID: args[0] }, async (err, data) => {
      if (!data) return;
      const newChannel = await message.guild.channels.create({
        name: data.name,
        type: ChannelType.GuildVoice,
        bitrate: data.bitrate || 64000,
        parent: data.parentID,
        position: data.position,
        userLimit: data.userLimit ? data.userLimit : 0
      }).catch(err => {
        console.error("Ses kanalı kurulurken hata:", err);
        return null;
      });

      if (!newChannel) return;

      await message.channel.send({ embeds: [embed.setDescription(`**${newChannel.name}** isimli ses kanalının, \`${tarihsel(Date.now())}\` tarihli ses kanalı kurulmaya başladı.`)] })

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