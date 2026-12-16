const { Client, Message, ActionRowBuilder, ButtonBuilder, StringSelectMenuBuilder, UserSelectMenuBuilder, ButtonStyle, Collection, PermissionFlagsBits, ChannelType, MessageFlags, ModalBuilder, TextInputBuilder, TextInputStyle } = require("discord.js");
const Mute = require('../../../../Global/Databases/Schemas/Punitives.Mutes');
const voiceMute = require('../../../../Global/Databases/Schemas/Punitives.Vmutes');
const GUARD_SETTINGS = require('../../../../Global/Databases/Schemas/Guards/Global.Guard.Settings');
const ms = require('ms');
const CategoryChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Category.Channels");
const TextChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Text.Channels");
const VoiceChannels = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Voice.Channels");
const { genEmbed } = require("../../../../Global/Init/Embed");
const voiceCollection = new Collection()
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const Kullanici = require('../../../../Global/Databases/Schemas/Client.Users')
let selectSebep;
let selectMute;
const Jail = require('../../../../Global/Databases/Schemas/Punitives.Jails')
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const getLimitVoiceMute = new Map();
const getLimitMute = new Map()
const getLimit = new Map();
const getUnderLimit = new Map();
const getReklamLimit = new Map();
const table = require('table')
const moment = require('moment');
require('moment-duration-format');
require('moment-timezone');
module.exports = {
  Isim: "komut",
  Komut: ["komutcuk", "arvencik"],
  Kullanim: "",
  Aciklama: "",
  Kategori: "-",
  Extend: true,

  /**
  * @param {Client} client 
  */
  onLoad: function (client) {
    client.on("messageCreate", async (message) => {
      if (!message || !message.author || message.author.bot) return;
      if (message.channel && message.channel.name == "yetkili-paneli") {
        message.delete().catch(err => { })
      }
    })
    client.on("interactionCreate", async (i) => {
      const member = i.guild && i.user ? i.guild.members.cache.get(i.user.id) : null;
      if (!member || !member.id) return;

      // Modal Submit Handler - Underworld Sebebi
      if (i.isModalSubmit() && i.customId.startsWith('underworld_sebep_modal_')) {
        try {
          const sebep = i.fields.getTextInputValue('underworld_sebep_input')

          if (!sebep || sebep.length < 3) {
            return i.reply({ embeds: [new genEmbed().setDescription(`Geçerli bir sebep girilmediğinden dolayı işlem iptal edildi. (Minimum 3 karakter)`)], flags: MessageFlags.Ephemeral })
          }

          const memberIds = i.customId.replace('underworld_sebep_modal_', '').split('_').filter(id => id && typeof id === 'string')
          const members = memberIds.map(userId => {
            const m = i.guild.members.cache.get(userId);
            return m && m.id ? m : null;
          }).filter(m => m)

          if (members.length === 0) {
            return i.reply({ embeds: [new genEmbed().setDescription(`Üye bulunamadı. Lütfen tekrar deneyin.`)], flags: MessageFlags.Ephemeral })
          }

          await i.deferReply({ flags: MessageFlags.Ephemeral })

          // Her seçilen üye için underworld işlemi
          for (const uye of members) {
            const sunucudabul = uye && uye.id ? i.guild.members.cache.get(uye.id) : null;
            if (sunucudabul) {
              uye.removeStaff()
              uye.dangerRegistrant()
              await uye.addPunitives(8, i.member, sebep, i, undefined, false, false, 0)
            } else if (uye && uye.id) {
              let cezano = await Punitives.countDocuments()
              cezano = cezano == 0 ? 1 : cezano + 1
              let ceza = new Punitives({
                No: cezano,
                Member: uye.id,
                Staff: i.member.id,
                Type: "Underworld",
                Reason: sebep,
                Date: Date.now()
              })
              ceza.save().catch(err => { })
              let findedChannel = i.guild.kanalBul("underworld-log")
              if (findedChannel) findedChannel.send({ embeds: [new genEmbed().setFooter(`${i.guild.name ? `${i.guild.name} •` : ''} Ceza Numarası: #${cezano}`, i.guild.name ? i.guild.iconURL({}) : (uye.avatarURL ? uye.avatarURL({}) : null)).setDescription(`${uye.toString()} üyesine, <t:${String(Date.now()).slice(0, 10)}:R> **${sebep}** nedeniyle ${i.member} tarafından ceza-i işlem uygulandı.`)] })
              await Users.updateOne({ _id: i.member.id }, { $inc: { "Uses.Underworld": 1 } }, { upsert: true })
            }
          }

          if (Number(ayarlar.banLimit)) {
            if (!i.member.permissions.has(PermissionFlagsBits.Administrator) && !ayarlar.staff.includes(i.member.id) && !roller.kurucuRolleri.some(oku => i.member.roles.cache.has(oku))) {
              let guardSettings = await GUARD_SETTINGS.findOne({ guildID: i.guild.id })
              getLimit.set(`${i.member.id}`, (Number(getLimit.get(`${i.member.id}`) || 0)) + 1)
              setTimeout(() => {
                getLimit.set(`${i.member.id}`, (Number(getLimit.get(`${i.member.id}`) || 0)) - 1)
              }, ms(guardSettings?.actionLimits?.ban?.time || "5m"))
            }
          }

          await i.editReply({
            embeds: [new genEmbed().setDescription(`${i.guild.emojiGöster(emojiler.Onay) || "✅"} Başarıyla ${members.length} üye(ye) **${sebep}** sebebiyle Underworld cezası verildi.`).setFooter({ text: `${members.map(m => m.user.displayName || m.user.username).join(", ")}` })]
          })
        } catch (err) {
          try {
            if (i.deferred || i.replied) {
              await i.editReply({ embeds: [new genEmbed().setDescription(`Bir hata oluştu: ${err.message}`)] }).catch(() => { })
            } else {
              await i.reply({ embeds: [new genEmbed().setDescription(`Bir hata oluştu: ${err.message}`)], flags: MessageFlags.Ephemeral }).catch(() => { })
            }
          } catch (replyErr) {
          }
        }
        return
      }

      // Modal Submit Handler - Uyarı Sebebi
      if (i.isModalSubmit() && i.customId.startsWith('uyari_sebep_modal_')) {
        try {
          const sebep = i.fields.getTextInputValue('uyari_sebep_input')

          if (!sebep || sebep.length < 3) {
            return i.reply({ embeds: [new genEmbed().setDescription(`Geçerli bir sebep girilmediğinden dolayı işlem iptal edildi. (Minimum 3 karakter)`)], flags: MessageFlags.Ephemeral })
          }

          // Üye ID'lerini customId'den çıkar
          const memberIds = i.customId.replace('uyari_sebep_modal_', '').split('_').filter(id => id.length > 0)
          const members = memberIds.map(userId => i.guild.members.cache.get(userId)).filter(m => m)

          if (members.length === 0) {
            return i.reply({ embeds: [new genEmbed().setDescription(`Üye bulunamadı. Lütfen tekrar deneyin.`)], flags: MessageFlags.Ephemeral })
          }

          await i.deferReply({ flags: MessageFlags.Ephemeral })


          for (const uye of members) {
            if (!uye || !uye.id) continue;
            let lastWarn = await Punitives.find({ Member: uye.id, Type: "Uyarılma" })
            let checkRoles = [...roller.Yetkiler, ...roller.jailHammer, ...roller.üstYönetimRolleri, ...roller.yönetimRolleri, ...roller.altYönetimRolleri, ...roller.kurucuRolleri]

            if (!checkRoles.some(x => uye.roles.cache.has(x)) && !uye.permissions.has(PermissionFlagsBits.Administrator) && lastWarn.length >= 3) {
              if (roller.jailHammer.some(oku => i.member.roles.cache.has(oku)) || roller.üstYönetimRolleri.some(oku => i.member.roles.cache.has(oku)) || roller.altYönetimRolleri.some(oku => i.member.roles.cache.has(oku)) || roller.kurucuRolleri.some(oku => i.member.roles.cache.has(oku)) || roller.yönetimRolleri.some(oku => i.member.roles.cache.has(oku)) || i.member.permissions.has(PermissionFlagsBits.Administrator)) {
                if (Number(ayarlar.jailLimit) && client.fetchJailLimit.get(i.member.id) >= ayarlar.jailLimit) {
                  await uye.addPunitives(6, i.member, sebep, i, undefined, false, false, 1)
                  continue
                }
                if (uye.removeStaff) uye.removeStaff()
                if (uye.dangerRegistrant) uye.dangerRegistrant()
                await uye.addPunitives(3, i.member, "Gereğinden fazla uyarı cezası bulunmak!" + ` (${sebep})`, i, undefined, false, false, 1)
                continue
              }
            }
            if (uye.addPunitives) await uye.addPunitives(6, i.member, sebep, i, undefined, false, false, 0)
          }

          await i.editReply({
            embeds: [new genEmbed().setDescription(`${i.guild.emojiGöster(emojiler.Onay) || "✅"} Başarıyla ${members.length} üye(ye) **${sebep}** sebebiyle uyarı verildi.`).setFooter({ text: `${members.map(m => m.user.displayName || m.user.username).join(", ")}` })]
          })
        } catch (err) {
          try {
            if (i.deferred || i.replied) {
              await i.editReply({ embeds: [new genEmbed().setDescription(`Bir hata oluştu: ${err.message}`)] }).catch(() => { })
            } else {
              await i.reply({ embeds: [new genEmbed().setDescription(`Bir hata oluştu: ${err.message}`)], flags: MessageFlags.Ephemeral }).catch(() => { })
            }
          } catch (replyErr) {
          }
        }
        return
      }
      if (i.values == "ygeçmiş") {
        i.reply({ embeds: [new genEmbed().setDescription(`Bulunduğunuz ${i.guild.channels.cache.get(i.channelId)} kanalına lütfen yetkili geçmişi sorgulanacak bir üye belirtin.`).setFooter("30 saniye içinde iptal olcaktır.")], flags: MessageFlags.Ephemeral })
        var filter = (msg) => msg.author.id == i.user.id
        let collector = i.channel.createMessageCollector({ filter: filter, max: 1, time: 30000, errors: ["time"] })
        collector.on("collect", async (msg) => {
          let message = msg
          if (!msg || !msg.content || msg.content.length < 0) return i.editReply({ embeds: [new genEmbed().setDescription(`Üye belirtmeyi boş bırakamazsın.`)] });
          let uye = msg.mentions && msg.mentions.members ? msg.mentions.members.first() : null;
          if (!uye && i.guild && i.guild.members && i.guild.members.cache) uye = i.guild.members.cache.get(msg.content)
          if (!uye || !uye.id) return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Böyle bir üye bulunamadı.`)] });
          if (uye && uye.user && uye.user.bot) return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.bot}`)] });
          Users.findOne({ _id: uye.id }, async (err, res) => {
            if (!res || !uye.user) return i.editReply({ embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli yetkilinin yükseltim geçmiş bilgisi bulunamadı.`)] })
            if (!res.StaffLogs) return i.editReply({ embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli yetkilinin yükseltim geçmiş bilgisi bulunamadı.`)] })
            let pages = res.StaffLogs.sort((a, b) => b.Date - a.Date).chunk(20);
            var currentPage = 1
            if (!pages || !pages.length || !pages[currentPage - 1]) return i.editReply({ embeds: [new genEmbed().setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setDescription(`${uye} isimli yetkilinin yükseltim geçmiş bilgisi bulunamadı.`)] })
            let embed = new genEmbed().setColor("White").setAuthor({ name: uye.user.displayName || uye.user.username, iconURL: uye.user.avatarURL({}) }).setFooter({ text: `${ayarlar.serverName ? ayarlar.serverName : (message.guild ? message.guild.name : "Sunucu")} • ${currentPage} / ${pages.length} • Diğer Sayfalar Yetkili Analiz Komutunda`, iconURL: message.guild ? message.guild.iconURL({}) : undefined })

            const curPage = await i.editReply({
              embeds: [embed.setDescription(`${pages[currentPage - 1].map((x, index) => `** ${index + 1} ** ${(message.guild && message.guild.roles.cache.get(x.Role)) ? message.guild.roles.cache.get(x.Role) : "@Rol Bulunamadı"} <t:${Number(String(x.Date).substring(0, 10))}:R> [**${x.Process}**] (<@${x.Author}>)`).join("\n")}`)],
              components: [], fetchReply: true,
            })
          })
        })


      }
      if (i.values == "istifa") {
        let data = await Users.findOne({ _id: member.id })
        if (!data) return i.reply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} İstifa verebilmen için önce bir yetkin olmalı :)`)], flags: MessageFlags.Ephemeral });
        if (data && !data.Staff) return i.reply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} İstifa verebilmen için önce bir yetkin olmalı :)`)], flags: MessageFlags.Ephemeral });
        if (data && data.Staff) {
          member.removeStaff()
          let yetkiliRol = i.guild.roles.cache.get(roller.altilkyetki);
          i.reply({ embeds: [new genEmbed().setDescription(`${i.guild.emojiGöster(emojiler.Onay)} Başarıyla üzerinizde bulunan ${member.roles.cache.filter(rol => yetkiliRol.position <= rol.position && rol.id != roller.boosterRolü).map(x => x).join(",")} rolleri üzerinizden alındı ve yetkiniz sistemsel olarak çekildi.`).setFooter(`Bu işin dönüşü yok.`)], flags: MessageFlags.Ephemeral })
          await member.roles.remove(member.roles.cache.filter(rol => yetkiliRol.position <= rol.position && rol.id != roller.boosterRolü)).catch(err => { });
        }

      }
      if (i.values == "cezabilgisi") {
        i.reply({ embeds: [new genEmbed().setDescription(`Bulunduğunuz ${i.guild.channels.cache.get(i.channelId)} kanalına lütfen ceza bilgisi getirelecek ceza numarası giriniz.`).setFooter("30 saniye içinde iptal olcaktır.")], flags: MessageFlags.Ephemeral })
        var filter = (msg) => msg.author.id == i.user.id
        let collector = i.channel.createMessageCollector({ filter: filter, max: 1, time: 30000, errors: ["time"] })
        collector.on("collect", async (collect) => {
          if (!collect.content || collect.content.length < 0) return i.editReply({ embeds: [new genEmbed().setDescription(`Ceza numarası belirtmeyi boş bırakamazsın.`)] });
          if (!Number(collect.content)) return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Ceza numarası yerine rakam girmemelisin!`)] });
          let res = await Punitives.findOne({ No: collect.content })
          if (!res) return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Böyle bir ceza numarasına ait bir ceza bulunamadı.`)] });
          collect.delete().catch(err => { })
          let cezalanan = await client.getUser(res.Member);
          let cezalananbilgi;
          if (cezalanan != `**Bulunamayan Üye**` && cezalanan.username) cezalananbilgi = `${cezalanan} (**${cezalanan.id}**)`;
          if (!cezalananbilgi) cezalananbilgi = "<@" + res.Member + ">" + `(**${res.Member}**)`
          // Ceza Veren Üye
          let yetkili = await client.getUser(res.Staff);
          let yetkilibilgi;
          if (yetkili != `**Bulunamayan Üye**` && yetkili.username) yetkilibilgi = `${yetkili} (**${yetkili.id}**)`;
          if (!yetkilibilgi) yetkilibilgi = "Bilinmiyor"
          // Manuel Komut İle Kaldırıldıysa
          let kaldırılmadurumu;
          if (!res.Remover) kaldırılmadurumu = ``
          if (res.Remover) kaldırılmadurumu = "• Ceza'yı Kaldıran: " + `${await client.getUser(res.Remover) ? i.guild.members.cache.get(res.Remover) ? i.guild.members.cache.get(res.Remover) : `<@${res.Remover}> (**${res.Remover}**)` : `<@${res.Remover}> (**${res.Remover}**)`}`
          i.editReply({
            embeds: [new genEmbed().setDescription(`**Ceza Detayı** (**#${res.No}/${res.Type}**)
• Üye Bilgisi: ${cezalanan}
• Yetkili Bilgisi: ${yetkili}
• Ceza Tarihi: **${tarihsel(res.Date)}**
• Ceza Süresi: **${res.Duration ? moment.duration(res.Duration - res.Date).format('Y [Yıl,] M [Ay,] d [Gün,] h [Saat,] m [Dakika] ') : "Kalıcı"}**
• Ceza Durumu: **${res.Active == true ? `Aktif ${i.guild.emojiGöster(emojiler.onay)}` : `Aktif Değil ${i.guild.emojiGöster(emojiler.red)} `}**
${kaldırılmadurumu}`).addFields({ name: `Ceza Sebepi`, value: `**${res.Reason}**` })]
          })
        })
      }
      if (i.values == "cezakontrol") {
        const cezaSelectMenu = new UserSelectMenuBuilder()
          .setCustomId('cezakontrol_user_select')
          .setPlaceholder('Ceza kontrolü yapılacak üye(leri) seçiniz...')
          .setMinValues(1)
          .setMaxValues(1)

        const cancelButton = new ButtonBuilder()
          .setCustomId('cezakontrol_cancel')
          .setLabel('İptal Et')
          .setStyle(ButtonStyle.Danger)

        const iptalEmoji = i.guild.emojiGöster(emojiler.Iptal)
        if (iptalEmoji) {
          if (typeof iptalEmoji === 'string') cancelButton.setEmoji(iptalEmoji)
          else if (iptalEmoji.id) cancelButton.setEmoji(iptalEmoji.id)
          else if (iptalEmoji.name) cancelButton.setEmoji(iptalEmoji.name)
          else cancelButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
        } else {
          cancelButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
        }

        const row1 = new ActionRowBuilder().addComponents(cezaSelectMenu)
        const row2 = new ActionRowBuilder().addComponents(cancelButton)

        await i.reply({
          embeds: [new genEmbed().setDescription(`Ceza kontrolü yapılacak üyeyi seçiniz.`).setFooter("30 saniye içinde iptal olacaktır.")],
          components: [row1, row2],
          flags: MessageFlags.Ephemeral
        })

        const filter = (interaction) => interaction.user.id === i.user.id
        const collector = i.channel.createMessageComponentCollector({ filter, time: 30000, max: 3 })

        collector.on('collect', async (interaction) => {
          try {
            if (interaction.isUserSelectMenu() && interaction.customId === 'cezakontrol_user_select') {
              const selectedUsers = interaction.values
              const uye = i.guild.members.cache.get(selectedUsers[0])

              if (!uye) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Böyle bir üye bulunamadı.`)] })
              }

              if (uye.user.bot) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.bot}`)] })
              }

              await interaction.deferUpdate()

              let Cezalar = await Punitives.find({ Member: uye.id })
              let data = [["ID", "🔵", "Ceza Tarihi", "Ceza Türü", "Ceza Sebebi"]]
              data = data.concat(Cezalar.sort((a, b) => b.Date - a.Date).slice(0, 10).map(value => {
                return [
                  `#${value.No}`,
                  `${value.Active == true ? `${interaction.guild.emojiGöster(emojiler.onay)}` : `${interaction.guild.emojiGöster(emojiler.red)} `}`,
                  `${tarihsel(value.Date)}`,
                  `${value.Type}`,
                  `${value.Reason}`
                ]
              }))

              let veriler = table.table(data, {
                columns: { 0: { paddingLeft: 1 }, 1: { paddingLeft: 1 }, 2: { paddingLeft: 1 }, 3: { paddingLeft: 1, paddingRight: 1 }, },
                border: table.getBorderCharacters(`void`),
                drawHorizontalLine: function (index, size) {
                  return index === 0 || index === 1 || index === size
                }
              })

              if (!await Punitives.findOne({ Member: uye.id })) {
                return i.editReply({ embeds: [new genEmbed().setDescription(`${i.guild.emojiGöster(emojiler.Onay)} ${uye} isimli üyesine ait herhangi bir şekilde ceza bulunamadı.`)] })
              }

              await i.editReply({
                embeds: [],
                content: `Aşağıda ${uye} kişisine ait cezalar son 10 ceza listelenmektedir. (Detaylı Bilgi: **${global.sistem.botSettings.Prefixs[0]}cezalar <@${uye.id}>**)\n******${veriler}******`
              })
            }

            if (interaction.isButton() && interaction.customId === 'cezakontrol_cancel') {
              await interaction.deferUpdate()
              await i.editReply({
                embeds: [new genEmbed().setDescription(`İşlem iptal edildi.`)],
                components: []
              })
            }
          } catch (err) {
            try {
              if (interaction && !interaction.replied && !interaction.deferred) {
                await interaction.deferUpdate().catch(() => { })
              }
              await i.editReply({ embeds: [new genEmbed().setDescription(`Bir hata oluştu: ${err.message}`)] }).catch(() => { })
            } catch (editErr) {
            }
          }
        })

        collector.on('end', (collected, reason) => {
          if (reason === 'time' && collected.size === 0) {
            i.editReply({ embeds: [new genEmbed().setDescription(`Süre dolduğu için işlem iptal edildi.`)], components: [] }).catch(() => { })
          }
        })
      }
      if (i.values == "reklam") {
        if (!roller.jailHammer.some(oku => member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => member.roles.cache.has(oku)) && !member.permissions.has(PermissionFlagsBits.Administrator)) return i.reply({ embeds: [new genEmbed().setDescription(`${cevaplar.noyt}`)], flags: MessageFlags.Ephemeral })

        const reklamSelectMenu = new UserSelectMenuBuilder()
          .setCustomId('reklam_user_select')
          .setPlaceholder('Reklam cezası verilecek üye(leri) seçiniz...')
          .setMinValues(1)
          .setMaxValues(10)

        const cancelButton = new ButtonBuilder()
          .setCustomId('reklam_cancel')
          .setLabel('İptal Et')
          .setStyle(ButtonStyle.Danger)

        const iptalEmoji = i.guild.emojiGöster(emojiler.Iptal)
        if (iptalEmoji) {
          if (typeof iptalEmoji === 'string') cancelButton.setEmoji(iptalEmoji)
          else if (iptalEmoji.id) cancelButton.setEmoji(iptalEmoji.id)
          else if (iptalEmoji.name) cancelButton.setEmoji(iptalEmoji.name)
          else cancelButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
        } else {
          cancelButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
        }

        const row1 = new ActionRowBuilder().addComponents(reklamSelectMenu)
        const row2 = new ActionRowBuilder().addComponents(cancelButton)

        await i.reply({
          embeds: [new genEmbed().setDescription(`Reklam cezası verilecek üye(leri) seçiniz. Birden fazla üye seçebilirsiniz.`).setFooter("30 saniye içinde iptal olacaktır.")],
          components: [row1, row2],
          flags: MessageFlags.Ephemeral
        })

        const filter = (interaction) => interaction.user.id === i.user.id
        const collector = i.channel.createMessageComponentCollector({ filter, time: 30000, max: 3 })

        collector.on('collect', async (interaction) => {
          try {
            if (interaction.isUserSelectMenu() && interaction.customId === 'reklam_user_select') {
              const selectedUsers = interaction.values
              const members = selectedUsers.map(userId => i.guild.members.cache.get(userId)).filter(m => m)

              if (members.length === 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Geçerli bir üye seçilmedi.`)] })
              }

              const botMembers = members.filter(m => m.user && m.user.bot)
              if (botMembers.length > 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.bot}`)] })
              }

              if (members.some(m => m.id === i.user.id)) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.kendi}`)] })
              }

              const higherMembers = members.filter(m => i.member && i.member.roles && m.roles && i.member.roles.highest.position <= m.roles.highest.position)
              if (higherMembers.length > 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.yetkiust}`)] })
              }

              // Aktif ceza kontrolü
              for (const uye of members) {
                if (await Jail.findById(uye.id)) {
                  await interaction.deferUpdate()
                  return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Belirtilen ${uye} üyesinin aktif bir cezalandırılması mevcut.`)] })
                }
              }

              await interaction.deferUpdate()
              await i.editReply({ embeds: [new genEmbed().setDescription(`${i.guild.emojiGöster(emojiler.Onay) || "✅"} İşlem yapılıyor...`)] })

              // Her seçilen üye için reklam cezası
              for (const uye of members) {
                uye.removeStaff()
                uye.dangerRegistrant()
                if (Number(ayarlar.reklamLimit)) {
                  if (!i.member.permissions.has(PermissionFlagsBits.Administrator) && !ayarlar.staff.includes(i.member.id) && !roller.kurucuRolleri.some(oku => i.member.roles.cache.has(oku))) {
                    let guardSettings = await GUARD_SETTINGS.findOne({ guildID: i.guild.id })
                    getLimit.set(`${i.member.id}`, (Number(getReklamLimit.get(`${i.member.id}`) || 0)) + 1)
                    setTimeout(() => {
                      getLimit.set(`${i.member.id}`, (Number(getReklamLimit.get(`${i.member.id}`) || 0)) - 1)
                    }, ms(guardSettings?.actionLimits?.member?.time || "5m"))
                  }
                }
                await uye.addPunitives(3, i.member, "Sunucu içerisinde reklam yapmak!", i, undefined, false, false, 0)
              }

              await i.editReply({
                embeds: [new genEmbed().setDescription(`${i.guild.emojiGöster(emojiler.Onay) || "✅"} Başarıyla ${members.length} üye(ye) reklam cezası verildi.`).setFooter({ text: `${members.map(m => m.user.displayName || m.user.username).join(", ")}` })]
              })
            }

            if (interaction.isButton() && interaction.customId === 'reklam_cancel') {
              await interaction.deferUpdate()
              await i.editReply({
                embeds: [new genEmbed().setDescription(`İşlem iptal edildi.`)],
                components: []
              })
            }
          } catch (err) {
            try {
              if (interaction && !interaction.replied && !interaction.deferred) {
                await interaction.deferUpdate().catch(() => { })
              }
              await i.editReply({ embeds: [new genEmbed().setDescription(`Bir hata oluştu: ${err.message}`)] }).catch(() => { })
            } catch (editErr) {
            }
          }
        })

        collector.on('end', (collected, reason) => {
          if (reason === 'time' && collected.size === 0) {
            i.editReply({ embeds: [new genEmbed().setDescription(`Süre dolduğu için işlem iptal edildi.`)], components: [] }).catch(() => { })
          }
        })
      }
      if (i.values == "uyari") {
        try {
          if (!roller.warnHammer.some(oku => member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => member.roles.cache.has(oku)) && !member.permissions.has(PermissionFlagsBits.Administrator)) return i.reply({ embeds: [new genEmbed().setDescription(`${cevaplar.noyt}`)], flags: MessageFlags.Ephemeral })

          const userSelectMenu = new UserSelectMenuBuilder()
            .setCustomId('uyari_user_select')
            .setPlaceholder('Uyarılacak üye(leri) seçiniz...')
            .setMinValues(1)
            .setMaxValues(10)

          const cancelButton = new ButtonBuilder()
            .setCustomId('uyari_cancel')
            .setLabel('İptal Et')
            .setStyle(ButtonStyle.Danger)

          const iptalEmoji = i.guild.emojiGöster(emojiler.Iptal)
          if (iptalEmoji) {
            if (typeof iptalEmoji === 'string') {
              cancelButton.setEmoji(iptalEmoji)
            } else if (iptalEmoji.id) {
              // Emoji objesi ise ID'yi string olarak kullan
              cancelButton.setEmoji(iptalEmoji.id)
            } else if (iptalEmoji.name) {
              // Sadece isim varsa
              cancelButton.setEmoji(iptalEmoji.name)
            } else {
              // Hiçbiri yoksa default emoji
              cancelButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
            }
          } else {
            cancelButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
          }

          const row1 = new ActionRowBuilder().addComponents(userSelectMenu)
          const row2 = new ActionRowBuilder().addComponents(cancelButton)

          await i.reply({
            embeds: [new genEmbed().setDescription(`Uyarılacak üye(leri) seçiniz. Birden fazla üye seçebilirsiniz.`).setFooter("30 saniye içinde iptal olacaktır.")],
            components: [row1, row2],
            flags: MessageFlags.Ephemeral
          }).catch(() => { })
        } catch (error) {
          return i.reply({ embeds: [new genEmbed().setDescription(`Bir hata oluştu: ${error.message}`)], flags: MessageFlags.Ephemeral }).catch(() => { })
        }

        const filter = (interaction) => interaction.user.id === i.user.id
        const collector = i.channel.createMessageComponentCollector({ filter, time: 30000, max: 3 })

        collector.on('collect', async (interaction) => {
          try {
            if (interaction.isUserSelectMenu() && interaction.customId === 'uyari_user_select') {
              const selectedUsers = interaction.values
              const members = selectedUsers.map(userId => i.guild.members.cache.get(userId)).filter(m => m)

              if (members.length === 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Geçerli bir üye seçilmedi.`)] })
              }

              // Bot kontrolü
              const botMembers = members.filter(m => m.user && m.user.bot)
              if (botMembers.length > 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.bot}`)] })
              }

              // Kendini uyarma kontrolü
              if (members.some(m => m.id === i.user.id)) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.kendi}`)] })
              }

              // Yetki kontrolü
              const higherMembers = members.filter(m => i.member && i.member.roles && m.roles && i.member.roles.highest.position <= m.roles.highest.position)
              if (higherMembers.length > 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.yetkiust}`)] })
              }

              // Sebep isteme - Modal ile (deferUpdate yapmadan direkt modal aç)
              const sebepModal = new ModalBuilder()
                .setCustomId(`uyari_sebep_modal_${members.map(m => m.id).join('_')}`)
                .setTitle('Uyarı Sebebi')

              const sebepInput = new TextInputBuilder()
                .setCustomId('uyari_sebep_input')
                .setLabel('Uyarı Sebebi')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder(`${members.map(m => m.user.displayName || m.user.username).join(", ")} üye(ler)ine uyarı sebebini yazın...`)
                .setRequired(true)
                .setMinLength(3)
                .setMaxLength(500)

              const sebepRow = new ActionRowBuilder().addComponents(sebepInput)
              sebepModal.addComponents(sebepRow)

              // Modal'ı direkt aç, deferUpdate yapma
              await interaction.showModal(sebepModal).catch(() => { })
            }

            if (interaction.isButton() && interaction.customId === 'uyari_cancel') {
              await interaction.deferUpdate()
              await i.editReply({
                embeds: [new genEmbed().setDescription(`İşlem iptal edildi.`)],
                components: []
              })
            }
          } catch (err) {
            try {
              if (interaction && !interaction.replied && !interaction.deferred) {
                await interaction.deferUpdate().catch(() => { })
              }
              await i.editReply({ embeds: [new genEmbed().setDescription(`Bir hata oluştu: ${err.message}`)] }).catch(() => { })
            } catch (editErr) {
            }
          }
        })

        collector.on('end', (collected, reason) => {
          if (reason === 'time' && collected.size === 0) {
            i.editReply({ embeds: [new genEmbed().setDescription(`Süre dolduğu için işlem iptal edildi.`)], components: [] }).catch(() => { })
          }
        })
      }


      if (i.values == "underworld") {
        if (!roller.banHammer.some(oku => member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => member.roles.cache.has(oku)) && !member.permissions.has(PermissionFlagsBits.Administrator)) return i.reply({ embeds: [new genEmbed().setDescription(`${cevaplar.noyt}`)], flags: MessageFlags.Ephemeral })

        const underworldSelectMenu = new UserSelectMenuBuilder()
          .setCustomId('underworld_user_select')
          .setPlaceholder('Underworld\'e gönderilecek üye(leri) seçiniz...')
          .setMinValues(1)
          .setMaxValues(10)

        const cancelButton = new ButtonBuilder()
          .setCustomId('underworld_cancel')
          .setLabel('İptal Et')
          .setStyle(ButtonStyle.Danger)

        const iptalEmoji = i.guild.emojiGöster(emojiler.Iptal)
        if (iptalEmoji) {
          if (typeof iptalEmoji === 'string') cancelButton.setEmoji(iptalEmoji)
          else if (iptalEmoji.id) cancelButton.setEmoji(iptalEmoji.id)
          else if (iptalEmoji.name) cancelButton.setEmoji(iptalEmoji.name)
          else cancelButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
        } else {
          cancelButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
        }

        const row1 = new ActionRowBuilder().addComponents(underworldSelectMenu)
        const row2 = new ActionRowBuilder().addComponents(cancelButton)

        await i.reply({
          embeds: [new genEmbed().setDescription(`Underworld'e gönderilecek üye(leri) seçiniz. Birden fazla üye seçebilirsiniz.`).setFooter("30 saniye içinde iptal olacaktır.")],
          components: [row1, row2],
          flags: MessageFlags.Ephemeral
        })

        const filter = (interaction) => interaction.user.id === i.user.id
        const collector = i.channel.createMessageComponentCollector({ filter, time: 30000, max: 3 })

        collector.on('collect', async (interaction) => {
          try {
            if (interaction.isUserSelectMenu() && interaction.customId === 'underworld_user_select') {
              const selectedUsers = interaction.values
              const members = selectedUsers.map(userId => i.guild.members.cache.get(userId)).filter(m => m)

              if (members.length === 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Geçerli bir üye seçilmedi.`)] })
              }

              const botMembers = members.filter(m => m.user && m.user.bot)
              if (botMembers.length > 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.bot}`)] })
              }

              if (members.some(m => m.id === i.user.id)) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.kendi}`)] })
              }

              const higherMembers = members.filter(m => i.member && i.member.roles && m.roles && i.member.roles.highest.position <= m.roles.highest.position)
              if (higherMembers.length > 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.yetkiust}`)] })
              }

              // Yetkili kontrolü
              const yetkiliMembers = members.filter(m => roller.Yetkiler.some(oku => m.roles.cache.has(oku)) && !i.member.permissions.has(PermissionFlagsBits.Administrator) && !roller.kurucuRolleri.some(oku => i.member.roles.cache.has(oku)))
              if (yetkiliMembers.length > 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.yetkilinoban}`)] })
              }

              // Limit kontrolü
              if (getUnderLimit.get(i.member.id) >= ayarlar.banLimit) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Underworld için yeterli limite sahip değilsin.`)] })
              }

              // Aktif ceza kontrolü
              for (const uye of members) {
                let bul = await Punitives.findOne({ Member: uye.id, Type: "Underworld", Active: true })
                if (bul) {
                  await interaction.deferUpdate()
                  return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Belirtilen ${uye} isimli üyenin aktif bir **Underworld** cezası bulunmakta.`)] })
                }
              }

              // Modal ile sebep isteme
              const sebepModal = new ModalBuilder()
                .setCustomId(`underworld_sebep_modal_${members.map(m => m.id).join('_')}`)
                .setTitle('Underworld Sebebi')

              const sebepInput = new TextInputBuilder()
                .setCustomId('underworld_sebep_input')
                .setLabel('Underworld Sebebi')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder(`${members.map(m => m.user.displayName || m.user.username).join(", ")} üye(ler)ini Underworld'e gönderme sebebini yazın...`)
                .setRequired(true)
                .setMinLength(3)
                .setMaxLength(500)

              const sebepRow = new ActionRowBuilder().addComponents(sebepInput)
              sebepModal.addComponents(sebepRow)

              await interaction.showModal(sebepModal).catch(err => {
              })
            }

            if (interaction.isButton() && interaction.customId === 'underworld_cancel') {
              await interaction.deferUpdate()
              await i.editReply({
                embeds: [new genEmbed().setDescription(`İşlem iptal edildi.`)],
                components: []
              })
            }
          } catch (err) {
            try {
              if (interaction && !interaction.replied && !interaction.deferred) {
                await interaction.deferUpdate().catch(() => { })
              }
              await i.editReply({ embeds: [new genEmbed().setDescription(`Bir hata oluştu: ${err.message}`)] }).catch(() => { })
            } catch (editErr) {
            }
          }
        })

        collector.on('end', (collected, reason) => {
          if (reason === 'time' && collected.size === 0) {
            i.editReply({ embeds: [new genEmbed().setDescription(`Süre dolduğu için işlem iptal edildi.`)], components: [] }).catch(() => { })
          }
        })
      }


      if (i.values == "gg") {
        if (!roller.jailHammer.some(oku => member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => member.roles.cache.has(oku)) && !member.permissions.has(PermissionFlagsBits.Administrator)) return i.reply({ embeds: [new genEmbed().setDescription(`${cevaplar.noyt}`)], flags: MessageFlags.Ephemeral })

        const jailSelectMenu = new UserSelectMenuBuilder()
          .setCustomId('jail_user_select')
          .setPlaceholder('Cezalandırılacak üye(leri) seçiniz...')
          .setMinValues(1)
          .setMaxValues(10)

        const cancelButton = new ButtonBuilder()
          .setCustomId('jail_cancel')
          .setLabel('İptal Et')
          .setStyle(ButtonStyle.Danger)

        const iptalEmoji = i.guild.emojiGöster(emojiler.Iptal)
        if (iptalEmoji) {
          if (typeof iptalEmoji === 'string') cancelButton.setEmoji(iptalEmoji)
          else if (iptalEmoji.id) cancelButton.setEmoji(iptalEmoji.id)
          else if (iptalEmoji.name) cancelButton.setEmoji(iptalEmoji.name)
          else cancelButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
        } else {
          cancelButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
        }

        const row1 = new ActionRowBuilder().addComponents(jailSelectMenu)
        const row2 = new ActionRowBuilder().addComponents(cancelButton)

        await i.reply({
          embeds: [new genEmbed().setDescription(`Cezalandırılacak üye(leri) seçiniz. Birden fazla üye seçebilirsiniz.`).setFooter("30 saniye içinde iptal olacaktır.")],
          components: [row1, row2],
          flags: MessageFlags.Ephemeral
        })

        const filter = (interaction) => interaction.user.id === i.user.id
        const collector = i.channel.createMessageComponentCollector({ filter, time: 30000, max: 3 })

        collector.on('collect', async (interaction) => {
          try {
            if (interaction.isUserSelectMenu() && interaction.customId === 'jail_user_select') {
              const selectedUsers = interaction.values
              const members = selectedUsers.map(userId => i.guild.members.cache.get(userId)).filter(m => m)

              if (members.length === 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Geçerli bir üye seçilmedi.`)] })
              }

              const botMembers = members.filter(m => m.user && m.user.bot)
              if (botMembers.length > 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.bot}`)] })
              }

              if (members.some(m => m.id === i.user.id)) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.kendi}`)] })
              }

              const higherMembers = members.filter(m => i.member && i.member.roles && m.roles && i.member.roles.highest.position <= m.roles.highest.position)
              if (higherMembers.length > 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.yetkiust}`)] })
              }

              // Aktif ceza kontrolü
              for (const uye of members) {
                if (await Jail.findById(uye.id)) {
                  await interaction.deferUpdate()
                  return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Belirtilen ${uye} üyesinin aktif bir cezalandırılması mevcut.`)] })
                }
              }

              // Limit kontrolü
              if (getLimit.get(i.member.id) >= ayarlar.jailLimit) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`Limit doldu (${getLimit.get(i.member.id) || 0} / ${ayarlar.jailLimit})`)] })
              }

              await interaction.deferUpdate()

              // Sebep seçimi için StringSelectMenu
              const sebeps = [
                { label: "Kışkırtma, Trol ve Dalgacı Davranış", description: "3 Gün", emoji: "1️⃣", value: "1", date: "3d", type: 3 },
                { label: `Ortamı (${ayarlar.serverName}) Kötülemek`, description: "5 Gün", emoji: "2️⃣", value: "2", date: "5d", type: 3 },
                { label: "Küfür, Argo, Hakaret ve Rahatsız Edici Davranış", description: "1 Gün", emoji: "3️⃣", value: "3", date: "1d", type: 3 },
                { label: "Sunucu Düzeni Ve Huzursuzluk Yaratmak", description: "4 Gün", emoji: "4️⃣", value: "4", date: "4d", type: 3 },
                { label: "Kayıt Odalarında Gereksiz Trol Yapmak", description: "3 Gün", emoji: "5️⃣", value: "5", date: "3d", type: 3 },
              ]

              const sebepSelectMenu = new StringSelectMenuBuilder()
                .setCustomId(`jail_sebep_select_${members.map(m => m.id).join('_')}`)
                .setPlaceholder('Cezalandırma sebebini seçiniz...')
                .addOptions(sebeps.map(s => ({
                  label: s.label,
                  description: s.description,
                  emoji: s.emoji,
                  value: s.value
                })))

              const sebepRow = new ActionRowBuilder().addComponents(sebepSelectMenu)

              await i.editReply({
                embeds: [new genEmbed().setDescription(`${i.guild.emojiGöster(emojiler.Cezalandırıldı) || "🔨"} ${members.map(m => m.toString()).join(", ")} üye(ler)ini hangi sebep ile cezalandırmak istiyorsun?\n${!roller.kurucuRolleri.some(x => i.member.roles.cache.has(x)) && !ayarlar.staff.includes(i.member.id) && !i.member.permissions.has(PermissionFlagsBits.Administrator) ? Number(ayarlar.jailLimit) ? `Kullanılabilir Limit: **${getLimit.get(i.member.id) || 0} / ${ayarlar.jailLimit}**` : `` : ``}`)],
                components: [sebepRow]
              })
            }

            if (interaction.isButton() && interaction.customId === 'jail_cancel') {
              await interaction.deferUpdate()
              await i.editReply({
                embeds: [new genEmbed().setDescription(`İşlem iptal edildi.`)],
                components: []
              })
            }

            // Sebep seçimi handler
            if (interaction.isStringSelectMenu() && interaction.customId.startsWith('jail_sebep_select_')) {
              const memberIds = interaction.customId.replace('jail_sebep_select_', '').split('_').filter(id => id.length > 0)
              const members = memberIds.map(userId => i.guild.members.cache.get(userId)).filter(m => m)

              const sebeps = [
                { label: "Kışkırtma, Trol, Dalgacı ve Ortam Bozucu Davranış", description: "3 Gün", value: "1", date: "3d", type: 3 },
                { label: `Ortamı (${ayarlar.serverName}) Kötülemek`, description: "5 Gün", value: "2", date: "5d", type: 3 },
                { label: "Küçümseyici Ve Aşalayıcı Davranış", description: "20 Dakika", value: "3", date: "20m", type: 3 },
                { label: "Küfür, Argo, Hakaret ve Rahatsız Edici Davranış", description: "20 Dakika", value: "4", date: "20m", type: 3 },
                { label: "Ailevi Değerlere Küfür/Hakaret", description: "15 Dakika", value: "5", date: "15m", type: 3 },
                { label: `Ortamı (${ayarlar.serverName}) Kötülemek`, description: "30 Dakika", value: "6", date: "30m", type: 3 },
                { label: "Seste Yaşanan Olayları Chat'e Yansıtmak ve Uzatmak", description: "10 Dakika", value: "7", date: "10m", type: 3 },
              ]

              const seçilenSebep = sebeps.find(x => x.value == interaction.values[0])

              if (seçilenSebep && members.length > 0) {
                await interaction.deferUpdate()

                if (Number(ayarlar.jailLimit)) {
                  if (!i.member.permissions.has(PermissionFlagsBits.Administrator) && !ayarlar.staff.includes(i.member.id) && !roller.kurucuRolleri.some(oku => i.member.roles.cache.has(oku))) {
                    let guardSettings = await GUARD_SETTINGS.findOne({ guildID: i.guild.id })
                    getLimit.set(`${i.member.id}`, (Number(getLimit.get(`${i.member.id}`) || 0)) + 1)
                    setTimeout(() => {
                      getLimit.set(`${i.member.id}`, (Number(getLimit.get(`${i.member.id}`) || 0)) - 1)
                    }, ms(guardSettings?.actionLimits?.member?.time || "5m"))
                  }
                }

                // Her seçilen üye için jail işlemi
                for (const uye of members) {
                  uye.removeStaff()
                  uye.dangerRegistrant()
                  await uye.addPunitives(seçilenSebep.type, i.member, seçilenSebep.label, i, seçilenSebep.date, false, false, 0)
                }

                await i.editReply({
                  embeds: [new genEmbed().setDescription(`${i.guild.emojiGöster(emojiler.Onay) || "✅"} Başarıyla ${members.length} üye(ye) **${seçilenSebep.label}** sebebiyle cezalandırıldı.`).setFooter({ text: `${members.map(m => m.user.displayName || m.user.username).join(", ")}` })],
                  components: []
                })
              }
            }
          } catch (err) {
            try {
              if (interaction && !interaction.replied && !interaction.deferred) {
                await interaction.deferUpdate().catch(() => { })
              }
              await i.editReply({ embeds: [new genEmbed().setDescription(`Bir hata oluştu: ${err.message}`)] }).catch(() => { })
            } catch (editErr) {
            }
          }
        })

        collector.on('end', (collected, reason) => {
          if (reason === 'time' && collected.size === 0) {
            i.editReply({ embeds: [new genEmbed().setDescription(`Süre dolduğu için işlem iptal edildi.`)], components: [] }).catch(() => { })
          }
        })
      }


      if (i.values == "gg3") {
        if (!roller.muteHammer.some(oku => member.roles.cache.has(oku)) && !roller.voiceMuteHammer.some(oku => member.roles.cache.has(oku)) && !roller.üstYönetimRolleri.some(oku => member.roles.cache.has(oku)) && !roller.altYönetimRolleri.some(oku => member.roles.cache.has(oku)) && !roller.kurucuRolleri.some(oku => member.roles.cache.has(oku)) && !roller.yönetimRolleri.some(oku => member.roles.cache.has(oku)) && !member.permissions.has(PermissionFlagsBits.Administrator)) return i.reply({ embeds: [new genEmbed().setDescription(`${cevaplar.noyt}`)], flags: MessageFlags.Ephemeral })

        const muteSelectMenu = new UserSelectMenuBuilder()
          .setCustomId('mute_user_select')
          .setPlaceholder('Susturulacak üye(leri) seçiniz...')
          .setMinValues(1)
          .setMaxValues(10)

        const cancelButton = new ButtonBuilder()
          .setCustomId('mute_cancel')
          .setLabel('İptal Et')
          .setStyle(ButtonStyle.Danger)

        const iptalEmoji = i.guild.emojiGöster(emojiler.Iptal)
        if (iptalEmoji) {
          if (typeof iptalEmoji === 'string') cancelButton.setEmoji(iptalEmoji)
          else if (iptalEmoji.id) cancelButton.setEmoji(iptalEmoji.id)
          else if (iptalEmoji.name) cancelButton.setEmoji(iptalEmoji.name)
          else cancelButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
        } else {
          cancelButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
        }

        const row1 = new ActionRowBuilder().addComponents(muteSelectMenu)
        const row2 = new ActionRowBuilder().addComponents(cancelButton)

        await i.reply({
          embeds: [new genEmbed().setDescription(`Susturulacak üye(leri) seçiniz. Birden fazla üye seçebilirsiniz.`).setFooter("30 saniye içinde iptal olacaktır.")],
          components: [row1, row2],
          flags: MessageFlags.Ephemeral
        })

        const filter = (interaction) => interaction.user.id === i.user.id
        const collector = i.channel.createMessageComponentCollector({ filter, time: 30000, max: 3 })

        collector.on('collect', async (interaction) => {
          try {
            if (interaction.isUserSelectMenu() && interaction.customId === 'mute_user_select') {
              const selectedUsers = interaction.values
              const members = selectedUsers.map(userId => i.guild.members.cache.get(userId)).filter(m => m)

              if (members.length === 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.prefix} Geçerli bir üye seçilmedi.`)] })
              }

              const botMembers = members.filter(m => m.user && m.user.bot)
              if (botMembers.length > 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.bot}`)] })
              }

              if (members.some(m => m.id === i.user.id)) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.kendi}`)] })
              }

              const higherMembers = members.filter(m => i.member && i.member.roles && m.roles && i.member.roles.highest.position <= m.roles.highest.position)
              if (higherMembers.length > 0) {
                await interaction.deferUpdate()
                return i.editReply({ embeds: [new genEmbed().setDescription(`${cevaplar.yetkiust}`)] })
              }

              await interaction.deferUpdate()

              // Chat mute ve Voice mute butonları
              const hasChatMutePerm = roller.muteHammer.some(oku => i.member.roles.cache.has(oku)) || roller.üstYönetimRolleri.some(oku => i.member.roles.cache.has(oku)) || roller.altYönetimRolleri.some(oku => i.member.roles.cache.has(oku)) || roller.kurucuRolleri.some(oku => i.member.roles.cache.has(oku)) || roller.yönetimRolleri.some(oku => i.member.roles.cache.has(oku)) || i.member.permissions.has(PermissionFlagsBits.Administrator)

              const hasVoiceMutePerm = roller.voiceMuteHammer.some(oku => i.member.roles.cache.has(oku)) || roller.üstYönetimRolleri.some(oku => i.member.roles.cache.has(oku)) || roller.altYönetimRolleri.some(oku => i.member.roles.cache.has(oku)) || roller.kurucuRolleri.some(oku => i.member.roles.cache.has(oku)) || roller.yönetimRolleri.some(oku => i.member.roles.cache.has(oku)) || i.member.permissions.has(PermissionFlagsBits.Administrator)

              let chatMuteButton = new ButtonBuilder()
                .setCustomId(`mute_chat_select_${members.map(m => m.id).join('_')}`)
                .setLabel(`Metin Kanallarında`)
                .setEmoji(i.guild.emojiGöster(emojiler.chatSusturuldu) || "🔇")
                .setStyle(ButtonStyle.Primary)
                .setDisabled(!hasChatMutePerm)

              let voiceMuteButton = new ButtonBuilder()
                .setCustomId(`mute_voice_select_${members.map(m => m.id).join('_')}`)
                .setLabel(`Ses Kanallarında`)
                .setEmoji(i.guild.emojiGöster(emojiler.sesSusturuldu) || "🔊")
                .setStyle(ButtonStyle.Primary)
                .setDisabled(!hasVoiceMutePerm)

              let iptalMuteButton = new ButtonBuilder()
                .setCustomId('mute_type_cancel')
                .setLabel('İptal Et')
                .setStyle(ButtonStyle.Danger)

              const iptalMuteEmoji = i.guild.emojiGöster(emojiler.Iptal)
              if (iptalMuteEmoji) {
                if (typeof iptalMuteEmoji === 'string') iptalMuteButton.setEmoji(iptalMuteEmoji)
                else if (iptalMuteEmoji.id) iptalMuteButton.setEmoji(iptalMuteEmoji.id)
                else if (iptalMuteEmoji.name) iptalMuteButton.setEmoji(iptalMuteEmoji.name)
                else iptalMuteButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
              } else {
                iptalMuteButton.setEmoji(appEmoji("wortex_Iptal") || "❌")
              }

              const muteTypeRow = new ActionRowBuilder().addComponents(chatMuteButton, voiceMuteButton, iptalMuteButton)

              await i.editReply({
                embeds: [new genEmbed().setDescription(`${members.map(m => m.toString()).join(", ")} üye(ler)ini hangi türde susturmak istiyorsun?`)],
                components: [muteTypeRow]
              })
            }

            if (interaction.isButton() && interaction.customId === 'mute_cancel') {
              await interaction.deferUpdate()
              await i.editReply({
                embeds: [new genEmbed().setDescription(`İşlem iptal edildi.`)],
                components: []
              })
            }

            // Chat mute veya Voice mute seçimi
            if (interaction.isButton() && (interaction.customId.startsWith('mute_chat_select_') || interaction.customId.startsWith('mute_voice_select_'))) {
              const memberIds = interaction.customId.replace('mute_chat_select_', '').replace('mute_voice_select_', '').split('_').filter(id => id.length > 0)
              const members = memberIds.map(userId => i.guild.members.cache.get(userId)).filter(m => m)
              const muteType = interaction.customId.startsWith('mute_chat_select_') ? 5 : 4

              await interaction.deferUpdate()

              const sebeps = muteType === 5 ? [
                { label: "Kışkırtma, Trol, Dalgacı ve Ortam Bozucu Davranış", description: "10 Dakika", emoji: "1️⃣", value: "1", date: "10m", type: 5 },
                { label: "Dizi, Film ve Hikayeler Hakkında Spoiler Vermek", description: "5 Dakika", emoji: "2️⃣", value: "2", date: "5m", type: 5 },
                { label: "Küçümseyici Ve Aşalayıcı Davranış", description: "20 Dakika", emoji: "3️⃣", value: "3", date: "20m", type: 5 },
                { label: "Küfür, Argo, Hakaret ve Rahatsız Edici Davranış", description: "20 Dakika", emoji: "4️⃣", value: "4", date: "20m", type: 5 },
                { label: "Ailevi Değerlere Küfür/Hakaret", description: "15 Dakika", emoji: "5️⃣", value: "5", date: "15m", type: 5 },
                { label: `Ortamı (${ayarlar.serverName}) Kötülemek`, description: "30 Dakika", emoji: "6️⃣", value: "6", date: "30m", type: 5 },
                { label: "Seste Yaşanan Olayları Chat'e Yansıtmak ve Uzatmak", description: "10 Dakika", emoji: "7️⃣", value: "7", date: "10m", type: 5 },
              ] : [
                { label: "Kışkırtma, Trol, Dalgacı ve Ortam Bozucu Davranış", description: "10 Dakika", value: "8", date: "10m", type: 4 },
                { label: "Küçümseyici Ve Aşalayıcı Davranış", description: "20 Dakika", value: "9", date: "20m", type: 4 },
                { label: "Özel Odalara Uyarılmalara Rağmen İzinsiz Giriş", description: "30 Dakika", value: "10", date: "30m", type: 4 },
                { label: "Küfür, Argo, Hakaret ve Rahatsız Edici Davranış", description: "20 Dakika", value: "11", date: "20m", type: 4 },
                { label: "Soundpad, Efekt ve Ses Programları Kullanımı", description: "10 Dakika", value: "12", date: "10m", type: 4 },
                { label: "Ailevi Değerlere Küfür/Hakaret", description: "15 Dakika", value: "13", date: "15m", type: 4 },
                { label: `Ortamı (${ayarlar.serverName}) Kötülemek`, description: "30 Dakika", value: "14", date: "30m", type: 4 }
              ]

              const sebepSelectMenu = new StringSelectMenuBuilder()
                .setCustomId(`mute_sebep_select_${muteType}_${members.map(m => m.id).join('_')}`)
                .setPlaceholder(muteType === 5 ? 'Metin kanallarından susturma sebebini seçiniz...' : 'Ses kanallarından susturma sebebini seçiniz...')
                .addOptions(sebeps.map(s => ({
                  label: s.label,
                  description: s.description,
                  emoji: s.emoji,
                  value: s.value
                })))

              const sebepRow = new ActionRowBuilder().addComponents(sebepSelectMenu)

              await i.editReply({
                embeds: [new genEmbed().setDescription(`${i.guild.emojiGöster(muteType === 5 ? emojiler.chatSusturuldu : emojiler.sesSusturuldu) || (muteType === 5 ? "🔇" : "🔊")} ${members.map(m => m.toString()).join(", ")} üye(ler)ini hangi sebep ile **${muteType === 5 ? "metin kanallarından" : "ses kanallarından"}** susturmak istiyorsun?`)],
                components: [sebepRow]
              })
            }

            // Sebep seçimi handler
            if (interaction.isStringSelectMenu() && interaction.customId.startsWith('mute_sebep_select_')) {
              const parts = interaction.customId.replace('mute_sebep_select_', '').split('_')
              const muteType = parseInt(parts[0])
              const memberIds = parts.slice(1).filter(id => id.length > 0)
              const members = memberIds.map(userId => i.guild.members.cache.get(userId)).filter(m => m)

              const sebeps = muteType === 5 ? [
                { label: "Kışkırtma, Trol, Dalgacı ve Ortam Bozucu Davranış", description: "10 Dakika", value: "1", date: "10m", type: 5 },
                { label: "Dizi, Film ve Hikayeler Hakkında Spoiler Vermek", description: "5 Dakika", value: "2", date: "5m", type: 5 },
                { label: "Küçümseyici Ve Aşalayıcı Davranış", description: "20 Dakika", value: "3", date: "20m", type: 5 },
                { label: "Küfür, Argo, Hakaret ve Rahatsız Edici Davranış", description: "20 Dakika", value: "4", date: "20m", type: 5 },
                { label: "Ailevi Değerlere Küfür/Hakaret", description: "15 Dakika", value: "5", date: "15m", type: 5 },
                { label: `Ortamı (${ayarlar.serverName}) Kötülemek`, description: "30 Dakika", value: "6", date: "30m", type: 5 },
                { label: "Seste Yaşanan Olayları Chat'e Yansıtmak ve Uzatmak", description: "10 Dakika", value: "7", date: "10m", type: 5 },
              ] : [
                { label: "Kışkırtma, Trol, Dalgacı ve Ortam Bozucu Davranış", description: "10 Dakika", value: "8", date: "10m", type: 4 },
                { label: "Küçümseyici Ve Aşalayıcı Davranış", description: "20 Dakika", value: "9", date: "20m", type: 4 },
                { label: "Özel Odalara Uyarılmalara Rağmen İzinsiz Giriş", description: "30 Dakika", value: "10", date: "30m", type: 4 },
                { label: "Küfür, Argo, Hakaret ve Rahatsız Edici Davranış", description: "20 Dakika", value: "11", date: "20m", type: 4 },
                { label: "Soundpad, Efekt ve Ses Programları Kullanımı", description: "10 Dakika", value: "12", date: "10m", type: 4 },
                { label: "Ailevi Değerlere Küfür/Hakaret", description: "15 Dakika", value: "13", date: "15m", type: 4 },
                { label: `Ortamı (${ayarlar.serverName}) Kötülemek`, description: "30 Dakika", value: "14", date: "30m", type: 4 }
              ]

              const seçilenSebep = sebeps.find(x => x.value == interaction.values[0])

              if (seçilenSebep && members.length > 0) {
                await interaction.deferUpdate()

                // Aktif ceza kontrolü
                for (const uye of members) {
                  if (muteType === 4) {
                    let voiceMuteCheck = await voiceMute.findById(uye.id)
                    if (voiceMuteCheck) {
                      return i.editReply({ embeds: [new genEmbed().setDescription(`Belirtilen ${uye} üyesinin aktif bir ses susturulma cezası mevcut!`)] })
                    }
                  } else {
                    let chatMuteCheck = await Mute.findById(uye.id)
                    if (chatMuteCheck) {
                      return i.editReply({ embeds: [new genEmbed().setDescription(`Belirtilen ${uye} üyesinin aktif bir metin susturulma cezası mevcut!`)] })
                    }
                  }
                }

                // Limit kontrolü ve artırma
                if (muteType === 4 && Number(ayarlar.voiceMuteLimit)) {
                  if (!i.member.permissions.has(PermissionFlagsBits.Administrator) && !ayarlar.staff.includes(i.member.id) && !roller.kurucuRolleri.some(oku => i.member.roles.cache.has(oku))) {
                    let guardSettings = await GUARD_SETTINGS.findOne({ guildID: i.guild.id })
                    getLimitVoiceMute.set(`${i.member.id}`, (Number(getLimitVoiceMute.get(`${i.member.id}`) || 0)) + 1)
                    setTimeout(() => {
                      getLimitVoiceMute.set(`${i.member.id}`, (Number(getLimitVoiceMute.get(`${i.member.id}`) || 0)) - 1)
                    }, ms(guardSettings?.actionLimits?.member?.time || "5m"))
                  }
                }

                if (muteType === 5 && Number(ayarlar.muteLimit)) {
                  if (!i.member.permissions.has(PermissionFlagsBits.Administrator) && !ayarlar.staff.includes(i.member.id) && !roller.kurucuRolleri.some(oku => i.member.roles.cache.has(oku))) {
                    let guardSettings = await GUARD_SETTINGS.findOne({ guildID: i.guild.id })
                    getLimitMute.set(`${i.member.id}`, (Number(getLimitMute.get(`${i.member.id}`) || 0)) + 1)
                    setTimeout(() => {
                      getLimitMute.set(`${i.member.id}`, (Number(getLimitMute.get(`${i.member.id}`) || 0)) - 1)
                    }, ms(guardSettings?.actionLimits?.member?.time || "5m"))
                  }
                }

                // Her seçilen üye için mute işlemi
                for (const uye of members) {
                  await uye.addPunitives(seçilenSebep.type, i.member, seçilenSebep.label, i, seçilenSebep.date, false, false, 0)
                }

                await i.editReply({
                  embeds: [new genEmbed().setDescription(`${i.guild.emojiGöster(muteType === 5 ? emojiler.chatSusturuldu : emojiler.sesSusturuldu) || (muteType === 5 ? "🔇" : "🔊")} Başarıyla ${members.length} üye(ye) **${seçilenSebep.label}** sebebiyle ${muteType === 5 ? "metin kanallarından" : "ses kanallarından"} susturuldu.`).setFooter({ text: `${members.map(m => m.user.displayName || m.user.username).join(", ")}` })],
                  components: []
                })
              }
            }

            if (interaction.isButton() && interaction.customId === 'mute_type_cancel') {
              await interaction.deferUpdate()
              await i.editReply({
                embeds: [new genEmbed().setDescription(`İşlem iptal edildi.`)],
                components: []
              })
            }
          } catch (err) {
            try {
              if (interaction && !interaction.replied && !interaction.deferred) {
                await interaction.deferUpdate().catch(() => { })
              }
              await i.editReply({ embeds: [new genEmbed().setDescription(`Bir hata oluştu: ${err.message}`)] }).catch(() => { })
            } catch (editErr) {
            }
          }
        })

        collector.on('end', (collected, reason) => {
          if (reason === 'time' && collected.size === 0) {
            i.editReply({ embeds: [new genEmbed().setDescription(`Süre dolduğu için işlem iptal edildi.`)], components: [] }).catch(() => { })
          }
        })
      }
    })
  },

  /**
  * @param {Client} client 
  * @param {Message} message 
  * @param {Array<String>} args 
  */

  onRequest: async function (client, message, args) {
    console.log("undefined")
  }
};

async function rolDedect(rol) {
  return new Promise(function (resolve, reject) {
    if (rol && client.guilds.cache.get(sistem.SERVER.ID)?.roles.cache.get(rol)) {
      rol = client.guilds.cache.get(sistem.SERVER.ID)?.roles.cache.get(rol)
      resolve(rol);
    } else {
      reject("Rol Bulunamadı!");
    }
  })
}