const { Client, Message, EmbedBuilder, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, PermissionFlagsBits, MessageFlags, ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const moment = require("moment");
const { genEmbed } = require("../../../../Global/Init/Embed");

require("moment-duration-format");
const mongoose = require("mongoose");
let Select = new Map()
const dcmodal = require('discord-modals');
const {
  Modal,
  TextInputComponent,
  SelectMenuComponent,
  showModal
} = dcmodal;const Sorumluluk = require('../../../../Global/Databases/Schemas/Plugins/Guild.Responsibility');

module.exports = {
  Isim: "sorumluluk",
  Komut: ["sorumluluk", "sorumlu"],
  Kullanim: "profil <@arven/ID>",
  Aciklama: "Belirlenen kişinin veya kullanan kişinin sunucu içerisindeki detaylarını ve discord içerisindeki bilgilerini aktarır.",
  Kategori: "diğer",
  Extend: true,

  /**
  * @param {Client} client 
  */
  onLoad: function (client) {
    // Bot yeniden başladığında da çalışması için once yerine on kullanıyoruz
    client.on('interactionCreate', async (i) => {
      try {
        // Select Menu - Sorumluluk seçimi
        if (i.isStringSelectMenu() && i.customId == "sorumluluk_sistem") {
          await i.deferReply({ flags: MessageFlags.Ephemeral })

          let _data = await Sorumluluk.find({})
          let arr = []

          _data.map(d => {
            arr.push({
              name: d.name,
              value: d.role,
              leaders: d.leaders
            })
          })

          let guild = client.guilds.cache.get(i.guildId)
          if (!guild) {
            const errorContainer = new ContainerBuilder()
              .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Sunucu bulunamadı.`))
            return await i.editReply({ components: [errorContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
          }

          let uye = guild.members.cache.get(i.user.id)
          if (!uye) {
            const errorContainer = new ContainerBuilder()
              .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Üye bulunamadı.`))
            return await i.editReply({ components: [errorContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
          }

          let _get = arr.find(x => i.values[0] == x.value)
          if (_get) {
            let sorumlulukIsmi = _get.name
            let sorumlulukRolü = _get.value
            let Selector = _get.leaders || []

            if (uye.roles.cache.has(sorumlulukRolü)) {
              const errorContainer = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Üzerinizde bu sorumluluk rolü bulunduğu için işlem iptal edildi.`))
              return await i.editReply({ components: [errorContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
            }

            let logKanalı = guild.kanalBul("sorumluluk-başvuru")
            if (!logKanalı) {
              const errorContainer = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Başvuru kanalı bulunamadığından dolayı, işleminize devam edemiyoruz.`))
              return await i.editReply({ components: [errorContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
            }

            let altYetki = guild.roles.cache.get(roller.altilkyetki)
            let timestamp = Math.floor(Date.now() / 1000)
            let embed = new genEmbed()
              .setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) })
              .setDescription(`${uye} isimli üye (**${sorumlulukIsmi}**) ${guild.roles.cache.get(sorumlulukRolü)} rolü için <t:${timestamp}:F> tarihinde başvurdu.`)
              .setFooter({ text: ayarlar.serverName + " • Yeni Sorumluluk Başvurusu!", iconURL: uye.user.avatarURL({}) })

            let yetkiler = uye.roles.cache.filter(rol => altYetki && altYetki.position <= rol.position)
            if (yetkiler && yetkiler.size > 0) {
              embed.addFields({ name: `Üzerindeki Yetki Rolleri`, value: `${yetkiler.map(x => x).join("\n")}`, inline: true })
            }

            // Onay/Red butonları
            let onayEmojiRaw = guild.emojiGöster(emojiler.Onay)
            let iptalEmojiRaw = guild.emojiGöster(emojiler.Iptal)

            // Emoji formatını düzelt (obje ise {id, name} formatına çevir, string ise direkt kullan)
            let onayEmoji = typeof onayEmojiRaw === 'object' && onayEmojiRaw !== null
              ? { id: onayEmojiRaw.id, name: onayEmojiRaw.name }
              : (onayEmojiRaw || "✅")

            let iptalEmoji = typeof iptalEmojiRaw === 'object' && iptalEmojiRaw !== null
              ? { id: iptalEmojiRaw.id, name: iptalEmojiRaw.name }
              : (iptalEmojiRaw || "❌")

            let buttons = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId(`sorumluluk_onay_${uye.id}_${sorumlulukRolü}`)
                .setLabel("Onayla")
                .setStyle(ButtonStyle.Success)
                .setEmoji(onayEmoji),
              new ButtonBuilder()
                .setCustomId(`sorumluluk_red_${uye.id}_${sorumlulukRolü}`)
                .setLabel("Reddet")
                .setStyle(ButtonStyle.Danger)
                .setEmoji(iptalEmoji)
            )

            await logKanalı.send({
              content: `${Selector.map(x => guild.roles.cache.get(x)).filter(x => x).join(", ")}`,
              embeds: [embed],
              components: [buttons],
              allowedMentions: { parse: ['roles'] }
            })

            // Edit reply için de v2 components kullan
            const replyContainer = new ContainerBuilder()
              .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`Başarıyla ${guild.roles.cache.get(sorumlulukRolü)} rolüne başvurunuz iletilmiştir! Gerekli kontrollerden ve denetimlerden sonra ${Selector.map(x => guild.roles.cache.get(x)).filter(x => x).join(", ")} rolüne sahip yöneticiler seninle ilgilenecektir.`)
              )

            return await i.editReply({
              components: [replyContainer],
              flags: MessageFlags.IsComponentsV2,
              allowedMentions: { parse: [] }
            })
          }
        }

        // Onay butonu
        if (i.isButton() && i.customId && i.customId.startsWith("sorumluluk_onay_")) {
          let parts = i.customId.split("_")
          let userId = parts[2]
          let roleId = parts[3]

          let guild = client.guilds.cache.get(i.guildId)
          if (!guild) return;

          // Yetki kontrolü
          let yetkili = guild.members.cache.get(i.user.id)
          if (!yetkili) {
            const errorContainer = new ContainerBuilder()
              .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Yetkili bulunamadı.`))
            return await i.reply({ components: [errorContainer], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
          }

          // Kurucu kontrolü
          let isOwner = guild.ownerId === i.user.id
          // Yönetici kontrolü
          let isAdmin = yetkili.permissions.has(PermissionFlagsBits.Administrator)

          // Sorumluluk lideri kontrolü
          let _data = await Sorumluluk.findOne({ role: roleId })
          let isLeader = false
          if (_data && _data.leaders && _data.leaders.length > 0) {
            isLeader = _data.leaders.some(leaderId => yetkili.roles.cache.has(leaderId))
          }

          if (!isOwner && !isAdmin && !isLeader) {
            const errorContainer = new ContainerBuilder()
              .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Bu işlemi yapmak için yönetici, kurucu veya bu sorumluluğun lideri olmalısınız.`))
            return await i.reply({ components: [errorContainer], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
          }

          // Mesaj zaten işlenmiş mi kontrol et (butonlar devre dışı mı?)
          if (i.message.components && i.message.components.length > 0) {
            let buttonsDisabled = i.message.components[0].components.every(btn => btn.disabled === true)
            if (buttonsDisabled) {
              const errorContainer = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Bu başvuru zaten işleme alınmış.`))
              return await i.reply({ components: [errorContainer], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
            }
          }

          let uye = await guild.members.fetch(userId).catch(() => null)
          if (!uye) {
            const errorContainer = new ContainerBuilder()
              .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Kullanıcı bulunamadı.`))
            return await i.reply({ components: [errorContainer], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
          }

          let role = guild.roles.cache.get(roleId)
          if (!role) {
            const errorContainer = new ContainerBuilder()
              .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Rol bulunamadı.`))
            return await i.reply({ components: [errorContainer], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
          }

          if (uye.roles.cache.has(roleId)) {
            const errorContainer = new ContainerBuilder()
              .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Kullanıcının zaten bu rolü var.`))
            return await i.reply({ components: [errorContainer], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
          }

          await uye.roles.add(roleId).catch(() => { })

          // Mesajı güncelle - Embed ile
          let oldEmbed = i.message.embeds && i.message.embeds.length > 0 ? i.message.embeds[0] : null
          let newEmbed = new genEmbed()

          if (oldEmbed) {
            // Eski embed'in özelliklerini kopyala
            if (oldEmbed.author) newEmbed.setAuthor(oldEmbed.author)
            if (oldEmbed.description) newEmbed.setDescription(oldEmbed.description)
            if (oldEmbed.fields && oldEmbed.fields.length > 0) {
              oldEmbed.fields.forEach(field => {
                newEmbed.addFields(field)
              })
            }
            if (oldEmbed.footer) newEmbed.setFooter(oldEmbed.footer)
            if (oldEmbed.color) newEmbed.setColor(oldEmbed.color)
            if (oldEmbed.thumbnail) newEmbed.setThumbnail(oldEmbed.thumbnail.url)
          } else {
            // Eski embed yoksa yeni oluştur
            newEmbed.setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) })
            newEmbed.setDescription(`${uye} isimli üye başvurdu.`)
          }

          // Onay bilgisini ekle
          let footerText = newEmbed.data.footer ? newEmbed.data.footer.text : ""
          let onayEmojiFooter = guild.emojiGöster(emojiler.Onay)
          // Emoji obje ise string formatına çevir
          if (typeof onayEmojiFooter === 'object' && onayEmojiFooter !== null) {
            onayEmojiFooter = onayEmojiFooter.animated
              ? `<a:${onayEmojiFooter.name}:${onayEmojiFooter.id}>`
              : `<:${onayEmojiFooter.name}:${onayEmojiFooter.id}>`
          }
          newEmbed.setFooter({
            text: `${footerText}\n${onayEmojiFooter} Onaylandı - ${i.user.username} tarafından ${moment(Date.now()).format("DD MMMM YYYY HH:mm")}`,
            iconURL: newEmbed.data.footer ? newEmbed.data.footer.icon_url : undefined
          })
          newEmbed.setColor("Green")

          // Butonları devre dışı bırak
          let onayEmojiRaw2 = guild.emojiGöster(emojiler.Onay)
          let iptalEmojiRaw2 = guild.emojiGöster(emojiler.Iptal)

          let onayEmoji2 = typeof onayEmojiRaw2 === 'object' && onayEmojiRaw2 !== null
            ? { id: onayEmojiRaw2.id, name: onayEmojiRaw2.name }
            : (onayEmojiRaw2 || "✅")

          let iptalEmoji2 = typeof iptalEmojiRaw2 === 'object' && iptalEmojiRaw2 !== null
            ? { id: iptalEmojiRaw2.id, name: iptalEmojiRaw2.name }
            : (iptalEmojiRaw2 || "❌")

          let disabledButtons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId(`sorumluluk_onay_${userId}_${roleId}`)
              .setLabel("Onayla")
              .setStyle(ButtonStyle.Success)
              .setEmoji(onayEmoji2)
              .setDisabled(true),
            new ButtonBuilder()
              .setCustomId(`sorumluluk_red_${userId}_${roleId}`)
              .setLabel("Reddet")
              .setStyle(ButtonStyle.Danger)
              .setEmoji(iptalEmoji2)
              .setDisabled(true)
          )

          await i.update({
            embeds: [newEmbed],
            components: [disabledButtons],
            allowedMentions: { parse: [] }
          })

          await uye.send({ content: `Tebrikler! **${role.name}** sorumluluğu başvurunuz onaylandı! ${guild.emojiGöster(emojiler.Onay)}` }).catch(() => { })
          return
        }

        // Red butonu
        if (i.isButton() && i.customId && i.customId.startsWith("sorumluluk_red_")) {
          let parts = i.customId.split("_")
          let userId = parts[2]
          let roleId = parts[3]

          let guild = client.guilds.cache.get(i.guildId)
          if (!guild) return;

          // Yetki kontrolü
          let yetkili = guild.members.cache.get(i.user.id)
          if (!yetkili) {
            const errorContainer = new ContainerBuilder()
              .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Yetkili bulunamadı.`))
            return await i.reply({ components: [errorContainer], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
          }

          // Kurucu kontrolü
          let isOwner = guild.ownerId === i.user.id
          // Yönetici kontrolü
          let isAdmin = yetkili.permissions.has(PermissionFlagsBits.Administrator)

          // Sorumluluk lideri kontrolü
          let _data = await Sorumluluk.findOne({ role: roleId })
          let isLeader = false
          if (_data && _data.leaders && _data.leaders.length > 0) {
            isLeader = _data.leaders.some(leaderId => yetkili.roles.cache.has(leaderId))
          }

          if (!isOwner && !isAdmin && !isLeader) {
            const errorContainer = new ContainerBuilder()
              .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Bu işlemi yapmak için yönetici, kurucu veya bu sorumluluğun lideri olmalısınız.`))
            return await i.reply({ components: [errorContainer], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
          }

          // Mesaj zaten işlenmiş mi kontrol et (butonlar devre dışı mı?)
          if (i.message.components && i.message.components.length > 0) {
            let buttonsDisabled = i.message.components[0].components.every(btn => btn.disabled === true)
            if (buttonsDisabled) {
              const errorContainer = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Bu başvuru zaten işleme alınmış.`))
              return await i.reply({ components: [errorContainer], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
            }
          }

          let uye = await guild.members.fetch(userId).catch(() => null)
          if (!uye) {
            return await i.reply({ content: `Kullanıcı bulunamadı.`, flags: MessageFlags.Ephemeral })
          }

          let role = guild.roles.cache.get(roleId)
          if (!role) {
            return await i.reply({ content: `Rol bulunamadı.`, flags: MessageFlags.Ephemeral })
          }

          // Mesajı güncelle - Embed ile
          let oldEmbed = i.message.embeds && i.message.embeds.length > 0 ? i.message.embeds[0] : null
          let newEmbed = new genEmbed()

          if (oldEmbed) {
            // Eski embed'in özelliklerini kopyala
            if (oldEmbed.author) newEmbed.setAuthor(oldEmbed.author)
            if (oldEmbed.description) newEmbed.setDescription(oldEmbed.description)
            if (oldEmbed.fields && oldEmbed.fields.length > 0) {
              oldEmbed.fields.forEach(field => {
                newEmbed.addFields(field)
              })
            }
            if (oldEmbed.footer) newEmbed.setFooter(oldEmbed.footer)
            if (oldEmbed.color) newEmbed.setColor(oldEmbed.color)
            if (oldEmbed.thumbnail) newEmbed.setThumbnail(oldEmbed.thumbnail.url)
          } else {
            // Eski embed yoksa yeni oluştur
            newEmbed.setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) })
            newEmbed.setDescription(`${uye} isimli üye başvurdu.`)
          }

          // Red bilgisini ekle
          let footerText = newEmbed.data.footer ? newEmbed.data.footer.text : ""
          let iptalEmojiFooter = guild.emojiGöster(emojiler.Iptal)
          // Emoji obje ise string formatına çevir
          if (typeof iptalEmojiFooter === 'object' && iptalEmojiFooter !== null) {
            iptalEmojiFooter = iptalEmojiFooter.animated
              ? `<a:${iptalEmojiFooter.name}:${iptalEmojiFooter.id}>`
              : `<:${iptalEmojiFooter.name}:${iptalEmojiFooter.id}>`
          }
          newEmbed.setFooter({
            text: `${footerText}\n${iptalEmojiFooter} Reddedildi - ${i.user.username} tarafından ${moment(Date.now()).format("DD MMMM YYYY HH:mm")}`,
            iconURL: newEmbed.data.footer ? newEmbed.data.footer.icon_url : undefined
          })
          newEmbed.setColor("Red")

          // Butonları devre dışı bırak
          let onayEmojiRaw3 = guild.emojiGöster(emojiler.Onay)
          let iptalEmojiRaw3 = guild.emojiGöster(emojiler.Iptal)

          let onayEmoji3 = typeof onayEmojiRaw3 === 'object' && onayEmojiRaw3 !== null
            ? { id: onayEmojiRaw3.id, name: onayEmojiRaw3.name }
            : (onayEmojiRaw3 || "✅")

          let iptalEmoji3 = typeof iptalEmojiRaw3 === 'object' && iptalEmojiRaw3 !== null
            ? { id: iptalEmojiRaw3.id, name: iptalEmojiRaw3.name }
            : (iptalEmojiRaw3 || "❌")

          let disabledButtons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId(`sorumluluk_onay_${userId}_${roleId}`)
              .setLabel("Onayla")
              .setStyle(ButtonStyle.Success)
              .setEmoji(onayEmoji3)
              .setDisabled(true),
            new ButtonBuilder()
              .setCustomId(`sorumluluk_red_${userId}_${roleId}`)
              .setLabel("Reddet")
              .setStyle(ButtonStyle.Danger)
              .setEmoji(iptalEmoji3)
              .setDisabled(true)
          )

          await i.update({
            embeds: [newEmbed],
            components: [disabledButtons],
            allowedMentions: { parse: [] }
          })

          await uye.send({ content: `Maalesef **${role.name}** sorumluluğu başvurunuz reddedildi. ${guild.emojiGöster(emojiler.Iptal)}` }).catch(() => { })
          return
        }
      } catch (error) {
        console.error("Sorumluluk sistemi hatası:", error)
        if (i.isRepliable() && !i.replied && !i.deferred) {
          const errorContainer = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Bir hata oluştu.`))
          await i.reply({ components: [errorContainer], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => { })
        }
      }
    })
  },

  /**
  * @param {Client} client 
  * @param {Message} message 
  * @param {Array<String>} args 
  */

  onRequest: async function (client, message, args) {
    // Sunucudaki tüm "Sorumlusu" ile biten rolleri bul
    let sorumluRoles = message.guild.roles.cache.filter((r) =>
      r.name.endsWith("Sorumlusu")
    );

    if (sorumluRoles.size === 0) {
      const errorContainer = new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Sunucuda "Sorumlusu" ile biten hiçbir rol bulunamadı.`))
      return message.reply({ components: [errorContainer], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
    }

    // Veritabanından mevcut kayıtları çek
    let _data = await Sorumluluk.find({})
    let dbRoleIds = _data.map(x => x.role)

    // Sunucudaki tüm "Sorumlusu" rolleri için veritabanını senkronize et
    for (let role of sorumluRoles.values()) {
      // Eğer bu rol veritabanında yoksa veya veritabanında var ama rol silinmişse, ekle/güncelle
      if (!dbRoleIds.includes(role.id)) {
        let deptName = role.name;
        if (deptName.toLowerCase().endsWith("sorumlusu")) {
          deptName = deptName.slice(0, -9);
        } else if (deptName.toLowerCase().endsWith(" sorumlusu")) {
          deptName = deptName.slice(0, -10);
        }
        deptName = deptName.trim();

        let leaderRoles = message.guild.roles.cache.filter((r) => {
          const rName = r.name.toLowerCase();
          const isLeader = (rName.endsWith("leader") ||
            rName.endsWith("lideri") ||
            rName.endsWith(" leader") ||
            rName.endsWith(" lideri"));

          if (!isLeader) return false;

          const rDeptName = r.name.toLowerCase();
          const deptLower = deptName.toLowerCase();

          let rDept = rDeptName;
          if (rDept.endsWith("leader")) {
            rDept = rDept.slice(0, -6);
          } else if (rDept.endsWith(" leader")) {
            rDept = rDept.slice(0, -7);
          } else if (rDept.endsWith("lideri")) {
            rDept = rDept.slice(0, -6);
          } else if (rDept.endsWith(" lideri")) {
            rDept = rDept.slice(0, -7);
          }
          rDept = rDept.trim();

          return rDept === deptLower;
        });

        let leaderIds = Array.from(leaderRoles.keys());

        // Leader rolü bulunsa da bulunmasa da ekle (boş array ile)
        await Sorumluluk.updateOne({ name: role.name }, {
          $set: {
            name: role.name,
            role: role.id,
            leaders: leaderIds,
            date: Date.now(),
            created: message.author.id,
          }
        }, { upsert: true })
      }
    }

    // Tekrar veritabanından çek (güncel hali)
    _data = await Sorumluluk.find({})
    let arr = []
    _data.forEach(x => {
      // Sadece "Sorumlusu" ile biten ve sunucuda var olan rolleri göster
      let role = message.guild.roles.cache.get(x.role)
      if (role && role.name.endsWith("Sorumlusu")) {
        arr.push({
          label: x.name,
          value: x.role,
          emoji: "Chart",
          description: `${role.name} rolüne başvuru açıktır.`
        })
      }
    })

    // Eğer hiç rol yoksa hata ver
    if (arr.length === 0) {
      const errorContainer = new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Başvuruya açık sorumluluk rolü bulunamadı.`))
      return message.reply({ components: [errorContainer], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } })
    }

    let Roww = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId("sorumluluk_sistem")
        .setPlaceholder("Başvurmak İstediğiniz Sorumluluk Seçiniz")
        .setOptions(arr)
    )

    // V2 Components ile içerik oluştur
    let contentText = `## SORUMLULUK BAŞVURU PANELİ\n\n`
    contentText += `Merhaba Değerli **${ayarlar.serverName}** Sakinleri!\n\n`
    contentText += `Aşağıda bulunan başvurusu açık sorumluluk rollerinden başvurmak istediğinizi seçebilirsiniz.\n`
    contentText += `Seçim yaparak sunucumuzda aktif rol alabilir ve topluluğumuza katkıda bulunabilirsiniz.\n\n`
    contentText += `*${ayarlar.serverName} • Sorumluluk Başvuru Sistemi*`

    const containerBuilder = new ContainerBuilder()
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(contentText)
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder({
              media: {
                url: message.guild.iconURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
              }
            })
          )
      )
      .addActionRowComponents(Roww)

    await message.channel.send({
      components: [containerBuilder],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    })

    // Komut mesajını sil
    message.delete().catch(() => { })
  }
};


