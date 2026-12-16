const { Client, Message, ButtonBuilder, ButtonStyle, ActionRowBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const Unleash = require('../../../../Global/Databases/Schemas/Plugins/Guıild.Remove.Staffs');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const { genEmbed } = require("../../../../Global/Init/Embed");
const sendLog = require('../../../../Global/Functions/Logger.Helper');
module.exports = {
  Isim: "yetkibaşlat",
  Komut: ["ytbaşlat", "ybaşlat", "yetkiliyap", "yetkili"],
  Kullanim: "yetkibaşlat <@arven/ID>",
  Aciklama: "Belirlenen üyeyi yetkiye davet etmek için istek gönderirsin.",
  Kategori: "yönetim",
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
    let embed = new genEmbed()
    if (!roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yükselticiRoller.some(x => message.member.roles.cache.has(x)) && !roller.limitliYükselticiRolleri.some(x => message.member.roles.cache.has(x)) && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => message.member.roles.cache.has(oku)) && !message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    let uye = message.mentions.members.first();
    if (!uye && args[0]) {
      try {
        uye = await message.guild.members.fetch(args[0]).catch(() => null);
      } catch (err) { }
    }
    if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (message.author.id === uye.id) return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (roller.kayıtsızRolleri.some(x => uye.roles.cache.has(x))) return message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined), message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined);
    if (Date.now() - uye.user.createdTimestamp < 1000 * 60 * 60 * 24 * 7 && !ayarlar.staff.includes(message.member.id)) return message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined), message.reply({ content: cevaplar.yenihesap, allowedMentions: { parse: [] } }).then(x => {
      setTimeout(() => {
        x.delete()
      }, 7500);
    });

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

    if (ayarlar.yetkiliTaglıAlım === true) {
      if (ayarlar.type && ayarlar.guildtag) {
        if (!(hasNameTag || hasPrimaryGuild)) {
          return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Belirtilen kullanıcının isminde **${ayarlar.tag}** bulunmamakta veya guild badge Bulunamadı!`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 7500));
        }
      } else if (ayarlar.type && !ayarlar.guildtag) {
        if (!hasNameTag) {
          return message.reply({ content: cevaplar.taglıalım, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 7500));
        }
      } else if (!ayarlar.type && ayarlar.guildtag) {
        if (!hasPrimaryGuild) {
          return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Belirlenen üyenin guild badge (primary guild) bulunmamakta! ${cevaplar.prefix}`, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 7500));
        }
      }
    }
    let yetkiliRol = uye.guild.roles.cache.get(roller.altilkyetki);
    let uyeUstRol = uye.guild.roles.cache.get(uye.roles.highest.id)
    if (yetkiliRol.rawPosition < uyeUstRol.rawPosition) return message.reply({
      content: `Belirtilen üyenin üzerinde yetkili rolü bulunmakta! Bu nedenden dolayı yetki işlemine devam edilemiyor. ${cevaplar.prefix}`,
      allowedMentions: { parse: [] }
    }).then(x => {
      setTimeout(() => {
        x.delete().catch(err => { })
      }, 7500);
    })
    let yetkiSalma = await Unleash.findOne({ _id: uye.id })
    if (yetkiSalma) {
      if (yetkiSalma.unleashPoint && yetkiSalma.unleashPoint == 1) {
        embed.setFooter({ text: `${uye.user.displayName || uye.user.username} üyesi daha önce yetki salmış birdaha salarsa yetkili olamayacak.` })
      } else {
        embed.setFooter({ text: `${uye.user.displayName || uye.user.username} üyesinin yetki salma hakkı ${yetkiSalma.unleashPoint ? yetkiSalma.unleashPoint : 0} adet bulunuyor.` })
      }
      if (yetkiSalma.unleashPoint >= 2 && !ayarlar.staff.includes(message.member.id)) {
        return message.reply({ embeds: [new genEmbed().setFooter({ text: `${yetkiSalma.unleashPoint} yetki salma hakkı bulunmakta.` }).setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} ${uye} isimli üyesi birden fazla kez yetki saldığından dolayı işlem yapılamıyor.`)], allowedMentions: { parse: [] } }).then(x => {
          setTimeout(() => {
            x.delete()
          }, 12500);
          message.react(message.guild.emojiGöster(emojiler.Iptal) ? message.guild.emojiGöster(emojiler.Iptal).id : undefined)
        })
      }
    }
    let kontrol = await Users.findOne({ _id: uye.id })
    if (kontrol && kontrol.Staff) return message.reply({ content: `${cevaplar.prefix} ${uye} isimli üye zaten yetkili olarak belirlenmiş.`, allowedMentions: { parse: [] } });
    if (message.member.permissions.has(PermissionFlagsBits.Administrator) || roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)) || roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku))) {
      message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined)
      await Users.updateOne({ _id: uye.id }, { $set: { "Staff": true, "StaffGiveAdmin": message.member.id } }, { upsert: true })
      await Users.updateOne({ _id: message.member.id }, { $push: { "Staffs": { id: uye.id, Date: Date.now() } } }, { upsert: true })
      message.reply({ embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye.toString()} üyesi ${message.author} tarafından <t:${String(Date.now()).slice(0, 10)}:R> başarıyla yetkili olarak başlatıldı!`)], components: [], allowedMentions: { parse: [] } });
      client.Upstaffs.addPoint(message.member.id, _statSystem.points.staff, "Yetkili")
      let yetkiliLogEmbed = embed.setDescription(`${uye} isimli üye <t:${String(Date.now()).slice(0, 10)}:R> ${message.author} tarafından yetkili olarak başlatıldı.`);
      sendLog({ guildID: message.guild.id, channelName: "yetki-ver-log", content: { embeds: [yetkiliLogEmbed] }, type: "embed" }).catch(() => { });

      await Users.updateOne({ _id: uye.id }, {
        $push: {
          "StaffLogs": {
            Date: Date.now(),
            Process: "BAŞLATILMA",
            Role: roller.başlangıçYetki,
            Author: message.member.id
          }
        }
      }, { upsert: true })
      message.member.Leaders("yetki", _statSystem.points.staff, { type: "STAFF", user: uye.id })
      // İsim güncelleme - guildtag açıksa primary guild kontrolü yap
      if (ayarlar.guildtag && ayarlar.Tagsızsistem) {
        try {
          const memberData = await client.rest.get(`/guilds/${uye.guild.id}/members/${uye.id}`);
          const primaryGuildData = memberData?.user?.primary_guild || {};
          const primaryGuildId = primaryGuildData.identity_guild_id || null;
          const identityEnabled = primaryGuildData.identity_enabled ?? null;
          const hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);

          if (hasPrimaryGuild) {
            // Primary guild varsa tag simgesi koy (tag simgesi ayarlanmışsa)
            if (ayarlar.tag) {
              let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
              uye.setNickname(`${ayarlar.tag} ${currentName}`.trim()).catch(err => { });
            }
          } else {
            // Primary guild yoksa
            if (ayarlar.tag) {
              // Tag simgesi varsa temizle
              let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
              uye.setNickname(currentName.trim()).catch(err => { });
            } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
              // Tag simgesi yoksa ama tagsız sistem açıksa tagsız ekle
              let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tagsiz})+\\s*`), "");
              uye.setNickname(`${ayarlar.tagsiz} ${currentName}`.trim()).catch(err => { });
            }
          }
        } catch (err) {
          // Hata durumunda mevcut mantık
          if (ayarlar.tag) {
            uye.setNickname(uye.displayName.replace(ayarlar.tagsiz, ayarlar.tag)).catch(err => { });
          } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
            // Tag simgesi yoksa ama tagsız sistem açıksa tagsız ekle
            let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tagsiz})+\\s*`), "");
            uye.setNickname(`${ayarlar.tagsiz} ${currentName}`.trim()).catch(err => { });
          }
        }
      } else {
        // Guildtag kapalıysa mevcut mantık
        if (ayarlar.tag) {
          uye.setNickname(uye.displayName.replace(ayarlar.tagsiz, ayarlar.tag)).catch(err => { });
        } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
          // Tag simgesi yoksa ama tagsız sistem açıksa tagsız ekle
          let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tagsiz})+\\s*`), "");
          uye.setNickname(`${ayarlar.tagsiz} ${currentName}`.trim()).catch(err => { });
        }
      }
      return uye.roles.add(roller.başlangıçYetki).then(x => {
        uye.roles.add(roller.altilkyetki)
        client.Upstaffs.addPoint(uye.id, "1", "Bonus")
      });
    }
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
    embed.setDescription(`${message.member.toString()} isimli yetkili seni **${message.guild.name}** sunucusunda ${roller.başlangıçYetki ? message.guild.roles.cache.get(roller.başlangıçYetki) ? `${message.guild.roles.cache.get(roller.başlangıçYetki)} yetkisinden yetkili` : "yetkili" : "yetkili"} yapmak istiyor. Kabul ediyor musun?`);
    await message.channel.send({ content: uye.toString(), embeds: [embed], components: [Row], allowedMentions: { parse: [] } }).then(async (msg) => {
      const filter = i => i.user.id === uye.id
      const collector = msg.createMessageComponentCollector({ filter, errors: ["time"], time: 30000 })
      collector.on('collect', async (i) => {
        if (i.customId == "OK") {
          message.react(message.guild.emojiGöster(emojiler.Onay) ? message.guild.emojiGöster(emojiler.Onay).id : undefined).catch(err => { })
          await Users.updateOne({ _id: uye.id }, { $set: { "Staff": true, "StaffGiveAdmin": message.member.id } }, { upsert: true })
          await Users.updateOne({ _id: message.member.id }, { $push: { "Staffs": { id: uye.id, Date: Date.now() } } }, { upsert: true })
          msg.delete().catch(err => { })
          message.channel.send({ content: null, embeds: [embed.setDescription(`${message.guild.emojiGöster(emojiler.Onay)} Başarıyla ${uye.toString()} üyesi ${message.author} tarafından <t:${String(Date.now()).slice(0, 10)}:R> başarıyla ${roller.başlangıçYetki ? message.guild.roles.cache.get(roller.başlangıçYetki) ? `${message.guild.roles.cache.get(roller.başlangıçYetki)} yetkisinde yetkili` : "yetkili" : "yetkili"} olarak başlatıldı!`)], components: [], allowedMentions: { parse: [] } }).catch(err => { })
          let yetkiliLogEmbed = embed.setDescription(`${uye} isimli üye <t:${String(Date.now()).slice(0, 10)}:R> ${message.author} tarafından yetkili olarak başlatıldı.`);
          sendLog({ guildID: message.guild.id, channelName: "yetki-ver-log", content: { embeds: [yetkiliLogEmbed] }, type: "embed" }).catch(() => { });
          client.Upstaffs.addPoint(message.member.id, _statSystem.points.staff, "Yetkili")
          let verilcekRol = [roller.başlangıçYetki, roller.altilkyetki]
          // İsim güncelleme - guildtag açıksa primary guild kontrolü yap
          if (ayarlar.guildtag && ayarlar.Tagsızsistem) {
            try {
              const memberData = await client.rest.get(`/guilds/${uye.guild.id}/members/${uye.id}`);
              const primaryGuildData = memberData?.user?.primary_guild || {};
              const primaryGuildId = primaryGuildData.identity_guild_id || null;
              const identityEnabled = primaryGuildData.identity_enabled ?? null;
              const hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);

              if (hasPrimaryGuild) {
                // Primary guild varsa tag simgesi koy (tag simgesi ayarlanmışsa)
                if (ayarlar.tag) {
                  let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                  uye.setNickname(`${ayarlar.tag} ${currentName}`.trim()).catch(err => { });
                }
              } else {
                // Primary guild yoksa
                if (ayarlar.tag) {
                  // Tag simgesi varsa temizle
                  let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tag}|${ayarlar.tagsiz})+\\s*`), "");
                  uye.setNickname(currentName.trim()).catch(err => { });
                } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                  // Tag simgesi yoksa ama tagsız sistem açıksa tagsız ekle
                  let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tagsiz})+\\s*`), "");
                  uye.setNickname(`${ayarlar.tagsiz} ${currentName}`.trim()).catch(err => { });
                }
              }
            } catch (err) {
              // Hata durumunda mevcut mantık
              if (ayarlar.tag) {
                uye.setNickname(uye.displayName.replace(ayarlar.tagsiz, ayarlar.tag)).catch(err => { });
              } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                // Tag simgesi yoksa ama tagsız sistem açıksa tagsız ekle
                let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tagsiz})+\\s*`), "");
                uye.setNickname(`${ayarlar.tagsiz} ${currentName}`.trim()).catch(err => { });
              }
            }
          } else {
            // Guildtag kapalıysa mevcut mantık
            if (ayarlar.tag) {
              uye.setNickname(uye.displayName.replace(ayarlar.tagsiz, ayarlar.tag)).catch(err => { });
            } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
              // Tag simgesi yoksa ama tagsız sistem açıksa tagsız ekle
              let currentName = uye.displayName.replace(new RegExp(`^(?:${ayarlar.tagsiz})+\\s*`), "");
              uye.setNickname(`${ayarlar.tagsiz} ${currentName}`.trim()).catch(err => { });
            }
          }
          uye.roles.add(verilcekRol).then(x => client.Upstaffs.addPoint(uye.id, "1", "Bonus"))
          message.member.Leaders("yetki", _statSystem.points.staff, { type: "STAFF", user: uye.id })
          i.deferUpdate().catch(err => { })
        }
        if (i.customId == "NO") {
          msg.edit({ content: message.member.toString(), components: [], embeds: [new genEmbed().setColor("Red").setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} ${uye.toString()} isimli üye, **${message.guild.name}** sunucusunda yetkili olma teklifini reddetti!`)], allowedMentions: { parse: [] } }).catch(err => { });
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