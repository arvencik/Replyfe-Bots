const { Client, Message, ActionRowBuilder, ButtonBuilder, StringSelectMenuBuilder, ButtonStyle, Collection, PermissionFlagsBits, ChannelType, MessageFlags, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder } = require("discord.js");
const { genEmbed } = require("../../../../Global/Init/Embed");
const GUILDS_SETTINGS = require('../../../../Global/Databases/Schemas/Global.Guild.Settings');
const Users = require('../../../../Global/Databases/Schemas/Client.Users');
let fetch = globalThis.fetch || require("undici").fetch;

module.exports = {
  Isim: "yapayzeka-kontrol",
  Komut: ["yapayzeka-kontrol"],
  Kullanim: "yapayzeka-kontrol",
  Aciklama: "Kayıtsız üyeleri yapay zeka ile otomatik kayıt eder.",
  Kategori: "Yönetim",
  Extend: true,

  /**
  * @param {Client} client 
  * @param {Message} message 
  * @param {Array<String>} args 
  */
  onRequest: async function (client, message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.Administrator)) return message.reply({ content: `Bu komutu kullanmak için yönetici yetkisine sahip olmalısınız!` });

    let kayitsizUyeler = message.guild.members.cache.filter(m =>
      !m.roles.cache.has(roller.erkekRolleri[0]) &&
      !m.roles.cache.has(roller.kadınRolleri[0]) &&
      !m.roles.cache.has(roller.yasaklıTagRolü) &&
      !m.permissions.has(PermissionFlagsBits.Administrator) &&
      !m.roles.cache.has(roller.underworldRolü) &&
      !m.roles.cache.has(roller.jailRolü)
    );

    if (kayitsizUyeler.size === 0) return message.reply({ content: `Sunucuda kayıtsız üye bulunmuyor!` });

    let basarili = 0;
    let basarisiz = 0;
    let islemde = 0;
    let toplam = kayitsizUyeler.size;
    let basariliKayitlar = [];
    let basarisizKayitlar = [];
    let currentPage = 1;
    const itemsPerPage = 15;

    // İlk Components V2 mesajını gönder
    const initialContent = `## ${message.guild.emojiGöster(emojiler.Arrow)} Yapay Zeka Kayıt Kontrol Sistemi\n\n${message.guild.name} sunucusunda yapay zeka kayıt sistemi başlatıldı! ${message.guild.emojiGöster(emojiler.Ayi)}\n\n${appEmoji("loading")} **Durum Bilgisi**\n${message.guild.emojiGöster(emojiler.miniicon)} Toplam Kayıtsız Üye: \`${toplam}\`\n${message.guild.emojiGöster(emojiler.miniicon)} İşlem Yapılan: \`${islemde}\`\n${message.guild.emojiGöster(emojiler.miniicon)} Başarılı Kayıt: \`${basarili}\`\n${message.guild.emojiGöster(emojiler.miniicon)} Başarısız Kayıt: \`${basarisiz}\`\n\n${appEmoji("dans")} **İşlem Kayıtları**\nHenüz işlem yapılmadı...\n\n${appEmoji("simsek")} **Sistem Durumu**\n\`>\` İşlem devam ediyor, lütfen bekleyiniz...\n\n*${message.member.user.username} tarafından kontrol ediliyor. ${toplam} üye işlenecek*`;

    const initialSection = new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(initialContent)
      )
      .setThumbnailAccessory(
        new ThumbnailBuilder({
          media: {
            url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
          }
        })
      );

    const initialContainer = new ContainerBuilder()
      .addSectionComponents(initialSection);

    let kontrolMesaj = await message.reply({
      components: [initialContainer],
      flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
    });

    // 5 saniyede bir güncelleme için interval
    let interval = setInterval(() => {
      const updateContent = `${message.guild.name} sunucusunda yapay zeka kayıt sistemi çalışıyor! ${message.guild.emojiGöster(emojiler.Ayi)}\n\n${appEmoji("loading")} **Durum Bilgisi**\n${message.guild.emojiGöster(emojiler.miniicon)} Toplam Kayıtsız Üye: \`${toplam}\`\n${message.guild.emojiGöster(emojiler.miniicon)} İşlem Yapılan: \`${islemde}\`\n${message.guild.emojiGöster(emojiler.miniicon)} Başarılı Kayıt: \`${basarili}\`\n${message.guild.emojiGöster(emojiler.miniicon)} Başarısız Kayıt: \`${basarisiz}\`\n\n${message.guild.emojiGöster(emojiler.Onay)} **Son Başarılı İşlemler**\n${basariliKayitlar.slice(-3).join('\n') || "Henüz başarılı işlem yok..."}\n\n${appEmoji("wortex_Iptal")} **Son Başarısız İşlemler**\n${basarisizKayitlar.slice(-3).join('\n') || "Henüz başarısız işlem yok..."}\n\n${appEmoji("simsek")} **Sistem Durumu**\n\`>\` İşlem devam ediyor, lütfen bekleyiniz...\n\n*${message.member.user.username} tarafından kontrol ediliyor. ${toplam} üye işlenecek*`;

      const updateSection = new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(updateContent)
        )
        .setThumbnailAccessory(
          new ThumbnailBuilder({
            media: {
              url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
            }
          })
        );

      const updateContainer = new ContainerBuilder()
        .addSectionComponents(updateSection);

      kontrolMesaj.edit({
        components: [updateContainer],
        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
      }).catch(() => { });
    }, 5000);

    // İşlemleri gerçekleştir...
    for (let member of kayitsizUyeler.values()) {
      islemde++;
      try {
        const API_ENDPOINT = `https://api2.wortex.xyz/api/user?id=${member.id}`;
        const response = await fetch(API_ENDPOINT);

        if (!response.ok) {
          basarisiz++;
          basarisizKayitlar.push(`${message.guild.emojiGöster(emojiler.Iptal)} ${member} - API Hatası`);
          continue;
        }

        const data = await response.json();

        if (!data || !data.TopName || !data.TopAge || !data.TopSex) {
          basarisiz++;
          basarisizKayitlar.push(`${message.guild.emojiGöster(emojiler.Iptal)} ${member} - Veri Eksik`);
          continue;
        }

        // Minimum yaş kontrolü
        const minYas = ayarlar.minYaş || 15; // Varsayılan minimum yaş 15
        if (parseInt(data.TopAge) < minYas) {
          basarisiz++;
          basarisizKayitlar.push(`${message.guild.emojiGöster(emojiler.Iptal)} ${member} - Yaş sınırının (${minYas}) altında`);
          continue;
        }

        // Cinsiyet kontrolü - sadece erkek ve kadın olanlar işlensin
        if (data.TopSex.toLowerCase() !== 'erkek' && data.TopSex.toLowerCase() !== 'kadın') {
          basarisiz++;
          basarisizKayitlar.push(`${message.guild.emojiGöster(emojiler.Iptal)} ${member} - Cinsiyet Belirsiz (${data.TopSex})`);
          continue;
        }

        let setName = ayarlar.isimyas ? `${data.TopName} | ${data.TopAge}` : `${data.TopName}`;
        let gender = data.TopSex.toLowerCase() === 'erkek' ? "Erkek" : data.TopSex.toLowerCase() === 'kadın' ? "Kadın" : null;

        if (!gender) {
          basarisiz++;
          basarisizKayitlar.push(`${message.guild.emojiGöster(emojiler.Iptal)} ${member} - Cinsiyet Belirsiz`);
          continue;
        }

        // Rolleri ver
        let rolver = gender == "Erkek" ? roller.erkekRolleri : roller.kadınRolleri;
        let rol = rolver.map(x => member.guild.roles.cache.get(x)).join(",");
        await member.recordSetRoles(rolver);

        // İsmi güncelle - guildtag açıksa primary guild kontrolü yap
        let finalNickname = setName;
        try {
          if (ayarlar.guildtag && ayarlar.Tagsızsistem) {
            try {
              const memberData = await client.rest.get(`/guilds/${member.guild.id}/members/${member.id}`);
              const primaryGuildData = memberData?.user?.primary_guild || {};
              const primaryGuildId = primaryGuildData.identity_guild_id || null;
              const identityEnabled = primaryGuildData.identity_enabled ?? null;
              const hasPrimaryGuild = (identityEnabled === true) && global.isGuildTagPrimaryGuildId(primaryGuildId);

              if (hasPrimaryGuild) {
                // Primary guild varsa tag simgesi koy
                finalNickname = `${ayarlar.tag} ${setName}`;
              } else {
                // Primary guild yoksa tagsız simgesi koyma (sadece isim)
                finalNickname = setName;
              }
            } catch (err) {
              // Hata durumunda mevcut mantık
              if (ayarlar.type) {
                if (member.user.username.includes(ayarlar.tag)) {
                  finalNickname = `${ayarlar.tag} ${setName}`;
                } else if (ayarlar.tagsiz) {
                  finalNickname = `${ayarlar.tagsiz} ${setName}`;
                }
              } else if (!ayarlar.type && ayarlar.Tagsızsistem && ayarlar.tagsiz) {
                finalNickname = `${ayarlar.tagsiz} ${setName}`;
              }
            }
          } else {
            // Guildtag kapalıysa mevcut mantık
            if (ayarlar.type) {
              if (member.user.username.includes(ayarlar.tag)) {
                finalNickname = `${ayarlar.tag} ${setName}`;
              } else if (ayarlar.tagsiz) {
                finalNickname = `${ayarlar.tagsiz} ${setName}`;
              }
            } else if (!ayarlar.type && ayarlar.Tagsızsistem && ayarlar.tagsiz) {
              finalNickname = `${ayarlar.tagsiz} ${setName}`;
            }
          }
          if (member.manageable) {
            await member.setNickname(finalNickname);
          }
        } catch (err) {
          console.error(`[RENAME] Nickname değiştirilemedi:`, err);
        }

        // Database'e kaydet
        await Users.updateOne({ _id: member.id },
          { $set: { "Name": setName, "Gender": gender, "Registrant": "yapayzeka" }, $push: { "Names": { Staff: "", Name: setName, State: rol, Date: Date.now() } } },
          { upsert: true });

        if (gender === "Erkek") {
          basarili++;
          basariliKayitlar.push(`${message.guild.emojiGöster(emojiler.Onay)} ${member} - Erkek olarak kayıt edildi`);
          // Yapayzeka istatistikleri
          await Users.updateOne(
            { _id: "yapayzeka" },
            { $push: { "Records": { User: member.id, Name: setName, Gender: "Erkek", Age: data.TopAge, Date: Date.now() } } },
            { upsert: true }
          );
        } else {
          basarili++;
          basariliKayitlar.push(`${message.guild.emojiGöster(emojiler.Onay)} ${member} - Kadın olarak kayıt edildi`);
          // Yapayzeka istatistikleri
          await Users.updateOne(
            { _id: "yapayzeka" },
            { $push: { "Records": { User: member.id, Name: setName, Gender: "Kadın", Age: data.TopAge, Date: Date.now() } } },
            { upsert: true }
          );
        }

        // Ortak loglar - her ikisi için de
        let updatedData = await Users.findOne({ _id: "yapayzeka" });
        let newTotal = updatedData?.Records?.length || 0;
        let newErkek = updatedData?.Records?.filter(x => x.Gender === "Erkek").length || 0;
        let newKadin = updatedData?.Records?.filter(x => x.Gender === "Kadın").length || 0;

        // Kayıt log
        let kayıtLog = member.guild.kanalBul("kayıt-log");
        if (kayıtLog) {
          const kayitLogContent = `${member} isimli üye Yapay Zeka tarafından <t:${String(Date.now()).slice(0, 10)}:R> **${gender}** olarak \`${member.guild.name}\` sunucusuna kayıt edildi.`;
          const kayitLogSection = new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(kayitLogContent)
            )
            .setThumbnailAccessory(
              new ThumbnailBuilder({
                media: {
                  url: member.user.avatarURL({ size: 512 }) || client.user.displayAvatarURL({ size: 512 })
                }
              })
            );
          const kayitLogContainer = new ContainerBuilder()
            .addSectionComponents(kayitLogSection);
          kayıtLog.send({
            components: [kayitLogContainer],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
          });
        }

        // Yapayzeka log
        const yapayzekaLogContent = `${message.guild.emojiGöster(emojiler.uye)} **Yapayzeka İstatistikleri**  ${message.guild.emojiGöster(emojiler.unlem)} **Yapayzeka'nın Kayıt Bilgileri**\n${message.guild.emojiGöster(emojiler.Stat)} **Toplam Kayıt:** ${newTotal}  ${message.guild.emojiGöster(emojiler.miniicon)} **Kayıt Edilen Kullanıcı:** ${member}\n${message.guild.emojiGöster(emojiler.Stat)} **Erkek Kayıt:** ${newErkek}  ${message.guild.emojiGöster(emojiler.miniicon)} **Kullanıcı'nın İsmi:** ${data.TopName}\n${message.guild.emojiGöster(emojiler.Stat)} **Kadın Kayıt:** ${newKadin}  ${ayarlar.isimyas ? `${message.guild.emojiGöster(emojiler.miniicon)} **Kullanıcı'nın Yaşı:** ${data.TopAge}` : ""}\n${gender === "Erkek" ? '${message.guild.emojiGöster(emojiler.erkekTepkiID)}' : '${message.guild.emojiGöster(emojiler.kadınTepkiID)}'} **Cinsiyet:** ${gender}  ${message.guild.emojiGöster(emojiler.miniicon)} **Tarih:** ${tarihsel(Date.now())}`;
        const yapayzekaLogSection = new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(yapayzekaLogContent)
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder({
              media: {
                url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
              }
            })
          );
        const yapayzekaLogContainer = new ContainerBuilder()
          .addSectionComponents(yapayzekaLogSection);
        let logChannel = member.guild.kanalBul("yapayzeka-log");
        if (logChannel) logChannel.send({
          components: [yapayzekaLogContainer],
          flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

        // DM Bildirimi
        const dmContent = `## ${message.guild.name} Sunucusu - Yapayzeka Kayıt\n\nMerhaba ${data.TopName}! ${message.guild.emojiGöster(emojiler.Ayi)}\nSunucumuzda yapay zeka sistemimiz tarafından otomatik olarak kayıt edildiniz.\n\n${appEmoji("dans")} **Kayıt Bilgileriniz**\n${message.guild.emojiGöster(emojiler.miniicon)} İsim: \`${data.TopName}\`\n${ayarlar.isimyas ? `${message.guild.emojiGöster(emojiler.miniicon)} Yaş: \`${data.TopAge}\`\n` : ""}${message.guild.emojiGöster(emojiler.miniicon)} Cinsiyet: \`${gender}\`\n\nEğer bilgilerinizde bir yanlışlık varsa lütfen yetkililere bildirin.`;
        const dmSection = new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(dmContent)
          )
          .setThumbnailAccessory(
            new ThumbnailBuilder({
              media: {
                url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
              }
            })
          );
        const dmContainer = new ContainerBuilder()
          .addSectionComponents(dmSection);
        member.send({
          components: [dmContainer],
          flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        }).catch(() => { });

        await new Promise(resolve => setTimeout(resolve, 500));

      } catch (error) {
        console.error(`${member.id} için kayıt işlemi başarısız:`, error.message);
        basarisiz++;
        basarisizKayitlar.push(`${message.guild.emojiGöster(emojiler.Iptal)} ${member} - Sistem Hatası`);
      }
    }

    // İnterval'i temizle
    clearInterval(interval);

    let basariliSayfa = basariliKayitlar.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).join('\n');
    let basarisizSayfa = basarisizKayitlar.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).join('\n');

    let maxBasariliPage = Math.ceil(basariliKayitlar.length / itemsPerPage) || 1;
    let maxBasarisizPage = Math.ceil(basarisizKayitlar.length / itemsPerPage) || 1;
    let maxPage = Math.max(maxBasariliPage, maxBasarisizPage);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('previous')
        .setEmoji("geri")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(currentPage <= 1),
      new ButtonBuilder()
        .setCustomId('spacer')
        .setLabel('⠀⠀⠀⠀⠀⠀⠀⠀⠀')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(true)
        .setCustomId('spacer'),
      new ButtonBuilder()
        .setCustomId('next')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji("ileri")
        .setDisabled(currentPage >= maxPage)
    );

    // Son durumu göster
    const finalContent = `${message.guild.name} sunucusunda yapay zeka kayıt sistemi tamamlandı! ${message.guild.emojiGöster(emojiler.Ayi)}\n\n${message.guild.emojiGöster(emojiler.Stat)} **Son Durum**\n${message.guild.emojiGöster(emojiler.miniicon)} Toplam Kayıtsız Üye: \`${toplam}\`\n${message.guild.emojiGöster(emojiler.miniicon)} İşlem Yapılan: \`${islemde}\`\n${message.guild.emojiGöster(emojiler.miniicon)} Başarılı Kayıt: \`${basarili}\`\n${message.guild.emojiGöster(emojiler.miniicon)} Başarısız Kayıt: \`${basarisiz}\`\n\n${message.guild.emojiGöster(emojiler.Onay)} **Başarılı İşlemler** ${basarili > 0 ? `(Sayfa ${currentPage}/${maxBasariliPage})` : ''}\n${basariliSayfa || "Başarılı işlem bulunamadı..."}\n\n${appEmoji("wortex_Iptal")} **Başarısız İşlemler** ${basarisiz > 0 ? `(Sayfa ${currentPage}/${maxBasarisizPage})` : ''}\n${basarisizSayfa || "Başarısız işlem bulunamadı..."}\n\n${appEmoji("simsek")} **Sistem Durumu**\n\`>\` Tüm işlemler başarıyla tamamlandı! ${message.guild.emojiGöster(emojiler.Onay)}\n\n*${message.member.user.username} tarafından kontrol ediliyor • Sayfa ${currentPage}/${maxPage}*`;

    const finalSection = new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(finalContent)
      )
      .setThumbnailAccessory(
        new ThumbnailBuilder({
          media: {
            url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
          }
        })
      );

    const finalContainer = new ContainerBuilder()
      .addSectionComponents(finalSection)
      .addActionRowComponents(maxPage > 1 ? row : []);

    await kontrolMesaj.edit({
      components: [finalContainer],
      flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
    }).catch(() => { });

    // Buton kolektörü - İşlemler bittikten sonra başlat
    if (maxPage > 1) {
      const collector = kontrolMesaj.createMessageComponentCollector({
        filter: i => i.user.id === message.member.id && (i.customId === 'previous' || i.customId === 'next')
      });

      collector.on('collect', async (i) => {
        try {
          if (i.customId === 'previous' && currentPage > 1) {
            currentPage--;
          } else if (i.customId === 'next' && currentPage < maxPage) {
            currentPage++;
          }

          const basariliSayfa = basariliKayitlar.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).join('\n');
          const basarisizSayfa = basarisizKayitlar.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).join('\n');

          const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId('previous')
              .setEmoji("geri")
              .setStyle(ButtonStyle.Secondary)
              .setDisabled(currentPage <= 1),
            new ButtonBuilder()
              .setCustomId('spacer')
              .setLabel('⠀⠀⠀⠀⠀⠀⠀⠀⠀')
              .setStyle(ButtonStyle.Primary)
              .setDisabled(true)
              .setCustomId('spacer'),
            new ButtonBuilder()
              .setCustomId('next')
              .setEmoji("ileri")
              .setStyle(ButtonStyle.Secondary)
              .setDisabled(currentPage >= maxPage)
          );

          const pageContent = `${message.guild.name} sunucusunda yapay zeka kayıt sistemi tamamlandı! ${message.guild.emojiGöster(emojiler.Ayi)}\n\n${message.guild.emojiGöster(emojiler.Stat)} **Son Durum**\n${message.guild.emojiGöster(emojiler.miniicon)} Toplam Kayıtsız Üye: \`${toplam}\`\n${message.guild.emojiGöster(emojiler.miniicon)} İşlem Yapılan: \`${islemde}\`\n${message.guild.emojiGöster(emojiler.miniicon)} Başarılı Kayıt: \`${basarili}\`\n${message.guild.emojiGöster(emojiler.miniicon)} Başarısız Kayıt: \`${basarisiz}\`\n\n${message.guild.emojiGöster(emojiler.Onay)} **Başarılı İşlemler** ${basarili > 0 ? `(Sayfa ${currentPage}/${maxBasariliPage})` : ''}\n${basariliSayfa || "Başarılı işlem bulunamadı..."}\n\n${appEmoji("wortex_Iptal")} **Başarısız İşlemler** ${basarisiz > 0 ? `(Sayfa ${currentPage}/${maxBasarisizPage})` : ''}\n${basarisizSayfa || "Başarısız işlem bulunamadı..."}\n\n${appEmoji("simsek")} **Sistem Durumu**\n\`>\` Tüm işlemler başarıyla tamamlandı! ${message.guild.emojiGöster(emojiler.Onay)}\n\n*${message.member.user.username} tarafından kontrol ediliyor • Sayfa ${currentPage}/${maxPage}*`;

          const pageSection = new SectionBuilder()
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(pageContent)
            )
            .setThumbnailAccessory(
              new ThumbnailBuilder({
                media: {
                  url: message.guild.iconURL({ size: 512 }) || "https://cdn.discordapp.com/attachments/798945891678421044/951585273324650496/discord-logo-white.png"
                }
              })
            );

          const pageContainer = new ContainerBuilder()
            .addSectionComponents(pageSection)
            .addActionRowComponents(row);

          await i.update({
            components: [pageContainer],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
          }).catch(console.error);
        } catch (error) {
          console.error('Sayfa değiştirme hatası:', error);
        }
      });
    }
  }
}; 