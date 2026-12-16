const { Client, Message, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType } = require("discord.js");
const Afks = require('../../../../Global/Databases/Schemas/Others/Users.Afks');
module.exports = {
  Isim: "afk",
  Komut: ["afk"],
  Kullanim: "afk <Sebep>",
  Aciklama: "Klavyeden uzak iseniz gitmeden önce bu komutu girdiğinizde sizi etiketleyenlere sizin klavye başında olmadığınızı açıklar.",
  Kategori: "diğer",
  Extend: true,

  /**
  * @param {Client} client 
  */
  onLoad: function (client) {
    // Bot restart sonrası AFK isimlerini temizle
    client.once("clientReady", async () => {
      try {
        const allAfks = await Afks.find({});
        for (const afkData of allAfks) {
          try {
            const guild = client.guilds.cache.get(afkData.guildId);
            if (!guild) continue;
            const member = await guild.members.fetch(afkData._id).catch(() => null);
            if (!member) { await Afks.findByIdAndDelete(afkData._id); continue; }
            const currentNick = member.displayName || member.user.username;
            if (afkData.originalNick != null) {
              await member.setNickname(afkData.originalNick || null).catch(() => {});
            } else if (currentNick.includes('[AFK]')) {
              const cleanNick = currentNick.replace(/\s*\[AFK\]\s*/g, ' ').trim();
              await member.setNickname(cleanNick === member.user.username ? null : cleanNick).catch(() => {});
            }
            await Afks.findByIdAndDelete(afkData._id);
          } catch (e) { /* skip this member */ }
        }
      } catch (e) { console.error('[AFK] Restart cleanup error:', e); }
    });

    client.on("messageCreate", async (message) => {
      if (!message.guild || message.author.bot || !message.channel || message.channel.type === ChannelType.DM) return;
      let GetAfk = await Afks.findById(message.member.id);
      if (message.mentions.users.size >= 1) {
        let victim = message.mentions.users.first();
        let victimData = await Afks.findById(victim.id);
        if (victimData) {
          let tarih = `<t:${String(Date.parse(victimData.sure)).slice(0, 10)}:R>`;
          if (GetAfk) {
            // Önce ismi düzelt, sonra kaydı sil
            const currentNick = message.member.displayName || message.author.username;
            if (GetAfk.originalNick != null) {
              await message.member.setNickname(GetAfk.originalNick || null).catch(() => {});
            } else if (currentNick.includes('[AFK]')) {
              const cleanNick = currentNick.replace(/\s*\[AFK\]\s*/g, ' ').trim();
              await message.member.setNickname(cleanNick === message.author.username ? null : cleanNick).catch(() => {});
            }
            await Afks.findByIdAndDelete(message.member.id);
            message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
          }
          await Afks.updateOne({ _id: victim.id }, { $inc: { mentions: 1 } }).catch(() => {});
          return message.reply({
            embeds: [
              new EmbedBuilder().setColor(0x1ABC9C).setAuthor({ name: victim.tag, iconURL: victim.displayAvatarURL({}) }).setDescription(`${victim} kullanıcısı \`${victimData.sebep ? `${victimData.sebep}\` sebebiyle ` : ""} ${tarih} AFK moduna geçti!`)
            ], allowedMentions: { parse: [] }
          }).then(x => {
            setTimeout(() => {
              x.delete()
            }, 7500);
          })
        };
      };
      if (!GetAfk) return;
      // Önce ismi düzelt, sonra kaydı sil
      const currentNick = message.member.displayName || message.author.username;
      if (GetAfk.originalNick != null) {
        await message.member.setNickname(GetAfk.originalNick || null).catch(() => {});
      } else if (currentNick.includes('[AFK]')) {
        const cleanNick = currentNick.replace(/\s*\[AFK\]\s*/g, ' ').trim();
        await message.member.setNickname(cleanNick === message.author.username ? null : cleanNick).catch(() => {});
      }
      const mentionCount = GetAfk.mentions || 0;
      await Afks.findByIdAndDelete(message.member.id);
      const mentionInfo = mentionCount > 0 ? `\nAFK iken **${mentionCount}** kez etiketlendin.` : ``;
      message.reply({ content: `Merhaba **${message.author.tag}** Tekrardan Hoş Geldin.${mentionInfo}`, allowedMentions: { parse: [] } }).then(x => {
        setTimeout(() => {
          x.delete()
        }, 7500);
      })
    });
  },

  /**
  * @param {Client} client
  * @param {Message} message
  * @param {Array<String|Number>} args
  * @returns {Promise<void>}
  */

  onRequest: async function (client, message, args) {
    let GetAfk = await Afks.findById(message.member.id);
    if (GetAfk) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} AFK durumdayken tekrardan AFK olamazsın ${message.member}!`, allowedMentions: { parse: [] } }).then(x => {
      setTimeout(() => {
        x.delete()
      }, 5000);
    })
    let sebep = args.join(' ') || `Şuan da işim var yakın zaman da döneceğim!`;
    const nick = message.member.displayName || message.author.username;
    await Afks.updateOne({ _id: message.member.id }, { $set: { "sure": new Date(), "sebep": sebep, "guildId": message.guild.id, "originalNick": message.member.nickname } }, { upsert: true })
    // İsme [AFK] ekle — tag varsa tagın sağına, yoksa başına
    if (!nick.includes('[AFK]')) {
      const tagMatch = nick.match(/^(\S+\s)/);
      const newNick = tagMatch ? `${tagMatch[1]}[AFK] ${nick.slice(tagMatch[1].length)}` : `[AFK] ${nick}`;
      message.member.setNickname(newNick.slice(0, 32)).catch(() => {});
    }
    message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)

  }
};