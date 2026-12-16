const { Client, Message, EmbedBuilder } = require("discord.js");
const { genEmbed } = require('../../../../Global/Init/Embed')
let zaman = new Map();
module.exports = {
  Isim: "booster",
  Komut: ["b", "boost", "zengin"],
  Kullanim: "booster <Belirlenen Isim>",
  Aciklama: "Sunucuya takviye atan üyeler bu komut ile isim değişimi yapar.",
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
   * @param {Guild} guild
   */
  onRequest: async (client, message, args) => {

    let embed = new genEmbed()
    if (!message.member.roles.cache.has(roller.boosterRolü) && !message.member.roles.cache.has(roller.vipRolü)) {
      return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu komutu kullanmak için booster veya VIP rolüne sahip olmalısınız!`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    }
    if (zaman.get(message.author.id) >= 1) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Sunucu takviyecisi özellik komutunu sadece **15 Dakika** ara ile kullanabilirsin.`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 5000)), message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined).catch(err => { });
    if (ayarlar.type && ayarlar.isimyas) {
      let isim = args.join(' ');
      if (!isim) return message.reply({ content: cevaplar.argümandoldur, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
      let Nickname = message.member.nickname.replace(ayarlar.tagsiz, "").replace(ayarlar.tag, "").replace(" ", "").split(" | ")[0]
      if (Nickname && message.member.manageable) {
        await message.member.Rename(isim, message.member, "Booster İsim Değiştirme");
        zaman.set(message.author.id, (zaman.get(message.author.id) || 1));
        setTimeout(() => {
          zaman.delete(message.author.id)
        }, 1000 * 60 * 15 * 1)
        return message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
      } else {
        return message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
      }
    }

    let yazilacakIsim;
    let isim = args.join(' ').replace(/^[^a-zA-ZğüşıöçĞÜŞİÖÇ0-9]+/, "");
    if (isim.length > 0) isim = isim.charAt(0).toUpperCase() + isim.slice(1);
    if (!isim) return message.reply({ content: cevaplar.argümandoldur, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

    let tagPrefix = "";

    if (ayarlar.type) {
      if (!ayarlar.tag) {
        if (ayarlar.tagsiz) {
          tagPrefix = ayarlar.tagsiz;
        }
      } else {
        const hasTagInUsername = message.member.user.username.includes(ayarlar.tag);
        const hasTagRole = roller.tagRolü && message.member.roles.cache.has(roller.tagRolü);
        let hasPrimaryGuild = false;
        if (ayarlar.guildtag) {
          try {
            const memberData = await client.rest.get(`/guilds/${message.guild.id}/members/${message.member.id}`);
            const primaryGuildData = memberData?.user?.primary_guild || {};
            const primaryGuildId = primaryGuildData.identity_guild_id || null;
            const identityEnabled = primaryGuildData.identity_enabled ?? null;
            hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
          } catch (err) {
          }
        }
        if (hasTagInUsername || hasTagRole || hasPrimaryGuild) {
          tagPrefix = ayarlar.tag;
        } else {
          if (ayarlar.tagsiz) {
            tagPrefix = ayarlar.tagsiz;
          }
        }
      }
    } else {
      let hasPrimaryGuild = false;
      if (ayarlar.guildtag) {
        try {
          const memberData = await client.rest.get(`/guilds/${message.guild.id}/members/${message.member.id}`);
          const primaryGuildData = memberData?.user?.primary_guild || {};
          const primaryGuildId = primaryGuildData.identity_guild_id || null;
          const identityEnabled = primaryGuildData.identity_enabled ?? null;
          hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
        } catch (err) {
        }
      }
      if (hasPrimaryGuild) {
        tagPrefix = ayarlar.tag || "";
      } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
        tagPrefix = ayarlar.tagsiz;
      }
    }
    yazilacakIsim = tagPrefix ? `${tagPrefix} ${isim}` : isim;
    if (message.member.manageable) {
      await message.member.Rename(isim, message.member, "Booster İsim Değiştirme");
      message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
      zaman.set(message.author.id, (zaman.get(message.author.id) || 1));
      setTimeout(() => {
        zaman.delete(message.author.id)
      }, 1000 * 60 * 15 * 1)
    } else {
      message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
    }
  }
};