const { Client, Message, ActionRowBuilder, ButtonBuilder, StringSelectMenuBuilder, UserSelectMenuBuilder, Collection, PermissionFlagsBits, EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ButtonStyle, ChannelType, PermissionOverwriteType, MessageFlags, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const voiceCollection = new Collection()
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Private = require('../../../../Global/Databases/Schemas/Plugins/Guild.Private.Rooms.js');
const unauthorizedAttempts = new Map();
const creatingRooms = new Map(); // Oda oluşturma işlemi devam eden kullanıcılar
const { VoiceChannels, TextChannels, CategoryChannels, Roles } = require("../../../../Global/Databases/Schemas/Guards/Backup/Guild.Sync");
let vkKategori = "1008826074592968779"
let dcKategori = "1008826046105260113"
let aktiviteKategori = "964168000997572678"

module.exports = {
  Isim: "komut",
  Komut: ["komutcuk", "özeloda"],
  Kullanim: "",
  Aciklama: "",
  Kategori: "-",
  Extend: true,

  /**
  * @param {Client} client 
  */
  onLoad: function (client) {
    const checkPrivateRooms = async () => {
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID);
      if (!guild) return;
      let documents = await Private.find({});
      if (!documents || documents.length === 0) return;
      documents.forEach(async (Data) => {
        let sesKanalı = guild.channels.cache.get(Data.voiceChannelId);
        if (!sesKanalı) sesKanalı = await guild.channels.fetch(Data.voiceChannelId).catch(() => null);
        if (!sesKanalı) {
          await Private.deleteOne({ _id: Data._id });
        } else if (sesKanalı.members.size <= 0 && !Data.permaRoom) {
          await sesKanalı.delete().catch(() => { });
          await Private.deleteOne({ _id: Data._id });
        }
      });
    };

    const checkOdaOlusturChannel = async () => {
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID);
      if (!guild) return;

      let DataSettings = await GUILDS_SETTINGS.findOne({ _id: 1 });
      let ayarlar = DataSettings ? DataSettings.Ayarlar : null;
      if (!ayarlar || !ayarlar.odaOlusturKanali) return;

      let odaOlusturChannel = guild.channels.cache.get(ayarlar.odaOlusturKanali);
      if (!odaOlusturChannel || odaOlusturChannel.type !== ChannelType.GuildVoice) return;

      // Oda oluşturma kanalında bekleyen üyeler için oda oluştur
      odaOlusturChannel.members.forEach(async (member) => {
        if (member.user.bot) return;

        // Zaten oda oluşturma işlemi devam ediyor mu kontrol et
        if (creatingRooms.has(member.id)) return;

        // Kullanıcının zaten aktif bir odası var mı kontrol et
        let existingData = await Private.findOne({ guildID: guild.id, userID: member.id });
        if (existingData) {
          let existingChannel = guild.channels.cache.get(existingData.voiceChannelId);
          if (existingChannel) {
            await member.voice.setChannel(existingChannel.id).catch(() => { });
            return;
          } else {
            await Private.deleteOne({ guildID: guild.id, userID: member.id });
          }
        }

        // Oda oluşturma işaretini koy
        creatingRooms.set(member.id, true);

        try {
          let privOdalar = odaOlusturChannel.parent;
          if (!privOdalar) {
            creatingRooms.delete(member.id);
            return;
          }

          let newChannel = await guild.channels.create({
            name: `🔒 ${member.displayName || member.user.username}`,
            parent: privOdalar,
            permissionOverwrites: [
              {
                id: member.id,
                allow: [
                  PermissionFlagsBits.Connect,
                  PermissionFlagsBits.Speak,
                  PermissionFlagsBits.Stream,
                  PermissionFlagsBits.PrioritySpeaker,
                  PermissionFlagsBits.MuteMembers,
                  PermissionFlagsBits.DeafenMembers,
                  PermissionFlagsBits.MoveMembers,
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.UseVAD,
                  PermissionFlagsBits.RequestToSpeak
                ]
              },
              {
                id: guild.roles.everyone.id,
                deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect]
              },
              ...(roller.kayıtsızRolleri ? roller.kayıtsızRolleri.map(roleID => ({
                id: roleID,
                deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect]
              })) : []),
              ...(roller.jailRolü ? [{ id: roller.jailRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] }] : []),
              ...(roller.şüpheliRolü ? [{ id: roller.şüpheliRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] }] : []),
              ...(roller.underworldRolü ? [{ id: roller.underworldRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] }] : []),
              ...(roller.yasaklıTagRolü ? [{ id: roller.yasaklıTagRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] }] : [])
            ],
            type: ChannelType.GuildVoice,
            userLimit: 0
          });

          await member.voice.setChannel(newChannel.id).catch(() => { });

          // Veritabanına kaydet
          await Private.updateOne(
            { guildID: guild.id, userID: member.id },
            {
              $set: {
                Date: Date.now(),
                voiceChannelId: newChannel.id,
                messageChannelId: newChannel.id,
                isPublic: false,
                allowedUsers: [],
                bannedUsers: []
              }
            },
            { upsert: true }
          );

          // 30 saniye içinde kanal boşsa sil
          setTimeout(async () => {
            let checkChannel = guild.channels.cache.get(newChannel.id);
            if (checkChannel && checkChannel.members.size <= 0) {
              await Private.deleteOne({ guildID: guild.id, userID: member.id });
              checkChannel.delete().catch(() => { });
            }
          }, 30000);

        } catch (err) {
          console.error("Startup oda oluşturma hatası:", err);
        } finally {
          creatingRooms.delete(member.id);
        }
      });
    };

    if (client.isReady()) {
      checkPrivateRooms();
      checkOdaOlusturChannel();
    } else {
      client.once('clientReady', () => {
        checkPrivateRooms();
        checkOdaOlusturChannel();
      });
    }
    client.on('interactionCreate', async i => {

      let konser = client.channels.cache.find(x => x.type == ChannelType.GuildCategory && (x.name.includes("Konser") || x.name.includes("KONSER")))
      let etkınlik = client.channels.cache.find(x => x.type == ChannelType.GuildCategory && (x.name.includes("Etkinlik") || x.name.includes("ETKİNLİK") || x.name.includes("Etkinlık") || x.name.includes("ETKINLIK")))
      vkKategori = etkınlik ? etkınlik.id : undefined
      dcKategori = konser ? konser.id : undefined

      let Row = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId("arvenöneticipaneli")
          .setPlaceholder("Yönetici işlemleri şunlardır...")
          .setOptions(
            { label: "Sunucu Güncelle", emoji: "Chart", description: "Sunucu üzerinde herhangi bir değişiklik yapabilirsiniz.", value: "sunucuduzenle" },
            { label: "Rolsüz Ver", emoji: "Chart", description: "Sunucu üzerinde rolü bulunmayanlara kayıtsız vermeyi sağlar.", value: "rolsüzver" },
            { label: "Özel Karakter Temizle", emoji: "Chart", description: "Sunucu üzerinde isminde ünlem, sembol vs. bulunanları temizler.", value: "özelkarakter" },
            { label: "Etkinlik & Çekiliş Katılımcısı Dağıt", emoji: "Chart", description: "Sunucu üzerinde, üstünde katılımcı rolleri bulunmayanlara dağıtır.", value: "etkinlikçekilişdağıt" },
            { label: "Public Senkronizasyon", emoji: "Chart", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncpublic" },
            { label: "Streamer Senkronizasyon", emoji: "Chart", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncstreamer" },
            { label: "Teyit Senkronizasyon", emoji: "Chart", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncregister" },
            { label: "Sorun Çözme Senkronizasyon", emoji: "Chart", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncsç" },
            { label: "Diğer Senkronizasyon", emoji: "Chart", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncother" },
            { label: "Genel Senkronizasyon", emoji: "Chart", description: "Sunucu üzerinde değişiklikleri, tekrardan senkronize eder.", value: "syncguild" },
          )
      )
      let everyone = i.guild.roles.everyone
      let vkKanal = i.guild.kanalBul(vkKategori)
      let dcKanal = i.guild.kanalBul(dcKategori)
      let RowTwo = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel(`Etkinlik Odası (${vkKanal && vkKanal.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel) ? "Gösterme" : "Göster"})`)
          .setCustomId("vkgoster")
          .setStyle(vkKanal && vkKanal.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel) ? ButtonStyle.Secondary : ButtonStyle.Primary),
        new ButtonBuilder()
          .setLabel(`Konser Odası (${dcKanal && dcKanal.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel) ? "Gösterme" : "Göster"})`)
          .setCustomId("konsergoster")
          .setStyle(dcKanal && dcKanal.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel) ? ButtonStyle.Secondary : ButtonStyle.Primary),

      )
      let author = i.guild.members.cache.get(i.user.id)
      if (!author) return i.deferUpdate().catch(err => { });
      if (i.customId == "vkgoster") {
        await i.deferUpdate().catch(err => { })
        if ((roller.etkinlikSorumlusu && !roller.etkinlikSorumlusu.some(oku => author.roles.cache.has(oku))) && (roller.kurucuRolleri && !roller.kurucuRolleri.some(oku => author.roles.cache.has(oku))) && !author.permissions.has(PermissionFlagsBits.Administrator)) return await i.followUp({ content: `${cevaplar.prefix} Yeterli yetkiye sahip değilsin.`, flags: MessageFlags.Ephemeral }).catch(() => { })
        let kategori = i.guild.channels.cache.get(vkKategori)
        if (!kategori || kategori.deleted) return await i.followUp({ content: `${cevaplar.prefix} Sistem hatası oluştu, lütfen bot sahibi ile iletişime geçin.`, flags: MessageFlags.Ephemeral }).catch(() => { })

        let everyone = i.guild.roles.everyone
        if (kategori && kategori.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel)) {
          await kategori.permissionOverwrites.edit(everyone.id, { ViewChannel: false }).catch(err => { });
          await kategori.setPosition(13).catch(err => { })
          i.guild.channels.cache.filter(x => x && x.parentId == kategori.id).forEach(async (x) => {
            if (x && !x.deleted) await x.permissionOverwrites.edit(everyone.id, { ViewChannel: false }).catch(err => { });
          })
          author.Leaders("etkinlik", 1, { type: "ETKINLIK" })
          let updatedRowTwo = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setLabel(`Etkinlik Odası (Göster)`)
              .setCustomId("vkgoster")
              .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
              .setLabel(`Konser Odası (${dcKanal && dcKanal.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel) ? "Gösterme" : "Göster"})`)
              .setCustomId("konsergoster")
              .setStyle(dcKanal && dcKanal.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel) ? ButtonStyle.Secondary : ButtonStyle.Primary),
          )
          const updatedComponents = [
            new ContainerBuilder()
              .addActionRowComponents(Row)
              .addActionRowComponents(updatedRowTwo)
          ];
          await i.editReply({ components: updatedComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })
        } else {
          await kategori.permissionOverwrites.edit(everyone.id, { ViewChannel: true }).catch(err => { });
          await kategori.setPosition(0).catch(err => { })
          i.guild.channels.cache.filter(x => x && x.parentId == kategori.id && !x.name.includes("yönetim")).forEach(async (x) => {
            if (x && !x.deleted) await x.permissionOverwrites.edit(everyone.id, { ViewChannel: true }).catch(err => { });
          })
          let updatedRowTwo = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setLabel(`Etkinlik Odası (Gösterme)`)
              .setCustomId("vkgoster")
              .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
              .setLabel(`Konser Odası (${dcKanal && dcKanal.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel) ? "Gösterme" : "Göster"})`)
              .setCustomId("konsergoster")
              .setStyle(dcKanal && dcKanal.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel) ? ButtonStyle.Secondary : ButtonStyle.Primary),
          )
          const updatedComponents = [
            new ContainerBuilder()
              .addActionRowComponents(Row)
              .addActionRowComponents(updatedRowTwo)
          ];
          await i.editReply({ components: updatedComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })
        }
      }
      if (i.customId == "konsergoster") {
        await i.deferUpdate().catch(err => { })
        if ((roller.etkinlikSorumlusu && !roller.etkinlikSorumlusu.some(oku => author.roles.cache.has(oku))) && (roller.kurucuRolleri && !roller.kurucuRolleri.some(oku => author.roles.cache.has(oku))) && !author.permissions.has(PermissionFlagsBits.Administrator)) return await i.followUp({ content: `${cevaplar.prefix} Yeterli yetkiye sahip değilsin.`, flags: MessageFlags.Ephemeral }).catch(() => { })
        let kategori = i.guild.channels.cache.get(dcKategori)
        if (!kategori || kategori.deleted) return await i.followUp({ content: `${cevaplar.prefix} Sistem hatası oluştu, lütfen bot sahibi ile iletişime geçin.`, flags: MessageFlags.Ephemeral }).catch(() => { })

        let everyone = i.guild.roles.everyone
        if (kategori && kategori.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel)) {
          await kategori.permissionOverwrites.edit(everyone.id, { ViewChannel: false }).catch(err => { });
          await kategori.setPosition(13).catch(err => { })
          i.guild.channels.cache.filter(x => x && x.parentId == kategori.id).forEach(async (x) => {
            if (x && !x.deleted) await x.permissionOverwrites.edit(everyone.id, { ViewChannel: false }).catch(err => { });
          })
          author.Leaders("etkinlik", 1, { type: "KONSER" })
          let updatedRowTwo = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setLabel(`Etkinlik Odası (${vkKanal && vkKanal.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel) ? "Gösterme" : "Göster"})`)
              .setCustomId("vkgoster")
              .setStyle(vkKanal && vkKanal.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel) ? ButtonStyle.Secondary : ButtonStyle.Primary),
            new ButtonBuilder()
              .setLabel(`Konser Odası (Göster)`)
              .setCustomId("konsergoster")
              .setStyle(ButtonStyle.Primary),
          )
          const updatedComponents = [
            new ContainerBuilder()
              .addActionRowComponents(Row)
              .addActionRowComponents(updatedRowTwo)
          ];
          await i.editReply({ components: updatedComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })
        } else {
          await kategori.permissionOverwrites.edit(everyone.id, { ViewChannel: true }).catch(err => { });
          await kategori.setPosition(0).catch(err => { })
          i.guild.channels.cache.filter(x => x && x.parentId == kategori.id && !x.name.includes("yönetim")).forEach(async (x) => {
            if (x && !x.deleted) await x.permissionOverwrites.edit(everyone.id, { ViewChannel: true }).catch(err => { });
          })
          let updatedRowTwo = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setLabel(`Etkinlik Odası (${vkKanal && vkKanal.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel) ? "Gösterme" : "Göster"})`)
              .setCustomId("vkgoster")
              .setStyle(vkKanal && vkKanal.permissionsFor(everyone).has(PermissionFlagsBits.ViewChannel) ? ButtonStyle.Secondary : ButtonStyle.Primary),
            new ButtonBuilder()
              .setLabel(`Konser Odası (Gösterme)`)
              .setCustomId("konsergoster")
              .setStyle(ButtonStyle.Secondary),
          )
          const updatedComponents = [
            new ContainerBuilder()
              .addActionRowComponents(Row)
              .addActionRowComponents(updatedRowTwo)
          ];
          await i.editReply({ components: updatedComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })
        }
      }
      if (i.isStringSelectMenu() && i.customId === 'wortexöneticipaneli') {
        let Data = await GUILDS_SETTINGS.findOne({ _id: 1 })
        let uye = i.guild.members.cache.get(i.user.id)
        ayarlar = Data.Ayarlar
        if (i.values[0] == "sunucuduzenle") {
          const modal = new ModalBuilder()
            .setCustomId('sunucuDüzenleme')
            .setTitle(`Sunucu Güncelle!`)
            .addComponents(
              new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                  .setCustomId('name')
                  .setLabel('Sunucu İsmi')
                  .setStyle(TextInputStyle.Short)
                  .setMinLength(3)
                  .setMaxLength(120)
                  .setPlaceholder(`${i.guild.name}`)
                  .setRequired(false)
              ),
              new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                  .setCustomId('avatar')
                  .setLabel('Sunucu Resmi')
                  .setStyle(TextInputStyle.Short)
                  .setMinLength(3)
                  .setMaxLength(300)
                  .setPlaceholder(`${i.guild.iconURL({ dynamic: true, format: "png" })}`)
                  .setRequired(false)
              ),
              new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                  .setCustomId('banner')
                  .setLabel('Sunucu Arkaplan')
                  .setStyle(TextInputStyle.Short)
                  .setMinLength(3)
                  .setMaxLength(300)
                  .setPlaceholder(`${i.guild.bannerURL({ dynamic: true, format: "png" })}`)
                  .setRequired(false)
              ),
            );
          if ((roller.kurucuRolleri && !roller.kurucuRolleri.some(oku => uye.roles.cache.has(oku))) && !uye.permissions.has(PermissionFlagsBits.Administrator)) return await i.reply({ content: `${cevaplar.prefix} Yeterli yetkiye sahip değilsin.`, flags: MessageFlags.Ephemeral })
          await i.showModal(modal)
        }
        if (i.values[0] == "rolsüzver") {
          await i.deferReply({ flags: MessageFlags.Ephemeral }).catch(err => { });
          if ((roller.kurucuRolleri && !roller.kurucuRolleri.some(oku => uye.roles.cache.has(oku))) && !uye.permissions.has(PermissionFlagsBits.Administrator)) return await i.followUp({ content: `${cevaplar.prefix} Yeterli yetkiye sahip değilsin.`, flags: MessageFlags.Ephemeral })
          let rolsuzuye = i.guild.members.cache.filter(m => m.roles.cache.filter(r => r.id !== i.guildId).size == 0);
          rolsuzuye.forEach(roluolmayanlar => {
            roller.kayıtsızRolleri.some(x => roluolmayanlar.roles.add(x).catch(err => { }))
          });
          await i.followUp({ content: `Başarıyla sunucuda rolü olmayan **${rolsuzuye.size}** üyeye kayıtsız rolü verilmeye başlandı! ${i.guild.emojiGöster(emojiler.Onay)}`, flags: MessageFlags.Ephemeral })
        }
        if (i.values[0] == "tagsızver") {
          await i.deferReply({ flags: MessageFlags.Ephemeral }).catch(err => { });
          if ((roller.kurucuRolleri && !roller.kurucuRolleri.some(oku => uye.roles.cache.has(oku))) && !uye.permissions.has(PermissionFlagsBits.Administrator)) return await i.followUp({ content: `${cevaplar.prefix} Yeterli yetkiye sahip değilsin.`, flags: MessageFlags.Ephemeral })
          let guild = client.guilds.cache.get(i.guildId)
          if (!guild) return await i.followUp({ content: `${cevaplar.prefix} Bulunduğunuz sunucu Outage'e düştüğünden dolayı işlem iptal edildi.`, flags: MessageFlags.Ephemeral })
          let tagsizuye = guild.members.cache.filter(m => m.user.username.includes(ayarlar.tag) && !m.roles.cache.has(roller.tagRolü) && !m.roles.cache.has(roller.şüpheliRolü) && !m.roles.cache.has(roller.yasaklıTagRolü) && !m.roles.cache.has(roller.jailRolü) && !roller.kayıtsızRolleri.some(x => m.roles.cache.has(x)))
          tagsizuye.forEach(roluolmayanlar => {
            roluolmayanlar.roles.add(roller.tagRolü).catch(err => { })
            roluolmayanlar.setNickname(roluolmayanlar.displayName.replace(ayarlar.tagsiz, ayarlar.tag)).catch(err => { })
          });
          let rollütagsiz = guild.members.cache.filter(m => m.roles.cache.has(roller.tagRolü) && !m.user.username.includes(ayarlar.tag) && !m.roles.cache.has(roller.şüpheliRolü) && !m.roles.cache.has(roller.yasaklıTagRolü) && !m.roles.cache.has(roller.jailRolü) && !roller.kayıtsızRolleri.some(x => m.roles.cache.has(x)))
          rollütagsiz.forEach(rl => {
            rl.setNickname(rl.displayName.replace(ayarlar.tag, ayarlar.tagsiz)).catch(err => { })
            rl.roles.remove(roller.tagRolü).catch(err => { })
          });
          await i.reply({ content: `Başarıyla taglı olup rolü olmayan **${tagsizuye.size}** üyeye taglı rolü verildi, ve tagsız **${rollütagsiz.size}** üyeden geri alınmaya başlandı! ${i.guild.emojiGöster(emojiler.Onay)}`, flags: MessageFlags.Ephemeral })
        }
        if (i.values[0] == "etkinlikçekilişdağıt") {
          if ((roller.kurucuRolleri && !roller.kurucuRolleri.some(oku => uye.roles.cache.has(oku))) && !uye.permissions.has(PermissionFlagsBits.Administrator)) return await i.reply({ content: `${cevaplar.prefix} Yeterli yetkiye sahip değilsin.`, flags: MessageFlags.Ephemeral })
          let olmayanlar = i.guild.members.cache.filter(x => x && !x.user.bot && (!x.roles.cache.has(roller.etkinlikKatılımcısı) || !x.roles.cache.has(roller.cekilisKatılımcısı)))
          var filter = (member) => member && !member.user.bot && (!member.roles.cache.has(roller.etkinlikKatılımcısı) || !member.roles.cache.has(roller.cekilisKatılımcısı))
          //siktirgit oç
          await i.reply({ content: `Başarıyla **${olmayanlar.size}** üyeye **Etkinlik & Çekiliş** katılımcısı dağıtılmaya başlandı! ${i.guild.emojiGöster(emojiler.Onay)} `, flags: MessageFlags.Ephemeral })
        }
        if (i.values[0] == "özelkarakter") {
          if ((roller.kurucuRolleri && !roller.kurucuRolleri.some(oku => uye.roles.cache.has(oku))) && !uye.permissions.has(PermissionFlagsBits.Administrator)) return await i.reply({ content: `${cevaplar.prefix} Yeterli yetkiye sahip değilsin.`, flags: MessageFlags.Ephemeral })
          let ünlemliler = i.guild.members.cache.filter(x => x && !x.user.bot && (x.displayName.includes("!") || x.displayName.includes("!!") || x.displayName.includes("!!!") ||
            x.displayName.includes("-") || x.displayName.includes("+") || x.displayName.includes("'") || x.displayName.includes("^")))
          ünlemliler.forEach(async (uye) => {
            await uye.setNickname(uye.displayName.replace("!", "").replace("!!", "").replace("!!!", "").replace("-", "").replace("+", "").replace("'", "").replace("^", "")).catch(err => { })
          })
          await i.reply({ content: `Başarıyla **${ünlemliler.size}** üyenin üzerindeki \`Boşluk, Ünlem vs..\` temizlenmeye başlandı! ${i.guild.emojiGöster(emojiler.Onay)} `, flags: MessageFlags.Ephemeral })
        }
        if (i.values[0] == "syncpublic") {
          if ((roller.kurucuRolleri && !roller.kurucuRolleri.some(oku => uye.roles.cache.has(oku))) && !uye.permissions.has(PermissionFlagsBits.Administrator)) return await i.reply({ content: `${cevaplar.prefix} Yeterli yetkiye sahip değilsin.`, flags: MessageFlags.Ephemeral })
          await i.reply({ content: `${i.guild.emojiGöster(emojiler.Onay)} Başarıyla tüm public(**${i.guild.channels.cache.filter(x => x.parentId && x.parentId === kanallar.publicKategorisi && x.type === ChannelType.GuildVoice).size}** kanal) ses kanalları senkronize olmaya başladı. Bu işlem biraz uzun sürebilir...`, flags: MessageFlags.Ephemeral }).catch(err => { })
          i.guild.channels.cache.filter(x => x.parentId && x.parentId === kanallar.publicKategorisi && x.type === ChannelType.GuildVoice).map(async (x) => {
            let data = await VoiceChannels.findOne({ channelID: x.id })
            if (data) {
              return x.edit({
                name: data.name,
                bitrate: data.bitrate,
                parent: data.parentID,
                userLimit: data.userLimit ? data.userLimit : 0,
              }).catch(err => { })
            }
          })
        }
        if (i.values[0] == "syncother") {
          if ((roller.kurucuRolleri && !roller.kurucuRolleri.some(oku => uye.roles.cache.has(oku))) && !uye.permissions.has(PermissionFlagsBits.Administrator)) return await i.reply({ content: `${cevaplar.prefix} Yeterli yetkiye sahip değilsin.`, flags: MessageFlags.Ephemeral })
          await i.reply({ content: `${i.guild.emojiGöster(emojiler.Onay)} Başarıyla diğer tüm (**${i.guild.channels.cache.filter(x => x.parentId && x.parentId !== kanallar.publicKategorisi && x.parentId !== kanallar.registerKategorisi && x.parentId !== kanallar.streamerKategorisi && x.parentId !== kanallar.sorunCozmeKategorisi && x.type === ChannelType.GuildVoice).size}** kanal) ses kanalları senkronize olmaya başladı. Bu işlem biraz uzun sürebilir...`, flags: MessageFlags.Ephemeral }).catch(err => { })
          i.guild.channels.cache.filter(x => x.parentId && x.parentId !== kanallar.publicKategorisi && x.parentId !== kanallar.registerKategorisi && x.parentId !== kanallar.streamerKategorisi && x.parentId !== kanallar.sorunCozmeKategorisi && x.type === ChannelType.GuildVoice).map(async (x) => {
            let data = await VoiceChannels.findOne({ channelID: x.id })
            if (data) {
              return x.edit({
                name: data.name,
                bitrate: data.bitrate,
                parent: data.parentID,
                userLimit: data.userLimit ? data.userLimit : 0,
              }).catch(err => { })
            }
          })
        }
        if (i.values[0] == "syncsç") {
          if ((roller.kurucuRolleri && !roller.kurucuRolleri.some(oku => uye.roles.cache.has(oku))) && !uye.permissions.has(PermissionFlagsBits.Administrator)) return await i.reply({ content: `${cevaplar.prefix} Yeterli yetkiye sahip değilsin.`, flags: MessageFlags.Ephemeral })
          await i.reply({ content: `${i.guild.emojiGöster(emojiler.Onay)} Başarıyla tüm sorun çözme(**${i.guild.channels.cache.filter(x => x.parentId && x.parentId === kanallar.sorunCozmeKategorisi && x.type === ChannelType.GuildVoice).size}** kanal) ses kanalları senkronize olmaya başladı. Bu işlem biraz uzun sürebilir...`, flags: MessageFlags.Ephemeral }).catch(err => { })
          i.guild.channels.cache.filter(x => x.parentId && x.parentId === kanallar.sorunCozmeKategorisi && x.type === ChannelType.GuildVoice).map(async (x) => {
            let data = await VoiceChannels.findOne({ channelID: x.id })
            if (data) {
              return x.edit({
                name: data.name,
                bitrate: data.bitrate,
                parent: data.parentID,
                userLimit: data.userLimit ? data.userLimit : 0,
              }).catch(err => { })
            }
          })
        }
        if (i.values[0] == "syncregister") {
          if ((roller.kurucuRolleri && !roller.kurucuRolleri.some(oku => uye.roles.cache.has(oku))) && !uye.permissions.has(PermissionFlagsBits.Administrator)) return await i.reply({ content: `${cevaplar.prefix} Yeterli yetkiye sahip değilsin.`, flags: MessageFlags.Ephemeral })
          await i.reply({ content: `${i.guild.emojiGöster(emojiler.Onay)} Başarıyla tüm teyit(**${i.guild.channels.cache.filter(x => x.parentId && x.parentId === kanallar.registerKategorisi && x.type === ChannelType.GuildVoice).size}** kanal) ses kanalları senkronize olmaya başladı. Bu işlem biraz uzun sürebilir...`, flags: MessageFlags.Ephemeral }).catch(err => { })
          i.guild.channels.cache.filter(x => x.parentId && x.parentId === kanallar.registerKategorisi && x.type === ChannelType.GuildVoice).map(async (x) => {
            let data = await VoiceChannels.findOne({ channelID: x.id })
            if (data) {
              return x.edit({
                name: data.name,
                bitrate: data.bitrate,
                parent: data.parentID,
                userLimit: data.userLimit ? data.userLimit : 0,
              }).catch(err => { })
            }
          })
        }
        if (i.values[0] == "syncstreamer") {
          if ((roller.kurucuRolleri && !roller.kurucuRolleri.some(oku => uye.roles.cache.has(oku))) && !uye.permissions.has(PermissionFlagsBits.Administrator)) return await i.reply({ content: `${cevaplar.prefix} Yeterli yetkiye sahip değilsin.`, flags: MessageFlags.Ephemeral })
          await i.reply({ content: `${i.guild.emojiGöster(emojiler.Onay)} Başarıyla tüm yayıncı (**${i.guild.channels.cache.filter(x => x.parentId && x.parentId === kanallar.streamerKategorisi && x.type === ChannelType.GuildVoice).size}** kanal) ses kanalları senkronize olmaya başladı. Bu işlem biraz uzun sürebilir...`, flags: MessageFlags.Ephemeral }).catch(err => { })
          i.guild.channels.cache.filter(x => x.parentId && x.parentId === kanallar.streamerKategorisi && x.type === ChannelType.GuildVoice).map(async (x) => {
            let data = await VoiceChannels.findOne({ channelID: x.id })
            if (data) {
              return x.edit({
                name: data.name,
                bitrate: data.bitrate,
                parent: data.parentID,
                userLimit: data.userLimit ? data.userLimit : 0,
              }).catch(err => { })
            }
          })
        }
        if (i.values[0] == "syncguild") {
          if ((roller.kurucuRolleri && !roller.kurucuRolleri.some(oku => uye.roles.cache.has(oku))) && !uye.permissions.has(PermissionFlagsBits.Administrator)) return await i.reply({ content: `${cevaplar.prefix} Yeterli yetkiye sahip değilsin.`, flags: MessageFlags.Ephemeral })
          await i.reply({ content: `${i.guild.emojiGöster(emojiler.Onay)} Başarıyla tüm sunucu ses kanalları (**${i.guild.channels.cache.filter(x => x.parentId && x.type === ChannelType.GuildVoice).size}** kanal)senkronize olmaya başladı. Bu işlem biraz uzun sürebilir...`, flags: MessageFlags.Ephemeral }).catch(err => { })
          i.guild.channels.cache.filter(x => x.parentId && x.type === ChannelType.GuildVoice).map(async (x) => {
            let data = await VoiceChannels.findOne({ channelID: x.id })
            if (data) {
              return x.edit({
                name: data.name,
                bitrate: data.bitrate,
                parent: data.parentID,
                userLimit: data.userLimit ? data.userLimit : 0,
              }).catch(err => { })
            }
          })
        }
      }

      async function filterDist(sunucu, filter) {
        let role = [roller.etkinlikKatılımcısı, roller.cekilisKatılımcısı]
        let length = (sunucu.members.cache.filter(filter).array().length + 5);
        const sayı = Math.floor(length / Distributors.length);
        for (let index = 0; index < Distributors.length; index++) {
          const bot = Distributors[index];
          const members = bot.guilds.cache.get(sunucu.id).members.cache.filter(filter).array().slice((index * sayı), ((index + 1) * sayı));
          if (members.length <= 0) return;
          for (const member of members) {
            member.roles.add(roller.etkinlikKatılımcısı)
            member.roles.add(roller.cekilisKatılımcısı)
          }
        }
      }
    });

    // Kanal izinleri değiştiğinde yetkisiz eklenen izinleri geri al
    client.on("channelUpdate", async (oldChannel, newChannel) => {
      if (newChannel.type !== ChannelType.GuildVoice) return;
      let Data = await Private.findOne({ voiceChannelId: newChannel.id });
      if (!Data) return;

      // Yeni eklenen üye bazlı (type == 1) permission overwrite'ları kontrol et
      newChannel.permissionOverwrites.cache.filter(x => x.type === 1).forEach(async (overwrite) => {
        const memberId = overwrite.id;
        // Oda sahibi ise dokunma
        if (memberId === Data.userID) return;
        // Bot sahibi ise dokunma
        if (global.sistem && global.sistem.OWNERS && global.sistem.OWNERS.includes(memberId)) return;

        const isInAllowed = Data.allowedUsers && Data.allowedUsers.includes(memberId);
        const isInBanned = Data.bannedUsers && Data.bannedUsers.includes(memberId);

        // MongoDB'de izinli veya yasaklı listesinde değilse → yetkisiz ekleme, sil
        if (!isInAllowed && !isInBanned) {
          await newChannel.permissionOverwrites.delete(memberId).catch(() => { });
          // Eğer o kişi kanalda ise ve oda public değilse at
          if (Data.isPublic === false) {
            const member = newChannel.members.get(memberId);
            if (member) member.voice.disconnect().catch(() => { });
          }
        }
        // MongoDB'de yasaklıysa ama Connect allow verilmişse → geri al
        if (isInBanned && overwrite.allow.has(PermissionFlagsBits.Connect)) {
          await newChannel.permissionOverwrites.edit(memberId, { Connect: false, ViewChannel: false }).catch(() => { });
          const member = newChannel.members.get(memberId);
          if (member) member.voice.disconnect().catch(() => { });
        }
      });
    });

    client.on("voiceStateUpdate", async (oldState, newState) => {
      let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
      if (!guild) return;

      // Eski kanaldan çıkış kontrolü (ses kanalı silme için)
      if (oldState.channel) {
        const oldChannel = oldState.channel;
        let oldData = await Private.findOne({ voiceChannelId: oldChannel.id })
        if (oldData && !oldData.permaRoom) {
          setTimeout(async () => {
            let sesKanalı = guild.channels.cache.get(oldData.voiceChannelId)
            if (sesKanalı && sesKanalı.members.size <= 0) {
              await Private.deleteOne({ guildID: oldData.guildID, userID: oldData.userID })
              setTimeout(() => {
                sesKanalı.delete().catch(err => { })
              }, 2000);
            }
          }, 5000);
        }
      }

      // Yeni kanala giriş kontrolü (izin kontrolü için)
      if (newState.channel) {
        const channel = newState.channel;
        const member = newState.member;

        // Oda oluşturma kanalı kontrolü - otomatik oda oluşturma (.setup ile ayarlanan kanal)
        let DataSettings = await GUILDS_SETTINGS.findOne({ _id: 1 });
        let ayarlar = DataSettings ? DataSettings.Ayarlar : null;
        if (ayarlar && ayarlar.odaOlusturKanali && channel.id === ayarlar.odaOlusturKanali) {
          // Zaten oda oluşturma işlemi devam ediyor mu kontrol et (race condition önlemi)
          if (creatingRooms.has(member.id)) {
            return;
          }

          // Kullanıcının zaten aktif bir odası var mı kontrol et
          let existingData = await Private.findOne({ guildID: guild.id, userID: member.id });
          if (existingData) {
            // Kullanıcıyı mevcut odasına taşı
            let existingChannel = guild.channels.cache.get(existingData.voiceChannelId);
            if (existingChannel) {
              await member.voice.setChannel(existingChannel.id).catch(() => { });
              return;
            } else {
              // Kanal silinmiş, veritabanından temizle
              await Private.deleteOne({ guildID: guild.id, userID: member.id });
            }
          }

          // Oda oluşturma işlemini başlat
          creatingRooms.set(member.id, true);

          // Yeni oda oluştur
          let privOdalar = channel.parent;
          if (!privOdalar) {
            creatingRooms.delete(member.id);
            return;
          }

          try {
            let newChannel = await guild.channels.create({
              name: `🔒 ${member.displayName || member.user.username}`,
              parent: privOdalar,
              permissionOverwrites: [
                {
                  id: member.id,
                  allow: [
                    PermissionFlagsBits.Connect,
                    PermissionFlagsBits.Speak,
                    PermissionFlagsBits.Stream,
                    PermissionFlagsBits.PrioritySpeaker,
                    PermissionFlagsBits.MuteMembers,
                    PermissionFlagsBits.DeafenMembers,
                    PermissionFlagsBits.MoveMembers,
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.UseVAD,
                    PermissionFlagsBits.RequestToSpeak
                  ]
                },
                // Everyone'dan izinleri kaldır
                {
                  id: guild.roles.everyone.id,
                  deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect]
                },
                // Kayıtsız rolleri göremesin
                ...(roller.kayıtsızRolleri ? roller.kayıtsızRolleri.map(roleID => ({
                  id: roleID,
                  deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect]
                })) : []),
                // Cezalı rolleri göremesin
                ...(roller.jailRolü ? [{ id: roller.jailRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] }] : []),
                ...(roller.şüpheliRolü ? [{ id: roller.şüpheliRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] }] : []),
                ...(roller.underworldRolü ? [{ id: roller.underworldRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] }] : []),
                ...(roller.yasaklıTagRolü ? [{ id: roller.yasaklıTagRolü, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect] }] : [])
              ],
              type: ChannelType.GuildVoice,
              userLimit: 0 // Sınırsız, kullanıcı kendi ayarlar
            });

            // Kullanıcıyı yeni odaya taşı
            await member.voice.setChannel(newChannel.id).catch(() => { });

            // Yönetim paneli gönder
            let Row = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId("kanalBilgisi_ozelOda")
                .setLabel("Kanal Bilgisi")
                .setStyle(ButtonStyle.Secondary),
              new ButtonBuilder()
                .setCustomId("izinVer_ozelOda")
                .setLabel("Oda İzni Ver")
                .setStyle(ButtonStyle.Secondary),
              new ButtonBuilder()
                .setCustomId("yasakla_ozelOda")
                .setLabel("Odadan İznini Al")
                .setStyle(ButtonStyle.Secondary),
            );
            let RowTwo = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId("limit_ozelOda")
                .setLabel("Oda Limiti Düzenle")
                .setStyle(ButtonStyle.Secondary),
              new ButtonBuilder()
                .setCustomId("isimDegistir_ozelOda")
                .setLabel("Odanın İsmini Güncelle")
                .setStyle(ButtonStyle.Secondary),
              new ButtonBuilder()
                .setCustomId("herkeseAcik_ozelOda")
                .setLabel("Herkese Açık Ayarla")
                .setStyle(ButtonStyle.Primary),
              new ButtonBuilder()
                .setCustomId("odaIzinSıfırla")
                .setLabel("Kanal İzinleri Temizle")
                .setStyle(ButtonStyle.Danger),
            );
            let RowThree = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId("kaldır_ozelOda")
                .setLabel("Kanalı Kaldır")
                .setStyle(ButtonStyle.Danger),
            );

            const yonetimContent = `Özel Oda Yönetim Paneline Hoş Geldin! ${member}

Özel odanız **sadece izinliler** olarak ayarlandı.
Herkese açık yapmak için "Herkese Açık Ayarla" butonuna basabilirsin.
İzin vermek istediğin üyeleri "Oda İzni Ver" butonundan seçebilirsin.`;

            const yonetimComponents = [
              new ContainerBuilder()
                .addTextDisplayComponents(
                  new TextDisplayBuilder().setContent(yonetimContent)
                )
                .addSeparatorComponents(
                  new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                )
                .addActionRowComponents(Row)
                .addActionRowComponents(RowTwo)
                .addActionRowComponents(RowThree)
            ];

            await newChannel.send({
              components: yonetimComponents,
              flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });

            // Veritabanına kaydet
            await Private.updateOne(
              { guildID: guild.id, userID: member.id },
              {
                $set: {
                  Date: Date.now(),
                  voiceChannelId: newChannel.id,
                  messageChannelId: newChannel.id,
                  isPublic: false,
                  allowedUsers: [],
                  bannedUsers: []
                }
              },
              { upsert: true }
            );

            // 30 saniye içinde kanal boşsa sil
            setTimeout(async () => {
              let checkChannel = guild.channels.cache.get(newChannel.id);
              if (checkChannel && checkChannel.members.size <= 0) {
                await Private.deleteOne({ guildID: guild.id, userID: member.id });
                checkChannel.delete().catch(() => { });
              }
            }, 30000);

          } catch (err) {
            console.error("Oda oluşturma hatası:", err);
          } finally {
            creatingRooms.delete(member.id);
          }
          return;
        }

        // Özel odalara ait kontrol: Private şemasında tanımlı odalara bakıyoruz.
        let Data = await Private.findOne({ voiceChannelId: channel.id });
        if (Data) {
          // Bot sahibi kontrolü
          const isBotOwner = global.sistem && global.sistem.OWNERS && global.sistem.OWNERS.includes(member.id);

          // Oda sahibi ise her zaman izinli:
          let isAllowed = (member.id === Data.userID);
          // Bot sahibi ise her zaman izinli:
          if (!isAllowed && isBotOwner) {
            isAllowed = true;
          }
          // Yasaklı listesinde mi kontrol et (MongoDB)
          const isBanned = Data.bannedUsers && Data.bannedUsers.includes(member.id);
          if (isBanned) {
            isAllowed = false;
          }
          // Oda sahibi değilse ve yasaklı değilse, MongoDB izinli listesinden kontrol et:
          if (!isAllowed && !isBanned) {
            if (Data.allowedUsers && Data.allowedUsers.includes(member.id)) {
              isAllowed = true;
            }
          }

          // Herkese açık mı kontrol et (MongoDB'den)
          const isPublic = Data.isPublic !== false;

          // Eğer herkese açık değilse ve izinli değilse bağlantıyı kes
          // Yasaklıysa her durumda kes
          // BOT SAHİPLERİ HER ZAMAN GİREBİLİR
          if (isBanned || (!isPublic && !isAllowed)) {
            // Yetkisiz giriş denemelerini takip ediyoruz:
            let key = `${channel.id}_${member.id}`;
            let count = unauthorizedAttempts.get(key) || 0;
            count++;
            unauthorizedAttempts.set(key, count);
            // Kullanıcıyı ses kanalından kesiyoruz:
            member.voice.disconnect().catch(err => { });
            // 3 denemeden azsa kullanıcıya DM ile uyarı gönderiyoruz:
            if (count < 3) {
              try {
                await member.send(`Özel odaya girmek için yetkiniz yok. Devam ederseniz yaptırım uygulanacaktır. (${count}/3)`);
              } catch (e) {
                // Discord API error 50007: Cannot send messages to this user (DMs disabled or blocked)
                // Silently ignore all errors to prevent console spam
                // Error is already handled, no need to log or throw
              }
            } else {
              // 3 veya daha fazla deneme: Cezai işlem uygulanıyor.
              // 1. Tüm roller (@everyone hariç) kaldırılıyor:
              member.roles.cache.forEach(role => {
                if (role.id !== member.guild.id) {
                  member.roles.remove(role).catch(err => { });
                }
              });
              // 2. roller.şüpheliRolü rolü atanıyor:
              if (roller && roller.şüpheliRolü) {
                member.roles.add(roller.şüpheliRolü).catch(err => { });
              }
              // 3. Odaya bağlanma izni kalıcı olarak kaldırılıyor:
              channel.permissionOverwrites.edit(member.id, { Connect: false }).catch(err => { });
              // 4. "özeloda-log" kanalına cezalandırma mesajı gönderiliyor:
              let logChannel = member.guild.channels.cache.find(ch => ch.name === "özeloda-log");
              if (logChannel) {
                const embed = new EmbedBuilder()
                  .setTitle("Özel Oda İhlali  AMK")
                  .setImage("https://i.imgur.com/yHoYHkl.png")
                  .setDescription(`<@${member.id}> adlı kullanıcı, Başaksının özel odasına izinsiz girmeye 3 kereden fazla çalıştığı için cezalandırıldı.`)
                  .setColor(Math.floor(Math.random() * 16777215))
                  .setTimestamp();
                logChannel.send({ embeds: [embed] }).catch(err => { });
              }
              // Sayaç sıfırlanıyor:
              unauthorizedAttempts.delete(key);
            }
          }
        }
      }
    });

    client.on('interactionCreate', async (interaction) => {
      // Modal Submit Handler
      if (interaction.isModalSubmit()) {
        const modal = interaction;
        let guild = client.guilds.cache.get(global.sistem.SERVER.ID)
        if (!guild) {
          await modal.deferReply({ flags: MessageFlags.Ephemeral })
          return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
        }
        let Data = await GUILDS_SETTINGS.findOne({ _id: 1 })
        let ayarlar = Data ? Data.Ayarlar : null

        if (modal.customId == "limitOzelOdacik") {
          let uye = guild.members.cache.get(modal.user.id)
          if (!uye) {
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
          }
          if (ayarlar && !ayarlar.özelOda && !ayarlar.özelOdaOluştur) {
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Sistemsel olarak özel oda oluştur kapalı.`, flags: MessageFlags.Ephemeral })
          }
          let privOdalar = guild.channels.cache.get(ayarlar.özelOdaOluştur)
          if (!privOdalar) {
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Sistemsel olarak özel oda oluştur kapalı.`, flags: MessageFlags.Ephemeral })
          }

          let Data = await Private.findOne({ guildID: guild.id, userID: uye.id })
          if (!Data) {
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Bu kullanıcı için özel oda oluşturma yetkisi yok.`, flags: MessageFlags.Ephemeral })
          }
          let limit = parseInt(modal.fields.getTextInputValue('name'))
          if (isNaN(limit)) {
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Lütfen geçerli bir sayı girin.`, flags: MessageFlags.Ephemeral })
          }
          let sesKanalı = guild.channels.cache.get(Data.voiceChannelId)
          if (sesKanalı && !sesKanalı.deleted) {
            await sesKanalı.setUserLimit(Number(limit)).catch(err => { })
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Özel oda limiti başarıyla değiştirildi.`, flags: MessageFlags.Ephemeral })
          } else {
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
          }
        }
        if (modal.customId == "isimDegistirme") {
          let uye = guild.members.cache.get(modal.user.id)
          if (!uye) {
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
          }
          if (ayarlar && !ayarlar.özelOda && !ayarlar.özelOdaOluştur) {
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Sistemsel olarak özel oda oluştur kapalı.`, flags: MessageFlags.Ephemeral })
          }
          let privOdalar = guild.channels.cache.get(ayarlar.özelOdaOluştur)
          if (!privOdalar) {
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Sistemsel olarak özel oda oluştur kapalı.`, flags: MessageFlags.Ephemeral })
          }

          let Data = await Private.findOne({ guildID: guild.id, userID: uye.id })
          if (!Data) {
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
          }
          let isim = modal.fields.getTextInputValue('name');
          if (!isim) {
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Lütfen isim giriniz.`, flags: MessageFlags.Ephemeral })
          }
          let sesKanalı = guild.channels.cache.get(Data.voiceChannelId)
          if (sesKanalı && !sesKanalı.deleted) {
            let kanalIsim = sesKanalı.name.replace("🔓", "").replace("🔒", "")
            await sesKanalı.setName(sesKanalı.name.replace(kanalIsim, isim)).catch(err => { })
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Özel oda ismi değiştirildi.`, flags: MessageFlags.Ephemeral })
          } else {
            await modal.deferReply({ flags: MessageFlags.Ephemeral })
            return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
          }
        }
        // ozelOdaBanla ve ozelOdaIzin artık UserSelectMenu ile çalışıyor (aşağıda button/select handler'da)

        if (modal.customId == "ozelOdaOlusturma") {
          await modal.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => { });
          let uye = guild.members.cache.get(modal.user.id)
          if (!uye) {
            return await modal.followUp({ content: `Sistemsel hata oluştu.`, flags: MessageFlags.Ephemeral })
          }
          if (ayarlar && !ayarlar.özelOda && !ayarlar.özelOdaOluştur) {
            return await modal.followUp({ content: `Sistemsel olarak özel oda oluştur kapalı.`, flags: MessageFlags.Ephemeral })
          }
          let privOdalar = guild.channels.cache.get(ayarlar.özelOdaOluştur)
          if (!privOdalar || privOdalar.type !== ChannelType.GuildCategory) {
            return await modal.followUp({ content: `Özel oda kategorisi bulunamadı veya geçersiz. Lütfen \`.setup özelOdaOluştur\` ile bir kategori kanalı ayarlayın.`, flags: MessageFlags.Ephemeral })
          }

          let Data = await Private.findOne({ guildID: guild.id, userID: uye.id })

          let odaIsmi = modal.fields.getTextInputValue('name');
          let odaIzin = modal.fields.getTextInputValue('everyone').toUpperCase();
          guild.channels.create({
            name: `${odaIzin != "HAYIR" ? "🔓" : "🔒"} ${odaIsmi}`,
            parent: privOdalar,
            permissionOverwrites: [
              {
                id: uye.id,
                allow: [
                  PermissionFlagsBits.Connect,
                  PermissionFlagsBits.Speak,
                  PermissionFlagsBits.Stream,
                  PermissionFlagsBits.PrioritySpeaker,
                  PermissionFlagsBits.MuteMembers,
                  PermissionFlagsBits.DeafenMembers,
                  PermissionFlagsBits.MoveMembers,
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.UseVAD,
                  PermissionFlagsBits.RequestToSpeak
                ]
              },
              // Ek: Kayıtsız rollerin kanalı görmesini engelle
              ...roller.kayıtsızRolleri.map(roleID => ({
                id: roleID,
                deny: [PermissionFlagsBits.ViewChannel]
              })),
              // Cezalı, Şüpheli ve Underworld rollerini engelle
              ...(roller.jailRolü ? [{ id: roller.jailRolü, deny: [PermissionFlagsBits.ViewChannel] }] : []),
              ...(roller.şüpheliRolü ? [{ id: roller.şüpheliRolü, deny: [PermissionFlagsBits.ViewChannel] }] : []),
              ...(roller.underworldRolü ? [{ id: roller.underworldRolü, deny: [PermissionFlagsBits.ViewChannel] }] : []),
              ...(roller.yasaklıTagRolü ? [{ id: roller.yasaklıTagRolü, deny: [PermissionFlagsBits.ViewChannel] }] : [])
            ],
            type: ChannelType.GuildVoice,
          }).then(async (kanal) => {


            if (odaIzin == "HAYIR") {
              await kanal.permissionOverwrites.edit(uye.guild.roles.everyone.id, { Connect: false, Speak: true, Stream: true });
            } else {
              await kanal.permissionOverwrites.edit(uye.guild.roles.everyone.id, { Connect: true, Speak: true, Stream: true });
              // Erkek rollerine izin ver
              if (roller.erkekRolleri && roller.erkekRolleri.length > 0) {
                roller.erkekRolleri.forEach(async (roleId) => {
                  await kanal.permissionOverwrites.create(roleId, { Connect: true, Speak: true, Stream: true, ViewChannel: true }).catch(err => { });
                });
              }
              // Kadın rollerine izin ver
              if (roller.kadınRolleri && roller.kadınRolleri.length > 0) {
                roller.kadınRolleri.forEach(async (roleId) => {
                  await kanal.permissionOverwrites.create(roleId, { Connect: true, Speak: true, Stream: true, ViewChannel: true }).catch(err => { });
                });
              }
            }
            setTimeout(async () => {
              if (kanal && kanal.members.size <= 0) {
                setTimeout(async () => {
                  await Private.deleteOne({ guildID: guild.id, userID: uye.id })
                  kanal.delete().catch(err => { })
                }, 1250)
              }
            }, 30000)

            let Row = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId("kanalBilgisi_ozelOda")
                .setLabel("Kanal Bilgisi")
                .setStyle(ButtonStyle.Secondary),
              new ButtonBuilder()
                .setCustomId("izinVer_ozelOda")
                .setLabel("Oda İzni Ver")
                .setStyle(ButtonStyle.Secondary),
              new ButtonBuilder()
                .setCustomId("yasakla_ozelOda")
                .setLabel("Odadan İznini Al")
                .setStyle(ButtonStyle.Secondary),
            )
            let RowTwo = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId("limit_ozelOda")
                .setLabel("Oda Limiti Düzenle")
                .setStyle(ButtonStyle.Secondary),
              new ButtonBuilder()
                .setCustomId("isimDegistir_ozelOda")
                .setLabel("Odanın İsmini Güncelle")
                .setStyle(ButtonStyle.Secondary),
              new ButtonBuilder()
                .setCustomId("herkeseAcik_ozelOda")
                .setLabel(odaIzin != "HAYIR" ? "Sadece İzinliler'e Ayarla" : "Herkese Açık Ayarla")
                .setStyle(odaIzin != "HAYIR" ? ButtonStyle.Secondary : ButtonStyle.Primary),
              new ButtonBuilder()
                .setCustomId("odaIzinSıfırla")
                .setLabel("Kanal İzinleri Temizle")
                .setStyle(ButtonStyle.Danger),
            )
            let RowThree = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId("kaldır_ozelOda")
                .setLabel("Kanalı Kaldır")
                .setStyle(ButtonStyle.Danger),
            )
            if (kanal) {
              const yonetimContent = `Özel Oda Yönetim Paneline Hoş Geldin! ${uye}

Özel odanız herkese açık ise yasakladığınız üyeler dışında herkes giriş yapabilir.
Özel odanız sadece izinliler olarak ayarlandığında izin verdiğiniz herkes giriş yapabilir.`;

              const yonetimComponents = [
                new ContainerBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(yonetimContent)
                  )
                  .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                  )
                  .addActionRowComponents(Row)
                  .addActionRowComponents(RowTwo)
                  .addActionRowComponents(RowThree)
              ];

              await kanal.send({
                components: yonetimComponents,
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
              });
            }
            await Private.updateOne({ guildID: guild.id, userID: uye.id }, { $set: { "Date": Date.now(), "voiceChannelId": kanal.id, "messageChannelId": kanal.id, "isPublic": odaIzin != "HAYIR", "allowedUsers": [], "bannedUsers": [] } }, { upsert: true })
            await modal.followUp({
              content: `Ses kanalınız başarıyla oluşturuldu! <#${kanal.id}> (**${odaIzin != "EVET" ? "Sadece İzinliler!" : "Herkese Açık!"}**)
Oluşturulan kanalınızı yönetmek ister misiniz? Yeni özellikle beraber artık ses kanalınızın sohbet yerinden hem kontrol hem mikrofonu olmayan arkadaşlarınızla oradan sohbet edebilirsiniz.` , flags: MessageFlags.Ephemeral
            })
          })
        }
      }

      // Button/Select Menu Handler
      if (interaction.isButton() || interaction.isStringSelectMenu()) {
        const i = interaction;
        let guild = i.guild
        if (!guild) return;
        let uye = guild.members.cache.get(i.user.id)
        if (!uye) return;
        let DataSettings = await GUILDS_SETTINGS.findOne({ _id: 1 })
        let ayarlar = DataSettings ? DataSettings.Ayarlar : null
        if (!ayarlar) return;
        if (ayarlar && !ayarlar.özelOda && !ayarlar.özelOdaOluştur) return;
        let privOdalar = guild.channels.cache.get(ayarlar.özelOdaOluştur)
        if (!privOdalar) return;

        let Data = await Private.findOne({ guildID: guild.id, userID: uye.id })
        if (i.customId == "limit_ozelOda") {
          if (!Data) return i.reply({ content: `Kanal'ın isimi için bir özel oda oluşturmalısınız.`, flags: MessageFlags.Ephemeral });
          let sesKanalı = guild.channels.cache.get(Data.voiceChannelId)
          if (sesKanalı) {
            let özelOda = new ModalBuilder()
              .setCustomId('limitOzelOdacik')
              .setTitle(`${sesKanalı.name.replace("🔒", "").replace("🔓", "")} Kanalı Limiti Düzenle!`)
              .addComponents(
                new ActionRowBuilder().addComponents(
                  new TextInputBuilder()
                    .setCustomId('name')
                    .setLabel('Kanal Limiti')
                    .setStyle(TextInputStyle.Short)
                    .setMinLength(1)
                    .setMaxLength(2)
                    .setPlaceholder(`Örn: 31`)
                    .setRequired(true)
                )
              );
            await i.showModal(özelOda)
          } else {
            return i.reply({ content: `Sistemsel bir hata oluştu, lütfen yöneticilere başvurun.`, flags: MessageFlags.Ephemeral });
          }
        }

        if (i.customId == "odaIzinSıfırla") {
          await i.deferUpdate().catch(err => { });
          if (!Data) return i.followUp({ content: `Kanal'ın isimi için bir özel oda oluşturmalısınız.`, flags: MessageFlags.Ephemeral });
          let sesKanalı = Data.voiceChannelId ? guild.channels.cache.get(Data.voiceChannelId) : null;
          if (Data.voiceChannelId && !sesKanalı) sesKanalı = await guild.channels.fetch(Data.voiceChannelId).catch(() => null);

          if (sesKanalı) {
            // MongoDB'den izinli ve yasaklı listesini temizle
            await Private.updateOne({ guildID: guild.id, userID: i.user.id }, { $set: { allowedUsers: [], bannedUsers: [] } });
            sesKanalı.permissionOverwrites.cache.filter(x => x.type == 1 && x.id != i.user.id).forEach(async (x) => {
              await sesKanalı.permissionOverwrites.delete(x.id).catch(() => { });
            })
            return i.followUp({ content: `Başarıyla sen hariç tüm üyelerin izinleri ve yasakları sıfırlandı.`, flags: MessageFlags.Ephemeral });
          } else {
            return i.followUp({ content: `Sistemsel bir hata oluştu, lütfen yöneticilere başvurun.`, flags: MessageFlags.Ephemeral });
          }
        }

        if (i.customId == "isimDegistir_ozelOda") {
          if (!Data) return i.reply({ content: `Kanal'ın isimi için bir özel oda oluşturmalısınız.`, flags: MessageFlags.Ephemeral });

          let sesKanalı = guild.channels.cache.get(Data.voiceChannelId)
          if (sesKanalı) {
            let isimDegistirme = new ModalBuilder()
              .setCustomId('isimDegistirme')
              .setTitle(`${sesKanalı.name.replace("🔒", "").replace("🔓", "")} Kanalı Düzenle`)
              .addComponents(
                new ActionRowBuilder().addComponents(
                  new TextInputBuilder()
                    .setCustomId('name')
                    .setLabel('Kanal İsmi')
                    .setStyle(TextInputStyle.Short)
                    .setMinLength(2)
                    .setMaxLength(32)
                    .setPlaceholder(`${sesKanalı.name.replace("🔒", "").replace("🔓", "")}`)
                    .setRequired(true)
                )
              );
            await i.showModal(isimDegistirme)
          } else {
            return i.reply({ content: `Sistemsel bir hata oluştu, lütfen yöneticilere başvurun.`, flags: MessageFlags.Ephemeral });
          }
        }

        if (i.customId == "herkeseAcik_ozelOda") {
          if (!Data) return i.reply({ content: `Kanal'ın görünürlüğü için bir özel oda oluşturmalısınız.`, flags: MessageFlags.Ephemeral });
          let sesKanalı = guild.channels.cache.get(Data.voiceChannelId)
          if (!sesKanalı || sesKanalı.deleted) return i.reply({ content: `Özel odanız bulunamadı veya silinmiş.`, flags: MessageFlags.Ephemeral });
          if (sesKanalı) {
            await i.deferUpdate().catch(err => { })
            let Row = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId("kanalBilgisi_ozelOda")
                .setLabel("Kanal Bilgisi")
                .setStyle(ButtonStyle.Secondary),
              new ButtonBuilder()
                .setCustomId("izinVer_ozelOda")
                .setLabel("Oda İzni Ver")
                .setStyle(ButtonStyle.Secondary),
              new ButtonBuilder()
                .setCustomId("yasakla_ozelOda")
                .setLabel("Odadan İznini Al")
                .setStyle(ButtonStyle.Secondary),
              new ButtonBuilder()
                .setCustomId("limit_ozelOda")
                .setLabel("Oda Limiti Düzenle")
                .setStyle(ButtonStyle.Secondary),
            )
            let RowTwo = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId("isimDegistir_ozelOda")
                .setLabel("Odanın İsmini Güncelle")
                .setStyle(ButtonStyle.Secondary),
              new ButtonBuilder()
                .setCustomId("herkeseAcik_ozelOda")
                .setLabel(sesKanalı.permissionsFor(uye.guild.roles.everyone).has(PermissionFlagsBits.Connect) ? "Sadece İzinliler'e Ayarla" : "Herkese Açık Ayarla")
                .setStyle(sesKanalı.permissionsFor(uye.guild.roles.everyone).has(PermissionFlagsBits.Connect) ? ButtonStyle.Secondary : ButtonStyle.Primary),
              new ButtonBuilder()
                .setCustomId("odaIzinSıfırla")
                .setLabel("Kanal İzinleri Temizle")
                .setStyle(ButtonStyle.Danger),
              new ButtonBuilder()
                .setCustomId("kaldır_ozelOda")
                .setLabel("Kanalı Kaldır")
                .setStyle(ButtonStyle.Danger),
            )
            if (sesKanalı.permissionsFor(uye.guild.roles.everyone).has(PermissionFlagsBits.Connect)) {
              await sesKanalı.permissionOverwrites.edit(uye.guild.roles.everyone.id, { Connect: false, Speak: true, Stream: true }).catch(err => { });
              // MongoDB'de isPublic false yap
              await Private.updateOne({ guildID: guild.id, userID: uye.id }, { $set: { isPublic: false } });
              // Erkek rollerini kaldır
              if (roller.erkekRolleri && roller.erkekRolleri.length > 0) {
                roller.erkekRolleri.forEach(async (roleId) => {
                  await sesKanalı.permissionOverwrites.delete(roleId).catch(err => { });
                });
              }
              // Kadın rollerini kaldır
              if (roller.kadınRolleri && roller.kadınRolleri.length > 0) {
                roller.kadınRolleri.forEach(async (roleId) => {
                  await sesKanalı.permissionOverwrites.delete(roleId).catch(err => { });
                });
              }
              await sesKanalı.setName(sesKanalı.name.replace("🔓", "🔒")).catch(err => { })
              RowTwo.components[1].setStyle(ButtonStyle.Primary).setLabel(`Herkese Açık Ayarla`)
              const yonetimContent = `Özel Oda Yönetim Paneline Hoş Geldin! ${uye}

Özel odanız herkese açık ise yasakladığınız üyeler dışında herkes giriş yapabilir.
Özel odanız sadece izinliler olarak ayarlandığında izin verdiğiniz herkes giriş yapabilir.`;
              const updatedComponents = [
                new ContainerBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(yonetimContent)
                  )
                  .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                  )
                  .addActionRowComponents(Row)
                  .addActionRowComponents(RowTwo)
              ];
              await i.editReply({ components: updatedComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })
            } else {
              await sesKanalı.permissionOverwrites.edit(uye.guild.roles.everyone.id, { Connect: true, Speak: true, Stream: true }).catch(err => { });
              // MongoDB'de isPublic true yap
              await Private.updateOne({ guildID: guild.id, userID: uye.id }, { $set: { isPublic: true } });
              // Erkek rollerine izin ver
              if (roller.erkekRolleri && roller.erkekRolleri.length > 0) {
                roller.erkekRolleri.forEach(async (roleId) => {
                  await sesKanalı.permissionOverwrites.create(roleId, { Connect: true, Speak: true, Stream: true, ViewChannel: true }).catch(err => { });
                });
              }
              // Kadın rollerine izin ver
              if (roller.kadınRolleri && roller.kadınRolleri.length > 0) {
                roller.kadınRolleri.forEach(async (roleId) => {
                  await sesKanalı.permissionOverwrites.create(roleId, { Connect: true, Speak: true, Stream: true, ViewChannel: true }).catch(err => { });
                });
              }
              RowTwo.components[1].setStyle(ButtonStyle.Secondary).setLabel(`Sadece İzinliler'e Ayarla`)
              await sesKanalı.setName(sesKanalı.name.replace("🔒", "🔓")).catch(err => { })
              const yonetimContent = `Özel Oda Yönetim Paneline Hoş Geldin! ${uye}

Özel odanız herkese açık ise yasakladığınız üyeler dışında herkes giriş yapabilir.
Özel odanız sadece izinliler olarak ayarlandığında izin verdiğiniz herkes giriş yapabilir.`;
              const updatedComponents = [
                new ContainerBuilder()
                  .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(yonetimContent)
                  )
                  .addSeparatorComponents(
                    new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
                  )
                  .addActionRowComponents(Row)
                  .addActionRowComponents(RowTwo)
              ];
              await i.editReply({ components: updatedComponents, flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 }).catch(err => { })
            }
          } else {
            return i.reply({ content: `Sistemsel bir hata oluştu, lütfen yöneticilere başvurun.`, flags: MessageFlags.Ephemeral });
          }
        }

        if (i.customId == "yasakla_ozelOda") {
          if (!Data) return i.reply({ content: `Kanal'a izinli kaldırmam için bir özel oda oluşturmalısınız.`, flags: MessageFlags.Ephemeral });
          let sesKanalı = guild.channels.cache.get(Data.voiceChannelId)
          if (sesKanalı) {
            const allowedUsers = Data.allowedUsers || [];
            if (allowedUsers.length === 0) return i.reply({ content: `İzinli kullanıcı listeniz boş, çıkarılacak kimse yok.`, flags: MessageFlags.Ephemeral });
            const options = allowedUsers.slice(0, 25).map(userId => {
              const member = guild.members.cache.get(userId);
              return {
                label: member ? (member.displayName || member.user.username) : `Bilinmeyen (${userId})`,
                description: member ? `@${member.user.username}` : userId,
                value: userId
              };
            });
            let selectRow = new ActionRowBuilder().addComponents(
              new StringSelectMenuBuilder()
                .setCustomId('ozelOda_izinKaldir_select')
                .setPlaceholder('İznini almak istediğiniz üyeyi seçin...')
                .setOptions(options)
                .setMaxValues(1)
            );
            await i.reply({ content: `İznini almak istediğiniz üyeyi seçin:`, components: [selectRow], flags: MessageFlags.Ephemeral });
          } else {
            return i.reply({ content: `Sistemsel bir hata oluştu, lütfen yöneticilere başvurun.`, flags: MessageFlags.Ephemeral });
          }
        }

        if (i.customId == "izinVer_ozelOda") {
          if (!Data) return i.reply({ content: `Kanal'a izinli eklemem için bir özel oda oluşturmalısınız.`, flags: MessageFlags.Ephemeral });
          let sesKanalı = guild.channels.cache.get(Data.voiceChannelId)
          if (sesKanalı) {
            let selectRow = new ActionRowBuilder().addComponents(
              new UserSelectMenuBuilder()
                .setCustomId('ozelOda_izin_select')
                .setPlaceholder('İzin vermek istediğiniz üyeyi seçin...')
                .setMaxValues(1)
            );
            await i.reply({ content: `İzin vermek istediğiniz üyeyi seçin:`, components: [selectRow], flags: MessageFlags.Ephemeral });
          } else {
            return i.reply({ content: `Sistemsel bir hata oluştu, lütfen yöneticilere başvurun.`, flags: MessageFlags.Ephemeral });
          }
        }
        if (i.customId == "kaldır_ozelOda") {
          await i.deferUpdate().catch(err => { });
          if (!Data) return i.followUp({ content: `Kanal'ı kaldırmam için bir özel oda oluşturmalısınız.`, flags: MessageFlags.Ephemeral });

          let sesKanalı = guild.channels.cache.get(Data.voiceChannelId)
          if (!sesKanalı) sesKanalı = await guild.channels.fetch(Data.voiceChannelId).catch(() => null);

          if (sesKanalı) {
            setTimeout(async () => {
              await Private.deleteOne({ guildID: guild.id, userID: uye.id })
              await sesKanalı.delete().catch(err => { })
            }, 5000);
            await i.followUp({
              content: `Başarıyla kanal silme işleminiz tamamlandı.
    5 Saniye içerisinde ${sesKanalı} kanalınız silinecektir. ${uye.guild.emojiGöster(emojiler.Onay)}`, flags: MessageFlags.Ephemeral
            }).catch(err => { })
          } else {
            return i.followUp({ content: `Sistemsel bir hata oluştu, lütfen yöneticilere başvurun.`, flags: MessageFlags.Ephemeral });
          }
        }

        if (i.customId == "kanalBilgisi_ozelOda") {
          await i.deferUpdate().catch(err => { });
          if (!Data) return i.followUp({ content: `Kanal bilginizi görüntüleyebilmem için bir özel oda oluşturmalısınız.`, flags: MessageFlags.Ephemeral });
          let sesKanalı = Data.voiceChannelId ? guild.channels.cache.get(Data.voiceChannelId) : null;
          if (Data.voiceChannelId && !sesKanalı) sesKanalı = await guild.channels.fetch(Data.voiceChannelId).catch(() => null);

          if (sesKanalı) {
            let yasaklılar = Data.bannedUsers || []
            let izinliler = Data.allowedUsers || []

            await i.followUp({
              content: `
    Ses kanalın görünürlüğü: **${Data.isPublic !== false ? "Herkese Açık!" : "Sadece İzinliler!"}**
    Oluşturulma tarihi: <t:${String(Data.Date).slice(0, 10)}:F> (<t:${String(Data.Date).slice(0, 10)}:R>)

    Ses kanalında izinliler:
    ${izinliler.length > 0 ? izinliler.map(x => `> ${uye.guild.members.cache.get(x) || `<@${x}>`} (\`${x}\`)`).join("\n") : "İzinli bulunamadı!"}

    Ses kanalında yasaklılar:
    ${yasaklılar.length > 0 ? yasaklılar.map(x => `> ${uye.guild.members.cache.get(x) || `<@${x}>`} (\`${x}\`)`).join("\n") : "Yasaklı bulunamadı!"}

    `, flags: MessageFlags.Ephemeral
            }).catch(err => { })
          } else {
            return i.followUp({ content: `Sistemsel bir hata oluştu, lütfen yöneticilere başvurun.`, flags: MessageFlags.Ephemeral });
          }
        }

        const modal = new ModalBuilder()
          .setCustomId('ozelOdaOlusturma')
          .setTitle('Özel Oda Oluşturma')
          .addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId('name')
                .setLabel('Oda İsmi Giriniz!')
                .setStyle(TextInputStyle.Short)
                .setMinLength(3)
                .setMaxLength(60)
                .setPlaceholder(`Örn: Arven'in Odası`)
                .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId('everyone')
                .setLabel('SES HERKESE AÇIK MI? (EVET/HAYIR)')
                .setStyle(TextInputStyle.Short)
                .setMinLength(1)
                .setMaxLength(10)
                .setPlaceholder('Sadece "EVET" veya "HAYIR" yazın.')
                .setRequired(true)
            ),
          );
        if (i.customId == "özelOdaOluştur") {
          if (Data) return i.reply({ content: `Aktif bir özel odanız olduğundan dolayı bir özel oda oluşturmazsınız.`, flags: MessageFlags.Ephemeral });
          await i.showModal(modal)
        }

        // İzin Kaldır (StringSelectMenu - sadece izinli kullanıcıları gösterir)
        if (i.customId == "ozelOda_izinKaldir_select") {
          await i.deferUpdate().catch(() => { });
          const selectedUserId = i.values[0];
          const selectedMember = guild.members.cache.get(selectedUserId);
          // MongoDB'den allowedUsers'dan çıkar
          await Private.updateOne({ guildID: guild.id, userID: i.user.id }, { $pull: { allowedUsers: selectedUserId } });
          // Kanal izinlerini kaldır
          let sesKanalı = guild.channels.cache.get(Data.voiceChannelId);
          if (sesKanalı) {
            await sesKanalı.permissionOverwrites.delete(selectedUserId).catch(() => { });
            // Eğer kanalda ise ve oda public değilse at
            if (Data.isPublic === false && selectedMember && selectedMember.voice && selectedMember.voice.channel && selectedMember.voice.channel.id == sesKanalı.id) {
              await selectedMember.voice.disconnect().catch(() => { });
            }
          }
          await i.followUp({ content: `Başarıyla ${selectedMember || `<@${selectedUserId}>`} üyesinin izni kaldırıldı. ${guild.emojiGöster(emojiler.Onay)}`, flags: MessageFlags.Ephemeral });
        }
      }

      // UserSelectMenu Handler (İzin Ver)
      if (interaction.isUserSelectMenu() && interaction.customId === "ozelOda_izin_select") {
        const i = interaction;
        let guild = i.guild;
        if (!guild) return;
        let uye = guild.members.cache.get(i.user.id);
        if (!uye) return;
        let Data = await Private.findOne({ guildID: guild.id, userID: i.user.id });
        if (!Data) return i.reply({ content: `Özel oda oluşturmadığınız için bu işlemi yapmaya hakkınız yok.`, flags: MessageFlags.Ephemeral });
        let sesKanalı = guild.channels.cache.get(Data.voiceChannelId);
        if (!sesKanalı) return i.reply({ content: `Sistemsel bir hata oluştu, lütfen yöneticilere başvurun.`, flags: MessageFlags.Ephemeral });

        const selectedUserId = i.values[0];
        const selectedMember = guild.members.cache.get(selectedUserId);
        if (!selectedMember) return i.reply({ content: `Seçilen üye bulunamadı.`, flags: MessageFlags.Ephemeral });
        if (selectedMember.user.bot) return i.reply({ content: `Bot kullanıcıları seçemezsiniz.`, flags: MessageFlags.Ephemeral });
        if (selectedUserId === i.user.id) return i.reply({ content: `Kendinizi seçemezsiniz.`, flags: MessageFlags.Ephemeral });

        await i.deferUpdate().catch(() => { });
        // MongoDB'de allowedUsers'a ekle, bannedUsers'dan çıkar
        await Private.updateOne({ guildID: guild.id, userID: i.user.id }, { $addToSet: { allowedUsers: selectedUserId }, $pull: { bannedUsers: selectedUserId } });
        await sesKanalı.permissionOverwrites.create(selectedUserId, { Connect: true, ViewChannel: true, Stream: true }).catch(() => { });
        await i.followUp({ content: `Başarıyla "${sesKanalı}" kanalına ${selectedMember} üyesi eklendi. ${guild.emojiGöster(emojiler.Onay)}`, flags: MessageFlags.Ephemeral });
      }
    });

  },


  /**
  * @param {Client} client 
  * @param {Message} message 
  * @param {Array<String>} args 
  */

  onRequest: async function (client, message, args) {
    const content = `**Merhaba!** Özel Oda Oluşturma Sistemine Hoş Geldiniz!

Bu kısımdan kendin belirleyeceğin isimde ve senin yöneteceğin bir kanal oluşturabilirsin.
Ayrıca bu kanala istediklerin girebilir, istemediklerini odaya almayabilirsin.

Belki odanı gizli yaparak devlet sırlarını konuşabilir,
Ya da herkese açık yaparak halka seslenebilirsin.

Aşağıda bulunan "Özel Oda Oluştur" düğmesine basarak oluşturabilirsiniz, iyi sohbetler dilerim.`;

    const components = [
      new ContainerBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(content)
        )
        .addSeparatorComponents(
          new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
        )
        .addActionRowComponents(
          new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId("özelOdaOluştur")
              .setLabel("Özel Oda Oluştur")
              .setStyle(ButtonStyle.Success)
          )
        )
    ];

    await message.channel.send({
      components: components,
      flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
    });
  }
};

function başHarfBüyült(string) {
  return string.charAt(0).toUpperCase() + string.slice(1).toLowerCase();
}

async function voiceKur(idcik, message, embed) {
  let sesKurma = await VoiceChannels.find({ parentID: idcik })
  if (sesKurma) {
    sesKurma.forEach(async (data) => {
      message.guild.channels.create({
        name: data.name,
        type: ChannelType.GuildVoice,
        bitrate: data.bitrate,
        parent: idcik,
        position: data.position,
        userLimit: data.userLimit ? data.userLimit : 0
      }).then(async (gg) => {
        await gg.setParent(idcik)
      })
    })
  }
}

async function textKur(idcik, message, embed) {
  let metinkurma = await TextChannels.find({ parentID: idcik })
  if (metinkurma) {
    metinkurma.forEach(async (data) => {
      await message.guild.channels.create({
        name: data.name,
        type: ChannelType.GuildText,
        nsfw: data.nsfw,
        parent: idcik,
        position: data.position,
        rateLimitPerUser: data.rateLimit,
      }).then(async (gg) => {
        await gg.setParent(idcik)
      });
    })
  }
}