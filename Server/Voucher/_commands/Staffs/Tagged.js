const { Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");

const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require("../../../../Global/Init/Embed");
module.exports = {
  Isim: "taglı",
  Komut: ["tagaldır", "tagli", "tag"],
  Kullanim: "tag <@arven/ID>",
  Aciklama: "Belirlenen üyeyi komutu kullanan üyenin taglısı olarak belirler.",
  Kategori: "stat",
  Extend: ayarlar.type,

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
    if (!roller.teyitciRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.Yetkiler.some(oku => message.member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.Yetkiler.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return;
    let uye = message.mentions.members.first();
    if (!uye && args[0]) {
      try {
        uye = await message.guild.members.fetch(args[0]).catch(() => null);
      } catch (err) { }
    }
    if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (message.author.id === uye.id) return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

    // Tag/Badge kontrolü
    const hasNameTag = ayarlar.tag && uye.user.username.includes(ayarlar.tag);
    let hasPrimaryGuild = false;
    try {
      const memberData = await client.rest.get(`/guilds/${message.guild.id}/members/${uye.id}`);
      const primaryGuildData = memberData?.user?.primary_guild || {};
      const primaryGuildId = primaryGuildData.identity_guild_id || null;
      const identityEnabled = primaryGuildData.identity_enabled ?? null;
      hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
    } catch (err) { }

    if (ayarlar.type && ayarlar.guildtag) {
      if (!(hasNameTag || hasPrimaryGuild)) {
        return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Belirtilen kullanıcının isminde **${ayarlar.tag}** bulunmamakta veya guild badge Bulunamadı!`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
      }
    } else if (ayarlar.type && !ayarlar.guildtag) {
      if (!hasNameTag) {
        return message.reply({ content: cevaplar.taglıalım, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
      }
    } else if (!ayarlar.type && ayarlar.guildtag) {
      if (!hasPrimaryGuild) {
        return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Belirlenen üyenin guild badge (primary guild) bulunmamakta!`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
      }
    }
    if (Date.now() - uye.user.createdTimestamp < 1000 * 60 * 60 * 24 * 7) return message.reply({ content: cevaplar.yenihesap, allowedMentions: { parse: [] } }).then(x => {
      setTimeout(() => {
        x.delete()
      }, 7500);
    });
    let kontrol = await Users.findOne({ _id: uye.id })
    if (kontrol && kontrol.Tagged) return message.reply({ content: `${cevaplar.prefix} ${uye} isimli üye zaten bir başkası tarafından taglı olarak belirlenmiş.`, allowedMentions: { parse: [] } }).then(x => {
      setTimeout(() => {
        x.delete().catch(err => { })
      }, 5000)
    });
    embed.setDescription(`${message.member.toString()} isimli yetkili seni taglı olarak belirlemek istiyor. Kabul ediyor musun?`);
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

    const onayButton = new ButtonBuilder()
      .setCustomId("OK")
      .setLabel("Kabul Ediyorum!")
      .setStyle(ButtonStyle.Success);
    if (onayEmoji) onayButton.setEmoji(onayEmoji);

    const iptalButton = new ButtonBuilder()
      .setCustomId("NO")
      .setLabel("Kabul Etmiyorum!")
      .setStyle(ButtonStyle.Secondary);
    if (iptalEmoji) iptalButton.setEmoji(iptalEmoji);

    let Row = new ActionRowBuilder().addComponents(onayButton, iptalButton)
    message.channel.send({ content: uye.toString(), embeds: [embed], components: [Row], allowedMentions: { parse: [] } }).then(async (msg) => {
      const filter = i => i.user.id === uye.id
      const collector = msg.createMessageComponentCollector({ filter, errors: ["time"], time: 30000 })
      collector.on('collect', async (i) => {
        if (i.customId == "OK") {
          message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
          await Users.updateOne({ _id: uye.id }, { $set: { "Tagged": true, "TaggedGiveAdmin": message.member.id } }, { upsert: true })
          await Users.updateOne({ _id: message.member.id }, { $push: { "Taggeds": { id: uye.id, Date: Date.now() } } }, { upsert: true })
          msg.delete().catch(err => { })
          message.channel.send({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} ${uye.toString()} üyesi ${message.author} tarafından <t:${String(Date.now()).slice(0, 10)}:R> başarıyla taglı olarak belirledi!`)], components: [], allowedMentions: { parse: [] } }).catch(err => { })
          let taglıLog = message.guild.kanalBul("taglı-log")
          if (taglıLog) taglıLog.send({ embeds: [embed.setDescription(`${uye} isimli üye <t:${String(Date.now()).slice(0, 10)}:R> ${message.author} tarafından taglı olarak belirlendi.`)], allowedMentions: { parse: [] } })
          client.Upstaffs.addPoint(message.member.id, _statSystem.points.tagged, "Taglı")
          message.member.Leaders("tag", _statSystem.points.tagged, { type: "TAGGED", user: uye.id })
          i.deferUpdate().catch(err => { })
        }
        if (i.customId == "NO") {
          msg.edit({ content: message.member.toString(), components: [], embeds: [new genEmbed().setColor("Red").setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} ${uye.toString()} isimli üye, **${message.guild.name}** taglı belirleme teklifini reddetti!`)], allowedMentions: { parse: [] } }).catch(err => { });
          message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
          i.deferUpdate().catch(err => { })
        }
      })
      collector.on('end', i => {
        msg.delete().catch(err => { })
      })
    }).catch(err => { })
  }
};