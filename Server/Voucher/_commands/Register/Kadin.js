const { Client, Message, MessageFlags, TextDisplayBuilder, ContainerBuilder, SeparatorBuilder, SeparatorSpacingSize, ButtonBuilder, ButtonStyle, ActionRowBuilder, PermissionFlagsBits } = require("discord.js");
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
const Punitives = require('../../../../Global/Databases/Schemas/Global.Punitives');
const { genEmbed } = require('../../../../Global/Init/Embed');
const { Modal, TextInputComponent, showModal } = require('discord-modals');
const { rozetTrack } = require('../Staffs/Rozet');

module.exports = {
  Isim: "k",
  Komut: ["kadin", "kadın", "ka", "kayıt", "kayit"],
  Kullanim: "kadın Arven  <isim/nick>",
  Aciklama: "Belirtilen üye sunucuda kayıtsız bir üye ise kayıt etmek için kullanılır.",
  Kategori: "teyit",
  Extend: true,

  /**
  * @param {Client} client 
  */
  onLoad: function (client) {
    // Button handler sadece bir kez eklenmeli
    if (global._kadinRegisterLoaded) return;
    global._kadinRegisterLoaded = true;

    // Button handler for Kadın (kızlara da aynı mantık)
    client.on('interactionCreate', async (interaction) => {
      if (!interaction.isButton()) return;
      if (!interaction.customId.startsWith('kayit_')) return;
      if (interaction.customId.startsWith('kayit_iptal_')) return;

      const customIdParts = interaction.customId.split('_');
      const genderKey = customIdParts[1];
      const targetUserId = customIdParts[2];
      if (!['erkek', 'kadin'].includes(genderKey) || !targetUserId) return;
      const genderLabel = genderKey === 'erkek' ? 'Erkek' : 'Kadın';
      const staffMember = interaction.member;

      // Yetki kontrolü
      if (!roller.teyitciRolleri.some(oku => staffMember.roles.cache.has(oku)) &&
        !roller.üstYönetimRolleri.some(oku => staffMember.roles.cache.has(oku)) &&
        !roller.kurucuRolleri.some(oku => staffMember.roles.cache.has(oku)) &&
        !staffMember.permissions.has(PermissionFlagsBits.Administrator)) {
        return interaction.reply({ content: cevaplar.noyt, flags: MessageFlags.Ephemeral });
      }

      // Yetkili mi kontrol et (yaş zorunluluğu için) - sadece kurucu ve admin yaşsız kayıt yapabilir
      const canSkipAge = staffMember.permissions.has(PermissionFlagsBits.Administrator) ||
        (roller.kurucuRolleri && roller.kurucuRolleri.some(oku => staffMember.roles.cache.has(oku)));

      // Modal oluştur
      const modal = new Modal()
        .setCustomId(`kayit_modal_${genderKey}_${targetUserId}`)
        .setTitle(`${genderLabel} Kayıt`)
        .addComponents(
          new TextInputComponent()
            .setCustomId('isim')
            .setLabel('İsim')
            .setStyle('SHORT')
            .setPlaceholder('Örnek: Ayşe')
            .setRequired(true)
            .setMinLength(2)
            .setMaxLength(32),
          new TextInputComponent()
            .setCustomId('yas')
            .setLabel(canSkipAge ? 'Yaş (İsteğe Bağlı)' : 'Yaş (Zorunlu)')
            .setStyle('SHORT')
            .setPlaceholder('Örnek: 18')
            .setRequired(!canSkipAge && ayarlar.isimyas)
            .setMinLength(1)
            .setMaxLength(2)
        );

      try {
        await showModal(modal, { client: interaction.client, interaction: interaction });
      } catch (err) {
        if (!interaction.replied && !interaction.deferred) {
          return interaction.reply({ content: `${interaction.guild?.emojiGöster(emojiler.Iptal) || "❌"} Kayıt formu açılamadı, tekrar dene.`, flags: MessageFlags.Ephemeral }).catch(() => { });
        }
      }
    });

    // Modal submit handler
    client.on('modalSubmit', async (modal) => {
      if (!modal.customId.startsWith('kayit_modal_')) return;

      const modalIdParts = modal.customId.split('_');
      const genderKey = modalIdParts[2];
      const targetUserId = modalIdParts[3];
      if (!['erkek', 'kadin'].includes(genderKey) || !targetUserId) return;
      const genderLabel = genderKey === 'erkek' ? 'Erkek' : 'Kadın';
      const staffMember = modal.member;
      const guild = modal.guild;

      const getField = (id) => modal.getTextInputValue ? modal.getTextInputValue(id) : modal.fields.getTextInputValue(id);
      const rawIsim = getField('isim');
      let rawYas = getField('yas') || undefined;

      await modal.deferReply({ flags: MessageFlags.Ephemeral });

      // İsim validasyonu - sayı içeremez
      if (/\d/.test(rawIsim)) {
        return modal.editReply({ content: `${guild.emojiGöster(emojiler.Iptal)} İsim alanına sayı girilemez!` });
      }

      // Yaş validasyonu - sadece sayı olmalı
      if (rawYas && !/^\d+$/.test(rawYas)) {
        return modal.editReply({ content: `${guild.emojiGöster(emojiler.Iptal)} Yaş alanına sadece sayı girilmelidir!` });
      }

      const isim = rawIsim.split(' ').map(word => word.charAt(0).replace('i', 'İ').toUpperCase() + word.slice(1)).join(' ');
      let yas = rawYas ? parseInt(rawYas) : undefined;

      try {
        const uye = await guild.members.fetch(targetUserId).catch(() => null);
        if (!uye) return modal.editReply({ content: `${guild.emojiGöster(emojiler.Iptal)} Üye bulunamadı!` });

        // Kontroller
        if (uye.user.bot) return modal.editReply({ content: cevaplar.bot });
        if (!uye.manageable) return modal.editReply({ content: cevaplar.dokunulmaz });
        if (!staffMember.permissions.has(PermissionFlagsBits.Administrator) && staffMember.roles.highest.position <= uye.roles.highest.position) {
          return modal.editReply({ content: cevaplar.yetkiust });
        }
        if (roller.erkekRolleri.some(x => uye.roles.cache.has(x)) || roller.kadınRolleri.some(x => uye.roles.cache.has(x))) {
          return modal.editReply({ content: cevaplar.kayıtlı });
        }

        if (ayarlar.taglıalım && ayarlar.taglıalım != false
          && !uye.user.username.includes(ayarlar.tag)
          && !uye.roles.cache.has(roller.boosterRolü)
          && !uye.roles.cache.has(roller.vipRolü)
          && !staffMember.permissions.has(PermissionFlagsBits.Administrator)
          && !roller.kurucuRolleri.some(oku => staffMember.roles.cache.has(oku))) {
          return modal.editReply({ content: cevaplar.taglıalım });
        }

        if (ayarlar.teyitZorunlu && !uye.voice.channel
          && !uye.roles.cache.has(roller.boosterRolü)
          && !uye.roles.cache.has(roller.vipRolü)
          && !staffMember.permissions.has(PermissionFlagsBits.Administrator)
          && !roller.kurucuRolleri.some(oku => staffMember.roles.cache.has(oku))) {
          return modal.editReply({
            content: `${guild.emojiGöster(emojiler.Iptal)} **${ayarlar.serverName}** sunucusunda **Ses Teyit** zorunluluğu bulunduğundan dolayı ${uye} isimli üyenin kayıt işlemi iptal edildi.`
          });
        }

        if (Date.now() - uye.user.createdTimestamp < 1000 * 60 * 60 * 24 * 7
          && !staffMember.permissions.has(PermissionFlagsBits.Administrator)
          && !roller.kurucuRolleri.some(oku => staffMember.roles.cache.has(oku))
          && !roller.üstYönetimRolleri.some(oku => staffMember.roles.cache.has(oku))) {
          return modal.editReply({ content: cevaplar.yenihesap });
        }

        if (uye.roles.cache.has(roller.şüpheliRolü)
          && uye.roles.cache.has(roller.jailRolü)
          && uye.roles.cache.has(roller.underworldRolü)
          && uye.roles.cache.has(roller.yasaklıTagRolü)
          && !staffMember.permissions.has(PermissionFlagsBits.Administrator)
          && !roller.kurucuRolleri.some(oku => staffMember.roles.cache.has(oku))) {
          return modal.editReply({ content: cevaplar.cezaliüye });
        }

        // Kayıt yasaklı kontrolü - lean() ile
        const kayitYasakliModal = await Punitives.findOne({ Member: uye.id, Type: "Kayıt Yasaklı", Active: true }).lean();
        if (kayitYasakliModal) return modal.editReply({ content: `${guild.emojiGöster(emojiler.Iptal)} Bu üye **Kayıt Yasaklı** olduğundan kayıt işlemi yapılamaz.` });

        // Yaş kontrolü
        if (ayarlar.isimyas && yas && yas < ayarlar.minYaş) {
          return modal.editReply({ content: cevaplar.yetersizyaş });
        }

        // Ceza puanı kontrolü
        const cezaPuanı = await uye.cezaPuan();
        if (cezaPuanı >= 100 && !staffMember.permissions.has(PermissionFlagsBits.Administrator) &&
          (roller.sorunÇözmeciler && !roller.sorunÇözmeciler.some(x => staffMember.roles.cache.has(x))) &&
          !roller.kurucuRolleri.some(oku => staffMember.roles.cache.has(oku))) {
          return modal.editReply({ content: `${guild.emojiGöster(emojiler.Iptal)} Bu üyenin ceza puanı 100'ün üzerinde!` });
        }

        // İsim oluştur
        const setName = (ayarlar.isimyas && yas) ? `${isim} | ${yas}` : isim;

        // Tag prefix hesapla
        let tagPrefix = "";
        if (ayarlar.type) {
          if (!ayarlar.tag) {
            if (ayarlar.tagsiz) tagPrefix = ayarlar.tagsiz;
          } else {
            const hasTagInUsername = uye.user.username.includes(ayarlar.tag);
            const hasTagRole = roller.tagRolü && uye.roles.cache.has(roller.tagRolü);
            let hasPrimaryGuild = false;
            if (ayarlar.guildtag) {
              try {
                const memberData = await client.rest.get(`/guilds/${guild.id}/members/${uye.id}`);
                const primaryGuildData = memberData?.user?.primary_guild || {};
                const primaryGuildId = primaryGuildData.identity_guild_id || null;
                const identityEnabled = primaryGuildData.identity_enabled ?? null;
                hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
              } catch (err) { }
            }
            if (hasTagInUsername || hasTagRole || hasPrimaryGuild) {
              tagPrefix = ayarlar.tag;
            } else if (ayarlar.tagsiz) {
              tagPrefix = ayarlar.tagsiz;
            }
          }
        } else {
          let hasPrimaryGuild = false;
          if (ayarlar.guildtag) {
            try {
              const memberData = await client.rest.get(`/guilds/${guild.id}/members/${uye.id}`);
              const primaryGuildData = memberData?.user?.primary_guild || {};
              const primaryGuildId = primaryGuildData.identity_guild_id || null;
              const identityEnabled = primaryGuildData.identity_enabled ?? null;
              hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
            } catch (err) { }
          }
          if (hasPrimaryGuild) {
            tagPrefix = ayarlar.tag || "";
          } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
            tagPrefix = ayarlar.tagsiz;
          }
        }

        // Kayıt işlemi - paralel çalıştır
        await Promise.all([
          uye.setNickname(tagPrefix ? `${tagPrefix} ${setName}` : setName).catch(() => { }),
          uye.Register(`${setName}`, genderLabel, staffMember, yas)
        ]);
        client.Upstaffs.addPoint(staffMember.id, _statSystem.points.record, "Kayıt");
        rozetTrack(staffMember.id, guild, 'kayit', 1).catch(() => { });

        // İstatistikleri çek - tek sorgu, lean() ile
        const updatedData = await Users.findOne({ _id: staffMember.id }, { Records: 1 }).lean();
        let newTotal = 0, newErkek = 0, newKadin = 0;
        if (updatedData?.Records?.length) {
          newTotal = updatedData.Records.length;
          for (const rec of updatedData.Records) {
            if (rec.Gender === "Erkek") newErkek++;
            else if (rec.Gender === "Kadın") newKadin++;
          }
        }

        const regContent = `
${guild.emojiGöster(emojiler.uye)}**Yetkilinin İstatistikleri**  ${guild.emojiGöster(emojiler.unlem)} **Kullanıcının Kayıt Bilgileri**
${guild.emojiGöster(emojiler.Stat)} **Yetkili:** ${staffMember}            ${guild.emojiGöster(emojiler.miniicon)} **Kayıt Edilen Kullanıcı:** ${uye}
${guild.emojiGöster(emojiler.Stat)} **Toplam Kayıt:** ${newTotal}             ${guild.emojiGöster(emojiler.miniicon)} **Kullanıcının Cinsiyeti:** ${genderLabel === "Erkek" ? guild.emojiGöster(emojiler.erkekTepkiID) : guild.emojiGöster(emojiler.kadınTepkiID)}
${guild.emojiGöster(emojiler.Stat)} **Erkek Kayıt:** ${newErkek}              ${guild.emojiGöster(emojiler.miniicon)} **Kayıt Eden Yetkili:** ${staffMember}
${guild.emojiGöster(emojiler.Stat)} **Kadın Kayıt:** ${newKadin}              ${guild.emojiGöster(emojiler.miniicon)} **Tarih:** ${tarihsel(Date.now())}
        `;

        const regComponents = [
          new ContainerBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(regContent),
            )
            .addSeparatorComponents(
              new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
            )
            .addActionRowComponents(
              new ActionRowBuilder()
                .addComponents(
                  new ButtonBuilder()
                    .setCustomId("genderbtn")
                    .setLabel(genderLabel)
                    .setEmoji("wortex_Onay")
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(true)
                ),
            ),
        ];

        // Mesajı güncelle
        if (modal.message?._kayitFlag) modal.message._kayitFlag.set();
        await modal.message.edit({
          components: regComponents,
          flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] }
        }).catch(() => { });

        const onayEmoji = guild.emojiGöster(emojiler.Onay);
        if (modal.message?.reference?.messageId) {
          const originalMsg = await modal.message.channel.messages.fetch(modal.message.reference.messageId).catch(() => null);
          if (originalMsg) originalMsg.react(onayEmoji?.id || undefined).catch(() => { });
        }

        await modal.editReply({ content: `${guild.emojiGöster(emojiler.Onay)} ${uye} başarıyla **${genderLabel}** olarak kayıt edildi!` });
      } catch (error) {
        console.error(`${genderLabel} kayıt modal hatası:`, error);
        await modal.editReply({ content: `${guild.emojiGöster(emojiler.Iptal)} Bir hata oluştu!` }).catch(() => { });
      }
    });
  },

  /**
  * @param {Client} client 
  * @param {Message} message 
  * @param {Array<String>} args 
  */

  onRequest: async function (client, message, args) {
    if (ayarlar.dugmeliKayit) {
      let uye = message.mentions.members.first();
      if (!uye && args[0]) {
        try {
          uye = await message.guild.members.fetch(args[0]).catch(() => null);
        } catch (err) { }
      }
      if (!roller.teyitciRolleri.some(oku => message.member.roles.cache.has(oku))
        && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku))
        && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))
        && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
        return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
      }
      if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

      // Düğmeli kayıt aktifken isim/yaş girilmediyse panel akışı kullanılır
      if (!args[1]) {
        if (message.author.id === uye.id)
          return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));
        if (uye.user.bot)
          return message.reply({ content: cevaplar.bot, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (!uye.manageable)
          return message.reply({ content: cevaplar.dokunulmaz, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 5000));
        if (roller.erkekRolleri.some(x => uye.roles.cache.has(x)) || roller.kadınRolleri.some(x => uye.roles.cache.has(x)))
          return message.reply({ content: cevaplar.kayıtlı, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
        if (message.member.roles.highest.position <= uye.roles.highest.position)
          return message.reply({ content: cevaplar.yetkiust, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 5000));

        // Kayıt yasaklı kontrolü - lean() ile
        const kayitYasakliVar = await Punitives.findOne({ Member: uye.id, Type: "Kayıt Yasaklı", Active: true }).lean();
        if (kayitYasakliVar) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu üye **Kayıt Yasaklı** olduğundan kayıt işlemi yapılamaz.`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

        // Butonları göster
        const erkekButton = new ButtonBuilder()
          .setCustomId(`kayit_erkek_${uye.id}`)
          .setLabel('Erkek')
          .setStyle(ButtonStyle.Primary);

        const kadinButton = new ButtonBuilder()
          .setCustomId(`kayit_kadin_${uye.id}`)
          .setLabel('Kadın')
          .setStyle(ButtonStyle.Danger);

        const iptalButton = new ButtonBuilder()
          .setCustomId(`kayit_iptal_${uye.id}`)
          .setLabel('İptal')
          .setStyle(ButtonStyle.Secondary);

        // Emoji ekle (varsa)
        const erkekEmoji = message.guild.emojiGöster(emojiler.erkekTepkiID);
        const kadinEmoji = message.guild.emojiGöster(emojiler.kadınTepkiID);
        const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
        if (erkekEmoji) erkekButton.setEmoji(erkekEmoji.id);
        if (kadinEmoji) kadinButton.setEmoji(kadinEmoji.id);
        if (iptalEmoji) iptalButton.setEmoji(iptalEmoji.id);

        // V2 Components ile modern tasarım
        const uyeEmoji = message.guild.emojiGöster(emojiler.uye) || "👤";
        const unlemEmoji = message.guild.emojiGöster(emojiler.unlem) || "⚠️";
        const statEmoji = message.guild.emojiGöster(emojiler.Stat) || "📊";

        // Eski isimleri çek - lean() ile
        const uyeIsimData = await Users.findOne({ _id: uye.id }, { Names: 1 }).lean();
        let eskiIsimler = "";
        if (uyeIsimData?.Names?.length) {
          const filteredNames = uyeIsimData.Names
            .filter(x => x.State && x.State !== "Kayıtsıza Atıldı")
            .sort((a, b) => (b.Date || 0) - (a.Date || 0))
            .slice(0, 5);
          if (filteredNames.length) {
            eskiIsimler = "\n" + filteredNames.map((name, i) => {
              const tarih = name.Date ? `<t:${String(name.Date).slice(0, 10)}:R>` : "Tarih yok";
              return `**${i + 1}.** \`${name.Name}\` • **${name.State}** • ${tarih}`;
            }).join("\n");
          }
        }

        const kayitContainer = new ContainerBuilder();

        // Başlık
        kayitContainer.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`${uyeEmoji} ${uye} (\`${uye.id}\`) isimli üyenin kayıt paneli`)
        );

        kayitContainer.addSeparatorComponents(
          new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
        );

        // Bilgiler
        kayitContainer.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`${statEmoji} **Yetkili:** ${message.member}\n${statEmoji} **Süre:** <t:${Math.floor((Date.now() + 30000) / 1000)}:R>`)
        );

        // Eski isimler varsa göster
        if (eskiIsimler) {
          kayitContainer.addSeparatorComponents(
            new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
          );
          kayitContainer.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`${unlemEmoji} **Kayıt Geçmişi**${eskiIsimler}`)
          );
        }

        kayitContainer.addSeparatorComponents(
          new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true)
        );

        kayitContainer.addActionRowComponents(
          new ActionRowBuilder().addComponents(erkekButton, kadinButton, iptalButton)
        );

        const sentMessage = await message.reply({
          components: [kayitContainer],
          flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] }
        });

        // 30 saniye collector
        let kayitTamamlandi = false;
        const collector = sentMessage.createMessageComponentCollector({
          time: 30000,
          filter: (i) => i.customId.startsWith('kayit_')
        });

        // Modal handler'dan erişilebilmesi için mesaja flag ekle
        sentMessage._kayitFlag = { set: () => { kayitTamamlandi = true; collector.stop('kayit_tamamlandi'); } };

        collector.on('collect', async (i) => {
          if (i.user.id !== message.author.id) {
            if (!i.deferred && !i.replied) {
              await i.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu paneli sadece komutu kullanan yetkili yönetebilir.`, flags: MessageFlags.Ephemeral }).catch(() => { });
            }
            return;
          }

          if (i.customId === `kayit_iptal_${uye.id}`) {
            if (!i.deferred && !i.replied) {
              await i.deferUpdate().catch(() => { });
            }
            collector.stop('cancelled');
            const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
            message.react(iptalEmoji?.id || undefined).catch(() => { });
            await sentMessage.delete().catch(() => { });
          }
        });

        collector.on('end', async (collected, reason) => {
          if (reason === 'time' && !kayitTamamlandi) {
            const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
            message.react(iptalEmoji?.id || undefined).catch(() => { });
            await sentMessage.delete().catch(() => { });
          }
        });

        return;
      }

      // ESKİ SİSTEM DEVAM EDİYOR (argüman varsa)
      // Paralel sorgu - lean() ile
      const [uyarısıVar, kayitYasakliVar2] = await Promise.all([
        Punitives.findOne({ Member: uye.id, Type: "Uyarılma" }).lean(),
        Punitives.findOne({ Member: uye.id, Type: "Kayıt Yasaklı", Active: true }).lean()
      ]);
      if (kayitYasakliVar2) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu üye **Kayıt Yasaklı** olduğundan kayıt işlemi yapılamaz.`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
      if (message.author.id === uye.id)
        return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));
      if (uye.user.bot)
        return message.reply({ content: cevaplar.bot, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
      if (!uye.manageable)
        return message.reply({ content: cevaplar.dokunulmaz, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 5000));
      if (roller.erkekRolleri.some(x => uye.roles.cache.has(x)) || roller.kadınRolleri.some(x => uye.roles.cache.has(x)))
        return message.reply({ content: cevaplar.kayıtlı, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
      if (message.member.roles.highest.position <= uye.roles.highest.position)
        return message.reply({ content: cevaplar.yetkiust, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 5000));

      if (ayarlar.taglıalım && ayarlar.taglıalım != false
        && !uye.user.username.includes(ayarlar.tag)
        && !uye.roles.cache.has(roller.boosterRolü)
        && !uye.roles.cache.has(roller.vipRolü)
        && !message.member.permissions.has(PermissionFlagsBits.Administrator)
        && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) {
        return message.reply({ content: cevaplar.taglıalım, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 5000));
      }

      if (ayarlar.teyitZorunlu && !uye.voice.channel
        && !uye.roles.cache.has(roller.boosterRolü)
        && !uye.roles.cache.has(roller.vipRolü)
        && !message.member.permissions.has(PermissionFlagsBits.Administrator)
        && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) {
        return message.reply({
          embeds: [new genEmbed()
            .setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} **${ayarlar.serverName}** sunucusunda **Ses Teyit** zorunluluğu bulunduğundan dolayı ${uye} isimli üyenin kayıt işlemi \`${tarihsel(Date.now())}\` tarihinde iptal edildi.`)
            .setFooter({ text: `Belirtilen üyenin seste bulunmasıyla, iconURL: tekrardan teyit alınabilir.` })],
          allowedMentions: { parse: [] }
        }).then(x => {
          const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
          message.react(iptalEmoji?.id || undefined).catch(err => { });
          setTimeout(() => { x.delete().catch(err => { }); }, 15000);
        });
      }

      if (Date.now() - uye.user.createdTimestamp < 1000 * 60 * 60 * 24 * 7
        && !message.member.permissions.has(PermissionFlagsBits.Administrator)
        && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))
        && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku))) {
        return message.reply({ content: cevaplar.yenihesap, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));
      }

      if (uye.roles.cache.has(roller.şüpheliRolü)
        && uye.roles.cache.has(roller.jailRolü)
        && uye.roles.cache.has(roller.underworldRolü)
        && uye.roles.cache.has(roller.yasaklıTagRolü)
        && !message.member.permissions.has(PermissionFlagsBits.Administrator)
        && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) {
        return message.reply({ content: cevaplar.cezaliüye, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 5000));
      }

      args = args.filter(a => a !== "" && a !== " ").splice(1);
      let setName;
      let isim = args.filter(arg => isNaN(arg))
        .map(arg => arg.charAt(0).replace('i', "İ").toUpperCase() + arg.slice(1))
        .join(" ");
      if (!isim)
        return message.reply({ content: cevaplar.argümandoldur, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

      let yaş = args.filter(arg => !isNaN(arg))[0] || undefined;
      const canSkipAge = message.member.permissions.has(PermissionFlagsBits.Administrator) ||
        (roller.kurucuRolleri && roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)));
      if (ayarlar.isimyas && !yaş && !canSkipAge)
        return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Yaş bilgisi zorunludur! Kullanım: .k @arven isim yaş`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
      if (ayarlar.isimyas && yaş < ayarlar.minYaş)
        return message.reply({ content: cevaplar.yetersizyaş, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));

      if (ayarlar.isimyas && yaş) {
        setName = `${isim} | ${yaş}`;
      } else {
        setName = `${isim}`;
      }

      let cezaPuanı = await uye.cezaPuan();
      if (cezaPuanı >= 100
        && !message.member.permissions.has(PermissionFlagsBits.Administrator)
        && (roller.sorunÇözmeciler && !roller.sorunÇözmeciler.some(x => message.member.roles.cache.has(x)))
        && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) {
        return message.reply({
          embeds: [new genEmbed()
            .setDescription(`Belirlenen ${uye} isimli üyenin ceza puanı 100'ün üzerinde olduğu için kayıt işlemi alınamıyor. 
Bir itirazınız var ise ${roller.sorunÇözmeciler
                ? roller.sorunÇözmeciler.filter(x => message.guild.roles.cache.has(x)).map(x => message.guild.roles.cache.get(x)).join(", ")
                : roller.altYönetimRolleri.filter(x => message.guild.roles.cache.has(x)).map(x => message.guild.roles.cache.get(x)).join(", ")} rolü ve üstündeki rollerden herhangi bir yetkiliye ulaşınız ve durumu onlara da anlatınız.`)],
          allowedMentions: { parse: [] }
        }).then(x => {
          const _iptalEm = message.guild.emojiGöster(emojiler.Iptal); if (_iptalEm?.id) message.react(_iptalEm.id).catch(() => { });
          setTimeout(() => { x.delete().catch(err => { }); }, 15000);
        });
      }

      let titleText = `${message.guild.name} sunucusu`;

      // Eski isimleri çek - lean() ile
      const uyeIsimData2 = await Users.findOne({ _id: uye.id }, { Names: 1 }).lean();
      let eskiIsimler2 = "";
      if (uyeIsimData2?.Names?.length) {
        const filteredNames2 = uyeIsimData2.Names
          .filter(x => x.State && x.State !== "Kayıtsıza Atıldı")
          .sort((a, b) => (b.Date || 0) - (a.Date || 0))
          .slice(0, 5);
        if (filteredNames2.length) {
          eskiIsimler2 = "\n" + filteredNames2.map((name, i) => {
            const tarih = name.Date ? `<t:${String(name.Date).slice(0, 10)}:R>` : "Tarih yok";
            return `**${i + 1}.** \`${name.Name}\` • **${name.State}** • ${tarih}`;
          }).join("\n");
        }
      }

      let descriptionText;
      if (uyarısıVar) {
        descriptionText = `${uye} (\`${setName}\`) isimli üyenin, birden fazla cezası veya uyarısı bulunmakta kontrol ediniz ve daha sonra kayıt işlemini tamamlanabilmesi için, lütfen aşağıdaki düğmelerden cinsiyetini seçiniz.`;
      } else {
        descriptionText = `${uye} (\`${setName}\`) isimli üyenin kayıt işlemini tamamlayabilmek için, lütfen aşağıdaki düğmelerden cinsiyetini seçiniz.`;
      }

      const oldContainer = new ContainerBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`## ${titleText}`),
        )
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(descriptionText),
        );

      if (eskiIsimler2) {
        oldContainer.addSeparatorComponents(
          new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
        );
        oldContainer.addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`${message.guild.emojiGöster(emojiler.unlem) || "⚠️"} **Kayıt Geçmişi**${eskiIsimler2}`),
        );
      }

      oldContainer.addSeparatorComponents(
        new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
      );
      oldContainer.addActionRowComponents(
        new ActionRowBuilder()
          .addComponents(
            (() => {
              const erkekBtn = new ButtonBuilder()
                .setCustomId(`erkekyaxd_${message.member.id}_${uye.id}`)
                .setLabel('Erkek')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("erkek");
              return erkekBtn;
            })(),
            (() => {
              const kadinBtn = new ButtonBuilder()
                .setCustomId(`lesbienaq_${message.member.id}_${uye.id}`)
                .setLabel('Kadın')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("kadin");
              return kadinBtn;
            })(),
            (() => {
              const iptalBtn = new ButtonBuilder()
                .setCustomId(`iptal_${message.member.id}_${uye.id}`)
                .setLabel('İptal')
                .setStyle(ButtonStyle.Danger);
              const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
              if (iptalEmoji && iptalEmoji.id) {
                iptalBtn.setEmoji({ id: iptalEmoji.id, name: iptalEmoji.name || null });
              }
              return iptalBtn;
            })(),
          ),
      );

      const components = [oldContainer];

      const filter = i => i.user.id === message.member.id;
      let regPanel = await message.reply({
        components: components,
        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] }
      });
      const collector = regPanel.createMessageComponentCollector({ filter, time: 30000, max: 1 });
      let isProcessing = false;

      collector.on('collect', async i => {
        if (isProcessing) {
          try {
            if (!i.replied && !i.deferred) {
              await i.deferUpdate().catch(() => { });
            }
          } catch (err) { }
          return;
        }

        isProcessing = true;
        collector.stop('kayit_basladi');

        try {
          if (!i.replied && !i.deferred) {
            await i.deferUpdate().catch(() => { });
          }
        } catch (err) { }

        if (i.customId.startsWith('iptal_')) {
          await regPanel.edit({ components: [] }).catch(() => { });
          regPanel.delete().catch(err => { });
          const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
          message.react(iptalEmoji?.id || undefined).catch(err => { });
          return;
        }

        let gender = i.customId.startsWith('erkekyaxd_') ? "Erkek" : "Kadın";
        let tagPrefix = "";
        if (ayarlar.type) {
          if (!ayarlar.tag) {
            if (ayarlar.tagsiz) tagPrefix = ayarlar.tagsiz;
          } else {
            const hasTagInUsername = uye.user.username.includes(ayarlar.tag);
            const hasTagRole = roller.tagRolü && uye.roles.cache.has(roller.tagRolü);
            let hasPrimaryGuild = false;
            if (ayarlar.guildtag) {
              try {
                const memberData = await client.rest.get(`/guilds/${uye.guild.id}/members/${uye.id}`);
                const primaryGuildData = memberData?.user?.primary_guild || {};
                const primaryGuildId = primaryGuildData.identity_guild_id || null;
                const identityEnabled = primaryGuildData.identity_enabled ?? null;
                hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
              } catch (err) { }
            }
            if (hasTagInUsername || hasTagRole || hasPrimaryGuild) {
              tagPrefix = ayarlar.tag;
            } else if (ayarlar.tagsiz) {
              tagPrefix = ayarlar.tagsiz;
            }
          }
        } else {
          let hasPrimaryGuild = false;
          if (ayarlar.guildtag) {
            try {
              const memberData = await client.rest.get(`/guilds/${uye.guild.id}/members/${uye.id}`);
              const primaryGuildData = memberData?.user?.primary_guild || {};
              const primaryGuildId = primaryGuildData.identity_guild_id || null;
              const identityEnabled = primaryGuildData.identity_enabled ?? null;
              hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
            } catch (err) { }
          }
          if (hasPrimaryGuild) {
            tagPrefix = ayarlar.tag || "";
          } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
            tagPrefix = ayarlar.tagsiz;
          }
        }
        // Kayıt işlemi - paralel
        await Promise.all([
          uye.setNickname(tagPrefix ? `${tagPrefix} ${setName}` : setName).catch(() => { }),
          uye.Register(`${setName}`, gender, message.member, yaş)
        ]);
        client.Upstaffs.addPoint(message.member.id, _statSystem.points.record, "Kayıt");
        rozetTrack(message.member.id, message.guild, 'kayit', 1).catch(() => { });

        // İstatistikleri çek - tek sorgu, lean() ile
        const updatedData = await Users.findOne({ _id: message.member.id }, { Records: 1 }).lean();
        let newTotal = 0, newErkek = 0, newKadin = 0;
        if (updatedData?.Records?.length) {
          newTotal = updatedData.Records.length;
          for (const rec of updatedData.Records) {
            if (rec.Gender === "Erkek") newErkek++;
            else if (rec.Gender === "Kadın") newKadin++;
          }
        }

        let regContent = `
${message.guild.emojiGöster(emojiler.uye)}**Yetkilinin İstatistikleri**  ${message.guild.emojiGöster(emojiler.unlem)} **Kullanıcının Kayıt Bilgileri**
${message.guild.emojiGöster(emojiler.Stat)} **Yetkili:** ${message.member}            ${message.guild.emojiGöster(emojiler.miniicon)} **Kayıt Edilen Kullanıcı:** ${uye}
${message.guild.emojiGöster(emojiler.Stat)} **Toplam Kayıt:** ${newTotal}             ${message.guild.emojiGöster(emojiler.miniicon)} **Kullanıcının Cinsiyeti:** ${gender === "Erkek" ? message.guild.emojiGöster(emojiler.erkekTepkiID) : message.guild.emojiGöster(emojiler.kadınTepkiID)}
${message.guild.emojiGöster(emojiler.Stat)} **Erkek Kayıt:** ${newErkek}              ${message.guild.emojiGöster(emojiler.miniicon)} **Kayıt Eden Yetkili:** ${message.member}
${message.guild.emojiGöster(emojiler.Stat)} **Kadın Kayıt:** ${newKadin}              ${message.guild.emojiGöster(emojiler.miniicon)} **Tarih:** ${tarihsel(Date.now())}
          `;

        const regComponents = [
          new ContainerBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(regContent),
            )
            .addSeparatorComponents(
              new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
            )
            .addActionRowComponents(
              new ActionRowBuilder()
                .addComponents(
                  new ButtonBuilder()
                    .setCustomId("genderbtn")
                    .setLabel(gender === "Erkek" ? "Erkek" : "Kadın")
                    .setEmoji("wortex_Onay")
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(true)
                ),
            ),
        ];

        try {
          await regPanel.edit({
            components: regComponents,
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
          });
        } catch (editErr) {
        }

        const onayEmoji = message.guild.emojiGöster(emojiler.Onay);
        if (onayEmoji?.id) message.react(onayEmoji.id).catch(() => { });
      });

      collector.on('end', async (collected, reason) => {
        if (reason === 'time') {
          try {
            await regPanel.delete().catch(err => { });
            const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
            message.react(iptalEmoji?.id || undefined).catch(err => { });
          } catch (err) {
          }
        }
      });

      return;
    }

    let uye = message.mentions.members.first();
    if (!uye && args[0]) {
      try {
        uye = await message.guild.members.fetch(args[0]).catch(() => null);
      } catch (err) { }
    }
    if (!roller.teyitciRolleri.some(oku => message.member.roles.cache.has(oku))
      && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku))
      && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))
      && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
      return message.reply({ content: cevaplar.noyt, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    }
    if (!uye) return message.reply({ content: cevaplar.üye, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

    const [uyarısıVar, kayitYasakliVar3] = await Promise.all([
      Punitives.findOne({ Member: uye.id, Type: "Uyarılma" }).lean(),
      Punitives.findOne({ Member: uye.id, Type: "Kayıt Yasaklı", Active: true }).lean()
    ]);
    if (kayitYasakliVar3) return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Bu üye **Kayıt Yasaklı** olduğundan kayıt işlemi yapılamaz.`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (message.author.id === uye.id)
      return message.reply({ content: cevaplar.kendi, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));
    if (uye.user.bot)
      return message.reply({ content: cevaplar.bot, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (!uye.manageable)
      return message.reply({ content: cevaplar.dokunulmaz, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 5000));
    if (roller.erkekRolleri.some(x => uye.roles.cache.has(x)) || roller.kadınRolleri.some(x => uye.roles.cache.has(x)))
      return message.reply({ content: cevaplar.kayıtlı, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (message.member.roles.highest.position <= uye.roles.highest.position)
      return message.reply({ content: cevaplar.yetkiust, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 5000));

    if (ayarlar.taglıalım && ayarlar.taglıalım != false
      && !uye.user.username.includes(ayarlar.tag)
      && !uye.roles.cache.has(roller.boosterRolü)
      && !uye.roles.cache.has(roller.vipRolü)
      && !message.member.permissions.has(PermissionFlagsBits.Administrator)
      && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) {
      return message.reply({ content: cevaplar.taglıalım, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 5000));
    }

    if (ayarlar.teyitZorunlu && !uye.voice.channel
      && !uye.roles.cache.has(roller.boosterRolü)
      && !uye.roles.cache.has(roller.vipRolü)
      && !message.member.permissions.has(PermissionFlagsBits.Administrator)
      && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) {
      return message.reply({
        embeds: [new genEmbed()
          .setDescription(`${message.guild.emojiGöster(emojiler.Iptal)} **${ayarlar.serverName}** sunucusunda **Ses Teyit** zorunluluğu bulunduğundan dolayı ${uye} isimli üyenin kayıt işlemi \`${tarihsel(Date.now())}\` tarihinde iptal edildi.`)
          .setFooter({ text: `Belirtilen üyenin seste bulunmasıyla, iconURL: tekrardan teyit alınabilir.` })],
        allowedMentions: { parse: [] }
      }).then(x => {
        const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
        message.react(iptalEmoji?.id || undefined).catch(err => { });
        setTimeout(() => { x.delete().catch(err => { }); }, 15000);
      });
    }

    if (Date.now() - uye.user.createdTimestamp < 1000 * 60 * 60 * 24 * 7
      && !message.member.permissions.has(PermissionFlagsBits.Administrator)
      && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))
      && !roller.üstYönetimRolleri.some(oku => message.member.roles.cache.has(oku))) {
      return message.reply({ content: cevaplar.yenihesap, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));
    }

    if (uye.roles.cache.has(roller.şüpheliRolü)
      && uye.roles.cache.has(roller.jailRolü)
      && uye.roles.cache.has(roller.underworldRolü)
      && uye.roles.cache.has(roller.yasaklıTagRolü)
      && !message.member.permissions.has(PermissionFlagsBits.Administrator)
      && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) {
      return message.reply({ content: cevaplar.cezaliüye, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete().catch(err => { }), 5000));
    }

    args = args.filter(a => a !== "" && a !== " ").splice(1);
    let setName;
    let isim = args.filter(arg => isNaN(arg))
      .map(arg => arg.charAt(0).replace('i', "İ").toUpperCase() + arg.slice(1))
      .join(" ");
    if (!isim)
      return message.reply({ content: cevaplar.argümandoldur, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));

    let yaş = args.filter(arg => !isNaN(arg))[0] || undefined;
    const canSkipAge2 = message.member.permissions.has(PermissionFlagsBits.Administrator) ||
      (roller.kurucuRolleri && roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku)));
    if (ayarlar.isimyas && !yaş && !canSkipAge2)
      return message.reply({ content: `${message.guild.emojiGöster(emojiler.Iptal)} Yaş bilgisi zorunludur! Kullanım: .k @arven isim yaş`, allowedMentions: { parse: [] } }).then(s => setTimeout(() => s.delete().catch(err => { }), 5000));
    if (ayarlar.isimyas && yaş && yaş < ayarlar.minYaş)
      return message.reply({ content: cevaplar.yetersizyaş, allowedMentions: { parse: [] } }).then(x => setTimeout(() => x.delete(), 5000));

    if (ayarlar.isimyas && yaş) {
      setName = `${isim} | ${yaş}`;
    } else {
      setName = `${isim}`;
    }

    let cezaPuanı = await uye.cezaPuan();
    if (cezaPuanı >= 100
      && !message.member.permissions.has(PermissionFlagsBits.Administrator)
      && (roller.sorunÇözmeciler && !roller.sorunÇözmeciler.some(x => message.member.roles.cache.has(x)))
      && !roller.kurucuRolleri.some(oku => message.member.roles.cache.has(oku))) {
      return message.reply({
        embeds: [new genEmbed()
          .setDescription(`Belirlenen ${uye} isimli üyenin ceza puanı 100'ün üzerinde olduğu için kayıt işlemi alınamıyor. 
Bir itirazınız var ise ${roller.sorunÇözmeciler
              ? roller.sorunÇözmeciler.filter(x => message.guild.roles.cache.has(x)).map(x => message.guild.roles.cache.get(x)).join(", ")
              : roller.altYönetimRolleri.filter(x => message.guild.roles.cache.has(x)).map(x => message.guild.roles.cache.get(x)).join(", ")} rolü ve üstündeki rollerden herhangi bir yetkiliye ulaşınız ve durumu onlara da anlatınız.`)],
        allowedMentions: { parse: [] }
      }).then(x => {
        const iptalEmoji = message.guild.emojiGöster(emojiler.Iptal);
        message.react(iptalEmoji?.id || undefined).catch(err => { });
        setTimeout(() => { x.delete().catch(err => { }); }, 15000);
      });
    }

    let tagPrefix = "";
    if (ayarlar.type) {
      if (!ayarlar.tag) {
        if (ayarlar.tagsiz) tagPrefix = ayarlar.tagsiz;
      } else {
        const hasTagInUsername = uye.user.username.includes(ayarlar.tag);
        const hasTagRole = roller.tagRolü && uye.roles.cache.has(roller.tagRolü);
        let hasPrimaryGuild = false;
        if (ayarlar.guildtag) {
          try {
            const memberData = await client.rest.get(`/guilds/${uye.guild.id}/members/${uye.id}`);
            const primaryGuildData = memberData?.user?.primary_guild || {};
            const primaryGuildId = primaryGuildData.identity_guild_id || null;
            const identityEnabled = primaryGuildData.identity_enabled ?? null;
            hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
          } catch (err) { }
        }
        if (hasTagInUsername || hasTagRole || hasPrimaryGuild) {
          tagPrefix = ayarlar.tag;
        } else if (ayarlar.tagsiz) {
          tagPrefix = ayarlar.tagsiz;
        }
      }
    } else {
      let hasPrimaryGuild = false;
      if (ayarlar.guildtag) {
        try {
          const memberData = await client.rest.get(`/guilds/${uye.guild.id}/members/${uye.id}`);
          const primaryGuildData = memberData?.user?.primary_guild || {};
          const primaryGuildId = primaryGuildData.identity_guild_id || null;
          const identityEnabled = primaryGuildData.identity_enabled ?? null;
          hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);
        } catch (err) { }
      }
      if (hasPrimaryGuild) {
        tagPrefix = ayarlar.tag || "";
      } else if (ayarlar.Tagsızsistem && ayarlar.tagsiz) {
        tagPrefix = ayarlar.tagsiz;
      }
    }
    await uye.setNickname(tagPrefix ? `${tagPrefix} ${setName}` : setName).catch(err => message.reply({ content: cevaplar.isimapi, allowedMentions: { parse: [] } }));
    await uye.Register(`${setName}`, "Kadın", message.member, yaş);
    client.Upstaffs.addPoint(message.member.id, _statSystem.points.record, "Kayıt");
    rozetTrack(message.member.id, message.guild, 'kayit', 1).catch(() => { });

    let updatedData = await Users.findOne({ _id: message.member.id }, { Records: 1 }).lean();
    let newTotal = 0, newErkek = 0, newKadin = 0;
    if (updatedData && updatedData.Records) {
      newTotal = updatedData.Records.length;
      newErkek = updatedData.Records.filter(x => x.Gender === "Erkek").length;
      newKadin = updatedData.Records.filter(x => x.Gender === "Kadın").length;
    }

    let regContent = `
${message.guild.emojiGöster(emojiler.uye)}**Yetkilinin İstatistikleri**  ${message.guild.emojiGöster(emojiler.unlem)} **Kullanıcının Kayıt Bilgileri**
${message.guild.emojiGöster(emojiler.Stat)} **Yetkili:** ${message.member}            ${message.guild.emojiGöster(emojiler.miniicon)} ** Kayıt Edilen Kullanıcı:** ${uye}
${message.guild.emojiGöster(emojiler.Stat)} **Toplam Kayıt:** ${newTotal}             ${message.guild.emojiGöster(emojiler.miniicon)} **Kullanıcının Cinsiyeti:** ${message.guild.emojiGöster(emojiler.kadınTepkiID)}
${message.guild.emojiGöster(emojiler.Stat)} **Erkek Kayıt:** ${newErkek}              ${message.guild.emojiGöster(emojiler.miniicon)} **Kayıt Eden Yetkili:** ${message.member}
${message.guild.emojiGöster(emojiler.Stat)} **Kadın Kayıt:** ${newKadin}              ${message.guild.emojiGöster(emojiler.miniicon)} **Tarih:** ${tarihsel(Date.now())}
      `;

    const regComponents = [
      new ContainerBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(regContent),
        )
        .addSeparatorComponents(
          new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
        )
        .addActionRowComponents(
          new ActionRowBuilder()
            .addComponents(
              new ButtonBuilder()
                .setCustomId("genderbtn")
                .setLabel("Kadın")
                .setStyle(ButtonStyle.Secondary)
                .setEmoji("wortex_Onay")
                .setDisabled(true)
            ),
        ),
    ];

    await message.reply({
      components: regComponents,
      flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });

    const onayEmoji = message.guild.emojiGöster(emojiler.Onay);
    message.react(onayEmoji?.id || undefined);
  }
};
