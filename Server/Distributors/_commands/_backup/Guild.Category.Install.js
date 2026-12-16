const Discord = require("discord.js");
const { Client, Message, EmbedBuilder, ChannelType, PermissionFlagsBits } = Discord;
const { genEmbed } = require("../../../../Global/Init/Embed");
const CategoryChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Category.Channels");
const TextChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Text.Channels");
const VoiceChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Voice.Channels");

module.exports = {
  Isim: "kategorikur",
  Komut: ["kategorikur"],
  Kullanim: "kategorikur <kategoriID>",
  Aciklama: "Silinen kategoriyi ve alt kanallarını yedeklerden geri kurar.",
  Kategori: "-",
  Extend: false,

  onRequest: async function (client, message, args) {
    const embed = new genEmbed()

    if (!args[0] || isNaN(args[0])) return;
    CategoryChannels.findOne({ channelID: args[0] }, async (err, data) => {
      if (!data) return;

      const newChannel = await message.guild.channels.create({
        name: data.name,
        type: ChannelType.GuildCategory,
        position: data.position,
      }).catch(err => {
        console.error("Kategori kurulurken hata:", err);
        return null;
      });

      if (!newChannel) return;

      await message.channel.send({ embeds: [embed.setDescription(`**${newChannel.name}** isimli kategorinin, \`${tarihsel(Date.now())}\` tarihli kategori yedeği kurulmaya başladı.`)] })

      // İzinleri geri yükle
      const newOverwrite = [];
      for (let index = 0; index < data.overwrites.length; index++) {
        const veri = data.overwrites[index];
        newOverwrite.push({
          id: veri.id,
          allow: BigInt(veri.allow || 0),
          deny: BigInt(veri.deny || 0)
        });
      }
      await newChannel.permissionOverwrites.set(newOverwrite).catch(err => { });

      // Alt kanalları yeni kategoriye bağla
      const textChannels = await TextChannels.find({ parentID: args[0] });
      for (const c of textChannels) {
        const textChannel = message.guild.channels.cache.get(c.channelID);
        if (textChannel) await textChannel.setParent(newChannel, { lockPermissions: false }).catch(err => { });
        await TextChannels.updateOne({ channelID: c.channelID }, { parentID: newChannel.id }).catch(err => { });
      }

      const voiceChannels = await VoiceChannels.find({ parentID: args[0] });
      for (const c of voiceChannels) {
        const voiceChannel = message.guild.channels.cache.get(c.channelID);
        if (voiceChannel) await voiceChannel.setParent(newChannel, { lockPermissions: false }).catch(err => { });
        await VoiceChannels.updateOne({ channelID: c.channelID }, { parentID: newChannel.id }).catch(err => { });
      }

      await client.queryManage(args[0], newChannel.id).catch(err => { })
      data.channelID = newChannel.id
      data.save().catch(err => { })
    });
  }
};