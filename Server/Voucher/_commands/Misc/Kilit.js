const { Client, Message, EmbedBuilder, Guild, PermissionFlagsBits } = require("discord.js"); const { ChannelType } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const mongoose = require("mongoose");

// MongoDB Schema
const ChannelLock = mongoose.models.ChannelLock || mongoose.model('ChannelLock', new mongoose.Schema({
  _id: String,
  guildID: String,
  channelID: String,
  lockedPermissions: {
    type: Array,
    default: []
  },
  lockedAt: {
    type: Date,
    default: Date.now
  }
}), 'ChannelLocks');

module.exports = {
  Isim: "kilit",
  Komut: ["chatkilit", "kitle"],
  Kullanim: "kilit Arven ",
  Aciklama: "Komutun kullanıldığı metin kanalına yazmayı engeller. Tekrar yazılırsa eski haline döner.",
  Kategori: "yönetim",
  Extend: true,

  /**
   * @param {Client} client 
   */
  onLoad: async function (client) {
    try {
      // MongoDB'deki tüm kilit kayıtlarını al
      const locks = await ChannelLock.find({});

      for (const lock of locks) {
        try {
          const guild = client.guilds.cache.get(lock.guildID);
          if (!guild) {
            await ChannelLock.findByIdAndDelete(lock._id);
            continue;
          }

          const channel = guild.channels.cache.get(lock.channelID);
          if (!channel) {
            await ChannelLock.findByIdAndDelete(lock._id);
            continue;
          }

          // Kayıtlı izinleri geri yükle
          const permsToLock = [
            "SendMessages",
            "AddReactions",
            "CreatePublicThreads",
            "CreatePrivateThreads",
            "SendMessagesInThreads",
            "UseExternalEmojis",
            "UseExternalStickers",
            "UseApplicationCommands"
          ];

          for (const overwrite of lock.lockedPermissions) {
            if (overwrite.permissions.SendMessages === false) {
              const current = channel.permissionOverwrites.cache.get(overwrite.id);
              const lockObj = {};
              permsToLock.forEach(perm => lockObj[perm] = false);

              // Herhangi bir izin açık kalmışsa tekrar kilitle
              let needsUpdate = !current;
              if (current) {
                for (const perm of permsToLock) {
                  if (!current.deny.has(PermissionFlagsBits[perm])) {
                    needsUpdate = true;
                    break;
                  }
                }
              }

              if (needsUpdate) {
                await channel.permissionOverwrites.edit(overwrite.id, lockObj);
              }
            }
          }
        } catch (err) {
          // Kilit yükleme hatası
        }
      }
    } catch (err) {
      // MongoDB kilit yükleme hatası
    }
  },
  /**
   * @param {Client} client 
   * @param {Message} message 
   * @param {Array<String>} args 
   * @param {Guild} guild
   */
  onRequest: async function (client, message, args, guild) {
    let embed = new genEmbed()
    if (!roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    }

    const channelId = message.channel.id;
    const guildId = message.guild.id;
    const lockId = `${guildId}_${channelId}`;

    try {
      // MongoDB'de kayıtlı kilit var mı kontrol et
      const existingLock = await ChannelLock.findById(lockId);

      if (existingLock) {
        // Kanal zaten kilitli, eski haline döndür
        const savedPermissions = existingLock.lockedPermissions;

        // Tüm izinleri geri yükle
        for (const overwrite of savedPermissions) {
          await message.channel.permissionOverwrites.edit(overwrite.id, overwrite.permissions);
        }

        // MongoDB'den sil
        await ChannelLock.findByIdAndDelete(lockId);

        await message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} \`#${message.channel.name}\` kanalına yazma izni açıldı.`)], allowedMentions: { parse: [] } });
      } else {
        const permissionOverwrites = [];
        const rolesToLock = new Set();

        // everyone rolü
        rolesToLock.add(message.guild.roles.everyone.id);

        // Kadın ve Erkek rolleri
        if (Array.isArray(roller.erkekRolleri)) roller.erkekRolleri.forEach(id => rolesToLock.add(id));
        if (Array.isArray(roller.kadınRolleri)) roller.kadınRolleri.forEach(id => rolesToLock.add(id));

        const permsToLock = [
          "SendMessages",
          "AddReactions",
          "CreatePublicThreads",
          "CreatePrivateThreads",
          "SendMessagesInThreads",
          "UseExternalEmojis",
          "UseExternalStickers",
          "UseApplicationCommands"
        ];

        for (const id of rolesToLock) {
          const overwrite = message.channel.permissionOverwrites.cache.get(id);
          const savedPerms = {};

          permsToLock.forEach(perm => {
            if (overwrite) {
              savedPerms[perm] = overwrite.allow.has(PermissionFlagsBits[perm]) ? true :
                overwrite.deny.has(PermissionFlagsBits[perm]) ? false : null;
            } else {
              savedPerms[perm] = null;
            }
          });

          permissionOverwrites.push({
            id: id,
            permissions: savedPerms
          });

          // Kilitle
          const lockObj = {};
          permsToLock.forEach(perm => lockObj[perm] = false);
          await message.channel.permissionOverwrites.edit(id, lockObj);
        }

        // MongoDB'ye kaydet
        try {
          await ChannelLock.findByIdAndUpdate(
            lockId,
            {
              _id: lockId,
              guildID: guildId,
              channelID: channelId,
              lockedPermissions: permissionOverwrites,
              lockedAt: new Date()
            },
            { upsert: true, new: true }
          );
        } catch (mongoErr) {
          throw mongoErr;
        }

        await message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} \`#${message.channel.name}\` kanalına yazma izni kapatıldı. (Everyone, Erkek ve Kadın rolleri kilitlendi)`)], allowedMentions: { parse: [] } });
      }
    } catch (err) {
      console.error(err);
      await message.reply({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} Bir hata oluştu.`)], allowedMentions: { parse: [] } }).catch(() => { });
    }
  }
};